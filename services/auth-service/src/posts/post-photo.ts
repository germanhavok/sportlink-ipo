import { inflateSync } from "node:zlib";
import { ApiException } from "../common/api-exception";
import { MAX_POST_PHOTO_BYTES } from "../social/social.dto";

const INVALID_PHOTO =
  "Не удалось прочитать фото. Выберите изображение JPEG, PNG или WebP";
function invalid(): never {
  throw ApiException.badRequest(INVALID_PHOTO);
}
function dimensions(width: number, height: number): void {
  if (
    width < 1 ||
    height < 1 ||
    width > 16384 ||
    height > 16384 ||
    width * height > 40_000_000
  )
    throw ApiException.badRequest(
      "Слишком большое разрешение фото. Уменьшите его и попробуйте снова",
    );
}

/** Accept canonical base64 only, then verify the actual raster container, not a claimed MIME. */
export function decodePostPhoto(value: string): { data: Buffer; mime: string } {
  if (typeof value !== "string" || !value.length) invalid();
  if (value.length > Math.ceil(MAX_POST_PHOTO_BYTES / 3) * 4)
    throw ApiException.badRequest("Фото должно быть не больше 1 МБ");
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      value,
    )
  )
    invalid();
  const data = Buffer.from(value, "base64");
  if (data.toString("base64") !== value) invalid();
  if (data.length > MAX_POST_PHOTO_BYTES)
    throw ApiException.badRequest("Фото должно быть не больше 1 МБ");
  try {
    if (
      data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
      validatePng(data);
      return { data, mime: "image/png" };
    }
    if (data[0] === 0xff && data[1] === 0xd8) {
      validateJpeg(data);
      return { data, mime: "image/jpeg" };
    }
    if (
      data.toString("ascii", 0, 4) === "RIFF" &&
      data.toString("ascii", 8, 12) === "WEBP"
    ) {
      validateWebp(data);
      return { data, mime: "image/webp" };
    }
  } catch (error) {
    if (error instanceof ApiException) throw error;
    invalid();
  }
  return invalid();
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function validatePng(data: Buffer): void {
  let offset = 8;
  let width = 0,
    height = 0,
    depth = 0,
    color = 0,
    interlace = 0;
  let palette = false,
    ended = false,
    dataEnded = false;
  const compressed: Buffer[] = [];
  while (offset < data.length) {
    if (offset + 12 > data.length) invalid();
    const length = data.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > data.length) invalid();
    const type = data.toString("ascii", offset + 4, offset + 8);
    const chunk = data.subarray(offset + 8, end - 4);
    if (
      !/^[A-Za-z]{4}$/.test(type) ||
      data.readUInt32BE(end - 4) !== crc32(data.subarray(offset + 4, end - 4))
    )
      invalid();
    if (offset === 8 && type !== "IHDR") invalid();
    if (type === "IHDR") {
      if (offset !== 8 || length !== 13) invalid();
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      depth = chunk[8];
      color = chunk[9];
      interlace = chunk[12];
      dimensions(width, height);
      const allowed: Record<number, number[]> = {
        0: [1, 2, 4, 8, 16],
        2: [8, 16],
        3: [1, 2, 4, 8],
        4: [8, 16],
        6: [8, 16],
      };
      if (
        !allowed[color]?.includes(depth) ||
        chunk[10] ||
        chunk[11] ||
        interlace > 1
      )
        invalid();
    } else if (type === "PLTE") {
      if (
        palette ||
        compressed.length ||
        !length ||
        length % 3 ||
        length > 768 ||
        color === 0 ||
        color === 4
      )
        invalid();
      palette = true;
    } else if (type === "IDAT") {
      if (dataEnded || (color === 3 && !palette)) invalid();
      compressed.push(chunk);
    } else {
      if (compressed.length) dataEnded = true;
      if (type === "IEND") {
        if (length !== 0 || end !== data.length || !compressed.length)
          invalid();
        ended = true;
      } else if (type[0] === type[0].toUpperCase()) invalid();
    }
    offset = end;
  }
  if (!ended) invalid();
  const channels: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const passes = interlace
    ? [
        [0, 0, 8, 8],
        [4, 0, 8, 8],
        [0, 4, 4, 8],
        [2, 0, 4, 4],
        [0, 2, 2, 4],
        [1, 0, 2, 2],
        [0, 1, 1, 2],
      ]
    : [[0, 0, 1, 1]];
  const rows: { bytes: number; count: number }[] = [];
  for (const [x, y, dx, dy] of passes) {
    const w = Math.max(0, Math.ceil((width - x) / dx));
    const h = Math.max(0, Math.ceil((height - y) / dy));
    if (w && h)
      rows.push({
        bytes: Math.ceil((w * channels[color] * depth) / 8) + 1,
        count: h,
      });
  }
  const expected = rows.reduce(
    (total, row) => total + row.bytes * row.count,
    0,
  );
  // Cap decompression independently of encoded size to avoid PNG zip bombs.
  if (expected > 80_000_000)
    throw ApiException.badRequest(
      "Слишком большое разрешение фото. Уменьшите его и попробуйте снова",
    );
  const decoded = inflateSync(Buffer.concat(compressed), {
    maxOutputLength: expected,
  });
  if (decoded.length !== expected) invalid();
  let cursor = 0;
  for (const row of rows)
    for (let n = 0; n < row.count; n++) {
      if (decoded[cursor] > 4) invalid();
      cursor += row.bytes;
    }
}

function validateJpeg(data: Buffer): void {
  let offset = 2,
    frame = 0,
    scan = false,
    entropyBytes = 0;
  const quantization = new Map<number, number>();
  const huffman = new Set<number>();
  const components = new Map<number, number>();
  const scanned = new Set<number>();
  while (offset < data.length) {
    if (data[offset++] !== 0xff) invalid();
    while (data[offset] === 0xff) offset++;
    const marker = data[offset++];
    if (marker === 0xd9) {
      if (
        !frame ||
        !scan ||
        !entropyBytes ||
        offset !== data.length ||
        scanned.size !== components.size
      )
        invalid();
      return;
    }
    if (!marker || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7))
      invalid();
    if (offset + 2 > data.length) invalid();
    const length = data.readUInt16BE(offset);
    if (length < 2 || offset + length > data.length) invalid();
    const segmentEnd = offset + length;
    if (marker === 0xdb) {
      let cursor = offset + 2;
      if (cursor === segmentEnd) invalid();
      while (cursor < segmentEnd) {
        const descriptor = data[cursor++];
        const precision = descriptor >> 4;
        const tableId = descriptor & 15;
        if (
          precision > 1 ||
          tableId > 3 ||
          cursor + 64 * (precision + 1) > segmentEnd
        )
          invalid();
        for (let i = 0; i < 64; i++) {
          const coefficient = precision
            ? data.readUInt16BE(cursor)
            : data[cursor];
          if (!coefficient) invalid();
          cursor += precision + 1;
        }
        quantization.set(tableId, precision);
      }
    } else if (marker === 0xc4) {
      let cursor = offset + 2;
      if (cursor === segmentEnd) invalid();
      while (cursor < segmentEnd) {
        const descriptor = data[cursor++];
        const kind = descriptor >> 4;
        if (kind > 1 || (descriptor & 15) > 3 || cursor + 16 > segmentEnd)
          invalid();
        let symbols = 0,
          availableCodes = 1;
        for (let bits = 0; bits < 16; bits++) {
          const count = data[cursor++];
          symbols += count;
          availableCodes = availableCodes * 2 - count;
          // JPEG reserves the all-ones code; a complete or oversubscribed tree is invalid.
          if (availableCodes <= 0) invalid();
        }
        if (!symbols || symbols > 256 || cursor + symbols > segmentEnd)
          invalid();
        for (let i = 0; i < symbols; i++) {
          const symbol = data[cursor++];
          if (kind === 0 ? symbol > 11 : (symbol & 15) > 10) invalid();
        }
        huffman.add(descriptor);
      }
    } else if (marker === 0xdd && length !== 4) invalid();
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (frame || length < 11 || data[offset + 2] !== 8) invalid();
      dimensions(data.readUInt16BE(offset + 5), data.readUInt16BE(offset + 3));
      const count = data[offset + 7];
      if (![1, 3, 4].includes(count) || length !== 8 + count * 3) invalid();
      for (let index = 0; index < count; index++) {
        const cursor = offset + 8 + index * 3;
        const id = data[cursor],
          factors = data[cursor + 1],
          tableId = data[cursor + 2];
        const horizontal = factors >> 4,
          vertical = factors & 15;
        if (
          components.has(id) ||
          horizontal < 1 ||
          horizontal > 4 ||
          vertical < 1 ||
          vertical > 4 ||
          tableId > 3
        )
          invalid();
        components.set(id, tableId);
      }
      frame = marker;
    } else if (
      ![0xc4, 0xdb, 0xdd, 0xda, 0xfe].includes(marker) &&
      !(marker >= 0xe0 && marker <= 0xef)
    )
      invalid();
    if (marker === 0xda) {
      if (!frame || length < 8 || length !== 6 + 2 * data[offset + 2])
        invalid();
      const count = data[offset + 2];
      if (count < 1 || count > components.size) invalid();
      const spectralStart = data[segmentEnd - 3],
        spectralEnd = data[segmentEnd - 2];
      const approximation = data[segmentEnd - 1],
        high = approximation >> 4,
        low = approximation & 15;
      if (frame === 0xc2) {
        if (
          spectralStart > spectralEnd ||
          spectralEnd > 63 ||
          high > 13 ||
          low > 13 ||
          (high !== 0 && high !== low + 1) ||
          (spectralStart === 0 ? spectralEnd !== 0 : count !== 1)
        )
          invalid();
      } else if (
        spectralStart !== 0 ||
        spectralEnd !== 63 ||
        approximation !== 0
      )
        invalid();
      const scanComponents = new Set<number>();
      for (let index = 0; index < count; index++) {
        const cursor = offset + 3 + index * 2;
        const id = data[cursor],
          selectors = data[cursor + 1];
        const dc = selectors >> 4,
          ac = selectors & 15;
        const tableId = components.get(id);
        if (
          tableId === undefined ||
          scanComponents.has(id) ||
          dc > 3 ||
          ac > 3 ||
          !quantization.has(tableId) ||
          (frame === 0xc0 && quantization.get(tableId) !== 0)
        )
          invalid();
        if (frame === 0xc2) {
          if (spectralStart === 0) {
            if (ac !== 0 || (high === 0 && !huffman.has(dc))) invalid();
          } else if (dc !== 0 || !huffman.has(0x10 | ac)) invalid();
        } else if (!huffman.has(dc) || !huffman.has(0x10 | ac)) invalid();
        scanComponents.add(id);
        if (spectralStart === 0 && high === 0) scanned.add(id);
      }
      scan = true;
      offset += length;
      const previousEntropyBytes = entropyBytes;
      while (offset < data.length) {
        if (data[offset] !== 0xff) {
          offset++;
          entropyBytes++;
          continue;
        }
        if (
          data[offset + 1] === 0 ||
          (data[offset + 1] >= 0xd0 && data[offset + 1] <= 0xd7)
        ) {
          offset += 2;
          entropyBytes++;
          continue;
        }
        break;
      }
      if (previousEntropyBytes === entropyBytes) invalid();
    } else offset += length;
  }
  invalid();
}

function validateWebp(data: Buffer): void {
  if (data.length < 20 || data.readUInt32LE(4) + 8 !== data.length) invalid();
  let offset = 12,
    image = false,
    extended = false;
  let canvasWidth = 0,
    canvasHeight = 0;
  while (offset < data.length) {
    if (offset + 8 > data.length) invalid();
    const type = data.toString("ascii", offset, offset + 4);
    const length = data.readUInt32LE(offset + 4);
    const end = offset + 8 + length;
    if (end + (length % 2) > data.length || (length % 2 && data[end] !== 0))
      invalid();
    const chunk = data.subarray(offset + 8, end);
    if (type === "VP8X") {
      if (
        offset !== 12 ||
        length !== 10 ||
        chunk[0] & 0xc3 ||
        chunk[1] ||
        chunk[2] ||
        chunk[3]
      )
        invalid();
      extended = true;
      canvasWidth = chunk.readUIntLE(4, 3) + 1;
      canvasHeight = chunk.readUIntLE(7, 3) + 1;
      dimensions(canvasWidth, canvasHeight);
    } else if (type === "VP8 " || type === "VP8L") {
      if (image) invalid();
      let width: number, height: number;
      if (type === "VP8 ") {
        if (
          length < 11 ||
          chunk[0] & 1 ||
          ((chunk[0] >> 1) & 7) > 3 ||
          !(chunk[0] & 16) ||
          !chunk.subarray(3, 6).equals(Buffer.from([0x9d, 0x01, 0x2a]))
        )
          invalid();
        if (chunk.readUIntLE(0, 3) >>> 5 > length - 10) invalid();
        width = chunk.readUInt16LE(6) & 0x3fff;
        height = chunk.readUInt16LE(8) & 0x3fff;
      } else {
        if (length < 6 || chunk[0] !== 0x2f || chunk[4] & 0xe0) invalid();
        const bits = chunk.readUInt32LE(1);
        width = (bits & 0x3fff) + 1;
        height = ((bits >>> 14) & 0x3fff) + 1;
      }
      dimensions(width, height);
      if (extended && (width !== canvasWidth || height !== canvasHeight))
        invalid();
      image = true;
    } else if (!extended || !["ALPH", "ICCP", "EXIF", "XMP "].includes(type))
      invalid();
    offset = end + (length % 2);
  }
  if (!image) invalid();
}

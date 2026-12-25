import { MAX_POST_PHOTO_BYTES } from './postRules';

export const validateSourcePhoto = (file: Pick<File, 'size' | 'type'>): void => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Выберите фото JPEG, PNG или WebP.');
  if (file.size === 0) throw new Error('Этот файл пустой. Выберите другое фото.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Исходное фото больше 20 МБ. Сначала уменьшите его.');
};

/** Bounded search: lower JPEG quality, then resolution. Never returns an oversized photo. */
export const fitPhotoToLimit = async (
  width: number,
  height: number,
  encode: (width: number, height: number, quality: number) => Promise<Blob>,
): Promise<Blob> => {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 1 ||
    height < 1 ||
    width > 16384 ||
    height > 16384 ||
    width * height > 40_000_000
  )
    throw new Error('У фото слишком большое разрешение. Уменьшите его и попробуйте снова.');
  let scale = Math.min(1, 2048 / Math.max(width, height));
  for (let size = 0; size < 7; size++) {
    for (const quality of [0.86, 0.72, 0.58, 0.44]) {
      const blob = await encode(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
        quality,
      );
      if (blob.size > 0 && blob.size <= MAX_POST_PHOTO_BYTES && blob.type === 'image/jpeg') return blob;
    }
    scale *= 0.75;
  }
  throw new Error('Не удалось сжать фото до 1 МБ. Выберите другое изображение.');
};

export const compressPostPhoto = async (file: File): Promise<string> => {
  validateSourcePhoto(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('Не удалось открыть фото. Попробуйте другой файл JPEG, PNG или WebP.');
    }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Браузер не смог обработать фото. Попробуйте обновить страницу.');
    const blob = await fitPhotoToLimit(image.naturalWidth, image.naturalHeight, (width, height, quality) => {
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error('Не удалось сжать фото. Попробуйте другой файл.'))),
          'image/jpeg',
          quality,
        ),
      );
    });
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error('Не удалось прочитать фото. Попробуйте снова.'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
};

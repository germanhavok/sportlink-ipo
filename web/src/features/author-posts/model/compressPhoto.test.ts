import { describe, expect, it, vi } from 'vitest';
import { fitPhotoToLimit, validateSourcePhoto } from './compressPhoto';

const jpeg = (size: number) => new Blob([new Uint8Array(size)], { type: 'image/jpeg' });
describe('browser photo compression boundaries', () => {
  it('rejects unsupported, empty and overly large source files', () => {
    expect(() => validateSourcePhoto({ type: 'image/svg+xml', size: 100 })).toThrow('JPEG');
    expect(() => validateSourcePhoto({ type: 'image/jpeg', size: 0 })).toThrow('пустой');
    expect(() => validateSourcePhoto({ type: 'image/jpeg', size: 20 * 1024 * 1024 + 1 })).toThrow('20 МБ');
    expect(() => validateSourcePhoto({ type: 'image/png', size: 20 * 1024 * 1024 })).not.toThrow();
  });
  it('accepts exactly 1 MiB and never returns 1 MiB plus one byte', async () => {
    const encode = vi.fn().mockResolvedValueOnce(jpeg(1048577)).mockResolvedValueOnce(jpeg(1048576));
    const result = await fitPhotoToLimit(4000, 2000, encode);
    expect(result.size).toBe(1048576);
    expect(encode).toHaveBeenNthCalledWith(1, 2048, 1024, 0.86);
    expect(encode).toHaveBeenNthCalledWith(2, 2048, 1024, 0.72);
  });
  it('reduces resolution after quality attempts and gives a bounded failure', async () => {
    const encode = vi.fn().mockResolvedValue(jpeg(1048577));
    await expect(fitPhotoToLimit(2000, 1000, encode)).rejects.toThrow('до 1 МБ');
    expect(encode).toHaveBeenCalledTimes(28);
    expect(encode).toHaveBeenNthCalledWith(5, 1500, 750, 0.86);
  });
  it('rejects dangerous dimensions before decoding into a canvas and non-JPEG output', async () => {
    const encode = vi.fn().mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
    await expect(fitPhotoToLimit(20000, 1, encode)).rejects.toThrow('разрешение');
    await expect(fitPhotoToLimit(8000, 8000, encode)).rejects.toThrow('разрешение');
    await expect(fitPhotoToLimit(Number.NaN, 1, encode)).rejects.toThrow('разрешение');
    expect(encode).not.toHaveBeenCalled();
    await expect(fitPhotoToLimit(1, 1, encode)).rejects.toThrow('до 1 МБ');
  });
});

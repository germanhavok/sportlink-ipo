'use client';

import { resolvePublicProfilePhotoUrl } from '@/shared/api/publicProfiles/api';
import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';
import Image from 'next/image';
import { useCallback, useState } from 'react';

export interface IPublicPersonAvatarProps {
  name: string;
  photoUrl: string | null;
  className?: string;
}

/** Собирает до двух инициалов по словам имени; берёт целые символы, чтобы не резать суррогатные пары. */
const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toUpperCase();

/**
 * Показывает публичную фотографию без кеширующего прокси Next.js или инициалы при отсутствии и ошибке фото.
 * Инициалы — на мягком акценте темы, поэтому читаются в светлой, тёмной и контрастных темах; в контрастных
 * прозрачная рамка становится видимой границей круга. Пока фото грузится, поверх круга лежит скелетон:
 * разметка сервера и клиента совпадает, а уже закешированное фото снимает его в колбэке ref через `complete`.
 */
export const PublicPersonAvatar = ({ name, photoUrl, className }: IPublicPersonAvatarProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const src = resolvePublicProfilePhotoUrl(photoUrl);
  const hasImage = Boolean(src) && src !== failedUrl;
  const isImageLoading = hasImage && src !== loadedUrl;

  // Фото могло загрузиться до гидратации или лежать в кеше браузера: onLoad уже не придёт
  const imageRef = useCallback(
    (image: HTMLImageElement | null) => {
      if (!src || !image?.complete) return;
      if (image.naturalWidth > 0) setLoadedUrl(src);
      else setFailedUrl(src);
    },
    [src],
  );

  return (
    <span
      className={cn(
        'relative inline-flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-transparent',
        // Размер через `length:`: так tailwind-merge не путает его с цветом текста и не выбрасывает
        'bg-(--sl-accent-soft) text-(length:--sl-font-h2) leading-none font-semibold text-(--sl-accent-soft-foreground)',
        className,
      )}
      aria-hidden="true"
    >
      {hasImage && src ? (
        <Image
          ref={imageRef}
          src={src}
          alt=""
          width={160}
          height={160}
          className="size-full object-cover"
          onLoad={() => setLoadedUrl(src)}
          onError={() => setFailedUrl(src)}
        />
      ) : (
        getInitials(name) || 'Я'
      )}
      {isImageLoading && <Skeleton circle containerClassName="absolute inset-0" className="size-full rounded-full" />}
    </span>
  );
};

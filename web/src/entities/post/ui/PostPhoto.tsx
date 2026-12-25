'use client';

import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

export interface IPostPhotoProps {
  src: string;
  alt: string;
}

/**
 * Фото поста со скелетоном-подложкой до загрузки. Размеров фото API не отдаёт, поэтому подложка фиксированной высоты;
 * на сервере и при гидратации состояние «не загружено», а уже закешированное фото снимает подложку в эффекте.
 */
export const PostPhoto = ({ src, alt }: IPostPhotoProps) => {
  const imageRef = useRef<HTMLImageElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Картинка могла загрузиться до гидратации — onLoad тогда уже не сработает
    if (imageRef.current?.complete) setIsLoaded(true);
  }, [src]);

  return (
    <div className="relative min-w-0">
      {!isLoaded && (
        <div role="status" aria-busy="true" aria-label="Загружаем фото">
          <Skeleton loading className="h-72 w-full rounded-xl" />
        </div>
      )}
      {/* unoptimized: authorization-sensitive photos must never enter Next's image cache */}
      <Image
        ref={imageRef}
        src={src}
        alt={alt}
        width={0}
        height={0}
        unoptimized
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => setIsLoaded(true)}
        className={cn(
          'h-auto max-h-[36rem] w-full min-w-0 rounded-xl object-contain',
          !isLoaded && 'absolute inset-0 size-full opacity-0',
        )}
      />
    </div>
  );
};

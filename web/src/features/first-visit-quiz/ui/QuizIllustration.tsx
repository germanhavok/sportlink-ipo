'use client';

import { Skeleton } from '@/shared/ui/Skeleton';
import Image from 'next/image';
import { useState } from 'react';
import styles from './Quiz.module.css';

/**
 * Иллюстрация панели с подложкой-скелетоном до загрузки картинки. Подложка снимается по `onLoad`/`onError`;
 * если картинка уже в кеше и событие прошло до гидратации, состояние берётся из `img.complete` при монтировании.
 */
export const QuizIllustration = () => {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <div className={styles.illustration} aria-hidden="true">
      {!isLoaded && (
        <div className="absolute inset-0 z-0 flex">
          <Skeleton className="h-full bg-white/15" containerClassName="size-full" circle />
        </div>
      )}
      <Image
        ref={(image) => {
          if (image?.complete) setIsLoaded(true);
        }}
        src="/sportlink/quiz-sneakers.png"
        alt=""
        fill
        sizes="(max-width: 600px) 130px, 240px"
        onLoad={() => setIsLoaded(true)}
        onError={() => setIsLoaded(true)}
      />
      <span className={styles.activityTag}>Игры</span>
      <span className={styles.activityTag}>Прогулки</span>
      <span className={styles.activityTag}>Тренировки</span>
      <span className={styles.activityTag}>Соревнования</span>
    </div>
  );
};

'use client';

import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import Image from 'next/image';
import styles from './PersonalPreview.module.css';

/** Показывает участнику с заполненным профилем персональный вход в подборку встреч. */
export const PersonalPreview = () => (
  <div className={styles.preview} data-quiz-stage="for-you">
    <div className={styles.artwork} aria-hidden="true">
      <Image
        src="/sportlink/for-you-heart.png"
        alt=""
        fill
        sizes="(max-width: 600px) 42vw, (max-width: 1023px) 38vw, 22vw"
        className={styles.heart}
      />
      <span className={styles.tag}>Игры</span>
      <span className={styles.tag}>Прогулки</span>
      <span className={styles.tag}>Соревнования</span>
      <span className={styles.tag}>Спорт</span>
    </div>
    <div className={styles.intro}>
      <h3 className={styles.title}>Для вас</h3>
      <p className={styles.lead}>Встречи по вашим интересам и расписанию.</p>
    </div>
    <TransitionLink href={ERoutesEnum.ForYou} className={cn(primaryButtonClassName, styles.action)}>
      Открыть подборку
      <ArrowRight width={20} height={20} aria-hidden="true" />
    </TransitionLink>
  </div>
);

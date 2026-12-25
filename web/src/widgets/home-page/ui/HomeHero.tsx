'use client';

import { CreateEventLink } from '@/features/account-menu/ui/CreateEventLink';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { useInView } from 'motion/react';
import { useRef } from 'react';
import { HeroPortrait } from './HeroPortrait';

/** Показывает два входа в SportLink: поиск активности и создание встречи с действующей проверкой доступа. */
export const HomeHero = () => {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.15 });
  return (
    <section
      ref={ref}
      className={`sl-heroes${isInView ? ' sl-heroes--visible' : ''}`}
      aria-label="Начните со своей цели"
    >
      <TransitionLink href={ERoutesEnum.Events} className="sl-hero sl-hero--join">
        <svg className="sl-hero__landscape" viewBox="0 0 600 330" preserveAspectRatio="none" aria-hidden="true">
          <path d="M402-20C361 24 437 69 389 115S348 171 394 210C442 254 343 287 372 350H620V-20Z" />
        </svg>
        <span className="sl-hero__portrait" aria-hidden="true">
          <HeroPortrait src="/sportlink/tennis-player.png" />
        </span>
        <div className="sl-hero__copy">
          <h2>
            хочу
            <br /> участвовать
          </h2>
          <strong>найти своих</strong>
          <p>Найди игру, тренировку или компанию.</p>
        </div>
        <span className="sl-hero__action">
          Найти активность <ArrowRight width={20} aria-hidden="true" />
        </span>
      </TransitionLink>
      <article className="sl-hero sl-hero--organize">
        <svg className="sl-hero__landscape" viewBox="0 0 600 330" preserveAspectRatio="none" aria-hidden="true">
          <path d="M455-20C478 36 345 44 385 100C429 153 344 181 368 229C389 277 337 306 364 350H620V-20Z" />
        </svg>
        <span className="sl-hero__portrait" aria-hidden="true">
          <HeroPortrait
            src="/sportlink/community-organizer-senior.png"
            sizes="(max-width: 600px) 75vw, (max-width: 1000px) 48vw, 29vw"
          />
        </span>
        <div className="sl-hero__copy">
          <h2>
            хочу
            <br /> организовать
          </h2>
          <strong>собрать людей</strong>
          <p>Предложи встречу и пригласи людей.</p>
        </div>
        <div className="sl-hero__create">
          <CreateEventLink className="sl-hero__trigger">
            <span className="sl-hero__action">
              Создать встречу <ArrowRight width={20} aria-hidden="true" />
            </span>
          </CreateEventLink>
        </div>
      </article>
    </section>
  );
};

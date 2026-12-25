import { cn } from '@/shared/lib/cn';
import { PropsWithChildren, ReactNode, useId } from 'react';
import styles from './ErrorScreen.module.css';

export type IErrorScreenCode = '403' | '404' | '500';

const DEFAULT_COPY: Record<IErrorScreenCode, { title: string; description: string }> = {
  '404': {
    title: 'Страница не найдена',
    description: 'Такой страницы нет или она переехала. Проверьте адрес или вернитесь на главную.',
  },
  '403': {
    title: 'Нет доступа',
    description: 'У этого аккаунта нет прав на эту страницу. Войдите другим аккаунтом или вернитесь на главную.',
  },
  '500': {
    title: 'Что-то пошло не так',
    description: 'Произошла непредвиденная ошибка. Попробуйте ещё раз или вернитесь на главную страницу.',
  },
};

export interface IErrorScreenProps extends PropsWithChildren {
  code: IErrorScreenCode;
  title?: string;
  description?: ReactNode;
  note?: string;
  className?: string;
}

/**
 * Рендерит страницу ошибки во всю ширину контейнера: подпись «Ошибка 404», заголовок, пояснение, действия из
 * `children` (кнопки, ссылки) и крупный код на волне, как у панелей главной. На широком экране код стоит справа,
 * на узком — полосой сверху. Без `title` и `description` берёт стандартный текст для `code`; `note` — мелкая
 * служебная строка под действиями, например номер ошибки для поддержки. Крупный код декоративен: диктор читает
 * подпись. В `<main>` не оборачивается — это делает страница.
 */
export const ErrorScreen = ({ code, title, description, note, className, children }: IErrorScreenProps) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} data-code={code} className={cn(styles.root, className)}>
      <div aria-hidden="true" className={styles.art}>
        <svg className="sl-hero__landscape" viewBox="0 0 600 330" preserveAspectRatio="none">
          <path d="M92-20C40 34 150 82 96 136S44 214 104 262C150 300 70 324 96 350H620V-20Z" />
        </svg>
        <p className={styles.code}>{code}</p>
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Ошибка {code}</p>
        <h1 id={titleId} className={styles.title}>
          {title ?? DEFAULT_COPY[code].title}
        </h1>
        <div className={styles.description}>{description ?? DEFAULT_COPY[code].description}</div>
        {children && <div className={styles.actions}>{children}</div>}
        {note && <p className={styles.note}>{note}</p>}
      </div>
    </section>
  );
};

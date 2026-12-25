'use client';

import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import '@/shared/ui/theme/globals.css';
import { Button } from '@heroui/react';
import { FC, useEffect } from 'react';

interface IGlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Ошибка самого корневого макета: страница целиком заменяется, поэтому свои `html` и `body` и обычные ссылки. */
const GlobalError: FC<IGlobalErrorProps> = ({ error, reset }) => {
  useEffect(() => {
    console.error(error, error.digest);
  }, [error]);

  return (
    <html lang="ru">
      <body>
        <main className="sl-page grid min-h-dvh content-center">
          <ErrorScreen code="500" note={error.digest ? `Код ошибки: ${error.digest}` : undefined}>
            <Button type="button" className={primaryButtonClassName} onPress={() => reset()}>
              Попробовать снова
            </Button>
            {/* Обычная ссылка: после сбоя корневого макета нужна полная перезагрузка, а не клиентский переход */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className={secondaryButtonClassName}>
              На главную
            </a>
          </ErrorScreen>
        </main>
      </body>
    </html>
  );
};

export default GlobalError;

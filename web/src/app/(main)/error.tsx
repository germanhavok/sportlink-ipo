'use client';

import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { FC, useEffect } from 'react';

export interface IErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const Error: FC<IErrorProps> = ({ error, reset }) => {
  useEffect(() => {
    console.error(error, error.digest);
  }, [error]);

  return (
    <main className="sl-page">
      <ErrorScreen code="500" note={error.digest ? `Код ошибки: ${error.digest}` : undefined}>
        <Button type="button" className={primaryButtonClassName} onPress={() => reset()}>
          Попробовать снова
        </Button>
        <TransitionLink href={ERoutesEnum.Home} className={secondaryButtonClassName}>
          На главную
        </TransitionLink>
      </ErrorScreen>
    </main>
  );
};

export default Error;

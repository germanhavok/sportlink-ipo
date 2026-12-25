import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Страница не найдена — SportLink' };

/** Запасной 404 корневого макета, без шапки: основной показывает `(main)/not-found`. */
const RootNotFound = () => (
  <main className="sl-page grid min-h-dvh content-center">
    <ErrorScreen code="404">
      <TransitionLink href="/" className={primaryButtonClassName}>
        На главную
      </TransitionLink>
    </ErrorScreen>
  </main>
);

export default RootNotFound;

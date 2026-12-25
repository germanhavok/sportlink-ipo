import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Страница не найдена — SportLink' };

const NotFound = () => (
  <main className="sl-page">
    <ErrorScreen code="404">
      <TransitionLink href={ERoutesEnum.Home} className={primaryButtonClassName}>
        На главную
      </TransitionLink>
      <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
        Найти активность
      </TransitionLink>
    </ErrorScreen>
  </main>
);

export default NotFound;

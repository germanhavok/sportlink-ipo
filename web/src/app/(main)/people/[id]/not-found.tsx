import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';

const NotFound = () => (
  <main className="sl-page">
    <ErrorScreen
      code="404"
      title="Страница недоступна"
      description="Такой публичной страницы нет или участник закрыл её."
    >
      <TransitionLink href={ERoutesEnum.Home} className={primaryButtonClassName}>
        На главную
      </TransitionLink>
      <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
        Найти встречу
      </TransitionLink>
    </ErrorScreen>
  </main>
);

export default NotFound;

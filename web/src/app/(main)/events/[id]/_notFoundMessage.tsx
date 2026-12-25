import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';

/** Мероприятие не найдено, снято с публикации или ещё не опубликовано. */
export const EventNotFoundMessage = () => (
  <ErrorScreen
    code="404"
    title="Мероприятие не найдено или снято с публикации"
    description="Возможно, ссылка устарела. Посмотрите другие мероприятия в календаре."
  >
    <TransitionLink href={ERoutesEnum.Events} className={primaryButtonClassName}>
      Все мероприятия
    </TransitionLink>
  </ErrorScreen>
);

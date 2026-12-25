import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';

/** Организация не найдена или ещё не прошла проверку администратором. */
export const OrganizationNotFoundMessage = () => (
  <ErrorScreen
    code="404"
    title="Организация не найдена"
    description="Возможно, ссылка устарела или организация ещё не прошла проверку администратором. Посмотрите другие организации в общем списке."
  >
    <TransitionLink href={ERoutesEnum.Organizations} className={primaryButtonClassName}>
      Все организации
    </TransitionLink>
  </ErrorScreen>
);

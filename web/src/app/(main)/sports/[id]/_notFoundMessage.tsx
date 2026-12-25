import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';

/** Вида спорта нет в справочнике: ссылка устарела или вид спорта удалён. */
export const SportNotFoundMessage = () => (
  <ErrorScreen
    code="404"
    title="Вид спорта не найден"
    description="Возможно, ссылка устарела или вид спорта убрали из справочника. Посмотрите другие виды спорта в каталоге."
  >
    <TransitionLink href={ERoutesEnum.Sports} className={primaryButtonClassName}>
      Все виды спорта
    </TransitionLink>
  </ErrorScreen>
);

import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';

export default function NotFound() {
  return (
    <main className="sl-page">
      <ErrorScreen code="404" title="Пост не найден" description="Проверьте адрес страницы или откройте ленту.">
        <TransitionLink href={ERoutesEnum.Feed} className={primaryButtonClassName}>
          В ленту
        </TransitionLink>
      </ErrorScreen>
    </main>
  );
}

import { AccessibilitySettingsButton } from '@/features/accessibility';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';

/** Рендерит сгруппированную навигацию по разделам сайта и кнопку настройки доступности. */
export const SiteFooter = () => (
  <footer className="sl-footer sl-container">
    <div className="sl-footer__row">
      <div className="sl-footer__intro">
        <TransitionLink href={ERoutesEnum.Home} className="sl-footer__brand">
          SportLink
        </TransitionLink>
        <p>Спорт начинается с людей.</p>
        <AccessibilitySettingsButton />
      </div>
      <nav aria-label="Нижняя навигация">
        <div className="sl-footer__group">
          <h2>Открывайте спорт</h2>
          <ul>
            <li>
              <TransitionLink href={ERoutesEnum.ForYou}>Для вас</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.Events}>Найти активность</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.Sports}>Виды спорта</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.Organizations}>Организации</TransitionLink>
            </li>
          </ul>
        </div>
        <div className="sl-footer__group">
          <h2>Личный кабинет</h2>
          <ul>
            <li>
              <TransitionLink href={ERoutesEnum.Profile}>Мой профиль</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.Feed}>Лента</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.MyParticipations}>Мои участия</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.MyEvents}>Мои мероприятия</TransitionLink>
            </li>
          </ul>
        </div>
        <div className="sl-footer__group">
          <h2>Организаторам</h2>
          <ul>
            <li>
              <TransitionLink href={ERoutesEnum.CreateEvent}>Создать мероприятие</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.MyOrganization}>Кабинет организации</TransitionLink>
            </li>
            <li>
              <TransitionLink href={ERoutesEnum.Register}>Создать аккаунт</TransitionLink>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  </footer>
);

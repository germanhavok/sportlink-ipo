import { AccountMenu } from '@/features/account-menu';
import { GlobalSearch } from '@/features/global-search';
import { NotificationsBell } from '@/features/notifications-bell';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { SportLinkBrand } from '@/shared/ui/SportLinkBrand';
import { ThemeToggle } from '@/shared/ui/theme/ui/ThemeToggle';
import { cookies } from 'next/headers';
import { MobileSiteMenu } from './MobileSiteMenu';
import { SiteHeaderFrame } from './SiteHeaderFrame';
import { SiteNavigation } from './SiteNavigation';

/** Рендерит навигацию и поиск; на телефоне убирает разделы и аккаунт в выдвижное меню. */
export const SiteHeader = async () => {
  const theme = (await cookies()).get(ECookiesEnum.Theme)?.value === 'dark' ? 'dark' : 'light';

  return (
    <SiteHeaderFrame>
      <div className="sl-header__bar">
        <div className="sl-header__left">
          <SportLinkBrand />
          <div className="sl-header__actions">
            <div className="sl-header__desktop-action">
              <AccountMenu />
            </div>
            <NotificationsBell />
            <div className="sl-header__desktop-action">
              <ThemeToggle initialTheme={theme} />
            </div>
          </div>
        </div>
        <span className="sl-header__divider" aria-hidden="true" />
        <div className="sl-header__content">
          <div className="sl-header__desktop-navigation">
            <SiteNavigation />
          </div>
          <GlobalSearch className="sl-header__search" />
          <MobileSiteMenu initialTheme={theme} />
        </div>
      </div>
    </SiteHeaderFrame>
  );
};

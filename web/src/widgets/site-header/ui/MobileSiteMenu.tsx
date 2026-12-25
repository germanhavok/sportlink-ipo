'use client';

import { AccountMenu } from '@/features/account-menu';
import { CreateEventLink } from '@/features/account-menu/ui/CreateEventLink';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ThemeToggle } from '@/shared/ui/theme/ui/ThemeToggle';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Bars } from '@gravity-ui/icons';
import { Drawer } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type MouseEvent } from 'react';
import styles from './MobileSiteMenu.module.css';
import { SiteNavigation } from './SiteNavigation';

interface IMobileSiteMenuProps {
  initialTheme: 'light' | 'dark';
}

/** Открывает мобильную навигацию в модальной панели и закрывает её при выборе действия или переходе на десктоп. */
export const MobileSiteMenu = ({ initialTheme }: IMobileSiteMenuProps) => {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isOpen = openPath === pathname;
  const close = () => setOpenPath(null);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnHistory = () => setOpenPath(null);
    const closeOnDesktop = () => {
      if (desktop.matches) setOpenPath(null);
    };
    desktop.addEventListener('change', closeOnDesktop);
    window.addEventListener('popstate', closeOnHistory);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      window.removeEventListener('popstate', closeOnHistory);
    };
  }, []);

  const closeOnNavigate = (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('a[href]')) {
      close();
    }
  };

  return (
    <Drawer.Root isOpen={isOpen} onOpenChange={(open) => setOpenPath(open ? pathname : null)}>
      <Drawer.Trigger className={`sl-header-action sl-header-action--icon ${styles.trigger}`} aria-label="Открыть меню">
        <Bars width={24} height={24} aria-hidden="true" />
      </Drawer.Trigger>
      <Drawer.Backdrop className={styles.backdrop}>
        <Drawer.Content placement="right">
          <Drawer.Dialog className={styles.dialog}>
            <Drawer.Header className={styles.header}>
              <Drawer.Heading className={styles.heading}>Меню</Drawer.Heading>
              <Drawer.CloseTrigger aria-label="Закрыть меню" className={styles.close} />
            </Drawer.Header>
            <Drawer.Body className={styles.body}>
              <div className={styles.account}>
                <AccountMenu className={styles.accountButton} onAction={close} />
              </div>
              <div className={styles.navigation} onClick={closeOnNavigate}>
                <TransitionLink
                  href={ERoutesEnum.Events}
                  className="sl-navigation__link"
                  aria-current={
                    pathname === ERoutesEnum.Events || pathname.startsWith(`${ERoutesEnum.Events}/`)
                      ? 'page'
                      : undefined
                  }
                >
                  Найти активность
                </TransitionLink>
                <SiteNavigation />
              </div>
              <div className={styles.create}>
                <CreateEventLink className={styles.createButton} onAction={close} />
              </div>
            </Drawer.Body>
            <Drawer.Footer className={styles.footer}>
              <span>Тема оформления</span>
              <ThemeToggle initialTheme={initialTheme} />
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer.Root>
  );
};

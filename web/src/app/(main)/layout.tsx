import { MatchAccuracy } from '@/widgets/recommendations';
import { SiteHeader } from '@/widgets/site-header';
import { SiteFooter } from '@/widgets/site-header/ui/SiteFooter';
import { FC, PropsWithChildren, ViewTransition } from 'react';

/**
 * Шапка стоит вне `ViewTransition`: React проставляет верхним DOM-узлам границы inline `view-transition-name`
 * с классом `root-transition`, и это перебило бы `view-transition-name: header` — шапка мигала бы
 * вместе с контентом при каждом обновлении в переходе (навигация, раскрытие Suspense).
 */
const MainLayout: FC<Readonly<PropsWithChildren>> = ({ children }) => {
  return (
    <>
      <SiteHeader />
      <ViewTransition default="root-transition">
        <MatchAccuracy className="sl-container mt-6" />
        {children}
        <SiteFooter />
      </ViewTransition>
    </>
  );
};

export default MainLayout;

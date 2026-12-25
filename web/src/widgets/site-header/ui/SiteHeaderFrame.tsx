'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Сохраняет якорные переходы ниже липкой шапки при переносе кнопок и изменении ширины окна. */
export const SiteHeaderFrame = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    const updateOffset = () => {
      document.documentElement.style.setProperty(
        '--sl-header-height',
        `${Math.ceil(header.getBoundingClientRect().height)}px`,
      );
    };
    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--sl-header-height');
    };
  }, []);

  return (
    <header ref={ref} className="sl-header sl-container">
      {children}
    </header>
  );
};

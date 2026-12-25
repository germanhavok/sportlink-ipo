'use client';

import { useState, type ReactNode } from 'react';

interface IHeaderHintProps {
  children: ReactNode;
  text: string;
  id?: string;
  align?: 'start' | 'end';
}

/** Показывает подсказку при наведении и клавиатурном фокусе; скрывает её после нажатия или Escape до ухода указателя или фокуса. */
export const HeaderHint = ({ children, text, id, align = 'end' }: IHeaderHintProps) => {
  const [dismissed, setDismissed] = useState(false);

  return (
    <span
      className="sl-header-hint-trigger"
      data-hint-dismissed={dismissed || undefined}
      data-hint-align={align}
      onClickCapture={() => setDismissed(true)}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') setDismissed(true);
      }}
      onPointerLeave={() => setDismissed(false)}
      onBlurCapture={() => setDismissed(false)}
    >
      {children}
      <span id={id} role="tooltip" className="sl-header-hint">
        {text}
      </span>
    </span>
  );
};

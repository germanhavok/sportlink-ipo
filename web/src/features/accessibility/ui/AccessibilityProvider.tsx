'use client';

import { PropsWithChildren, useEffect } from 'react';
import { useAccessibilityStore } from '../model/store';

/** Синхронизирует панель с cookie после гидратации и переносит прежние настройки; сервер уже применяет cookie к html. */
export const AccessibilityProvider = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    useAccessibilityStore.getState().restore();
  }, []);

  return children;
};

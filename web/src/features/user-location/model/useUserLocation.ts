import { useEffect } from 'react';
import { hasLocationConsent, useUserLocationStore } from './userLocationStore';

/**
 * Место человека для подборки и «Ближе ко мне». Если согласие уже давали, при первом показе
 * место спрашивается само; иначе — только по кнопке.
 */
export const useUserLocation = () => {
  const status = useUserLocationStore((store) => store.status);
  const point = useUserLocationStore((store) => store.point);
  const locate = useUserLocationStore((store) => store.locate);
  const forget = useUserLocationStore((store) => store.forget);

  useEffect(() => {
    if (useUserLocationStore.getState().status === 'idle' && hasLocationConsent()) {
      useUserLocationStore.getState().locate();
    }
  }, []);

  return { status, point, locate, forget };
};

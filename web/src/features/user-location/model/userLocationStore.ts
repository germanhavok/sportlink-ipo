import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import type { IGeoPoint } from '@/shared/lib/geo';
import { deleteCookie, getCookie, setCookie } from 'cookies-next';
import { create } from 'zustand';

/** `idle` — место не спрашивали; `denied` — браузер отказал или не смог определить; `unsupported` — не умеет. */
export type IUserLocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unsupported';

export interface IUserLocationStore {
  status: IUserLocationStatus;
  /** Точка живёт только в памяти вкладки: на сервер уходит в запросе, но там не хранится. */
  point: IGeoPoint | null;
  /** Спрашивает место у браузера; при успехе запоминает согласие, чтобы в следующий раз не нажимать кнопку. */
  locate: () => void;
  /** «Не учитывать»: забывает точку и согласие — расстояние снова от центра Москвы. */
  forget: () => void;
}

const GEOLOCATION_OPTIONS: PositionOptions = { timeout: 10_000, maximumAge: 5 * 60_000 };

export const useUserLocationStore = create<IUserLocationStore>((set, get) => ({
  status: 'idle',
  point: null,
  locate: () => {
    if (get().status === 'locating') {
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      set({ status: 'unsupported', point: null });
      return;
    }
    set({ status: 'locating' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCookie(ECookiesEnum.UseMyLocation, '1', baseCookieOptions);
        set({ status: 'ready', point: { lat: coords.latitude, lng: coords.longitude } });
      },
      (error) => {
        // Запрет — повод забыть согласие; таймаут или сбой — нет: в следующий раз может получиться.
        if (error.code === error.PERMISSION_DENIED) {
          deleteCookie(ECookiesEnum.UseMyLocation, { path: baseCookieOptions.path });
        }
        set({ status: 'denied', point: null });
      },
      GEOLOCATION_OPTIONS,
    );
  },
  forget: () => {
    deleteCookie(ECookiesEnum.UseMyLocation, { path: baseCookieOptions.path });
    set({ status: 'idle', point: null });
  },
}));

/** Человек уже разрешал учитывать место — можно спросить браузер без нажатия кнопки. */
export const hasLocationConsent = (): boolean => getCookie(ECookiesEnum.UseMyLocation) === '1';

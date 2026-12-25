'use client';

import { cn } from '@/shared/lib/cn';
import { ghostButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { MapPin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { IUserLocationStatus } from '../model/userLocationStore';
import { useUserLocation } from '../model/useUserLocation';

const STATUS_TEXT: Record<IUserLocationStatus, string> = {
  idle: 'Расстояние считаем от центра Москвы.',
  locating: 'Определяем, где вы…',
  ready: 'Расстояние считаем от того места, где вы сейчас.',
  denied:
    'Не удалось определить место — считаем от центра Москвы. Разрешите доступ к геолокации в настройках браузера и нажмите ещё раз.',
  unsupported: 'Браузер не умеет определять место — считаем от центра Москвы.',
};

export interface IUserLocationControlProps {
  className?: string;
}

/** Кнопка «Учесть, где я» и понятный текст, от какой точки считается расстояние. */
export const UserLocationControl = ({ className }: IUserLocationControlProps) => {
  const { status, locate, forget } = useUserLocation();

  return (
    <div className={cn('flex flex-col gap-2 tablet-sm:flex-row tablet-sm:items-center tablet-sm:gap-4', className)}>
      {status === 'ready' ? (
        <Button type="button" className={cn(ghostButtonClassName, 'self-start')} onPress={forget}>
          Не учитывать
        </Button>
      ) : (
        status !== 'unsupported' && (
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'self-start')}
            isPending={status === 'locating'}
            onPress={locate}
          >
            <MapPin aria-hidden="true" width={18} height={18} />
            Учесть, где я
          </Button>
        )
      )}
      <p role="status" className="text-base text-zinc-600">
        {STATUS_TEXT[status]}
      </p>
    </div>
  );
};

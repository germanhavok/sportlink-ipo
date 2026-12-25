'use client';

import type { IEventDto } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { YandexMap } from '@/shared/ui/YandexMap';
import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { useState } from 'react';
import { getRouteUrl } from '../model/eventDetails';

export interface IEventWhereProps {
  event: IEventDto;
  className?: string;
}

const MAP_ZOOM = 15;
const isCoordinate = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Раскрывает реальную карту и построение маршрута офлайн-встречи с координатами. Адрес показан в характеристиках встречи. */
export const EventWhere = ({ event, className }: IEventWhereProps) => {
  const [expanded, setExpanded] = useState(false);
  const { latitude, longitude } = event;
  if (event.locationType === 'online' || !isCoordinate(latitude) || !isCoordinate(longitude)) return null;

  return (
    <details className={cn('sl-event-map', className)} onToggle={(toggle) => setExpanded(toggle.currentTarget.open)}>
      <summary>Место на карте</summary>
      <div className="sl-event-map__content">
        {expanded && (
          <YandexMap
            center={[longitude, latitude]}
            zoom={MAP_ZOOM}
            markers={[{ id: String(event.id), coordinates: [longitude, latitude], title: event.location }]}
            label={`Карта: ${event.location}`}
            className="h-56 tablet-md:h-72"
          />
        )}
        <a
          href={getRouteUrl(latitude, longitude)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(secondaryButtonClassName, 'w-full mobile-lg:w-fit')}
        >
          Построить маршрут
          <ArrowUpRightFromSquare width={18} height={18} aria-hidden="true" />
          <span className="sr-only">(откроется в новой вкладке)</span>
        </a>
      </div>
    </details>
  );
};

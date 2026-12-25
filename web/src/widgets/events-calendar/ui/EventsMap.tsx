'use client';

import type { IEvent } from '@/entities/event';
import { DEFAULT_MAP_ZOOM, MOSCOW_CENTER, USER_LOCATION_ZOOM } from '@/shared/lib/geo';
import { YandexMap, type ILngLat, type IYandexMapMarker } from '@/shared/ui/YandexMap';
import { Button } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';
import { buildMapMarkers } from '../model/mapMarkers';
import { MapEventPopup } from './MapEventPopup';

interface IEventsMapProps {
  events: IEvent[];
  onOpen: (event: IEvent) => void;
}

type IGeoState = 'idle' | 'loading' | 'denied' | 'unsupported';

/**
 * Рендерит мероприятия периода на карте: одна метка на точку, по нажатию открывает краткую карточку.
 * «Моё место» перемещает карту по геолокации браузера. Онлайн-встречи и встречи без координат
 * доступны в отдельном режиме «Список»; под картой списков нет.
 */
export const EventsMap = ({ events, onOpen }: IEventsMapProps) => {
  const [userCenter, setUserCenter] = useState<ILngLat>();
  const [geoState, setGeoState] = useState<IGeoState>('idle');

  const { markers, places, withoutCoordinates } = useMemo(() => buildMapMarkers(events), [events]);
  const eventsOnMap = useMemo(
    () => [...places.values()].reduce((sum, place) => sum + place.events.length, 0),
    [places],
  );
  const renderPopup = useCallback(
    (marker: IYandexMapMarker) => {
      const placeEvents = places.get(marker.id)?.events ?? [];
      return placeEvents.length ? (
        <MapEventPopup location={placeEvents[0].location} events={placeEvents} onOpen={onOpen} />
      ) : null;
    },
    [places, onOpen],
  );

  const locateUser = () => {
    if (!('geolocation' in navigator)) {
      setGeoState('unsupported');
      return;
    }
    setGeoState('loading');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserCenter([coords.longitude, coords.latitude]);
        setGeoState('idle');
      },
      () => setGeoState('denied'),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const geoMessage =
    geoState === 'denied'
      ? 'Не удалось определить место. Разрешите доступ к геолокации в браузере или найдите место на карте вручную.'
      : geoState === 'unsupported'
        ? 'Браузер не умеет определять место. Найдите его на карте вручную.'
        : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          className="min-h-12 text-base"
          isPending={geoState === 'loading'}
          onPress={locateUser}
        >
          Моё место
        </Button>
        <p className="text-base text-muted" role="status">
          {geoMessage ?? `На карте мероприятий: ${eventsOnMap}`}
        </p>
      </div>

      <YandexMap
        center={userCenter ?? MOSCOW_CENTER}
        zoom={userCenter ? USER_LOCATION_ZOOM : DEFAULT_MAP_ZOOM}
        markers={markers}
        fitMarkers={markers.length > 0 && !userCenter}
        label="Карта мероприятий"
        className="h-[32rem] rounded-2xl"
        renderPopup={renderPopup}
      />

      {withoutCoordinates.length > 0 && (
        <p className="text-base text-muted">
          Без точки на карте: {withoutCoordinates.length}. Посмотрите их в режиме «Список».
        </p>
      )}
    </div>
  );
};

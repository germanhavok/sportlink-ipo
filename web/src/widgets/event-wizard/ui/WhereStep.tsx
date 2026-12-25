'use client';

import { LOCATION_TYPE_LABELS } from '@/entities/event';
import type { IEventWizardValues, ILocationType } from '@/features/event-wizard';
import { reverseGeocode, suggestGeocode, type IGeocodeSuggestion } from '@/shared/api/geocode/geocodeLocation';
import { cn } from '@/shared/lib/cn';
import { MOSCOW_CENTER } from '@/shared/lib/geo';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { YandexMap, type ILngLat } from '@/shared/ui/YandexMap';
import { Button } from '@heroui/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Control, UseFormSetValue, useWatch } from 'react-hook-form';
import { LockedField } from './blocks/LockedField';

const PLACE_MARKER_ID = 'place';
const ADDRESS_DEBOUNCE_MS = 400;

const LOCATION_OPTIONS: { value: ILocationType; label: string }[] = [
  { value: 'offline', label: 'Офлайн' },
  { value: 'online', label: 'Онлайн' },
];

export interface IWhereStepProps {
  control: Control<IEventWizardValues>;
  setValue: UseFormSetValue<IEventWizardValues>;
  locationLocked: boolean;
}

const suggestionClassName = cn(
  'flex min-h-12 w-full items-center rounded-xl border border-zinc-300 bg-background px-4 text-left text-base',
  'outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2',
);

/**
 * Рендерит шаг «Где» с адресом и картой для офлайн-встречи или ссылкой для онлайн-встречи.
 * Автоматически заполняет адрес после выбора точки на карте, переноса метки или геолокации.
 * Ручная правка адреса и смена формата отменяют поиск, чтобы его ответ не затёр новый выбор.
 * При ошибке геокодера сохраняет координаты и позволяет ввести адрес вручную.
 */
export const WhereStep = ({ control, setValue, locationLocked }: IWhereStepProps) => {
  const locationType = useWatch({ control, name: 'locationType' });
  const location = useWatch({ control, name: 'location' });
  const latitude = useWatch({ control, name: 'latitude' });
  const longitude = useWatch({ control, name: 'longitude' });
  const [suggestionState, setSuggestionState] = useState<{ query: string; items: IGeocodeSuggestion[] }>({
    query: '',
    items: [],
  });
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [settledLocation, setSettledLocation] = useState<string | null>(null);
  const [pinnedPoint, setPinnedPoint] = useState<ILngLat | null>(null);
  const pinRequest = useRef<AbortController | null>(null);
  const point: ILngLat | null = latitude !== null && longitude !== null ? [longitude, latitude] : null;

  const canSuggest = locationType === 'offline' && location.trim().length >= 3 && location !== settledLocation;
  const suggestions = canSuggest && suggestionState.query === location ? suggestionState.items : [];
  // Ответ геокодера ещё не пришёл (включая паузу дебаунса): вместо пустоты показываем заготовку вариантов
  const suggestionsLoading = canSuggest && suggestionState.query !== location;
  const [resolvingPin, setResolvingPin] = useState(false);

  useEffect(() => {
    if (!canSuggest) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      suggestGeocode(location, controller.signal)
        .then((next) => {
          if (!controller.signal.aborted) {
            setSuggestionState({ query: location, items: next });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestionState({ query: location, items: [] });
          }
        });
    }, ADDRESS_DEBOUNCE_MS);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [canSuggest, location]);

  const setPoint = (next: ILngLat) => {
    setValue('longitude', next[0], { shouldValidate: true, shouldDirty: true });
    setValue('latitude', next[1], { shouldValidate: true, shouldDirty: true });
  };

  const applyAddress = (label: string) => {
    setValue('location', label, { shouldValidate: true, shouldDirty: true });
    setSettledLocation(label);
  };

  const cancelPinLookup = () => {
    pinRequest.current?.abort();
    setPinnedPoint(null);
    setResolvingPin(false);
    return undefined;
  };

  const pinPoint = (next: ILngLat) => {
    pinRequest.current?.abort();
    setPoint(next);
    setPinnedPoint(next);
    setResolvingPin(true);
  };

  const receivePinAddress = useEffectEvent((label: string) => {
    if (locationType === 'offline') applyAddress(label);
  });

  useEffect(() => {
    if (!pinnedPoint || locationType !== 'offline') {
      return;
    }

    const controller = new AbortController();
    pinRequest.current = controller;
    reverseGeocode(pinnedPoint, controller.signal)
      .then((label) => {
        if (label && !controller.signal.aborted) receivePinAddress(label);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setResolvingPin(false);
      });

    return () => controller.abort();
  }, [pinnedPoint, locationType]);

  const useMyPlace = () => {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage('Браузер не сообщил место. Укажите адрес или перетащите метку.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        pinPoint([position.coords.longitude, position.coords.latitude]);
        setGeoMessage(null);
      },
      () => setGeoMessage('Не удалось определить место. Разрешите геолокацию или укажите адрес.'),
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {locationLocked ? (
        <LockedField label="Где проходит встреча" value={LOCATION_TYPE_LABELS[locationType]} />
      ) : (
        <FormSegmented<IEventWizardValues, ILocationType>
          control={control}
          name="locationType"
          label="Где проходит встреча"
          options={LOCATION_OPTIONS}
          onFieldChange={cancelPinLookup}
        />
      )}

      {locationType === 'offline' ? (
        <>
          <FormTextInput<IEventWizardValues>
            control={control}
            name="location"
            label="Адрес"
            placeholder="Москва, улица и дом"
            onFieldChange={cancelPinLookup}
          />
          {resolvingPin && (
            <div role="status" aria-label="Определяем адрес по точке на карте">
              <Skeleton className="h-6 w-72 max-w-full rounded-md" />
              <span className="sr-only">Определяем адрес по точке на карте…</span>
            </div>
          )}
          {suggestionsLoading && !resolvingPin && (
            <div role="status" aria-label="Подбираем варианты адреса" className="flex flex-col gap-2">
              <Skeleton count={2} className="h-12 w-full rounded-xl" containerClassName="gap-2" />
              <span className="sr-only">Подбираем варианты адреса…</span>
            </div>
          )}
          {suggestions.length > 0 && (
            <div role="group" aria-label="Варианты адреса" className="flex flex-col gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={`${suggestion.label}-${suggestion.point.join(',')}`}
                  type="button"
                  className={suggestionClassName}
                  onClick={() => {
                    cancelPinLookup();
                    applyAddress(suggestion.label);
                    setPoint(suggestion.point);
                  }}
                >
                  {suggestion.label}
                </button>
              ))}
            </div>
          )}
          <Button type="button" className={cn(secondaryButtonClassName, 'self-start')} onPress={useMyPlace}>
            Моё место
          </Button>
          {geoMessage && <p className="text-base text-zinc-600">{geoMessage}</p>}
          <YandexMap
            center={point ?? MOSCOW_CENTER}
            zoom={point ? 15 : 11}
            className="h-64"
            label="Точка встречи"
            markers={[{ id: PLACE_MARKER_ID, coordinates: point ?? MOSCOW_CENTER, title: 'Место встречи' }]}
            draggableMarkerId={PLACE_MARKER_ID}
            onMarkerDragEnd={(_id, coordinates) => pinPoint(coordinates)}
            onMapClick={pinPoint}
          />
          <p className="text-base text-zinc-600">
            {point
              ? 'Если точка стоит не там, нажмите на нужное место карты или перетащите метку.'
              : 'Метка стоит в центре Москвы. Нажмите на место встречи на карте, перетащите метку или выберите адрес.'}
          </p>
        </>
      ) : (
        <FormTextInput<IEventWizardValues>
          control={control}
          name="onlineLink"
          label="Ссылка для участников"
          placeholder="https://discord.gg/…"
          type="url"
          autoComplete="off"
          description="Ссылка на встречу в Discord, Zoom, Telegram и т. п. Её увидят только вы и подтверждённые участники."
        />
      )}
    </div>
  );
};

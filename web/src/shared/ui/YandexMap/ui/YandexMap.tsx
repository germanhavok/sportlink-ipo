'use client';

import { cn } from '@/shared/lib/cn';
import { env } from '@/shared/lib/env';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Xmark } from '@gravity-ui/icons';
import { FC, ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadYmaps } from '../lib/loadYmaps';
import { ILngLat, IYMap, IYMapBehavior, IYMapBounds, IYMapEntity, IYMapTheme, IYmaps3 } from '../model/types';

export interface IYandexMapMarker {
  id: string;
  coordinates: ILngLat;
  title?: string;
  details?: string[];
  color?: string;
}

export interface IYandexMapProps {
  center: ILngLat;
  zoom?: number;
  markers?: IYandexMapMarker[];
  fitMarkers?: boolean;
  label?: string;
  className?: string;
  /** Нажатие на метку вместо встроенной карточки: карточку показывает вызывающий код. */
  onMarkerSelect?: (id: string) => void;
  /** Эту метку можно перетащить. Координаты после отпускания приходят в `onMarkerDragEnd`. */
  draggableMarkerId?: string;
  onMarkerDragEnd?: (id: string, coordinates: ILngLat) => void;
  /** Нажатие на пустое место карты (не на метку): координаты точки под курсором. */
  onMapClick?: (coordinates: ILngLat) => void;
  /** Видимая область карты: приходит после загрузки и после каждого сдвига или масштабирования. Углы — любые две противоположные, порядок не гарантирован. */
  onBoundsChange?: (bounds: IYMapBounds) => void;
  /** Содержимое карточки над выбранной меткой вместо встроенного заголовка и строк `details`. */
  renderPopup?: (marker: IYandexMapMarker, close: () => void) => ReactNode;
}

interface IMapInstance {
  ymaps3: IYmaps3;
  map: IYMap;
  popupHost: HTMLElement;
  popupMarker: IYMapEntity;
}

type IMapStatus = 'loading' | 'ready' | 'error';

const BEHAVIORS: IYMapBehavior[] = ['drag', 'pinchZoom', 'dblClick'];
const CONTROLS_PACKAGE = '@yandex/ymaps3-controls@0.0.1';
const LOCATION_TRANSITION_MS = 300;
const FIT_MARKERS_MARGIN_PX = 40;
const POPUP_Z_INDEX = 1000;
const DEFAULT_MARKER_COLOR = '#18181b';

const getPageTheme = (): IYMapTheme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

const getMarkersBounds = (markers: IYandexMapMarker[]): IYMapBounds => {
  const lngs = markers.map(({ coordinates: [lng] }) => lng);
  const lats = markers.map(({ coordinates: [, lat] }) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
};

/** Метка как у Яндекс Карт: круг с белым кольцом и «хвостиком», а под ним красная точка — настоящее место. */
const PIN_SVG = `<svg width="44" height="62" viewBox="0 0 44 62" aria-hidden="true" focusable="false" class="block drop-shadow-md">
  <circle cx="22" cy="22" r="22" fill="#fff" />
  <path d="M13.5 38 22 52l8.5-14Z" fill="#fff" />
  <circle data-pin-fill cx="22" cy="22" r="18" />
  <circle cx="22" cy="22" r="6" fill="#fff" />
  <circle cx="22" cy="58" r="4" fill="#ef4444" stroke="#fff" stroke-width="2" />
</svg>`;
/** Высота от верха метки до красной точки: за неё метка опирается на координаты. */
const PIN_ANCHOR_PX = 58;

const createMarkerElement = ({ title, color }: IYandexMapMarker, onSelect: () => void) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = cn(
    'block h-[62px] w-11 cursor-pointer rounded-full',
    'origin-[50%_58px] motion-safe:transition-transform hover:scale-110 focus-visible:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
  );
  element.style.translate = `-50% -${PIN_ANCHOR_PX}px`;
  element.innerHTML = PIN_SVG;
  element.querySelector('[data-pin-fill]')?.setAttribute('fill', color ?? DEFAULT_MARKER_COLOR);
  if (title) {
    element.title = title;
    element.setAttribute('aria-label', title);
  }
  element.addEventListener('click', onSelect);
  return element;
};

/**
 * Рендерит интерактивную карту Яндекс Карт v3 с точками `markers`. Скрипт API загружается
 * при монтировании с ключом из `NEXT_PUBLIC_YANDEX_MAPS_API_KEY`; без ключа или при ошибке
 * загрузки показывает сообщение вместо карты. Смена `center` и `zoom` плавно перемещает карту.
 * С `fitMarkers` карта вместо `center` и `zoom` подбирает масштаб так, чтобы были видны все метки.
 * Метка — как в Яндекс Картах: круг цвета `color` (без него тёмный) с белым кольцом и красной точкой под ним, с подсказкой `title`; по нажатию над ней открывается
 * карточка с `title` и строками `details`, закрывается крестиком или Escape. Метку с `draggableMarkerId`
 * можно перетащить: новые координаты приходят в `onMarkerDragEnd`; нажатие на пустое место карты
 * приходит в `onMapClick`. Схема карты следует
 * теме сайта (`data-theme` на `<html>`). Колесо мыши не масштабирует карту, чтобы не перехватывать
 * прокрутку страницы, — для этого есть кнопки масштаба. Логотип и копирайты остаются на месте:
 * это условие бесплатного использования API. Настройка скрытия иллюстраций не затрагивает карту.
 * Высоту задаёт `className`, по умолчанию 320 px.
 */
export const YandexMap: FC<IYandexMapProps> = ({
  center,
  zoom = 12,
  markers,
  fitMarkers = false,
  label = 'Карта',
  className,
  onMarkerSelect,
  draggableMarkerId,
  onMarkerDragEnd,
  onMapClick,
  onBoundsChange,
  renderPopup,
}) => {
  const apiKey = env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY;
  const containerRef = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<IMapInstance | null>(null);
  const [status, setStatus] = useState<IMapStatus>(apiKey ? 'loading' : 'error');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lng, lat] = center;
  const isFittingMarkers = fitMarkers && Boolean(markers?.length);
  const selectedMarker = markers?.find(({ id }) => id === selectedId);

  const reportBounds = useEffectEvent((bounds: IYMapBounds) => onBoundsChange?.(bounds));
  const reportClick = useEffectEvent((object: { type?: string } | undefined, coordinates: ILngLat) => {
    // Нажатие на метку обрабатывает сама метка; пустое место и значки объектов схемы — это карта
    if (object?.type !== 'marker') onMapClick?.(coordinates);
  });

  const createMap = useEffectEvent((ymaps3: IYmaps3, root: HTMLElement): IMapInstance => {
    const map = new ymaps3.YMap(
      root,
      {
        location: { center: [lng, lat], zoom },
        behaviors: BEHAVIORS,
        theme: getPageTheme(),
        zoomRounding: 'smooth',
        margin: [FIT_MARKERS_MARGIN_PX, FIT_MARKERS_MARGIN_PX, FIT_MARKERS_MARGIN_PX, FIT_MARKERS_MARGIN_PX],
      },
      [
        new ymaps3.YMapDefaultSchemeLayer({}),
        new ymaps3.YMapDefaultFeaturesLayer({}),
        // Область отдаём, когда карта остановилась: во время перетаскивания и анимации `mapInAction` равен true
        new ymaps3.YMapListener({
          layer: 'any',
          onUpdate: ({ location, mapInAction }) => {
            if (!mapInAction) reportBounds(location.bounds);
          },
          onClick: (object, event) => reportClick(object, event.coordinates),
        }),
      ],
    );
    const popupHost = document.createElement('div');
    const popupMarker = new ymaps3.YMapMarker({ coordinates: [lng, lat], zIndex: POPUP_Z_INDEX }, popupHost);
    return { ymaps3, map, popupHost, popupMarker };
  });

  useEffect(() => {
    if (!apiKey) {
      console.error('[YandexMap] NEXT_PUBLIC_YANDEX_MAPS_API_KEY не задан');
      return;
    }

    let isCancelled = false;
    let map: IYMap | null = null;
    const themeObserver = new MutationObserver(() => map?.update({ theme: getPageTheme() }));

    loadYmaps(apiKey)
      .then((ymaps3) => {
        if (isCancelled || !containerRef.current) {
          return;
        }
        const created = createMap(ymaps3, containerRef.current);
        map = created.map;
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        setInstance(created);
        setStatus('ready');
        return ymaps3.import(CONTROLS_PACKAGE).then(({ YMapZoomControl }) => {
          if (!isCancelled) {
            const controls = new ymaps3.YMapControls({ position: 'right' });
            controls.addChild(new YMapZoomControl({}));
            created.map.addChild(controls);
          }
        });
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          console.error('[YandexMap]', error);
          setStatus((current) => (current === 'ready' ? current : 'error'));
        }
      });

    return () => {
      isCancelled = true;
      themeObserver.disconnect();
      map?.destroy();
      setInstance(null);
    };
  }, [apiKey]);

  useEffect(() => {
    if (!isFittingMarkers) {
      instance?.map.update({ location: { center: [lng, lat], zoom, duration: LOCATION_TRANSITION_MS } });
    }
  }, [instance, isFittingMarkers, lng, lat, zoom]);

  useEffect(() => {
    if (!instance || !markers?.length) {
      return;
    }

    const { ymaps3, map } = instance;
    const entities = markers.map(
      (marker) =>
        new ymaps3.YMapMarker(
          {
            coordinates: marker.coordinates,
            draggable: marker.id === draggableMarkerId,
            onDragEnd:
              marker.id === draggableMarkerId ? (coordinates) => onMarkerDragEnd?.(marker.id, coordinates) : undefined,
          },
          createMarkerElement(marker, () => {
            if (onMarkerSelect) {
              onMarkerSelect(marker.id);
              return;
            }
            setSelectedId(marker.id);
            // Центрируем метку: карточка открывается над ней и не обрезается краем карты
            map.update({ location: { center: marker.coordinates, zoom: map.zoom, duration: LOCATION_TRANSITION_MS } });
          }),
        ),
    );
    entities.forEach((entity) => map.addChild(entity));

    if (fitMarkers) {
      const location =
        markers.length > 1 ? { bounds: getMarkersBounds(markers) } : { center: markers[0].coordinates, zoom };
      map.update({ location: { ...location, duration: LOCATION_TRANSITION_MS } });
    }

    return () => {
      entities.forEach((entity) => map.removeChild(entity));
    };
  }, [instance, markers, fitMarkers, zoom, onMarkerSelect, draggableMarkerId, onMarkerDragEnd]);

  useEffect(() => {
    if (!instance || !selectedMarker) {
      return;
    }

    const { map, popupMarker } = instance;
    popupMarker.update({ coordinates: selectedMarker.coordinates });
    map.addChild(popupMarker);

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedId(null);
      }
    };
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      map.removeChild(popupMarker);
    };
  }, [instance, selectedMarker]);

  return (
    <div
      role="region"
      data-a11y-keep-image
      aria-label={label}
      aria-busy={status === 'loading'}
      className={cn('relative h-80 w-full overflow-hidden rounded-xl bg-zinc-100', className)}
    >
      <div ref={containerRef} className="absolute inset-0" />
      {status === 'loading' && (
        <div role="status" aria-label="Загружаем карту" className="absolute inset-0">
          {/* Высоту задаёт абсолютный контейнер, поэтому h-full не схлопывается */}
          <Skeleton containerClassName="absolute inset-0" className="h-full w-full rounded-none" />
          <span className="sr-only">Загружаем карту</span>
        </div>
      )}
      {status === 'error' && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-zinc-600">
          Не удалось загрузить карту
        </p>
      )}
      {instance &&
        selectedMarker &&
        createPortal(
          <div
            role="dialog"
            aria-label={selectedMarker.title ?? 'Метка на карте'}
            className="absolute bottom-16 left-0 w-72 max-w-[calc(100vw-3rem)] -translate-x-1/2 rounded-xl bg-background p-4 text-foreground shadow-lg"
          >
            {renderPopup ? (
              <>
                <button
                  type="button"
                  aria-label="Закрыть"
                  className="absolute right-2 top-2 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent"
                  onClick={() => setSelectedId(null)}
                >
                  <Xmark width={16} height={16} aria-hidden />
                </button>
                {renderPopup(selectedMarker, () => setSelectedId(null))}
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  {selectedMarker.title && <p className="font-semibold">{selectedMarker.title}</p>}
                  <button
                    type="button"
                    aria-label="Закрыть"
                    className="-m-1 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full p-1 text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent"
                    onClick={() => setSelectedId(null)}
                  >
                    <Xmark width={16} height={16} aria-hidden />
                  </button>
                </div>
                {selectedMarker.details?.map((line) => (
                  <p key={line} className="mt-1 text-sm text-zinc-600">
                    {line}
                  </p>
                ))}
              </>
            )}
          </div>,
          instance.popupHost,
        )}
    </div>
  );
};

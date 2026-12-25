/**
 * Минимальное подмножество API Яндекс Карт v3, которое использует `YandexMap`.
 * Полные типы лежат в пакете `@yandex/ymaps3-types`; он не подключён, чтобы не добавлять зависимость.
 * Координаты в v3 всегда идут в порядке «долгота, широта».
 */

export type ILngLat = [lng: number, lat: number];

export type IYMapTheme = 'light' | 'dark';

export type IYMapBehavior = 'drag' | 'pinchZoom' | 'scrollZoom' | 'dblClick' | 'magnifier' | 'oneFingerZoom';

export type IYMapBounds = [southWest: ILngLat, northEast: ILngLat];

export type IYMapLocation = ({ center: ILngLat; zoom: number } | { bounds: IYMapBounds }) & { duration?: number };

export type IYMapMargin = [top: number, right: number, bottom: number, left: number];

export interface IYMapEntity {
  update(props: object): void;
}

export interface IYMapParent extends IYMapEntity {
  addChild(child: IYMapEntity): this;
  removeChild(child: IYMapEntity): this;
}

export interface IYMap extends IYMapParent {
  readonly center: ILngLat;
  readonly zoom: number;
  update(props: { location?: IYMapLocation; theme?: IYMapTheme }): void;
  destroy(): void;
}

export interface IYmaps3Controls {
  YMapZoomControl: new (props: object) => IYMapEntity;
}

export interface IYmaps3 {
  ready: Promise<void>;
  import(pkg: '@yandex/ymaps3-controls@0.0.1'): Promise<IYmaps3Controls>;
  YMap: new (
    root: HTMLElement,
    props: {
      location: IYMapLocation;
      behaviors?: IYMapBehavior[];
      theme?: IYMapTheme;
      margin?: IYMapMargin;
      zoomRounding?: 'snap' | 'smooth' | 'auto';
    },
    children?: IYMapEntity[],
  ) => IYMap;
  YMapDefaultSchemeLayer: new (props: object) => IYMapEntity;
  YMapDefaultFeaturesLayer: new (props: object) => IYMapEntity;
  YMapListener: new (props: {
    layer?: string;
    onUpdate?: (event: { location: { bounds: IYMapBounds }; mapInAction: boolean }) => void;
    /** Первый аргумент — объект под курсором: метка, объект схемы (`hotspot`), фигура или `undefined` на пустом месте. */
    onClick?: (object: { type?: string } | undefined, event: { coordinates: ILngLat }) => void;
  }) => IYMapEntity;
  YMapControls: new (props: { position: string }) => IYMapParent;
  YMapMarker: new (
    props: {
      coordinates: ILngLat;
      zIndex?: number;
      draggable?: boolean;
      onDragEnd?: (coordinates: ILngLat) => void;
    },
    element: HTMLElement,
  ) => IYMapEntity;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- расширение глобального Window
  interface Window {
    ymaps3?: IYmaps3;
  }
}

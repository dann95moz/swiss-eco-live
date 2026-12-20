export const LV95_CODE = 'EPSG:2056';
export const WGS84_CODE = 'EPSG:4326';

export const LV95_EXTENT: readonly [number, number, number, number] = [
  2420000, 1030000, 2900000, 1350000,
];

export const LV95_ORIGIN: readonly [number, number] = [2420000, 1350000];

export const LV95_RESOLUTIONS: readonly number[] = [
  4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750,
  1500, 1250, 1000, 750, 650, 500, 250, 100, 50, 20,
  10, 5, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
];

export const LV95_MATRIX_IDS: readonly string[] = LV95_RESOLUTIONS.map((_, i) => String(i));

function formatSwissInteger(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, "'");
}

export function formatLv95(e: number, n: number): string {
  return `${formatSwissInteger(e)} E, ${formatSwissInteger(n)} N`;
}

export function formatWgs84(lon: number, lat: number): string {
  const latHemisphere = lat >= 0 ? 'N' : 'S';
  const lonHemisphere = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latHemisphere}, ${Math.abs(lon).toFixed(4)}° ${lonHemisphere}`;
}

export type BasemapId = 'pixelkarte-grau' | 'pixelkarte-farbe' | 'swissimage';

export interface BasemapDefinition {
  readonly id: BasemapId;
  readonly layerId: string;
  readonly label: string;
}

export const BASEMAPS: readonly BasemapDefinition[] = [
  {
    id: 'pixelkarte-grau',
    layerId: 'ch.swisstopo.pixelkarte-grau',
    label: 'Gray',
  },
  {
    id: 'pixelkarte-farbe',
    layerId: 'ch.swisstopo.pixelkarte-farbe',
    label: 'Topo',
  },
  {
    id: 'swissimage',
    layerId: 'ch.swisstopo.swissimage',
    label: 'Aerial',
  },
];

export type ViewportPresetId = 'neuchatel' | 'romandy' | 'switzerland';

export interface ViewportPreset {
  readonly id: ViewportPresetId;
  readonly label: string;
  readonly center: readonly [number, number];
  readonly zoom: number;
}

export const VIEWPORT_PRESETS: readonly ViewportPreset[] = [
  {
    id: 'neuchatel',
    label: 'Neuchâtel',
    center: [2561500, 1204600],
    zoom: 20,
  },
  {
    id: 'romandy',
    label: 'Romandy',
    center: [2545000, 1175000],
    zoom: 16,
  },
  {
    id: 'switzerland',
    label: 'Switzerland',
    center: [2660000, 1190000],
    zoom: 15,
  },
];

export type OverlayId =
  | 'bfe-solar'
  | 'bafu-bln'
  | 'bafu-parks'
  | 'bafu-forests'
  | 'sitn-reserves';

export interface OverlayLayerState {
  readonly visible: boolean;
  readonly opacity: number;
}

export interface ThematicOverlayDefinition {
  readonly id: OverlayId;
  readonly layerId: string;
  readonly label: string;
  readonly sourceTag: string;
  readonly kind: 'wmts' | 'wms';
  readonly queryable: boolean;
  readonly defaultVisible: boolean;
  readonly defaultOpacity: number;
  readonly zIndex: number;
  readonly wmsUrl?: string;
  readonly wmsLayers?: string;
}

export const THEMATIC_OVERLAYS: readonly ThematicOverlayDefinition[] = [
  {
    id: 'bfe-solar',
    layerId: 'ch.bfe.solarenergie-eignung-daecher',
    label: 'Roof Solar Potential',
    sourceTag: 'BFE',
    kind: 'wmts',
    queryable: true,
    defaultVisible: true,
    defaultOpacity: 0.78,
    zIndex: 10,
  },
  {
    id: 'bafu-bln',
    layerId: 'ch.bafu.bundesinventare-bln',
    label: 'BLN Landscapes',
    sourceTag: 'BAFU',
    kind: 'wmts',
    queryable: true,
    defaultVisible: false,
    defaultOpacity: 0.55,
    zIndex: 11,
  },
  {
    id: 'bafu-parks',
    layerId: 'ch.bafu.schutzgebiete-paerke_nationaler_bedeutung',
    label: 'Swiss Parks',
    sourceTag: 'BAFU',
    kind: 'wmts',
    queryable: true,
    defaultVisible: false,
    defaultOpacity: 0.5,
    zIndex: 12,
  },
  {
    id: 'bafu-forests',
    layerId: 'ch.bafu.waldreservate',
    label: 'Forest Reserves',
    sourceTag: 'BAFU',
    kind: 'wmts',
    queryable: true,
    defaultVisible: false,
    defaultOpacity: 0.65,
    zIndex: 13,
  },
  {
    id: 'sitn-reserves',
    layerId: 'sitn.at216_at215',
    label: 'NE Reserves & Biotopes',
    sourceTag: 'SITN NE',
    kind: 'wms',
    queryable: false,
    defaultVisible: false,
    defaultOpacity: 0.7,
    zIndex: 14,
    wmsUrl: 'https://sitn.ne.ch/services/wms',
    wmsLayers: 'at216_reserves_naturelles,at215_biotopes',
  },
];

export function createInitialOverlayStates(): Record<OverlayId, OverlayLayerState> {
  return THEMATIC_OVERLAYS.reduce(
    (acc, def) => {
      acc[def.id] = { visible: def.defaultVisible, opacity: def.defaultOpacity };
      return acc;
    },
    {} as Record<OverlayId, OverlayLayerState>,
  );
}

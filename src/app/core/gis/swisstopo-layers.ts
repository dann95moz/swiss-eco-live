import TileLayer from 'ol/layer/Tile';
import type Projection from 'ol/proj/Projection';
import WMTS from 'ol/source/WMTS';
import WMTSTileGrid from 'ol/tilegrid/WMTS';
import { LV95_MATRIX_IDS, LV95_ORIGIN, LV95_RESOLUTIONS } from './lv95-projection';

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

export function createSwisstopoWmtsLayer(
  def: BasemapDefinition,
  projection: Projection,
  visible: boolean,
): TileLayer<WMTS> {
  const tileGrid = new WMTSTileGrid({
    origin: [...LV95_ORIGIN],
    resolutions: [...LV95_RESOLUTIONS],
    matrixIds: [...LV95_MATRIX_IDS],
    tileSize: 256,
  });

  const source = new WMTS({
    url: `https://wmts.geo.admin.ch/1.0.0/${def.layerId}/default/current/2056/{TileMatrix}/{TileCol}/{TileRow}.jpeg`,
    layer: def.layerId,
    matrixSet: '2056',
    format: 'image/jpeg',
    style: 'default',
    requestEncoding: 'REST',
    crossOrigin: 'anonymous',
    projection,
    tileGrid,
    attributions:
      '© <a href="https://www.swisstopo.admin.ch/" target="_blank" rel="noopener">swisstopo</a>',
  });

  return new TileLayer({
    source,
    visible,
    properties: {
      basemapId: def.id,
    },
  });
}

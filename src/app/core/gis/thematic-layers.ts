import TileLayer from 'ol/layer/Tile';
import type Projection from 'ol/proj/Projection';
import TileWMS from 'ol/source/TileWMS';
import WMTS from 'ol/source/WMTS';
import WMTSTileGrid from 'ol/tilegrid/WMTS';
import { LV95_MATRIX_IDS, LV95_ORIGIN, LV95_RESOLUTIONS } from './lv95-projection';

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

export function createThematicOverlayLayer(
  def: ThematicOverlayDefinition,
  projection: Projection,
  visible: boolean,
  opacity: number,
): TileLayer<WMTS | TileWMS> {
  if (def.kind === 'wms') {
    const wmsSource = new TileWMS({
      url: def.wmsUrl ?? '',
      params: {
        LAYERS: def.wmsLayers ?? '',
        VERSION: '1.3.0',
        FORMAT: 'image/png',
        TRANSPARENT: true,
      },
      projection,
      crossOrigin: 'anonymous',
      attributions:
        '© <a href="https://sitn.ne.ch/" target="_blank" rel="noopener">SITN Neuchâtel</a>',
    });

    return new TileLayer({
      source: wmsSource,
      visible,
      opacity,
      zIndex: def.zIndex,
      properties: { overlayId: def.id },
    });
  }

  const tileGrid = new WMTSTileGrid({
    origin: [...LV95_ORIGIN],
    resolutions: [...LV95_RESOLUTIONS],
    matrixIds: [...LV95_MATRIX_IDS],
    tileSize: 256,
  });

  const wmtsSource = new WMTS({
    url: `https://wmts.geo.admin.ch/1.0.0/${def.layerId}/default/current/2056/{TileMatrix}/{TileCol}/{TileRow}.png`,
    layer: def.layerId,
    matrixSet: '2056',
    format: 'image/png',
    style: 'default',
    requestEncoding: 'REST',
    crossOrigin: 'anonymous',
    projection,
    tileGrid,
    attributions:
      '© <a href="https://www.geo.admin.ch/" target="_blank" rel="noopener">geo.admin.ch</a>',
  });

  return new TileLayer({
    source: wmtsSource,
    visible,
    opacity,
    zIndex: def.zIndex,
    properties: { overlayId: def.id },
  });
}

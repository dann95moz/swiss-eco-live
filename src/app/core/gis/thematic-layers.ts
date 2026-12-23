import TileLayer from 'ol/layer/Tile';
import type Projection from 'ol/proj/Projection';
import TileWMS from 'ol/source/TileWMS';
import WMTS from 'ol/source/WMTS';
import WMTSTileGrid from 'ol/tilegrid/WMTS';
import {
  LV95_EXTENT,
  LV95_MATRIX_IDS,
  LV95_ORIGIN,
  LV95_RESOLUTIONS,
  type ThematicOverlayDefinition,
} from './gis-catalog';

export {
  createInitialOverlayStates,
  type OverlayId,
  type OverlayLayerState,
  THEMATIC_OVERLAYS,
  type ThematicOverlayDefinition,
} from './gis-catalog';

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
      extent: [...LV95_EXTENT],
      properties: { overlayId: def.id },
    });
  }

  const tileGrid = new WMTSTileGrid({
    extent: [...LV95_EXTENT],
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
    extent: [...LV95_EXTENT],
    properties: { overlayId: def.id },
  });
}

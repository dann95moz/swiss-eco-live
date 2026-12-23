import TileLayer from 'ol/layer/Tile';
import type Projection from 'ol/proj/Projection';
import WMTS from 'ol/source/WMTS';
import WMTSTileGrid from 'ol/tilegrid/WMTS';
import {
  type BasemapDefinition,
  LV95_EXTENT,
  LV95_MATRIX_IDS,
  LV95_ORIGIN,
  LV95_RESOLUTIONS,
} from './gis-catalog';

export {
  type BasemapDefinition,
  type BasemapId,
  BASEMAPS,
  VIEWPORT_PRESETS,
  type ViewportPreset,
  type ViewportPresetId,
} from './gis-catalog';

export function createSwisstopoWmtsLayer(
  def: BasemapDefinition,
  projection: Projection,
  visible: boolean,
): TileLayer<WMTS> {
  const tileGrid = new WMTSTileGrid({
    extent: [...LV95_EXTENT],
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
    extent: [...LV95_EXTENT],
    properties: {
      basemapId: def.id,
    },
  });
}

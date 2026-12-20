import { get as getProjection, transform } from 'ol/proj';
import type Projection from 'ol/proj/Projection';
import { register } from 'ol/proj/proj4';
import proj4 from 'proj4';
import { LV95_CODE, LV95_EXTENT, WGS84_CODE } from './gis-catalog';

export {
  formatLv95,
  formatWgs84,
  LV95_CODE,
  LV95_EXTENT,
  LV95_MATRIX_IDS,
  LV95_ORIGIN,
  LV95_RESOLUTIONS,
  WGS84_CODE,
} from './gis-catalog';

export const LV95_PROJ4_DEF =
  '+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 ' +
  '+x_0=2600000 +y_0=1200000 +ellps=bessel ' +
  '+towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs';

let registered = false;

export function registerLv95Projection(): Projection {
  if (!registered) {
    proj4.defs(LV95_CODE, LV95_PROJ4_DEF);
    register(proj4);
    registered = true;
  }

  const projection = getProjection(LV95_CODE);
  if (!projection) {
    throw new Error(`Failed to register projection ${LV95_CODE}.`);
  }

  projection.setExtent([...LV95_EXTENT]);
  return projection;
}

export function lv95ToWgs84(coord: readonly [number, number]): [number, number] {
  registerLv95Projection();
  const [lon, lat] = transform([coord[0], coord[1]], LV95_CODE, WGS84_CODE);
  return [lon, lat];
}

export function wgs84ToLv95(coord: readonly [number, number]): [number, number] {
  registerLv95Projection();
  const [easting, northing] = transform([coord[0], coord[1]], WGS84_CODE, LV95_CODE);
  return [easting, northing];
}

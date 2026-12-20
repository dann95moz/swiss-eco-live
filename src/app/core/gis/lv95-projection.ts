import { get as getProjection, transform } from 'ol/proj';
import type Projection from 'ol/proj/Projection';
import { register } from 'ol/proj/proj4';
import proj4 from 'proj4';

export const LV95_CODE = 'EPSG:2056';
export const WGS84_CODE = 'EPSG:4326';

export const LV95_PROJ4_DEF =
  '+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 ' +
  '+x_0=2600000 +y_0=1200000 +ellps=bessel ' +
  '+towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs';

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

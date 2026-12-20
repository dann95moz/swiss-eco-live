import {
  TELEMETRY_METRIC_OPTIONS,
  type TelemetryMetric,
} from '../data/telemetry.service';
import type { Locale } from '../i18n/translations';
import {
  BASEMAPS,
  type BasemapId,
  LV95_EXTENT,
  type OverlayId,
  THEMATIC_OVERLAYS,
} from './gis-catalog';

export interface ParsedUrlState {
  readonly center?: readonly [number, number];
  readonly zoom?: number;
  readonly basemap?: BasemapId;
  readonly metric?: TelemetryMetric;
  readonly lang?: Locale;
  readonly layers?: readonly OverlayId[];
}

export interface SerializableUrlState {
  readonly center: readonly [number, number];
  readonly zoom: number;
  readonly basemap: BasemapId;
  readonly metric: TelemetryMetric;
  readonly lang: Locale;
  readonly layers: readonly OverlayId[];
}

const VALID_BASEMAPS = new Set<string>(BASEMAPS.map((b) => b.id));
const VALID_METRICS = new Set<string>(TELEMETRY_METRIC_OPTIONS.map((m) => m.id));
const VALID_OVERLAYS = new Set<string>(THEMATIC_OVERLAYS.map((o) => o.id));
const VALID_LOCALES = new Set<string>(['en', 'fr']);

function parseFinite(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') {
    return null;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  let center: readonly [number, number] | undefined;
  let zoom: number | undefined;
  let basemap: BasemapId | undefined;
  let metric: TelemetryMetric | undefined;
  let lang: Locale | undefined;
  let layers: readonly OverlayId[] | undefined;

  const e = parseFinite(params.get('e'));
  const n = parseFinite(params.get('n'));
  if (
    e !== null &&
    n !== null &&
    e >= LV95_EXTENT[0] &&
    e <= LV95_EXTENT[2] &&
    n >= LV95_EXTENT[1] &&
    n <= LV95_EXTENT[3]
  ) {
    center = [e, n];
  }

  const z = parseFinite(params.get('z'));
  if (z !== null && z >= 12 && z <= 27) {
    zoom = z;
  }

  const rawBasemap = params.get('basemap');
  if (rawBasemap && VALID_BASEMAPS.has(rawBasemap)) {
    basemap = rawBasemap as BasemapId;
  }

  const rawMetric = params.get('metric');
  if (rawMetric && VALID_METRICS.has(rawMetric)) {
    metric = rawMetric as TelemetryMetric;
  }

  const rawLang = params.get('lang');
  if (rawLang && VALID_LOCALES.has(rawLang)) {
    lang = rawLang as Locale;
  }

  if (params.has('layers')) {
    const rawLayers = params.get('layers') ?? '';
    if (rawLayers.trim() === '') {
      layers = [];
    } else {
      layers = rawLayers
        .split(',')
        .map((item) => item.trim())
        .filter((item): item is OverlayId => VALID_OVERLAYS.has(item));
    }
  }

  return {
    ...(center ? { center } : {}),
    ...(zoom !== undefined ? { zoom } : {}),
    ...(basemap ? { basemap } : {}),
    ...(metric ? { metric } : {}),
    ...(lang ? { lang } : {}),
    ...(layers !== undefined ? { layers } : {}),
  };
}

export function serializeUrlState(state: SerializableUrlState): string {
  const params = new URLSearchParams();
  params.set('e', String(Math.round(state.center[0])));
  params.set('n', String(Math.round(state.center[1])));
  params.set('z', state.zoom.toFixed(1));
  params.set('basemap', state.basemap);
  params.set('metric', state.metric);
  params.set('lang', state.lang);
  params.set('layers', state.layers.join(','));
  return params.toString();
}

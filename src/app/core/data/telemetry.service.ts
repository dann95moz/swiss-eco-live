import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, type Observable, of, shareReplay, timeout } from 'rxjs';

export type TelemetryMetric =
  | 'temp'
  | 'anomaly'
  | 'radiation'
  | 'precip'
  | 'wind'
  | 'humidity'
  | 'hydro';

export type DataFreshness = 'live' | 'snapshot';

export interface TelemetryMetricOption {
  readonly id: TelemetryMetric;
  readonly label: string;
  readonly shortLabel: string;
}

export const TELEMETRY_METRIC_OPTIONS: readonly TelemetryMetricOption[] = [
  { id: 'temp', label: 'Air Temp', shortLabel: 'Temp' },
  { id: 'anomaly', label: 'Thermal Anomaly', shortLabel: 'Anomaly' },
  { id: 'radiation', label: 'Solar Radiation', shortLabel: 'Solar' },
  { id: 'precip', label: 'Precipitation', shortLabel: 'Rain' },
  { id: 'wind', label: 'Wind Speed', shortLabel: 'Wind' },
  { id: 'humidity', label: 'Humidity', shortLabel: 'RH' },
  { id: 'hydro', label: 'Water Stations', shortLabel: 'Hydro' },
];

export interface StationTelemetry {
  readonly stationId: string;
  readonly stationName: string;
  readonly source: 'meteoswiss' | 'bafu';
  readonly coordLv95: readonly [number, number];
  readonly altitudeM: number | null;
  readonly referenceTs: string | null;
  readonly tempC: number | null;
  readonly solarWm2: number | null;
  readonly precipMm: number | null;
  readonly windKmh: number | null;
  readonly humidityPct: number | null;
  readonly dewPointC: number | null;
  readonly fogRisk: boolean;
  readonly tempAnomalyC: number | null;
  readonly waterBodyType: string | null;
  readonly hydroQuantClass: number | null;
  readonly hydroUrl: string | null;
  readonly inBlnZone: boolean;
  readonly nearestBlnId: string | null;
  readonly nearestBlnName: string | null;
  readonly distanceToBlnM: number | null;
}

export interface RegionalKpis {
  readonly generatedAtUtc: string;
  readonly crs: string;
  readonly national: {
    readonly meteoStationCount: number;
    readonly hydroStationCount: number;
    readonly stationsInBlnCount: number;
    readonly fogRiskStationCount: number;
    readonly wetStationCount: number;
    readonly tempMeanC: number | null;
    readonly tempMinC: number | null;
    readonly tempMaxC: number | null;
    readonly maxWindKmh: number | null;
    readonly maxSolarWm2: number | null;
  };
  readonly neuchatelRegion: {
    readonly nearestStationId: string | null;
    readonly stationName: string | null;
    readonly tempC: number | null;
    readonly solarWm2: number | null;
    readonly precipMm: number | null;
    readonly windKmh: number | null;
    readonly humidityPct: number | null;
    readonly dewPointC: number | null;
    readonly fogRisk: boolean;
    readonly tempAnomalyC: number | null;
    readonly distanceToBlnM: number | null;
  };
}

export interface TelemetryBundle {
  readonly stations: readonly StationTelemetry[];
  readonly kpis: RegionalKpis | null;
  readonly freshness: DataFreshness;
  readonly timestampUtc: string | null;
  readonly liveUpdatedCount: number;
}

export interface ScalarReading {
  readonly value: number | null;
  readonly referenceTs: string | null;
}

export interface LiveFeedMap {
  readonly temp?: ReadonlyMap<string, ScalarReading>;
  readonly radiation?: ReadonlyMap<string, ScalarReading>;
  readonly precip?: ReadonlyMap<string, ScalarReading>;
  readonly wind?: ReadonlyMap<string, ScalarReading>;
  readonly humidity?: ReadonlyMap<string, ScalarReading>;
}

const LIVE_URLS = {
  temp: 'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-lufttemperatur-10min/ch.meteoschweiz.messwerte-lufttemperatur-10min_en.json',
  radiation:
    'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-globalstrahlung-10min/ch.meteoschweiz.messwerte-globalstrahlung-10min_en.json',
  precip:
    'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-niederschlag-10min/ch.meteoschweiz.messwerte-niederschlag-10min_en.json',
  wind: 'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min/ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min_en.json',
  humidity:
    'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min/ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min_en.json',
} as const;

const SNAPSHOT_STATIONS_URL = 'data/enriched-stations.geojson';
const SNAPSHOT_KPIS_URL = 'data/regional-kpis.json';

const MAGNUS_A = 17.625;
const MAGNUS_B = 243.04;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asSafeHydroUrl(value: unknown): string | null {
  const candidate = asNullableString(value);
  return candidate && candidate.startsWith('https://www.hydrodaten.admin.ch/') ? candidate : null;
}

export function computeDewPointC(tempC: number | null, humidityPct: number | null): number | null {
  if (tempC === null || humidityPct === null || humidityPct <= 0) {
    return null;
  }
  const rh = Math.min(100, Math.max(0.1, humidityPct));
  const alpha = Math.log(rh / 100) + (MAGNUS_A * tempC) / (MAGNUS_B + tempC);
  const dewPoint = (MAGNUS_B * alpha) / (MAGNUS_A - alpha);
  return Math.round(dewPoint * 10) / 10;
}

export function computeFogRisk(tempC: number | null, dewPointC: number | null): boolean {
  if (tempC === null || dewPointC === null) {
    return false;
  }
  return tempC - dewPointC <= 2.0;
}

export function parseGeoJsonText(rawText: string): unknown {
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export function parseEnrichedSnapshot(raw: unknown): readonly StationTelemetry[] {
  if (!isRecord(raw) || raw['type'] !== 'FeatureCollection' || !Array.isArray(raw['features'])) {
    return [];
  }

  const stations: StationTelemetry[] = [];
  for (const feature of raw['features']) {
    if (!isRecord(feature)) {
      continue;
    }
    const geom = feature['geometry'];
    const props = feature['properties'];
    if (!isRecord(geom) || !isRecord(props) || geom['type'] !== 'Point') {
      continue;
    }
    const coords = geom['coordinates'];
    if (!Array.isArray(coords) || coords.length < 2) {
      continue;
    }
    const easting = asFiniteNumber(coords[0]);
    const northing = asFiniteNumber(coords[1]);
    const stationId = asNullableString(props['station_id']);
    if (easting === null || northing === null || !stationId) {
      continue;
    }

    const sourceRaw = props['source'];
    const source: 'meteoswiss' | 'bafu' = sourceRaw === 'bafu' ? 'bafu' : 'meteoswiss';

    stations.push({
      stationId,
      stationName: asNullableString(props['station_name']) ?? stationId,
      source,
      coordLv95: [easting, northing],
      altitudeM: asFiniteNumber(props['altitude_m']),
      referenceTs: asNullableString(props['reference_ts']),
      tempC: asFiniteNumber(props['temp_c']),
      solarWm2: asFiniteNumber(props['solar_wm2']),
      precipMm: asFiniteNumber(props['precip_mm']),
      windKmh: asFiniteNumber(props['wind_kmh']),
      humidityPct: asFiniteNumber(props['humidity_pct']),
      dewPointC: asFiniteNumber(props['dew_point_c']),
      fogRisk: props['fog_risk'] === true,
      tempAnomalyC: asFiniteNumber(props['temp_anomaly_c']),
      waterBodyType: asNullableString(props['water_body_type']),
      hydroQuantClass: asFiniteNumber(props['hydro_quant_class']),
      hydroUrl: asSafeHydroUrl(props['hydro_url']),
      inBlnZone: props['in_bln_zone'] === true,
      nearestBlnId: asNullableString(props['nearest_bln_id']),
      nearestBlnName: asNullableString(props['nearest_bln_name']),
      distanceToBlnM: asFiniteNumber(props['distance_to_bln_m']),
    });
  }

  return stations;
}

export function parseRegionalKpis(raw: unknown): RegionalKpis | null {
  if (!isRecord(raw) || !isRecord(raw['national']) || !isRecord(raw['neuchatel_region'])) {
    return null;
  }
  const nat = raw['national'];
  const neu = raw['neuchatel_region'];
  const generatedAtUtc = asNullableString(raw['generated_at_utc']);
  if (!generatedAtUtc) {
    return null;
  }

  return {
    generatedAtUtc,
    crs: asNullableString(raw['crs']) ?? 'EPSG:2056',
    national: {
      meteoStationCount: asFiniteNumber(nat['meteo_station_count']) ?? 0,
      hydroStationCount: asFiniteNumber(nat['hydro_station_count']) ?? 0,
      stationsInBlnCount: asFiniteNumber(nat['stations_in_bln_count']) ?? 0,
      fogRiskStationCount: asFiniteNumber(nat['fog_risk_station_count']) ?? 0,
      wetStationCount: asFiniteNumber(nat['wet_station_count']) ?? 0,
      tempMeanC: asFiniteNumber(nat['temp_mean_c']),
      tempMinC: asFiniteNumber(nat['temp_min_c']),
      tempMaxC: asFiniteNumber(nat['temp_max_c']),
      maxWindKmh: asFiniteNumber(nat['max_wind_kmh']),
      maxSolarWm2: asFiniteNumber(nat['max_solar_wm2']),
    },
    neuchatelRegion: {
      nearestStationId: asNullableString(neu['nearest_station_id']),
      stationName: asNullableString(neu['station_name']),
      tempC: asFiniteNumber(neu['temp_c']),
      solarWm2: asFiniteNumber(neu['solar_wm2']),
      precipMm: asFiniteNumber(neu['precip_mm']),
      windKmh: asFiniteNumber(neu['wind_kmh']),
      humidityPct: asFiniteNumber(neu['humidity_pct']),
      dewPointC: asFiniteNumber(neu['dew_point_c']),
      fogRisk: neu['fog_risk'] === true,
      tempAnomalyC: asFiniteNumber(neu['temp_anomaly_c']),
      distanceToBlnM: asFiniteNumber(neu['distance_to_bln_m']),
    },
  };
}

function sanitizeReading(value: unknown, minVal: number, maxVal: number): number | null {
  const num = asFiniteNumber(value);
  if (num === null || Math.abs(num) >= 9990) {
    return null;
  }
  return num >= minVal && num <= maxVal ? num : null;
}

export function parseLiveScalarFeed(
  raw: unknown,
  bounds?: readonly [number, number],
): Map<string, ScalarReading> {
  const result = new Map<string, ScalarReading>();
  if (!isRecord(raw) || !Array.isArray(raw['features'])) {
    return result;
  }

  for (const feature of raw['features']) {
    if (!isRecord(feature)) {
      continue;
    }
    const rawId = feature['id'];
    const stationId =
      typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId).trim() : '';
    const props = feature['properties'];
    if (!stationId || !isRecord(props)) {
      continue;
    }
    const value = bounds
      ? sanitizeReading(props['value'], bounds[0], bounds[1])
      : asFiniteNumber(props['value']);
    result.set(stationId, {
      value,
      referenceTs: asNullableString(props['reference_ts']),
    });
  }

  return result;
}

export function mergeLiveReadings(
  snapshot: readonly StationTelemetry[],
  live: LiveFeedMap,
): {
  readonly stations: readonly StationTelemetry[];
  readonly updatedCount: number;
  readonly latestTs: string | null;
} {
  let updatedCount = 0;
  let latestTs: string | null = null;

  const trackTs = (ts: string | null): void => {
    if (ts && (!latestTs || ts > latestTs)) {
      latestTs = ts;
    }
  };

  const stations = snapshot.map((station) => {
    if (station.source !== 'meteoswiss') {
      return station;
    }

    const tempReading = live.temp?.get(station.stationId);
    const radReading = live.radiation?.get(station.stationId);
    const precipReading = live.precip?.get(station.stationId);
    const windReading = live.wind?.get(station.stationId);
    const humReading = live.humidity?.get(station.stationId);

    const anyHit =
      tempReading !== undefined ||
      radReading !== undefined ||
      precipReading !== undefined ||
      windReading !== undefined ||
      humReading !== undefined;

    if (!anyHit) {
      return station;
    }

    updatedCount += 1;
    const tempC = tempReading?.value ?? station.tempC;
    const tempAnomalyC =
      station.tempAnomalyC !== null && station.tempC !== null && tempC !== null
        ? Math.round((station.tempAnomalyC + (tempC - station.tempC)) * 100) / 100
        : station.tempAnomalyC;
    const humidityPct = humReading?.value ?? station.humidityPct;
    const dewPointC = computeDewPointC(tempC, humidityPct);
    const fogRisk = computeFogRisk(tempC, dewPointC);

    const candidates = [
      tempReading?.referenceTs ?? null,
      radReading?.referenceTs ?? null,
      precipReading?.referenceTs ?? null,
      windReading?.referenceTs ?? null,
      humReading?.referenceTs ?? null,
      station.referenceTs,
    ];
    let referenceTs = station.referenceTs;
    for (const ts of candidates) {
      if (ts && (!referenceTs || ts > referenceTs)) {
        referenceTs = ts;
      }
      trackTs(ts);
    }

    return {
      ...station,
      tempC,
      tempAnomalyC,
      solarWm2: radReading?.value ?? station.solarWm2,
      precipMm: precipReading?.value ?? station.precipMm,
      windKmh: windReading?.value ?? station.windKmh,
      humidityPct,
      dewPointC,
      fogRisk,
      referenceTs,
    };
  });

  return { stations, updatedCount, latestTs };
}

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly http = inject(HttpClient);
  private cachedBundle$: Observable<TelemetryBundle> | null = null;

  loadTelemetry(): Observable<TelemetryBundle> {
    if (this.cachedBundle$) {
      return this.cachedBundle$;
    }
    const fetchLive = (
      url: string,
      bounds: readonly [number, number],
    ): Observable<Map<string, ScalarReading> | null> =>
      this.http.get(url, { responseType: 'text' }).pipe(
        timeout(8000),
        map((text) => parseLiveScalarFeed(parseGeoJsonText(text), bounds)),
        catchError(() => of(null)),
      );

    this.cachedBundle$ = forkJoin({
      snapshotText: this.http.get(SNAPSHOT_STATIONS_URL, { responseType: 'text' }).pipe(
        catchError(() => of('')),
      ),
      kpisText: this.http.get(SNAPSHOT_KPIS_URL, { responseType: 'text' }).pipe(
        catchError(() => of('')),
      ),
      temp: fetchLive(LIVE_URLS.temp, [-60, 60]),
      radiation: fetchLive(LIVE_URLS.radiation, [0, 2000]),
      precip: fetchLive(LIVE_URLS.precip, [0, 500]),
      wind: fetchLive(LIVE_URLS.wind, [0, 400]),
      humidity: fetchLive(LIVE_URLS.humidity, [0, 100]),
    }).pipe(
      map(({ snapshotText, kpisText, temp, radiation, precip, wind, humidity }) => {
        const snapshot = parseEnrichedSnapshot(parseGeoJsonText(snapshotText));
        const baseKpis = parseRegionalKpis(parseGeoJsonText(kpisText));

        const merged = mergeLiveReadings(snapshot, {
          temp: temp ?? undefined,
          radiation: radiation ?? undefined,
          precip: precip ?? undefined,
          wind: wind ?? undefined,
          humidity: humidity ?? undefined,
        });

        const freshness: DataFreshness = merged.updatedCount > 0 ? 'live' : 'snapshot';
        const timestampUtc = merged.latestTs ?? baseKpis?.generatedAtUtc ?? null;

        let updatedKpis = baseKpis;
        if (baseKpis && freshness === 'live') {
          const neu = merged.stations.find(
            (s) => s.stationId === (baseKpis.neuchatelRegion.nearestStationId ?? 'NEU'),
          );
          const temps = merged.stations
            .filter((s) => s.source === 'meteoswiss' && s.tempC !== null)
            .map((s) => s.tempC as number);
          updatedKpis = {
            ...baseKpis,
            generatedAtUtc: timestampUtc ?? baseKpis.generatedAtUtc,
            national: {
              ...baseKpis.national,
              tempMinC: temps.length > 0 ? Math.min(...temps) : baseKpis.national.tempMinC,
              tempMaxC: temps.length > 0 ? Math.max(...temps) : baseKpis.national.tempMaxC,
              fogRiskStationCount: merged.stations.filter((s) => s.fogRisk).length,
            },
            neuchatelRegion: neu
              ? {
                  ...baseKpis.neuchatelRegion,
                  tempC: neu.tempC,
                  solarWm2: neu.solarWm2,
                  precipMm: neu.precipMm,
                  windKmh: neu.windKmh,
                  humidityPct: neu.humidityPct,
                  dewPointC: neu.dewPointC,
                  fogRisk: neu.fogRisk,
                }
              : baseKpis.neuchatelRegion,
          };
        }

        return {
          stations: merged.stations,
          kpis: updatedKpis,
          freshness,
          timestampUtc,
          liveUpdatedCount: merged.updatedCount,
        };
      }),
      shareReplay(1),
    );
    return this.cachedBundle$;
  }
}

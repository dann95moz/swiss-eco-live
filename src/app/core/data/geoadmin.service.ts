import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { LV95_EXTENT } from '../gis/gis-catalog';

export interface SearchSuggestion {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly origin: string;
  readonly coordLv95: readonly [number, number];
  readonly zoom: number;
}

export interface SolarIdentifyCard {
  readonly kind: 'solar';
  readonly layerName: string;
  readonly buildingId: number | null;
  readonly gwrEgid: number | null;
  readonly areaM2: number | null;
  readonly suitabilityClass: number | null;
  readonly suitabilityLabel: string;
  readonly electricityKwhYr: number | null;
  readonly radiationKwhM2Yr: number | null;
  readonly azimuthDeg: number | null;
  readonly tiltDeg: number | null;
}

export interface BlnIdentifyCard {
  readonly kind: 'bln';
  readonly layerName: string;
  readonly name: string;
  readonly objectNumber: number | null;
  readonly areaHa: number | null;
  readonly sheetUrl: string | null;
}

export interface ParkIdentifyCard {
  readonly kind: 'park';
  readonly layerName: string;
  readonly name: string;
  readonly category: string;
  readonly objectNumber: number | null;
  readonly areaKm2: number | null;
}

export interface ForestIdentifyCard {
  readonly kind: 'forest';
  readonly layerName: string;
  readonly name: string;
  readonly objectNumber: string;
  readonly areaHa: number | null;
  readonly mcpfeClass: string;
}

export type IdentifyFeatureCard =
  | SolarIdentifyCard
  | BlnIdentifyCard
  | ParkIdentifyCard
  | ForestIdentifyCard;

export interface IdentifyQueryParams {
  readonly coordLv95: readonly [number, number];
  readonly mapExtent: readonly [number, number, number, number];
  readonly viewportSize: readonly [number, number];
  readonly layerIds: readonly string[];
  readonly lang?: 'fr' | 'en';
}

const SEARCH_ENDPOINT = 'https://api3.geo.admin.ch/rest/services/api/SearchServer';
const IDENTIFY_ENDPOINT = 'https://api3.geo.admin.ch/rest/services/api/MapServer/identify';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asSafeHttpsUrl(value: unknown): string | null {
  const candidate = asString(value);
  return candidate.startsWith('https://') ? candidate : null;
}

export function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/\|/g, ' / ')
    .replace(/,(?!\s)/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSearchResult(raw: unknown): SearchSuggestion | null {
  if (!isRecord(raw)) {
    return null;
  }

  const attrs = raw['attrs'];
  if (!isRecord(attrs)) {
    return null;
  }

  // Verified GeoAdmin SearchServer axis swap in EPSG:2056:
  // attrs.x is Northing (~1,200,000), attrs.y is Easting (~2,560,000).
  const northing = asFiniteNumber(attrs['x']);
  const easting = asFiniteNumber(attrs['y']);
  if (northing === null || easting === null) {
    return null;
  }

  if (
    easting < LV95_EXTENT[0] ||
    easting > LV95_EXTENT[2] ||
    northing < LV95_EXTENT[1] ||
    northing > LV95_EXTENT[3]
  ) {
    return null;
  }

  const label = stripHtmlTags(asString(attrs['label']));
  if (!label) {
    return null;
  }

  const origin = asString(attrs['origin']);
  const rawZoom = asFiniteNumber(attrs['zoomlevel']);
  const zoom =
    origin === 'address'
      ? 24
      : rawZoom === null
        ? 20
        : Math.max(16, Math.min(23, Math.round(rawZoom + 13)));

  const rawId = raw['id'];
  const id =
    typeof rawId === 'number' || typeof rawId === 'string'
      ? String(rawId)
      : `${Math.round(easting)}-${Math.round(northing)}`;

  return {
    id,
    label,
    detail: stripHtmlTags(asString(attrs['detail'])),
    origin,
    coordLv95: [easting, northing],
    zoom,
  };
}

export function parseSearchResponse(raw: unknown): readonly SearchSuggestion[] {
  if (!isRecord(raw) || !Array.isArray(raw['results'])) {
    return [];
  }
  const suggestions: SearchSuggestion[] = [];
  const seen = new Set<string>();
  for (const item of raw['results']) {
    const parsed = parseSearchResult(item);
    if (parsed) {
      const dedupeKey = `${parsed.origin}:${parsed.label.toLowerCase()}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        suggestions.push(parsed);
      }
    }
  }
  return suggestions;
}

export function parseIdentifyResponse(raw: unknown): readonly IdentifyFeatureCard[] {
  if (!isRecord(raw) || !Array.isArray(raw['results'])) {
    return [];
  }

  const cards: IdentifyFeatureCard[] = [];

  for (const item of raw['results']) {
    if (!isRecord(item)) {
      continue;
    }

    const layerBodId = asString(item['layerBodId']);
    const layerName = stripHtmlTags(asString(item['layerName']));
    const attrs = item['attributes'];
    if (!isRecord(attrs)) {
      continue;
    }

    if (layerBodId === 'ch.bfe.solarenergie-eignung-daecher') {
      const rawClassText = asString(attrs['klasse_text']);
      const suitabilityLabel = stripHtmlTags(rawClassText.split('##')[0] ?? '') || '—';
      cards.push({
        kind: 'solar',
        layerName: layerName || 'Roof Solar Suitability',
        buildingId: asFiniteNumber(attrs['building_id']),
        gwrEgid: asFiniteNumber(attrs['gwr_egid']),
        areaM2: asFiniteNumber(attrs['flaeche']),
        suitabilityClass: asFiniteNumber(attrs['klasse']),
        suitabilityLabel,
        electricityKwhYr: asFiniteNumber(attrs['stromertrag']),
        radiationKwhM2Yr: asFiniteNumber(attrs['mstrahlung']),
        azimuthDeg: asFiniteNumber(attrs['ausrichtung']),
        tiltDeg: asFiniteNumber(attrs['neigung']),
      });
      continue;
    }

    if (layerBodId === 'ch.bafu.bundesinventare-bln') {
      const name = stripHtmlTags(asString(attrs['bln_name']) || asString(attrs['label']));
      cards.push({
        kind: 'bln',
        layerName: layerName || 'BLN Landscape',
        name: name || 'Protected Landscape',
        objectNumber: asFiniteNumber(attrs['bln_obj']),
        areaHa: asFiniteNumber(attrs['bln_fl']),
        sheetUrl: asSafeHttpsUrl(attrs['linkurldescription']),
      });
      continue;
    }

    if (layerBodId === 'ch.bafu.schutzgebiete-paerke_nationaler_bedeutung') {
      const name = stripHtmlTags(asString(attrs['name']));
      const shapeArea = asFiniteNumber(attrs['shape_area']);
      cards.push({
        kind: 'park',
        layerName: layerName || 'Swiss Park',
        name: name || 'Protected Park',
        category: stripHtmlTags(asString(attrs['kategorie']) || asString(attrs['zone'])) || '—',
        objectNumber: asFiniteNumber(attrs['objektnummer']),
        areaKm2: shapeArea !== null ? shapeArea / 1_000_000 : null,
      });
      continue;
    }

    if (layerBodId === 'ch.bafu.waldreservate') {
      const name = stripHtmlTags(asString(attrs['name']));
      const mcpfe =
        stripHtmlTags(asString(attrs['mcpfe_class_fr']) || asString(attrs['mcpfe_class_de'])) ||
        '—';
      cards.push({
        kind: 'forest',
        layerName: layerName || 'Forest Reserve',
        name: name || 'Forest Reserve',
        objectNumber: stripHtmlTags(asString(attrs['objnummer'])) || '—',
        areaHa: asFiniteNumber(attrs['gesflaeche']),
        mcpfeClass: mcpfe,
      });
    }
  }

  return cards;
}

@Injectable({ providedIn: 'root' })
export class GeoAdminService {
  private readonly http = inject(HttpClient);

  searchLocations(query: string): Observable<readonly SearchSuggestion[]> {
    const params = new HttpParams()
      .set('searchText', query.trim())
      .set('type', 'locations')
      .set('sr', '2056')
      .set('limit', '7');

    return this.http
      .get<unknown>(SEARCH_ENDPOINT, { params })
      .pipe(map((response) => parseSearchResponse(response)));
  }

  identifyAt(params: IdentifyQueryParams): Observable<readonly IdentifyFeatureCard[]> {
    const [easting, northing] = params.coordLv95;
    const [minE, minN, maxE, maxN] = params.mapExtent;
    const [width, height] = params.viewportSize;

    const httpParams = new HttpParams()
      .set('geometryType', 'esriGeometryPoint')
      .set('geometry', `${easting.toFixed(1)},${northing.toFixed(1)}`)
      .set('imageDisplay', `${Math.max(1, Math.round(width))},${Math.max(1, Math.round(height))},96`)
      .set('mapExtent', `${minE.toFixed(1)},${minN.toFixed(1)},${maxE.toFixed(1)},${maxN.toFixed(1)}`)
      .set('tolerance', '12')
      .set('layers', `all:${params.layerIds.join(',')}`)
      .set('sr', '2056')
      .set('returnGeometry', 'false')
      .set('lang', params.lang ?? 'fr');

    return this.http
      .get<unknown>(IDENTIFY_ENDPOINT, { params: httpParams })
      .pipe(map((response) => parseIdentifyResponse(response)));
  }
}

import { computed, Injectable, signal } from '@angular/core';
import type { IdentifyFeatureCard, SearchSuggestion } from '../core/data/geoadmin.service';
import type {
  DataFreshness,
  RegionalKpis,
  StationTelemetry,
  TelemetryBundle,
  TelemetryMetric,
} from '../core/data/telemetry.service';
import {
  BASEMAPS,
  type BasemapDefinition,
  type BasemapId,
  createInitialOverlayStates,
  formatLv95,
  formatWgs84,
  type OverlayId,
  type OverlayLayerState,
  THEMATIC_OVERLAYS,
  VIEWPORT_PRESETS,
  type ViewportPreset,
  type ViewportPresetId,
} from '../core/gis/gis-catalog';
import {
  type Locale,
  type TranslationBundle,
  TRANSLATIONS,
} from '../core/i18n/translations';
import { lv95ToWgs84 } from '../core/gis/lv95-projection';
import { parseUrlState } from '../core/gis/url-state';

export interface NearestStationSummary {
  readonly station: StationTelemetry;
  readonly distanceM: number;
}

export interface CursorCoordinates {
  readonly e: number;
  readonly n: number;
  readonly lon: number;
  readonly lat: number;
}

export interface PresetRequest {
  readonly preset: ViewportPreset;
  readonly seq: number;
}

export interface SearchFocusRequest {
  readonly coordLv95: readonly [number, number];
  readonly zoom: number;
  readonly label: string;
  readonly origin: string;
  readonly seq: number;
}

export type IdentifyStatus = 'idle' | 'loading' | 'loaded' | 'empty' | 'error';

const GUIDE_DISMISSED_KEY = 'sel_guide_seen';

function shouldOpenGuideInitially(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    if (window.localStorage.getItem(GUIDE_DISMISSED_KEY) === '1') {
      return false;
    }
  } catch {
    return false;
  }
  // If user opened a deep-linked permalink, don't cover the shared view
  return !window.location.search;
}

@Injectable({ providedIn: 'root' })
export class EcoMapStore {
  readonly locale = signal<Locale>('en');
  readonly t = computed<TranslationBundle>(() => TRANSLATIONS[this.locale()]);
  readonly guideOpen = signal<boolean>(shouldOpenGuideInitially());

  readonly basemapId = signal<BasemapId>('pixelkarte-grau');
  readonly activePreset = signal<ViewportPresetId>('neuchatel');
  readonly presetRequest = signal<PresetRequest>({ preset: VIEWPORT_PRESETS[0], seq: 0 });
  readonly searchFocusRequest = signal<SearchFocusRequest | null>(null);
  readonly pinCoord = signal<readonly [number, number] | null>(null);
  readonly pinLabel = signal<string | null>(null);
  readonly inspectorHeading = signal<string | null>(null);
  readonly cursorCoords = signal<CursorCoordinates | null>(null);
  readonly currentCenter = signal<readonly [number, number]>(VIEWPORT_PRESETS[0].center);
  readonly currentZoom = signal<number>(VIEWPORT_PRESETS[0].zoom);
  readonly hydratedFromUrl = signal<boolean>(false);
  readonly statusAnnouncement = signal<string>('');

  readonly overlayStates = signal<Record<OverlayId, OverlayLayerState>>(
    createInitialOverlayStates(),
  );
  readonly layersPanelOpen = signal<boolean>(
    typeof window === 'undefined'
      ? true
      : window.innerWidth >= 900 && window.innerHeight >= 560,
  );

  readonly telemetryStations = signal<readonly StationTelemetry[]>([]);
  readonly regionalKpis = signal<RegionalKpis | null>(null);
  readonly telemetryVisible = signal<boolean>(true);
  readonly activeMetric = signal<TelemetryMetric>('temp');
  readonly dataFreshness = signal<DataFreshness>('snapshot');
  readonly telemetryTimestamp = signal<string | null>(null);
  readonly selectedStation = signal<StationTelemetry | null>(null);

  readonly inspectorOpen = signal<boolean>(false);
  readonly identifyStatus = signal<IdentifyStatus>('idle');
  readonly identifyCoords = signal<CursorCoordinates | null>(null);
  readonly identifyFeatures = signal<readonly IdentifyFeatureCard[]>([]);
  readonly identifyError = signal<string | null>(null);

  readonly activeBasemap = computed<BasemapDefinition>(
    () => BASEMAPS.find((item) => item.id === this.basemapId()) ?? BASEMAPS[0],
  );

  readonly activeOverlayCount = computed<number>(() => {
    const states = this.overlayStates();
    return THEMATIC_OVERLAYS.filter((def) => states[def.id].visible).length;
  });

  readonly activeOverlayIds = computed<readonly OverlayId[]>(() => {
    const states = this.overlayStates();
    return THEMATIC_OVERLAYS.filter((def) => states[def.id].visible).map((def) => def.id);
  });

  readonly activeQueryableLayerIds = computed<readonly string[]>(() => {
    const states = this.overlayStates();
    return THEMATIC_OVERLAYS.filter((def) => def.queryable && states[def.id].visible).map(
      (def) => def.layerId,
    );
  });

  readonly allQueryableLayerIds = computed<readonly string[]>(() =>
    THEMATIC_OVERLAYS.filter((def) => def.queryable).map((def) => def.layerId),
  );

  readonly nearestMeteoStation = computed<NearestStationSummary | null>(() => {
    const coords = this.identifyCoords();
    if (!coords) {
      return null;
    }
    const stations = this.telemetryStations().filter((item) => item.source === 'meteoswiss');
    const withReadings = stations.filter(
      (item) =>
        item.tempC !== null ||
        item.windKmh !== null ||
        item.solarWm2 !== null ||
        item.humidityPct !== null,
    );
    const pool = withReadings.length > 0 ? withReadings : stations;
    let best: NearestStationSummary | null = null;
    for (const station of pool) {
      const distanceM = Math.hypot(
        coords.e - station.coordLv95[0],
        coords.n - station.coordLv95[1],
      );
      if (best === null || distanceM < best.distanceM) {
        best = { station, distanceM };
      }
    }
    return best;
  });

  readonly formattedLv95 = computed<string>(() => {
    const coords = this.cursorCoords();
    return coords ? formatLv95(coords.e, coords.n) : '—';
  });

  readonly formattedWgs84 = computed<string>(() => {
    const coords = this.cursorCoords();
    return coords ? formatWgs84(coords.lon, coords.lat) : '—';
  });

  openGuide(): void {
    this.inspectorOpen.set(false);
    this.guideOpen.set(true);
  }

  dismissGuide(): void {
    this.guideOpen.set(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(GUIDE_DISMISSED_KEY, '1');
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
    }
  }

  runQuickTour(tour: 'solar' | 'bln' | 'weather'): void {
    this.dismissGuide();
    if (tour === 'solar') {
      this.overlayStates.update((prev) => ({
        ...prev,
        'bfe-solar': { ...prev['bfe-solar'], visible: true },
      }));
      this.focusSearchSuggestion({
        id: 'tour-solar-neuchatel',
        label: 'Place Pury, Neuchâtel',
        detail: 'neuchatel',
        origin: 'address',
        coordLv95: [2561420, 1204625],
        zoom: 24,
      });
      return;
    }
    if (tour === 'bln') {
      this.overlayStates.update((prev) => ({
        ...prev,
        'bafu-bln': { ...prev['bafu-bln'], visible: true },
      }));
      this.focusSearchSuggestion({
        id: 'tour-bln-creux-du-van',
        label: 'Creux du Van (BLN #1004)',
        detail: 'creux du van',
        origin: 'sn25',
        coordLv95: [2545800, 1198200],
        zoom: 19,
      });
      return;
    }
    this.setActiveMetric('temp');
    this.flyToPreset('switzerland');
  }

  setLocale(locale: Locale): void {
    if (this.locale() === locale) {
      return;
    }
    this.locale.set(locale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.title = TRANSLATIONS[locale].pageTitle;
    }
    this.statusAnnouncement.set(TRANSLATIONS[locale].announceLocaleChanged);
  }

  setBasemap(id: BasemapId): void {
    const target = BASEMAPS.find((item) => item.id === id);
    if (!target || this.basemapId() === id) {
      return;
    }
    this.basemapId.set(id);
    const t = this.t();
    this.statusAnnouncement.set(`${t.announceBasemap} ${t.basemaps[target.id]}`);
  }

  flyToPreset(id: ViewportPresetId): void {
    const preset = VIEWPORT_PRESETS.find((item) => item.id === id);
    if (!preset) {
      return;
    }
    this.pinCoord.set(null);
    this.pinLabel.set(null);
    this.inspectorHeading.set(null);
    this.selectedStation.set(null);
    this.inspectorOpen.set(false);
    this.activePreset.set(id);
    this.presetRequest.update((prev) => ({ preset, seq: prev.seq + 1 }));
    const t = this.t();
    this.statusAnnouncement.set(`${t.announcePreset} ${t.presets[preset.id]}`);
  }

  focusSearchSuggestion(suggestion: SearchSuggestion): void {
    const [e, n] = suggestion.coordLv95;
    const [lon, lat] = lv95ToWgs84([e, n]);
    this.guideOpen.set(false);
    this.pinCoord.set([e, n]);
    this.pinLabel.set(suggestion.label);
    this.inspectorHeading.set(suggestion.label);
    this.selectedStation.set(null);
    this.identifyCoords.set({ e, n, lon, lat });
    this.identifyFeatures.set([]);
    this.identifyError.set(null);
    this.identifyStatus.set('loading');
    this.inspectorOpen.set(true);
    this.searchFocusRequest.update((prev) => ({
      coordLv95: [e, n],
      zoom: suggestion.zoom,
      label: suggestion.label,
      origin: suggestion.origin,
      seq: (prev?.seq ?? 0) + 1,
    }));
    this.statusAnnouncement.set(`${this.t().announceMovedTo} ${suggestion.label}`);
  }

  clearSearchPin(): void {
    this.pinCoord.set(null);
    this.pinLabel.set(null);
    if (this.inspectorHeading() !== null) {
      this.inspectorHeading.set(null);
      this.inspectorOpen.set(false);
    }
  }

  toggleOverlay(id: OverlayId): void {
    const def = THEMATIC_OVERLAYS.find((item) => item.id === id);
    if (!def) {
      return;
    }
    this.overlayStates.update((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        visible: !prev[id].visible,
      },
    }));
    const nowVisible = this.overlayStates()[id].visible;
    const t = this.t();
    this.statusAnnouncement.set(
      `${t.overlays[def.id]} ${nowVisible ? t.announceEnabled : t.announceDisabled}`,
    );
  }

  setOverlayOpacity(id: OverlayId, opacity: number): void {
    if (!Number.isFinite(opacity)) {
      return;
    }
    const clamped = Math.max(0.1, Math.min(1, opacity));
    this.overlayStates.update((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        opacity: clamped,
      },
    }));
  }

  toggleLayersPanel(): void {
    this.layersPanelOpen.update((open) => {
      const next = !open;
      if (next) {
        this.guideOpen.set(false);
      }
      return next;
    });
  }

  setTelemetryBundle(bundle: TelemetryBundle): void {
    this.telemetryStations.set(bundle.stations);
    this.regionalKpis.set(bundle.kpis);
    this.dataFreshness.set(bundle.freshness);
    this.telemetryTimestamp.set(bundle.timestampUtc);
  }

  toggleTelemetryVisible(): void {
    this.telemetryVisible.update((visible) => !visible);
    const t = this.t();
    this.statusAnnouncement.set(
      this.telemetryVisible() ? t.announceStationsShown : t.announceStationsHidden,
    );
  }

  setActiveMetric(metric: TelemetryMetric): void {
    this.activeMetric.set(metric);
    this.telemetryVisible.set(true);
    const t = this.t();
    this.statusAnnouncement.set(`${t.announceMetric} ${t.metrics[metric].label}`);
  }

  selectStation(station: StationTelemetry, coords: CursorCoordinates): void {
    this.guideOpen.set(false);
    this.pinCoord.set([...station.coordLv95]);
    this.pinLabel.set(station.stationName);
    this.inspectorHeading.set(null);
    this.selectedStation.set(station);
    this.identifyCoords.set(coords);
    this.identifyFeatures.set([]);
    this.identifyError.set(null);
    this.identifyStatus.set('loaded');
    this.inspectorOpen.set(true);
    this.statusAnnouncement.set(`${this.t().announceStationSelected} ${station.stationName}`);
  }

  startIdentify(coords: CursorCoordinates): void {
    this.guideOpen.set(false);
    this.pinCoord.set([coords.e, coords.n]);
    this.pinLabel.set(null);
    this.inspectorHeading.set(null);
    this.selectedStation.set(null);
    this.identifyCoords.set(coords);
    this.identifyFeatures.set([]);
    this.identifyError.set(null);
    this.identifyStatus.set('loading');
    this.inspectorOpen.set(true);
  }

  completeIdentify(features: readonly IdentifyFeatureCard[]): void {
    this.identifyFeatures.set(features);
    this.identifyError.set(null);
    this.identifyStatus.set(features.length > 0 ? 'loaded' : 'empty');
    const t = this.t();
    const nearest = this.nearestMeteoStation();
    this.statusAnnouncement.set(
      features.length > 0
        ? `${t.announceInspectorLoaded} ${features.length}`
        : nearest
          ? `${t.nearestStationTag}: ${nearest.station.stationName}`
          : t.announceInspectorEmpty,
    );
  }

  failIdentify(message: string): void {
    this.identifyFeatures.set([]);
    this.identifyError.set(message);
    this.identifyStatus.set('error');
    this.statusAnnouncement.set(message);
  }

  closeInspector(): void {
    this.inspectorOpen.set(false);
  }

  updateCursorCoords(coords: CursorCoordinates | null): void {
    this.cursorCoords.set(coords);
  }

  updateViewState(center: readonly [number, number], zoom: number): void {
    if (Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      this.currentCenter.set([center[0], center[1]]);
    }
    this.updateZoom(zoom);
  }

  hydrateFromUrl(search: string): void {
    const parsed = parseUrlState(search);
    if (parsed.lang) {
      this.locale.set(parsed.lang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = parsed.lang;
        document.title = TRANSLATIONS[parsed.lang].pageTitle;
      }
    }
    if (parsed.basemap) {
      this.basemapId.set(parsed.basemap);
    }
    if (parsed.metric) {
      this.activeMetric.set(parsed.metric);
    }
    if (parsed.center) {
      this.currentCenter.set([...parsed.center]);
    }
    if (parsed.zoom !== undefined) {
      this.currentZoom.set(parsed.zoom);
    }
    if (parsed.layers !== undefined) {
      const enabled = new Set<OverlayId>(parsed.layers);
      this.overlayStates.update((prev) => {
        const next = { ...prev };
        for (const def of THEMATIC_OVERLAYS) {
          next[def.id] = { ...next[def.id], visible: enabled.has(def.id) };
        }
        return next;
      });
    }
    this.hydratedFromUrl.set(true);
  }

  updateZoom(zoom: number): void {
    if (Number.isFinite(zoom)) {
      this.currentZoom.set(zoom);
    }
  }
}

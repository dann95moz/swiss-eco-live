import { computed, Injectable, signal } from '@angular/core';
import type { IdentifyFeatureCard, SearchSuggestion } from '../core/data/geoadmin.service';
import type {
  DataFreshness,
  RegionalKpis,
  StationTelemetry,
  TelemetryBundle,
  TelemetryMetric,
} from '../core/data/telemetry.service';
import { formatLv95, formatWgs84 } from '../core/gis/lv95-projection';
import {
  BASEMAPS,
  type BasemapDefinition,
  type BasemapId,
  VIEWPORT_PRESETS,
  type ViewportPreset,
  type ViewportPresetId,
} from '../core/gis/swisstopo-layers';
import {
  createInitialOverlayStates,
  type OverlayId,
  type OverlayLayerState,
  THEMATIC_OVERLAYS,
} from '../core/gis/thematic-layers';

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
  readonly seq: number;
}

export type IdentifyStatus = 'idle' | 'loading' | 'loaded' | 'empty' | 'error';

@Injectable({ providedIn: 'root' })
export class EcoMapStore {
  readonly basemapId = signal<BasemapId>('pixelkarte-grau');
  readonly activePreset = signal<ViewportPresetId>('neuchatel');
  readonly presetRequest = signal<PresetRequest>({ preset: VIEWPORT_PRESETS[0], seq: 0 });
  readonly searchFocusRequest = signal<SearchFocusRequest | null>(null);
  readonly pinCoord = signal<readonly [number, number] | null>(null);
  readonly cursorCoords = signal<CursorCoordinates | null>(null);
  readonly currentZoom = signal<number>(VIEWPORT_PRESETS[0].zoom);
  readonly statusAnnouncement = signal<string>('');

  readonly overlayStates = signal<Record<OverlayId, OverlayLayerState>>(
    createInitialOverlayStates(),
  );
  readonly layersPanelOpen = signal<boolean>(
    typeof window === 'undefined' ? true : window.innerWidth >= 768,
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

  readonly activeQueryableLayerIds = computed<readonly string[]>(() => {
    const states = this.overlayStates();
    return THEMATIC_OVERLAYS.filter((def) => def.queryable && states[def.id].visible).map(
      (def) => def.layerId,
    );
  });

  readonly formattedLv95 = computed<string>(() => {
    const coords = this.cursorCoords();
    return coords ? formatLv95(coords.e, coords.n) : '—';
  });

  readonly formattedWgs84 = computed<string>(() => {
    const coords = this.cursorCoords();
    return coords ? formatWgs84(coords.lon, coords.lat) : '—';
  });

  setBasemap(id: BasemapId): void {
    const target = BASEMAPS.find((item) => item.id === id);
    if (!target || this.basemapId() === id) {
      return;
    }
    this.basemapId.set(id);
    this.statusAnnouncement.set(`Basemap set to ${target.label}`);
  }

  flyToPreset(id: ViewportPresetId): void {
    const preset = VIEWPORT_PRESETS.find((item) => item.id === id);
    if (!preset) {
      return;
    }
    this.activePreset.set(id);
    this.presetRequest.update((prev) => ({ preset, seq: prev.seq + 1 }));
    this.statusAnnouncement.set(`Centered on ${preset.label}`);
  }

  focusSearchSuggestion(suggestion: SearchSuggestion): void {
    this.pinCoord.set([...suggestion.coordLv95]);
    this.searchFocusRequest.update((prev) => ({
      coordLv95: [...suggestion.coordLv95],
      zoom: suggestion.zoom,
      label: suggestion.label,
      seq: (prev?.seq ?? 0) + 1,
    }));
    this.statusAnnouncement.set(`Moved to ${suggestion.label}`);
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
    this.statusAnnouncement.set(`${def.label} ${nowVisible ? 'enabled' : 'disabled'}`);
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
    this.layersPanelOpen.update((open) => !open);
  }

  setTelemetryBundle(bundle: TelemetryBundle): void {
    this.telemetryStations.set(bundle.stations);
    this.regionalKpis.set(bundle.kpis);
    this.dataFreshness.set(bundle.freshness);
    this.telemetryTimestamp.set(bundle.timestampUtc);
  }

  toggleTelemetryVisible(): void {
    this.telemetryVisible.update((visible) => !visible);
    this.statusAnnouncement.set(
      `Live stations ${this.telemetryVisible() ? 'shown' : 'hidden'}`,
    );
  }

  setActiveMetric(metric: TelemetryMetric): void {
    this.activeMetric.set(metric);
    this.telemetryVisible.set(true);
    this.statusAnnouncement.set(`Station metric set to ${metric}`);
  }

  selectStation(station: StationTelemetry, coords: CursorCoordinates): void {
    this.pinCoord.set([...station.coordLv95]);
    this.selectedStation.set(station);
    this.identifyCoords.set(coords);
    this.identifyFeatures.set([]);
    this.identifyError.set(null);
    this.identifyStatus.set('loaded');
    this.inspectorOpen.set(true);
    this.statusAnnouncement.set(`Selected station ${station.stationName}`);
  }

  startIdentify(coords: CursorCoordinates): void {
    this.pinCoord.set([coords.e, coords.n]);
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
    this.statusAnnouncement.set(
      features.length > 0
        ? `Inspector loaded ${features.length} feature${features.length === 1 ? '' : 's'}`
        : 'No queryable features at this location',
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

  updateZoom(zoom: number): void {
    if (Number.isFinite(zoom)) {
      this.currentZoom.set(zoom);
    }
  }
}

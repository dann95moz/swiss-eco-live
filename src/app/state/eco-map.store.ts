import { computed, Injectable, signal } from '@angular/core';
import { formatLv95, formatWgs84 } from '../core/gis/lv95-projection';
import {
  BASEMAPS,
  type BasemapDefinition,
  type BasemapId,
  VIEWPORT_PRESETS,
  type ViewportPreset,
  type ViewportPresetId,
} from '../core/gis/swisstopo-layers';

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

@Injectable({ providedIn: 'root' })
export class EcoMapStore {
  readonly basemapId = signal<BasemapId>('pixelkarte-grau');
  readonly activePreset = signal<ViewportPresetId>('neuchatel');
  readonly presetRequest = signal<PresetRequest>({ preset: VIEWPORT_PRESETS[0], seq: 0 });
  readonly cursorCoords = signal<CursorCoordinates | null>(null);
  readonly currentZoom = signal<number>(VIEWPORT_PRESETS[0].zoom);
  readonly statusAnnouncement = signal<string>('');

  readonly activeBasemap = computed<BasemapDefinition>(
    () => BASEMAPS.find((item) => item.id === this.basemapId()) ?? BASEMAPS[0],
  );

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

  updateCursorCoords(coords: CursorCoordinates | null): void {
    this.cursorCoords.set(coords);
  }

  updateZoom(zoom: number): void {
    if (Number.isFinite(zoom)) {
      this.currentZoom.set(zoom);
    }
  }
}

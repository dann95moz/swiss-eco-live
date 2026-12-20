import { Injectable } from '@angular/core';
import { defaults as defaultControls } from 'ol/control/defaults';
import ScaleLine from 'ol/control/ScaleLine';
import type TileLayer from 'ol/layer/Tile';
import OlMap from 'ol/Map';
import type WMTS from 'ol/source/WMTS';
import View from 'ol/View';
import {
  LV95_EXTENT,
  LV95_RESOLUTIONS,
  lv95ToWgs84,
  registerLv95Projection,
} from '../../core/gis/lv95-projection';
import {
  BASEMAPS,
  type BasemapId,
  createSwisstopoWmtsLayer,
  VIEWPORT_PRESETS,
} from '../../core/gis/swisstopo-layers';
import type { CursorCoordinates } from '../../state/eco-map.store';

@Injectable({ providedIn: 'root' })
export class MapEngineService {
  private map: OlMap | null = null;
  private hostElement: HTMLElement | null = null;
  private readonly basemapLayers = new Map<BasemapId, TileLayer<WMTS>>();
  private pendingFrameId: number | null = null;
  private pendingCoordinate: readonly [number, number] | null = null;
  private onCoordsLeave: (() => void) | null = null;

  mount(
    target: HTMLElement,
    initialBasemap: BasemapId,
    onCoords: (coords: CursorCoordinates | null) => void,
    onZoom: (zoom: number) => void,
  ): void {
    if (this.map) {
      this.dispose();
    }

    const projection = registerLv95Projection();
    this.basemapLayers.clear();

    const layers = BASEMAPS.map((def) => {
      const layer = createSwisstopoWmtsLayer(def, projection, def.id === initialBasemap);
      this.basemapLayers.set(def.id, layer);
      return layer;
    });

    const initialPreset = VIEWPORT_PRESETS[0];
    const view = new View({
      projection,
      center: [...initialPreset.center],
      resolutions: [...LV95_RESOLUTIONS],
      zoom: initialPreset.zoom,
      extent: [...LV95_EXTENT],
      constrainOnlyCenter: true,
      minZoom: 12,
      maxZoom: 27,
    });

    this.map = new OlMap({
      target,
      layers,
      view,
      controls: defaultControls({ attributionOptions: { collapsible: true } }).extend([
        new ScaleLine({ units: 'metric' }),
      ]),
    });

    this.hostElement = target;

    this.map.on('pointermove', (event) => {
      if (event.dragging) {
        return;
      }
      this.pendingCoordinate = [event.coordinate[0], event.coordinate[1]];
      if (this.pendingFrameId !== null) {
        return;
      }
      this.pendingFrameId = requestAnimationFrame(() => {
        this.pendingFrameId = null;
        const coord = this.pendingCoordinate;
        this.pendingCoordinate = null;
        if (!coord) {
          return;
        }
        const [lon, lat] = lv95ToWgs84(coord);
        onCoords({ e: coord[0], n: coord[1], lon, lat });
      });
    });

    this.onCoordsLeave = () => {
      this.pendingCoordinate = null;
      if (this.pendingFrameId !== null) {
        cancelAnimationFrame(this.pendingFrameId);
        this.pendingFrameId = null;
      }
      onCoords(null);
    };
    this.hostElement.addEventListener('mouseleave', this.onCoordsLeave);

    this.map.on('moveend', () => {
      const zoom = this.map?.getView().getZoom();
      if (typeof zoom === 'number') {
        onZoom(zoom);
      }
    });

    const startingZoom = view.getZoom();
    if (typeof startingZoom === 'number') {
      onZoom(startingZoom);
    }
  }

  setActiveBasemap(id: BasemapId): void {
    this.basemapLayers.forEach((layer, key) => {
      layer.setVisible(key === id);
    });
  }

  flyTo(center: readonly [number, number], zoom: number): void {
    const view = this.map?.getView();
    if (!view) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    view.animate({
      center: [...center],
      zoom,
      duration: prefersReducedMotion ? 0 : 450,
    });
  }

  dispose(): void {
    if (this.pendingFrameId !== null) {
      cancelAnimationFrame(this.pendingFrameId);
      this.pendingFrameId = null;
    }
    this.pendingCoordinate = null;

    if (this.hostElement && this.onCoordsLeave) {
      this.hostElement.removeEventListener('mouseleave', this.onCoordsLeave);
    }
    this.hostElement = null;
    this.onCoordsLeave = null;

    this.basemapLayers.clear();

    if (this.map) {
      this.map.setTarget(undefined);
      this.map.dispose();
      this.map = null;
    }
  }
}

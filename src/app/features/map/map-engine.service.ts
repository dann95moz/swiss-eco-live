import { Injectable } from '@angular/core';
import { defaults as defaultControls } from 'ol/control/defaults';
import ScaleLine from 'ol/control/ScaleLine';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import type TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import OlMap from 'ol/Map';
import type TileWMS from 'ol/source/TileWMS';
import VectorSource from 'ol/source/Vector';
import type WMTS from 'ol/source/WMTS';
import CircleStyle from 'ol/style/Circle';
import Fill from 'ol/style/Fill';
import Stroke from 'ol/style/Stroke';
import Style from 'ol/style/Style';
import Text from 'ol/style/Text';
import View from 'ol/View';
import type { StationTelemetry, TelemetryMetric } from '../../core/data/telemetry.service';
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
import {
  createThematicOverlayLayer,
  type OverlayId,
  type OverlayLayerState,
  THEMATIC_OVERLAYS,
} from '../../core/gis/thematic-layers';
import type { CursorCoordinates } from '../../state/eco-map.store';

export interface MapClickContext {
  readonly coordLv95: readonly [number, number];
  readonly lon: number;
  readonly lat: number;
  readonly mapExtent: readonly [number, number, number, number];
  readonly viewportSize: readonly [number, number];
}

function getMetricColor(station: StationTelemetry, metric: TelemetryMetric): string {
  if (metric === 'hydro') {
    return station.waterBodyType === 'Lake' ? '#0284c7' : '#0369a1';
  }
  if (metric === 'temp') {
    const v = station.tempC;
    if (v === null) return '#64748b';
    if (v <= 0) return '#2563eb';
    if (v <= 6) return '#0891b2';
    if (v <= 14) return '#059669';
    if (v <= 22) return '#d97706';
    return '#dc2626';
  }
  if (metric === 'anomaly') {
    const v = station.tempAnomalyC;
    if (v === null) return '#64748b';
    if (v <= -2) return '#1d4ed8';
    if (v <= -0.5) return '#0284c7';
    if (v < 0.5) return '#059669';
    if (v < 2) return '#d97706';
    return '#dc2626';
  }
  if (metric === 'radiation') {
    const v = station.solarWm2;
    if (v === null) return '#64748b';
    if (v <= 10) return '#475569';
    if (v <= 150) return '#ca8a04';
    if (v <= 400) return '#ea580c';
    return '#b91c1c';
  }
  if (metric === 'precip') {
    const v = station.precipMm;
    if (v === null) return '#64748b';
    if (v <= 0) return '#94a3b8';
    if (v <= 1) return '#38bdf8';
    if (v <= 5) return '#2563eb';
    return '#1e3a8a';
  }
  if (metric === 'wind') {
    const v = station.windKmh;
    if (v === null) return '#64748b';
    if (v <= 10) return '#0d9488';
    if (v <= 25) return '#0284c7';
    if (v <= 45) return '#d97706';
    return '#be123c';
  }
  const rh = station.humidityPct;
  if (rh === null) return '#64748b';
  if (rh >= 90) return '#4338ca';
  if (rh >= 70) return '#0284c7';
  if (rh >= 45) return '#059669';
  return '#d97706';
}

function getMetricLabel(station: StationTelemetry, metric: TelemetryMetric): string {
  switch (metric) {
    case 'hydro':
      return station.waterBodyType === 'Lake' ? 'L' : 'R';
    case 'temp':
      return station.tempC !== null ? `${station.tempC.toFixed(1)}°` : '';
    case 'anomaly':
      return station.tempAnomalyC !== null
        ? `${station.tempAnomalyC >= 0 ? '+' : ''}${station.tempAnomalyC.toFixed(1)}`
        : '';
    case 'radiation':
      return station.solarWm2 !== null ? `${Math.round(station.solarWm2)}` : '';
    case 'precip':
      return station.precipMm !== null ? `${station.precipMm.toFixed(1)}` : '';
    case 'wind':
      return station.windKmh !== null ? `${Math.round(station.windKmh)}` : '';
    case 'humidity':
      return station.humidityPct !== null ? `${Math.round(station.humidityPct)}%` : '';
  }
}

@Injectable({ providedIn: 'root' })
export class MapEngineService {
  private map: OlMap | null = null;
  private hostElement: HTMLElement | null = null;
  private readonly basemapLayers = new Map<BasemapId, TileLayer<WMTS>>();
  private readonly overlayLayers = new Map<OverlayId, TileLayer<WMTS | TileWMS>>();
  private stationsSource: VectorSource<Feature<Point>> | null = null;
  private stationsLayer: VectorLayer<VectorSource<Feature<Point>>> | null = null;
  private activeMetric: TelemetryMetric = 'temp';
  private pinSource: VectorSource<Feature<Point>> | null = null;
  private pendingFrameId: number | null = null;
  private pendingCoordinate: readonly [number, number] | null = null;
  private onCoordsLeave: (() => void) | null = null;

  mount(
    target: HTMLElement,
    initialBasemap: BasemapId,
    onCoords: (coords: CursorCoordinates | null) => void,
    onZoom: (zoom: number) => void,
    initialOverlays?: Record<OverlayId, OverlayLayerState>,
    onMapClick?: (context: MapClickContext) => void,
    onStationClick?: (station: StationTelemetry, coords: CursorCoordinates) => void,
  ): void {
    if (this.map) {
      this.dispose();
    }

    const projection = registerLv95Projection();
    this.basemapLayers.clear();
    this.overlayLayers.clear();

    const basemaps = BASEMAPS.map((def) => {
      const layer = createSwisstopoWmtsLayer(def, projection, def.id === initialBasemap);
      this.basemapLayers.set(def.id, layer);
      return layer;
    });

    const overlays = THEMATIC_OVERLAYS.map((def) => {
      const initial = initialOverlays?.[def.id];
      const visible = initial?.visible ?? def.defaultVisible;
      const opacity = initial?.opacity ?? def.defaultOpacity;
      const layer = createThematicOverlayLayer(def, projection, visible, opacity);
      this.overlayLayers.set(def.id, layer);
      return layer;
    });

    this.stationsSource = new VectorSource<Feature<Point>>();
    this.stationsLayer = new VectorLayer({
      source: this.stationsSource,
      zIndex: 40,
      style: (feature) => {
        const station = feature.get('station') as StationTelemetry | undefined;
        if (!station) {
          return undefined;
        }
        const label = getMetricLabel(station, this.activeMetric);
        const fillColor = getMetricColor(station, this.activeMetric);
        return new Style({
          image: new CircleStyle({
            radius: station.stationId === 'NEU' ? 8 : 6,
            fill: new Fill({ color: fillColor }),
            stroke: new Stroke({
              color: station.inBlnZone ? '#facc15' : '#ffffff',
              width: station.inBlnZone ? 2.5 : 1.75,
            }),
          }),
          text: label
            ? new Text({
                text: label,
                offsetY: -14,
                font: '600 11px ui-monospace, SFMono-Regular, Menlo, monospace',
                fill: new Fill({ color: '#0f172a' }),
                stroke: new Stroke({ color: 'rgba(255,255,255,0.94)', width: 3 }),
              })
            : undefined,
        });
      },
    });

    this.pinSource = new VectorSource<Feature<Point>>();
    const pinLayer = new VectorLayer({
      source: this.pinSource,
      zIndex: 50,
      style: new Style({
        image: new CircleStyle({
          radius: 7,
          fill: new Fill({ color: '#0f5132' }),
          stroke: new Stroke({ color: '#ffffff', width: 2.5 }),
        }),
      }),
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
      layers: [...basemaps, ...overlays, this.stationsLayer, pinLayer],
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

    this.map.on('singleclick', (event) => {
      if (!this.map) {
        return;
      }

      if (onStationClick && this.stationsLayer) {
        let hitStation: StationTelemetry | null = null;
        this.map.forEachFeatureAtPixel(
          event.pixel,
          (feature) => {
            const candidate = feature.get('station') as StationTelemetry | undefined;
            if (candidate) {
              hitStation = candidate;
              return true;
            }
            return false;
          },
          {
            hitTolerance: 6,
            layerFilter: (layer) => layer === this.stationsLayer,
          },
        );

        if (hitStation !== null) {
          const station: StationTelemetry = hitStation;
          const [lon, lat] = lv95ToWgs84(station.coordLv95);
          onStationClick(station, {
            e: station.coordLv95[0],
            n: station.coordLv95[1],
            lon,
            lat,
          });
          return;
        }
      }

      if (!onMapClick) {
        return;
      }
      const size = this.map.getSize();
      if (!size || size[0] <= 0 || size[1] <= 0) {
        return;
      }
      const extent = this.map.getView().calculateExtent(size);
      const easting = event.coordinate[0];
      const northing = event.coordinate[1];
      const [lon, lat] = lv95ToWgs84([easting, northing]);
      onMapClick({
        coordLv95: [easting, northing],
        lon,
        lat,
        mapExtent: [extent[0], extent[1], extent[2], extent[3]],
        viewportSize: [size[0], size[1]],
      });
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

  syncOverlays(states: Record<OverlayId, OverlayLayerState>): void {
    this.overlayLayers.forEach((layer, id) => {
      const state = states[id];
      if (!state) {
        return;
      }
      layer.setVisible(state.visible);
      layer.setOpacity(state.opacity);
    });
  }

  setTelemetryStations(
    stations: readonly StationTelemetry[],
    metric: TelemetryMetric,
    visible: boolean,
  ): void {
    this.activeMetric = metric;
    if (!this.stationsSource || !this.stationsLayer) {
      return;
    }

    this.stationsLayer.setVisible(visible);
    this.stationsSource.clear(true);

    if (!visible || stations.length === 0) {
      return;
    }

    const filtered =
      metric === 'hydro'
        ? stations.filter((s) => s.source === 'bafu')
        : stations.filter((s) => s.source === 'meteoswiss');

    const features = filtered.map((station) => {
      const feature = new Feature({
        geometry: new Point([station.coordLv95[0], station.coordLv95[1]]),
      });
      feature.set('station', station);
      return feature;
    });
    this.stationsSource.addFeatures(features);
    this.stationsLayer.changed();
  }

  setPin(coord: readonly [number, number] | null): void {
    if (!this.pinSource) {
      return;
    }
    this.pinSource.clear(true);
    if (!coord) {
      return;
    }
    this.pinSource.addFeature(new Feature({ geometry: new Point([coord[0], coord[1]]) }));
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

    this.stationsSource?.clear(true);
    this.stationsSource = null;
    this.stationsLayer = null;
    this.pinSource?.clear(true);
    this.pinSource = null;
    this.basemapLayers.clear();
    this.overlayLayers.clear();

    if (this.map) {
      this.map.setTarget(undefined);
      this.map.dispose();
      this.map = null;
    }
  }
}

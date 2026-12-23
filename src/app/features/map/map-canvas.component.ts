import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { GeoAdminService } from '../../core/data/geoadmin.service';
import { TelemetryService } from '../../core/data/telemetry.service';
import { EcoMapStore } from '../../state/eco-map.store';
import { type MapClickContext, MapEngineService } from './map-engine.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-canvas',
  styleUrl: './map-canvas.component.scss',
  templateUrl: './map-canvas.component.html',
})
export class MapCanvasComponent {
  protected readonly store = inject(EcoMapStore);
  private readonly engine = inject(MapEngineService);
  private readonly geoAdmin = inject(GeoAdminService);
  private readonly telemetry = inject(TelemetryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mapHost = viewChild.required<ElementRef<HTMLDivElement>>('mapHost');
  private lastSearchSeq = 0;
  private readonly mapClicks$ = new Subject<MapClickContext>();
  private readonly searchIdentifies$ = new Subject<{
    readonly coordLv95: readonly [number, number];
    readonly origin: string;
  }>();

  constructor() {
    this.mapClicks$
      .pipe(
        switchMap((context) => {
          const coords = {
            e: context.coordLv95[0],
            n: context.coordLv95[1],
            lon: context.lon,
            lat: context.lat,
          };
          this.store.startIdentify(coords);

          const layerIds = this.store.activeQueryableLayerIds();
          if (layerIds.length === 0) {
            this.store.completeIdentify([]);
            return of(null);
          }

          return this.geoAdmin
            .identifyAt({
              coordLv95: context.coordLv95,
              mapExtent: context.mapExtent,
              viewportSize: context.viewportSize,
              layerIds,
              lang: this.store.locale(),
            })
            .pipe(
              catchError(() => {
                this.store.failIdentify(this.store.t().identifyErrorFallback);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((features) => {
        if (features !== null) {
          this.store.completeIdentify(features);
        }
      });

    this.searchIdentifies$
      .pipe(
        switchMap(({ coordLv95, origin }) => {
          const layerIds = this.store.allQueryableLayerIds();
          if (layerIds.length === 0) {
            this.store.completeIdentify([]);
            return of(null);
          }

          const [e, n] = coordLv95;
          const halfSpan = origin === 'address' ? 120 : 500;
          return this.geoAdmin
            .identifyAt({
              coordLv95,
              mapExtent: [e - halfSpan, n - halfSpan, e + halfSpan, n + halfSpan],
              viewportSize: [600, 600],
              layerIds,
              lang: this.store.locale(),
            })
            .pipe(
              catchError(() => {
                this.store.failIdentify(this.store.t().identifyErrorFallback);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((features) => {
        if (features !== null) {
          this.store.completeIdentify(features);
        }
      });

    afterNextRender(() => {
      const host = this.mapHost().nativeElement;
      this.engine.mount(
        host,
        this.store.basemapId(),
        (coords) => this.store.updateCursorCoords(coords),
        (center, zoom) => this.store.updateViewState(center, zoom),
        this.store.overlayStates(),
        (context) => this.mapClicks$.next(context),
        (station, coords) => this.store.selectStation(station, coords),
        {
          center: this.store.currentCenter(),
          zoom: this.store.currentZoom(),
        },
      );
      const t = this.store.t();
      this.engine.updateControlLabels?.(t.zoomInTip, t.zoomOutTip, t.attributionsTip);

      this.telemetry
        .loadTelemetry()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((bundle) => {
          this.store.setTelemetryBundle(bundle);
        });
    });

    effect(() => {
      this.engine.setActiveBasemap(this.store.basemapId());
    });

    effect(() => {
      this.engine.syncOverlays(this.store.overlayStates());
    });

    effect(() => {
      this.engine.setTelemetryStations(
        this.store.telemetryStations(),
        this.store.activeMetric(),
        this.store.telemetryVisible(),
      );
    });

    effect(() => {
      this.engine.setPin(this.store.pinCoord(), this.store.pinLabel());
    });

    effect(() => {
      const request = this.store.presetRequest();
      if (request.seq > 0) {
        this.engine.flyTo(request.preset.center, request.preset.zoom);
      }
    });

    effect(() => {
      const t = this.store.t();
      this.engine.updateControlLabels?.(t.zoomInTip, t.zoomOutTip, t.attributionsTip);
    });

    effect(() => {
      const focus = this.store.searchFocusRequest();
      if (focus && focus.seq > this.lastSearchSeq) {
        this.lastSearchSeq = focus.seq;
        untracked(() => {
          this.engine.flyTo(focus.coordLv95, focus.zoom);
          this.searchIdentifies$.next({
            coordLv95: focus.coordLv95,
            origin: focus.origin,
          });
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.engine.dispose();
    });
  }
}

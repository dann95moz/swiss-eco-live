import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { EcoMapStore } from '../../state/eco-map.store';
import { MapEngineService } from './map-engine.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-canvas',
  styleUrl: './map-canvas.component.scss',
  templateUrl: './map-canvas.component.html',
})
export class MapCanvasComponent {
  private readonly store = inject(EcoMapStore);
  private readonly engine = inject(MapEngineService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mapHost = viewChild.required<ElementRef<HTMLDivElement>>('mapHost');

  constructor() {
    afterNextRender(() => {
      const host = this.mapHost().nativeElement;
      this.engine.mount(
        host,
        this.store.basemapId(),
        (coords) => this.store.updateCursorCoords(coords),
        (zoom) => this.store.updateZoom(zoom),
      );
    });

    effect(() => {
      this.engine.setActiveBasemap(this.store.basemapId());
    });

    effect(() => {
      const request = this.store.presetRequest();
      if (request.seq > 0) {
        this.engine.flyTo(request.preset.center, request.preset.zoom);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.engine.dispose();
    });
  }
}

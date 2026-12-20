import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MapCanvasComponent } from './features/map/map-canvas.component';
import { MapToolbarComponent } from './features/map/map-toolbar.component';
import { EcoMapStore } from './state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MapCanvasComponent, MapToolbarComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(EcoMapStore);
}

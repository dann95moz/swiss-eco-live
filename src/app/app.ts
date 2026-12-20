import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KpiBarComponent } from './features/dashboard/kpi-bar.component';
import { InspectorDrawerComponent } from './features/inspector/inspector-drawer.component';
import { MapCanvasComponent } from './features/map/map-canvas.component';
import { MapToolbarComponent } from './features/map/map-toolbar.component';
import { SearchBoxComponent } from './features/search/search-box.component';
import { LayerPanelComponent } from './features/sidebar/layer-panel.component';
import { EcoMapStore } from './state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MapCanvasComponent,
    MapToolbarComponent,
    SearchBoxComponent,
    LayerPanelComponent,
    InspectorDrawerComponent,
    KpiBarComponent,
  ],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(EcoMapStore);
}

import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { serializeUrlState } from './core/gis/url-state';
import { KpiBarComponent } from './features/dashboard/kpi-bar.component';
import { WelcomeGuideComponent } from './features/guide/welcome-guide.component';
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
    WelcomeGuideComponent,
    KpiBarComponent,
  ],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(EcoMapStore);

  constructor() {
    if (typeof window !== 'undefined' && window.location.search) {
      this.store.hydrateFromUrl(window.location.search);
    }

    effect(() => {
      const query = serializeUrlState({
        center: this.store.currentCenter(),
        zoom: this.store.currentZoom(),
        basemap: this.store.basemapId(),
        metric: this.store.activeMetric(),
        lang: this.store.locale(),
        layers: this.store.activeOverlayIds(),
      });

      if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
        const nextUrl = `${window.location.pathname}?${query}${window.location.hash}`;
        if (window.location.search !== `?${query}`) {
          window.history.replaceState(null, '', nextUrl);
        }
      }
    });
  }
}

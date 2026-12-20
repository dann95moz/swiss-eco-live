import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { formatLv95, formatWgs84 } from '../../core/gis/gis-catalog';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-inspector-drawer',
  styleUrl: './inspector-drawer.component.scss',
  templateUrl: './inspector-drawer.component.html',
})
export class InspectorDrawerComponent {
  protected readonly store = inject(EcoMapStore);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.store.inspectorOpen()) {
      this.store.closeInspector();
    }
  }

  protected formatCoordLv95(e: number, n: number): string {
    return formatLv95(e, n);
  }

  protected formatCoordWgs84(lon: number, lat: number): string {
    return formatWgs84(lon, lat);
  }

  protected formatNumber(value: number | null, digits = 0): string {
    if (value === null || !Number.isFinite(value)) {
      return '—';
    }
    const intlLocale = this.store.locale() === 'fr' ? 'fr-CH' : 'en-CH';
    return value.toLocaleString(intlLocale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }
}

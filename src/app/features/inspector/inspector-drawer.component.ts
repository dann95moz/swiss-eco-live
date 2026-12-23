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

  protected estimateSolarChfYr(kwhYr: number | null): string {
    if (kwhYr === null || !Number.isFinite(kwhYr) || kwhYr <= 0) {
      return '—';
    }
    // ~0.28 CHF/kWh average Swiss residential electricity tariff (ElCom)
    const chf = Math.round(kwhYr * 0.28);
    return `~${this.formatNumber(chf)} CHF`;
  }

  protected estimateHouseholds(kwhYr: number | null): string {
    if (kwhYr === null || !Number.isFinite(kwhYr) || kwhYr <= 0) {
      return '—';
    }
    // ~4,500 kWh/yr typical Swiss household consumption
    const homes = kwhYr / 4500;
    return `~${this.formatNumber(homes, 1)} ${this.store.t().householdsUnit}`;
  }

  protected formatSuitability(rawLabel: string): string {
    const normalized = rawLabel.trim().toLowerCase();
    const labels = this.store.t().solarSuitability;
    switch (normalized) {
      case 'hervorragend':
      case 'top':
      case 'excellent':
        return labels.excellent;
      case 'sehr gut':
      case 'très bon':
      case 'very good':
        return labels.veryGood;
      case 'gut':
      case 'bon':
      case 'good':
        return labels.good;
      case 'mittel':
      case 'moyen':
      case 'moderate':
        return labels.moderate;
      case 'gering':
      case 'faible':
      case 'low':
        return labels.low;
      default:
        return rawLabel || '—';
    }
  }
}

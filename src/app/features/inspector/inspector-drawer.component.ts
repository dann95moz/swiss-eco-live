import { ChangeDetectionStrategy, Component, effect, HostListener, inject } from '@angular/core';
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
  private previousFocus: HTMLElement | null = null;
  private wasOpen = false;

  constructor() {
    effect(() => {
      const open = this.store.inspectorOpen();
      if (open && !this.wasOpen && typeof document !== 'undefined') {
        const active = document.activeElement;
        this.previousFocus = active instanceof HTMLElement ? active : null;
      }
      this.wasOpen = open;
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.store.inspectorOpen()) {
      this.closeAndRestoreFocus();
    }
  }

  protected closeAndRestoreFocus(): void {
    this.store.closeInspector();
    if (typeof document === 'undefined') {
      return;
    }
    const target =
      this.previousFocus && this.previousFocus.isConnected && this.previousFocus !== document.body
        ? this.previousFocus
        : document.getElementById('swiss-search-input') ??
          document.getElementById('swiss-map-canvas');
    this.previousFocus = null;
    queueMicrotask(() => target?.focus());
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

  protected formatWaterBody(raw: string | null): string {
    if (!raw) {
      return '—';
    }
    const lower = raw.trim().toLowerCase();
    if (lower === 'river' || lower === 'rivière') {
      return this.store.t().waterBodyTypes.river;
    }
    if (lower === 'lake' || lower === 'lac') {
      return this.store.t().waterBodyTypes.lake;
    }
    return raw;
  }

  protected localizeHydroUrl(url: string): string {
    const lang = this.store.locale();
    return url.replace(/\/(en|fr|de|it)\//, `/${lang}/`);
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

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-kpi-bar',
  styleUrl: './kpi-bar.component.scss',
  templateUrl: './kpi-bar.component.html',
})
export class KpiBarComponent {
  protected readonly store = inject(EcoMapStore);

  protected readonly formattedTime = computed<string>(() => {
    const raw = this.store.telemetryTimestamp();
    if (!raw) {
      return '—';
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      try {
        const formatted = new Intl.DateTimeFormat(this.store.locale() === 'fr' ? 'fr-CH' : 'en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Europe/Zurich',
          hour12: false,
        }).format(parsed);
        return `${formatted} CET`;
      } catch {
        // Fallback below
      }
    }
    const match = raw.match(/T(\d{2}:\d{2})/);
    return match ? `${match[1]} UTC` : raw;
  });

  protected formatTemp(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    const intlLocale = this.store.locale() === 'fr' ? 'fr-CH' : 'en-CH';
    return `${value.toLocaleString(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°C`;
  }
}

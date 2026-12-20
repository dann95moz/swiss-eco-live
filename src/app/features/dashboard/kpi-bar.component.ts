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
    const match = raw.match(/T(\d{2}:\d{2})/);
    return match ? `${match[1]} UTC` : raw;
  });

  protected formatTemp(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    return `${value.toFixed(1)}°C`;
  }
}

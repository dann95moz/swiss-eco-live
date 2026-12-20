import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { METRIC_LEGEND_SCALES, type MetricLegendStop } from '../../core/gis/metric-legend';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-legend',
  styleUrl: './map-legend.component.scss',
  templateUrl: './map-legend.component.html',
})
export class MapLegendComponent {
  protected readonly store = inject(EcoMapStore);

  protected readonly stops = computed<readonly MetricLegendStop[]>(
    () => METRIC_LEGEND_SCALES[this.store.activeMetric()],
  );

  protected resolveLabel(stop: MetricLegendStop): string {
    if (stop.labelKey === 'river') {
      return this.store.t().legendRiver;
    }
    if (stop.labelKey === 'lake') {
      return this.store.t().legendLake;
    }
    return stop.label ?? '';
  }
}

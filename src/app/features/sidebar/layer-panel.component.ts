import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TELEMETRY_METRIC_OPTIONS } from '../../core/data/telemetry.service';
import { type OverlayId, THEMATIC_OVERLAYS } from '../../core/gis/thematic-layers';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-layer-panel',
  styleUrl: './layer-panel.component.scss',
  templateUrl: './layer-panel.component.html',
})
export class LayerPanelComponent {
  protected readonly store = inject(EcoMapStore);
  protected readonly overlays = THEMATIC_OVERLAYS;
  protected readonly metrics = TELEMETRY_METRIC_OPTIONS;

  protected toPercent(opacity: number): number {
    return Math.round(opacity * 100);
  }

  protected onOpacityInput(id: OverlayId, rawValue: string): void {
    const percent = Number(rawValue);
    if (!Number.isFinite(percent)) {
      return;
    }
    this.store.setOverlayOpacity(id, percent / 100);
  }
}

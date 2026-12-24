import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-welcome-guide',
  styleUrl: './welcome-guide.component.scss',
  templateUrl: './welcome-guide.component.html',
})
export class WelcomeGuideComponent {
  protected readonly store = inject(EcoMapStore);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.store.guideOpen()) {
      this.dismiss(true);
    }
  }

  protected onDismissClick(event: MouseEvent): void {
    // Only restore focus to ? button for keyboard activation (detail === 0), not mobile touch taps
    this.dismiss(event.detail === 0);
  }

  private dismiss(restoreFocus: boolean): void {
    this.store.dismissGuide();
    if (restoreFocus && typeof document !== 'undefined') {
      queueMicrotask(() => document.getElementById('guide-toggle-btn')?.focus());
    }
  }
}

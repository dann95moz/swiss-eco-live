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
      this.closeAndRestoreFocus();
    }
  }

  protected closeAndRestoreFocus(): void {
    this.store.dismissGuide();
    if (typeof document !== 'undefined') {
      queueMicrotask(() => document.getElementById('guide-toggle-btn')?.focus());
    }
  }
}

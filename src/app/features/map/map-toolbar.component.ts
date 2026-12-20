import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { BASEMAPS, VIEWPORT_PRESETS } from '../../core/gis/swisstopo-layers';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-map-toolbar',
  styleUrl: './map-toolbar.component.scss',
  templateUrl: './map-toolbar.component.html',
})
export class MapToolbarComponent {
  protected readonly store = inject(EcoMapStore);
  protected readonly basemaps = BASEMAPS;
  protected readonly presets = VIEWPORT_PRESETS;

  private readonly destroyRef = inject(DestroyRef);
  private readonly toolbarRef = viewChild.required<ElementRef<HTMLDivElement>>('toolbarEl');

  constructor() {
    afterNextRender(() => {
      if (typeof HTMLElement === 'undefined' || 'focusGroup' in HTMLElement.prototype) {
        return;
      }

      const bar = this.toolbarRef().nativeElement;
      const getItems = (): HTMLButtonElement[] =>
        Array.from(bar.querySelectorAll<HTMLButtonElement>('button[type="button"]'));

      const items = getItems();
      items.forEach((btn, idx) => {
        btn.tabIndex = idx === 0 ? 0 : -1;
      });

      const handleFocusIn = (event: FocusEvent): void => {
        const target = event.target as HTMLButtonElement | null;
        if (!target) {
          return;
        }
        const current = getItems();
        if (current.includes(target)) {
          current.forEach((btn) => {
            btn.tabIndex = btn === target ? 0 : -1;
          });
        }
      };

      const handleKeyDown = (event: KeyboardEvent): void => {
        const current = getItems();
        const activeIndex = current.indexOf(document.activeElement as HTMLButtonElement);
        if (activeIndex === -1 || current.length === 0) {
          return;
        }

        const rtl = getComputedStyle(bar).direction === 'rtl';
        let nextIndex: number | null = null;

        switch (event.key) {
          case 'ArrowRight':
            nextIndex = (activeIndex + (rtl ? -1 : 1) + current.length) % current.length;
            break;
          case 'ArrowLeft':
            nextIndex = (activeIndex + (rtl ? 1 : -1) + current.length) % current.length;
            break;
          case 'Home':
            nextIndex = 0;
            break;
          case 'End':
            nextIndex = current.length - 1;
            break;
          default:
            return;
        }

        event.preventDefault();
        current[nextIndex].focus();
      };

      bar.addEventListener('focusin', handleFocusIn);
      bar.addEventListener('keydown', handleKeyDown);

      this.destroyRef.onDestroy(() => {
        bar.removeEventListener('focusin', handleFocusIn);
        bar.removeEventListener('keydown', handleKeyDown);
      });
    });
  }
}

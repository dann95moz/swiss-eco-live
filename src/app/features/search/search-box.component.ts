import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { GeoAdminService, type SearchSuggestion } from '../../core/data/geoadmin.service';
import { EcoMapStore } from '../../state/eco-map.store';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-search-box',
  styleUrl: './search-box.component.scss',
  templateUrl: './search-box.component.html',
})
export class SearchBoxComponent {
  private readonly geoAdmin = inject(GeoAdminService);
  protected readonly store = inject(EcoMapStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly query$ = new Subject<string>();

  protected readonly query = signal<string>('');
  protected readonly suggestions = signal<readonly SearchSuggestion[]>([]);
  protected readonly dropdownOpen = signal<boolean>(false);
  protected readonly loading = signal<boolean>(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly activeIndex = signal<number>(-1);

  constructor() {
    this.query$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((term) => {
          const trimmed = term.trim();
          if (trimmed.length < 2) {
            this.loading.set(false);
            this.errorMessage.set(null);
            return of<readonly SearchSuggestion[]>([]);
          }

          this.loading.set(true);
          this.errorMessage.set(null);

          return this.geoAdmin.searchLocations(trimmed).pipe(
            catchError(() => {
              this.errorMessage.set(this.store.t().searchUnavailable);
              return of<readonly SearchSuggestion[]>([]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.loading.set(false);
        this.suggestions.set(results);
        this.activeIndex.set(-1);
        this.dropdownOpen.set(this.query().trim().length >= 2 && (results.length > 0 || !!this.errorMessage()));
      });
  }

  protected onInput(value: string): void {
    this.query.set(value);
    if (value.trim().length < 2) {
      this.suggestions.set([]);
      this.dropdownOpen.set(false);
      this.activeIndex.set(-1);
      this.errorMessage.set(null);
    }
    this.query$.next(value);
  }

  protected onFocus(): void {
    if (this.suggestions().length > 0 || this.errorMessage()) {
      this.dropdownOpen.set(true);
    }
  }

  protected onBlur(): void {
    setTimeout(() => {
      this.dropdownOpen.set(false);
    }, 150);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const items = this.suggestions();

    switch (event.key) {
      case 'ArrowDown':
        if (items.length === 0) {
          return;
        }
        event.preventDefault();
        this.dropdownOpen.set(true);
        this.activeIndex.update((idx) => (idx + 1) % items.length);
        break;
      case 'ArrowUp':
        if (items.length === 0) {
          return;
        }
        event.preventDefault();
        this.dropdownOpen.set(true);
        this.activeIndex.update((idx) => (idx <= 0 ? items.length - 1 : idx - 1));
        break;
      case 'Enter': {
        const index = this.activeIndex();
        const target = index >= 0 ? items[index] : items[0];
        if (target && this.dropdownOpen()) {
          event.preventDefault();
          this.selectSuggestion(target);
        }
        break;
      }
      case 'Escape':
        this.dropdownOpen.set(false);
        this.activeIndex.set(-1);
        break;
    }
  }

  protected selectSuggestion(suggestion: SearchSuggestion): void {
    this.query.set(suggestion.label);
    this.suggestions.set([]);
    this.dropdownOpen.set(false);
    this.activeIndex.set(-1);
    this.errorMessage.set(null);
    this.store.focusSearchSuggestion(suggestion);
  }

  protected clearSearch(): void {
    this.query.set('');
    this.suggestions.set([]);
    this.dropdownOpen.set(false);
    this.activeIndex.set(-1);
    this.errorMessage.set(null);
    this.query$.next('');
  }
}

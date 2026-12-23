import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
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
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly query$ = new Subject<string>();

  protected readonly query = signal<string>('');
  protected readonly suggestions = signal<readonly SearchSuggestion[]>([]);
  protected readonly dropdownOpen = signal<boolean>(false);
  protected readonly loading = signal<boolean>(false);
  protected readonly hasSearched = signal<boolean>(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly activeIndex = signal<number>(-1);

  constructor() {
    effect(() => {
      if (this.store.presetRequest().seq > 0) {
        this.query.set('');
        this.suggestions.set([]);
        this.hasSearched.set(false);
        this.dropdownOpen.set(false);
        this.activeIndex.set(-1);
        this.errorMessage.set(null);
      }
    });

    this.query$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((term) => {
          const trimmed = term.trim();
          if (trimmed.length < 2) {
            this.loading.set(false);
            this.hasSearched.set(false);
            this.errorMessage.set(null);
            return of<readonly SearchSuggestion[]>([]);
          }

          this.loading.set(true);
          this.hasSearched.set(false);
          this.errorMessage.set(null);

          return this.geoAdmin.searchLocations(trimmed, this.store.locale()).pipe(
            catchError(() => {
              this.errorMessage.set(this.store.t().searchUnavailable);
              return of<readonly SearchSuggestion[]>([]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        const trimmed = this.query().trim();
        this.loading.set(false);
        this.hasSearched.set(trimmed.length >= 2);
        this.suggestions.set(results);
        this.activeIndex.set(-1);
        this.dropdownOpen.set(trimmed.length >= 2);
      });
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.suggestions.set([]);
    this.activeIndex.set(-1);
    this.hasSearched.set(false);
    this.errorMessage.set(null);
    if (value.trim().length < 2) {
      this.dropdownOpen.set(false);
    }
    this.query$.next(value);
  }

  protected onFocus(): void {
    if (this.suggestions().length > 0 || this.errorMessage() || this.hasSearched()) {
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
        if (target) {
          event.preventDefault();
          this.selectSuggestion(target);
          break;
        }
        const trimmed = this.query().trim();
        if (trimmed.length >= 2) {
          event.preventDefault();
          this.submitImmediateSearch(trimmed);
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
    this.hasSearched.set(false);
    this.dropdownOpen.set(false);
    this.activeIndex.set(-1);
    this.errorMessage.set(null);
    this.store.focusSearchSuggestion(suggestion);
  }

  protected clearSearch(): void {
    this.query.set('');
    this.suggestions.set([]);
    this.hasSearched.set(false);
    this.dropdownOpen.set(false);
    this.activeIndex.set(-1);
    this.errorMessage.set(null);
    this.query$.next('');
    this.store.clearSearchPin();
    this.searchInput()?.nativeElement.focus();
  }

  protected originLabel(origin: string): string {
    const origins = this.store.t().searchOrigins;
    switch (origin) {
      case 'address':
        return origins.address;
      case 'gg25':
        return origins.gg25;
      case 'sn25':
        return origins.sn25;
      case 'gazetteer':
        return origins.gazetteer;
      case 'zipcode':
        return origins.zipcode;
      case 'parcel':
        return origins.parcel;
      case 'kantone':
        return origins.kantone;
      case 'district':
        return origins.district;
      default:
        return origins.fallback;
    }
  }

  private submitImmediateSearch(term: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.geoAdmin
      .searchLocations(term, this.store.locale())
      .pipe(
        catchError(() => {
          this.errorMessage.set(this.store.t().searchUnavailable);
          return of<readonly SearchSuggestion[]>([]);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.loading.set(false);
        this.hasSearched.set(true);
        if (results.length > 0) {
          this.selectSuggestion(results[0]);
        } else {
          this.suggestions.set([]);
          this.dropdownOpen.set(true);
        }
      });
  }
}

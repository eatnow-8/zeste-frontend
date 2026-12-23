import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { SearchService } from '../services/search.service';
import {
  GlobalSearchItem,
  GlobalSearchResult,
  SEARCH_MAX_QUERY_LENGTH,
  SearchEntityType,
} from '../services/search.models';
import { LoginService } from '../../auth/login.service';

interface ResultGroup {
  type: SearchEntityType;
  label: string;
  icon: string;
  items: GlobalSearchItem[];
}

interface TypeMeta {
  label: string;
  icon: string;
  route: string;
  /** The text that makes the opened screen show this record. */
  query: (item: GlobalSearchItem) => string | null;
  /** Permission a signed-in user needs for the screen. */
  module: string;
}

const TYPE_META: Record<SearchEntityType, TypeMeta> = {
  resident: { label: 'Residents', icon: 'bi-person', route: '/core/tenant/management', query: i => i.title, module: 'RESIDENTS' },
  room: { label: 'Rooms', icon: 'bi-door-open', route: '/core/rooms', query: i => i.ref, module: 'PROPERTY' },
  complaint: { label: 'Complaints', icon: 'bi-exclamation-circle', route: '/core/operations/complaints', query: i => i.ref, module: 'COMPLAINTS' },
  payment: { label: 'Payments', icon: 'bi-currency-rupee', route: '/core/finance/payments', query: i => i.title, module: 'BILLING' },
  staff: { label: 'Staff', icon: 'bi-people', route: '/core/staff-onboarding-getAll', query: i => i.ref, module: 'STAFF' },
  hostel: { label: 'Hostels', icon: 'bi-buildings', route: '/core/outlet-getAll', query: i => i.title, module: 'BRANCHES' },
};

const GROUP_ORDER: SearchEntityType[] = ['resident', 'room', 'complaint', 'payment', 'staff', 'hostel'];
const MIN_CHARS = 2;
const RESULT_SIZE = 20;

/**
 * Header search box (residents, rooms, complaints, payments, staff; hostels for the platform).
 * Renders nothing until search is known to be enabled on the server.
 * Shortcuts: Ctrl/Cmd+K or "/" focuses the box; arrows move, Enter opens, Esc closes.
 */
@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './global-search.component.html',
  styleUrls: ['./global-search.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalSearchComponent implements OnInit {
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  readonly searchService = inject(SearchService);
  private readonly router = inject(Router);
  private readonly loginService = inject(LoginService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly maxLength = SEARCH_MAX_QUERY_LENGTH;
  readonly minChars = MIN_CHARS;

  query = '';
  open = false;
  loading = false;
  error = false;
  total = 0;
  groups: ResultGroup[] = [];
  /** Flat list in display order, used for keyboard navigation. */
  flat: GlobalSearchItem[] = [];
  activeIndex = -1;

  private readonly query$ = new Subject<string>();

  ngOnInit(): void {
    this.searchService
      .ensureAvailability()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.cdr.markForCheck());

    this.query$
      .pipe(
        debounceTime(300),
        map(q => q.trim()),
        distinctUntilChanged(),
        tap(q => {
          this.error = false;
          this.loading = q.length >= MIN_CHARS;
          if (q.length < MIN_CHARS) this.setResults(null);
          this.cdr.markForCheck();
        }),
        switchMap(q => {
          if (q.length < MIN_CHARS) return of(null);
          return this.searchService.globalSearch(q, this.allowedTypes(), 0, RESULT_SIZE).pipe(
            catchError(() => {
              this.error = true;
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(result => {
        this.loading = false;
        this.setResults(result);
        this.cdr.markForCheck();
      });
  }

  get showPanel(): boolean {
    return this.open && this.query.trim().length >= MIN_CHARS;
  }

  onInput(value: string): void {
    this.query = value;
    this.open = true;
    this.query$.next(value);
  }

  onFocus(): void {
    this.open = true;
  }

  clear(): void {
    this.query = '';
    this.query$.next('');
    this.setResults(null);
    this.searchInput?.nativeElement.focus();
  }

  onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open = true;
        if (this.flat.length) this.activeIndex = (this.activeIndex + 1) % this.flat.length;
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (this.flat.length) {
          this.activeIndex = this.activeIndex <= 0 ? this.flat.length - 1 : this.activeIndex - 1;
        }
        break;
      case 'Enter':
        if (this.activeIndex >= 0 && this.flat[this.activeIndex]) {
          event.preventDefault();
          this.select(this.flat[this.activeIndex]);
        }
        break;
      case 'Escape':
        this.open = false;
        this.searchInput?.nativeElement.blur();
        break;
      default:
        return;
    }
    this.scrollActiveIntoView();
  }

  select(item: GlobalSearchItem): void {
    const meta = TYPE_META[item.type as SearchEntityType];
    if (!meta) return;
    this.open = false;
    this.activeIndex = -1;
    this.router.navigate([meta.route], { queryParams: { q: meta.query(item), at: Date.now() } });
    this.cdr.markForCheck();
  }

  indexOf(item: GlobalSearchItem): number {
    return this.flat.indexOf(item);
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if (this.searchService.available() !== true) return;
    const isCtrlK = (event.ctrlKey || event.metaKey) && (event.key === 'k' || event.key === 'K');
    const isSlash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !this.isTypingTarget(event.target);
    if (isCtrlK || isSlash) {
      event.preventDefault();
      this.searchInput?.nativeElement.focus();
      this.searchInput?.nativeElement.select();
      this.open = true;
      this.cdr.markForCheck();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) {
      this.open = false;
      this.cdr.markForCheck();
    }
  }

  trackByGroup = (_: number, g: ResultGroup) => g.type;
  trackByItem = (_: number, i: GlobalSearchItem) => `${i.type}:${i.entityId}`;

  /** The CEO searches hostels; everyone else searches what their screens show. */
  private allowedTypes(): SearchEntityType[] {
    if (this.loginService.hasAnyRole(['CEO'])) return ['hostel'];
    const platform = this.loginService.hasAnyRole(['ADMIN']);
    return GROUP_ORDER.filter(t =>
      (t !== 'hostel' || platform) && this.loginService.hasPermission(TYPE_META[t].module));
  }

  private setResults(result: GlobalSearchResult | null): void {
    this.activeIndex = -1;
    if (!result) {
      this.groups = [];
      this.flat = [];
      this.total = 0;
      return;
    }
    const groups: ResultGroup[] = [];
    GROUP_ORDER.forEach(type => {
      const items = result.items.filter(i => i.type === type);
      if (items.length) {
        groups.push({ type, label: TYPE_META[type].label, icon: TYPE_META[type].icon, items });
      }
    });
    this.groups = groups;
    this.flat = groups.reduce<GlobalSearchItem[]>((acc, g) => acc.concat(g.items), []);
    this.total = result.total;
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  private scrollActiveIntoView(): void {
    this.cdr.markForCheck();
    if (this.activeIndex < 0) return;
    setTimeout(() => {
      const el = this.host.nativeElement.querySelector(`#gs-option-${this.activeIndex}`);
      (el as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
    });
  }
}

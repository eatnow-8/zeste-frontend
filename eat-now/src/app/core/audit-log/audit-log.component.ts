import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, filter, map, switchMap } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatIconModule } from '@angular/material/icon';
import { SearchService } from '../../shared/services/search.service';
import {
  AUDIT_MAX_PAGE_SIZE,
  AuditDetail,
  AuditFilters,
  AuditOption,
  AuditRange,
  AuditRecord,
  AuditSummary,
} from '../../shared/services/search.models';
import { ApiService } from '../../common-library/services/api.service';
import { LoginService } from '../../auth/login.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';

/** The server only pages through the first 5,000 results: (page + 1) x size must stay within it. */
const AUDIT_MAX_RESULTS = 5000;

/** Fallback labels until the summary call returns `options.ranges`. */
const DEFAULT_RANGES: AuditOption[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'YESTERDAY', label: 'Yesterday' },
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
];

/**
 * Settings > Audit trail. Four endpoints run the screen: all (rows), summary (cards and dropdown
 * values), by-id (details drawer) and download (CSV). The backend decides what each user may see.
 */
@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [
    MatProgressSpinnerModule,
    MatIconModule,
    PageSizeSelectComponent,
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatButtonToggleModule,
    MatTooltipModule,
  ],
  templateUrl: './audit-log.component.html',
  styleUrls: ['./audit-log.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly searchService = inject(SearchService);
  private readonly api = inject(ApiService);
  private readonly loginService = inject(LoginService);
  private readonly confirmService = inject(ConfirmService);
  private readonly breadcrumbService = inject(BreadcrumbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSizeOptions: number[] = [10, 20, 50, AUDIT_MAX_PAGE_SIZE];
  readonly isCeo = this.loginService.hasAnyRole(['CEO']);
  /** Zeste staff (CEO, ADMIN) see only Zeste staff activity; hostel owners see only their own hostel's, never Zeste staff. */
  readonly isPlatformSide = this.loginService.hasAnyRole(['CEO', 'ADMIN']);

  readonly filterForm = this.fb.nonNullable.group({
    range: [''], // '' = all time, a preset, or 'CUSTOM'
    from: [null as Date | null],
    to: [null as Date | null],
    q: [''],
    result: [''],
    module: [''],
    actor: [''],
    action: [''],
  });

  /** Business view shows plain sentences; technical adds the raw fields. */
  technical = false;

  setView(technical: boolean): void {
    this.technical = technical;
    this.cdr.markForCheck();
  }

  rows: AuditRecord[] = [];
  summary: AuditSummary | null = null;
  expanded: AuditRecord | null = null;
  detail: AuditDetail | null = null;
  detailLoading = false;
  isLoading = false;
  loadError = false;
  reindexing = false;
  downloading = false;

  pageSize = 20;
  currentPage = 0;
  totalCount = 0;

  private readonly load$ = new Subject<void>();
  private readonly summary$ = new Subject<void>();
  private readonly detail$ = new Subject<string>();

  get ranges(): AuditOption[] {
    return this.summary?.options.ranges?.length ? this.summary.options.ranges : DEFAULT_RANGES;
  }

  get displayedColumns(): string[] {
    return this.technical
      ? ['time', 'title', 'module', 'actor', 'action', 'status', 'result', 'expand']
      : ['time', 'title', 'module', 'actor', 'result', 'expand'];
  }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Settings', url: '' },
      { label: 'Audit trail', url: '/core/audit-log' },
    ]);

    // Errors are caught per request so each stream keeps working for later searches.
    this.load$
      .pipe(
        switchMap(() => {
          this.isLoading = true;
          this.loadError = false;
          this.cdr.markForCheck();
          return this.searchService.auditAll(this.buildFilters(true)).pipe(
            map(res => ({ res, err: null as unknown })),
            catchError(err => of({ res: null, err })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ res, err }) => {
        this.isLoading = false;
        this.closeDetail();
        if (res) {
          this.rows = res.items ?? [];
          this.totalCount = res.total ?? 0;
        } else {
          this.rows = [];
          this.totalCount = 0;
          this.loadError = true;
          this.api.openSnackBar((err as Error)?.message || 'Could not load the audit trail', 'ERROR');
        }
        this.cdr.markForCheck();
      });

    // The cards and dropdowns are secondary: if they fail the table still works.
    this.summary$
      .pipe(
        switchMap(() => this.searchService.auditSummary(this.buildFilters(false)).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(s => {
        if (s) this.summary = s;
        this.cdr.markForCheck();
      });

    this.detail$
      .pipe(
        switchMap(id =>
          this.searchService.auditById(id).pipe(
            map(d => ({ d, err: null as unknown })),
            catchError(err => of({ d: null, err })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ d, err }) => {
        this.detailLoading = false;
        if (d) {
          this.detail = d;
        } else {
          this.api.openSnackBar((err as Error)?.message || 'Could not load the record', 'ERROR');
        }
        this.cdr.markForCheck();
      });

    // Every filter applies as it changes (typing is debounced); an inverted custom range waits.
    this.filterForm.valueChanges
      .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.rangeInvalid) {
          this.api.openSnackBar('"From" must be before "To".', 'WARN');
          return;
        }
        this.reload();
      });

    this.reload();
  }

  /** Filters changed: refresh the rows and the cards together, from the first page. */
  reload(): void {
    this.currentPage = 0;
    this.load$.next();
    this.summary$.next();
  }

  load(): void {
    this.load$.next();
  }

  /* ---------------- Filters ---------------- */

  get hasActiveFilters(): boolean {
    return Object.values(this.filterForm.getRawValue()).some(x => !!x);
  }

  get isCustomRange(): boolean {
    return this.filterForm.controls.range.value === 'CUSTOM';
  }

  get rangeInvalid(): boolean {
    const { from, to } = this.filterForm.getRawValue();
    return this.isCustomRange && !!from && !!to && from.getTime() > to.getTime();
  }

  onReset(): void {
    this.filterForm.reset();
  }

  /** Plain dates go as yyyy-MM-dd (the whole day in IST); empty fields are dropped by the service. */
  private buildFilters(paged: boolean): AuditFilters {
    const v = this.filterForm.getRawValue();
    const f: AuditFilters = {
      q: v.q,
      module: v.module,
      actor: v.actor,
      action: v.action,
    };
    if (v.result) f.result = v.result as AuditFilters['result'];
    if (v.range === 'CUSTOM') {
      if (v.from) f.from = formatDate(v.from, 'yyyy-MM-dd', 'en-US');
      if (v.to) f.to = formatDate(v.to, 'yyyy-MM-dd', 'en-US');
    } else if (v.range) {
      f.range = v.range as AuditRange;
    }
    if (paged) {
      f.page = this.currentPage;
      f.size = this.pageSize;
    }
    return f;
  }

  /* ---------------- Pagination ---------------- */

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(Math.min(this.totalCount, AUDIT_MAX_RESULTS) / this.pageSize));
  }

  get currentPageDisplay(): number {
    return this.currentPage + 1;
  }

  get pageNumbers(): number[] {
    const max = 5;
    let start = Math.max(1, this.currentPageDisplay - Math.floor(max / 2));
    const end = Math.min(this.totalPages, start + max - 1);
    start = Math.max(1, end - max + 1);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  onPageSizeChange(size: number): void {
    this.pageSize = Math.min(+size, AUDIT_MAX_PAGE_SIZE);
    this.currentPage = 0;
    this.load();
  }

  goToPage(page: number): void {
    const zero = page - 1;
    if (zero < 0 || zero >= this.totalPages || zero === this.currentPage) return;
    this.currentPage = zero;
    this.load();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.load();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.load();
    }
  }

  /* ---------------- Rows and details ---------------- */

  trackByRow = (_: number, r: AuditRecord) => r.eventId;
  trackBySize = (_: number, s: number) => s;
  trackByOption = (_: number, o: AuditOption) => o.value;
  trackByText = (_: number, s: string) => s;

  /** Opens the details drawer for a row (one by-id call) or closes it. */
  toggle(row: AuditRecord): void {
    if (this.expanded === row) {
      this.closeDetail();
    } else {
      this.expanded = row;
      this.detail = null;
      this.detailLoading = true;
      this.detail$.next(row.eventId);
    }
    this.cdr.markForCheck();
  }

  private closeDetail(): void {
    this.expanded = null;
    this.detail = null;
    this.detailLoading = false;
  }

  /* ---------------- CSV export (current filters, up to 5,000 rows) ---------------- */

  exportCsv(): void {
    if (this.downloading || !this.rows.length) return;
    this.downloading = true;
    this.cdr.markForCheck();
    this.searchService
      .auditDownload(this.buildFilters(false))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'audit-trail.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          this.downloading = false;
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          this.downloading = false;
          this.api.openSnackBar(err?.message || 'Could not download the audit trail', 'ERROR');
          this.cdr.markForCheck();
        },
      });
  }

  /* ---------------- Reindex (CEO) ---------------- */

  onReindex(): void {
    if (!this.isCeo || this.reindexing) return;
    this.confirmService
      .confirm(
        'Rebuild search index',
        'This rebuilds the global search index in the background. Search results may be incomplete until it finishes. Continue?',
        { confirmText: 'Rebuild' },
      )
      .pipe(
        filter(ok => ok),
        switchMap(() => {
          this.reindexing = true;
          this.cdr.markForCheck();
          return this.searchService.reindex();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: res => {
          this.reindexing = false;
          if (res?.success) {
            this.api.openSnackBar('Search index rebuild started.', 'SUCCESS');
          } else {
            this.api.openSnackBar(res?.message || 'Could not start the rebuild.', 'ERROR');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.reindexing = false;
          this.cdr.markForCheck();
        },
      });
  }
}

import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, filter, map, switchMap } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SearchService, SearchUnavailableError } from '../../shared/services/search.service';
import { AUDIT_MAX_PAGE_SIZE, AuditOutcome, AuditRecord, AuditSearchFilters } from '../../shared/services/search.models';
import { ApiService } from '../../common-library/services/api.service';
import { LoginService } from '../../auth/login.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';

/** A normalised audit row for display and CSV export. */
interface AuditRow {
  key: string;
  time: string;
  actor: string;
  role: string;
  summary: string;
  action: string;
  entity: string;
  entityId: string;
  outcome: string;
  source: string;
  ip: string;
  details: string;
}

const KNOWN_FIELDS = new Set([
  'id', 'eventId', 'occurredAt', 'actorRole', 'summary', 'timestamp', 'time', 'createdAt', 'actor', 'action', 'entity', 'entityId',
  'outcome', 'source', 'ip', 'ipAddress', 'details',
]);

/**
 * Settings > Audit trail. Owner/admin see who changed what (newest first);
 * the CEO can also rebuild the search index.
 */
@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [MatProgressSpinnerModule, MatIconModule, PageSizeSelectComponent, 
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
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

  readonly outcomes: AuditOutcome[] = ['SUCCESS', 'FAILURE', 'DENIED'];
  readonly pageSizeOptions: number[] = [10, 20, 50, AUDIT_MAX_PAGE_SIZE];
  readonly displayedColumns = ['time', 'actor', 'summary', 'outcome', 'expand'];
  readonly isCeo = this.loginService.hasAnyRole(['CEO']);
  /** Zeste staff (CEO, ADMIN) see only Zeste staff activity; hostel owners see only their own hostel's, never Zeste staff. */
  readonly isPlatformSide = this.loginService.hasAnyRole(['CEO', 'ADMIN']);

  readonly filterForm = this.fb.nonNullable.group({
    from: [null as Date | null],
    to: [null as Date | null],
  });

  rows: AuditRow[] = [];
  expanded: AuditRow | null = null;
  isLoading = false;
  loadError = false;
  unavailable = false;
  reindexing = false;

  pageSize = 20;
  currentPage = 0;
  totalCount = 0;

  private readonly load$ = new Subject<void>();

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Settings', url: '' },
      { label: 'Audit trail', url: '/core/audit-log' },
    ]);

    this.load$
      .pipe(
        switchMap(() => {
          this.isLoading = true;
          this.loadError = false;
          this.cdr.markForCheck();
          // Errors are caught per request so the stream keeps working for later searches.
          return this.searchService.auditSearch(this.buildFilters()).pipe(
            map(res => ({ res, err: null as unknown })),
            catchError(err => of({ res: null, err })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ res, err }) => {
        this.isLoading = false;
        this.expanded = null;
        if (res) {
          this.rows = res.records.map((r, i) => this.toRow(r, i));
          this.totalCount = res.totalCount;
          this.unavailable = false;
        } else {
          this.onLoadError(err);
        }
        this.cdr.markForCheck();
      });

    this.load();
  }

  private onLoadError(err: unknown): void {
    this.rows = [];
    this.totalCount = 0;
    if (err instanceof SearchUnavailableError) {
      this.unavailable = true;
    } else {
      this.loadError = true;
      this.api.openSnackBar((err as Error)?.message || 'Could not load the audit trail', 'ERROR');
    }
  }

  load(): void {
    this.load$.next();
  }

  /* ---------------- Filters ---------------- */

  get hasActiveFilters(): boolean {
    const v = this.filterForm.getRawValue();
    return Object.values(v).some(x => !!x);
  }

  get rangeInvalid(): boolean {
    const { from, to } = this.filterForm.getRawValue();
    return !!from && !!to && from.getTime() > to.getTime();
  }

  onApply(): void {
    if (this.filterForm.invalid || this.rangeInvalid) {
      this.api.openSnackBar(this.rangeInvalid ? '"From" must be before "To".' : 'Please fix the filters.', 'WARN');
      return;
    }
    this.currentPage = 0;
    this.load();
  }

  onReset(): void {
    this.filterForm.reset();
    this.currentPage = 0;
    this.load();
  }

  private buildFilters(): AuditSearchFilters {
    const v = this.filterForm.getRawValue();
    const f: AuditSearchFilters = { page: this.currentPage, size: this.pageSize };
    const from = this.toIso(v.from, false);
    const to = this.toIso(v.to, true);
    if (from) f.from = from;
    if (to) f.to = to;
    return f;
  }

  /** Picked day (local) -> ISO instant with Z: start of the day for "from", end of the day for "to". */
  private toIso(day: Date | null, endOfDay: boolean): string | undefined {
    if (!day || isNaN(day.getTime())) return undefined;
    const d = new Date(day);
    if (endOfDay) {
      d.setHours(23, 59, 59, 999);
    } else {
      d.setHours(0, 0, 0, 0);
    }
    return d.toISOString();
  }

  /* ---------------- Pagination ---------------- */

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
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

  /* ---------------- Rows ---------------- */

  toggle(row: AuditRow): void {
    this.expanded = this.expanded === row ? null : row;
    this.cdr.markForCheck();
  }


  trackByRow = (_: number, row: AuditRow) => row.key;
  trackBySize = (_: number, s: number) => s;

  private toRow(r: AuditRecord, i: number): AuditRow {
    const extra: Record<string, unknown> = {};
    Object.keys(r).forEach(k => {
      if (!KNOWN_FIELDS.has(k)) extra[k] = r[k];
    });
    let details = '';
    if (r.details !== undefined && r.details !== null) {
      details = typeof r.details === 'string' ? r.details : JSON.stringify(r.details, null, 2);
    }
    if (Object.keys(extra).length) {
      details = details ? `${details}\n${JSON.stringify(extra, null, 2)}` : JSON.stringify(extra, null, 2);
    }
    const time = (r.occurredAt || r.timestamp || r.time || r.createdAt || '') as string;
    return {
      key: ((r.eventId || r.id) as string) || `${this.currentPage}-${i}-${time}`,
      time,
      actor: this.str(r.actor),
      role: this.str(r.actorRole),
      summary: this.str(r.summary) || this.describe(this.str(r.action), this.str(r.entity), this.str(r.outcome)),
      action: this.str(r.action),
      entity: this.str(r.entity),
      entityId: this.str(r.entityId),
      outcome: this.str(r.outcome),
      source: this.str(r.source),
      ip: this.str(r.ip ?? r.ipAddress),
      details,
    };
  }

  /** Plain-language line for events recorded before the server wrote one. */
  private describe(action: string, entity: string, outcome: string): string {
    let thing = entity.replace(/[-_]+/g, ' ').trim().toLowerCase();
    thing = thing.endsWith('ies') ? thing.slice(0, -3) + 'y' : thing.endsWith('s') && !thing.endsWith('ss') ? thing.slice(0, -1) : thing;
    const verbs: Record<string, string> = { CREATE: 'Added', UPDATE: 'Changed', DELETE: 'Removed', LOGIN_SUCCESS: 'Signed in', LOGIN_FAILURE: 'Failed sign-in attempt' };
    const w = action.replace(/_/g, ' ').toLowerCase();
    const verb = verbs[action] ?? (w ? w.charAt(0).toUpperCase() + w.slice(1) : 'Changed');
    const text = action.startsWith('LOGIN') ? verb : `${verb} ${thing}`.trim();
    return outcome === 'DENIED' ? `${text} (not allowed)` : text;
  }

  private str(v: unknown): string {
    return v === undefined || v === null ? '' : String(v);
  }

  /* ---------------- CSV export (current page) ---------------- */

  exportCsv(): void {
    if (!this.rows.length) return;
    const header = ['When', 'Who', 'Role', 'What happened', 'Result', 'Source', 'IP', 'Details'];
    const lines = [header, ...this.rows.map(r => [
      r.time, r.actor, r.role, r.summary, r.outcome, r.source, r.ip, r.details,
    ])].map(cols => cols.map(c => this.csvCell(c)).join(','));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-trail-page-${this.currentPageDisplay}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  private csvCell(value: string): string {
    let v = value ?? '';
    // Neutralise spreadsheet formulas.
    if (/^[=+\-@]/.test(v)) v = `'${v}`;
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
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

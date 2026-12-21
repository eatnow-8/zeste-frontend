import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { EnCommonTableComponent, TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { SubscriptionService } from '../services/subscription.service';
import { PlatformTransaction, toIsoDate } from '../services/subscription.models';

/**
 * CEO > Transactions > Plan payments: what hostel owners paid Zeste for plans and message packs.
 * The "Hostel payments" tab (finance/payments) stays the rent money tenants pay hostels; the two never mix.
 */
@Component({
  selector: 'app-platform-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatDatepickerModule, MatNativeDateModule, EnCommonTableComponent],
  templateUrl: './platform-transactions.component.html',
  styleUrls: ['./platform-transactions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformTransactionsComponent implements OnInit {
  private readonly service = inject(SubscriptionService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly range = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null)
  });
  readonly maxDate = new Date();

  status = '';
  /** Search box text; a hostel name that matches exactly one hostel filters to that hostel. */
  searchText = '';
  /** Shown under the toolbar when the search cannot be run (no match / several matches). */
  searchNote = '';
  private clientId = '';
  /** Table paging is 1-based; the API is 0-based. */
  readonly currentPage = signal(1);
  pageSize = 10;
  readonly pageSizeOptions = [10, 20, 50];
  private records: PlatformTransaction[] = [];
  /** Records plus the display fields the table columns read. */
  rows: (PlatformTransaction & { date: string; hostel: string; what: string; invoice: string })[] = [];
  total = 0;
  loading = false;
  failed = false;

  readonly statuses = ['SUCCESS', 'INITIATED', 'FAILED', 'EXPIRED'];
  readonly columns: TableColumn[] = [
    { key: 'date', header: 'Date', type: 'text', cssClass: 'f-14-r' },
    { key: 'hostel', header: 'Hostel', type: 'text', truncate: true, cssClass: 'f-14-m' },
    { key: 'what', header: 'For', type: 'text', truncate: true, cssClass: 'f-14-r' },
    { key: 'amount', header: 'Amount', type: 'currency-inr', cssClass: 'f-14-m' },
    { key: 'status', header: 'Status', type: 'status',
      statusClassMap: { SUCCESS: 'status-paid', INITIATED: 'status-pending', FAILED: 'status-overdue', EXPIRED: 'status-inactive' } },
    { key: 'invoice', header: 'Invoice', type: 'text', cssClass: 'f-14-r' }
  ];
  readonly statusClassMap = { SUCCESS: 'status-paid', INITIATED: 'status-pending', FAILED: 'status-overdue', EXPIRED: 'status-inactive' };

  private hostelNames = new Map<string, string>();
  private planNames = new Map<string, string>();

  get activeFilterCount(): number { return this.status ? 1 : 0; }
  get hasActiveFilters(): boolean { return this.activeFilterCount > 0 || !!this.searchText.trim(); }

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Dashboard', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Transactions', url: '/core/finance/plan-payments' }
    ]);
    const now = new Date();
    this.range.setValue({ start: new Date(now.getFullYear(), now.getMonth(), 1), end: now });
    this.service.getHostelRefs().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(list => {
      list.forEach(h => { if (h.clientId && !this.hostelNames.has(h.clientId)) this.hostelNames.set(h.clientId, h.hostelName); });
      this.buildRows();
      this.cdr.markForCheck();
    });
    this.service.getPlanPackages().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(p => {
      p.forEach(x => this.planNames.set(String(x.apiId || x.id), x.name));
      this.buildRows();
      this.cdr.markForCheck();
    });
    this.load();
  }

  /** Both dates picked: reload from the first page. */
  onRangeChange(): void {
    if (this.range.value.start && this.range.value.end) this.load(1);
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter transactions',
      fields: [
        { key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: this.statuses.map(s => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() })) }
      ],
      currentFilters: { status: this.status }
    };
    this.dialog.open(SearchFilterDialogComponent, {
      width: '420px', maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true, disableClose: false, autoFocus: false, data
    }).afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: Record<string, string> | null | undefined) => {
        if (!result) return;
        this.status = result['status'] || '';
        this.load(1);
      });
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    if (!text.trim() && this.clientId) this.onSearch(); // clearing the box restores the full list
  }

  onSearch(): void {
    const q = this.searchText.trim().toLowerCase();
    this.searchNote = '';
    this.clientId = '';
    if (q) {
      const hits = [...this.hostelNames].filter(([, name]) => name.toLowerCase().includes(q));
      if (hits.length !== 1) {
        this.records = [];
        this.total = 0;
        this.failed = false;
        this.buildRows();
        this.searchNote = hits.length ? `${hits.length} hostels match "${this.searchText.trim()}". Type more of the name.` : '';
        this.cdr.markForCheck();
        return;
      }
      this.clientId = hits[0][0];
    }
    this.load(1);
  }

  onReset(): void {
    this.status = '';
    this.clientId = '';
    this.searchText = '';
    this.searchNote = '';
    const now = new Date();
    this.range.setValue({ start: new Date(now.getFullYear(), now.getMonth(), 1), end: now });
    this.pageSize = this.pageSizeOptions[0];
    this.load(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.load(1);
  }

  load(page = this.currentPage()): void {
    const { start, end } = this.range.value;
    if (!start || !end || start > end) return;
    this.currentPage.set(page);
    this.loading = true;
    this.failed = false;
    this.cdr.markForCheck();
    this.service.getPlatformTransactions({
      startDate: toIsoDate(start), endDate: toIsoDate(end), status: this.status || undefined,
      clientId: this.clientId.trim() || undefined, page: page - 1, size: this.pageSize
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.loading = false;
        this.failed = !res?.success;
        this.records = res?.data?.records ?? [];
        this.buildRows();
        this.total = res?.data?.totalCount ?? 0;
        this.cdr.markForCheck();
      },
      error: () => { this.loading = false; this.failed = true; this.cdr.markForCheck(); }
    });
  }

  private buildRows(): void {
    this.rows = this.records.map(r => ({
      ...r, date: this.dateLabel(r), hostel: this.hostel(r), what: this.what(r), invoice: r.invoiceNumber || '-'
    }));
  }

  dateLabel(r: PlatformTransaction): string {
    const d = new Date(r.paidAt || r.createdAt);
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  }
  hostel(r: PlatformTransaction): string { return this.hostelNames.get(r.clientId) || r.clientId; }
  what(r: PlatformTransaction): string {
    if (r.kind === 'ADDON') return 'Message pack';
    const plan = (r.planPackageId && this.planNames.get(r.planPackageId)) || 'Plan';
    return [plan, r.billingCycle, r.changeType].filter(Boolean).join(' · ');
  }
}

import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { toIsoDateString } from '../../../common-library/utils/date-input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { IsoDatePipe } from '../../../common-library/utils/iso-date.pipe';
import { PageSizeSelectComponent } from '../../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { LoginService } from '../../../auth/login.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { SubscriptionService } from '../services/subscription.service';
import {
  HostelRef,
  RevenueSummary,
  SUBSCRIPTION_STATUSES,
  TenantSubscription,
  daysUntil,
  subscriptionStatusClass,
  subscriptionStatusLabel,
  toIsoDate
} from '../services/subscription.models';
import {
  PlatformSubscriptionAction,
  PlatformSubscriptionActionData,
  PlatformSubscriptionActionDialogComponent
} from './platform-subscription-action-dialog/platform-subscription-action-dialog.component';

interface ListQuery {
  page: number;
  size: number;
  status: string;
  packageId: string;
  expiringWithinDays: number | null;
  search: string;
}

/**
 * Platform > Subscriptions (Zeste staff / CEO).
 * Revenue summary (revenue/summary) + every hostel's plan (subscriptions/list) with
 * status / plan / expiring filters, hostel search and paging, and row actions
 * Assign plan (subscriptions/assign), Extend (subscriptions/extend), Cancel (subscriptions/cancel).
 */
@Component({
  selector: 'app-platform-subscriptions',
  standalone: true,
  imports: [MatProgressSpinnerModule, PageSizeSelectComponent, CommonModule, FormsModule, MatCardModule, MatTableModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, IsoDatePipe],
  templateUrl: './platform-subscriptions.component.html',
  styleUrls: ['./platform-subscriptions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformSubscriptionsComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly apiService = inject(ApiService);
  private readonly loginService = inject(LoginService);
  private readonly breadcrumbService = inject(BreadcrumbService);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  // ── Revenue ──
  readonly toIsoDateString = toIsoDateString;
  revenueStart = '';
  revenueEnd = '';
  revenue: RevenueSummary | null = null;
  revenueLoading = false;
  revenueError = false;

  // ── List ──
  readonly statuses = SUBSCRIPTION_STATUSES;
  readonly displayedColumns = ['hostel', 'plan', 'cycle', 'period', 'status', 'beds', 'amount', 'actions'];
  readonly pageSizeOptions = [10, 20, 50, 100];
  subscriptions: TenantSubscription[] = [];
  totalCount = 0;
  currentPage = 0;
  pageSize = 20;
  isLoading = false;
  loadError = false;

  searchText = '';
  selectedStatus = '';
  selectedPlan = '';
  expiringWithinDays: number | null = null;

  hostels: HostelRef[] = [];
  plans: { id: string; name: string }[] = [];
  private hostelNames = new Map<string, string>();
  private planNames = new Map<string, string>();

  readonly canManage = this.loginService.hasPermission('SUBSCRIPTION', 'MANAGE') || this.loginService.hasAnyRole(['CEO']);

  private readonly search$ = new Subject<string>();
  private readonly load$ = new Subject<void>();

  private readonly router = inject(Router);
  openTransactions(): void { this.router.navigate(['/core/finance/plan-payments']); }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Dashboard', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Platform subscriptions', url: '/core/finance/platform-subscriptions' }
    ]);

    // Default revenue window: current financial year (1 April) to today.
    const now = new Date();
    const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    this.revenueStart = `${fyStartYear}-04-01`;
    this.revenueEnd = toIsoDate(now);
    this.loadRevenue();

    // Lookups for names in the table and pickers in the dialogs.
    this.subscriptionService.getHostelRefs()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(list => {
        const seen = new Set<string>();
        this.hostels = list.filter(h => h.clientId && !seen.has(h.clientId) && !!seen.add(h.clientId))
          .sort((a, b) => (a.hostelName || '').localeCompare(b.hostelName || ''));
        // Prefer the parent hostel row's name for a clientId.
        list.forEach(h => {
          if (!h.clientId) return;
          const isParent = !h.parentClientId || !h.childClientId || h.childClientId === h.clientId;
          if (!this.hostelNames.has(h.clientId) || isParent) this.hostelNames.set(h.clientId, h.hostelName);
        });
        this.cdr.markForCheck();
      });
    this.subscriptionService.getPlanPackages()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(pkgs => {
        this.plans = pkgs.map(p => ({ id: String(p.apiId || p.id), name: p.name }));
        this.planNames = new Map(this.plans.map(p => [p.id, p.name]));
        this.cdr.markForCheck();
      });

    // Debounced hostel search feeds the list loader.
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage = 0;
        this.load$.next();
      });

    // switchMap drops stale list answers.
    this.load$
      .pipe(
        map((): ListQuery => ({
          page: this.currentPage,
          size: this.pageSize,
          status: this.selectedStatus,
          packageId: this.selectedPlan,
          expiringWithinDays: this.expiringWithinDays,
          search: this.searchText.trim()
        })),
        tap(() => {
          this.isLoading = true;
          this.loadError = false;
          this.cdr.markForCheck();
        }),
        switchMap(q => this.subscriptionService.listSubscriptions({
          page: q.page,
          size: q.size,
          status: q.status || null,
          packageId: q.packageId || null,
          expiringWithinDays: q.expiringWithinDays,
          search: q.search || null
        }).pipe(
          map(res => ({ q, res })),
          catchError(() => of({ q, res: null }))
        )),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ q, res }) => {
        this.isLoading = false;
        if (res && res.success) {
          this.subscriptions = this.applyClientFilters(res.data.records, q);
          this.totalCount = res.data.totalCount ?? this.subscriptions.length;
        } else {
          if (res && res.message) this.apiService.openSnackBar(res.message, 'ERROR');
          this.subscriptions = [];
          this.totalCount = 0;
          this.loadError = true;
        }
        this.cdr.markForCheck();
      });

    this.load$.next();
  }

  /**
   * Plan and hostel search are not documented list filters, so they are sent to the server and
   * also applied to the returned page (a no-op when the server already filtered).
   */
  private applyClientFilters(rows: TenantSubscription[], q: ListQuery): TenantSubscription[] {
    let out = rows || [];
    if (q.packageId) out = out.filter(r => r.packageId === q.packageId);
    if (q.search) {
      const t = q.search.toLowerCase();
      out = out.filter(r => this.hostelName(r).toLowerCase().includes(t) || (r.clientId || '').toLowerCase().includes(t));
    }
    return out;
  }

  // ── Revenue ──
  loadRevenue(): void {
    if (!this.revenueStart || !this.revenueEnd || this.revenueStart > this.revenueEnd) {
      this.apiService.openSnackBar('Choose a start date on or before the end date.', 'WARN');
      return;
    }
    this.revenueLoading = true;
    this.revenueError = false;
    this.cdr.markForCheck();
    this.subscriptionService.getRevenueSummary({ startDate: this.revenueStart, endDate: this.revenueEnd })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.revenueLoading = false;
          if (res && res.success) {
            this.revenue = res.data;
          } else {
            this.revenue = null;
            this.revenueError = true;
            this.apiService.openSnackBar(res?.message || 'Failed to load revenue.', 'ERROR');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.revenueLoading = false;
          this.revenueError = true;
          this.cdr.markForCheck();
        }
      });
  }

  get currency(): string {
    return this.revenue?.currency || 'INR';
  }

  // ── Toolbar ──
  get activeFilterCount(): number {
    return (this.selectedStatus ? 1 : 0) + (this.selectedPlan ? 1 : 0) + (this.expiringWithinDays ? 1 : 0);
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.search$.next(text.trim());
  }

  onStatusChip(status: string): void {
    this.selectedStatus = this.selectedStatus === status ? '' : status;
    this.currentPage = 0;
    this.load$.next();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter subscriptions',
      fields: [
        {
          key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: this.statuses.map(s => ({ value: s.value, label: s.label }))
        },
        {
          key: 'plan', label: 'Plan', type: 'select', icon: 'bi-box',
          options: this.plans.map(p => ({ value: p.id, label: p.name }))
        },
        {
          key: 'expiring', label: 'Expiring within (days)', type: 'select', icon: 'bi-calendar-event',
          options: [7, 15, 30, 60].map(d => ({ value: String(d), label: `${d} days` }))
        }
      ],
      currentFilters: {
        status: this.selectedStatus,
        plan: this.selectedPlan,
        expiring: this.expiringWithinDays ? String(this.expiringWithinDays) : ''
      }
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
        this.selectedStatus = result['status'] || '';
        this.selectedPlan = result['plan'] || '';
        this.expiringWithinDays = result['expiring'] ? Number(result['expiring']) : null;
        this.currentPage = 0;
        this.load$.next();
      });
  }

  onReset(): void {
    this.searchText = '';
    this.selectedStatus = '';
    this.selectedPlan = '';
    this.expiringWithinDays = null;
    this.currentPage = 0;
    this.search$.next('');
    this.load$.next();
  }

  reload(): void {
    this.load$.next();
  }

  // ── Paging ──
  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get currentPageDisplay(): number {
    return this.currentPage + 1;
  }

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  /** At most 7 page buttons around the current page. */
  get pageNumbers(): number[] {
    const total = this.totalPages;
    const start = Math.max(1, Math.min(this.currentPageDisplay - 3, total - 6));
    const end = Math.min(total, start + 6);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.load$.next();
  }

  goToPage(page: number): void {
    const zero = page - 1;
    if (zero < 0 || zero >= this.totalPages || zero === this.currentPage) return;
    this.currentPage = zero;
    this.load$.next();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.load$.next();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.load$.next();
    }
  }

  // ── Row helpers ──
  hostelName(row: TenantSubscription): string {
    return this.hostelNames.get(row.clientId) || row.clientId;
  }

  planName(id?: string | null): string {
    if (!id) return '-';
    return this.planNames.get(id) || id;
  }

  cycleLabel(cycle?: string | null): string {
    switch ((cycle || '').toUpperCase()) {
      case 'MONTHLY': return 'Monthly';
      case 'SIX_MONTHS': return '6 months';
      case 'YEARLY': return '1 year';
      default: return cycle || '-';
    }
  }

  statusClass(status?: string | null): string {
    return subscriptionStatusClass(status);
  }

  statusLabel(status?: string | null): string {
    return subscriptionStatusLabel(status);
  }

  /** "12 days left" for ACTIVE, "grace ends in 3 days" for GRACE. */
  daysNote(row: TenantSubscription): string {
    const status = (row.status || '').toUpperCase();
    const d = status === 'GRACE' ? daysUntil(row.graceUntil) : status === 'ACTIVE' ? daysUntil(row.billingEndDate) : null;
    if (d === null) return '';
    if (status === 'GRACE') return d <= 0 ? 'grace ends today' : `grace ends in ${d} day${d === 1 ? '' : 's'}`;
    if (d < 0) return '';
    return d === 0 ? 'ends today' : `${d} day${d === 1 ? '' : 's'} left`;
  }

  canExtend(row: TenantSubscription): boolean {
    return ['ACTIVE', 'GRACE', 'EXPIRED'].includes((row.status || '').toUpperCase());
  }

  canCancel(row: TenantSubscription): boolean {
    return ['ACTIVE', 'GRACE', 'PENDING'].includes((row.status || '').toUpperCase());
  }

  trackBySubscription(_: number, row: TenantSubscription): string {
    return row.id;
  }

  trackByValue(_: number, o: { value: string }): string {
    return o.value;
  }

  trackByNumber(_: number, n: number): number {
    return n;
  }

  // ── Actions ──
  onAssignNew(): void {
    this.openAction('assign', null);
  }

  openAction(mode: PlatformSubscriptionAction, row: TenantSubscription | null): void {
    if (!this.canManage) return;
    const isMobile = window.innerWidth < 768;
    const data: PlatformSubscriptionActionData = {
      mode,
      subscription: row,
      hostelName: row ? this.hostelName(row) : undefined,
      hostels: this.hostels,
      plans: this.plans
    };
    this.dialog.open(PlatformSubscriptionActionDialogComponent, {
      width: isMobile ? '100vw' : '560px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data
    }).afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(saved => {
        if (saved) this.load$.next();
      });
  }
}

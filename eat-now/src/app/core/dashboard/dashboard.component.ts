import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, HostListener, DestroyRef, ViewChildren, QueryList, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { LoginService } from '../../auth/login.service';
import { ChartConfiguration, ChartData } from 'chart.js';

import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { BaseChartDirective } from 'ng2-charts';

import { ThemeService } from '../../shared/services/theme.service';
import { Observable, Subscription, forkJoin, map, of, switchMap, catchError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { DashboardService } from './dashboard.service';
import { DashboardPeriod, DashboardSummary, RecentPayment, InventorySummary, InventoryOrder } from './dashboard.model';
import { buildPlatformView, monthlyPlanRevenue, PlatformData } from './platform-view';
import { SubscriptionService } from '../../features/finance/services/subscription.service';
import { PlatformTransaction, toIsoDate } from '../../features/finance/services/subscription.models';
import { buildDashboardView, DashboardFocus, DashboardView, formatInr } from './dashboard-view';
import { InventoryManagementService } from '../../features/inventory/services/inventory-management.service';
import { RevenueTargetService } from './revenue-target.service';
import { RevenueTarget, RevenueTargetRow } from './revenue-target.models';
import { SetTargetDialogComponent, SetTargetDialogData } from './set-target-dialog/set-target-dialog.component';

const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
    BaseChartDirective,
    TranslateModule,
    MatDialogModule
  ]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly revenueTargetService = inject(RevenueTargetService);

  // ── Revenue targets (dashboard/targets/list vs actual revenue) ──
  /** How many months (ending with the current one) the targets card shows. */
  private readonly TARGET_MONTHS = 3;
  private revenueTargets: RevenueTarget[] = [];
  targetRows: RevenueTargetRow[] = [];
  isTargetsLoading = false;
  userName = '';
  currentDate = new Date();
  occupancyFilter = 'Last 6 Months';
  greetingKey = 'GREETING_MORNING';
  private intervalId: any;
  private themeSub?: Subscription;
  private readonly DEFAULT_USER = 'Guest';

  // ── Cards ───────────────────────────────────────────────────────
  // Same layout for every role; dashboard-view.ts (platform-view.ts for the CEO) decides what each shows.
  private platform: Pick<PlatformData, 'hostels' | 'subscriptions' | 'plans' | 'payments'> =
    { hostels: undefined, subscriptions: undefined, plans: [], payments: undefined };
  private readonly subscriptionService = inject(SubscriptionService);
  private inventory: InventorySummary | null = null;
  private inventoryOrders: InventoryOrder[] = [];
  view: DashboardView = buildDashboardView({ focus: 'owner', summary: null, inventory: null, orders: [], payments: [] });

  private readonly KPI_TONES = {
    success: { color: 'var(--status-success-color)', iconBg: 'var(--status-success-bg)', bgColor: 'var(--status-success-bg)' },
    info: { color: 'var(--status-info-color)', iconBg: 'var(--status-info-bg)', bgColor: 'var(--status-info-bg)' },
    error: { color: 'var(--status-error-color)', iconBg: 'var(--status-error-bg)', bgColor: 'var(--status-error-bg)' },
    primary: { color: 'var(--brand-primary)', iconBg: 'var(--sharing-single-bg)', bgColor: 'var(--oh-primary-50)' }
  };

  applicationStatus: { title: string; value: string; icon: string; color: string; iconBg: string; bgColor: string; isHighlight: boolean }[] = [];
  readonly donutDots = ['occupied', 'reserved', 'vacant', 'maintenance'];

  // ── Service Requests Table (from dashboard summary) ─────────────
  serviceRequests: NonNullable<DashboardSummary['serviceRequests']> = [];

  // ── Recent Payments Table ────────────────────────────────────────
  recentTransactions: { name: string; type: string; scheme: string; status: string; amount: string }[] = [];

  // ────────────────────────────────────────────────────────────────
  // ADMIN CHARTS
  // All initial colors are empty — syncChartColors() sets them from
  // CSS variables in ngOnInit() before the first chart render.
  // ────────────────────────────────────────────────────────────────

  issuedCardsChartType = 'line' as const;

  issuedCardsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } }
  };

  overviewChartType = 'doughnut' as const;
  overviewChartData: ChartData<'doughnut'> = {
    labels: ['Occupied', 'Reserved', 'Vacant'],
    datasets: [{
      data: [0, 0, 0],
      backgroundColor: ['', '', '', ''],
      borderWidth: 0,
      hoverOffset: 4
    }]
  };

  overviewChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    plugins: { legend: { display: false } }
  };

  projectStatsChartType = 'bar' as const;
  projectStatsChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [{
      label: 'Revenue',
      data: [],
      backgroundColor: [],
      borderRadius: 4,
      barThickness: 32
    }]
  };

  projectStatsChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '', font: { size: 11 } }
      },
      y: {
        grid: { color: '' },
        beginAtZero: true,
        ticks: { color: '', font: { size: 11 } }
      }
    }
  };

  reportsChartType = 'line' as const;
  reportsChartData: ChartData<'line'> = {
    labels: [],
    datasets: [{
      label: 'Revenue',
      data: [],
      borderColor: '',
      backgroundColor: '',
      fill: true,
      tension: 0.4,
      pointRadius: 3,
      pointBackgroundColor: ''
    }]
  };

  reportsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '', font: { size: 11 } }
      },
      y: {
        grid: { color: '' },
        ticks: { color: '', font: { size: 11 } }
      }
    }
  };

  isMobileView = window.innerWidth < 768;

  // ── Dashboard summary / recent payments (real API data) ─────────
  summary: DashboardSummary | null = null;
  isSummaryLoading = false;
  // A failed load says so, with Try again, instead of looking like an empty hostel.
  summaryFailed = false;
  paymentsFailed = false;
  inventoryFailed = false;
  @ViewChildren(BaseChartDirective) private charts?: QueryList<BaseChartDirective>;
  private resizeTimer?: ReturnType<typeof setTimeout>;
  selectedPeriod: DashboardPeriod = '6M';
  periodOptions: { value: DashboardPeriod; label: string }[] = [
    { value: 'WEEK', label: 'Week' },
    { value: 'MONTH', label: 'Month' },
    { value: '6M', label: '6M' },
    { value: 'YEAR', label: 'Year' }
  ];

  // ── CEO Role Check ──────────────────────────────────────────────
  get isCeoRole(): boolean {
    return this.loginService.hasAnyRole(['CEO']);
  }

  residentSparklineData: ChartData<'line'> = { labels: [], datasets: [] };
  hasResidentTrend = false;

  quickActions = [
    { title: 'NAV.TENANTS',       icon: 'bi-people',          route: '/core/tenant/management',         module: 'RESIDENTS' },
    { title: 'NAV.PAYMENTS',      icon: 'bi-currency-rupee',     route: '/core/finance/payments',          module: 'BILLING' },
    { title: 'NAV.COMPLAINTS',    icon: 'bi-chat-square-dots', route: '/core/operations/complaints',    module: 'COMPLAINTS' },
    { title: 'NAV.MENU',          icon: 'bi-basket',           route: '/core/menu-list',                module: 'FOOD' },
    { title: 'NAV.ANNOUNCEMENTS', icon: 'bi-megaphone',        route: '/core/operations/announcements', module: 'ANNOUNCEMENTS' },
    { title: 'NAV.PAY_RENT',      icon: 'bi-wallet2',          route: '/core/tenant/pay-rent',          roles: ['TENANT']                              },
    { title: 'NAV.COMPLAINTS',    icon: 'bi-chat-dots',        route: '/core/tenant/complaints',        roles: ['TENANT']                              },
    { title: 'NAV.MENU',          icon: 'bi-egg-fried',        route: '/core/tenant/menu',              roles: ['TENANT']                              }
  ];

  @HostListener('window:resize')
  onResize() {
    this.isMobileView = window.innerWidth < 768;
    // Chart.js can keep the old canvas size when the layout shrinks: resize once the new layout has settled.
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => this.charts?.forEach(c => c.chart?.resize()), 200);
  }

  get loadFailed(): boolean {
    return this.summaryFailed || this.inventoryFailed;
  }

  /** The payments card has its own request; the other feeds come with the summary. */
  get feedFailed(): boolean {
    return this.view.feed.viewAll === '/core/finance/payments' ? this.paymentsFailed : this.loadFailed;
  }

  retry(): void {
    this.loadRoleDashboard();
  }

  constructor(
    private loginService: LoginService,
    private themeService: ThemeService,
    private router: Router,
    private dashboardService: DashboardService,
    private cdr: ChangeDetectorRef,
    private inventoryService: InventoryManagementService
  ) { }

  ngOnInit(): void {
    this.initializeUser();
    this.setGreeting();
    this.syncChartColors();

    if (this.isCeoRole) {
      this.loadPlatform();
    } else {
      this.loadRoleDashboard();
    }

    this.intervalId = setInterval(() => {
      this.currentDate = new Date();
      this.initializeUser();
      this.setGreeting();
    }, 60000);
  }

  private focus: DashboardFocus = 'owner';

  private focusOf(): DashboardFocus {
    const can = (module: string) => this.loginService.hasPermission(module, 'VIEW');
    const has = (...roles: string[]) => this.loginService.hasAnyRole(roles);
    if (has('SUPER_ADMIN', 'ADMIN')) return 'owner';
    if (has('PROPERTY_MANAGER')) return 'manager';
    if (has('OPERATIONS_MANAGER')) return 'operations';
    if (has('FINANCE_MANAGER')) return 'finance';
    if (has('STAFF')) return 'staff';
    // Custom roles: decide by what they may see.
    if (can('INVENTORY') && !can('RESIDENTS') && !can('BILLING')) return 'inventory';
    if (has('INVENTORY_MANAGER')) return 'inventory';
    return can('BILLING') ? 'owner' : 'staff';
  }

  private loadRoleDashboard(): void {
    this.focus = this.focusOf();
    this.refreshView();
    if (this.focus === 'inventory') {
      this.loadInventory();
      return;
    }
    // Vendors and other roles with none of these have nothing to fetch here.
    const can = (module: string) => this.loginService.hasPermission(module, 'VIEW');
    if (!['RESIDENTS', 'BILLING', 'PROPERTY', 'COMPLAINTS'].some(can)) return;
    this.loadSummary(this.selectedPeriod);
    if (can('BILLING') && this.focus !== 'operations' && this.focus !== 'staff') this.loadRecentPayments();
  }

  // ── Dashboard summary / recent payments ─────────────────────────

  selectPeriod(period: DashboardPeriod): void {
    if (period === this.selectedPeriod) return;
    this.selectedPeriod = period;
    if (this.isCeoRole) {
      this.refreshView();
    } else {
      this.loadSummary(period);
    }
  }

  // ── Platform (CEO) data ─────────────────────────────────────────

  /** Four independent calls; each card fills as its source arrives and shows '—' if it fails. */
  private loadPlatform(): void {
    this.refreshView();
    const load = <K extends keyof typeof this.platform>(key: K, source: Observable<(typeof this.platform)[K]>, failed: (typeof this.platform)[K]) =>
      source.pipe(catchError(() => of(failed)), takeUntilDestroyed(this.destroyRef)).subscribe(value => {
        this.platform = { ...this.platform, [key]: value };
        this.refreshView();
        this.buildTargetRows();
        this.cdr.markForCheck();
      });

    load('hostels', this.dashboardService.getHostels(), null);
    load('plans', this.subscriptionService.getPlanPackages().pipe(
      map(list => list.map(p => ({ id: String(p.apiId || p.id), name: p.name })))), []);
    load('subscriptions', this.subscriptionService.listSubscriptions({ page: 0, size: 500 }).pipe(
      map(res => (res.success ? res.data.records : null))), null);
    load('payments', this.loadPlanPayments(), null);
  }

  /** Every successful plan payment since 13 months ago (the server caps a page at 100). */
  private loadPlanPayments(): Observable<PlatformTransaction[] | null> {
    const now = new Date();
    const range = { startDate: toIsoDate(new Date(now.getFullYear(), now.getMonth() - 12, 1)), endDate: toIsoDate(now) };
    const page = (n: number) => this.subscriptionService.getPlatformTransactions({ ...range, status: 'SUCCESS', page: n, size: 100 })
      .pipe(map(res => (res.success && res.data ? res.data : null)));
    return page(0).pipe(switchMap(first => {
      if (!first) return of(null);
      const pages = Math.ceil((first.totalCount || 0) / 100);
      // shortcut: beyond 5,000 payments a year, show '—' rather than a short total; move the sums to the server then.
      if (pages > 50) return of(null);
      if (pages <= 1) return of(first.records);
      return forkJoin(Array.from({ length: pages - 1 }, (_, i) => page(i + 1))).pipe(
        map(rest => (rest.every(r => !!r) ? [first, ...rest].flatMap(r => r?.records || []) : null)));
    }));
  }

  /** Tenant Population card (admin): headcount at each month end. */
  private buildResidentSparkline(trend = this.summary?.residentPopulation?.monthlyTrend || []): void {
    this.hasResidentTrend = trend.length > 1;
    const brand = this.getCssVar('--brand-primary') || this.themeService.getState().color;
    this.residentSparklineData = {
      labels: trend.map(p => p.label),
      datasets: [{
        data: trend.map(p => p.amount),
        borderColor: brand,
        backgroundColor: this.hexToRgba(brand, 0.1),
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2
      }]
    };
  }

  /** CEO headline card: plan revenue month by month, drawn like the tenant trend. */
  private buildRevenueSparkline(): void {
    const payments = this.platform.payments;
    this.buildResidentSparkline(payments ? monthlyPlanRevenue(payments, new Date()).map(m => ({ label: m.label, amount: m.total })) : []);
  }

  private loadSummary(period: DashboardPeriod): void {
    this.isSummaryLoading = true;
    this.summaryFailed = false;
    this.dashboardService.getSummary(period).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSummaryLoading = false;
        this.summaryFailed = !res.success;
        if (res.success && res.data) {
          this.summary = res.data;
          this.serviceRequests = res.data.serviceRequests || [];
          this.buildResidentSparkline();
          this.refreshView();
          this.buildTargetRows();
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSummaryLoading = false;
        this.summaryFailed = true;
        this.cdr.markForCheck();
      }
    });
  }

  private loadRecentPayments(): void {
    this.paymentsFailed = false;
    this.dashboardService.getRecentPayments(10).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.paymentsFailed = !res.success;
        if (res.success && res.data) {
          this.recentTransactions = res.data.map((p: RecentPayment) => ({
            name: p.resident,
            type: p.description,
            scheme: p.paymentMethod,
            status: this.titleCaseStatus(p.status),
            amount: this.formatCurrency(p.amount)
          }));
          this.refreshView();
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.paymentsFailed = true;
        this.cdr.markForCheck();
      }
    });
  }

  /** Stores roles have no resident or billing data: their cards come from the inventory dashboard. */
  private loadInventory(): void {
    this.inventoryFailed = false;
    const failed = () => {
      this.inventoryFailed = true;
      this.cdr.markForCheck();
    };
    this.inventoryService.getDashboardSummary('MONTH').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.inventoryFailed ||= !res?.success;
        this.inventory = res?.success ? res.responseObject : null;
        this.refreshView();
        this.cdr.markForCheck();
      },
      error: failed
    });
    this.inventoryService.getRecentPurchaseOrdersForDashboard(5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.inventoryFailed ||= !res?.success;
        this.inventoryOrders = res?.success && Array.isArray(res.responseObject) ? res.responseObject : [];
        this.refreshView();
        this.cdr.markForCheck();
      },
      error: failed
    });
  }

  // Chart data objects are reassigned (not mutated in place) so BaseChartDirective's
  // ngOnChanges sees a new reference and actually re-renders after the async load.
  private refreshView(): void {
    const view = this.isCeoRole
      ? buildPlatformView({ ...this.platform, period: this.selectedPeriod, today: new Date() })
      : buildDashboardView({
          focus: this.focus, summary: this.summary, inventory: this.inventory, orders: this.inventoryOrders, payments: this.recentTransactions
        });
    if (this.isCeoRole) {
      this.isSummaryLoading = this.platform.subscriptions === undefined;
      this.buildRevenueSparkline();
    }
    this.view = view;
    this.applicationStatus = view.kpis.map(k => ({ ...k, ...this.KPI_TONES[k.tone], isHighlight: k.tone === 'primary' }));

    this.overviewChartData = {
      labels: view.donut?.slices.map(x => x.label) || [],
      datasets: [{ ...this.overviewChartData.datasets[0], data: view.donut?.slices.map(x => x.value) || [] }]
    };

    const accent = this.getCssVar('--oh-accent');
    const bars = view.bar.series;
    this.projectStatsChartData = {
      labels: view.bar.labels,
      datasets: bars.map((series, i) => ({
        ...this.projectStatsChartData.datasets[0],
        label: series.label,
        data: series.data,
        backgroundColor: i ? accent : this.buildRevenueBarColors(series.data.length)
      }))
    };

    const base = this.reportsChartData.datasets[0];
    this.reportsChartData = {
      labels: view.line.labels,
      datasets: view.line.series.map((series, i) => ({
        ...base,
        label: series.label,
        data: series.data,
        ...(i ? { borderColor: accent, pointBackgroundColor: accent, fill: false } : {})
      }))
    };
    this.reportsChartOptions = {
      ...this.reportsChartOptions,
      plugins: { legend: { display: view.line.series.length > 1 } }
    };
  }

  private buildRevenueBarColors(length: number): string[] {
    const brand = this.getCssVar('--brand-primary') || this.themeService.getState().color;
    const accent = this.getCssVar('--oh-accent');
    if (length === 0) return [];
    return Array.from({ length }, (_, i) => (i === length - 1 ? accent : brand));
  }

  // ── Revenue targets ─────────────────────────────────────────────

  // The backend serves /dashboard/targets/** to platform admins only (CEO always passes).
  get canViewTargets(): boolean {
    return this.loginService.hasPermission('PLATFORM_ADMIN', 'VIEW');
  }

  get canSetTarget(): boolean {
    return this.loginService.hasPermission('PLATFORM_ADMIN', 'EDIT');
  }

  private monthKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  private recentMonthKeys(): string[] {
    const now = new Date();
    const keys: string[] = [];
    for (let i = this.TARGET_MONTHS - 1; i >= 0; i--) {
      keys.push(this.monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
    }
    return keys;
  }

  /** Loaded silently: a failure only leaves the targets card empty. */
  private loadRevenueTargets(): void {
    const months = this.recentMonthKeys();
    this.isTargetsLoading = true;
    this.revenueTargetService.list(months[0], months[months.length - 1], true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isTargetsLoading = false;
          this.revenueTargets = res?.success && Array.isArray(res.data?.records) ? res.data.records : [];
          this.buildTargetRows();
          this.cdr.markForCheck();
        },
        error: () => {
          this.isTargetsLoading = false;
          this.revenueTargets = [];
          this.buildTargetRows();
          this.cdr.markForCheck();
        }
      });
  }

  /**
   * yyyy-MM for a revenue chart label: accepts "2026-12", "2026-12-01", "Dec 2026" or just "Dec"
   * (a bare month is taken as its most recent occurrence).
   */
  private monthKeyFromLabel(label: string | null | undefined): string | null {
    if (!label) return null;
    const iso = /^(\d{4})-(\d{2})/.exec(label);
    if (iso) return `${iso[1]}-${iso[2]}`;
    const idx = MONTH_SHORT.indexOf(label.trim().slice(0, 3).toLowerCase());
    if (idx < 0) return null;
    const now = new Date();
    const yearMatch = /(\d{4})/.exec(label);
    const year = yearMatch ? Number(yearMatch[1]) : (idx > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear());
    return `${year}-${String(idx + 1).padStart(2, '0')}`;
  }

  /** Collected revenue for a month: hostel collections, or plan revenue for the platform admin. */
  private actualRevenueFor(month: string): number | null {
    for (const point of this.summary?.monthlyRevenue || []) {
      if (this.monthKeyFromLabel(point.label) === month) return point.amount;
    }
    const payments = this.isCeoRole ? this.platform.payments : null;
    return payments ? monthlyPlanRevenue(payments, new Date()).find(m => m.key === month)?.total ?? null : null;
  }

  private buildTargetRows(): void {
    this.targetRows = this.recentMonthKeys().map(month => {
      const t = this.revenueTargets.find(r => (r.periodStart || '').slice(0, 7) === month);
      const target = t ? Number(t.targetAmount) : null;
      const actual = this.actualRevenueFor(month);
      const [y, m] = month.split('-').map(Number);
      return {
        month,
        label: new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }),
        target,
        actual,
        progress: target && actual != null ? Math.round((actual / target) * 100) : null
      };
    });
  }

  openSetTarget(row?: RevenueTargetRow): void {
    if (!this.canSetTarget) return;
    const month = row?.month ?? this.monthKey(new Date());
    this.dialog.open<SetTargetDialogComponent, SetTargetDialogData>(SetTargetDialogComponent, {
      width: '480px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { month, targetAmount: row?.target ?? null }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => {
      if (saved) this.loadRevenueTargets();
    });
  }

  trackByMonth(_: number, row: RevenueTargetRow): string {
    return row.month;
  }

  titleCaseStatus(status: string): string {
    if (!status) return status;
    return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  }

  formatCurrency(amount: number | null | undefined): string {
    return formatInr(amount);
  }

  /** OPEN complaints need attention (red); IN_PROGRESS are already being worked (blue). */
  serviceRequestBadgeClass(status: string): string {
    return status === 'IN_PROGRESS' ? 'badge-good' : 'pending';
  }

  serviceRequestStatusLabel(status: string): string {
    return status === 'IN_PROGRESS' ? 'In Progress' : this.titleCaseStatus(status);
  }

  get visibleQuickActions() {
    const roles = this.loginService.getUserRoles().map(r => r.replace('ROLE_', '').toUpperCase());
    return this.quickActions.filter(a => a.roles
      ? a.roles.some(r => roles.includes(r))
      : !roles.includes('TENANT') && this.loginService.hasPermission(a.module ?? '', 'VIEW'));
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  ngOnDestroy(): void {
    if (this.intervalId) clearInterval(this.intervalId);
    this.themeSub?.unsubscribe();
    clearTimeout(this.resizeTimer);
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    this.userName = session ? this.formatUserName(session.username) : this.DEFAULT_USER;
  }

  private formatUserName(name: string): string {
    if (!name) return '';
    const namePart = name.includes('@') ? name.split('@')[0] : name;
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  private setGreeting(): void {
    const hour = this.currentDate.getHours();
    if      (hour >= 5  && hour < 12) this.greetingKey = 'GREETING_MORNING';
    else if (hour >= 12 && hour < 17) this.greetingKey = 'GREETING_AFTERNOON';
    else if (hour >= 17 && hour < 21) this.greetingKey = 'GREETING_EVENING';
    else                               this.greetingKey = 'WELCOME_TITLE';
  }

  // ── Chart color sync ────────────────────────────────────────────
  // All colors are resolved from CSS variables at runtime so they
  // automatically respond to theme switches (light/dark/brand).
  private syncChartColors(): void {
    const brand   = this.getCssVar('--brand-primary') || this.themeService.getState().color;
    const accent  = this.getCssVar('--oh-accent');
    const gray200 = this.getCssVar('--oh-gray-200');
    const gray400 = this.getCssVar('--oh-gray-400');

    if (!brand) return;

    const brandRgb  = this.hexToRgb(brand);
    const tickColor = this.hexToRgba(gray400, 0.7);
    const gridColor = this.hexToRgba(gray200, 0.5);

    // Admin: line charts
    this.reportsChartData.datasets[0].borderColor           = brand;
    this.reportsChartData.datasets[0].backgroundColor       = `rgba(${brandRgb}, 0.1)`;
    this.reportsChartData.datasets[0].pointBackgroundColor  = brand;

    // Admin: doughnut
    this.overviewChartData.datasets[0].backgroundColor = [brand, accent, gray200, gray400];

    // Legend text & axis tick/grid colors
    this.applyScaleColors(this.projectStatsChartOptions, tickColor, gridColor);
    this.applyScaleColors(this.reportsChartOptions,      tickColor, gridColor);
  }

  private applyScaleColors(options: any, tickColor: string, gridColor: string): void {
    if (!options?.scales) return;
    if (options.scales.x?.ticks) options.scales.x.ticks.color = tickColor;
    if (options.scales.y?.ticks) options.scales.y.ticks.color = tickColor;
    if (options.scales.y?.grid)  options.scales.y.grid.color  = gridColor;
  }

  private getCssVar(name: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  private hexToRgb(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
  }

  private hexToRgba(hex: string, alpha: number): string {
    return `rgba(${this.hexToRgb(hex)}, ${alpha})`;
  }

  trackByIndex(index: number): number {
    return index;
  }
}

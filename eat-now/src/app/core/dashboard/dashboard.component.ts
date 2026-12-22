import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, HostListener, DestroyRef, inject } from '@angular/core';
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
import { Subscription } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { DashboardService } from './dashboard.service';
import { DashboardPeriod, DashboardSummary, RecentPayment, ExecutiveSummaryResponse, InventorySummary, InventoryOrder } from './dashboard.model';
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
  /** Executive dashboard revenue per period, used as "actual" for the CEO view. */
  private executiveRevenueVsTarget: NonNullable<ExecutiveSummaryResponse['revenueVsTarget']> = [];
  targetRows: RevenueTargetRow[] = [];
  isTargetsLoading = false;
  userName = '';
  currentDate = new Date();
  occupancyFilter = 'Last 6 Months';
  greetingKey = 'GREETING_MORNING';
  private intervalId: any;
  private themeSub?: Subscription;
  private readonly DEFAULT_USER = 'Guest';

  // ── Non-CEO cards ───────────────────────────────────────────────
  // Same layout for every role; dashboard-view.ts decides what each card shows.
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
  readonly donutDots = ['occupied', 'reserved', 'vacant'];

  // ── Service Requests Table (from dashboard summary) ─────────────
  serviceRequests: NonNullable<DashboardSummary['serviceRequests']> = [];

  // ── Recent Payments Table ────────────────────────────────────────
  recentTransactions: { name: string; type: string; scheme: string; status: string; amount: string }[] = [];

  // ────────────────────────────────────────────────────────────────
  // ADMIN CHARTS
  // All initial colors are empty — syncChartColors() sets them from
  // CSS variables in ngOnInit() before the first chart render.
  // ────────────────────────────────────────────────────────────────

  // Admin's resident-population card has no real trend endpoint to back a
  // sparkline, so it shows the live total only (see template). The CEO revenue
  // sparkline shares this type/options and is fed by the executive summary.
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
      backgroundColor: ['', '', ''],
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

  // ── CEO executive data (POST /dashboard/executive/summary + /transactions) ──
  // Nothing here is hardcoded: every value is derived from the API response and
  // falls back to an empty state ('—' / empty list) until it arrives.
  executive: ExecutiveSummaryResponse | null = null;
  isTransactionsLoading = false;

  /** Theme tokens cycled through for per-branch colours (legend dot + doughnut slice). */
  private readonly BRANCH_COLOR_VARS = ['--brand-primary', '--oh-accent', '--badge-coed-color', '--oh-error', '--status-info-color', '--oh-gray-400'];

  private readonly ceoKpiMeta = [
    { title: 'Revenue (YTD)', icon: 'bi-currency-rupee', color: 'var(--status-success-color)', iconBg: 'var(--status-success-bg)', bgColor: 'var(--status-success-bg)' },
    { title: 'Occupancy Rate', icon: 'bi-bar-chart', color: 'var(--status-info-color)', iconBg: 'var(--status-info-bg)', bgColor: 'var(--status-info-bg)' },
    { title: 'Active Branches', icon: 'bi-buildings', color: 'var(--brand-primary)', iconBg: 'var(--sharing-single-bg)', bgColor: 'var(--oh-primary-50)', isHighlight: true },
    { title: 'Net Profit Margin', icon: 'bi-graph-up-arrow', color: 'var(--badge-coed-color)', iconBg: 'color-mix(in srgb, var(--badge-coed-color) 14%, transparent)', bgColor: 'var(--oh-pastel-purple)' }
  ];

  get ceoApplicationStatus() {
    const d = this.executive;
    const branches = d?.activeBranches?.count;
    const values = [
      this.formatCompactCurrency(d?.revenueYtd?.amount),
      this.formatPercent(d?.occupancyRate?.percentage),
      branches != null ? `${branches.toLocaleString('en-IN')} ${branches === 1 ? 'Hostel' : 'Hostels'}` : '—',
      this.formatPercent(d?.netProfitMargin?.percentage)
    ];
    return this.ceoKpiMeta.map((meta, i) => ({ ...meta, value: values[i] }));
  }

  ceoTopHostels: { name: string; occupancy: string; revenue: string; growth: string; growthValue: number | null; status: string; statusKey: string }[] = [];
  ceoTransactions: { name: string; type: string; scheme: string; status: string; amount: string }[] = [];
  ceoHostelData: { name: string; revenue: string; color: string; percent: number }[] = [];

  /** Label of the selected period, e.g. "6M", for card titles and subtitles. */
  get ceoPeriodLabel(): string {
    return this.periodOptions.find(o => o.value === this.selectedPeriod)?.label ?? '';
  }

  /** Revenue collected in the selected period. */
  get ceoPeriodRevenueLabel(): string {
    return this.formatCompactCurrency(this.executive?.revenue?.amount);
  }

  /** Sum of revenue across the branches shown in the doughnut. */
  get ceoBranchRevenueTotalLabel(): string {
    const rows = this.executive?.revenueByBranch || [];
    return this.formatCompactCurrency(rows.reduce((t, b) => t + (b.revenue || 0), 0));
  }

  get ceoBranchCount(): number {
    return this.executive?.revenueByBranch?.length ?? 0;
  }

  get hasCeoRevenueVsTarget(): boolean {
    return !!this.executive?.revenueVsTarget?.length;
  }

  get hasCeoYtd(): boolean {
    return !!this.executive?.ytdRevenueVsTarget?.length;
  }

  /** Footer stats under Revenue vs Target, all computed from revenueVsTarget. */
  get ceoRevenueFooter() {
    const rows = this.executive?.revenueVsTarget || [];
    if (!rows.length) return { total: '—', best: '—', variance: '—', ahead: null as boolean | null };
    const total = rows.reduce((t, r) => t + (r.revenue || 0), 0);
    const target = rows.reduce((t, r) => t + (r.target || 0), 0);
    const best = rows.reduce((a, r) => ((r.revenue || 0) > (a.revenue || 0) ? r : a), rows[0]);
    const diff = total - target;
    return {
      total: this.formatCurrency(total),
      best: `${best.period} - ${this.formatCurrency(best.revenue)}`,
      variance: target ? `${this.formatCurrency(Math.abs(diff))} ${diff >= 0 ? 'ahead' : 'behind'}` : '—',
      ahead: target ? diff >= 0 : null
    };
  }

  // ── CEO Charts (colours resolved from theme tokens when data is applied) ─

  ceoRevenueSparklineData: ChartData<'line'> = { labels: [], datasets: [] };
  residentSparklineData: ChartData<'line'> = { labels: [], datasets: [] };
  hasResidentTrend = false;
  ceoOverviewChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  ceoBarChartData: ChartData<'bar'> = { labels: [], datasets: [] };

  ceoBarChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      tooltip: {
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${this.formatCurrency(Number(ctx.parsed.y))}` }
      },
      legend: {
        display: true,
        position: 'top',
        align: 'center',
        labels: {
          color: '',
          font: { size: 12, weight: 'bold' },
          boxWidth: 12,
          boxHeight: 12,
          padding: 20
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '', font: { size: 11 } }
      },
      y: {
        grid: { color: '' },
        beginAtZero: true,
        ticks: { color: '', font: { size: 11 }, callback: (v) => this.formatCompactCurrency(Number(v)) }
      }
    }
  };

  ceoReportsChartData: ChartData<'line'> = { labels: [], datasets: [] };

  ceoReportsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      tooltip: {
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${this.formatCurrency(Number(ctx.parsed.y))}` }
      },
      legend: {
        display: true,
        position: 'top',
        align: 'center',
        labels: {
          color: '',
          font: { size: 12, weight: 'bold' },
          usePointStyle: true,
          pointStyle: 'line',
          pointStyleWidth: 18,
          padding: 20
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '', font: { size: 11 } }
      },
      y: {
        grid: { color: '' },
        beginAtZero: true,
        ticks: { color: '', font: { size: 11 }, callback: (v) => this.formatCompactCurrency(Number(v)) }
      }
    }
  };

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
      this.loadExecutiveDashboard();
    } else {
      this.loadRoleDashboard();
    }
    if (this.canViewTargets) this.loadRevenueTargets();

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
      this.loadExecutiveDashboard();
    } else {
      this.loadSummary(period);
    }
  }

  /**
   * CEO Dashboard Data Loader using single unified Executive Summary & Transactions APIs
   * API 1: POST /zestecore/dashboard/executive/summary
   * API 2: POST /zestecore/dashboard/executive/transactions
   */
  private loadExecutiveDashboard(): void {
    this.isSummaryLoading = true;
    this.isTransactionsLoading = true;
    this.cdr.markForCheck();
    const currentYear = new Date().getFullYear();
    // Executive dashboard periods: TODAY, WEEK, MONTH, QUARTER, SIX_MONTHS, YEAR, CUSTOM (DashboardPeriodFilter).
    const periodParam = this.selectedPeriod === '6M' ? 'SIX_MONTHS' : this.selectedPeriod;

    this.dashboardService.getExecutiveSummary(periodParam, null, 5, currentYear)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSummaryLoading = false;
          this.applyExecutiveSummary(res?.success && res.data ? res.data : null);
          this.cdr.markForCheck();
        },
        error: () => {
          this.isSummaryLoading = false;
          this.applyExecutiveSummary(null);
          this.cdr.markForCheck();
        }
      });

    this.dashboardService.getExecutiveTransactions(periodParam, null, 0, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isTransactionsLoading = false;
          const items = res?.success && Array.isArray(res.data?.items) ? res.data.items : [];
          this.ceoTransactions = items.map(t => ({
            name: t.branchName || t.hostelName || t.name || '—',
            type: t.type || '—',
            scheme: t.scheme || '—',
            status: t.status ? this.titleCaseStatus(t.status) : '—',
            amount: typeof t.amount === 'number' ? this.formatCurrency(t.amount) : (t.amount || '—')
          }));
          this.cdr.markForCheck();
        },
        error: () => {
          this.isTransactionsLoading = false;
          this.ceoTransactions = [];
          this.cdr.markForCheck();
        }
      });
  }

  /** Maps the executive summary onto the CEO tables and charts; null clears them. */
  private applyExecutiveSummary(d: ExecutiveSummaryResponse | null): void {
    this.executive = d;

    this.ceoTopHostels = (d?.topPerformingHostels || []).map(h => {
      const status = h.performanceStatus ? this.titleCaseStatus(h.performanceStatus) : (h.rank != null ? `#${h.rank}` : '—');
      return {
        name: h.location ? `${h.hostelName} — ${h.location}` : h.hostelName,
        occupancy: this.formatPercent(h.occupancyRate),
        revenue: this.formatCompactCurrency(h.revenue),
        growth: h.growthPercentage != null ? `${h.growthPercentage >= 0 ? '+' : ''}${h.growthPercentage}%` : '—',
        growthValue: h.growthPercentage ?? null,
        status,
        statusKey: status.toLowerCase()
      };
    });

    const branches = d?.revenueByBranch || [];
    const total = branches.reduce((t, b) => t + (b.revenue || 0), 0);
    this.ceoHostelData = branches.map((b, i) => ({
      name: b.location || b.branchName,
      revenue: this.formatCompactCurrency(b.revenue),
      color: `var(${this.BRANCH_COLOR_VARS[i % this.BRANCH_COLOR_VARS.length]})`,
      percent: Math.round(b.percentageContribution ?? (total ? (b.revenue / total) * 100 : 0))
    }));

    this.executiveRevenueVsTarget = d?.revenueVsTarget || [];
    this.buildTargetRows();
    this.applyExecutiveCharts();
  }

  /** Rebuilds the CEO charts from `executive` with the current theme colours. */
  private applyExecutiveCharts(): void {
    const d = this.executive;
    const brand = this.getCssVar('--brand-primary') || this.themeService.getState().color;
    const accent = this.getCssVar('--oh-accent');
    const brandFill = this.hexToRgba(brand, 0.1);

    const ytd = d?.ytdRevenueVsTarget || [];
    this.ceoRevenueSparklineData = {
      labels: ytd.map(p => p.period),
      datasets: [{
        data: ytd.map(p => p.revenue),
        borderColor: brand,
        backgroundColor: brandFill,
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2
      }]
    };

    const branches = d?.revenueByBranch || [];
    // No branch revenue: draw one grey ring so the card shows 0 instead of an empty message.
    this.ceoOverviewChartData = {
      labels: branches.length ? branches.map(b => b.location || b.branchName) : ['No revenue yet'],
      datasets: [{
        data: branches.length ? branches.map(b => b.revenue) : [1],
        backgroundColor: branches.length
          ? branches.map((_, i) => this.getCssVar(this.BRANCH_COLOR_VARS[i % this.BRANCH_COLOR_VARS.length]))
          : ['#e2e8f0'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    };

    const rvt = d?.revenueVsTarget || [];
    this.ceoBarChartData = {
      labels: rvt.map(r => r.period),
      datasets: [
        { label: 'Revenue', data: rvt.map(r => r.revenue), backgroundColor: brand, borderRadius: 4, barThickness: 20 },
        { label: 'Target', data: rvt.map(r => r.target), backgroundColor: this.hexToRgba(accent, 0.7), borderRadius: 4, barThickness: 20 }
      ]
    };

    this.ceoReportsChartData = {
      labels: ytd.map(p => p.period),
      datasets: [
        {
          label: 'Revenue',
          data: ytd.map(p => p.revenue),
          borderColor: brand,
          backgroundColor: brandFill,
          fill: true,
          tension: 0.4,
          pointRadius: 3,
          pointBackgroundColor: brand
        },
        {
          label: 'Target',
          data: ytd.map(p => p.target),
          borderColor: accent,
          backgroundColor: 'transparent',
          fill: false,
          tension: 0.4,
          pointRadius: 2,
          pointBackgroundColor: accent,
          borderDash: [5, 5]
        }
      ]
    };
  }

  /** Tenant Population card (admin): headcount at each month end, same sparkline look as the CEO revenue card. */
  private buildResidentSparkline(): void {
    const trend = this.summary?.residentPopulation?.monthlyTrend || [];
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

  private loadSummary(period: DashboardPeriod): void {
    this.isSummaryLoading = true;
    this.dashboardService.getSummary(period).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSummaryLoading = false;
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
        this.cdr.markForCheck();
      }
    });
  }

  private loadRecentPayments(): void {
    this.dashboardService.getRecentPayments(10).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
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
      error: () => this.cdr.markForCheck()
    });
  }

  /** Stores roles have no resident or billing data: their cards come from the inventory dashboard. */
  private loadInventory(): void {
    this.inventoryService.getDashboardSummary('MONTH').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.inventory = res?.success ? res.responseObject : null;
        this.refreshView();
        this.cdr.markForCheck();
      },
      error: () => this.cdr.markForCheck()
    });
    this.inventoryService.getRecentPurchaseOrdersForDashboard(5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.inventoryOrders = res?.success && Array.isArray(res.responseObject) ? res.responseObject : [];
        this.refreshView();
        this.cdr.markForCheck();
      },
      error: () => this.cdr.markForCheck()
    });
  }

  // Chart data objects are reassigned (not mutated in place) so BaseChartDirective's
  // ngOnChanges sees a new reference and actually re-renders after the async load.
  private refreshView(): void {
    const view = buildDashboardView({
      focus: this.focus, summary: this.summary, inventory: this.inventory, orders: this.inventoryOrders, payments: this.recentTransactions
    });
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

  /** Collected revenue for a month, from the owner summary or the executive summary. */
  private actualRevenueFor(month: string): number | null {
    for (const point of this.summary?.monthlyRevenue || []) {
      if (this.monthKeyFromLabel(point.label) === month) return point.amount;
    }
    for (const item of this.executiveRevenueVsTarget) {
      const key = this.monthKeyFromLabel(item.startDate) || this.monthKeyFromLabel(item.period);
      if (key === month) return item.revenue;
    }
    return null;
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

  /** Short Indian-style amount for tiles and axes: ₹950, ₹12.5K, ₹4.2L, ₹1.25Cr. */
  formatCompactCurrency(amount: number | null | undefined): string {
    if (amount == null || isNaN(amount)) return '—';
    const sign = amount < 0 ? '-' : '';
    const abs = Math.abs(amount);
    const trim = (n: number, digits: number) => n.toFixed(digits).replace(/\.?0+$/, '');
    if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7, 2)}Cr`;
    if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5, 1)}L`;
    if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3, 1)}K`;
    return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
  }

  formatPercent(value: number | null | undefined): string {
    if (value == null || isNaN(value)) return '—';
    return `${Number(value.toFixed(1))}%`;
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
    const gray600 = this.getCssVar('--oh-gray-600');

    if (!brand) return;

    const brandRgb  = this.hexToRgb(brand);
    const tickColor = this.hexToRgba(gray400, 0.7);
    const gridColor = this.hexToRgba(gray200, 0.5);

    // Admin: line charts
    this.reportsChartData.datasets[0].borderColor           = brand;
    this.reportsChartData.datasets[0].backgroundColor       = `rgba(${brandRgb}, 0.1)`;
    this.reportsChartData.datasets[0].pointBackgroundColor  = brand;

    // Admin: doughnut
    this.overviewChartData.datasets[0].backgroundColor = [brand, accent, gray200];

    // CEO charts take their colours in applyExecutiveCharts().

    // Legend text & axis tick/grid colors
    this.applyLegendColor(this.ceoBarChartOptions,     gray600);
    this.applyLegendColor(this.ceoReportsChartOptions, gray600);
    this.applyScaleColors(this.projectStatsChartOptions, tickColor, gridColor);
    this.applyScaleColors(this.reportsChartOptions,      tickColor, gridColor);
    this.applyScaleColors(this.ceoBarChartOptions,       tickColor, gridColor);
    this.applyScaleColors(this.ceoReportsChartOptions,   tickColor, gridColor);
  }

  private applyLegendColor(options: any, color: string): void {
    if (options?.plugins?.legend?.labels) {
      options.plugins.legend.labels.color = color;
    }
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

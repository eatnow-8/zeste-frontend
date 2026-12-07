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
import { DashboardPeriod, DashboardSummary, RecentPayment, ExecutiveSummaryResponse } from './dashboard.model';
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

  // ── Admin Status Cards ──────────────────────────────────────────
  // Metadata only (icon/colors) — .value is filled in from the real dashboard
  // summary once it loads, via the `applicationStatus` getter below.
  private applicationStatusMeta = [
    {
      title: 'Active Residents',
      icon: 'bi-people-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-accent)',
      bgColor: 'var(--status-success-bg)'
    },
    {
      title: 'Pending Check-In',
      icon: 'bi-box-arrow-in-right',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-400)',
      bgColor: 'var(--status-info-bg)'
    },
    {
      title: 'Overdue Rent',
      icon: 'bi-exclamation-triangle-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--status-error-color)',
      bgColor: 'var(--status-error-bg)'
    },
    {
      title: 'Total Capacity',
      icon: 'bi-door-closed-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-600)',
      bgColor: 'var(--oh-primary-50)',
      isHighlight: true
    }
  ];

  get applicationStatus() {
    const b = this.summary?.bookingStatus;
    const values = [
      b ? `${b.activeResidents.toLocaleString()} Persons` : '—',
      b ? `${b.pendingCheckIn.toLocaleString()} Persons` : '—',
      b ? `${b.overdueRentInvoices.toLocaleString()} Invoices` : '—',
      b ? `${b.totalCapacity.toLocaleString()} Beds` : '—'
    ];
    return this.applicationStatusMeta.map((meta, i) => ({ ...meta, value: values[i] }));
  }

  // ── Service Requests Table (from dashboard summary) ─────────────
  serviceRequests: DashboardSummary['serviceRequests'] = [];

  // ── Recent Payments Table ────────────────────────────────────────
  recentTransactions: { name: string; type: string; scheme: string; status: string; amount: string }[] = [];

  // ────────────────────────────────────────────────────────────────
  // ADMIN CHARTS
  // All initial colors are empty — syncChartColors() sets them from
  // CSS variables in ngOnInit() before the first chart render.
  // ────────────────────────────────────────────────────────────────

  // Admin's resident-population card has no real trend endpoint to back a
  // sparkline, so it shows the live total only (see template). CEO's revenue
  // sparkline still uses these shared type/options with its own mock data.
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
      data: [186, 6, 6],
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

  get bedOccupancyLegend() {
    const o = this.summary?.bedOccupancy;
    return [
      { label: 'Occupied', dotClass: 'occupied', value: o?.occupiedBeds ?? 0, percent: o?.occupiedPercentage ?? 0 },
      { label: 'Reserved', dotClass: 'reserved', value: o?.reservedBeds ?? 0, percent: o?.reservedPercentage ?? 0 },
      { label: 'Vacant', dotClass: 'vacant', value: o?.vacantBeds ?? 0, percent: o?.vacantPercentage ?? 0 }
    ];
  }

  get bedOccupancyTotalBeds(): number {
    return this.summary?.bedOccupancy.totalBeds ?? 0;
  }

  get bedOccupancyOccupiedBeds(): number {
    return this.summary?.bedOccupancy.occupiedBeds ?? 0;
  }

  get residentPopulationTotal(): string {
    return this.summary ? this.summary.residentPopulation.total.toLocaleString() : '—';
  }

  get revenueAvgPerMonthLabel(): string {
    return this.summary ? this.formatCurrency(this.summary.revenue.averagePerMonth) : '—';
  }

  get revenueBestMonthLabel(): string {
    const best = this.summary?.revenue.bestMonth;
    return best ? `${best.month} - ${this.formatCurrency(best.amount)}` : '—';
  }

  get revenuePendingLabel(): string {
    return this.summary ? this.formatCurrency(this.summary.revenue.pendingAmount) : '—';
  }

  projectStatsChartType = 'bar' as const;
  projectStatsChartData: ChartData<'bar'> = {
    labels: ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'],
    datasets: [{
      label: 'Revenue',
      data: [380, 420, 390, 450, 480, 500],
      backgroundColor: ['', '', '', '', '', ''],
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
    labels: ['1st', '5th', '10th', '15th', '20th', '25th', '30th'],
    datasets: [{
      label: 'Revenue',
      data: [30, 45, 35, 60, 50, 80, 75],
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

  // ── CEO Status Cards (KPI) ──────────────────────────────────────
  ceoApplicationStatus = [
    {
      title: 'Revenue (YTD)',
      value: '₹2.4 Crore',
      icon: 'bi-currency-rupee',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-accent)',
      bgColor: 'var(--status-success-bg)'
    },
    {
      title: 'Occupancy Rate',
      value: '89.2%',
      icon: 'bi-bar-chart-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-400)',
      bgColor: 'var(--status-info-bg)'
    },
    {
      title: 'Active Branches',
      value: '12 Hostels',
      icon: 'bi-buildings',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-600)',
      bgColor: 'var(--oh-primary-50)',
      isHighlight: true
    },
    {
      title: 'Net Profit Margin',
      value: '24.6%',
      icon: 'bi-graph-up-arrow',
      color: 'var(--pure-white)',
      iconBg: 'var(--badge-coed-color)',
      bgColor: 'var(--oh-pastel-purple)'
    }
  ];

  // ── CEO Top Performing Hostels Table ───────────────────────────
  ceoTopHostels = [
    { name: 'Hostel Alpha — Pune',        occupancy: '94%', revenue: '₹38L', growth: '+8.2%',  status: 'Top'  },
    { name: 'Hostel Delta — Bangalore',   occupancy: '91%', revenue: '₹35L', growth: '+12.4%', status: 'Top'  },
    { name: 'Hostel Beta — Mumbai',       occupancy: '88%', revenue: '₹32L', growth: '+5.1%',  status: 'Good' },
    { name: 'Hostel Epsilon — Hyderabad', occupancy: '82%', revenue: '₹28L', growth: '+3.0%',  status: 'Good' },
    { name: 'Hostel Gamma — Delhi',       occupancy: '76%', revenue: '₹24L', growth: '-2.3%',  status: 'Watch'}
  ];

  // ── CEO Executive Transactions Table ───────────────────────────
  ceoTransactions = [
    { name: 'Hostel Alpha — Pune',      type: 'Q1 Revenue Consolidated', scheme: 'Bank Transfer', status: 'Success', amount: '₹38,50,000' },
    { name: 'Hostel Delta — Bangalore', type: 'Q1 Revenue Consolidated', scheme: 'Bank Transfer', status: 'Success', amount: '₹35,75,000' },
    { name: 'Hostel Beta — Mumbai',     type: 'Q1 Revenue Consolidated', scheme: 'Bank Transfer', status: 'Success', amount: '₹32,20,000' },
    { name: 'Hostel Gamma — Delhi',     type: 'Maintenance Expense',     scheme: 'NEFT',          status: 'Pending', amount: '₹4,50,000'  }
  ];

  // ── CEO Hostel Revenue Data (Doughnut Legend) ───────────────────
  // CSS var strings work here because these bind to [style.background-color]
  ceoHostelData = [
    { name: 'Pune',      revenue: 38, color: 'var(--brand-primary)',   percent: 24 },
    { name: 'Bangalore', revenue: 35, color: 'var(--oh-accent)',        percent: 22 },
    { name: 'Mumbai',    revenue: 32, color: 'var(--badge-coed-color)', percent: 21 },
    { name: 'Hyderabad', revenue: 28, color: 'var(--oh-error)',         percent: 18 },
    { name: 'Others',    revenue: 24, color: 'var(--oh-gray-200)',      percent: 15 }
  ];

  // ── CEO Charts (all initial colors empty, set by syncChartColors) ─

  ceoRevenueSparklineData: ChartData<'line'> = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    datasets: [{
      data: [18, 22, 20, 25, 28, 30, 26, 32, 35, 38, 34, 40],
      borderColor: '',
      backgroundColor: '',
      fill: true,
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2
    }]
  };

  ceoOverviewChartData: ChartData<'doughnut'> = {
    labels: ['Pune', 'Bangalore', 'Mumbai', 'Hyderabad', 'Others'],
    datasets: [{
      data: [38, 35, 32, 28, 24],
      backgroundColor: ['', '', '', '', ''],
      borderWidth: 0,
      hoverOffset: 4
    }]
  };

  ceoBarChartData: ChartData<'bar'> = {
    labels: ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'],
    datasets: [
      {
        label: 'Revenue',
        data: [380, 420, 390, 450, 480, 500],
        backgroundColor: '',
        borderRadius: 4,
        barThickness: 20
      },
      {
        label: 'Target',
        data: [400, 410, 420, 430, 450, 480],
        backgroundColor: '',
        borderRadius: 4,
        barThickness: 20
      }
    ]
  };

  ceoBarChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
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
        ticks: { color: '', font: { size: 11 } }
      }
    }
  };

  ceoReportsChartData: ChartData<'line'> = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    datasets: [
      {
        label: 'Revenue (₹L)',
        data: [18, 22, 20, 25, 28, 30, 26, 32, 35, 38, 34, 40],
        borderColor: '',
        backgroundColor: '',
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: ''
      },
      {
        label: 'Target (₹L)',
        data: [20, 22, 24, 26, 28, 30, 30, 32, 34, 36, 38, 40],
        borderColor: '',
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.4,
        pointRadius: 2,
        pointBackgroundColor: '',
        borderDash: [5, 5]
      }
    ]
  };

  ceoReportsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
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
        ticks: { color: '', font: { size: 11 } }
      }
    }
  };

  quickActions = [
    { title: 'NAV.TENANTS',       icon: 'bi-people',          route: '/core/tenant/management',         roles: ['ADMIN', 'SUPER_ADMIN', 'CEO']         },
    { title: 'NAV.PAYMENTS',      icon: 'bi-credit-card',     route: '/core/finance/payments',          roles: ['ADMIN', 'SUPER_ADMIN', 'CEO']         },
    { title: 'NAV.COMPLAINTS',    icon: 'bi-chat-square-dots', route: '/core/operations/complaints',    roles: ['ADMIN', 'SUPER_ADMIN', 'CEO', 'STAFF'] },
    { title: 'NAV.MENU',          icon: 'bi-basket',           route: '/core/menu-list',                roles: ['ADMIN', 'SUPER_ADMIN', 'CEO']         },
    { title: 'NAV.ANNOUNCEMENTS', icon: 'bi-megaphone',        route: '/core/operations/announcements', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO']         },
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
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.initializeUser();
    this.setGreeting();
    this.syncChartColors();

    if (this.isCeoRole) {
      this.loadExecutiveDashboard();
    } else {
      this.loadSummary(this.selectedPeriod);
      this.loadRecentPayments();
    }
    this.loadRevenueTargets();

    this.intervalId = setInterval(() => {
      this.currentDate = new Date();
      this.initializeUser();
      this.setGreeting();
    }, 60000);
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
    const currentYear = new Date().getFullYear();
    // Executive dashboard periods: TODAY, WEEK, MONTH, QUARTER, SIX_MONTHS, YEAR, CUSTOM (DashboardPeriodFilter).
    const periodParam = this.selectedPeriod === '6M' ? 'SIX_MONTHS' : this.selectedPeriod;

    // 1. Single unified Executive Summary call: POST /zestecore/dashboard/executive/summary
    this.dashboardService.getExecutiveSummary(periodParam, null, 5, currentYear).subscribe({
      next: (res) => {
        this.isSummaryLoading = false;
        if (res && res.success && res.data) {
          const d = res.data;

          // A. CEO Status Cards (KPIs)
          this.ceoApplicationStatus = [
            {
              title: 'Revenue (YTD)',
              value: d.revenueYtd ? `₹${(d.revenueYtd.amount / 100000).toFixed(1)}L` : (d.revenue ? `₹${(d.revenue.amount / 100000).toFixed(1)}L` : '₹0'),
              icon: 'bi-currency-rupee',
              color: 'var(--pure-white)',
              iconBg: 'var(--oh-accent)',
              bgColor: 'var(--status-success-bg)'
            },
            {
              title: 'Occupancy Rate',
              value: d.occupancyRate ? `${d.occupancyRate.percentage}%` : '0%',
              icon: 'bi-bar-chart-fill',
              color: 'var(--pure-white)',
              iconBg: 'var(--oh-primary-400)',
              bgColor: 'var(--status-info-bg)'
            },
            {
              title: 'Active Branches',
              value: d.activeBranches ? `${d.activeBranches.count} Hostels` : '0 Hostels',
              icon: 'bi-buildings',
              color: 'var(--pure-white)',
              iconBg: 'var(--oh-primary-600)',
              bgColor: 'var(--oh-primary-50)',
              isHighlight: true
            },
            {
              title: 'Net Profit Margin',
              value: d.netProfitMargin ? `${d.netProfitMargin.percentage}%` : '0%',
              icon: 'bi-graph-up-arrow',
              color: 'var(--pure-white)',
              iconBg: 'var(--badge-coed-color)',
              bgColor: 'var(--oh-pastel-purple)'
            }
          ];

          // B. Top Performing Hostels
          if (d.topPerformingHostels && d.topPerformingHostels.length > 0) {
            this.ceoTopHostels = d.topPerformingHostels.map(h => ({
              name: `${h.hostelName}${h.location ? ' — ' + h.location : ''}`,
              occupancy: `${h.occupancyRate}%`,
              revenue: `₹${(h.revenue / 100000).toFixed(1)}L`,
              growth: `${h.growthPercentage >= 0 ? '+' : ''}${h.growthPercentage}%`,
              status: h.performanceStatus || (h.rank === 1 ? 'Top' : 'Good')
            }));
          }

          // C. Revenue By Branch (Doughnut Chart & Legend)
          if (d.revenueByBranch && d.revenueByBranch.length > 0) {
            const legendColors = ['var(--brand-primary)', 'var(--oh-accent)', 'var(--badge-coed-color)', 'var(--oh-error)', 'var(--oh-gray-200)'];
            this.ceoHostelData = d.revenueByBranch.map((b, idx) => ({
              name: b.location || b.branchName,
              revenue: Math.round(b.revenue / 100000),
              color: legendColors[idx % legendColors.length],
              percent: Math.round(b.percentageContribution || 0)
            }));

            const chartColors = [
              this.getCssVar('--brand-primary') || '#0f766e',
              this.getCssVar('--oh-accent') || '#f59e0b',
              this.getCssVar('--badge-coed-color') || '#8b5cf6',
              this.getCssVar('--oh-error') || '#ef4444',
              this.getCssVar('--oh-gray-200') || '#e2e8f0'
            ];

            this.ceoOverviewChartData = {
              labels: d.revenueByBranch.map(b => b.location || b.branchName),
              datasets: [{
                data: d.revenueByBranch.map(b => Math.round(b.revenue / 100000)),
                backgroundColor: d.revenueByBranch.map((_, idx) => chartColors[idx % chartColors.length]),
                borderWidth: 0,
                hoverOffset: 4
              }]
            };
          }

          this.executiveRevenueVsTarget = d.revenueVsTarget || [];
          this.buildTargetRows();

          // D. Revenue Vs Target (Bar Chart)
          if (d.revenueVsTarget && d.revenueVsTarget.length > 0) {
            const brand = this.getCssVar('--brand-primary') || '#0f766e';
            const accent = this.getCssVar('--oh-accent') || '#f59e0b';
            this.ceoBarChartData = {
              labels: d.revenueVsTarget.map(item => item.period),
              datasets: [
                {
                  label: 'Revenue',
                  data: d.revenueVsTarget.map(item => Math.round(item.revenue / 10000)),
                  backgroundColor: brand,
                  borderRadius: 4,
                  barThickness: 20
                },
                {
                  label: 'Target',
                  data: d.revenueVsTarget.map(item => Math.round(item.target / 10000)),
                  backgroundColor: this.hexToRgba(accent, 0.7),
                  borderRadius: 4,
                  barThickness: 20
                }
              ]
            };
          }

          // E. YTD Revenue Vs Target (Area/Line Chart)
          if (d.ytdRevenueVsTarget && d.ytdRevenueVsTarget.length > 0) {
            const brand = this.getCssVar('--brand-primary') || '#0f766e';
            const accent = this.getCssVar('--oh-accent') || '#f59e0b';
            const brandRgb = this.hexToRgb(brand);

            this.ceoReportsChartData = {
              labels: d.ytdRevenueVsTarget.map(item => item.period),
              datasets: [
                {
                  label: 'Revenue (₹L)',
                  data: d.ytdRevenueVsTarget.map(item => Number((item.revenue / 100000).toFixed(1))),
                  borderColor: brand,
                  backgroundColor: `rgba(${brandRgb}, 0.1)`,
                  fill: true,
                  tension: 0.4,
                  pointRadius: 3,
                  pointBackgroundColor: brand
                },
                {
                  label: 'Target (₹L)',
                  data: d.ytdRevenueVsTarget.map(item => Number((item.target / 100000).toFixed(1))),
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
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSummaryLoading = false;
        this.cdr.markForCheck();
      }
    });

    // 2. Executive Transactions API: POST /zestecore/dashboard/executive/transactions
    this.dashboardService.getExecutiveTransactions(periodParam, null, 0, 10).subscribe({
      next: (res) => {
        if (res && res.success && res.data && Array.isArray(res.data.items)) {
          this.ceoTransactions = res.data.items.map(t => ({
            name: t.branchName || t.hostelName || t.name || 'Branch Consolidated',
            type: t.type || 'Consolidated Revenue',
            scheme: t.scheme || 'Bank Transfer',
            status: this.titleCaseStatus(t.status || 'Success'),
            amount: typeof t.amount === 'number' ? `₹${t.amount.toLocaleString('en-IN')}` : (t.amount || '₹0')
          }));
        }
        this.cdr.markForCheck();
      },
      error: () => this.cdr.markForCheck()
    });
  }

  private loadSummary(period: DashboardPeriod): void {
    this.isSummaryLoading = true;
    this.dashboardService.getSummary(period).subscribe({
      next: (res) => {
        this.isSummaryLoading = false;
        if (res.success && res.data) {
          this.summary = res.data;
          this.serviceRequests = res.data.serviceRequests || [];
          this.applyBedOccupancyChart(res.data);
          this.applyRevenueCharts(res.data);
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
    this.dashboardService.getRecentPayments(10).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.recentTransactions = res.data.map((p: RecentPayment) => ({
            name: p.resident,
            type: p.description,
            scheme: p.paymentMethod,
            status: this.titleCaseStatus(p.status),
            amount: this.formatCurrency(p.amount)
          }));
        }
        this.cdr.markForCheck();
      },
      error: () => this.cdr.markForCheck()
    });
  }

  // Chart data objects are reassigned (not mutated in place) so BaseChartDirective's
  // ngOnChanges sees a new reference and actually re-renders after the async load.
  private applyBedOccupancyChart(data: DashboardSummary): void {
    const o = data.bedOccupancy;
    this.overviewChartData = {
      labels: this.overviewChartData.labels,
      datasets: [{
        ...this.overviewChartData.datasets[0],
        data: [o.occupiedBeds, o.reservedBeds, o.vacantBeds]
      }]
    };
  }

  private applyRevenueCharts(data: DashboardSummary): void {
    const chart = data.revenue.chart || [];
    this.projectStatsChartData = {
      labels: chart.map(c => c.label),
      datasets: [{
        ...this.projectStatsChartData.datasets[0],
        data: chart.map(c => c.amount),
        backgroundColor: this.buildRevenueBarColors(chart.length)
      }]
    };

    const monthly = data.monthlyRevenue || [];
    this.reportsChartData = {
      labels: monthly.map(m => m.label),
      datasets: [{
        ...this.reportsChartData.datasets[0],
        data: monthly.map(m => m.amount)
      }]
    };
  }

  private buildRevenueBarColors(length: number): string[] {
    const brand = this.getCssVar('--brand-primary') || this.themeService.getState().color;
    const accent = this.getCssVar('--oh-accent');
    if (length === 0) return [];
    return Array.from({ length }, (_, i) => (i === length - 1 ? accent : brand));
  }

  // ── Revenue targets ─────────────────────────────────────────────

  /** Owner / finance only (BILLING:APPROVE; CEO always passes). */
  get canSetTarget(): boolean {
    return this.loginService.hasPermission('BILLING', 'APPROVE');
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
    if (amount == null) return '₹0';
    return '₹' + Math.round(amount).toLocaleString('en-IN');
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
    return this.quickActions.filter(a => !a.roles || a.roles.some(r => roles.includes(r)));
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
    const error   = this.getCssVar('--oh-error');
    const gray200 = this.getCssVar('--oh-gray-200');
    const gray400 = this.getCssVar('--oh-gray-400');
    const gray600 = this.getCssVar('--oh-gray-600');
    const purple  = this.getCssVar('--badge-coed-color');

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

    // Admin: bar
    this.projectStatsChartData.datasets[0].backgroundColor = [
      brand, brand, brand, brand, brand, accent
    ];

    // CEO: sparkline
    this.ceoRevenueSparklineData.datasets[0].borderColor     = brand;
    this.ceoRevenueSparklineData.datasets[0].backgroundColor = `rgba(${brandRgb}, 0.1)`;

    // CEO: YTD area chart
    this.ceoReportsChartData.datasets[0].borderColor          = brand;
    this.ceoReportsChartData.datasets[0].backgroundColor      = `rgba(${brandRgb}, 0.1)`;
    this.ceoReportsChartData.datasets[0].pointBackgroundColor = brand;
    this.ceoReportsChartData.datasets[1].borderColor          = accent;
    this.ceoReportsChartData.datasets[1].pointBackgroundColor = accent;

    // CEO: Revenue vs Target bar
    this.ceoBarChartData.datasets[0].backgroundColor = brand;
    this.ceoBarChartData.datasets[1].backgroundColor = this.hexToRgba(accent, 0.7);

    // CEO: hostel doughnut
    this.ceoOverviewChartData.datasets[0].backgroundColor = [
      brand, accent, purple, error, gray200
    ];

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

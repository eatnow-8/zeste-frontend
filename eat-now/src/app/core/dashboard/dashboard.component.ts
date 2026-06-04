import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, HostListener } from '@angular/core';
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
    TranslateModule
  ]
})
export class DashboardComponent implements OnInit, OnDestroy {
  userName = '';
  currentDate = new Date();
  occupancyFilter = 'Last 6 Months';
  greetingKey = 'GREETING_MORNING';
  private intervalId: any;
  private themeSub?: Subscription;
  private readonly DEFAULT_USER = 'Guest';

  // ── Admin Status Cards ──────────────────────────────────────────
  applicationStatus = [
    {
      title: 'Active Residents',
      value: '3,240 Persons',
      icon: 'bi-people-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-accent)',
      bgColor: 'var(--status-success-bg)'
    },
    {
      title: 'Pending Check-In',
      value: '124 Persons',
      icon: 'bi-box-arrow-in-right',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-400)',
      bgColor: 'var(--status-info-bg)'
    },
    {
      title: 'Overdue Rent',
      value: '12 Invoices',
      icon: 'bi-exclamation-triangle-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--status-error-color)',
      bgColor: 'var(--status-error-bg)'
    },
    {
      title: 'Total Capacity',
      value: '3,652 Beds',
      icon: 'bi-door-closed-fill',
      color: 'var(--pure-white)',
      iconBg: 'var(--oh-primary-600)',
      bgColor: 'var(--oh-primary-50)',
      isHighlight: true
    }
  ];

  // ── Service Requests Table ──────────────────────────────────────
  onDemandProducts = [
    { name: 'Laundry Request', type: 'Service',    scheme: 'Express', status: 'Active'  },
    { name: 'Room Repair',     type: 'Maintenance', scheme: 'Urgent',  status: 'Active'  },
    { name: 'Meal Plan Setup', type: 'Dining',      scheme: 'Monthly', status: 'Blocked' },
    { name: 'Wi-Fi Upgrade',   type: 'Add-on',      scheme: 'Premium', status: 'Active'  },
    { name: 'Gym Entry',       type: 'Access',      scheme: 'Daily',   status: 'Active'  }
  ];

  // ── Recent Transactions Table ───────────────────────────────────
  recentTransactions = [
    { name: 'Siddharth Jain', type: 'January Rent',     scheme: 'UPI',      status: 'Success', amount: '₹15,000' },
    { name: 'Priya Verma',    type: 'Meal Subscription', scheme: 'Card',     status: 'Success', amount: '₹3,500'  },
    { name: 'Rahul Sharma',   type: 'Security Refund',   scheme: 'Transfer', status: 'Pending', amount: '₹5,000'  },
    { name: 'Neha Gupta',     type: 'Maintenance Fee',   scheme: 'Cash',     status: 'Success', amount: '₹500'    }
  ];

  // ────────────────────────────────────────────────────────────────
  // ADMIN CHARTS
  // All initial colors are empty — syncChartColors() sets them from
  // CSS variables in ngOnInit() before the first chart render.
  // ────────────────────────────────────────────────────────────────

  issuedCardsChartType = 'line' as const;
  issuedCardsChartData: ChartData<'line'> = {
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    datasets: [{
      data: [20, 45, 30, 60, 40, 70, 45, 80, 50, 90, 65, 85],
      borderColor: '',
      backgroundColor: '',
      fill: true,
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2
    }]
  };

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
    private router: Router
  ) { }

  ngOnInit(): void {
    this.initializeUser();
    this.setGreeting();
    this.syncChartColors();

    this.intervalId = setInterval(() => {
      this.currentDate = new Date();
      this.initializeUser();
      this.setGreeting();
    }, 60000);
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
    this.issuedCardsChartData.datasets[0].borderColor       = brand;
    this.issuedCardsChartData.datasets[0].backgroundColor   = `rgba(${brandRgb}, 0.1)`;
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

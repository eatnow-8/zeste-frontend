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

  // Status Cards (Hostel Context)
  applicationStatus = [
    {
      title: 'Active Residents',
      value: '3,240 Persons',
      icon: 'bi-people-fill',
      color: '#ffffff',
      iconBg: 'var(--color-secondary-500)',
      bgColor: 'var(--status-success-bg)'
    },
    {
      title: 'Pending Check-In',
      value: '124 Persons',
      icon: 'bi-box-arrow-in-right',
      color: '#ffffff',
      iconBg: 'var(--color-primary-400)',
      bgColor: 'var(--status-info-bg)'
    },
    {
      title: 'Overdue Rent',
      value: '12 Invoices',
      icon: 'bi-exclamation-triangle-fill',
      color: '#ffffff',
      iconBg: 'var(--status-error-color)',
      bgColor: 'var(--status-error-bg)'
    },
    {
      title: 'Total Capacity',
      value: '3,652 Beds',
      icon: 'bi-door-closed-fill',
      color: '#ffffff',
      iconBg: 'var(--color-primary-600)',
      bgColor: 'var(--color-primary-50)',
      isHighlight: true
    }
  ];

  // Service Requests (Table)
  onDemandProducts = [
    { name: 'Laundry Request', type: 'Service', scheme: 'Express', status: 'Active' },
    { name: 'Room Repair', type: 'Maintenance', scheme: 'Urgent', status: 'Active' },
    { name: 'Meal Plan Setup', type: 'Dining', scheme: 'Monthly', status: 'Blocked' },
    { name: 'Wi-Fi Upgrade', type: 'Add-on', scheme: 'Premium', status: 'Active' },
    { name: 'Gym Entry', type: 'Access', scheme: 'Daily', status: 'Active' }
  ];

  // Recent Transactions (Bottom Table)
  recentTransactions = [
    { name: 'Siddharth Jain', type: 'January Rent', scheme: 'UPI', status: 'Success', amount: '₹15,000' },
    { name: 'Priya Verma', type: 'Meal Subscription', scheme: 'Card', status: 'Success', amount: '₹3,500' },
    { name: 'Rahul Sharma', type: 'Security Refund', scheme: 'Transfer', status: 'Pending', amount: '₹5,000' },
    { name: 'Neha Gupta', type: 'Maintenance Fee', scheme: 'Cash', status: 'Success', amount: '₹500' }
  ];

  // ========================================
  // TOTAL RESIDENTS SPARKLINE (Line Chart)
  // ========================================
  issuedCardsChartType = 'line' as const;
  issuedCardsChartData: ChartData<'line'> = {
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    datasets: [
      {
        data: [20, 45, 30, 60, 40, 70, 45, 80, 50, 90, 65, 85],
        borderColor: '#0E9177',
        backgroundColor: 'rgba(14, 145, 119, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2
      }
    ]
  };

  issuedCardsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } }
  };

  // ========================================
  // BED OCCUPANCY DONUT
  // ========================================
  overviewChartType = 'doughnut' as const;
  overviewChartData: ChartData<'doughnut'> = {
    labels: ['Occupied', 'Reserved', 'Vacant'],
    datasets: [{
      data: [186, 6, 6],
      backgroundColor: ['#0F766E', '#F59E0B', '#E5E7EB'],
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

  // ========================================
  // REVENUE COLLECTED (Simple Bar)
  // ========================================
  projectStatsChartType = 'bar' as const;
  projectStatsChartData: ChartData<'bar'> = {
    labels: ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'],
    datasets: [
      {
        label: 'Revenue',
        data: [380, 420, 390, 450, 480, 500],
        backgroundColor: [
          '#0F766E', // Nov
          '#0F766E', // Dec
          '#0F766E', // Jan
          '#0F766E', // Feb
          '#0F766E', // Mar
          '#F59E0B'  // Apr (Latest)
        ],
        borderRadius: 4,
        barThickness: 32
      }
    ]
  };

  projectStatsChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(148, 163, 184, 0.7)', font: { size: 11 } }
      },
      y: {
        grid: { color: 'rgba(148, 163, 184, 0.1)' },
        beginAtZero: true,
        ticks: { color: 'rgba(148, 163, 184, 0.7)', font: { size: 11 } }
      }
    }
  };

  // ========================================
  // MONTHLY REPORTS (Area Chart)
  // ========================================
  reportsChartType = 'line' as const;
  reportsChartData: ChartData<'line'> = {
    labels: ['1st', '5th', '10th', '15th', '20th', '25th', '30th'],
    datasets: [
      {
        label: 'Revenue',
        data: [30, 45, 35, 60, 50, 80, 75],
        borderColor: '#0E9177',
        backgroundColor: 'rgba(14, 145, 119, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: '#0E9177'
      }
    ]
  };

  reportsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(148, 163, 184, 0.7)', font: { size: 11 } }
      },
      y: {
        grid: { color: 'rgba(148, 163, 184, 0.1)' },
        ticks: { color: 'rgba(148, 163, 184, 0.7)', font: { size: 11 } }
      }
    }
  };

  isMobileView = window.innerWidth < 768;

  quickActions = [
    { title: 'NAV.TENANTS', icon: 'bi-people', route: '/core/tenant/management', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
    { title: 'NAV.PAYMENTS', icon: 'bi-credit-card', route: '/core/finance/payments', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
    { title: 'NAV.COMPLAINTS', icon: 'bi-chat-square-dots', route: '/core/operations/complaints', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO', 'STAFF'] },
    { title: 'NAV.MENU', icon: 'bi-basket', route: '/core/menu-list', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
    { title: 'NAV.ANNOUNCEMENTS', icon: 'bi-megaphone', route: '/core/operations/announcements', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
    { title: 'NAV.PAY_RENT', icon: 'bi-wallet2', route: '/core/tenant/pay-rent', roles: ['TENANT'] },
    { title: 'NAV.COMPLAINTS', icon: 'bi-chat-dots', route: '/core/tenant/complaints', roles: ['TENANT'] },
    { title: 'NAV.MENU', icon: 'bi-egg-fried', route: '/core/tenant/menu', roles: ['TENANT'] }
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
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    this.themeSub?.unsubscribe();
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    if (session) {
      this.userName = this.formatUserName(session.username);
    } else {
      this.userName = this.DEFAULT_USER;
    }
  }

  private formatUserName(name: string): string {
    if (!name) return '';
    // Handle email-like usernames
    const namePart = name.includes('@') ? name.split('@')[0] : name;
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  private setGreeting(): void {
    const hour = this.currentDate.getHours();
    if (hour >= 5 && hour < 12) {
      this.greetingKey = 'GREETING_MORNING';
    } else if (hour >= 12 && hour < 17) {
      this.greetingKey = 'GREETING_AFTERNOON';
    } else if (hour >= 17 && hour < 21) {
      this.greetingKey = 'GREETING_EVENING';
    } else {
      this.greetingKey = 'WELCOME_TITLE';
    }
  }

  private syncChartColors(): void {
    const brandColor = this.themeService.getState().color;
    const accentColor = '#F59E0B'; // Amber accent from theme
    const grayColor = '#E5E7EB';   // Gray from theme

    if (brandColor) {
      // Update line charts
      this.issuedCardsChartData.datasets[0].borderColor = brandColor;
      this.issuedCardsChartData.datasets[0].backgroundColor = `rgba(${this.hexToRgb(brandColor)}, 0.1)`;
      
      this.reportsChartData.datasets[0].borderColor = brandColor;
      this.reportsChartData.datasets[0].backgroundColor = `rgba(${this.hexToRgb(brandColor)}, 0.1)`;
      this.reportsChartData.datasets[0].pointBackgroundColor = brandColor;

      // Update doughnut chart (Bed Occupancy)
      this.overviewChartData.datasets[0].backgroundColor = [brandColor, accentColor, grayColor];

      // Update bar chart (Revenue Collected)
      if (this.projectStatsChartData.datasets[0]) {
        this.projectStatsChartData.datasets[0].backgroundColor = [
          brandColor, brandColor, brandColor, brandColor, brandColor, accentColor
        ];
      }
    }
  }

  private hexToRgb(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
  }

  trackByIndex(index: number): number {
    return index;
  }
}
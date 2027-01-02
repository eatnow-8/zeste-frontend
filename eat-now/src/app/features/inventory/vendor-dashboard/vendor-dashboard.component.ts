import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ChartConfiguration, ChartData } from 'chart.js';
import { InventoryManagementService } from '../services/inventory-management.service';
import { LoginService } from '../../../auth/login.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

@Component({
  selector: 'app-vendor-dashboard',
  templateUrl: './vendor-dashboard.component.html',
  styleUrl: './vendor-dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VendorDashboardComponent implements OnInit {
  vendorId = '';
  isLoading = false;
  loadError = false;
  userName = '';
  currentDate = new Date();

  summary: any = null;
  recentOrders: any[] = [];
  statusBreakdown: any[] = [];
  partialOrders: any[] = [];
  itemMappings: any[] = [];

  // ── Sparkline: Total Orders ───────────────────────────────────
  readonly sparklineChartType = 'line' as const;
  sparklineChartData: ChartData<'line'> = {
    labels: ['1','2','3','4','5','6','7','8','9','10','11','12'],
    datasets: [{
      data: [2, 5, 3, 7, 4, 8, 5, 9, 6, 10, 7, 12],
      borderColor: '',
      backgroundColor: '',
      fill: true,
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2
    }]
  };
  sparklineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } }
  };

  // ── Doughnut: Order Status ────────────────────────────────────
  readonly statusChartType = 'doughnut' as const;
  statusChartData: ChartData<'doughnut'> = {
    labels: [],
    datasets: [{ data: [], backgroundColor: [], borderWidth: 0, hoverOffset: 4 }]
  };
  statusChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed}` } }
    }
  };

  // ── Bar: Order Trend ──────────────────────────────────────────
  readonly barChartType = 'bar' as const;
  barChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  barChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 }, stepSize: 1 } }
    }
  };

  get greetingText(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  get statCards() {
    return [
      {
        label: 'Total Orders',
        value: this.summary?.totalOrders ?? this.recentOrders.length,
        icon: 'bi-cart-check',
        iconBg: 'var(--status-success-bg)',
        iconColor: 'var(--status-success-color)',
        bgColor: 'var(--status-success-bg)'
      },
      {
        label: 'Pending Orders',
        value: this.summary?.pendingOrders ?? this.recentOrders.filter((o: any) => this.isPendingStatus(o.status)).length,
        icon: 'bi-hourglass-split',
        iconBg: 'var(--status-info-bg)',
        iconColor: 'var(--status-info-color)',
        bgColor: 'var(--status-info-bg)'
      },
      {
        label: 'Completed',
        value: this.summary?.completedOrders ?? this.summary?.deliveredOrders ?? this.recentOrders.filter((o: any) => this.isSuccessStatus(o.status)).length,
        icon: 'bi-check-circle',
        iconBg: 'var(--status-error-bg)',
        iconColor: 'var(--status-error-color)',
        bgColor: 'var(--status-error-bg)'
      },
      {
        label: 'Items Mapped',
        value: this.summary?.totalItemsMapped ?? this.itemMappings.length,
        icon: 'bi-diagram-3',
        iconBg: 'var(--sharing-single-bg)',
        iconColor: 'var(--brand-primary)',
        bgColor: 'var(--oh-primary-50)',
        isHighlight: true
      }
    ];
  }

  constructor(
    private inventoryService: InventoryManagementService,
    private loginService: LoginService,
    private breadcrumbService: BreadcrumbService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Vendor', url: '/core/inventory/vendor-dashboard' },
      { label: 'Dashboard', url: '/core/inventory/vendor-dashboard' }
    ]);
    const session = this.loginService.getUserSession();
    this.vendorId = session?.clientId || '';
    this.userName = session?.username || 'Vendor';
    this.currentDate = new Date();
    if (this.vendorId) this.loadDashboard();
  }

  loadDashboard(): void {
    this.isLoading = true;
    this.loadError = false;
    this.cdr.markForCheck();

    let pending = 5;
    const done = () => {
      if (--pending === 0) {
        if (!this.statusBreakdown.length && this.recentOrders.length) {
          const counts: Record<string, number> = {};
          this.recentOrders.forEach((o: any) => {
            const s = (o.status || 'UNKNOWN').toUpperCase();
            counts[s] = (counts[s] || 0) + 1;
          });
          this.statusBreakdown = Object.entries(counts).map(([status, count]) => ({ status, count }));
        }
        if (!this.summary && this.recentOrders.length) {
          this.summary = {
            totalOrders: this.recentOrders.length,
            pendingOrders: this.recentOrders.filter((o: any) => this.isPendingStatus(o.status)).length,
            completedOrders: this.recentOrders.filter((o: any) => this.isSuccessStatus(o.status)).length
          };
        }
        this.buildStatusChart();
        this.buildBarChart();
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    };

    const failed = () => { this.loadError = true; done(); };

    this.inventoryService.getVendorDashboardSummary(this.vendorId).subscribe({
      next: (res: any) => { if (res?.success) this.summary = res.responseObject || res.data || null; else this.loadError = true; done(); },
      error: failed
    });

    this.inventoryService.getAllPurchaseOrders(0, 50).subscribe({
      next: (res: any) => { if (res?.success) this.recentOrders = res.responseObject || res.data || []; else this.loadError = true; done(); },
      error: failed
    });

    this.inventoryService.getVendorStatusBreakdown(this.vendorId).subscribe({
      next: (res: any) => { if (res?.success) this.statusBreakdown = res.responseObject || res.data || []; else this.loadError = true; done(); },
      error: failed
    });

    this.inventoryService.getVendorDashboardPartialOrders(this.vendorId).subscribe({
      next: (res: any) => { if (res?.success) this.partialOrders = res.responseObject || res.data || []; else this.loadError = true; done(); },
      error: failed
    });

    this.inventoryService.getVendorItemMappings(this.vendorId).subscribe({
      next: (res: any) => { if (res?.success) this.itemMappings = res.responseObject || res.data || []; else this.loadError = true; done(); },
      error: failed
    });
  }

  private buildStatusChart(): void {
    if (!this.statusBreakdown.length) return;
    this.statusChartData = {
      labels: this.statusBreakdown.map(s => s.status || '-'),
      datasets: [{
        data: this.statusBreakdown.map(s => s.count ?? 0),
        backgroundColor: this.statusBreakdown.map(s => this.getStatusDotColor(s.status)),
        borderWidth: 0,
        hoverOffset: 4
      }]
    };
  }

  private buildBarChart(): void {
    if (!this.statusBreakdown.length) return;
    this.barChartData = {
      labels: this.statusBreakdown.map(s => s.status || '-'),
      datasets: [{
        label: 'Orders',
        data: this.statusBreakdown.map(s => s.count ?? 0),
        backgroundColor: this.statusBreakdown.map(s => this.getStatusDotColor(s.status)),
        borderRadius: 4,
        barThickness: 32
      }]
    };
  }

  getTotalQty(order: any): number {
    return (order.items || []).reduce((sum: number, i: any) => sum + (i.orderedQty || 0), 0);
  }

  getStatusDotColor(status: string): string {
    const map: Record<string, string> = {
      CREATED: '#f59e0b', PENDING: '#f59e0b', APPROVED: '#10b981',
      SHIPPED: '#3b82f6', RECEIVED: '#10b981',
      PARTIALLY_ACCEPTED: '#8b5cf6', REJECTED: '#ef4444', CANCELLED: '#94a3b8'
    };
    return map[(status || '').toUpperCase()] || '#94a3b8';
  }

  isSuccessStatus(status: string): boolean {
    return ['APPROVED', 'RECEIVED', 'SHIPPED'].includes((status || '').toUpperCase());
  }

  isPendingStatus(status: string): boolean {
    return ['CREATED', 'PENDING', 'PARTIALLY_ACCEPTED'].includes((status || '').toUpperCase());
  }

  isErrorStatus(status: string): boolean {
    return ['REJECTED', 'CANCELLED'].includes((status || '').toUpperCase());
  }

  getStatusClass(status: string): string {
    if (this.isSuccessStatus(status)) return 'status-available';
    if (this.isPendingStatus(status)) return 'status-occupied';
    if (this.isErrorStatus(status)) return 'status-maintenance';
    return 'status-occupied';
  }

  trackByIdx(i: number): number { return i; }
}

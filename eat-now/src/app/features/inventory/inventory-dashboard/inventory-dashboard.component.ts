import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { forkJoin } from 'rxjs';
import { MatDatepicker } from '@angular/material/datepicker';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ChartConfiguration, ChartData, ChartOptions } from 'chart.js';

export type DashboardGranularity = 'DATE' | 'MONTH' | 'YEAR';

interface CategoryBreakdown {
  category: string;
  itemCount: number;
  percentage: number;
}

interface PoStatusBreakdown {
  status: string;
  count: number;
}

interface StockMovementTrend {
  period: string;
  labels: string[];
  inValues: number[];
  outValues: number[];
}

interface LowStockAlertItem {
  itemId: string;
  itemName: string;
  itemTypeName?: string;
  warehouseName?: string;
  currentQty: number;
  minCapacity: number;
  status: string;
}

interface DashboardSummaryResponse {
  availableStock: number;
  totalIn: number;
  totalOut: number;
  lowStockCount: number;
  totalItems: number;
  totalCategories: number;
  totalStockUnits: number;
  itemsBelowReorder: number;
  pendingPurchaseOrders: number;
  activeSuppliers: number;
  itemsByCategory: CategoryBreakdown[];
  purchaseOrdersByStatus: PoStatusBreakdown[];
  stockMovementTrend: StockMovementTrend;
  lowStockAlerts: { count: number; items: LowStockAlertItem[] };
}

interface RecentPOItem {
  itemId: string;
  itemName?: string;
  orderedQty: number;
}

interface RecentPO {
  id: string;
  poNumber?: string;
  vendorName?: string;
  items: RecentPOItem[];
  status: string;
  amount?: number;
  createdAt?: string;
}

const PO_STATUS_COLORS: Record<string, string> = {
  CREATED: '#f59e0b',
  APPROVED: '#3b82f6',
  SHIPPED: '#3b82f6',
  RECEIVED: '#10b981',
  PARTIALLY_ACCEPTED: '#8b5cf6',
  CANCELLED: '#94a3b8'
};

const CATEGORY_PALETTE = ['#0d9488', '#3b82f6', '#f59e0b', '#dc2626', '#8b5cf6', '#0891b2', '#65a30d', '#db2777'];

@Component({
  selector: 'app-inventory-dashboard',
  templateUrl: './inventory-dashboard.component.html',
  styleUrls: ['./inventory-dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryDashboardComponent implements OnInit {
  constructor(
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private inventoryService: InventoryManagementService
  ) {}

  isLoading = false;
  lastUpdated: Date | null = null;

  // ── KPI cards ─────────────────────────────────────────────────
  totalItems = 0;
  totalCategories = 0;
  totalStockUnits = 0;
  lowStockCount = 0;
  pendingOrderCount = 0;
  activeSupplierCount = 0;

  alertItems: LowStockAlertItem[] = [];
  recentPurchaseOrders: RecentPO[] = [];

  // ── Category pie chart ───────────────────────────────────────
  categoryPieData: ChartData<'doughnut'> = { labels: [], datasets: [{ data: [], backgroundColor: [], borderWidth: 0, hoverOffset: 4 }] };
  categoryPieOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: { legend: { display: false } }
  };
  categoryLegend: { label: string; value: number; percent: number; color: string }[] = [];

  // ── Purchase order status bar chart ──────────────────────────
  poStatusChartData: ChartData<'bar'> = { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 4, barThickness: 28 }] };
  poStatusChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
      y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { font: { size: 11 }, stepSize: 1 } }
    }
  };
  totalPurchaseOrders = 0;

  // ── Stock movement trend (bar), filterable by date / month / year ─
  granularity: DashboardGranularity = 'MONTH';
  selectedDate: Date = new Date();

  movementTrendData: ChartData<'bar'> = { labels: [], datasets: [] };
  movementTrendOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, position: 'top', labels: { boxWidth: 10, boxHeight: 10, font: { size: 11 } } } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { font: { size: 11 } } }
    }
  };
  movementInTotal = 0;
  movementOutTotal = 0;

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' }
    ]);
    this.loadAll();
  }

  loadAll(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    forkJoin({
      summary: this.inventoryService.getDashboardSummary(this.granularity, this.formatDateParam(this.selectedDate)),
      recentOrders: this.inventoryService.getRecentPurchaseOrdersForDashboard(6)
    }).subscribe({
      next: (res: any) => {
        const summary: DashboardSummaryResponse | null = res.summary?.responseObject || null;
        if (summary) this.applySummary(summary);

        this.recentPurchaseOrders = res.recentOrders?.responseObject || [];

        this.lastUpdated = new Date();
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  refresh(): void {
    this.loadAll();
  }

  private applySummary(summary: DashboardSummaryResponse): void {
    this.totalItems = summary.totalItems ?? 0;
    this.totalCategories = summary.totalCategories ?? 0;
    this.totalStockUnits = summary.totalStockUnits ?? summary.availableStock ?? 0;
    this.lowStockCount = summary.itemsBelowReorder ?? summary.lowStockCount ?? 0;
    this.pendingOrderCount = summary.pendingPurchaseOrders ?? 0;
    this.activeSupplierCount = summary.activeSuppliers ?? 0;

    this.alertItems = summary.lowStockAlerts?.items || [];

    this.buildCategoryPie(summary.itemsByCategory || []);
    this.buildPoStatusChart(summary.purchaseOrdersByStatus || []);
    this.buildMovementTrend(summary.stockMovementTrend, summary.totalIn, summary.totalOut);
  }

  private buildCategoryPie(breakdown: CategoryBreakdown[]): void {
    const labels = breakdown.map(c => c.category);
    const data = breakdown.map(c => c.itemCount);
    this.categoryPieData = {
      labels,
      datasets: [{
        data,
        backgroundColor: labels.map((_, i) => CATEGORY_PALETTE[i % CATEGORY_PALETTE.length]),
        borderWidth: 0,
        hoverOffset: 4
      }]
    };
    this.categoryLegend = breakdown.map((c, i) => ({
      label: c.category,
      value: c.itemCount,
      percent: Math.round(c.percentage),
      color: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length]
    }));
  }

  private buildPoStatusChart(breakdown: PoStatusBreakdown[]): void {
    this.totalPurchaseOrders = breakdown.reduce((sum, s) => sum + (s.count || 0), 0);
    this.poStatusChartData = {
      labels: breakdown.map(s => this.statusLabel(s.status)),
      datasets: [{
        data: breakdown.map(s => s.count || 0),
        backgroundColor: breakdown.map(s => this.getStatusColor(s.status)),
        borderRadius: 4,
        barThickness: 28
      }]
    };
  }

  getStatusColor(status: string): string {
    return PO_STATUS_COLORS[(status || '').toUpperCase()] || '#94a3b8';
  }

  statusLabel(status: string): string {
    return (status || '')
      .split('_')
      .map(w => w.charAt(0) + w.slice(1).toLowerCase())
      .join(' ');
  }

  private buildMovementTrend(trend: StockMovementTrend | undefined, totalIn: number, totalOut: number): void {
    this.movementInTotal = totalIn ?? 0;
    this.movementOutTotal = totalOut ?? 0;

    if (!trend) {
      this.movementTrendData = { labels: [], datasets: [] };
      return;
    }

    const barThickness = this.granularity === 'YEAR' ? 14 : (this.granularity === 'DATE' ? 8 : 6);
    this.movementTrendData = {
      labels: trend.labels || [],
      datasets: [
        { label: 'Stock In', data: trend.inValues || [], backgroundColor: '#0d9488', borderRadius: 3, barThickness },
        { label: 'Stock Out', data: trend.outValues || [], backgroundColor: '#dc2626', borderRadius: 3, barThickness }
      ]
    };
  }

  // ── Calendar-filtered movement trend ─────────────────────────

  setGranularity(g: DashboardGranularity): void {
    if (this.granularity === g) return;
    this.granularity = g;
    this.loadAll();
  }

  onDateChange(date: Date | null): void {
    if (!date) return;
    this.selectedDate = date;
    this.loadAll();
  }

  onYearSelected(year: Date, picker: MatDatepicker<Date>): void {
    if (this.granularity !== 'YEAR') return;
    this.selectedDate = new Date(year.getFullYear(), 0, 1);
    this.loadAll();
    picker.close();
  }

  onMonthSelected(month: Date, picker: MatDatepicker<Date>): void {
    if (this.granularity !== 'MONTH') return;
    this.selectedDate = new Date(month.getFullYear(), month.getMonth(), 1);
    this.loadAll();
    picker.close();
  }

  get datepickerStartView(): 'multi-year' | 'year' | 'month' {
    if (this.granularity === 'YEAR') return 'multi-year';
    if (this.granularity === 'MONTH') return 'year';
    return 'month';
  }

  get selectedPeriodLabel(): string {
    if (this.granularity === 'YEAR') return String(this.selectedDate.getFullYear());
    if (this.granularity === 'MONTH') return this.selectedDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return this.selectedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private formatDateParam(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getPoItemCount(po: RecentPO): number {
    return (po.items || []).reduce((sum, it) => sum + (it.orderedQty || 0), 0);
  }

  get stockValueFormatted(): string {
    return this.totalStockUnits.toLocaleString('en-IN');
  }

  formatAmount(amount: number | null | undefined): string {
    if (amount == null) return '-';
    return '₹' + Math.round(amount).toLocaleString('en-IN');
  }

  onAddItem(): void {}
  onAddCategory(): void {}
  onAddSupplier(): void {}
  onAddUnit(): void {}
  onStockMovement(): void {}
  onCreatePO(): void {}
}

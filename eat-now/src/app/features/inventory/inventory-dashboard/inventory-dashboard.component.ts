import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { MatDatepicker } from '@angular/material/datepicker';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ChartConfiguration, ChartData, ChartOptions } from 'chart.js';
import {
  DashboardActiveAlert,
  DashboardMovementBucket,
  DashboardStockMovementRow,
  DashboardWarehouseCapacityRow,
  InvResponse
} from '../services/inventory.models';

/** State of one independently loaded dashboard widget. */
export type WidgetState = 'loading' | 'ready' | 'error';

export interface WarehouseCapacityView {
  key: string;
  warehouseName: string;
  availableQty: number;
  maxCapacity: number;
  /** null when the store has no max capacity set. */
  percent: number | null;
  level: 'ok' | 'warn' | 'full';
}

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
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private inventoryService: InventoryManagementService
  ) {}

  isLoading = false;
  lastUpdated: Date | null = null;
  /** Widgets still loading; the refresh spinner runs until all have answered. */
  private pendingWidgets = 0;

  // ── KPI cards ─────────────────────────────────────────────────
  totalItems = 0;
  totalCategories = 0;
  totalStockUnits = 0;
  lowStockCount = 0;
  pendingOrderCount = 0;
  activeSupplierCount = 0;

  /** Alerts from the summary response (fallback when dashboard/active-alerts is unavailable). */
  private summaryAlerts: LowStockAlertItem[] = [];
  /** Alerts from dashboard/active-alerts; null until that call succeeds. */
  private activeAlerts: LowStockAlertItem[] | null = null;
  recentPurchaseOrders: RecentPO[] = [];

  summaryState: WidgetState = 'loading';
  recentOrdersState: WidgetState = 'loading';

  // ── Widget: stock in vs out per time bucket (dashboard/stock-movements) ──
  movementWidgetState: WidgetState = 'loading';
  movementBuckets: DashboardMovementBucket[] = [];
  movementBucketMax = 0;

  // ── Widget: store capacity (dashboard/warehouse-capacity) ──
  capacityState: WidgetState = 'loading';
  capacityRows: WarehouseCapacityView[] = [];

  // ── Widget: active alerts (dashboard/active-alerts) ──
  alertsState: WidgetState = 'loading';

  get alertItems(): LowStockAlertItem[] {
    return this.activeAlerts ?? this.summaryAlerts;
  }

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

  /**
   * Every widget loads on its own subscription, so one failing endpoint only
   * empties its own card instead of blanking the whole dashboard.
   */
  loadAll(): void {
    this.pendingWidgets = 0;
    this.isLoading = true;
    this.cdr.markForCheck();

    this.loadWidget(
      this.inventoryService.getDashboardSummary(this.granularity, this.formatDateParam(this.selectedDate)),
      (res: InvResponse<DashboardSummaryResponse | null>) => {
        if (res?.success && res.responseObject) this.applySummary(res.responseObject);
        this.summaryState = res?.success ? 'ready' : 'error';
      },
      () => { this.summaryState = 'error'; }
    );

    this.loadWidget(
      this.inventoryService.getRecentPurchaseOrdersForDashboard(6, true),
      (res: InvResponse<RecentPO[] | null>) => {
        this.recentPurchaseOrders = res?.success && Array.isArray(res.responseObject) ? res.responseObject : [];
        this.recentOrdersState = res?.success ? 'ready' : 'error';
      },
      () => { this.recentPurchaseOrders = []; this.recentOrdersState = 'error'; }
    );

    this.movementWidgetState = 'loading';
    this.loadWidget(
      this.inventoryService.getDashboardStockMovements(this.granularity),
      res => {
        this.applyMovementBuckets(res?.success ? this.normaliseMovementRows(res.responseObject) : []);
        this.movementWidgetState = res?.success ? 'ready' : 'error';
      },
      () => { this.applyMovementBuckets([]); this.movementWidgetState = 'error'; }
    );

    this.capacityState = 'loading';
    this.loadWidget(
      this.inventoryService.getDashboardWarehouseCapacity(),
      res => {
        this.capacityRows = res?.success ? this.toCapacityViews(this.asArray<DashboardWarehouseCapacityRow>(res.responseObject)) : [];
        this.capacityState = res?.success ? 'ready' : 'error';
      },
      () => { this.capacityRows = []; this.capacityState = 'error'; }
    );

    this.alertsState = 'loading';
    this.loadWidget(
      this.inventoryService.getDashboardActiveAlerts(),
      res => {
        if (res?.success) {
          this.activeAlerts = this.asArray<DashboardActiveAlert>(res.responseObject).map(a => this.toAlertItem(a));
          this.alertsState = 'ready';
        } else {
          this.activeAlerts = null;
          this.alertsState = 'error';
        }
      },
      () => { this.activeAlerts = null; this.alertsState = 'error'; }
    );
  }

  private loadWidget<T>(source: Observable<T>, onNext: (res: T) => void, onError: () => void): void {
    this.pendingWidgets++;
    const settle = () => {
      this.pendingWidgets = Math.max(0, this.pendingWidgets - 1);
      if (this.pendingWidgets === 0) {
        this.isLoading = false;
        this.lastUpdated = new Date();
      }
      this.cdr.markForCheck();
    };
    source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { onNext(res); settle(); },
      error: () => { onError(); settle(); }
    });
  }

  /** Accepts a bare array or an object wrapping one (`items` / `content` / `data` ...). */
  private asArray<T>(value: unknown): T[] {
    if (Array.isArray(value)) return value as T[];
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      for (const key of ['items', 'content', 'data', 'alerts', 'warehouses', 'buckets']) {
        if (Array.isArray(obj[key])) return obj[key] as T[];
      }
    }
    return [];
  }

  /**
   * dashboard/stock-movements groups movements by time bucket. Rows may come pivoted
   * ({ timeBucket, IN, OUT }) or one per type ({ _id: { timeBucket, type }, total }); both are folded here.
   */
  normaliseMovementRows(raw: unknown): DashboardMovementBucket[] {
    let rows = this.asArray<DashboardStockMovementRow>(raw);
    if (!rows.length && raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as DashboardStockMovementRow;
      if (obj.IN != null || obj.OUT != null) rows = [{ ...obj, timeBucket: obj.timeBucket || obj.period || 'Total' }];
    }
    const byLabel = new Map<string, DashboardMovementBucket>();
    for (const row of rows) {
      const id = row._id;
      const idObj = typeof id === 'object' && id ? id : null;
      const label = String(row.timeBucket ?? idObj?.timeBucket ?? (typeof id === 'string' ? id : undefined) ?? row.period ?? '-');
      const bucket = byLabel.get(label) ?? { label, inQty: 0, outQty: 0 };
      if (row.IN != null || row.OUT != null) {
        bucket.inQty += Number(row.IN) || 0;
        bucket.outQty += Number(row.OUT) || 0;
      } else {
        const type = String(row.type ?? idObj?.type ?? '').toUpperCase();
        if (type === 'IN') bucket.inQty += Number(row.total) || 0;
        if (type === 'OUT') bucket.outQty += Number(row.total) || 0;
      }
      byLabel.set(label, bucket);
    }
    return Array.from(byLabel.values()).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  }

  private applyMovementBuckets(buckets: DashboardMovementBucket[]): void {
    // Keep the most recent 12 buckets so the card stays readable.
    this.movementBuckets = buckets.slice(-12);
    this.movementBucketMax = this.movementBuckets.reduce((m, b) => Math.max(m, b.inQty, b.outQty), 0);
  }

  barWidth(qty: number): number {
    if (!this.movementBucketMax) return 0;
    return Math.max(qty > 0 ? 2 : 0, Math.round((qty / this.movementBucketMax) * 100));
  }

  private toCapacityViews(rows: DashboardWarehouseCapacityRow[]): WarehouseCapacityView[] {
    return rows.map((r, i) => {
      const available = Number(r.availableQty) || 0;
      const max = Number(r.maxCapacity) || 0;
      const percent = max > 0 ? Math.round((available / max) * 100) : null;
      const level: WarehouseCapacityView['level'] = percent == null ? 'ok' : percent >= 90 ? 'full' : percent >= 70 ? 'warn' : 'ok';
      return {
        key: r._id || r.warehouseId || r.warehouseName || String(i),
        warehouseName: r.warehouseName || 'Unnamed store',
        availableQty: available,
        maxCapacity: max,
        percent,
        level
      };
    }).sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1));
  }

  private toAlertItem(a: DashboardActiveAlert): LowStockAlertItem {
    return {
      itemId: a.itemId || a.id || a._id || '',
      itemName: a.itemName || a.message || 'Item',
      itemTypeName: a.itemTypeName,
      warehouseName: a.warehouseName,
      currentQty: Number(a.currentQty) || 0,
      minCapacity: Number(a.minCapacity) || 0,
      status: a.status || a.type || 'ALERT'
    };
  }

  trackByBucket(_: number, b: DashboardMovementBucket): string { return b.label; }
  trackByCapacity(_: number, c: WarehouseCapacityView): string { return c.key; }
  trackByAlert(i: number, a: LowStockAlertItem): string { return (a.itemId || '') + '|' + (a.warehouseName || '') + '|' + i; }
  trackByPo(_: number, po: RecentPO): string { return po.id; }
  trackByLegend(_: number, c: { label: string }): string { return c.label; }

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

    this.summaryAlerts = summary.lowStockAlerts?.items || [];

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

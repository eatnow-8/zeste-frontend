import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ChartConfiguration, ChartOptions } from 'chart.js';

interface InventoryItem {
  id: number;
  name: string;
  categoryId: number;
  categoryName?: string;
  currentStock: number;
  minStockLevel: number;
  unitName: string;
  costPrice?: number;
}

interface PurchaseOrder {
  id: number;
  supplierId: number;
  supplierName: string;
  status: 'Draft' | 'Pending' | 'Approved' | 'Ordered' | 'Received' | 'Cancelled';
  orderDate: Date;
  totalAmount: number;
}

@Component({
  selector: 'app-inventory-dashboard',
  templateUrl: './inventory-dashboard.component.html',
  styleUrls: ['./inventory-dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryDashboardComponent implements OnInit {
  constructor(private cdr: ChangeDetectorRef, private breadcrumbService: BreadcrumbService) {}

  totalHostels = 6;
  lastSyncText = '4 minutes ago';

  chartToggle: 'items' | 'value' = 'items';

  items: InventoryItem[] = [
    { id: 1, name: 'Basmati Rice',      categoryId: 1, categoryName: 'Food & Groceries',  currentStock: 80,  minStockLevel: 50,  unitName: 'kg',     costPrice: 80  },
    { id: 2, name: 'Toor Dal (5kg)',     categoryId: 1, categoryName: 'Food & Groceries',  currentStock: 8,   minStockLevel: 10,  unitName: 'pack',   costPrice: 110 },
    { id: 3, name: 'Cooking Oil',        categoryId: 1, categoryName: 'Food & Groceries',  currentStock: 10,  minStockLevel: 20,  unitName: 'L',      costPrice: 140 },
    { id: 4, name: 'Floor Cleaner',      categoryId: 2, categoryName: 'Cleaning Supplies', currentStock: 0,   minStockLevel: 10,  unitName: 'bottle', costPrice: 90  },
    { id: 5, name: 'Toilet Paper Roll',  categoryId: 2, categoryName: 'Cleaning Supplies', currentStock: 3,   minStockLevel: 12,  unitName: 'roll',   costPrice: 25  },
    { id: 6, name: 'Bedsheets',          categoryId: 3, categoryName: 'Linen & Laundry',   currentStock: 40,  minStockLevel: 30,  unitName: 'pcs',    costPrice: 450 },
  ];

  purchaseOrders: PurchaseOrder[] = [
    { id: 1001, supplierId: 1, supplierName: 'Reliance Fresh', status: 'Pending',  orderDate: new Date('2025-12-19'), totalAmount: 14500 },
    { id: 1002, supplierId: 2, supplierName: 'Local Kirana',   status: 'Ordered',  orderDate: new Date('2025-12-18'), totalAmount: 7200  },
    { id: 1003, supplierId: 3, supplierName: 'Online Supplier',status: 'Approved', orderDate: new Date('2025-12-17'), totalAmount: 9800  },
    { id: 1004, supplierId: 1, supplierName: 'Reliance Fresh', status: 'Pending',  orderDate: new Date('2025-12-16'), totalAmount: 3200  },
    { id: 1005, supplierId: 2, supplierName: 'Local Kirana',   status: 'Ordered',  orderDate: new Date('2025-12-15'), totalAmount: 5600  },
    { id: 1006, supplierId: 3, supplierName: 'Online Supplier',status: 'Pending',  orderDate: new Date('2025-12-14'), totalAmount: 4100  },
    { id: 1007, supplierId: 1, supplierName: 'Reliance Fresh', status: 'Ordered',  orderDate: new Date('2025-12-13'), totalAmount: 6800  },
  ];

  totalSuppliers = 18;
  totalStockValue = 0;
  lowStockCount = 0;
  outOfStockCount = 0;
  pendingOrderCount = 0;

  lowStockItems: InventoryItem[] = [];
  outOfStockItems: InventoryItem[] = [];
  alertItems: InventoryItem[] = [];

  consumptionTrendData!: ChartConfiguration<'line'>['data'];
  consumptionTrendOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { enabled: true, mode: 'index', intersect: false }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#94a3b8', font: { size: 12 } }
      },
      y: {
        grid: { color: 'rgba(148,163,184,0.12)', drawTicks: false },
        border: { display: false },
        ticks: { display: false },
        beginAtZero: true
      }
    }
  };

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' }
    ]);
    this.calculateStats();
    this.buildTrendChart();
  }

  private calculateStats(): void {
    this.totalStockValue = this.items.reduce(
      (sum, item) => sum + (item.costPrice || 0) * item.currentStock, 0
    );
    this.lowStockItems    = this.items.filter(i => i.currentStock > 0 && i.currentStock <= i.minStockLevel);
    this.outOfStockItems  = this.items.filter(i => i.currentStock === 0);
    this.lowStockCount    = this.lowStockItems.length + this.outOfStockItems.length;
    this.outOfStockCount  = this.outOfStockItems.length;
    this.pendingOrderCount = this.purchaseOrders.filter(po =>
      ['Pending', 'Approved', 'Ordered'].includes(po.status)
    ).length;
    this.alertItems = [...this.lowStockItems, ...this.outOfStockItems];
  }

  private buildTrendChart(): void {
    const itemsData  = [28, 95, 18, 155, 88, 198];
    const valueData  = [2800, 9500, 1800, 15500, 8800, 19800];
    const data       = this.chartToggle === 'items' ? itemsData : valueData;

    this.consumptionTrendData = {
      labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'],
      datasets: [{
        data,
        borderColor: '#0d9488',
        backgroundColor: 'rgba(13,148,136,0.10)',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: '#0d9488',
        pointBorderWidth: 2,
        pointHoverRadius: 7,
        borderWidth: 2
      }]
    };
  }

  get stockValueFormatted(): string {
    const v = this.totalStockValue;
    if (v >= 100000) return `₹${(v / 100000).toFixed(2)} L`;
    if (v >= 1000)   return `₹${(v / 1000).toFixed(1)} K`;
    return `₹${v}`;
  }

  setChartToggle(t: 'items' | 'value'): void {
    this.chartToggle = t;
    this.buildTrendChart();
    this.cdr.markForCheck();
  }

  syncNow(): void {
    this.lastSyncText = 'just now';
    this.cdr.markForCheck();
  }

  onAddItem(): void {}
  onAddCategory(): void {}
  onAddSupplier(): void {}
  onAddUnit(): void {}
  onStockMovement(): void {}
  onCreatePO(): void {}
}

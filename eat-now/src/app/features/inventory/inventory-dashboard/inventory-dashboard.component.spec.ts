import { Chart, registerables } from 'chart.js';

// AppModule registers the Chart.js controllers globally; do the same for this isolated test.
Chart.register(...registerables);
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { InventoryDashboardComponent } from './inventory-dashboard.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { BaseChartDirective } from 'ng2-charts';
import { MaterialModule } from '../../../material/material.module';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { FormsModule } from '@angular/forms';

const mockSummary = {
  availableStock: 15420,
  totalIn: 320,
  totalOut: 210,
  lowStockCount: 4,
  totalItems: 128,
  totalCategories: 9,
  totalStockUnits: 15420,
  itemsBelowReorder: 4,
  pendingPurchaseOrders: 6,
  activeSuppliers: 22,
  itemsByCategory: [
    { category: 'Food & Groceries', itemCount: 42, percentage: 32.81 },
    { category: 'Cleaning Supplies', itemCount: 18, percentage: 14.06 }
  ],
  purchaseOrdersByStatus: [
    { status: 'CREATED', count: 4 },
    { status: 'RECEIVED', count: 15 }
  ],
  stockMovementTrend: {
    period: 'MONTH',
    labels: ['01', '02', '03', '04'],
    inValues: [40, 55, 30, 62],
    outValues: [20, 18, 25, 30]
  },
  lowStockAlerts: {
    count: 1,
    items: [
      { itemId: 'i1', itemName: 'Rice 25kg', itemTypeName: 'Food & Groceries', warehouseName: 'Main Store', currentQty: 5, minCapacity: 10, status: 'ALERT' }
    ]
  }
};

const mockRecentOrders = [
  { id: 'po1', poNumber: 'PO-8F2A1C4D', vendorName: 'Fresh Farms Supplies', items: [{ itemId: 'i1', orderedQty: 50 }], status: 'CREATED', amount: 12500, createdAt: '2026-08-09T10:15:22' }
];

describe('InventoryDashboardComponent', () => {
  let component: InventoryDashboardComponent;
  let fixture: ComponentFixture<InventoryDashboardComponent>;
  let inventoryServiceSpy: jasmine.SpyObj<InventoryManagementService>;
  let breadcrumbServiceSpy: jasmine.SpyObj<BreadcrumbService>;

  beforeEach(async () => {
    inventoryServiceSpy = jasmine.createSpyObj('InventoryManagementService', [
      'getDashboardSummary', 'getRecentPurchaseOrdersForDashboard',
      'getDashboardStockMovements', 'getDashboardWarehouseCapacity', 'getDashboardActiveAlerts'
    ]);
    breadcrumbServiceSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    inventoryServiceSpy.getDashboardSummary.and.returnValue(of({ success: true, responseObject: mockSummary, totalCount: 1 }));
    inventoryServiceSpy.getRecentPurchaseOrdersForDashboard.and.returnValue(of({ success: true, responseObject: mockRecentOrders, totalCount: mockRecentOrders.length }));
    inventoryServiceSpy.getDashboardStockMovements.and.returnValue(of({
      success: true,
      responseObject: [
        { _id: { timeBucket: '2026-12-01', type: 'IN' }, total: 40 },
        { _id: { timeBucket: '2026-12-01', type: 'OUT' }, total: 10 },
        { timeBucket: '2026-12-02', IN: 5, OUT: 20 }
      ]
    }));
    inventoryServiceSpy.getDashboardWarehouseCapacity.and.returnValue(of({
      success: true,
      responseObject: [
        { _id: 'w1', warehouseName: 'Main Store', availableQty: 95, maxCapacity: 100 },
        { _id: 'w2', warehouseName: 'Kitchen', availableQty: 10, maxCapacity: 0 }
      ]
    }));
    // active-alerts unavailable: the card falls back to the summary's lowStockAlerts.
    inventoryServiceSpy.getDashboardActiveAlerts.and.returnValue(throwError(() => new Error('down')));

    await TestBed.configureTestingModule({
      imports: [
        MaterialModule,
        NoopAnimationsModule,
        FormsModule,
        BaseChartDirective
      ],
      declarations: [InventoryDashboardComponent],
      providers: [
        { provide: InventoryManagementService, useValue: inventoryServiceSpy },
        { provide: BreadcrumbService, useValue: breadcrumbServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should map KPI counts straight from the dashboard summary response', () => {
    expect(component.totalItems).toBe(128);
    expect(component.totalCategories).toBe(9);
    expect(component.totalStockUnits).toBe(15420);
    expect(component.lowStockCount).toBe(4);
    expect(component.pendingOrderCount).toBe(6);
    expect(component.activeSupplierCount).toBe(22);
  });

  it('should map low-stock alerts from lowStockAlerts.items', () => {
    expect(component.alertItems.length).toBe(1);
    expect(component.alertItems[0].itemName).toBe('Rice 25kg');
  });

  it('should build the category pie legend from itemsByCategory', () => {
    expect(component.categoryLegend.length).toBe(2);
    expect(component.categoryLegend[0].label).toBe('Food & Groceries');
    expect(component.categoryLegend[0].value).toBe(42);
  });

  it('should build the PO status chart from purchaseOrdersByStatus', () => {
    expect(component.totalPurchaseOrders).toBe(19); // 4 + 15
    expect(component.poStatusChartData.labels).toEqual(['Created', 'Received']);
  });

  it('should build the movement trend directly from stockMovementTrend', () => {
    expect(component.movementTrendData.labels).toEqual(['01', '02', '03', '04']);
    expect(component.movementInTotal).toBe(320);
    expect(component.movementOutTotal).toBe(210);
  });

  it('should map recent purchase orders including amount', () => {
    expect(component.recentPurchaseOrders.length).toBe(1);
    expect(component.recentPurchaseOrders[0].poNumber).toBe('PO-8F2A1C4D');
    expect(component.getPoItemCount(component.recentPurchaseOrders[0])).toBe(50);
    expect(component.formatAmount(component.recentPurchaseOrders[0].amount)).toBe('₹12,500');
  });

  it('should re-fetch the summary with the new period when granularity changes', () => {
    inventoryServiceSpy.getDashboardSummary.calls.reset();
    component.setGranularity('YEAR');
    expect(inventoryServiceSpy.getDashboardSummary).toHaveBeenCalledWith('YEAR', jasmine.any(String));
  });

  it('should fold stock-movement rows into IN/OUT buckets', () => {
    expect(component.movementBuckets).toEqual([
      { label: '2026-12-01', inQty: 40, outQty: 10 },
      { label: '2026-12-02', inQty: 5, outQty: 20 }
    ]);
    expect(component.movementWidgetState).toBe('ready');
  });

  it('should compute store capacity percentages, leaving stores without a max unscored', () => {
    expect(component.capacityRows[0].percent).toBe(95);
    expect(component.capacityRows[0].level).toBe('full');
    expect(component.capacityRows[1].percent).toBeNull();
  });

  it('should keep other widgets when one widget fails', () => {
    expect(component.alertsState).toBe('error');
    expect(component.totalItems).toBe(128);
    expect(component.isLoading).toBeFalse();
  });

  it('should re-fetch all dashboard data on refresh()', () => {
    inventoryServiceSpy.getDashboardSummary.calls.reset();
    component.refresh();
    expect(inventoryServiceSpy.getDashboardSummary).toHaveBeenCalledTimes(1);
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InventoryDashboardComponent } from './inventory-dashboard.component';
import { Router } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { MaterialModule } from '../../../material/material.module';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('InventoryDashboardComponent', () => {
  let component: InventoryDashboardComponent;
  let fixture: ComponentFixture<InventoryDashboardComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [
        MaterialModule,
        NoopAnimationsModule,
        BaseChartDirective
      ],
      declarations: [InventoryDashboardComponent],
      providers: [
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should calculate initial statistics correctly', () => {
    expect(component.totalItems).toBe(component.items.length);
    expect(component.totalCategories).toBe(component.categories.length);
    expect(component.totalSuppliers).toBe(component.suppliers.length);
    
    // Basmati Rice (80 * 80) + Toor Dal (30 * 110) + Cooking Oil (10 * 140) + Floor Cleaner (0 * 90) + Bedsheets (40 * 450)
    // 6400 + 3300 + 1400 + 0 + 18000 = 29100
    expect(component.totalStockValue).toBe(29100);
  });

  it('should identify low stock and out of stock items correctly', () => {
    // Items with currentStock <= minStockLevel (and > 0)
    // Toor Dal (30 <= 60), Cooking Oil (10 <= 20)
    expect(component.lowStockCount).toBe(2);
    expect(component.lowStockItems.some(i => i.name === 'Toor Dal')).toBeTrue();
    expect(component.lowStockItems.some(i => i.name === 'Cooking Oil')).toBeTrue();

    // Items with currentStock === 0
    // Floor Cleaner (0)
    expect(component.outOfStockCount).toBe(1);
    expect(component.outOfStockItems[0].name).toBe('Floor Cleaner');
  });

  it('should build chart data on init', () => {
    expect(component.stockByCategoryData).toBeDefined();
    expect(component.stockStatusData).toBeDefined();
    
    // Status data: [In Stock, Low Stock, Out of Stock]
    // In Stock: Basmati Rice (80 > 50), Bedsheets (40 > 30) = 2
    // Low Stock: 2
    // Out of Stock: 1
    expect(component.stockStatusData!.datasets[0].data).toEqual([2, 2, 1]);
  });

  it('should return correct stock status helper values', () => {
    const itemOk = component.items[0]; // Basmati Rice
    const itemLow = component.items[1]; // Toor Dal
    const itemOut = component.items[3]; // Floor Cleaner
    
    expect(component.getStockStatus(itemOk)).toBe('ok');
    expect(component.getStockStatus(itemLow)).toBe('low');
    expect(component.getStockStatus(itemOut)).toBe('out');
    
    expect(component.getStockStatusText(itemOut)).toBe('Out of Stock');
  });

  it('should return sorted recent purchase orders', () => {
    const recent = component.recentPurchaseOrders;
    expect(recent.length).toBeLessThanOrEqual(5);
    // 1001: 19 Dec, 1002: 18 Dec, 1003: 17 Dec
    expect(recent[0].id).toBe(1001);
    expect(recent[2].id).toBe(1003);
  });
});

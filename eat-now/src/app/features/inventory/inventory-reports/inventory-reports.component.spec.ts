import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { InventoryReportsComponent } from './inventory-reports.component';
import { ReactiveFormsModule, FormsModule, FormBuilder } from '@angular/forms';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MaterialModule } from '../../../material/material.module';

describe('InventoryReportsComponent', () => {
  let component: InventoryReportsComponent;
  let fixture: ComponentFixture<InventoryReportsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ReactiveFormsModule,
        FormsModule,
        MatSnackBarModule,
        NoopAnimationsModule,
        MaterialModule
      ],
      declarations: [InventoryReportsComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryReportsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize filter form with default values', () => {
    expect(component.filterForm).toBeDefined();
    expect(component.filterForm.get('status')?.value).toBe('');
  });

  it('should switch report types and trigger reload', fakeAsync(() => {
    const spy = spyOn(component, 'loadReportData').and.callThrough();
    component.onReportTypeChange('movement');
    expect(component.selectedReportType).toBe('movement');
    tick(501); // Wait for simulate API call (setTimeout 500ms)
    expect(spy).toHaveBeenCalled();
    expect(component.movementDataSource.data.length).toBeGreaterThan(0);
  }));

  it('should load stock report data by default', fakeAsync(() => {
    // ngOnInit's simulated load ran outside this fakeAsync zone, so trigger it again here.
    expect(component.selectedReportType).toBe('stock');
    component.loadReportData();
    tick(501);
    expect(component.stockDataSource.data.length).toBeGreaterThan(0);
    expect(component.summaryData.totalItems).toBe(component.stockDataSource.data.length);
  }));

  it('should filter stock data for low stock alerts', fakeAsync(() => {
    component.onReportTypeChange('lowstock');
    tick(501);
    expect(component.stockDataSource.data.every(item => 
      item.status === 'Low Stock' || item.status === 'Out of Stock'
    )).toBeTrue();
  }));

  it('should load category report data', fakeAsync(() => {
    component.onReportTypeChange('category');
    tick(501);
    expect(component.categoryDataSource.data.length).toBeGreaterThan(0);
    expect(component.categoryDataSource.data[0].categoryName).toBe('Food & Groceries');
  }));

  it('should load supplier report data', fakeAsync(() => {
    component.onReportTypeChange('supplier');
    tick(501);
    expect(component.supplierDataSource.data.length).toBeGreaterThan(0);
    expect(component.supplierDataSource.data[0].supplierName).toBe('ABC Suppliers');
  }));

  it('should load consumption report data', fakeAsync(() => {
    component.onReportTypeChange('consumption');
    tick(501);
    expect(component.consumptionDataSource.data.length).toBeGreaterThan(0);
  }));

  it('should reset filters on resetFilters()', () => {
    component.filterForm.patchValue({ status: 'Low Stock' });
    component.resetFilters();
    expect(component.filterForm.get('status')?.value).toBe('');
  });

  it('should return correct status classes', () => {
    expect(component.getStatusClass('In Stock')).toBe('status-success');
    expect(component.getStatusClass('Low Stock')).toBe('status-warning');
    expect(component.getStatusClass('Out of Stock')).toBe('status-danger');
    expect(component.getStatusClass('Cancelled')).toBe('status-danger');
  });

  it('should return correct movement type classes', () => {
    expect(component.getMovementTypeClass('IN')).toBe('movement-in');
    expect(component.getMovementTypeClass('OUT')).toBe('movement-out');
    expect(component.getMovementTypeClass('TRANSFER')).toBe('movement-transfer');
  });
});

import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { InventoryPurchaseOrdersComponent, PurchaseOrder } from './inventory-purchase-orders.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('InventoryPurchaseOrdersComponent', () => {
  let component: InventoryPurchaseOrdersComponent;
  let fixture: ComponentFixture<InventoryPurchaseOrdersComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  const mockOrders: PurchaseOrder[] = [
    {
      id: '1',
      orderNumber: 'PO-001',
      supplierId: 's1',
      status: 'Pending',
      orderDate: new Date(),
      expectedDate: new Date(),
      items: [],
      totalAmount: 1000
    },
    {
      id: '2',
      orderNumber: 'PO-002',
      supplierId: 's2',
      status: 'Received',
      orderDate: new Date(),
      expectedDate: new Date(),
      items: [],
      totalAmount: 2000
    }
  ];

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    await TestBed.configureTestingModule({
      imports: [
        MatDialogModule,
        NoopAnimationsModule
      ],
      declarations: [InventoryPurchaseOrdersComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryPurchaseOrdersComponent);
    component = fixture.componentInstance;
    
    // Manual seed
    (component as any).allOrders = [...mockOrders];
    component.suppliers = [{ id: 's1', name: 'Supplier A' }, { id: 's2', name: 'Supplier B' }];
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with paged orders', () => {
    expect(component.pagedOrders.length).toBe(2);
    expect(component.pagedOrders[0].orderNumber).toBe('PO-001');
  });

  it('should filter by status', () => {
    component.onSelectStatusChange('Received');
    expect(component.filteredOrders.length).toBe(1);
    expect(component.filteredOrders[0].status).toBe('Received');
  });

  it('should cycle through filters on onFilter()', () => {
    // Order: All -> Draft -> Pending -> Approved -> Ordered -> Received -> Cancelled
    component.onFilter(); // All -> Draft (expecting 0)
    expect(component.selectedStatusFilter).toBe('Draft');
    expect(component.filteredOrders.length).toBe(0);
    
    component.onFilter(); // Draft -> Pending
    expect(component.selectedStatusFilter).toBe('Pending');
    expect(component.filteredOrders.length).toBe(1);
  });

  it('should reset filters on onReset()', () => {
    component.selectedStatusFilter = 'Received';
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.currentPage).toBe(1);
  });

  it('should handle pagination', () => {
    component.pageSize = 1;
    (component as any).applyAllFilters();
    
    expect(component.totalPages).toBe(2);
    expect(component.pagedOrders.length).toBe(1);
    
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(component.pagedOrders[0].orderNumber).toBe('PO-002');
  });

  it('should get supplier name', () => {
    expect(component.getSupplierName('s1')).toBe('Supplier A');
    expect(component.getSupplierName('unknown')).toBeUndefined();
  });

  it('should open modal to add order', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of({ orderNumber: 'PO-003', status: 'Pending', totalAmount: 500 }));
    dialogSpy.open.and.returnValue(dialogRefSpy);

    component.onAddNewOrder();

    expect(dialogSpy.open).toHaveBeenCalled();
    expect((component as any).allOrders.length).toBe(3);
  });

  it('should delete order after confirmation', () => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    
    component.onDeleteOrder(mockOrders[0]);

    expect(confirmSpy.confirmDelete).toHaveBeenCalled();
    expect((component as any).allOrders.length).toBe(1);
  });
});

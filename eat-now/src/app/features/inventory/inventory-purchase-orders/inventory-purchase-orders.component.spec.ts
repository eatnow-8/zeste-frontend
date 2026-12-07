import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  InventoryPurchaseOrdersComponent,
  PurchaseOrder,
  PurchaseOrderStatus,
  staffPoTargets
} from './inventory-purchase-orders.component';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { InventoryPurchaseOrdersModalComponent } from '../inventory-purchase-orders-modal/inventory-purchase-orders-modal.component';
import { SearchFilterDialogComponent } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('InventoryPurchaseOrdersComponent', () => {
  let component: InventoryPurchaseOrdersComponent;
  let fixture: ComponentFixture<InventoryPurchaseOrdersComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;
  let inventorySpy: jasmine.SpyObj<InventoryManagementService>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  const mockOrders: PurchaseOrder[] = [
    { id: '1', poNumber: 'PO-001', vendorId: 's1', vendorName: 'Supplier A', status: 'CREATED', items: [], amount: 1000 },
    { id: '2', poNumber: 'PO-002', vendorId: 's2', vendorName: 'Supplier B', status: 'RECEIVED', items: [], amount: 2000 }
  ];

  const pageResponse = (orders: PurchaseOrder[], totalCount = orders.length) =>
    of({ success: true, message: '', responseObject: orders, totalCount });

  function dialogRefReturning(result: unknown): MatDialogRef<unknown> {
    const ref = jasmine.createSpyObj<MatDialogRef<unknown>>('MatDialogRef', ['afterClosed']);
    ref.afterClosed.and.returnValue(of(result));
    return ref;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirm', 'confirmDelete']);
    inventorySpy = jasmine.createSpyObj('InventoryManagementService', [
      'getAllPurchaseOrders', 'searchPurchaseOrders', 'approveFulfillmentRequest'
    ]);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    inventorySpy.getAllPurchaseOrders.and.returnValue(pageResponse(mockOrders));
    inventorySpy.searchPurchaseOrders.and.returnValue(pageResponse([mockOrders[1]]));

    await TestBed.configureTestingModule({
      imports: [MatDialogModule, NoopAnimationsModule, FormsModule],
      declarations: [InventoryPurchaseOrdersComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: InventoryManagementService, useValue: inventorySpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryPurchaseOrdersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set breadcrumbs and load the first page on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(inventorySpy.getAllPurchaseOrders).toHaveBeenCalledWith(0, 10);
    expect(component.orders.length).toBe(2);
    expect(component.orders[0].poNumber).toBe('PO-001');
    expect(component.totalCount).toBe(2);
    expect(component.isLoading).toBeFalse();
  });

  it('should not replace orders when the response is not successful', () => {
    inventorySpy.getAllPurchaseOrders.and.returnValue(of({ success: false, message: 'err' }));
    component.loadOrders();
    expect(component.orders.length).toBe(2);
    expect(component.isLoading).toBeFalse();
  });

  it('should search by status criteria when a status filter is selected', () => {
    component.onSelectStatusChange('RECEIVED');
    expect(component.selectedStatusFilter).toBe('RECEIVED');
    expect(component.currentPage).toBe(0);
    expect(inventorySpy.searchPurchaseOrders).toHaveBeenCalledWith(
      [{ field: 'status', operator: 'EQUALS', value: 'RECEIVED' }], 0, 10
    );
    expect(component.orders.length).toBe(1);
    expect(component.orders[0].status).toBe('RECEIVED');
  });

  it('should search by poNumber when search text changes', () => {
    component.onSearchChange(' PO-002 ');
    expect(inventorySpy.searchPurchaseOrders).toHaveBeenCalledWith(
      [{ field: 'poNumber', operator: 'LIKE', value: 'PO-002' }], 0, 10
    );
  });

  it('should apply the status chosen in the filter dialog', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning({ status: 'RECEIVED' }));
    component.onFilter();
    expect(dialogSpy.open).toHaveBeenCalledWith(SearchFilterDialogComponent, jasmine.any(Object));
    expect(component.selectedStatusFilter).toBe('RECEIVED');
  });

  it('should leave the filter unchanged when the filter dialog is dismissed', () => {
    component.selectedStatusFilter = 'APPROVED';
    dialogSpy.open.and.returnValue(dialogRefReturning(null));
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('APPROVED');
  });

  it('should reset filters on onReset()', () => {
    component.selectedStatusFilter = 'RECEIVED';
    component.searchText = 'abc';
    component.pageSize = 25;
    component.currentPage = 3;
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.searchText).toBe('');
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(0);
  });

  it('should handle server-side pagination', () => {
    inventorySpy.getAllPurchaseOrders.and.returnValue(pageResponse([mockOrders[0]], 2));
    component.onPageSizeChange(1);
    expect(component.totalPages).toBe(2);
    expect(component.showingFrom).toBe(1);
    expect(component.showingTo).toBe(1);

    inventorySpy.getAllPurchaseOrders.and.returnValue(pageResponse([mockOrders[1]], 2));
    component.nextPage();
    expect(component.currentPage).toBe(1);
    expect(component.currentPageDisplay).toBe(2);
    expect(inventorySpy.getAllPurchaseOrders).toHaveBeenCalledWith(1, 1);
    expect(component.orders[0].poNumber).toBe('PO-002');

    component.nextPage(); // already on last page
    expect(component.currentPage).toBe(1);

    component.prevPage();
    expect(component.currentPage).toBe(0);
  });

  it('goToPage should ignore out-of-range pages', () => {
    component.goToPage(5);
    expect(component.currentPage).toBe(0);
  });

  it('should allow edit only for non-terminal orders', () => {
    expect(component.canEdit(mockOrders[0])).toBeTrue();
    expect(component.canEdit(mockOrders[1])).toBeFalse();
  });

  it('should allow partial-fulfillment requests only from CREATED or APPROVED', () => {
    const withStatus = (status: PurchaseOrderStatus): PurchaseOrder => ({ ...mockOrders[0], status });
    expect(component.canRequestPartial(withStatus('CREATED'))).toBeTrue();
    expect(component.canRequestPartial(withStatus('APPROVED'))).toBeTrue();
    expect(component.canRequestPartial(withStatus('SHIPPED'))).toBeFalse();
  });

  it('staffPoTargets should mirror the backend transitions', () => {
    expect(staffPoTargets('CREATED')).toEqual(['APPROVED', 'RECEIVED', 'REJECTED', 'CANCELLED']);
    expect(staffPoTargets('SHIPPED')).toEqual(['RECEIVED', 'CANCELLED']);
    expect(staffPoTargets('RECEIVED')).toEqual([]);
  });

  it('should map statuses to CSS classes', () => {
    expect(component.getStatusClass('APPROVED')).toBe('status-available');
    expect(component.getStatusClass('CANCELLED')).toBe('status-maintenance');
    expect(component.getStatusClass('CREATED')).toBe('status-occupied');
  });

  it('should open the create modal and reload when saved', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(true));
    inventorySpy.getAllPurchaseOrders.calls.reset();

    component.onAddNewOrder();

    expect(dialogSpy.open).toHaveBeenCalledWith(InventoryPurchaseOrdersModalComponent, jasmine.objectContaining({
      data: { order: null, mode: 'create' }
    }));
    expect(inventorySpy.getAllPurchaseOrders).toHaveBeenCalledTimes(1);
  });

  it('should not reload when the create modal is cancelled', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(false));
    inventorySpy.getAllPurchaseOrders.calls.reset();
    component.onAddNewOrder();
    expect(inventorySpy.getAllPurchaseOrders).not.toHaveBeenCalled();
  });

  it('should open the update modal with a copy of the order', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(false));
    component.onEditOrder(mockOrders[0]);
    const config = dialogSpy.open.calls.mostRecent().args[1] as { data: { order: PurchaseOrder; mode: string } };
    expect(config.data.mode).toBe('update');
    expect(config.data.order).toEqual(mockOrders[0]);
    expect(config.data.order).not.toBe(mockOrders[0]);
  });

  it('should open the partial modal for partial fulfillment', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(false));
    component.onRequestPartialFulfillment(mockOrders[0]);
    const config = dialogSpy.open.calls.mostRecent().args[1] as { data: { mode: string } };
    expect(config.data.mode).toBe('partial');
  });

  it('should approve fulfillment after confirmation and reload', () => {
    confirmSpy.confirm.and.returnValue(of(true));
    inventorySpy.approveFulfillmentRequest.and.returnValue(of({ success: true, message: 'Approved' }));
    inventorySpy.getAllPurchaseOrders.calls.reset();

    component.onApproveFulfillment(mockOrders[0]);

    expect(inventorySpy.approveFulfillmentRequest).toHaveBeenCalledWith('1');
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Approved', 'SUCCESS');
    expect(inventorySpy.getAllPurchaseOrders).toHaveBeenCalledTimes(1);
  });

  it('should show the server message when approval fails', () => {
    confirmSpy.confirm.and.returnValue(of(true));
    inventorySpy.approveFulfillmentRequest.and.returnValue(of({ success: false, message: 'Not allowed' }));
    component.onApproveFulfillment(mockOrders[0]);
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Not allowed', 'ERROR');
  });

  it('should not approve fulfillment when confirmation is declined', () => {
    confirmSpy.confirm.and.returnValue(of(false));
    component.onApproveFulfillment(mockOrders[0]);
    expect(inventorySpy.approveFulfillmentRequest).not.toHaveBeenCalled();
  });
});

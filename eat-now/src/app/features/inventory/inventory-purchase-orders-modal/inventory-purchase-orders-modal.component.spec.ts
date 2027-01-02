import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { InventoryModule } from '../inventory.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';

import { InventoryPurchaseOrdersModalComponent } from './inventory-purchase-orders-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PurchaseOrder } from '../inventory-purchase-orders/inventory-purchase-orders.component';

describe('InventoryPurchaseOrdersModalComponent', () => {
  let component: InventoryPurchaseOrdersModalComponent;
  let fixture: ComponentFixture<InventoryPurchaseOrdersModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<InventoryPurchaseOrdersModalComponent>>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let inventorySpy: jasmine.SpyObj<InventoryManagementService>;

  async function setup(data: { order: PurchaseOrder | null; mode: 'create' | 'update' | 'partial' }): Promise<void> {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    inventorySpy = jasmine.createSpyObj('InventoryManagementService', [
      'getAllItems', 'getAllWarehouses', 'searchVendorMappings', 'inquiryPurchaseOrder', 'createPurchaseOrder', 'updatePurchaseOrder'
    ]);
    inventorySpy.getAllItems.and.returnValue(of({ success: true, responseObject: [{ id: 'i1', itemName: 'Rice' }] } as any));
    inventorySpy.getAllWarehouses.and.returnValue(of({ success: true, responseObject: [{ id: 'w1', warehouseName: 'Main' }] } as any));

    await TestBed.configureTestingModule({
      // The declaring module supplies the template's Material form controls (mat-select etc.).
      imports: [InventoryModule, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: InventoryManagementService, useValue: inventorySpy },
        { provide: ApiService, useValue: apiSpy },
        provideRouter([])
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryPurchaseOrdersModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  describe('create mode', () => {
    beforeEach(async () => setup({ order: null, mode: 'create' }));

    it('should create and load item and warehouse dropdowns', () => {
      expect(component).toBeTruthy();
      expect(component.title).toBe('Create Purchase Order');
      expect(component.items).toEqual([{ id: 'i1', label: 'Rice' }]);
      expect(component.warehouses).toEqual([{ id: 'w1', label: 'Main' }]);
      expect(component.isLoadingDropdowns).toBeFalse();
      expect(component.getItemLabel('i1')).toBe('Rice');
      expect(component.getWarehouseLabel('unknown')).toBe('Unknown store');
    });

    it('should add a line and merge quantities for the same item and warehouse', () => {
      component.createForm.selectedItemId = 'i1';
      component.createForm.selectedWarehouseId = 'w1';
      component.createForm.ordQty = 2;
      component.addCreateItem();
      component.createForm.selectedItemId = 'i1';
      component.createForm.selectedWarehouseId = 'w1';
      component.createForm.ordQty = 3;
      component.addCreateItem();

      expect(component.createItems.length).toBe(1);
      expect(component.createItems[0].ordQty).toBe(5);
      expect(component.createForm.selectedItemId).toBe('');

      component.removeCreateItem(0);
      expect(component.createItems).toEqual([]);
    });

    it('should take the only mapped vendor, and ask when there are several', () => {
      component.createForm.selectedItemId = 'i1';
      component.createForm.selectedWarehouseId = 'w1';
      inventorySpy.searchVendorMappings.and.returnValue(of({ success: true, responseObject: [{ vendorId: 'v1', vendorName: 'A' }] } as any));
      component.onLinePicked();
      expect(component.createForm.selectedVendorId).toBe('v1');

      inventorySpy.searchVendorMappings.and.returnValue(of({ success: true, responseObject: [{ vendorId: 'v1' }, { vendorId: 'v2' }] } as any));
      component.onLinePicked();
      expect(component.canAddLine).toBeFalse();
    });

    it('should refuse to save without any line', () => {
      component.onSave();
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Add at least one item.', 'WARN');
      expect(inventorySpy.createPurchaseOrder).not.toHaveBeenCalled();
      expect(component.isSaving).toBeFalse();
    });

    it('should create the order (amount only when positive) and close with true', () => {
      inventorySpy.createPurchaseOrder.and.returnValue(of({ success: true, message: 'Created' } as any));
      component.createItems = [{ warehouseId: 'w1', vendorId: '', itemId: 'i1', ordQty: 2 }];
      component.createForm.narration = '  monthly  ';
      component.createForm.amount = 0;
      component.onSave();

      expect(inventorySpy.createPurchaseOrder).toHaveBeenCalledWith({
        narration: 'monthly',
        items: [{ warehouseId: 'w1', vendorId: '', itemId: 'i1', ordQty: 2 }]
      } as any);
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Created', 'SUCCESS');
      expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
    });

    it('should close with false on cancel', () => {
      component.onCancel();
      expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
    });
  });

  describe('partial mode', () => {
    it('should prefill received quantities from the ordered quantities', async () => {
      await setup({
        mode: 'partial',
        order: { id: 'po1', status: 'APPROVED', remarks: 'r', items: [{ itemId: 'i1', itemName: 'Rice', orderedQty: 4 }] } as unknown as PurchaseOrder
      });
      expect(component.title).toBe('Request Partial Fulfillment');
      expect(component.partialForm.items).toEqual([{ itemId: 'i1', itemName: 'Rice', orderedQty: 4, receivedQty: 4 }]);
      expect(inventorySpy.getAllItems).not.toHaveBeenCalled();
    });
  });
});

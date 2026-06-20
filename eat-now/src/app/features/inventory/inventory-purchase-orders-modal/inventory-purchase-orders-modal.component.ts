import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PurchaseOrder, PurchaseOrderStatus } from '../inventory-purchase-orders/inventory-purchase-orders.component';

interface DropdownOption { id: string; label: string; }

@Component({
  selector: 'app-inventory-purchase-orders-modal',
  templateUrl: './inventory-purchase-orders-modal.component.html',
  styleUrls: ['./inventory-purchase-orders-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryPurchaseOrdersModalComponent implements OnInit {
  mode: 'create' | 'update' | 'partial';
  isSaving = false;
  isLoadingDropdowns = false;

  items: DropdownOption[] = [];
  warehouses: DropdownOption[] = [];

  // For create mode
  createForm = {
    selectedItemId: '',
    selectedWarehouseId: '',
    selectedVendorId: '',
    ordQty: 1,
    amount: null as number | null,
    narration: ''
  };
  createItems: { warehouseId: string; vendorId: string; itemId: string; ordQty: number }[] = [];

  // For update mode
  updateForm = {
    status: '' as PurchaseOrderStatus | '',
    remarks: ''
  };

  // For partial fulfillment mode
  partialForm = {
    remarks: '',
    items: [] as { itemId: string; receivedQty: number; itemName?: string; orderedQty?: number }[]
  };

  readonly statusOptions: PurchaseOrderStatus[] = ['CREATED', 'SHIPPED', 'RECEIVED', 'PARTIALLY_ACCEPTED', 'CANCELLED'];

  constructor(
    public dialogRef: MatDialogRef<InventoryPurchaseOrdersModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { order: PurchaseOrder | null; mode: 'create' | 'update' | 'partial' },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.mode = data.mode;
    if (this.mode === 'update' && data.order) {
      this.updateForm.status = data.order.status;
      this.updateForm.remarks = data.order.remarks || '';
    }
    if (this.mode === 'partial' && data.order) {
      this.partialForm.remarks = data.order.remarks || '';
      this.partialForm.items = (data.order.items || []).map(i => ({
        itemId: i.itemId,
        itemName: i.itemName,
        orderedQty: i.orderedQty,
        receivedQty: i.orderedQty || 0
      }));
    }
  }

  get title(): string {
    if (this.mode === 'create') return 'Create Purchase Order';
    if (this.mode === 'partial') return 'Request Partial Fulfillment';
    return 'Update Purchase Order';
  }

  ngOnInit(): void {
    if (this.mode !== 'create') return;
    this.isLoadingDropdowns = true;
    let loaded = 0;
    const checkDone = () => { if (++loaded === 2) { this.isLoadingDropdowns = false; this.cdr.markForCheck(); } };

    this.inventoryService.getAllItems(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) this.items = (res.responseObject || []).map((i: any) => ({ id: i.id, label: i.itemName }));
        checkDone();
      },
      error: () => checkDone()
    });

    this.inventoryService.getAllWarehouses(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) this.warehouses = (res.responseObject || []).map((w: any) => ({ id: w.id, label: w.warehouseName }));
        checkDone();
      },
      error: () => checkDone()
    });
  }

  getItemLabel(id: string): string { return this.items.find(i => i.id === id)?.label || id; }
  getWarehouseLabel(id: string): string { return this.warehouses.find(w => w.id === id)?.label || id; }

  addCreateItem(): void {
    if (!this.createForm.selectedItemId || !this.createForm.selectedWarehouseId || this.createForm.ordQty <= 0) return;
    const existing = this.createItems.findIndex(
      i => i.itemId === this.createForm.selectedItemId && i.warehouseId === this.createForm.selectedWarehouseId
    );
    if (existing >= 0) {
      this.createItems[existing].ordQty += this.createForm.ordQty;
    } else {
      this.createItems.push({
        warehouseId: this.createForm.selectedWarehouseId,
        vendorId: this.createForm.selectedVendorId,
        itemId: this.createForm.selectedItemId,
        ordQty: this.createForm.ordQty
      });
    }
    this.createForm.selectedItemId = '';
    this.createForm.selectedWarehouseId = '';
    this.createForm.ordQty = 1;
    this.cdr.markForCheck();
  }

  removeCreateItem(index: number): void { this.createItems.splice(index, 1); this.cdr.markForCheck(); }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    this.isSaving = true;

    if (this.mode === 'create') {
      if (this.createItems.length === 0) {
        this.apiService.openSnackBar('Add at least one item.', 'WARN');
        this.isSaving = false;
        return;
      }
      const payload = {
        amount: Number(this.createForm.amount || 0),
        narration: this.createForm.narration.trim(),
        items: this.createItems
      };
      this.inventoryService.createPurchaseOrder(payload).subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || 'Purchase order created.', 'SUCCESS');
            this.dialogRef.close(true);
          }
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });

    } else if (this.mode === 'update') {
      if (!this.updateForm.status) {
        this.apiService.openSnackBar('Please select a status.', 'WARN');
        this.isSaving = false;
        return;
      }
      this.inventoryService.updatePurchaseOrder({
        id: this.data.order!.id,
        status: this.updateForm.status,
        remarks: this.updateForm.remarks
      }).subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || 'Purchase order updated.', 'SUCCESS');
            this.dialogRef.close(true);
          }
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });

    } else if (this.mode === 'partial') {
      const payload = {
        id: this.data.order!.id,
        remarks: this.partialForm.remarks,
        items: this.partialForm.items.map(i => ({ itemId: i.itemId, receivedQty: i.receivedQty }))
      };
      this.inventoryService.requestPartialFulfillment(payload).subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || 'Partial fulfillment requested.', 'SUCCESS');
            this.dialogRef.close(true);
          }
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });
    }
  }
}

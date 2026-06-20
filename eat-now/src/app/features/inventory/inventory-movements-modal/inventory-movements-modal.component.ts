import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';

interface DropdownOption {
  id: string;
  label: string;
  itemTypeId?: string;
  itemTypeName?: string;
  tenantId?: string;
}

@Component({
  selector: 'app-inventory-movements-modal',
  templateUrl: './inventory-movements-modal.component.html',
  styleUrls: ['./inventory-movements-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryMovementsModalComponent implements OnInit {
  isSaving = false;
  isLoadingDropdowns = false;
  isLoadingDetail = false;
  movementDetail: any = null;

  items: DropdownOption[] = [];
  warehouses: DropdownOption[] = [];

  form = {
    type: 'OUT' as 'IN' | 'OUT' | 'TRANSFER',
    referenceId: '',
    remarks: '',
    amount: null as number | null,
    narration: '',
    selectedToWarehouseId: ''
  };

  itemForm = {
    selectedItemId: '',
    selectedWarehouseId: '',
    selectedQty: 1
  };

  movementItems: { warehouseId: string; itemId: string; quantity: number }[] = [];

  tempBatches: { batchId: string; quantity: number }[] = [];
  tempBatchId = '';
  tempBatchQty: number | null = null;

  addTempBatch(): void {
    if (!this.tempBatchId.trim() || !this.tempBatchQty || this.tempBatchQty <= 0) return;
    const qty = Number(this.tempBatchQty);
    const existingIndex = this.tempBatches.findIndex(b => b.batchId.trim() === this.tempBatchId.trim());
    if (existingIndex >= 0) {
      this.tempBatches[existingIndex].quantity += qty;
    } else {
      this.tempBatches.push({
        batchId: this.tempBatchId.trim(),
        quantity: qty
      });
    }
    this.tempBatchId = '';
    this.tempBatchQty = null;

    // Automatically update selectedQty to the sum of tempBatches
    this.itemForm.selectedQty = this.tempBatches.reduce((sum, b) => sum + b.quantity, 0);
    this.cdr.markForCheck();
  }

  removeTempBatch(index: number): void {
    this.tempBatches.splice(index, 1);
    this.itemForm.selectedQty = this.tempBatches.length > 0 ? this.tempBatches.reduce((sum, b) => sum + b.quantity, 0) : 1;
    this.cdr.markForCheck();
  }

  addMovementItem(): void {
    if (!this.itemForm.selectedItemId || !this.itemForm.selectedWarehouseId || this.itemForm.selectedQty <= 0) return;
    const existing = this.movementItems.findIndex(
      i => i.itemId === this.itemForm.selectedItemId && i.warehouseId === this.itemForm.selectedWarehouseId
    );
    if (existing >= 0) {
      this.movementItems[existing].quantity += this.itemForm.selectedQty;
    } else {
      this.movementItems.push({
        warehouseId: this.itemForm.selectedWarehouseId,
        itemId: this.itemForm.selectedItemId,
        quantity: this.itemForm.selectedQty
      });
    }
    this.itemForm.selectedItemId = '';
    this.itemForm.selectedWarehouseId = '';
    this.itemForm.selectedQty = 1;
    this.cdr.markForCheck();
  }

  removeMovementItem(index: number): void {
    this.movementItems.splice(index, 1);
    this.cdr.markForCheck();
  }

  constructor(
    public dialogRef: MatDialogRef<InventoryMovementsModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (this.data?.viewMode) {
      this.loadDetail(this.data.movement?.id);
      return;
    }

    this.isLoadingDropdowns = true;
    let loaded = 0;
    const checkDone = () => { if (++loaded === 2) { this.isLoadingDropdowns = false; this.cdr.markForCheck(); } };

    this.inventoryService.getAllItems(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.items = (res.responseObject || []).map((i: any) => ({
            id: i.id,
            label: i.itemName,
            itemTypeId: i.itemTypeId,
            itemTypeName: i.itemTypeName,
            tenantId: i.tenantId
          }));
        }
        checkDone();
      },
      error: () => checkDone()
    });

    this.inventoryService.getAllWarehouses(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.warehouses = (res.responseObject || []).map((w: any) => ({
            id: w.id,
            label: w.warehouseName
          }));
        }
        checkDone();
      },
      error: () => checkDone()
    });
  }

  private loadDetail(id: string): void {
    if (!id) return;
    this.isLoadingDetail = true;
    this.cdr.markForCheck();
    this.inventoryService.inquiryStockMovement(id).subscribe({
      next: (res: any) => {
        if (res?.success) this.movementDetail = res.responseObject;
        this.isLoadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoadingDetail = false; this.cdr.markForCheck(); }
    });
  }

  getItemLabel(id: string): string { return this.items.find(i => i.id === id)?.label || id; }
  getWarehouseLabel(id: string): string { return this.warehouses.find(w => w.id === id)?.label || id; }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (this.movementItems.length === 0) {
      this.apiService.openSnackBar('Please add at least one item.', 'WARN');
      return;
    }
    if (this.form.type === 'TRANSFER') {
      if (!this.form.selectedToWarehouseId) {
        this.apiService.openSnackBar('Please select To Warehouse for Transfer.', 'WARN');
        return;
      }
      const hasSameWarehouse = this.movementItems.some(item => item.warehouseId === this.form.selectedToWarehouseId);
      if (hasSameWarehouse) {
        this.apiService.openSnackBar('From and To Warehouse cannot be the same.', 'WARN');
        return;
      }
    }

    this.isSaving = true;

    const payload: any = {
      type: this.form.type,
      amount: Number(this.form.amount || 0),
      narration: this.form.narration.trim(),
      referenceId: this.form.referenceId.trim(),
      remarks: this.form.remarks.trim(),
      items: this.movementItems.map(item => ({
        itemId: item.itemId,
        warehouseId: item.warehouseId,
        quantity: Number(item.quantity)
      })),
      selectedBatchIds: this.tempBatches.map(b => b.batchId)
    };

    if (this.form.type === 'TRANSFER') {
      payload.toWarehouseId = this.form.selectedToWarehouseId;
      const toWarehouse = this.warehouses.find(w => w.id === this.form.selectedToWarehouseId);
      payload.toWarehouseName = toWarehouse?.label || '';
    }

    const firstItem = this.items.find(i => i.id === this.movementItems[0]?.itemId);
    if (firstItem?.tenantId) {
      payload.tenantId = firstItem.tenantId;
    }

    this.inventoryService.moveStock(payload).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Stock moved successfully.', 'SUCCESS');
          this.dialogRef.close(true);
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

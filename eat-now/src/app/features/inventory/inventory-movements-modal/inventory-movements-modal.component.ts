import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';

interface DropdownOption { id: string; label: string; }
interface MovementItem { itemId: string; warehouseId: string; quantity: number; }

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
    type: 'OUT' as 'IN' | 'OUT',
    remarks: '',
    selectedItemId: '',
    selectedWarehouseId: '',
    selectedQty: 1
  };

  movementItems: MovementItem[] = [];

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

  addItem(): void {
    if (!this.form.selectedItemId || !this.form.selectedWarehouseId || this.form.selectedQty <= 0) return;
    const existing = this.movementItems.findIndex(
      m => m.itemId === this.form.selectedItemId && m.warehouseId === this.form.selectedWarehouseId
    );
    if (existing >= 0) {
      this.movementItems[existing].quantity += this.form.selectedQty;
    } else {
      this.movementItems.push({
        itemId: this.form.selectedItemId,
        warehouseId: this.form.selectedWarehouseId,
        quantity: this.form.selectedQty
      });
    }
    this.form.selectedItemId = '';
    this.form.selectedWarehouseId = '';
    this.form.selectedQty = 1;
    this.cdr.markForCheck();
  }

  removeItem(index: number): void { this.movementItems.splice(index, 1); this.cdr.markForCheck(); }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (this.movementItems.length === 0) {
      this.apiService.openSnackBar('Add at least one item to move.', 'WARN');
      return;
    }
    this.isSaving = true;

    const payload = {
      type: this.form.type,
      remarks: this.form.remarks.trim(),
      items: this.movementItems
    };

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

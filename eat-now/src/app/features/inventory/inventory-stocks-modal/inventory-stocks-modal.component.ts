import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryStock } from '../inventory-stocks/inventory-stocks.component';

interface DropdownOption { id: string; label: string; }

@Component({
  selector: 'app-inventory-stocks-modal',
  templateUrl: './inventory-stocks-modal.component.html',
  styleUrls: ['./inventory-stocks-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryStocksModalComponent implements OnInit {
  isEditMode: boolean;
  isSaving = false;
  isLoadingDropdowns = false;

  items: DropdownOption[] = [];
  warehouses: DropdownOption[] = [];

  form = {
    itemId: '',
    warehouseId: '',
    availableQty: 0,
    reservedQty: 0,
    damagedQty: 0,
    rtoQty: 0,
    minCapacity: 0,
    maxCapacity: 0
  };

  constructor(
    public dialogRef: MatDialogRef<InventoryStocksModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { stock: InventoryStock | null },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.isEditMode = !!data?.stock?.id;
    if (data?.stock) {
      const s = data.stock;
      this.form = {
        itemId: s.itemId,
        warehouseId: s.warehouseId,
        availableQty: s.availableQty,
        reservedQty: s.reservedQty,
        damagedQty: s.damagedQty,
        rtoQty: s.rtoQty,
        minCapacity: s.minCapacity,
        maxCapacity: s.maxCapacity
      };
    }
  }

  ngOnInit(): void {
    this.isLoadingDropdowns = true;
    let loaded = 0;
    const checkDone = () => { if (++loaded === 2) { this.isLoadingDropdowns = false; this.cdr.markForCheck(); } };

    this.inventoryService.getAllItems(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.items = (res.responseObject || []).map((i: any) => ({ id: i.id, label: i.itemName }));
        }
        checkDone();
      },
      error: () => checkDone()
    });

    this.inventoryService.getAllWarehouses(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.warehouses = (res.responseObject || []).map((w: any) => ({ id: w.id, label: w.warehouseName }));
        }
        checkDone();
      },
      error: () => checkDone()
    });
  }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (!this.form.itemId || !this.form.warehouseId) {
      this.apiService.openSnackBar('Please select an item and warehouse.', 'WARN');
      return;
    }
    this.isSaving = true;

    const payload: any = { ...this.form };
    if (this.isEditMode && this.data.stock?.id) {
      payload.id = this.data.stock.id;
      delete payload.itemId;
      delete payload.warehouseId;
    }

    const obs = this.isEditMode
      ? this.inventoryService.updateStock(payload)
      : this.inventoryService.createStock(payload);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Stock updated.' : 'Stock created.'), 'SUCCESS');
          this.dialogRef.close(true);
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

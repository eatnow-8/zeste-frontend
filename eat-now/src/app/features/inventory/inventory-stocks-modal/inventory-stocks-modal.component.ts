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
  isLoadingDetail = false;
  stockDetail: any = null;

  items: DropdownOption[] = [];
  warehouses: DropdownOption[] = [];

  form: {
    itemId: string;
    warehouseId: string;
    availableQty: number | null;
    reservedQty: number | null;
    damagedQty: number | null;
    rtoQty: number | null;
    minCapacity: number | null;
    maxCapacity: number | null;
  } = {
    itemId: '',
    warehouseId: '',
    availableQty: null,
    reservedQty: null,
    damagedQty: null,
    rtoQty: null,
    minCapacity: null,
    maxCapacity: null
  };

  constructor(
    public dialogRef: MatDialogRef<InventoryStocksModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { stock: InventoryStock | null; viewMode?: boolean },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.isEditMode = !!data?.stock?.id;
  }

  ngOnInit(): void {
    // View mode: fetch inquiry and show read-only detail
    if (this.data?.viewMode) {
      this.loadDetail(this.data.stock?.id ?? '');
      return;
    }

    // Edit + Create mode: load dropdowns; also call inquiry for edit to get fresh data
    this.isLoadingDropdowns = true;
    const totalLoads = this.isEditMode ? 3 : 2;
    let loaded = 0;
    const checkDone = () => {
      if (++loaded === totalLoads) { this.isLoadingDropdowns = false; this.cdr.markForCheck(); }
    };

    if (this.isEditMode && this.data.stock?.id) {
      this.inventoryService.inquiryStock(this.data.stock.id).subscribe({
        next: (res: any) => {
          const s = res?.responseObject?.stock;
          if (s) {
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
          checkDone();
        },
        error: () => checkDone()
      });
    }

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

  private loadDetail(id: string): void {
    this.isLoadingDetail = true;
    this.cdr.markForCheck();
    this.inventoryService.inquiryStock(id).subscribe({
      next: (res: any) => {
        this.stockDetail = res?.responseObject?.stock || null;
        this.isLoadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoadingDetail = false; this.cdr.markForCheck(); }
    });
  }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (!this.form.itemId || !this.form.warehouseId) {
      this.apiService.openSnackBar('Please select an item and warehouse.', 'WARN');
      return;
    }
    this.isSaving = true;

    const payload: any = {
      ...this.form,
      availableQty: this.form.availableQty ?? 0,
      reservedQty: this.form.reservedQty ?? 0,
      damagedQty: this.form.damagedQty ?? 0,
      rtoQty: this.form.rtoQty ?? 0,
      minCapacity: this.form.minCapacity ?? 0,
      maxCapacity: this.form.maxCapacity ?? 0
    };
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

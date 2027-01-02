import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryStock } from '../inventory-stocks/inventory-stocks.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { newIdempotencyKey } from '../services/idempotency';
import { StockMovementRequest } from '../services/inventory.models';

import { trackRow } from '../../../common-library/utils/track-by';
interface DropdownOption { id: string; label: string; }

@Component({
  selector: 'app-inventory-stocks-modal',
  templateUrl: './inventory-stocks-modal.component.html',
  styleUrls: ['./inventory-stocks-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryStocksModalComponent implements OnInit {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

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

  /**
   * Edit mode: stock/update overwrites the quantities with no reason or batch trail, so quantities are not
   * edited through it. A changed available qty is recorded as an ADJUST stock movement (counted qty + reason).
   */
  private original: { availableQty: number; reservedQty: number; damagedQty: number; rtoQty: number; uom: string | null } | null = null;
  adjustReason = '';

  get availableChanged(): boolean {
    return this.isEditMode && !!this.original && this.form.availableQty !== null
      && Number(this.form.availableQty) !== this.original.availableQty;
  }

  constructor(
    public dialogRef: MatDialogRef<InventoryStocksModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { stock: InventoryStock | null; viewMode?: boolean },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private confirmService: ConfirmService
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
          const s = this.stockFrom(res);
          if (s) {
            this.original = {
              availableQty: s.availableQty ?? 0,
              reservedQty: s.reservedQty ?? 0,
              damagedQty: s.damagedQty ?? 0,
              rtoQty: s.rtoQty ?? 0,
              uom: s.uom ?? null
            };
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
        this.stockDetail = this.stockFrom(res);
        this.isLoadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoadingDetail = false; this.cdr.markForCheck(); }
    });
  }

  /** stock/inquiry returns the record as responseObject (spec); tolerate the older `{ stock }` wrapper. */
  private stockFrom(res: any): any {
    if (!res?.success || !res.responseObject) return null;
    return res.responseObject.stock ?? res.responseObject;
  }

  onCancel(): void { this.dialogRef.close(false); }

  private overMaxConfirmed = false;

  onSave(): void {
    if (this.isSaving) return;
    if (!this.form.itemId || !this.form.warehouseId) {
      this.apiService.openSnackBar('Please select an item and warehouse.', 'WARN');
      return;
    }
    if (this.form.minCapacity != null && this.form.maxCapacity != null
      && Number(this.form.minCapacity) > Number(this.form.maxCapacity)) {
      this.apiService.openSnackBar('Min capacity cannot be greater than max capacity.', 'WARN');
      return;
    }
    if (this.availableChanged) {
      if (Number(this.form.availableQty) < 0) {
        this.apiService.openSnackBar('Counted quantity cannot be negative.', 'WARN');
        return;
      }
      if (!this.adjustReason.trim()) {
        this.apiService.openSnackBar('A reason is required to change the available quantity.', 'WARN');
        return;
      }
    }
    if (this.isEditMode && !this.original) {
      this.apiService.openSnackBar('Could not load the current stock; please reopen and try again.', 'WARN');
      return;
    }
    // Over the maximum is allowed (a delivery can exceed it) but never silently.
    const max = Number(this.form.maxCapacity) || 0;
    const qty = Number(this.form.availableQty) || 0;
    if (max > 0 && qty > max && !this.overMaxConfirmed) {
      this.confirmService.confirm('Above maximum stock',
        `Available quantity ${qty} is above the maximum of ${max}. Save anyway?`,
        { confirmText: 'Save anyway', type: 'warning' }
      ).subscribe(ok => {
        if (!ok) return;
        this.overMaxConfirmed = true;
        this.onSave();
        this.overMaxConfirmed = false;
        this.cdr.markForCheck();
      });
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
    if (this.isEditMode && this.data.stock?.id && this.original) {
      payload.id = this.data.stock.id;
      delete payload.itemId;
      delete payload.warehouseId;
      // Keep the loaded quantities and uom (update overwrites every field); only min/max change here.
      payload.availableQty = this.original.availableQty;
      payload.reservedQty = this.original.reservedQty;
      payload.damagedQty = this.original.damagedQty;
      payload.rtoQty = this.original.rtoQty;
      payload.uom = this.original.uom;
    }

    const obs = this.isEditMode
      ? this.inventoryService.updateStock(payload)
      : this.inventoryService.createStock(payload);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          if (this.availableChanged) {
            this.adjustAvailable();
            return;
          }
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Stock updated.' : 'Stock created.'), 'SUCCESS');
          this.dialogRef.close(true);
        } else if (res?.message) {
          this.apiService.openSnackBar(res.message, 'ERROR');
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  /** Key reused while the same adjustment is retried, so a double submit never adjusts twice. */
  private adjustKey = { signature: '', key: '' };

  /** Stock count correction through an ADJUST movement (quantity = counted figure, remarks = reason - required). */
  private adjustAvailable(): void {
    const body: Omit<StockMovementRequest, 'idempotencyKey'> = {
      type: 'ADJUST',
      remarks: this.adjustReason.trim(),
      items: [{
        itemId: this.form.itemId,
        warehouseId: this.form.warehouseId,
        quantity: Number(this.form.availableQty)
      }]
    };
    const signature = JSON.stringify(body);
    if (signature !== this.adjustKey.signature) this.adjustKey = { signature, key: newIdempotencyKey() };
    this.inventoryService.moveStock({ ...body, idempotencyKey: this.adjustKey.key }).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar('Stock updated and quantity adjusted.', 'SUCCESS');
          this.dialogRef.close(true);
        } else if (res?.message) {
          this.apiService.openSnackBar('Limits saved, but the quantity was not adjusted: ' + res.message, 'ERROR');
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

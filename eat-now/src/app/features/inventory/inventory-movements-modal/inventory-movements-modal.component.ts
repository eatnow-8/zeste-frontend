import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable, Subject, catchError, from, map, of, switchMap } from 'rxjs';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import {
  InventoryStockRecord,
  NearestStockRequest,
  REMARKS_REQUIRED_TYPES,
  STOCK_MOVEMENT_PURPOSES,
  StockMovementLine,
  StockMovementPurpose,
  StockMovementRequest,
  StockMovementType
} from '../services/inventory.models';
import { newIdempotencyKey } from '../services/idempotency';

import { trackRow } from '../../../common-library/utils/track-by';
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
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  isSaving = false;
  isLoadingDropdowns = false;
  isLoadingDetail = false;
  movementDetail: any = null;

  items: DropdownOption[] = [];
  warehouses: DropdownOption[] = [];

  // Backend MovementType (inventorycore enums/MovementType.java). 'EXPIRY' is a UI-only alias:
  // the backend has no EXPIRY type, so an expiry write-off is sent as DAMAGE with remarks "Expired".
  form = {
    type: 'OUT' as 'IN' | 'OUT' | 'TRANSFER' | 'ADJUST' | 'DAMAGE' | 'EXPIRY',
    purpose: '',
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

  // Issue purposes accepted by the backend (StockMovementServiceImpl.PURPOSES).
  readonly purposes: StockMovementPurpose[] = STOCK_MOVEMENT_PURPOSES;

  /** ADJUST and DAMAGE need a reason (remarks) on the backend; expiry write-off fills it automatically. */
  get reasonRequired(): boolean {
    return REMARKS_REQUIRED_TYPES.includes(this.form.type as StockMovementType);
  }

  private readonly destroyRef = inject(DestroyRef);

  /**
   * One idempotencyKey per submitted movement: a retry of the identical payload (double click,
   * network retry) reuses the key so the backend never moves stock twice; any change gets a new key.
   */
  private idempotency = { signature: '', key: '' };

  // ── Nearest store suggestion (stock/nearest-inventory-stock) for issuing stock ──
  private readonly nearestLookup$ = new Subject<string>();
  nearestLoading = false;
  /** undefined = not looked up, null = no store has the item. */
  nearestStock: InventoryStockRecord | null | undefined = undefined;
  private coords: { latitude: number; longitude: number } | null | undefined = undefined;

  /** Suggest a source store only when stock leaves a store (issue, write-off, transfer), not when it arrives. */
  get suggestsSourceStore(): boolean {
    return this.form.type === 'OUT' || this.form.type === 'DAMAGE' || this.form.type === 'EXPIRY' || this.form.type === 'TRANSFER';
  }

  /** ADJUST takes the counted quantity, which may be 0; every other type needs > 0. */
  get minQty(): number {
    return this.form.type === 'ADJUST' ? 0 : 1;
  }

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
    if (!this.itemForm.selectedItemId || !this.itemForm.selectedWarehouseId || this.itemForm.selectedQty < this.minQty) return;
    const existing = this.movementItems.findIndex(
      i => i.itemId === this.itemForm.selectedItemId && i.warehouseId === this.itemForm.selectedWarehouseId
    );
    if (existing >= 0) {
      // ADJUST is a counted figure, so the latest count replaces the previous one.
      this.movementItems[existing].quantity = this.form.type === 'ADJUST'
        ? this.itemForm.selectedQty
        : this.movementItems[existing].quantity + this.itemForm.selectedQty;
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
    this.nearestStock = undefined;
    this.nearestLookup$.next('');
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

    this.nearestLookup$.pipe(
      switchMap(itemId => {
        if (!itemId) return of(undefined);
        this.nearestLoading = true;
        this.cdr.markForCheck();
        return this.locate().pipe(
          switchMap(coords => {
            const req: NearestStockRequest = { itemId };
            if (coords) { req.latitude = coords.latitude; req.longitude = coords.longitude; }
            return this.inventoryService.getNearestInventoryStock(req);
          }),
          map(res => (res?.success && res.responseObject && res.responseObject.warehouseId ? res.responseObject : null)),
          catchError(() => of(null))
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.nearestLoading = false;
      this.nearestStock = result;
      // Pre-select the suggested store when the user has not picked one yet.
      if (result && !this.itemForm.selectedWarehouseId && this.warehouses.some(w => w.id === result.warehouseId)) {
        this.itemForm.selectedWarehouseId = result.warehouseId;
      }
      this.cdr.markForCheck();
    });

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

  /** Item picked in the add-line row: look up the nearest store that holds it. */
  onItemSelected(itemId: string): void {
    this.itemForm.selectedItemId = itemId;
    this.nearestStock = undefined;
    this.nearestLookup$.next(this.suggestsSourceStore ? itemId : '');
  }

  onTypeChange(type: InventoryMovementsModalComponent['form']['type']): void {
    this.form.type = type;
    if (this.itemForm.selectedItemId) this.onItemSelected(this.itemForm.selectedItemId);
  }

  useSuggestedStore(): void {
    if (this.nearestStock?.warehouseId) {
      this.itemForm.selectedWarehouseId = this.nearestStock.warehouseId;
      this.cdr.markForCheck();
    }
  }

  /** Device position for "nearest"; resolved once per sheet, falls back to no coordinates. */
  private locate(): Observable<{ latitude: number; longitude: number } | null> {
    if (this.coords !== undefined) return of(this.coords);
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) { this.coords = null; return of(null); }
    return from(new Promise<{ latitude: number; longitude: number } | null>(resolve => {
      geo.getCurrentPosition(
        pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 10 * 60 * 1000 }
      );
    })).pipe(map(c => { this.coords = c; return c; }));
  }

  private idempotencyKeyFor(body: Omit<StockMovementRequest, 'idempotencyKey'>): string {
    const signature = JSON.stringify(body);
    if (signature !== this.idempotency.signature || !this.idempotency.key) {
      this.idempotency = { signature, key: newIdempotencyKey() };
    }
    return this.idempotency.key;
  }

  trackByIndex(i: number): number { return i; }

  getItemLabel(id: string): string { return this.items.find(i => i.id === id)?.label || id; }
  getWarehouseLabel(id: string): string { return this.warehouses.find(w => w.id === id)?.label || id; }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (this.isSaving) return;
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
    if (this.reasonRequired && !this.form.remarks.trim()) {
      this.apiService.openSnackBar('A reason (remarks) is required for ' + this.form.type + '.', 'WARN');
      return;
    }
    if (this.form.type !== 'ADJUST' && this.movementItems.some(i => !(Number(i.quantity) > 0))) {
      this.apiService.openSnackBar('Quantity must be greater than zero.', 'WARN');
      return;
    }

    this.isSaving = true;

    const isExpiry = this.form.type === 'EXPIRY';
    const remarks = this.form.remarks.trim();
    const body: Omit<StockMovementRequest, 'idempotencyKey'> = {
      type: (isExpiry ? 'DAMAGE' : this.form.type) as StockMovementType,
      referenceId: this.form.referenceId.trim() || undefined,
      remarks: isExpiry ? (remarks ? 'Expired - ' + remarks : 'Expired') : remarks,
      // Backend (StockMovementBatchRequest.items[].toWarehouseId) reads the destination per item.
      items: this.movementItems.map(item => {
        const line: StockMovementLine = {
          itemId: item.itemId,
          warehouseId: item.warehouseId,
          quantity: Number(item.quantity)
        };
        if (this.form.type === 'TRANSFER') {
          line.toWarehouseId = this.form.selectedToWarehouseId;
        }
        return line;
      })
    };

    if (this.form.type === 'IN') {
      body.amount = Number(this.form.amount || 0);
      body.narration = this.form.narration.trim();
    }
    const purpose = this.form.purpose as StockMovementPurpose;
    if (this.form.type === 'OUT' && this.purposes.includes(purpose)) {
      body.purpose = purpose;
    }

    const payload: StockMovementRequest = { ...body, idempotencyKey: this.idempotencyKeyFor(body) };

    this.inventoryService.moveStock(payload).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Stock moved successfully.', 'SUCCESS');
          this.dialogRef.close(true);
        } else if (res?.message) {
          // Multi-item moves are all-or-nothing; the message names the short item.
          this.apiService.openSnackBar(res.message, 'ERROR');
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

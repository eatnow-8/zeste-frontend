import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import {
  PO_RECEIVABLE_STATUSES,
  PO_TERMINAL_STATUSES,
  PurchaseOrder,
  PurchaseOrderStatus,
  staffPoTargets
} from '../inventory-purchase-orders/inventory-purchase-orders.component';

import { trackRow } from '../../../common-library/utils/track-by';
interface DropdownOption { id: string; label: string; }

@Component({
  selector: 'app-inventory-purchase-orders-modal',
  templateUrl: './inventory-purchase-orders-modal.component.html',
  styleUrls: ['./inventory-purchase-orders-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryPurchaseOrdersModalComponent implements OnInit {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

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
  /** Vendors mapped to the picked item + store; null = not looked up (the server then resolves it). */
  vendorOptions: { id: string; name: string }[] | null = null;

  // For update mode
  updateForm = {
    status: '' as PurchaseOrderStatus | '',
    remarks: '',
    // Receipt (status RECEIVED): staff-confirmed bill amount + per-line received quantities (PoReceiving).
    billAmount: null as number | null,
    narration: '',
    items: [] as { itemId: string; itemName?: string; orderedQty: number; receivedQty: number }[]
  };

  // For partial fulfillment mode
  partialForm = {
    remarks: '',
    items: [] as { itemId: string; receivedQty: number; itemName?: string; orderedQty?: number }[]
  };

  /** Current status plus the moves the backend allows staff to make from it (PurchaseOrderServiceImpl.staffMayMove). */
  statusOptions: PurchaseOrderStatus[] = [];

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
      this.statusOptions = [data.order.status, ...staffPoTargets(data.order.status)];
      this.updateForm.billAmount = data.order.amount && data.order.amount > 0 ? data.order.amount : null;
      this.updateForm.narration = data.order.narration || '';
      this.updateForm.items = (data.order.items || []).map(i => ({
        itemId: i.itemId,
        itemName: i.itemName,
        orderedQty: i.orderedQty || 0,
        receivedQty: i.orderedQty || 0
      }));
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

  get isReceiving(): boolean {
    return this.mode === 'update' && this.updateForm.status === 'RECEIVED' && this.data.order?.status !== 'RECEIVED';
  }

  get title(): string {
    if (this.mode === 'create') return 'Create Purchase Order';
    if (this.mode === 'partial') return 'Request Partial Fulfillment';
    return 'Update Purchase Order';
  }

  ngOnInit(): void {
    if (this.mode === 'update') {
      this.refreshOrderStatus();
      return;
    }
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

  /**
   * Spec: load the record with inquiry before editing. The list row may be stale (another user or
   * tab may have received the order), so the current status decides what this sheet allows.
   */
  private refreshOrderStatus(): void {
    const id = this.data.order?.id;
    if (!id) return;
    this.inventoryService.inquiryPurchaseOrder(id, true).subscribe({
      next: res => {
        const latest = res?.success ? res.responseObject : null;
        if (!latest || latest.status === this.data.order?.status) return;
        const status = latest.status as PurchaseOrderStatus;
        if (PO_TERMINAL_STATUSES.includes(status)) {
          this.apiService.openSnackBar(`This order is already ${status.toLowerCase().replace(/_/g, ' ')} and can no longer be changed.`, 'WARN');
          this.dialogRef.close(true);
          return;
        }
        this.data.order = { ...this.data.order!, status };
        this.updateForm.status = status;
        this.statusOptions = [status, ...staffPoTargets(status)];
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * Receiving failed. A second receive returns 409: reload the order and, if it is already
   * received, tell the user and refresh the list. Over-capacity refusals keep the sheet open.
   */
  private handleReceiveError(message: string | undefined): void {
    const id = this.data.order!.id;
    this.inventoryService.inquiryPurchaseOrder(id, true).subscribe({
      next: res => {
        const latest = res?.success ? res.responseObject : null;
        if (latest && !PO_RECEIVABLE_STATUSES.includes(latest.status as PurchaseOrderStatus)) {
          const when = latest.receivedAt ? ` on ${new Date(latest.receivedAt).toLocaleString('en-IN')}` : '';
          const who = latest.receivedBy ? ` by ${latest.receivedBy}` : '';
          this.apiService.openSnackBar(
            latest.status === 'RECEIVED'
              ? `This order was already received${when}${who}. Stock was not added again; the list has been refreshed.`
              : `This order is now ${latest.status.toLowerCase().replace(/_/g, ' ')} and can no longer be received. The list has been refreshed.`,
            'WARN');
          this.dialogRef.close(true);
          return;
        }
        this.showReceiveRefusal(message);
      },
      error: () => this.showReceiveRefusal(message)
    });
  }

  private showReceiveRefusal(message: string | undefined): void {
    const text = message || 'The order could not be received.';
    if (/capacity|exceed|max(imum)?\s*(stock|qty|quantity)/i.test(text)) {
      this.apiService.openSnackBar(
        `${text} Receive a smaller quantity, or raise the store's maximum capacity in Stock Level and try again.`,
        'ERROR');
    } else {
      this.apiService.openSnackBar(text, 'ERROR');
    }
    this.isSaving = false;
    this.cdr.markForCheck();
  }

  getItemLabel(id: string): string { return this.items.find(i => i.id === id)?.label || 'Unknown item'; }
  getWarehouseLabel(id: string): string { return this.warehouses.find(w => w.id === id)?.label || 'Unknown store'; }

  /** The order goes to a vendor: take the only one mapped to this item and store, else ask. */
  onLinePicked(): void {
    const { selectedItemId: itemId, selectedWarehouseId: warehouseId } = this.createForm;
    this.createForm.selectedVendorId = '';
    this.vendorOptions = null;
    if (!itemId || !warehouseId) return;
    this.inventoryService.searchVendorMappings([
      { field: 'itemId', operator: 'EQUALS', value: itemId },
      { field: 'warehouseId', operator: 'EQUALS', value: warehouseId }
    ], 0, 50).subscribe({
      next: (res: any) => {
        const stale = itemId !== this.createForm.selectedItemId || warehouseId !== this.createForm.selectedWarehouseId;
        if (stale || !res?.success) return;
        const byId = new Map<string, string>((res.responseObject || []).map((m: any) => [m.vendorId, m.vendorName || '-']));
        this.vendorOptions = [...byId].filter(([id]) => !!id).map(([id, name]) => ({ id, name }));
        if (this.vendorOptions.length === 1) this.createForm.selectedVendorId = this.vendorOptions[0].id;
        this.cdr.markForCheck();
      },
      error: () => { /* the server picks the vendor, or says why it cannot */ }
    });
  }

  get canAddLine(): boolean {
    const f = this.createForm;
    return !!f.selectedItemId && !!f.selectedWarehouseId && f.ordQty > 0
      && (this.vendorOptions === null || !!f.selectedVendorId);
  }

  addCreateItem(): void {
    if (!this.canAddLine) return;
    const existing = this.createItems.findIndex(
      i => i.itemId === this.createForm.selectedItemId && i.warehouseId === this.createForm.selectedWarehouseId
        && i.vendorId === this.createForm.selectedVendorId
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
    this.createForm.selectedVendorId = '';
    this.vendorOptions = null;
    this.createForm.ordQty = 1;
    this.cdr.markForCheck();
  }

  removeCreateItem(index: number): void { this.createItems.splice(index, 1); this.cdr.markForCheck(); }

  onCancel(): void { this.dialogRef.close(false); }

  onSave(): void {
    if (this.isSaving) return;
    this.isSaving = true;

    if (this.mode === 'create') {
      if (this.createItems.length === 0) {
        this.apiService.openSnackBar('Add at least one item.', 'WARN');
        this.isSaving = false;
        return;
      }
      // amount is optional on create; only send a real figure (0 would block receiving
      // unless a bill amount is entered at receipt - PoReceiving.BILL_AMOUNT_REQUIRED).
      const payload: any = {
        narration: this.createForm.narration.trim(),
        items: this.createItems
      };
      if (this.createForm.amount && Number(this.createForm.amount) > 0) {
        payload.amount = Number(this.createForm.amount);
      }
      this.inventoryService.createPurchaseOrder(payload).subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || 'Purchase order created.', 'SUCCESS');
            this.dialogRef.close(true);
          } else if (res?.message) {
            this.apiService.openSnackBar(res.message, 'ERROR');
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
      const payload: any = {
        id: this.data.order!.id,
        status: this.updateForm.status,
        remarks: this.updateForm.remarks
      };
      if (this.isReceiving) {
        const bill = Number(this.updateForm.billAmount || 0);
        if (!(bill > 0)) {
          this.apiService.openSnackBar('Enter the bill amount to receive this order.', 'WARN');
          this.isSaving = false;
          return;
        }
        const badLine = this.updateForm.items.find(i =>
          i.receivedQty == null || Number(i.receivedQty) < 0 || Number(i.receivedQty) > i.orderedQty);
        if (badLine) {
          this.apiService.openSnackBar(`Received quantity for ${badLine.itemName || 'an item'} must be between 0 and ${badLine.orderedQty}.`, 'WARN');
          this.isSaving = false;
          return;
        }
        if (this.updateForm.items.length && this.updateForm.items.every(i => Number(i.receivedQty) === 0)) {
          this.apiService.openSnackBar('Nothing was received - reject or cancel the order instead.', 'WARN');
          this.isSaving = false;
          return;
        }
        payload.amount = bill;
        if (this.updateForm.narration.trim()) payload.narration = this.updateForm.narration.trim();
        // Short receipt: the shortfall becomes a leftover order on the backend.
        payload.items = this.updateForm.items.map(i => ({ itemId: i.itemId, receivedQty: Number(i.receivedQty) }));
      }
      const receiving = this.isReceiving;
      // Receiving handles its own errors (409 double-receive, over-capacity), so that call is silent.
      this.inventoryService.updatePurchaseOrder(payload, receiving).subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || (receiving ? 'Order received; stock updated.' : 'Purchase order updated.'), 'SUCCESS');
            this.dialogRef.close(true);
            return;
          }
          if (receiving) {
            this.handleReceiveError(res?.message);
            return;
          }
          if (res?.message) this.apiService.openSnackBar(res.message, 'ERROR');
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          if (receiving) {
            this.handleReceiveError(err?.message);
            return;
          }
          this.isSaving = false;
          this.cdr.markForCheck();
        }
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
          } else if (res?.message) {
            this.apiService.openSnackBar(res.message, 'ERROR');
          }
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });
    }
  }
}

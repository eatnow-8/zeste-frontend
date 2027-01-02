import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

type DialogType = 'accept' | 'reject' | 'partial' | 'shipped' | null;

@Component({
  selector: 'app-vendor-orders',
  templateUrl: './vendor-orders.component.html',
  styleUrl: './vendor-orders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VendorOrdersComponent implements OnInit {
  searchText = '';
  selectedStatusFilter = 'All';
  isLoading = false;
  loadError = false;

  pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 0;
  totalCount = 0;

  orders: any[] = [];
  displayedColumns = ['poNumber', 'deliverTo', 'items', 'totalQty', 'status', 'receivedOn', 'actions'];

  // Dialog state
  activeDialog: DialogType = null;
  selectedOrder: any = null;
  dialogRemarks = '';
  dialogAmount: number | null = null;
  dialogNarration = '';
  /** Partial-delivery offer: quantity the vendor can supply per line (sent as items[].receivedQty). */
  partialItems: { itemId: string; itemName?: string; orderedQty: number; receivedQty: number }[] = [];
  isSubmitting = false;

  private searchSubject = new Subject<string>();

  readonly statusTabs = [
    { value: 'All', label: 'All Orders' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'APPROVED', label: 'Approved' },
    { value: 'SHIPPED', label: 'Shipped' },
    { value: 'REJECTED', label: 'Rejected' },
    { value: 'RECEIVED', label: 'Received' }
  ];

  constructor(
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private breadcrumbService: BreadcrumbService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Vendor', url: '/core/inventory/vendor-dashboard' },
      { label: 'My Orders', url: '/core/inventory/vendor-orders' }
    ]);
    this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe(text => {
      this.searchText = text;
      this.currentPage = 0;
      this.loadOrders();
    });
    this.loadOrders();
  }

  get pendingCount(): number {
    return this.orders.filter(o => this.isPending(o)).length;
  }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  getTotalQty(order: any): number {
    return (order.items || []).reduce((sum: number, i: any) => sum + (i.orderedQty || 0), 0);
  }

  loadOrders(): void {
    this.isLoading = true;
    this.loadError = false;
    this.cdr.markForCheck();

    const criteria: any[] = [];
    if (this.selectedStatusFilter !== 'All') {
      criteria.push({ field: 'status', operator: 'EQUALS', value: this.selectedStatusFilter });
    }
    if (this.searchText.trim()) {
      criteria.push({ field: 'poNumber', operator: 'LIKE', value: this.searchText.trim() });
    }

    const obs = criteria.length > 0
      ? this.inventoryService.searchPurchaseOrders(criteria, this.currentPage, this.pageSize)
      : this.inventoryService.getAllPurchaseOrders(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.orders = res.responseObject || res.data || [];
          this.totalCount = res.totalCount ?? res.total ?? this.orders.length;
        }
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  isPending(order: any): boolean {
    const s = (order.status || '').toUpperCase();
    return s === 'PENDING' || s === 'CREATED';
  }

  isApproved(order: any): boolean {
    return (order.status || '').toUpperCase() === 'APPROVED';
  }

  openDialog(order: any, type: DialogType): void {
    this.selectedOrder = order;
    this.activeDialog = type;
    this.dialogRemarks = '';
    this.dialogAmount = order.amount || null;
    this.dialogNarration = order.narration || '';
    this.partialItems = type === 'partial'
      ? (order.items || []).map((i: any) => ({
          itemId: i.itemId,
          itemName: i.itemName,
          orderedQty: i.orderedQty || 0,
          receivedQty: i.orderedQty || 0
        }))
      : [];
    this.isSubmitting = false;
    this.cdr.markForCheck();
  }

  closeDialog(): void {
    this.activeDialog = null;
    this.selectedOrder = null;
    this.dialogRemarks = '';
    this.dialogAmount = null;
    this.dialogNarration = '';
    this.partialItems = [];
    this.isSubmitting = false;
    this.cdr.markForCheck();
  }

  confirmAction(): void {
    if (!this.selectedOrder || !this.activeDialog) return;

    // A partial-delivery offer is not a vendor-update status: the backend only accepts it through
    // purchase-order/request-partial-fulfillment (PO -> PARTIAL_ACCEPTANCE_REQUESTED, staff then approve).
    if (this.activeDialog === 'partial') {
      this.submitPartialOffer();
      return;
    }

    // vendor-update accepts only APPROVED, SHIPPED or REJECTED (PurchaseOrderServiceImpl.vendorMayMove).
    const statusMap: Record<string, string> = {
      accept: 'APPROVED',
      reject: 'REJECTED',
      shipped: 'SHIPPED'
    };

    const status = statusMap[this.activeDialog];
    if (!status) return;

    this.isSubmitting = true;
    this.cdr.markForCheck();

    const payload: any = {
      id: this.selectedOrder.id,
      status,
      remarks: this.dialogRemarks.trim(),
      narration: this.dialogNarration.trim()
    };
    // amount is stored as the vendor's quote (vendorQuotedAmount); only send a real figure.
    if (this.dialogAmount && Number(this.dialogAmount) > 0) {
      payload.amount = Number(this.dialogAmount);
    }

    this.inventoryService.vendorUpdateOrder(payload).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Order updated successfully.', 'SUCCESS');
          this.closeDialog();
          this.loadOrders();
        } else {
          // The global interceptor already shows the backend message for success:false.
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  private submitPartialOffer(): void {
    const bad = this.partialItems.find(i =>
      i.receivedQty == null || Number(i.receivedQty) < 0 || Number(i.receivedQty) > i.orderedQty);
    if (bad) {
      this.apiService.openSnackBar(`Quantity for ${bad.itemName || bad.itemId} must be between 0 and ${bad.orderedQty}.`, 'WARN');
      return;
    }
    if (this.partialItems.length === 0 || this.partialItems.every(i => Number(i.receivedQty) === 0)) {
      this.apiService.openSnackBar('Enter the quantity you can supply for at least one item.', 'WARN');
      return;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();

    const payload = {
      id: this.selectedOrder.id,
      remarks: this.dialogRemarks.trim(),
      items: this.partialItems.map(i => ({ itemId: i.itemId, receivedQty: Number(i.receivedQty) }))
    };
    this.inventoryService.requestPartialFulfillment(payload).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Partial delivery offer sent.', 'SUCCESS');
          this.closeDialog();
          this.loadOrders();
        } else {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  onSearchChange(text: string): void { this.searchSubject.next(text); }
  onTabChange(tab: string): void { this.selectedStatusFilter = tab; this.currentPage = 0; this.loadOrders(); }
  onReset(): void { this.selectedStatusFilter = 'All'; this.searchText = ''; this.currentPage = 0; this.pageSize = 10; this.loadOrders(); }
  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadOrders(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadOrders(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadOrders(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadOrders(); } }
  trackByOrderId(_: number, o: any): string { return o.id; }

  getStatusClass(status: string): string {
    switch ((status || '').toUpperCase()) {
      case 'PENDING':            return 'status-occupied';
      case 'CREATED':            return 'status-occupied';
      case 'APPROVED':           return 'status-available';
      case 'SHIPPED':            return 'status-available';
      case 'RECEIVED':           return 'status-available';
      case 'PARTIALLY_ACCEPTED': return 'status-pending';
      case 'PARTIAL_ACCEPTANCE_REQUESTED': return 'status-pending';
      case 'REJECTED':           return 'status-maintenance';
      case 'CANCELLED':          return 'status-maintenance';
      default:                   return 'status-occupied';
    }
  }

  getDialogTitle(): string {
    const map: Record<string, string> = {
      accept: 'Accept Order', reject: 'Reject Order',
      partial: 'Partial Fulfillment', shipped: 'Mark as Shipped'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? '') : '';
  }

  getDialogMessage(): string {
    if (!this.selectedOrder) return '';
    const po = this.selectedOrder.poNumber || this.selectedOrder.id;
    const map: Record<string, string> = {
      accept:  `You are about to accept Purchase Order ${po}. This confirms you will fulfill this order and notify the inventory team.`,
      reject:  `You are about to reject Purchase Order ${po}. This will cancel the order and notify the inventory team.`,
      partial: `Offer a partial delivery for Purchase Order ${po}. Enter the quantity you can supply for each item; the hostel will approve or reject the offer.`,
      shipped: `You are about to mark Purchase Order ${po} as Shipped. Please confirm all items have been dispatched.`
    };
    return this.activeDialog ? (map[this.activeDialog] ?? '') : '';
  }

  getDialogIcon(): string {
    const map: Record<string, string> = {
      accept: 'check-circle-fill', reject: 'x-circle-fill',
      partial: 'file-earmark-diff', shipped: 'truck'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? 'info-circle') : 'info-circle';
  }

  getDialogIconClass(): string {
    const map: Record<string, string> = {
      accept: 'dialog-icon-accept', reject: 'dialog-icon-reject',
      partial: 'dialog-icon-partial', shipped: 'dialog-icon-shipped'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? '') : '';
  }

  getDialogConfirmLabel(): string {
    const map: Record<string, string> = {
      accept: 'Accept Order', reject: 'Reject Order',
      partial: 'Confirm Partial', shipped: 'Mark as Shipped'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? 'Confirm') : 'Confirm';
  }

  getDialogBtnClass(): string {
    const map: Record<string, string> = {
      accept: 'btn-success', reject: 'btn-danger',
      partial: 'btn-warning', shipped: 'btn-primary'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? 'btn-primary') : 'btn-primary';
  }

  getRemarksPlaceholder(): string {
    const map: Record<string, string> = {
      accept:  'Any commitment notes or expected delivery date...',
      reject:  'Reason for rejection...',
      partial: 'Describe what was partially fulfilled...',
      shipped: 'Tracking number, courier details or shipping notes...'
    };
    return this.activeDialog ? (map[this.activeDialog] ?? 'Add remarks...') : 'Add remarks...';
  }
}

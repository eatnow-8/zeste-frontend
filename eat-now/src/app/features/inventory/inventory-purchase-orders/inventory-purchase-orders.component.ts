import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryPurchaseOrdersModalComponent } from '../inventory-purchase-orders-modal/inventory-purchase-orders-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';

export type PurchaseOrderStatus = 'CREATED' | 'SHIPPED' | 'RECEIVED' | 'PARTIALLY_ACCEPTED' | 'CANCELLED';
export type PurchaseOrderFilter = 'All' | PurchaseOrderStatus;

export interface POItem {
  itemId: string;
  itemName?: string;
  orderedQty: number;
  receivedQty?: number;
  pendingQty?: number;
}

export interface PurchaseOrder {
  id: string;
  tenantId?: string;
  poNumber?: string;
  vendorId?: string;
  vendorName?: string;
  warehouseId?: string;
  warehouseName?: string;
  items: POItem[];
  status: PurchaseOrderStatus;
  remarks?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-inventory-purchase-orders',
  templateUrl: './inventory-purchase-orders.component.html',
  styleUrl: './inventory-purchase-orders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryPurchaseOrdersComponent implements OnInit {
  public selectedStatusFilter: PurchaseOrderFilter = 'All';
  public searchText = '';
  public isLoading = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public orders: PurchaseOrder[] = [];
  public displayedColumns: string[] = ['poNumber', 'vendorName', 'warehouseName', 'items', 'status', 'createdAt', 'actions'];

  constructor(
    private dialog: MatDialog,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Orders', url: '/core/inventory/purchase-orders' },
      { label: 'Purchase Orders', url: '/core/inventory/purchase-orders' }
    ]);
    this.loadOrders();
  }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  loadOrders(): void {
    this.isLoading = true;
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
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchText = text; this.currentPage = 0; this.loadOrders(); }

  onSelectStatusChange(value: PurchaseOrderFilter): void {
    this.selectedStatusFilter = value;
    this.currentPage = 0;
    this.loadOrders();
    this.cdr.markForCheck();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Orders',
      fields: [
        {
          key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: [
            { value: 'CREATED', label: 'Created' },
            { value: 'SHIPPED', label: 'Shipped' },
            { value: 'RECEIVED', label: 'Received' },
            { value: 'PARTIALLY_ACCEPTED', label: 'Partially Accepted' },
            { value: 'CANCELLED', label: 'Cancelled' }
          ]
        }
      ],
      currentFilters: { status: this.selectedStatusFilter !== 'All' ? this.selectedStatusFilter : '' }
    };
    const ref = this.dialog.open(SearchFilterDialogComponent, {
      width: '420px', maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true, disableClose: false, autoFocus: false, data
    });
    ref.afterClosed().subscribe((result: Record<string, any> | null) => {
      if (result === null) return;
      this.onSelectStatusChange((result['status'] as PurchaseOrderFilter) || 'All');
    });
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = 10;
    this.currentPage = 0;
    this.loadOrders();
  }

  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadOrders(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadOrders(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadOrders(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadOrders(); } }
  trackByOrderId(_: number, o: PurchaseOrder): string { return o.id; }

  getStatusClass(status: string): string {
    switch (status) {
      case 'CREATED': return 'status-occupied';
      case 'SHIPPED': return 'status-available';
      case 'RECEIVED': return 'status-available';
      case 'PARTIALLY_ACCEPTED': return 'status-occupied';
      case 'CANCELLED': return 'status-maintenance';
      default: return 'status-occupied';
    }
  }

  onAddNewOrder(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryPurchaseOrdersModalComponent, {
      width: isMobile ? '100vw' : '800px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { order: null, mode: 'create' }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.currentPage = 0; this.loadOrders(); }
    });
  }

  onEditOrder(order: PurchaseOrder): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryPurchaseOrdersModalComponent, {
      width: isMobile ? '100vw' : '800px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { order: { ...order }, mode: 'update' }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.loadOrders(); }
    });
  }

  onRequestPartialFulfillment(order: PurchaseOrder): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryPurchaseOrdersModalComponent, {
      width: isMobile ? '100vw' : '800px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { order: { ...order }, mode: 'partial' }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.loadOrders(); }
    });
  }

  onApproveFulfillment(order: PurchaseOrder): void {
    this.confirmService.confirmDelete(`Approve partial fulfillment for ${order.poNumber || order.id}?`).subscribe(confirmed => {
      if (confirmed) {
        this.inventoryService.approveFulfillmentRequest(order.id).subscribe({
          next: (res: any) => {
            if (res?.success) {
              this.apiService.openSnackBar(res.message || 'Fulfillment approved.', 'SUCCESS');
              this.loadOrders();
            }
          }
        });
      }
    });
  }
}

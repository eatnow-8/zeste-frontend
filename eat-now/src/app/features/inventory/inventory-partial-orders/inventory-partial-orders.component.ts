import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { InventoryManagementService } from '../services/inventory-management.service';
import { toShortOrderRows } from '../services/short-order-rows';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

export interface PartialOrder {
  id: string;
  purchaseOrderId?: string;
  itemId?: string;
  itemName?: string;
  itemTypeName?: string;
  warehouseId?: string;
  warehouseName?: string;
  orderedQty?: number;
  receivedQty?: number;
  remarks?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  tenantId?: string;
}

@Component({
  selector: 'app-inventory-partial-orders',
  templateUrl: './inventory-partial-orders.component.html',
  styleUrl: './inventory-partial-orders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryPartialOrdersComponent implements OnInit {
  public searchText = '';
  public isLoading = false;
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public orders: PartialOrder[] = [];
  public displayedColumns: string[] = ['purchaseOrderId', 'itemName', 'warehouseName', 'orderedQty', 'receivedQty', 'status', 'updatedAt'];

  constructor(
    private inventoryService: InventoryManagementService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Orders', url: '/core/inventory/purchase-orders' },
      { label: 'Partial Orders', url: '/core/inventory/partial-orders' }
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
    this.loadError = false;
    const obs = this.searchText.trim()
      ? this.inventoryService.searchPartialPOs(
          [{ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() }],
          this.currentPage, this.pageSize
        )
      : this.inventoryService.getAllPartialPOs(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          const records = res.responseObject || [];
          this.orders = toShortOrderRows(records);
          this.totalCount = res.totalCount ?? records.length;
        }
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchText = text; this.currentPage = 0; this.loadOrders(); }
  onReset(): void { this.searchText = ''; this.pageSize = 10; this.currentPage = 0; this.loadOrders(); }
  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadOrders(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadOrders(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadOrders(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadOrders(); } }
  trackByOrderId(_: number, o: PartialOrder): string { return o.id; }

  getStatusClass(status?: string): string {
    if (status === 'APPROVED') return 'status-available';
    if (status === 'PENDING') return 'status-maintenance';
    if (status === 'REJECTED') return 'status-occupied';
    return 'status-occupied';
  }
}

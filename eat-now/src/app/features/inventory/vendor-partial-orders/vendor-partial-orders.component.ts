import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { InventoryManagementService } from '../services/inventory-management.service';
import { toShortOrderRows } from '../services/short-order-rows';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

@Component({
  selector: 'app-vendor-partial-orders',
  templateUrl: './vendor-partial-orders.component.html',
  styleUrl: './vendor-partial-orders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VendorPartialOrdersComponent implements OnInit {
  searchText = '';
  isLoading = false;
  loadError = false;

  pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 0;
  totalCount = 0;

  orders: any[] = [];
  displayedColumns = ['purchaseOrderId', 'itemName', 'warehouseName', 'orderedQty', 'receivedQty', 'status', 'updatedAt'];

  private searchSubject = new Subject<string>();

  constructor(
    private inventoryService: InventoryManagementService,
    private breadcrumbService: BreadcrumbService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Vendor', url: '/core/inventory/vendor-dashboard' },
      { label: 'Partial Orders', url: '/core/inventory/vendor-partial-orders' }
    ]);
    this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe(text => {
      this.searchText = text;
      this.currentPage = 0;
      this.loadOrders();
    });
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
    this.cdr.markForCheck();

    const obs = this.searchText.trim()
      ? this.inventoryService.searchPartialPOs(
          [{ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() }],
          this.currentPage, this.pageSize
        )
      : this.inventoryService.getAllPartialPOs(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          const records = res.responseObject || res.data || [];
          this.orders = toShortOrderRows(records);
          this.totalCount = res.totalCount ?? res.total ?? records.length;
        }
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchSubject.next(text); }

  onReset(): void {
    this.searchText = '';
    this.currentPage = 0;
    this.pageSize = 10;
    this.loadOrders();
  }

  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadOrders(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadOrders(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadOrders(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadOrders(); } }
  trackByOrderId(_: number, o: any): string { return o.id; }

  getStatusClass(status: string): string {
    switch ((status || '').toUpperCase()) {
      case 'CREATED': return 'status-occupied';
      case 'SHIPPED': return 'status-available';
      case 'RECEIVED': return 'status-available';
      case 'PARTIALLY_ACCEPTED': return 'status-pending';
      case 'CANCELLED': return 'status-maintenance';
      default: return 'status-occupied';
    }
  }
}

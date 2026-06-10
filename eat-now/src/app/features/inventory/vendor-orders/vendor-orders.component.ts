import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { InventoryManagementService } from '../services/inventory-management.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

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

  pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 0;
  totalCount = 0;

  orders: any[] = [];
  displayedColumns = ['poNumber', 'warehouseName', 'items', 'status', 'createdAt'];

  private searchSubject = new Subject<string>();

  readonly statusOptions = [
    { value: 'CREATED', label: 'Created' },
    { value: 'SHIPPED', label: 'Shipped' },
    { value: 'RECEIVED', label: 'Received' },
    { value: 'PARTIALLY_ACCEPTED', label: 'Partially Accepted' },
    { value: 'CANCELLED', label: 'Cancelled' }
  ];

  constructor(
    private inventoryService: InventoryManagementService,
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

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  loadOrders(): void {
    this.isLoading = true;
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
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchSubject.next(text); }

  onStatusChange(value: string): void {
    this.selectedStatusFilter = value;
    this.currentPage = 0;
    this.loadOrders();
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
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

import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';

export interface OutOfStockAlert {
  id: string;
  itemId: string;
  itemName?: string;
  itemTypeId?: string;
  itemTypeName?: string;
  warehouseId: string;
  warehouseName?: string;
  initialQty: number;
  lastQty: number;
  currentQty: number;
  consumedAfterAlert: number;
  minCapacity: number;
  status: string;
  remarks?: string;
  alertCreatedAt?: string;
  updatedAt?: string;
  tenantId?: string;
}

export type OOSStatusFilter = 'All' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

@Component({
  selector: 'app-inventory-out-of-stock',
  templateUrl: './inventory-out-of-stock.component.html',
  styleUrl: './inventory-out-of-stock.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryOutOfStockComponent implements OnInit {
  public selectedStatusFilter: OOSStatusFilter = 'All';
  public searchText = '';
  public isLoading = false;
  public isUpdating: string | null = null;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public alerts: OutOfStockAlert[] = [];
  public displayedColumns: string[] = ['itemName', 'warehouseName', 'currentQty', 'minCapacity', 'consumedAfterAlert', 'status', 'updatedAt', 'actions'];

  readonly statusOptions = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];

  constructor(
    private dialog: MatDialog,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Out of Stock', url: '/core/inventory/out-of-stock' }
    ]);
    this.loadAlerts();
  }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  loadAlerts(): void {
    this.isLoading = true;
    const criteria: any[] = [];
    if (this.selectedStatusFilter !== 'All') {
      criteria.push({ field: 'status', operator: 'EQUALS', value: this.selectedStatusFilter });
    }
    if (this.searchText.trim()) {
      criteria.push({ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() });
    }

    const obs = criteria.length > 0
      ? this.inventoryService.searchOutOfStock(criteria, this.currentPage, this.pageSize)
      : this.inventoryService.getAllOutOfStock(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.alerts = res.responseObject || [];
          this.totalCount = res.totalCount ?? this.alerts.length;
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchText = text; this.currentPage = 0; this.loadAlerts(); }
  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Alerts',
      fields: [
        {
          key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: [
            { value: 'OPEN', label: 'Open' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'RESOLVED', label: 'Resolved' }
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
      this.selectedStatusFilter = (result['status'] as OOSStatusFilter) || 'All';
      this.currentPage = 0;
      this.loadAlerts();
    });
  }
  onReset(): void { this.selectedStatusFilter = 'All'; this.searchText = ''; this.pageSize = 10; this.currentPage = 0; this.loadAlerts(); }
  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadAlerts(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadAlerts(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadAlerts(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadAlerts(); } }
  trackByAlertId(_: number, a: OutOfStockAlert): string { return a.id; }

  getStatusClass(status: string): string {
    if (status === 'OPEN') return 'status-maintenance';
    if (status === 'IN_PROGRESS') return 'status-occupied';
    if (status === 'RESOLVED') return 'status-available';
    return 'status-occupied';
  }

  onUpdateStatus(alert: OutOfStockAlert, newStatus: string): void {
    this.isUpdating = alert.id;
    this.inventoryService.updateOutOfStock({ id: alert.id, status: newStatus, currentQty: alert.currentQty }).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Alert updated.', 'SUCCESS');
          this.loadAlerts();
        }
        this.isUpdating = null;
        this.cdr.markForCheck();
      },
      error: () => { this.isUpdating = null; this.cdr.markForCheck(); }
    });
  }
}

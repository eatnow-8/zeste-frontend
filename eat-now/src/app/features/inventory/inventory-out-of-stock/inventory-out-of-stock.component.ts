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
  // runtime expand state
  _checked?: boolean;
  _vendorOptions?: { id: string; name: string }[];
  _selectedVendorId?: string;
  _orderQty?: number;
  _isLoadingVendors?: boolean;
  _isCreatingPO?: boolean;
  _poCreated?: boolean;
}

// Mirrors inventorycore enums/OutOfStockStatus.java.
export type OOSStatusFilter = 'All' | 'ALERT' | 'PO_CREATED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';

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

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public alerts: OutOfStockAlert[] = [];
  public displayedColumns: string[] = ['select', 'itemName', 'warehouseName', 'currentQty', 'minCapacity', 'status', 'remarks', 'updatedAt'];
  public detailColumns: string[] = ['expandedDetail'];

  constructor(
    private dialog: MatDialog,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    public cdr: ChangeDetectorRef,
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
          const records: OutOfStockAlert[] = res.responseObject || [];
          const poCreatedIds = this.getPoCreatedIds();
          // Remove IDs from storage that are no longer in the list (resolved/removed alerts)
          const currentIds = new Set(records.map(r => r.id));
          this.prunePoCreatedIds(poCreatedIds, currentIds);

          this.alerts = records.map(a => {
            const poCreated = poCreatedIds.has(a.id);
            return {
              ...a,
              _checked: poCreated,
              _poCreated: poCreated,
              _vendorOptions: [],
              _selectedVendorId: '',
              _orderQty: Math.max(1, (a.minCapacity || 0) - (a.currentQty || 0)),
              _isLoadingVendors: false,
              _isCreatingPO: false
            };
          });
          this.totalCount = res.totalCount ?? this.alerts.length;
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  private getPoCreatedIds(): Set<string> {
    try {
      const raw = localStorage.getItem('oos_po_created_ids');
      return new Set<string>(raw ? JSON.parse(raw) : []);
    } catch { return new Set<string>(); }
  }

  private savePoCreatedId(id: string): void {
    try {
      const ids = this.getPoCreatedIds();
      ids.add(id);
      localStorage.setItem('oos_po_created_ids', JSON.stringify([...ids]));
    } catch {}
  }

  private prunePoCreatedIds(stored: Set<string>, current: Set<string>): void {
    try {
      const pruned = [...stored].filter(id => current.has(id));
      localStorage.setItem('oos_po_created_ids', JSON.stringify(pruned));
    } catch {}
  }

  onRowCheckChange(alert: OutOfStockAlert, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    alert._checked = checked;

    if (checked && (!alert._vendorOptions || alert._vendorOptions.length === 0)) {
      this.loadVendorOptions(alert);
    } else {
      this.cdr.markForCheck();
    }
  }

  loadVendorOptions(alert: OutOfStockAlert): void {
    alert._isLoadingVendors = true;
    this.cdr.markForCheck();

    const criteria = [
      { field: 'itemId', operator: 'EQUALS', value: alert.itemId },
      { field: 'warehouseId', operator: 'EQUALS', value: alert.warehouseId }
    ];

    this.inventoryService.searchVendorMappings(criteria, 0, 50).subscribe({
      next: (res: any) => {
        if (res?.success) {
          const mappings: any[] = res.responseObject || res.data || [];
          alert._vendorOptions = mappings.map(m => ({
            id: m.vendorId || m.vendor?.id || m.id,
            name: m.vendorName || m.vendor?.vendorName || m.name || '-'
          })).filter(v => v.id);
          // no auto-selection — user must explicitly choose a vendor
        }
        alert._isLoadingVendors = false;
        this.cdr.markForCheck();
      },
      error: () => {
        alert._isLoadingVendors = false;
        this.cdr.markForCheck();
      }
    });
  }

  getDeficit(alert: OutOfStockAlert): number {
    return Math.max(0, (alert.minCapacity || 0) - (alert.currentQty || 0));
  }

  onCreatePO(alert: OutOfStockAlert): void {
    if (!alert._selectedVendorId) {
      this.apiService.openSnackBar('Please select a vendor', 'WARN');
      return;
    }
    const qty = alert._orderQty || 1;
    if (qty <= 0) {
      this.apiService.openSnackBar('Order quantity must be greater than 0', 'WARN');
      return;
    }

    alert._isCreatingPO = true;
    this.cdr.markForCheck();

    // No amount: the bill is entered when the order is received (PoReceiving requires amount > 0 then).
    const payload = {
      narration: `Auto-generated PO from Out of Stock Alert for ${alert.itemName || alert.itemId}`,
      items: [{
        itemId: alert.itemId,
        warehouseId: alert.warehouseId,
        vendorId: alert._selectedVendorId,
        ordQty: qty
      }]
    };

    this.inventoryService.createPurchaseOrder(payload).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Purchase order created successfully.', 'SUCCESS');
          this.savePoCreatedId(alert.id);
          alert._poCreated = true;
          alert._checked = true;
          alert._isCreatingPO = false;
          this.cdr.markForCheck();
        } else {
          alert._isCreatingPO = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        alert._isCreatingPO = false;
        this.cdr.markForCheck();
      }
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
            { value: 'ALERT', label: 'Alert' },
            { value: 'PO_CREATED', label: 'PO Created' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'RESOLVED', label: 'Resolved' },
            { value: 'REJECTED', label: 'Rejected' }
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
    if (status === 'ALERT' || status === 'REJECTED') return 'status-maintenance';
    if (status === 'IN_PROGRESS') return 'status-occupied';
    if (status === 'RESOLVED') return 'status-available';
    return 'status-occupied';
  }
}

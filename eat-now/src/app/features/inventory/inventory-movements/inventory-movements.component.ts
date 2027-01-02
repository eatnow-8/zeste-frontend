import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryMovementsModalComponent } from '../inventory-movements-modal/inventory-movements-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';

export interface StockMovement {
  id: string;
  batchId?: string;
  itemId: string;
  itemName?: string;
  itemTypeId?: string;
  itemTypeName?: string;
  warehouseId: string;
  warehouseName?: string;
  toWarehouseId?: string;
  toWarehouseName?: string;
  type: string;
  quantity: number;
  referenceId?: string;
  remarks?: string;
  tenantId?: string;
  createdAt?: string;
  status?: string;
}

// Backend MovementType (inventorycore enums/MovementType.java).
export type MovementTypeFilter = 'All' | 'IN' | 'OUT' | 'TRANSFER' | 'ADJUST' | 'DAMAGE' | 'EXPIRED' | 'RTO' | 'RESERVED' | 'CONFIRMED' | 'RELEASED';

@Component({
  selector: 'app-inventory-movements',
  templateUrl: './inventory-movements.component.html',
  styleUrl: './inventory-movements.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryMovementsComponent implements OnInit {
  public selectedTypeFilter: MovementTypeFilter = 'All';
  public searchText = '';
  public isLoading = false;
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public movements: StockMovement[] = [];
  public displayedColumns: string[] = ['referenceId', 'itemName', 'warehouseName', 'type', 'quantity', 'remarks', 'createdAt', 'actions'];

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
      { label: 'Stock Movements', url: '/core/inventory/movements' }
    ]);
    this.loadMovements();
  }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  loadMovements(): void {
    this.isLoading = true;
    this.loadError = false;
    const criteria: any[] = [];
    if (this.selectedTypeFilter !== 'All') {
      criteria.push({ field: 'type', operator: 'EQUALS', value: this.selectedTypeFilter });
    }
    if (this.searchText.trim()) {
      criteria.push({ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() });
    }

    const obs = criteria.length > 0
      ? this.inventoryService.searchStockMovements(criteria, this.currentPage, this.pageSize)
      : this.inventoryService.getAllStockMovements(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.movements = res.responseObject || [];
          this.totalCount = res.totalCount ?? this.movements.length;
        }
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  onSearchChange(text: string): void { this.searchText = text; this.currentPage = 0; this.loadMovements(); }
  onTypeFilterChange(value: MovementTypeFilter): void { this.selectedTypeFilter = value; this.currentPage = 0; this.loadMovements(); }
  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Movements',
      fields: [
        {
          key: 'type', label: 'Movement Type', type: 'select', icon: 'bi-arrow-left-right',
          options: [
            { value: 'IN', label: 'IN — Receiving stock' },
            { value: 'OUT', label: 'OUT — Dispatching stock' },
            { value: 'TRANSFER', label: 'TRANSFER — Transferring stock' },
            { value: 'ADJUST', label: 'ADJUST — Stock count correction' },
            { value: 'DAMAGE', label: 'DAMAGE — Damaged stock' },
            { value: 'EXPIRED', label: 'EXPIRED — Expired stock write-off' },
            { value: 'RTO', label: 'RTO — Returned stock' },
            { value: 'RESERVED', label: 'RESERVED — Reserved stock' },
            { value: 'CONFIRMED', label: 'CONFIRMED — Reservation confirmed' },
            { value: 'RELEASED', label: 'RELEASED — Reservation released' }
          ]
        }
      ],
      currentFilters: { type: this.selectedTypeFilter !== 'All' ? this.selectedTypeFilter : '' }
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
      this.onTypeFilterChange((result['type'] as MovementTypeFilter) || 'All');
    });
  }
  onReset(): void { this.selectedTypeFilter = 'All'; this.searchText = ''; this.pageSize = 10; this.currentPage = 0; this.loadMovements(); }
  onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 0; this.loadMovements(); }
  goToPage(page: number): void { const z = page - 1; if (z < 0 || z >= this.totalPages) return; this.currentPage = z; this.loadMovements(); }
  prevPage(): void { if (this.currentPage > 0) { this.currentPage--; this.loadMovements(); } }
  nextPage(): void { if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadMovements(); } }
  trackByMovementId(_: number, m: StockMovement): string { return m.id; }

  getTypeClass(type: string): string {
    if (type === 'IN') return 'status-available';
    if (type === 'OUT') return 'status-terminated';
    if (type === 'TRANSFER') return 'status-occupied';
    if (type === 'DAMAGE' || type === 'EXPIRED') return 'status-terminated';
    return 'status-occupied';
  }

  onViewMovement(movement: StockMovement): void {
    this.dialog.open(InventoryMovementsModalComponent, {
      width: window.innerWidth < 768 ? '100vw' : '900px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { viewMode: true, movement }
    });
  }

  onAddMovement(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryMovementsModalComponent, {
      width: isMobile ? '100vw' : '900px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: {}
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.currentPage = 0; this.loadMovements(); }
    });
  }

  /**
   * Confirm or release a reservation. The backend keys on the movement `type` (only RESERVED can change;
   * it becomes CONFIRMED or RELEASED) - there is no `status` field on a stock movement.
   */
  onUpdateStatus(movement: StockMovement, newStatus: 'CONFIRMED' | 'RELEASED'): void {
    if (movement.type !== 'RESERVED') return;
    this.inventoryService.updateStockMovementStatus(movement.id, newStatus).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || 'Status updated.', 'SUCCESS');
          this.loadMovements();
        }
      }
    });
  }
}

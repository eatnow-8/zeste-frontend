import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { InventoryWarehouseModalComponent } from '../inventory-warehouse-modal/inventory-warehouse-modal.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';

export interface Warehouse {
  id: string;
  tenantId?: string;
  warehouseName: string;
  city: string;
  state: string;
  country: string;
  pinCode?: string;
  contactName?: string;
  address?: string;
  phone?: string;
  email?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type WarehouseStatusFilter = 'All' | 'Active' | 'Inactive';

@Component({
  selector: 'app-inventory-warehouse',
  templateUrl: './inventory-warehouse.component.html',
  styleUrl: './inventory-warehouse.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryWarehouseComponent implements OnInit {
  public selectedStatusFilter: WarehouseStatusFilter = 'All';
  public searchText = '';
  public isLoading = false;
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public warehouses: Warehouse[] = [];
  public displayedColumns: string[] = ['warehouseName', 'city', 'state', 'country', 'contactName', 'phone', 'email', 'status', 'actions'];

  constructor(
    private dialog: MatDialog,
    private inventoryService: InventoryManagementService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Warehouses', url: '/core/inventory/warehouse' }
    ]);
    this.loadWarehouses();
  }

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  loadWarehouses(): void {
    this.isLoading = true;
    this.loadError = false;
    // The server search covers every page and includes inactive rows; get-all (used by pickers) does not.
    const criteria: { field: string; operator: string; value: string | boolean }[] = [];
    if (this.searchText.trim()) {
      criteria.push({ field: 'warehouseName', operator: 'LIKE', value: this.searchText.trim() });
    }
    if (this.selectedStatusFilter !== 'All') {
      criteria.push({ field: 'active', operator: 'EQUALS', value: this.selectedStatusFilter === 'Active' });
    }

    this.inventoryService.searchWarehouses(criteria, this.currentPage, this.pageSize).subscribe({
      next: (res: any) => {
        if (res?.success) {
          const data: Warehouse[] = res.responseObject || [];
          this.warehouses = data;
          this.totalCount = res.totalCount ?? data.length;
        }
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadError = true; this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.currentPage = 0;
    this.loadWarehouses();
  }

  onSelectStatusChange(value: WarehouseStatusFilter): void {
    this.selectedStatusFilter = value;
    this.currentPage = 0;
    this.loadWarehouses();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Warehouses',
      fields: [
        {
          key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: [{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]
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
      this.selectedStatusFilter = (result['status'] as WarehouseStatusFilter) || 'All';
      this.currentPage = 0;
      this.loadWarehouses();
    });
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = 10;
    this.currentPage = 0;
    this.loadWarehouses();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadWarehouses();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.loadWarehouses();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadWarehouses();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadWarehouses();
    }
  }

  get currentPageDisplay(): number {
    return this.currentPage + 1;
  }

  trackByWarehouseId(_: number, w: Warehouse): string {
    return w.id;
  }

  onAddNew(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryWarehouseModalComponent, {
      width: isMobile ? '100vw' : '700px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { warehouse: null }
    });

    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) {
        this.currentPage = 0;
        this.loadWarehouses();
      }
    });
  }

  onEdit(warehouse: Warehouse): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryWarehouseModalComponent, {
      width: isMobile ? '100vw' : '700px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { warehouse: { ...warehouse } }
    });

    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) {
        this.loadWarehouses();
      }
    });
  }
}

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { InventorySuppliersModalComponent } from '../inventory-suppliers-modal/inventory-suppliers-modal.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';

export type VendorFilter = 'All' | 'Active' | 'Inactive';

export interface Vendor {
  id: string;
  vendorName?: string;
  name?: string;
  contactName?: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  gst?: string;
  address?: string;
  isActive: boolean;
  mappings?: { itemId: string; warehouseId: string }[];
}

@Component({
  selector: 'app-inventory-suppliers',
  templateUrl: './inventory-suppliers.component.html',
  styleUrl: './inventory-suppliers.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventorySuppliersComponent implements OnInit, OnDestroy {
  // Toolbar filters
  public selectedStatusFilter: VendorFilter = 'All';
  public searchText = '';

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public totalCount = 0;
  public isLoading = false;

  // Data
  public pagedVendors: Vendor[] = [];
  public displayedColumns: string[] = ['name', 'contactPerson', 'phone', 'email', 'status', 'actions'];

  public tableColumns: TableColumn[] = [
    { key: 'vendorName', header: 'Vendor Name', type: 'text', truncate: true, cssClass: 'f-14-m',
      valueGetter: (row) => row.vendorName || row.name || '-' },
    { key: 'contactName', header: 'Contact Person', type: 'text', truncate: true, cssClass: 'f-14-r',
      valueGetter: (row) => row.contactName || row.contactPerson || '-' },
    { key: 'phone', header: 'Phone', type: 'text', cssClass: 'f-14-r' },
    { key: 'email', header: 'Email', type: 'text', truncate: true, cssClass: 'f-14-r',
      valueGetter: (row) => row.email || '-' },
    { key: 'statusLabel', header: 'Status', type: 'status',
      valueGetter: (row) => row.isActive ? 'Active' : 'Inactive',
      statusClassMap: { 'Active': 'status-active', 'Inactive': 'status-inactive' } },
    { key: 'actions', header: 'Action', type: 'actions' }
  ];

  constructor(
    private dialog: MatDialog,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Vendors', url: '/core/inventory/suppliers' }
    ]);
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.currentPage = 1;
      this.loadVendors();
    });

    this.loadVendors();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  /* ------------------- Pagination getters ------------------- */
  get totalItems(): number {
    return this.totalCount;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalItems === 0
      ? 0
      : (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  /* ------------------- Core loading ------------------- */
  loadVendors(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    const obs = this.searchText.trim()
      ? this.inventoryService.searchVendors(
          [{ field: 'vendorName', operator: 'LIKE', value: this.searchText.trim() }],
          this.currentPage - 1, this.pageSize
        )
      : this.inventoryService.getAllVendors(this.currentPage - 1, this.pageSize);

    obs.subscribe({
      next: (res: { success: boolean; responseObject?: unknown; data?: unknown; totalCount?: number }) => {
        if (res?.success) {
          let data = (res.responseObject || res.data || []) as Vendor[];
          if (this.selectedStatusFilter !== 'All') {
            const active = this.selectedStatusFilter === 'Active';
            data = data.filter(s => s.isActive === active);
          }
          this.pagedVendors = data;
          this.totalCount = res.totalCount ?? data.length;
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  /* ------------------- UI Actions ------------------- */
  onSelectStatusChange(value: VendorFilter): void {
    this.selectedStatusFilter = value;
    this.currentPage = 1;
    this.loadVendors();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Vendors',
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
    ref.afterClosed().subscribe((result: Record<string, unknown> | null) => {
      if (result === null) return;
      this.onSelectStatusChange((result['status'] as VendorFilter) || 'All');
    });
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.loadVendors();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadVendors();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadVendors();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadVendors();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadVendors();
    }
  }

  trackByVendorId(_: number, vendor: Vendor): string {
    return vendor.id;
  }

  /* ------------------- Modal handling ------------------- */
  onAddNewVendor(): void {
    const isMobile = window.innerWidth < 768;
    const width = isMobile ? '100vw' : '32vw';

    const dialogRef = this.dialog.open(InventorySuppliersModalComponent, {
      width,
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: {
        vendor: null
      }
    });

    dialogRef.afterClosed().subscribe(
      (saved: boolean) => {
        if (saved) {
          this.currentPage = 1;
          this.loadVendors();
        }
      }
    );
  }

  onEditVendor(vendor: Vendor): void {
    const isMobile = window.innerWidth < 768;
    const width = isMobile ? '100vw' : '32vw';

    const dialogRef = this.dialog.open(InventorySuppliersModalComponent, {
      width,
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: {
        vendor: { ...vendor }
      }
    });

    dialogRef.afterClosed().subscribe(
      (saved: boolean) => {
        if (saved) {
          this.loadVendors();
        }
      }
    );
  }

  onDeleteVendor(vendor: Vendor): void {
    this.confirmService.confirmDelete(vendor.vendorName || vendor.name || '').subscribe(confirmed => {
      if (confirmed) {
        this.isLoading = true;
        this.cdr.markForCheck();
        this.inventoryService.deleteVendor(vendor.id).subscribe({
          next: (res: { success: boolean; message?: string }) => {
            if (res?.success) {
              this.apiService.openSnackBar(res.message || 'Vendor deleted successfully.', 'SUCCESS');
              this.currentPage = 1;
              this.loadVendors();
            } else {
              this.isLoading = false;
              this.cdr.markForCheck();
            }
          },
          error: () => {
            this.isLoading = false;
            this.cdr.markForCheck();
          }
        });
      }
    });
  }
}
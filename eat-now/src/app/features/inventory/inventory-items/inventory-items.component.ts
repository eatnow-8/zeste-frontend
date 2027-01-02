import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryItemsModalComponent } from '../inventory-items-modal/inventory-items-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';

export type ItemStatusFilter = 'All' | 'Active' | 'Inactive';

export interface InventoryItem {
  id: string;
  itemName: string;
  itemTypeId: string;
  itemTypeName?: string;
  uom?: 'NOS' | 'KG' | 'GRAM' | 'LTR' | 'ML' | 'METER' | 'CM' | 'BOX' | 'PACK';
  trackExpiry?: boolean;
  shelfLifeDays?: number | null;
  active: boolean;
  tenantId?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-inventory-items',
  templateUrl: './inventory-items.component.html',
  styleUrl: './inventory-items.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsComponent implements OnInit {
  public selectedStatusFilter: ItemStatusFilter = 'All';
  public searchText = '';
  public isLoading = false;
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public items: InventoryItem[] = [];
  public displayedColumns: string[] = ['itemName', 'itemTypeName', 'status', 'actions'];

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
      { label: 'Items', url: '/core/inventory/items' }
    ]);
    this.loadItems();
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

  get currentPageDisplay(): number { return this.currentPage + 1; }

  get hasActiveFilters(): boolean { return this.selectedStatusFilter !== 'All'; }

  loadItems(): void {
    this.isLoading = true;
    this.loadError = false;
    // The server search covers every page and includes inactive rows; get-all (used by pickers) does not.
    const criteria: { field: string; operator: string; value: string | boolean }[] = [];
    if (this.searchText.trim()) {
      criteria.push({ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() });
    }
    if (this.selectedStatusFilter !== 'All') {
      criteria.push({ field: 'active', operator: 'EQUALS', value: this.selectedStatusFilter === 'Active' });
    }

    this.inventoryService.searchItems(criteria, this.currentPage, this.pageSize).subscribe({
      next: (res: any) => {
        if (res?.success) {
          const data: InventoryItem[] = res.responseObject || [];
          this.items = data;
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

  onSearch(): void {
    this.currentPage = 0;
    this.loadItems();
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.currentPage = 0;
    this.loadItems();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Items',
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
      this.selectedStatusFilter = (result['status'] as ItemStatusFilter) || 'All';
      this.currentPage = 0;
      this.loadItems();
    });
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = 10;
    this.currentPage = 0;
    this.loadItems();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadItems();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.loadItems();
  }

  prevPage(): void {
    if (this.currentPage > 0) { this.currentPage--; this.loadItems(); }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadItems(); }
  }

  trackByItemId(_: number, item: InventoryItem): string { return item.id; }

  onAddNewItem(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryItemsModalComponent, {
      width: isMobile ? '100vw' : '600px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { item: null }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.currentPage = 0; this.loadItems(); }
    });
  }

  onEditItem(item: InventoryItem): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryItemsModalComponent, {
      width: isMobile ? '100vw' : '600px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { item: { ...item } }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.loadItems(); }
    });
  }

  onDeleteItem(item: InventoryItem): void {
    this.confirmService.confirmDelete(item.itemName).subscribe(confirmed => {
      if (confirmed) {
        this.inventoryService.deleteItem(item.id).subscribe({
          next: (res: any) => {
            if (res?.success) {
              this.apiService.openSnackBar(res.message || 'Item deleted.', 'SUCCESS');
              this.loadItems();
            }
          }
        });
      }
    });
  }
}

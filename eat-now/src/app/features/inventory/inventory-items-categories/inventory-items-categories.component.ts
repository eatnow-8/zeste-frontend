import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryItemsCategoriesModalComponent } from '../inventory-items-categories-modal/inventory-items-categories-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
export type CategoryStatusFilter = 'All' | 'Active' | 'Inactive';

export interface InventoryCategory {
  id: string;
  itemTypeName: string;
  name: string;
  description?: string;
  parentId?: string | null;
  isActive: boolean;
  active?: boolean;
  tenantId?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-inventory-items-categories',
  templateUrl: './inventory-items-categories.component.html',
  styleUrl: './inventory-items-categories.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsCategoriesComponent implements OnInit {
  public selectedStatusFilter: CategoryStatusFilter = 'All';
  public searchText = '';
  public isLoading = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public allCategories: InventoryCategory[] = [];
  public pagedCategories: InventoryCategory[] = [];
  public displayedColumns: string[] = ['name', 'description', 'status', 'actions'];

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
      { label: 'Item Types', url: '/core/inventory/items-categories' }
    ]);
    this.loadCategories();
  }

  get totalItems(): number { return this.totalCount; }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get currentPageDisplay(): number { return this.currentPage + 1; }

  loadCategories(): void {
    this.isLoading = true;

    const obs = this.searchText.trim()
      ? this.inventoryService.searchItemTypes(
          [{ field: 'itemTypeName', operator: 'LIKE', value: this.searchText.trim() }],
          this.currentPage, this.pageSize
        )
      : this.inventoryService.getAllItemTypes(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          let data: InventoryCategory[] = (res.responseObject || []).map((item: any) => this.mapToCategory(item));
          if (this.selectedStatusFilter !== 'All') {
            const active = this.selectedStatusFilter === 'Active';
            data = data.filter(c => c.isActive === active);
          }
          this.allCategories = data;
          this.pagedCategories = data;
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

  private mapToCategory(item: any): InventoryCategory {
    return {
      id: item.id,
      itemTypeName: item.itemTypeName,
      name: item.itemTypeName,
      description: item.description,
      parentId: null,
      isActive: item.active ?? true,
      active: item.active,
      tenantId: item.tenantId,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt
    };
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.currentPage = 0;
    this.loadCategories();
  }

  onSelectStatusChange(value: CategoryStatusFilter): void {
    this.selectedStatusFilter = value;
    this.currentPage = 0;
    this.loadCategories();
  }

  onFilter(): void {
    const order: CategoryStatusFilter[] = ['All', 'Active', 'Inactive'];
    const idx = order.indexOf(this.selectedStatusFilter);
    this.onSelectStatusChange(order[(idx + 1) % order.length]);
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 0;
    this.loadCategories();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadCategories();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.loadCategories();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadCategories();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadCategories();
    }
  }

  trackByCategoryId(_: number, category: InventoryCategory): string {
    return category.id;
  }

  getParentName(_parentId?: string | null): string | undefined {
    return undefined;
  }

  onAddNewCategory(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryItemsCategoriesModalComponent, {
      width: isMobile ? '100vw' : '600px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { category: null, existingCategories: [] }
    });

    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) {
        this.currentPage = 0;
        this.loadCategories();
      }
    });
  }

  onEditCategory(category: InventoryCategory): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryItemsCategoriesModalComponent, {
      width: isMobile ? '100vw' : '600px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { category: { ...category }, existingCategories: [] }
    });

    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) {
        this.loadCategories();
      }
    });
  }

  onDeleteCategory(_category: InventoryCategory): void {
    this.apiService.openSnackBar('Delete is not supported for Item Types.', 'WARN');
  }
}

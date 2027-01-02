import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { InventoryItemsCategoriesModalComponent } from '../inventory-items-categories-modal/inventory-items-categories-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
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
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public allCategories: InventoryCategory[] = [];
  public pagedCategories: InventoryCategory[] = [];
  public displayedColumns: string[] = ['name', 'description', 'status', 'actions'];

  /** True once the first list call has answered (avoids flashing the set-up prompt while loading). */
  public hasLoaded = false;
  public isSeeding = false;
  private readonly destroyRef = inject(DestroyRef);

  /** Spec: offer "Set up hostel categories" only when the hostel has no categories at all. */
  get showSeedDefaults(): boolean {
    return this.hasLoaded && !this.isLoading && this.totalCount === 0
      && !this.searchText.trim() && this.selectedStatusFilter === 'All';
  }

  constructor(
    private dialog: MatDialog,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private confirmService: ConfirmService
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
    this.loadError = false;

    // The server search covers every page and includes inactive rows; get-all (used by pickers) does not.
    const criteria: { field: string; operator: string; value: string | boolean }[] = [];
    if (this.searchText.trim()) {
      criteria.push({ field: 'itemTypeName', operator: 'LIKE', value: this.searchText.trim() });
    }
    if (this.selectedStatusFilter !== 'All') {
      criteria.push({ field: 'active', operator: 'EQUALS', value: this.selectedStatusFilter === 'Active' });
    }

    this.inventoryService.searchItemTypes(criteria, this.currentPage, this.pageSize).subscribe({
      next: (res: any) => {
        if (res?.success) {
          const data: InventoryCategory[] = (res.responseObject || []).map((item: any) => this.mapToCategory(item));
          this.allCategories = data;
          this.pagedCategories = data;
          this.totalCount = res.totalCount ?? data.length;
        } else if (res && res.success === false && res.message) {
          this.apiService.openSnackBar(res.message, 'ERROR');
        }
        this.hasLoaded = true;
        this.loadError = !res?.success;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.hasLoaded = true;
        this.loadError = true; this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * item-type/seed-defaults: adds the ready-made hostel categories (kitchen, housekeeping, toiletries...).
   * Safe to call again (existing categories are skipped), but it is only offered while the list is empty.
   */
  onSeedDefaults(): void {
    if (this.isSeeding) return;
    this.confirmService.confirm(
      'Set up hostel categories',
      'This adds the ready-made hostel categories (kitchen, housekeeping, toiletries and more). You can edit or add to them afterwards.',
      { confirmText: 'Add categories', type: 'info' }
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmed => {
      if (!confirmed) return;
      const before = this.totalCount;
      this.isSeeding = true;
      this.cdr.markForCheck();
      this.inventoryService.seedDefaultItemTypes().pipe(
        switchMap(res => {
          if (!res?.success) throw { businessMessage: res?.message || 'Could not set up the default categories.' };
          this.selectedStatusFilter = 'All';
          this.searchText = '';
          this.currentPage = 0;
          return this.inventoryService.getAllItemTypes(0, this.pageSize).pipe(
            // keep the seed response next to the refreshed list for the created count
            map((list: any) => ({ seed: res, list }))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe({
        next: ({ seed, list }) => {
          if (list?.success) {
            const data: InventoryCategory[] = (list.responseObject || []).map((item: any) => this.mapToCategory(item));
            this.allCategories = data;
            this.pagedCategories = data;
            this.totalCount = list.totalCount ?? data.length;
          }
          const created = this.createdCount(seed?.responseObject, this.totalCount - before);
          this.apiService.openSnackBar(
            created > 0
              ? `${created} default ${created === 1 ? 'category was' : 'categories were'} added.`
              : 'Default categories are already set up; nothing new was added.',
            created > 0 ? 'SUCCESS' : 'WARN'
          );
          this.isSeeding = false;
          this.hasLoaded = true;
          this.cdr.markForCheck();
        },
        error: (err: unknown) => {
          // HTTP errors were already toasted by ApiService; only business (success:false) errors are shown here.
          const message = (err as { businessMessage?: string } | null)?.businessMessage;
          if (message) this.apiService.openSnackBar(message, 'ERROR');
          this.isSeeding = false;
          this.cdr.markForCheck();
        }
      });
    });
  }

  /** The seed response may be the created list, a number, or an object with a count; else use the list growth. */
  private createdCount(response: unknown, fallback: number): number {
    if (Array.isArray(response)) return response.length;
    if (typeof response === 'number') return response;
    if (response && typeof response === 'object') {
      const r = response as Record<string, unknown>;
      for (const key of ['created', 'createdCount', 'count', 'inserted', 'added']) {
        const v = r[key];
        if (typeof v === 'number') return v;
        if (Array.isArray(v)) return v.length;
      }
    }
    return Math.max(0, fallback);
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
}

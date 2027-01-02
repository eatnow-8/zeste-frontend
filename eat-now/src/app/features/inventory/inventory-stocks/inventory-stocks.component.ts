import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { InventoryStocksModalComponent } from '../inventory-stocks-modal/inventory-stocks-modal.component';
import { InventoryManagementService } from '../services/inventory-management.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

export interface InventoryStock {
  id: string;
  itemId: string;
  itemName?: string;
  itemTypeId?: string;
  itemTypeName?: string;
  warehouseId: string;
  warehouseName?: string;
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  rtoQty: number;
  minCapacity: number;
  maxCapacity: number;
  tenantId?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-inventory-stocks',
  templateUrl: './inventory-stocks.component.html',
  styleUrl: './inventory-stocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryStocksComponent implements OnInit {
  public searchText = '';
  public isLoading = false;
  public loadError = false;

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public stocks: InventoryStock[] = [];
  public displayedColumns: string[] = ['itemName', 'warehouseName', 'availableQty', 'reservedQty', 'damagedQty', 'minCapacity', 'maxCapacity', 'actions'];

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
      { label: 'Stock Level', url: '/core/inventory/stocks' }
    ]);
    this.loadStocks();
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

  loadStocks(): void {
    this.isLoading = true;
    this.loadError = false;
    const obs = this.searchText.trim()
      ? this.inventoryService.searchStocks(
          [{ field: 'itemName', operator: 'LIKE', value: this.searchText.trim() }],
          this.currentPage, this.pageSize
        )
      : this.inventoryService.getAllStocks(this.currentPage, this.pageSize);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.stocks = res.responseObject || [];
          this.totalCount = res.totalCount ?? this.stocks.length;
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
    this.loadStocks();
  }

  onReset(): void {
    this.searchText = '';
    this.pageSize = 10;
    this.currentPage = 0;
    this.loadStocks();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadStocks();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.loadStocks();
  }

  prevPage(): void {
    if (this.currentPage > 0) { this.currentPage--; this.loadStocks(); }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.loadStocks(); }
  }

  trackByStockId(_: number, stock: InventoryStock): string { return stock.id; }

  getStockStatusClass(stock: InventoryStock): string {
    if (stock.availableQty === 0) return 'status-maintenance';
    if (stock.availableQty <= stock.minCapacity) return 'status-occupied';
    return 'status-available';
  }

  getStockStatusLabel(stock: InventoryStock): string {
    if (stock.availableQty === 0) return 'Out of Stock';
    if (stock.availableQty <= stock.minCapacity) return 'Low Stock';
    return 'In Stock';
  }

  onAddNew(): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryStocksModalComponent, {
      width: isMobile ? '100vw' : '700px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { stock: null }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.currentPage = 0; this.loadStocks(); }
    });
  }

  onEdit(stock: InventoryStock): void {
    const isMobile = window.innerWidth < 768;
    const dialogRef = this.dialog.open(InventoryStocksModalComponent, {
      width: isMobile ? '100vw' : '700px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { stock: { ...stock } }
    });
    dialogRef.afterClosed().subscribe((saved: boolean) => {
      if (saved) { this.loadStocks(); }
    });
  }

  onView(stock: InventoryStock): void {
    this.dialog.open(InventoryStocksModalComponent, {
      width: window.innerWidth < 768 ? '100vw' : '520px',
      maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true, backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false, autoFocus: false,
      data: { stock: { ...stock }, viewMode: true }
    });
  }
}

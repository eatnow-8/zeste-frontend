import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { PageSizeSelectComponent } from '../../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable, Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { InvResponse, InventoryBatch } from '../services/inventory.models';
import { BatchExpiryInfo, EXPIRY_WARNING_DAYS, batchExpiryInfo } from './batch-expiry';
import { InventoryBatchDetailsComponent } from './inventory-batch-details.component';

export type BatchSearchField = 'itemName' | 'batchNumber' | 'warehouseName';
export type BatchSortMode = 'newest' | 'expiry';

export interface BatchRow {
  batch: InventoryBatch;
  expiry: BatchExpiryInfo;
}

/**
 * Inventory > Batches (expiry).
 * List: inventory-batch/get-all; typed filter: inventory-batch/search; details: inventory-batch/inquiry.
 */
@Component({
  selector: 'app-inventory-batches',
  standalone: true,
  imports: [MatProgressSpinnerModule, PageSizeSelectComponent, CommonModule, FormsModule, MatCardModule, MatTableModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './inventory-batches.component.html',
  styleUrl: './inventory-batches.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryBatchesComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();
  private readonly load$ = new Subject<void>();

  readonly expiryWarningDays = EXPIRY_WARNING_DAYS;

  searchText = '';
  searchField: BatchSearchField = 'itemName';
  readonly searchFields: { value: BatchSearchField; label: string }[] = [
    { value: 'itemName', label: 'Item' },
    { value: 'batchNumber', label: 'Batch no.' },
    { value: 'warehouseName', label: 'Store' }
  ];
  sortMode: BatchSortMode = 'newest';

  isLoading = false;
  loadError = false;
  pageSizeOptions: number[] = [10, 25, 50];
  pageSize = 10;
  currentPage = 0;
  totalCount = 0;

  rows: BatchRow[] = [];
  displayedColumns: string[] = ['batchNumber', 'itemName', 'warehouseName', 'availableQty', 'expiryDate', 'status', 'actions'];

  constructor(
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private breadcrumbService: BreadcrumbService,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Batches', url: '/core/inventory/batches' }
    ]);

    // switchMap drops stale responses when the user pages or types quickly.
    this.load$.pipe(
      switchMap(() => {
        this.isLoading = true;
        this.loadError = false;
        this.cdr.markForCheck();
        return this.fetchPage().pipe(catchError(() => of(null)));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(res => this.applyPage(res));

    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      this.currentPage = 0;
      this.load$.next();
    });

    this.load$.next();
  }

  get isFiltered(): boolean { return !!this.searchText.trim(); }

  private get sortField(): string { return this.sortMode === 'expiry' ? 'expiryDate' : 'createdAt'; }
  private get sortOrder(): 'ASC' | 'DESC' { return this.sortMode === 'expiry' ? 'ASC' : 'DESC'; }

  private fetchPage(): Observable<InvResponse<InventoryBatch[]>> {
    if (this.isFiltered) {
      return this.inventoryService.searchBatches(
        [{ field: this.searchField, operator: 'LIKE', value: this.searchText.trim() }],
        this.currentPage, this.pageSize, this.sortField, this.sortOrder
      );
    }
    return this.inventoryService.getAllBatches(this.currentPage, this.pageSize, this.sortField, this.sortOrder);
  }

  private applyPage(res: InvResponse<InventoryBatch[]> | null): void {
    if (res?.success) {
      const batches = Array.isArray(res.responseObject) ? res.responseObject : [];
      const today = new Date();
      this.rows = batches.map(batch => ({ batch, expiry: batchExpiryInfo(batch.expiryDate, today) }));
      this.totalCount = res.totalCount ?? batches.length;
    } else {
      if (res && res.success === false && res.message) this.apiService.openSnackBar(res.message, 'ERROR');
      this.rows = [];
      this.totalCount = 0;
      this.loadError = true;
    }
    this.isLoading = false;
    this.cdr.markForCheck();
  }

  /** Counts on the current page, for the summary chips. */
  get expiredOnPage(): number { return this.rows.filter(r => r.expiry.level === 'expired').length; }
  get expiringOnPage(): number { return this.rows.filter(r => r.expiry.level === 'soon').length; }

  reload(): void { this.load$.next(); }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.search$.next(text.trim() + '|' + this.searchField);
  }

  onSearchFieldChange(field: BatchSearchField): void {
    this.searchField = field;
    if (this.isFiltered) {
      this.currentPage = 0;
      this.load$.next();
    }
  }

  onSortChange(mode: BatchSortMode): void {
    this.sortMode = mode;
    this.currentPage = 0;
    this.load$.next();
  }

  onReset(): void {
    this.searchText = '';
    this.searchField = 'itemName';
    this.sortMode = 'newest';
    this.search$.next('|itemName');
    this.currentPage = 0;
    this.load$.next();
  }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.load$.next();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.load$.next();
  }

  prevPage(): void {
    if (this.currentPage > 0) { this.currentPage--; this.load$.next(); }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) { this.currentPage++; this.load$.next(); }
  }

  trackByBatchId(_: number, row: BatchRow): string { return row.batch.id; }

  statusLabel(status?: string): string {
    if (!status) return '-';
    return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
  }

  onView(row: BatchRow): void {
    const isMobile = window.innerWidth < 768;
    this.dialog.open(InventoryBatchDetailsComponent, {
      width: isMobile ? '100vw' : '560px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { id: row.batch.id, preview: row.batch }
    });
  }
}

import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { InvResponse, VendorMapping } from '../services/inventory.models';
import { InventoryVendorMappingDetailsComponent } from './inventory-vendor-mapping-details.component';

export type VendorMappingSearchField = 'vendorName' | 'itemName' | 'warehouseName';

/**
 * Purchasing > Vendor item prices.
 * Unfiltered list: vendor-mapping/get-all. Typed filter: vendor-mapping/search. Details: vendor-mapping/inquiry.
 */
@Component({
  selector: 'app-inventory-vendor-mapping',
  templateUrl: './inventory-vendor-mapping.component.html',
  styleUrl: './inventory-vendor-mapping.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryVendorMappingComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();
  private readonly load$ = new Subject<void>();

  public searchText = '';
  public searchField: VendorMappingSearchField = 'vendorName';
  public readonly searchFields: { value: VendorMappingSearchField; label: string }[] = [
    { value: 'vendorName', label: 'Vendor' },
    { value: 'itemName', label: 'Item' },
    { value: 'warehouseName', label: 'Store' }
  ];

  public isLoading = false;
  public loadError = false;
  public pageSizeOptions: number[] = [10, 25, 50];
  public pageSize = 10;
  public currentPage = 0;
  public totalCount = 0;

  public mappings: VendorMapping[] = [];
  public displayedColumns: string[] = ['vendorName', 'itemName', 'warehouseName', 'createdAt', 'actions'];

  constructor(
    private breadcrumbService: BreadcrumbService,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Vendor Mapping', url: '/core/inventory/vendor-mapping' }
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

  private get isFiltered(): boolean {
    return !!this.searchText.trim();
  }

  private fetchPage(): Observable<InvResponse<VendorMapping[]>> {
    if (this.isFiltered) {
      return this.inventoryService.searchVendorMappings(
        [{ field: this.searchField, operator: 'LIKE', value: this.searchText.trim() }],
        this.currentPage, this.pageSize
      ) as Observable<InvResponse<VendorMapping[]>>;
    }
    return this.inventoryService.getAllVendorMappings(this.currentPage, this.pageSize);
  }

  private applyPage(res: InvResponse<VendorMapping[]> | null): void {
    if (res?.success) {
      this.mappings = Array.isArray(res.responseObject) ? res.responseObject : [];
      this.totalCount = res.totalCount ?? this.mappings.length;
    } else {
      if (res && res.success === false && res.message) this.apiService.openSnackBar(res.message, 'ERROR');
      this.mappings = [];
      this.totalCount = 0;
      this.loadError = true;
    }
    this.isLoading = false;
    this.cdr.markForCheck();
  }

  reload(): void { this.load$.next(); }

  get showingFrom(): number { return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1; }
  get showingTo(): number { return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get currentPageDisplay(): number { return this.currentPage + 1; }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.search$.next(text.trim() + '|' + this.searchField);
  }

  onSearchFieldChange(field: VendorMappingSearchField): void {
    this.searchField = field;
    if (this.isFiltered) {
      this.currentPage = 0;
      this.load$.next();
    }
  }

  onReset(): void {
    this.searchText = '';
    this.searchField = 'vendorName';
    this.search$.next('|vendorName');
    this.currentPage = 0;
    this.load$.next();
  }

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

  trackByMappingId(_: number, m: VendorMapping): string { return m.id; }

  onView(mapping: VendorMapping): void {
    const isMobile = window.innerWidth < 768;
    this.dialog.open(InventoryVendorMappingDetailsComponent, {
      width: isMobile ? '100vw' : '520px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { id: mapping.id, preview: mapping }
    });
  }
}

import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BranchViewDialogComponent } from '../branches-management/branch-view-dialog.component';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ClientOnboardingResponseData } from '../outlet-onboarding/models/onboarding.models';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfirmService } from '../../shared/services/confirm.service';
import { LoginService } from '../../auth/login.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../shared/search-filter-dialog/search-filter-dialog.component';
import { onSearchParam } from '../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-outlets',
  templateUrl: './outlets.component.html',
  styleUrl: './outlets.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageSizeSelectComponent, 
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule
  ]
})
export class OutletsComponent implements OnInit, OnDestroy {

  // Toolbar filters
  public searchText: string = '';
  public activeFilters: Record<string, any> = {};

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public totalItems = 0;
  public totalPages = 0;

  // Data
  public onboardings: ClientOnboardingResponseData[] = [];
  public loading = false;
  public displayedColumns: string[] = ['hostelName', 'type', 'owner', 'phone', 'city', 'status', 'actions'];
  public viewMode: 'grid' | 'list' = 'grid';

  // Card colors for grid
  private cardColors: string[] = ['#0F766E', '#9B2C47', '#6D28D9', '#D97706', '#2563EB', '#64748B'];

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  private readonly filterFields: FilterField[] = [
    { key: 'hostelName', label: 'Hostel Name', type: 'text', placeholder: 'e.g. Sunrise PG', icon: 'bi-building' },
    {
      key: 'hostelType', label: 'Hostel Type', type: 'select', icon: 'bi-gender-ambiguous',
      options: [
        { value: 'BOYS', label: 'Boys' },
        { value: 'GIRLS', label: 'Girls' },
        { value: 'COED', label: 'Co-Ed' }
      ]
    },
    { key: 'city', label: 'City', type: 'text', placeholder: 'e.g. Hyderabad', icon: 'bi-geo-alt' }
  ];

  constructor(
    private dialog: MatDialog,
    public router: Router,
    private onboardingService: ClientOnboardingService,
    private snackBar: MatSnackBar,
    private confirmService: ConfirmService,
    private loginService: LoginService,
    private cdr: ChangeDetectorRef
  ) { }

  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);

  ngOnInit(): void {
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.searchText = q; this.currentPage = 1; this.activeFilters = {}; }, () => this.loadOnboardings());
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(text => {
      this.searchText = text;
      this.currentPage = 1; // Reset to first page on search
      this.loadOnboardings();
    });
    this.loadOnboardings();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /* -------------------  Data Loading  ------------------- */
  loadOnboardings(): void {
    this.loading = true;
    this.cdr.markForCheck();

    const page = this.currentPage - 1;
    const hasFilters = Object.keys(this.activeFilters).length > 0;
    const hasSearch = !!this.searchText.trim();

    // Prepare filter object for server-side search
    const queryFilters = { ...this.activeFilters };
    if (hasSearch) {
      queryFilters['q'] = this.searchText.trim();
    }

    const request$ = (hasFilters || hasSearch)
      ? this.onboardingService.searchOnboardings(queryFilters, page, this.pageSize)
      : this.onboardingService.getAllOnboardings({ page, size: this.pageSize });

    request$.pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.loading = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.onboardings = (response.data.records || []).map((item: any) => {
            const total = item.totalBeds || (100 + (Math.floor(Math.random() * 50)));
            const occupied = item.occupiedBeds || Math.floor(Math.random() * total);
            const occupancyPercent = total > 0 ? (occupied / total) * 100 : 0;
            const revVal = item.revenue || (Math.random() * 15 + 2).toFixed(1);
            return {
              ...item,
              simulatedOccupancy: `${occupied}/${total}`,
              simulatedOccupancyPercent: occupancyPercent,
              simulatedRevenue: `₹${revVal}L`
            };
          });
          this.totalItems = response.data.totalCount || 0;
          this.totalPages = Math.ceil(this.totalItems / this.pageSize) || 1;
        } else {
          // Handle "No data found" or other non-success responses without snackbar if searching
          this.onboardings = [];
          this.totalItems = 0;
          this.totalPages = 1;
          
          // Only show snackbar if it's a real failure, not just "No data found"
          const isNoData = response.message?.toLowerCase().includes('no data') || 
                          response.message?.toLowerCase().includes('not found') ||
                          !response.message;
          
          if (!isNoData) {
            this.snackBar.open(response.message || 'Failed to load hostels', 'Close', { duration: 3000 });
          }
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.onboardings = [];
        this.totalItems = 0;
        this.totalPages = 1;
        this.snackBar.open('Error loading hostels. Please try again.', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  /* -------------------  Search (done by the server)  ------------------- */
  get filteredOnboardings(): ClientOnboardingResponseData[] {
    return this.onboardings;
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  /* -------------------  Pagination getters  ------------------- */
  get showingFrom(): number {
    return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, this.currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(this.totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  }

  /* -------------------  UI Actions  ------------------- */
  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Hostels',
      fields: this.filterFields,
      currentFilters: { ...this.activeFilters }
    };

    const dialogRef = this.dialog.open(SearchFilterDialogComponent, {
      width: '420px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true,
      disableClose: false,
      autoFocus: false,
      data
    });

    dialogRef.afterClosed().subscribe((result: Record<string, any> | null) => {
      if (result === null) return;
      this.activeFilters = result;
      this.cdr.markForCheck();
      this.currentPage = 1;
      this.loadOnboardings();
    });
  }

  onReset(): void {
    this.activeFilters = {};
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.loadOnboardings();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadOnboardings();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadOnboardings();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadOnboardings();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadOnboardings();
    }
  }

  trackById(_: number, item: ClientOnboardingResponseData): string {
    return item.id || '';
  }

  /* -------------------  Modal handling  ------------------- */
  onAddNewRoom(): void {
    this.router.navigate(['/core/outlet-onboarding']);
  }

  onViewDetail(item: ClientOnboardingResponseData): void {
    if (!item.id) { this.snackBar.open('Hostel ID not found.', 'Close', { duration: 3000 }); return; }
    const index = this.filteredOnboardings.indexOf(item);
    this.dialog.open(BranchViewDialogComponent, {
      ...SIDE_PANEL_CONFIG,
      width: '760px',
      data: { id: item.id, color: this.getCardColor(Math.max(index, 0)) }
    });
  }

  onEditRoom(item: ClientOnboardingResponseData): void {
    if (this.isCeo) {
      this.router.navigate(['/core/outlet-onboarding'], { queryParams: { id: item.id, mode: 'ceo_edit', from: 'list' } });
    } else {
      this.router.navigate(['/core/outlet-onboarding'], { queryParams: { id: item.id } });
    }
  }

  onDeleteRoom(item: ClientOnboardingResponseData): void {
    this.confirmService.confirmDelete(item.hostelName ?? '').subscribe(confirmed => {
      if (confirmed) {
        this.snackBar.open('Delete functionality coming soon', 'Close', { duration: 2000 });
      }
    });
  }

  get isCeo(): boolean {
    return this.loginService.hasAnyRole(['CEO']);
  }

  get isSuperAdmin(): boolean {
    return this.loginService.hasAnyRole(['SUPER_ADMIN']);
  }

  /* -------------------  Grid View Helpers  ------------------- */
  getCardColor(index: number): string {
    return this.cardColors[index % this.cardColors.length];
  }

  getOccupancy(item: any): string {
    return item.simulatedOccupancy || '0/100';
  }

  getOccupancyPercent(item: any): number {
    return item.simulatedOccupancyPercent || 0;
  }

  getRevenue(item: any): string {
    return item.simulatedRevenue || '₹0L';
  }

  get totalBedsCount(): number {
    return this.onboardings.reduce((sum, item: any) => {
      const parts = (item.simulatedOccupancy || '0/0').split('/');
      return sum + (parseInt(parts[1]) || 0);
    }, 0);
  }

  get occupiedBedsCount(): number {
    return this.onboardings.reduce((sum, item: any) => {
      const parts = (item.simulatedOccupancy || '0/0').split('/');
      return sum + (parseInt(parts[0]) || 0);
    }, 0);
  }

  toggleViewMode(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
    this.cdr.markForCheck();
  }
}

import { Subscription } from 'rxjs';
import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { SelectionModel } from '@angular/cdk/collections';
import { StaffService, StaffMember } from '../staff-onboarding/services/staff.service';
import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { FileService } from '../../shared/services/file.service';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../shared/search-filter-dialog/search-filter-dialog.component';
import { onSearchParam } from '../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';


@Component({
  selector: 'app-staff-onboarding-get-all',
  templateUrl: './staff-onboarding-get-all.component.html',
  styleUrl: './staff-onboarding-get-all.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LiveSearchDirective, PageSizeSelectComponent, 
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule
  ]
})
export class StaffOnboardingGetAllComponent implements OnInit, OnDestroy {

  public activeFilters: Record<string, any> = {};
  public searchText: string = '';

  private searchSubject = new Subject<string>();

  private readonly filterFields: FilterField[] = [
    { key: 'role', label: 'Role', type: 'text', placeholder: 'e.g. Cook', icon: 'bi-person-badge' },
    {
      key: 'shiftType', label: 'Shift', type: 'select', icon: 'bi-clock',
      options: [
        { value: 'DAY', label: 'Day' },
        { value: 'NIGHT', label: 'Night' }
      ]
    }
  ];

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;

  // Data
  public staffRecords: StaffMember[] = [];
  public totalRecords = 0;
  public isLoading = false;
  public loadFailed = false;
  /** Photo data URL by storage key. */
  public photos: Record<string, string> = {};
  public displayedColumns: string[] = ['name', 'role', 'hostel', 'phone', 'joined', 'status', 'actions'];
  public selection = new SelectionModel<StaffMember>(true, []);

  constructor(
    private staffService: StaffService,
    private apiService: ApiService,
    private dialog: MatDialog,
    public router: Router,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef
  ) { }

  private readonly files = inject(FileService);
  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);

  ngOnInit(): void {
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.searchText = q; this.activeFilters = {}; this.currentPage = 1; }, () => this.loadStaff());
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.cdr.markForCheck();
    });
    this.loadStaff();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  private loadSub?: Subscription;

  loadStaff(): void {
    // Typing searches again: a slow earlier answer must not overwrite the newer one.
    this.loadSub?.unsubscribe();
    this.isLoading = true;
    this.loadFailed = false;
    const text = this.searchText.trim();
    const filters = { ...this.activeFilters, ...(text ? { q: text } : {}) };
    const request$ = Object.keys(filters).length > 0
      ? this.staffService.searchStaff(filters, this.currentPage - 1, this.pageSize)
      : this.staffService.getAllStaff(this.currentPage - 1, this.pageSize);

    this.loadSub = request$.subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success && res.data) {
          this.staffRecords = res.data.records || [];
          this.totalRecords = res.data.totalCount || 0;
          this.loadPhotos();
        } else {
          // Handle "No data found" or other non-success responses without snackbar
          this.staffRecords = [];
          this.totalRecords = 0;

          const isNoData = res.message?.toLowerCase().includes('no data') || 
                          res.message?.toLowerCase().includes('not found') ||
                          !res.message;

          // The interceptor shows the reason.
          this.loadFailed = !isNoData;
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.staffRecords = [];
        this.totalRecords = 0;
        this.loadFailed = true;
        this.cdr.markForCheck();
      }
    });
  }

  private loadPhotos(): void {
    for (const key of this.staffRecords.map(s => s.profilePhotoUrl || '')) {
      if (!key || this.photos[key]) continue;
      // A stored key is not a URL. Without the picture the initials are shown.
      this.files.imageSrc(key).subscribe({
        next: src => {
          this.photos[key] = src;
          this.cdr.markForCheck();
        },
        error: () => {}
      });
    }
  }

  /* -------------------  Pagination getters  ------------------- */

  get totalItems(): number {
    return this.totalRecords;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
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

  /* -------------------  Search  ------------------- */
  /** The server has already searched: every page of matches, not only the loaded one. */
  get filteredStaff(): StaffMember[] {
    return this.staffRecords;
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadStaff();
  }

  /* -------------------  Filter / Toolbar actions  ------------------- */

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Staff',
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
      this.loadStaff();
    });
  }

  onReset(): void {
    this.activeFilters = {};
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.loadStaff();
  }

  /* -------------------  Pagination actions  ------------------- */

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadStaff();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadStaff();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadStaff();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadStaff();
    }
  }

  trackByStaffId(_: number, staff: StaffMember): string {
    return staff.id || '';
  }

  /* -------------------  Selection  ------------------- */

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.staffRecords.length;
    return numSelected === numRows && numRows > 0;
  }

  toggleAllRows() {
    if (this.isAllSelected()) {
      this.selection.clear();
      return;
    }
    this.selection.select(...this.staffRecords);
  }

  /* -------------------  Navigation / CRUD  ------------------- */

  onAddNewStaff(): void {
    // Opens your onboarding popup/page
    this.router.navigate(['/core/staff-onboarding']);
  }

  onEditStaff(staff: StaffMember): void {
    // Pass id if required by onboarding route
    this.router.navigate(['/core/staff-onboarding'], {
      queryParams: { id: staff.id }
    });
  }

  /** Marks a person as left, or back again. Their record is kept. */
  onToggleActive(staff: StaffMember): void {
    const leaving = staff.active !== false;
    const name = `${staff.firstName} ${staff.lastName}`;
    this.confirmService
      .confirm(
        leaving ? 'Mark as left' : 'Mark as active',
        leaving
          ? `Mark ${name} as left? This does not block their sign-in: also deactivate their login under Users.`
          : `Mark ${name} as active again?`,
        { confirmText: leaving ? 'Mark as left' : 'Mark as active' }
      )
      .subscribe(confirmed => {
        if (!confirmed || !staff.id) return;
        this.staffService.updateStaff({ id: staff.id, active: !leaving }).subscribe({
          next: res => {
            if (!res?.success) return;
            this.apiService.openSnackBar(leaving ? `${name} marked as left` : `${name} marked as active`, 'SUCCESS');
            this.loadStaff();
          },
          // ApiService already showed the reason.
          error: () => {}
        });
      });
  }
}
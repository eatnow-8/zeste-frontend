import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { StaffService, StaffMember } from '../staff-onboarding/services/staff.service';
import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';

type StaffStatus = 'Active' | 'Inactive' | 'On Leave' | 'Terminated';

@Component({
  selector: 'app-staff-onboarding-get-all',
  templateUrl: './staff-onboarding-get-all.component.html',
  styleUrl: './staff-onboarding-get-all.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    MatProgressSpinnerModule
  ]
})
export class StaffOnboardingGetAllComponent implements OnInit, OnDestroy {

  // Toolbar filter
  public selectedStatusFilter: 'All' | StaffStatus = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;

  // Data
  public staffRecords: StaffMember[] = [];
  public totalRecords = 0;
  public isLoading = false;
  public displayedColumns: string[] = ['name', 'role', 'contact', 'salary', 'shift', 'actions'];

  constructor(
    private staffService: StaffService,
    private apiService: ApiService,
    public router: Router,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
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

  loadStaff(): void {
    this.isLoading = true;
    this.staffService.getAllStaff(this.currentPage - 1, this.pageSize).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success && res.data) {
          this.staffRecords = res.data.records;
          this.totalRecords = res.data.totalCount;
          this.cdr.markForCheck();
        } else {
          this.apiService.openSnackBar(res.message || 'Failed to load staff records', 'ERROR');
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.apiService.openSnackBar(err.message || 'Error fetching staff', 'ERROR');
      }
    });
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
  get filteredStaff(): StaffMember[] {
    const q = this.searchText.trim().toLowerCase();
    if (!q) return this.staffRecords;
    return this.staffRecords.filter(staff =>
      (`${staff.firstName} ${staff.lastName}`.toLowerCase().includes(q)) ||
      (staff.role?.toLowerCase().includes(q)) ||
      (staff.mobileNumber?.toLowerCase().includes(q))
    );
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  /* -------------------  Filter / Toolbar actions  ------------------- */

  onSelectStatusChange(value: 'All' | StaffStatus): void {
    this.selectedStatusFilter = value;
    this.currentPage = 1;
    // For demo, we just reload all. Ideally send filter to searchStaff
    this.loadStaff();
  }

  // Demo: clicking Filter cycles through statuses
  onFilter(): void {
    const order: Array<'All' | StaffStatus> = [
      'All',
      'Active',
      'Inactive',
      'On Leave',
      'Terminated'
    ];
    const idx = order.indexOf(this.selectedStatusFilter);
    this.onSelectStatusChange(order[(idx + 1) % order.length]);
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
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

  onDeleteStaff(staff: StaffMember): void {
    this.confirmService.confirmDelete(`${staff.firstName} ${staff.lastName}`).subscribe(confirmed => {
      if (confirmed) {
        // API call to delete needed, but not provided. Will simulate/refresh for now.
        this.apiService.openSnackBar('Delete functionality pending API', 'INFO');
      }
    });
  }
}
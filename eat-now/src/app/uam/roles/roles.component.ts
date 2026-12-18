import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { UamRole } from '../models/uam.models';
import { ConfirmService } from '../../shared/services/confirm.service';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../shared/search-filter-dialog/search-filter-dialog.component';

@Component({
  selector: 'app-roles',
  templateUrl: './roles.component.html',
  styleUrls: ['./roles.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RolesComponent implements OnInit, OnDestroy {

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalItems = 0;
  public totalPages = 0;

  // Data
  public roles: UamRole[] = [];
  public loading = false;

  // Quick search text
  public searchText = '';

  // Active filters
  public activeFilters: Record<string, any> = {};

  // Table Columns
  public displayedColumns: string[] = ['roleName', 'description', 'privilegesCount', 'actions'];

  private destroy$ = new Subject<void>();

  private readonly filterFields: FilterField[] = [
    { key: 'roleName', label: 'Role Name', type: 'text', placeholder: 'e.g. ADMIN', icon: 'bi-shield' }
  ];

  constructor(
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    public router: Router,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.loadRoles();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadRoles(): void {
    this.loading = true;
    const page = this.currentPage - 1;

    // Combine activeFilters and quick search text
    const searchParams = { ...this.activeFilters };
    if (this.searchText.trim()) {
      searchParams['roleName'] = this.searchText.trim();
    }

    const hasFilters = Object.keys(searchParams).length > 0;

    const request$ = hasFilters
      ? this.uamService.searchRoles(searchParams, page, this.pageSize)
      : this.uamService.getAllRoles(page, this.pageSize);

    request$.pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.loading = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.roles = response.data.content || [];
          this.totalItems = response.data.totalElements || 0;
          this.totalPages = response.data.totalPages || Math.ceil(this.totalItems / this.pageSize);
          this.cdr.markForCheck();
        } else {
          this.snackBar.open(response.message || 'Failed to load roles', 'Close', { duration: 3000 });
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'Error loading roles. Please try again.', 'Close', { duration: 3000 });
      }
    });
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

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  /* -------------------  UI Actions  ------------------- */
  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Roles',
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
      if (result === null) return; // cancelled
      this.activeFilters = result;
      this.currentPage = 1;
      this.loadRoles();
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadRoles();
  }

  onReset(): void {
    this.activeFilters = {};
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[1] || 10;
    this.currentPage = 1;
    this.loadRoles();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadRoles();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadRoles();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadRoles();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadRoles();
    }
  }

  trackByRoleId(_: number, role: UamRole): string {
    return role.id || role.roleName;
  }

  /* -------------------  CRUD / Modal handling  ------------------- */
  onAddNewRole(): void {
    this.router.navigate(['/access/role-details']);
  }

  onEditRole(role: UamRole): void {
    const roleId = role.id;
    this.router.navigate(['/access/role-details'], { queryParams: { id: roleId } });
  }

  onDeleteRole(role: UamRole): void {
    this.confirmService.confirmDelete(role.roleName).subscribe(confirmed => {
      if (confirmed) {
        // API call to delete coming soon
        this.snackBar.open('Delete functionality coming soon', 'Close', { duration: 2000 });
      }
    });
  }
}

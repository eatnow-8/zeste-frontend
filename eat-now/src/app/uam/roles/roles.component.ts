import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { UamRole } from '../models/uam.models';
import { ConfirmService } from '../../shared/services/confirm.service';

@Component({
  selector: 'app-roles',
  templateUrl: './roles.component.html',
  styleUrls: ['./roles.component.scss']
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

  // Table Columns
  public displayedColumns: string[] = ['roleName', 'description', 'privilegesCount', 'actions'];

  private destroy$ = new Subject<void>();

  constructor(
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    public router: Router,
    private confirmService: ConfirmService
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

    this.uamService.getAllRoles(this.currentPage - 1, this.pageSize)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loading = false)
      )
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.roles = response.data.content || [];
            this.totalItems = response.data.totalElements || 0;
            this.totalPages = response.data.totalPages || Math.ceil(this.totalItems / this.pageSize);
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

  /* -------------------  UI Actions  ------------------- */
  onFilter(): void {
    // Add filtering logic if needed
  }

  onReset(): void {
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
    this.router.navigate(['/uam/role-details']);
  }

  onEditRole(role: UamRole): void {
    const roleId = role.id;
    this.router.navigate(['/uam/role-details'], { queryParams: { id: roleId } });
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
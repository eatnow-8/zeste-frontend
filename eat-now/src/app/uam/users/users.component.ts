import { Subscription } from 'rxjs';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { SelectionModel } from '@angular/cdk/collections';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { UamUser } from '../models/uam.models';
import { ConfirmService } from '../../shared/services/confirm.service';
import { LoginService } from '../../auth/login.service';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../shared/search-filter-dialog/search-filter-dialog.component';

@Component({
  selector: 'app-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsersComponent implements OnInit, OnDestroy {

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalItems = 0;
  public totalPages = 0;

  // Data
  public users: UamUser[] = [];
  public loading = false;

  // Quick search text
  public searchText = '';

  // Active filters
  public activeFilters: Record<string, any> = {};

  // Table Columns
  public displayedColumns: string[] = ['username', 'email', 'roleNames', 'createdAt', 'active', 'actions'];
  public selection = new SelectionModel<UamUser>(true, []);

  private destroy$ = new Subject<void>();

  private readonly filterFields: FilterField[] = [
    { key: 'username', label: 'Username', type: 'text', placeholder: 'e.g. john', icon: 'bi-person' },
    { key: 'email', label: 'Email', type: 'text', placeholder: 'e.g. john@example.com', icon: 'bi-envelope' }
  ];

  constructor(
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private router: Router,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private loginService: LoginService
  ) { }

  /** The logged-in user cannot deactivate themselves. */
  isSelf(user: UamUser): boolean {
    const me = (this.loginService.getUsername() || '').trim().toLowerCase();
    return !!me && ((user.username || '').trim().toLowerCase() === me || (user.email || '').trim().toLowerCase() === me);
  }

  ngOnInit(): void {
    this.loadUsers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadSub?: Subscription;

  loadUsers(): void {
    // Typing searches again: a slow earlier answer must not overwrite the newer one.
    this.loadSub?.unsubscribe();
    this.loading = true;
    const page = this.currentPage - 1;

    // Combine activeFilters and quick search text
    const searchParams = { ...this.activeFilters };
    if (this.searchText.trim()) {
      searchParams['username'] = this.searchText.trim();
    }

    const hasFilters = Object.keys(searchParams).length > 0;

    const request$ = hasFilters
      ? this.uamService.searchUsers(searchParams, page, this.pageSize)
      : this.uamService.getAllUsers(page, this.pageSize);

    this.loadSub = request$.pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.loading = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.users = response.data.content || [];
          this.totalItems = response.data.totalElements || 0;
          this.totalPages = response.data.totalPages || Math.ceil(this.totalItems / this.pageSize);
          this.cdr.markForCheck();
        } else {
          this.snackBar.open(response.message || 'Failed to load users', 'Close', { duration: 3000 });
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'Error loading users. Please try again.', 'Close', { duration: 3000 });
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
  onSearch(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Users',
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
      this.loadUsers();
    });
  }

  onReset(): void {
    this.activeFilters = {};
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[1] || 10;
    this.currentPage = 1;
    this.loadUsers();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadUsers();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadUsers();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadUsers();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadUsers();
    }
  }

  trackByUserId(_: number, user: UamUser): string {
    return user.id || user.username;
  }

  getRoleBadgeClass(role: string): string {
    if (!role) return 'badge-role-default';

    const normalizedRole = role.toUpperCase().replace(/\s+/g, '_');

    switch (normalizedRole) {
      case 'CEO':         return 'badge-role-ceo';
      case 'SUPER_ADMIN': return 'badge-role-super-admin';
      case 'ADMIN':       return 'badge-role-admin';
      case 'PROPERTY_MANAGER':
      case 'FINANCE_MANAGER':
      case 'INVENTORY_MANAGER':
      case 'OPERATIONS_MANAGER': return 'badge-role-manager';
      case 'TENANT':
      case 'VENDOR':      return 'badge-role-user';
      case 'STAFF':       return 'badge-role-staff';
      default:            return 'badge-role-default';
    }
  }

  isAllSelected() {
    return this.selection.selected.length === this.users.length;
  }

  masterToggle() {
    this.isAllSelected()
      ? this.selection.clear()
      : this.users.forEach(row => this.selection.select(row));
  }

  checkboxLabel(row?: UamUser): string {
    if (!row) {
      return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.username}`;
  }

  /* -------------------  CRUD / Modal handling  ------------------- */
  onAddNewUser(): void {
    this.router.navigate(['/access/user-details']);
  }

  onEditUser(user: UamUser): void {
    this.router.navigate(['/access/user-details'], { queryParams: { id: user.id } });
  }

  onDeleteUser(user: UamUser): void {
    this.confirmService.confirmDelete(user.username).subscribe(confirmed => {
      if (confirmed) {
        this.snackBar.open('Delete functionality coming soon', 'Close', { duration: 2000 });
      }
    });
  }
}

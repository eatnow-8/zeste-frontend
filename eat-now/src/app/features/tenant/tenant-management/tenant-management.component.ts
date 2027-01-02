import { Subscription } from 'rxjs';
import { PlanLimitService } from '../../../shared/services/plan-limit.service';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, TemplateRef, inject, DestroyRef } from '@angular/core';
import { Subject } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { TenantImportDialogComponent } from '../tenant-import/tenant-import-dialog.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { TenantManagementModalComponent } from '../tenant-management-modal/tenant-management-modal.component';
import { SelectionModel } from '@angular/cdk/collections';
import { TenantService, TenantSummary } from '../../../shared/services/tenant.service';
import { Tenant } from '../../../common-library/model';
import { MatSnackBar } from '@angular/material/snack-bar';

// Tenant interface from model.ts is being used

import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { MatMenuModule } from '@angular/material/menu';
import { LoginService } from '../../../auth/login.service';
import { SecurityDepositDialogComponent, SecurityDepositDialogData } from '../security-deposit-dialog/security-deposit-dialog.component';
import { MoveOutDialogComponent, MoveOutDialogData } from '../move-out-dialog/move-out-dialog.component';
import { TransferDialogComponent, TransferDialogData } from '../transfer-dialog/transfer-dialog.component';
import { StayDateDialogComponent, StayDateDialogData } from '../stay-date-dialog/stay-date-dialog.component';
import { RentRevisionDialogComponent, RentRevisionDialogData } from '../rent-revision-dialog/rent-revision-dialog.component';
import { onSearchParam } from '../../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';
import { LiveSearchDirective } from '../../../common-library/directives/live-search.directive';

@Component({
  selector: 'app-tenant-management',
  templateUrl: './tenant-management.component.html',
  styleUrl: './tenant-management.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LiveSearchDirective, 
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatSlideToggleModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    EnCommonTableComponent
  ]
})
export class TenantManagementComponent implements OnInit, OnDestroy {
  readonly planLimit = inject(PlanLimitService);
  /** Only the owner can change the plan. */
  get isOwner(): boolean { return this.loginService.hasAnyRole(['SUPER_ADMIN']); }
  @ViewChild('moneyActionsTpl', { static: true }) moneyActionsTpl!: TemplateRef<unknown>;

  // Data
  private allTenants: Tenant[] = [];
  canImport = false;

  private searchSubject = new Subject<string>();
  public filteredTenants: Tenant[] = [];
  public pagedTenants: Tenant[] = [];

  // Table Columns
  public displayedColumns: string[] = ['fullName', 'email', 'phone', 'roomNumber', 'checkInDate', 'rentAmount', 'status', 'actions'];
  public selection = new SelectionModel<Tenant>(true, []);

  public tableColumns: TableColumn[] = [
    { key: 'fullName', header: 'Full Name', type: 'text', truncate: true, cssClass: 'f-14-m' },
    { key: 'email', header: 'Email', type: 'text', truncate: true, cssClass: 'f-14-r' },
    { key: 'phone', header: 'Phone', type: 'text', cssClass: 'f-14-r' },
    { key: 'roomNumber', header: 'Room No', type: 'text', cssClass: 'f-14-r' },
    { key: 'checkInDate', header: 'Check-in', type: 'date', dateFormat: 'MMM d, y', cssClass: 'f-14-r' },
    { key: 'rentAmount', header: 'Rent', type: 'currency-inr', cssClass: 'f-14-r' },
    { key: 'kyc', header: 'ID proof', type: 'text', cssClass: 'f-14-r', showInMobile: false },
    { key: 'enabled', header: 'Enable/Disable', type: 'toggle' },
    { key: 'actions', header: 'Actions', type: 'actions' },
    { key: 'moveOut', header: 'Deposit / exit', type: 'template', cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
  ];

  /** Move-out = deposits/settle + tenants/update, so it needs the right to update residents. */
  public readonly canMoveOut: boolean;
  public readonly canDelete: boolean;

  /** Tile numbers for the whole hostel; null while unknown (shown as a dash, never as 0). */
  public summary: TenantSummary | null = null;
  public loadError = '';

  // Filter: Fixed typo — "Inactive Chine" → "Inactive"
  public selectedCaseFilter: 'All' | 'Active' | 'Inactive' | 'Pending' | 'Left' = 'All';

  // Mobile search text
  public searchText: string = '';

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public totalCount = 0;
  public loading = false;

  // Active filters
  public activeFilters: Record<string, any> = {};

  public noDataMessage: string = 'No tenants found.';

  private readonly filterFields: FilterField[] = [
    { key: 'fullName', label: 'Full Name', type: 'text', placeholder: 'e.g. John Doe', icon: 'bi-person' },
    { key: 'email', label: 'Email', type: 'text', placeholder: 'e.g. john@example.com', icon: 'bi-envelope' },
    { key: 'roomNumber', label: 'Room Number', type: 'text', placeholder: 'e.g. 101', icon: 'bi-building' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
        { value: 'PENDING', label: 'Pending' },
        { value: 'LEFT', label: 'Left (moved out)' }
      ],
      icon: 'bi-check-circle'
    }
  ];

  constructor(
    private dialog: MatDialog,
    private tenantService: TenantService,
    private snackBar: MatSnackBar,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private loginService: LoginService
  ) {
    this.canMoveOut = this.loginService.hasPermission('RESIDENTS', 'EDIT');
    this.canDelete = this.loginService.hasPermission('RESIDENTS', 'DELETE');
    this.canImport = this.loginService.hasPermission('RESIDENTS', 'CREATE');
  }


  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);

  ngOnInit(): void {
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.searchText = q; this.currentPage = 1; this.activeFilters = {}; this.selectedCaseFilter = 'All'; }, () => this.loadTenants());
    // Static template query: available here, so the column is complete before the first render.
    this.tableColumns = this.tableColumns.map(col =>
      col.key === 'moveOut' ? { ...col, cellTemplate: this.moneyActionsTpl } : col);
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Management', url: '/core/tenant/management' }
    ]);
    // Server-side search: debounce input → reset to page 1 → re-fetch from API
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      // Removed automatic loadTenants() to respect "search on button click" request
      this.cdr.markForCheck();
    });
    this.loadTenants();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  private loadSummary(): void {
    this.tenantService.getSummary().subscribe({
      next: res => { this.summary = res.success && res.data ? res.data : null; this.cdr.markForCheck(); },
      error: () => { this.summary = null; this.cdr.markForCheck(); }
    });
  }

  private loadSub?: Subscription;

  loadTenants(): void {
    // Typing searches again: a slow earlier answer must not overwrite the newer one.
    this.loadSub?.unsubscribe();
    this.loading = true;
    this.loadError = '';
    this.loadSummary();
    const page = this.currentPage - 1;
    const hasSearch = this.searchText.trim().length > 0;
    const hasStatusFilter = this.selectedCaseFilter !== 'All';
    const hasActiveFilters = Object.keys(this.activeFilters).length > 0;

    // /tenants/search filters are literal matches on Tenant fields (zestecore SafeSearch):
    // free text goes to fullName, and the UI "status" maps to the boolean "active" field.
    const filters: Record<string, any> = {
      ...(hasSearch ? { q: this.searchText.trim() } : {}),
      ...(hasStatusFilter ? { status: this.selectedCaseFilter.toUpperCase() } : {}),
      ...this.activeFilters
    };
    const call$ = hasSearch || hasStatusFilter || hasActiveFilters
      ? this.tenantService.searchTenants(filters, page, this.pageSize)
      : this.tenantService.getTenants(page, this.pageSize);

    this.loadSub = call$.subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.allTenants = res.data.records.map((t: any) => ({
            ...t,
            status: !t.active ? 'Left' : t.status === 'INACTIVE' ? 'Inactive' : t.status === 'PENDING' ? 'Pending' : 'Active',
            enabled: t.status !== 'INACTIVE' && t.active !== false,
            kyc: t.idProofPath ? 'On file' : 'Pending'
          }));
          this.totalCount = res.data.totalCount;
          this.filteredTenants = this.allTenants;
          this.pagedTenants = this.allTenants;
          this.noDataMessage = 'No tenants found.';
        } else {
          this.filteredTenants = [];
          this.pagedTenants = [];
          this.totalCount = 0;
          this.noDataMessage = res.message || 'No matching tenants found';
          if (!res.success) this.loadError = res.message || 'Could not load tenants.';
        }
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.loading = false;
        this.filteredTenants = [];
        this.pagedTenants = [];
        this.totalCount = 0;
        this.loadError = err.error?.message || err.message || 'Could not load tenants.';
        this.cdr.markForCheck();
      }
    });
  }

  // Pagination Getters
  get totalItems(): number {
    return this.totalCount;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    if (this.totalItems === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  get isLoading(): boolean {
    return this.loading;
  }

  // Filter & Pagination Logic
  private applyAllFilters(): void {
    let list = this.applyStatusFilter(this.allTenants, this.selectedCaseFilter);
    this.filteredTenants = list;
    this.pagedTenants = this.filteredTenants;
  }

  onBulkImport(): void {
    // TODO: open bulk import dialog/sheet
  }

  onMessageTenant(tenant: Tenant): void {
    // TODO: open messaging/chat dialog for this tenant
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadTenants();
  }

  private applyStatusFilter(
    list: Tenant[],
    selected: 'All' | 'Active' | 'Inactive' | 'Pending' | 'Left'
  ): Tenant[] {
    if (selected === 'All') return [...list];
    return list.filter(t => t.status === selected);
  }

  private updatePagedTenants(): void {
    this.loadTenants();
  }

  // UI Actions
  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Tenants',
      fields: this.filterFields,
      currentFilters: { ...this.activeFilters }
    };

    if (this.selectedCaseFilter !== 'All') {
      data.currentFilters['status'] = this.selectedCaseFilter.toUpperCase();
    }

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
      this.cdr.markForCheck();

      // Sync selectedCaseFilter if status is in activeFilters
      if (result['status']) {
        const status = result['status'].charAt(0) + result['status'].slice(1).toLowerCase();
        this.selectedCaseFilter = status as any;
      } else {
        this.selectedCaseFilter = 'All';
      }

      this.currentPage = 1;
      this.loadTenants();
    });
  }

  onReset(): void {
    this.activeFilters = {};
    this.selectedCaseFilter = 'All';
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.loadTenants();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.updatePagedTenants();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadTenants();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagedTenants();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagedTenants();
    }
  }

  trackByTenantId(_: number, item: Tenant): string {
    return item.id ?? item.fullName ?? '';
  }

  /** Whether the number of selected elements matches the total number of rows. */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.pagedTenants.length;
    return numSelected === numRows;
  }

  /** Selects all rows if they are not all selected; otherwise clear selection. */
  masterToggle() {
    this.isAllSelected() ?
      this.selection.clear() :
      this.pagedTenants.forEach(row => this.selection.select(row));
  }

  /** The label for the checkbox on the passed row */
  checkboxLabel(row?: Tenant): string {
    if (!row) {
      return `${this.isAllSelected() ? 'select' : 'deselect'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.fullName}`;
  }

  // Tenant Actions
  onImport(): void {
    this.dialog.open<TenantImportDialogComponent, void, boolean>(TenantImportDialogComponent, {
      width: '860px',
      maxWidth: '100vw',
      disableClose: true
    }).afterClosed().subscribe(changed => {
      if (changed) {
        this.loadTenants();
      }
    });
  }

  onAddNewTenant(): void {
    const dialogRef = this.dialog.open(TenantManagementModalComponent, {
      width: '800px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { tenant: null }
    });

    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.loadTenants();
      }
    });
  }

  onEditTenant(tenant: Tenant): void {
    if (this.hasLeft(tenant)) return;
    const dialogRef = this.dialog.open(TenantManagementModalComponent, {
      width: '800px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      data: { tenant }
    });

    dialogRef.afterClosed().subscribe(saved => {
      if (saved) this.loadTenants();
    });
  }

  /** A moved-out record is read only; says so when someone tries to change it. */
  private hasLeft(tenant: Tenant): boolean {
    if (tenant.active !== false) return false;
    this.snackBar.open(`${tenant.fullName} has moved out, so the record cannot be changed.`, 'Close', { duration: 4000 });
    return true;
  }

  /** Resident > Security deposit: view the deposit ledger, or create it for older residents. */
  onSecurityDeposit(tenant: Tenant): void {
    if (!tenant.id) return;
    this.dialog.open<SecurityDepositDialogComponent, SecurityDepositDialogData, boolean>(SecurityDepositDialogComponent, {
      width: '640px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { tenant }
    });
  }

  /** Can this row be moved out: an active resident who has not been checked out yet. */
  canMoveOutTenant(tenant: Tenant): boolean {
    return this.canMoveOut && tenant.active !== false;
  }

  /** Resident > Move out: settle the deposit, then check the resident out and free the bed. */
  onMoveOut(tenant: Tenant): void {
    if (!tenant.id || !this.canMoveOutTenant(tenant)) return;
    this.dialog.open<MoveOutDialogComponent, MoveOutDialogData, boolean>(MoveOutDialogComponent, {
      width: '640px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: true,
      autoFocus: false,
      data: { tenant }
    }).afterClosed().subscribe(changed => {
      if (changed) this.loadTenants();
    });
  }

  /** Resident > Revise rent: effective-dated rent change (tenants/rent-revision/save). */
  onReviseRent(tenant: Tenant): void {
    if (!tenant.id || !this.canMoveOutTenant(tenant)) return;
    this.dialog.open<RentRevisionDialogComponent, RentRevisionDialogData, boolean>(RentRevisionDialogComponent, {
      width: '420px', maxWidth: '100vw', autoFocus: false,
      data: { tenantId: tenant.id, tenantName: tenant.fullName }
    }).afterClosed().subscribe(changed => {
      if (changed) this.loadTenants();
    });
  }

  /** Resident > Record check-in / Planned check-out date (stays/checkin/mark, stays/checkout/request). */
  onStayDate(tenant: Tenant, mode: StayDateDialogData['mode']): void {
    if (!tenant.id || !this.canMoveOutTenant(tenant)) return;
    this.dialog.open<StayDateDialogComponent, StayDateDialogData, boolean>(StayDateDialogComponent, {
      width: '420px', maxWidth: '100vw', autoFocus: false,
      data: { mode, tenantId: tenant.id, tenantName: tenant.fullName, date: mode === 'PLAN_CHECKOUT' ? tenant.expectedCheckOutDate : null }
    }).afterClosed().subscribe(changed => {
      if (changed) this.loadTenants();
    });
  }

  /** Resident > Transfer: move to another vacant bed (stays/transfer). */
  onTransfer(tenant: Tenant): void {
    if (!tenant.id || !this.canMoveOutTenant(tenant)) return;
    this.dialog.open<TransferDialogComponent, TransferDialogData, boolean>(TransferDialogComponent, {
      width: '480px', maxWidth: '100vw', autoFocus: false,
      data: { tenantId: tenant.id, tenantName: tenant.fullName, roomNumber: tenant.roomNumber, bedNumber: tenant.bedNumber, rentAmount: tenant.rentAmount }
    }).afterClosed().subscribe(changed => {
      if (changed) this.loadTenants();
    });
  }

  onDeleteTenant(tenant: Tenant): void {
    if (!tenant.id) return;
    this.confirmService.confirmDelete(tenant.fullName).subscribe(confirmed => {
      if (!confirmed) return;
      // A refusal (money received) is shown by the global handler with the server's reason.
      this.tenantService.deleteTenant(tenant.id!).subscribe(res => {
        if (res.success) {
          this.snackBar.open('Tenant deleted', 'Close', { duration: 3000 });
          this.loadTenants();
        }
      });
    });
  }

  /** Disable = the tenant can no longer sign in; bed and rent stay until Move out. */
  onToggleStatus(tenant: Tenant & { enabled?: boolean }): void {
    if (!tenant.id) return;
    if (this.hasLeft(tenant)) {
      this.loadTenants(); // puts the switch back
      return;
    }
    const enable = !tenant.enabled;
    const message = enable
      ? `Enable ${tenant.fullName}? They can sign in again.`
      : `Disable ${tenant.fullName}? They can no longer sign in. Their bed and rent stay until you use Move out.`;
    this.confirmService.confirm(enable ? 'Enable tenant' : 'Disable tenant', message,
      { confirmText: enable ? 'Enable' : 'Disable' }).subscribe(confirmed => {
      if (!confirmed) {
        this.loadTenants(); // redraws the rows, so the switch goes back
        return;
      }
      this.tenantService.updateTenant({ id: tenant.id!, status: enable ? 'ACTIVE' : 'INACTIVE' }).subscribe({
        next: res => {
          if (res.success) this.snackBar.open(enable ? 'Tenant enabled' : 'Tenant disabled', 'Close', { duration: 3000 });
          this.loadTenants();
        },
        error: () => this.loadTenants()
      });
    });
  }



}


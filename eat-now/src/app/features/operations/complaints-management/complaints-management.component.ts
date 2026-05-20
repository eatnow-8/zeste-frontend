import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ComplaintsManagementModalComponent } from '../complaints-management-modal/complaints-management-modal.component';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { Complaint } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { NotificationService } from '../../../shared/services/notification.service';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';

@Component({
  selector: 'app-complaints-management',
  templateUrl: './complaints-management.component.html',
  styleUrl: './complaints-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ComplaintsManagementComponent implements OnInit, OnDestroy {
  public selectedCaseFilter: 'All' | 'OPEN' | 'CLOSED' | 'IN_PROGRESS' | 'ON_HOLD' = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalItems = 0;
  public noDataMessage: string = 'No complaints found.';
  public isLoading = false;

  public complaints: Complaint[] = [];
  public pagedCases: Complaint[] = [];
  public displayedColumns: string[] = ['complaintNumber', 'roomNumber', 'floorName', 'raisedByUsername', 'complaintTypeName', 'priority', 'status', 'createdAt', 'actions'];

  public tableColumns: TableColumn[] = [
    { key: 'complaintNumber', header: 'Complaint No', type: 'text', cssClass: 'f-14-m fw-bold' },
    { key: 'roomNumber', header: 'Room No', type: 'text', cssClass: 'f-14-m', valueGetter: (r) => r.roomNumber || '-' },
    { key: 'floorName', header: 'Floor', type: 'text', cssClass: 'f-14-r text-muted', valueGetter: (r) => r.floorName || '-' },
    { key: 'raisedByUsername', header: 'Resident', type: 'text', cssClass: 'f-14-m text-primary', valueGetter: (r) => r.raisedByUsername || '-' },
    { key: 'complaintTypeName', header: 'Type', type: 'text', cssClass: 'f-14-r text-capitalize', valueGetter: (r) => r.complaintTypeName || '-' },
    { key: 'priority', header: 'Priority', type: 'priority', cssClass: 'f-14-r',
      priorityClassMap: { 'HIGH': 'priority-high', 'MEDIUM': 'priority-medium', 'LOW': 'priority-low' } },
    { key: 'status', header: 'Status', type: 'status',
      valueGetter: (r) => r.status?.replace('_', ' '),
      statusClassMap: { 'OPEN': 'status-open', 'IN PROGRESS': 'status-progress', 'CLOSED': 'status-closed', 'ON HOLD': 'status-hold' } },
    { key: 'createdAt', header: 'Reported On', type: 'date', dateFormat: 'MMM d, h:mm a', cssClass: 'f-12-r text-muted' },
    { key: 'actions', header: 'Action', type: 'actions', deleteIcon: 'bi bi-check-circle' }
  ];

  // Active filters
  public activeFilters: Record<string, any> = {};

  private readonly filterFields: FilterField[] = [
    { key: 'search', label: 'Search Content', type: 'text', placeholder: 'e.g. water leakage', icon: 'bi-search' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'OPEN', label: 'Open' },
        { value: 'IN_PROGRESS', label: 'In Progress' },
        { value: 'CLOSED', label: 'Closed' },
        { value: 'ON_HOLD', label: 'On Hold' }
      ],
      icon: 'bi-check-circle'
    },
    {
      key: 'priority',
      label: 'Priority',
      type: 'select',
      options: [
        { value: 'HIGH', label: 'High' },
        { value: 'MEDIUM', label: 'Medium' },
        { value: 'LOW', label: 'Low' }
      ],
      icon: 'bi-flag'
    }
  ];

  constructor(
    private dialog: MatDialog,
    private complaintService: ComplaintService,
    private apiService: ApiService,
    private confirmService: ConfirmService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    // Server-side search: debounce input → reset to page 1 → re-fetch from API
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      // Removed automatic loadComplaints() to respect "search on button click" request
      this.cdr.markForCheck();
    });
    this.loadComplaints();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  loadComplaints(): void {
    const hasSearch = this.searchText.trim().length > 0;
    const hasStatusFilter = this.selectedCaseFilter !== 'All';
    const hasActiveFilters = Object.keys(this.activeFilters).length > 0;
    const page = this.currentPage - 1;

    // Use search API when either a text query or status filter is active
    const call$ = hasSearch || hasStatusFilter || hasActiveFilters
      ? this.complaintService.searchComplaints({
          ...(hasStatusFilter ? { status: this.selectedCaseFilter } : {}),
          ...(hasSearch ? { search: this.searchText.trim() } : {}),
          ...this.activeFilters,
          page,
          size: this.pageSize
        })
      : this.complaintService.getComplaints(page, this.pageSize);

    this.isLoading = true;
    call$.subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.pagedCases = res.data.records;
          this.totalItems = res.data.totalCount;
          this.noDataMessage = 'No complaints found.';
        } else {
          this.pagedCases = [];
          this.totalItems = 0;
          this.noDataMessage = res.message || 'No matching complaints found';
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.pagedCases = [];
        this.totalItems = 0;
        this.noDataMessage = err.error?.message || err.message || 'No matching complaints found';
        this.cdr.markForCheck();
      }
    });
  }

  // Pagination Getters
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalItems / this.pageSize)); }
  get showingFrom(): number { return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1; }
  get showingTo(): number { return Math.min(this.currentPage * this.pageSize, this.totalItems); }
  get pageNumbers(): number[] {
    return Array.from({ length: Math.min(5, this.totalPages) }, (_, i) => {
      // Show pages around current page
      if (this.totalPages <= 5) return i + 1;
      let start = Math.max(1, this.currentPage - 2);
      let end = Math.min(this.totalPages, start + 4);
      if (end === this.totalPages) start = Math.max(1, end - 4);
      return start + i;
    });
  }

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  // UI Actions — results are now server-filtered; pagedCases reflects the current API response
  get filteredCases(): Complaint[] {
    return this.pagedCases;
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadComplaints();
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Complaints',
      fields: this.filterFields,
      currentFilters: { ...this.activeFilters }
    };

    if (this.selectedCaseFilter !== 'All') {
      data.currentFilters['status'] = this.selectedCaseFilter;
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

      if (result['status']) {
        this.selectedCaseFilter = result['status'];
      } else {
        this.selectedCaseFilter = 'All';
      }

      this.currentPage = 1;
      this.loadComplaints();
    });
  }

  onSelectCasesChange(value: any): void {
    this.selectedCaseFilter = value;
    this.currentPage = 1;
    this.loadComplaints();
  }

  onReset(): void {
    this.activeFilters = {};
    this.selectedCaseFilter = 'All';
    this.searchText = '';
    this.pageSize = 10;
    this.currentPage = 1;
    this.loadComplaints();
  }

  onRefresh(): void {
    this.loadComplaints();
    this.apiService.openSnackBar('Refreshing complaints...', 'INFO');
  }

  onPageSizeChange(size: any): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.loadComplaints();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadComplaints();
  }

  prevPage(): void {
    if (this.currentPage > 1) { this.currentPage--; this.loadComplaints(); }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) { this.currentPage++; this.loadComplaints(); }
  }

  trackById(_: number, item: Complaint): string {
    return item.id || '';
  }

  // Action Handlers
  onAddNewComplaint(): void {
    const dialogRef = this.dialog.open(ComplaintsManagementModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      data: {}
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        const createPayload = {
          complaintTypeId: result.complaintTypeId,
          priority: result.priority,
          description: result.description
        };

        this.complaintService.createComplaint(createPayload).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar('Complaint created successfully', 'SUCCESS');
              
              // Trigger WebSocket Notifications for Assigned Admins/Owners
              if (res.data && res.data.assignedUsernames) {
                res.data.assignedUsernames.forEach((receiver: string) => {
                  this.notificationService.sendManualNotification({
                    clientId: res.data.clientId,
                    receiverId: receiver.toLowerCase(),
                    title: 'New Complaint Reported',
                    message: `New complaint #${res.data.complaintNumber} reported by ${res.data.raisedByUsername} for room ${res.data.roomNumber}`,
                    type: 'info'
                  }).subscribe();
                });
              }

              this.loadComplaints();
            } else {
              this.apiService.openSnackBar(res.message || 'Failed to create complaint', 'ERROR');
            }
          },
          error: (err) => {
            console.error('Error creating complaint:', err);
            this.apiService.openSnackBar('An error occurred while reporting complaint', 'ERROR');
          }
        });
      }
    });
  }

  onEdit(issue: Complaint): void {
    if (!issue.id) return;

    // Fetch latest details before editing
    this.complaintService.getComplaintById(issue.id).subscribe({
      next: (res) => {
        if (res.success) {
          const dialogRef = this.dialog.open(ComplaintsManagementModalComponent, {
            width: '720px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: 'custom-dialog-container',
            hasBackdrop: true,
            backdropClass: 'cdk-overlay-dark-backdrop',
            data: { issue: { ...res.data } }
          });

          dialogRef.afterClosed().subscribe((updated) => {
            if (updated) {
              const updatePayload = {
                id: issue.id,
                status: updated.status || res.data.status,
                actionTaken: updated.actionTaken || 'Updated from dashboard'
              };
              this.complaintService.updateComplaint(updatePayload).subscribe({
                next: (updateRes) => {
                  if (updateRes.success) {
                    this.apiService.openSnackBar('Complaint updated successfully', 'SUCCESS');
                    this.loadComplaints();
                  }
                },
                error: (err) => {
                  console.error('Error updating complaint:', err);
                  this.apiService.openSnackBar('Failed to update complaint', 'ERROR');
                }
              });
            }
          });
        } else {
          this.apiService.openSnackBar(res.message || 'Failed to fetch complaint details', 'ERROR');
        }
      },
      error: (err) => {
        console.error('Error fetching complaint details:', err);
        this.apiService.openSnackBar('Error fetching latest details', 'ERROR');
      }
    });
  }

  onViewComplaint(_complaint: Complaint): void {
    // TODO: open complaint detail/chat dialog
  }

  onDelete(issue: Complaint): void {
    // No explicit delete API provided by user, but typical in maintenance.
    // If not available, we can just close it or skip.
    this.confirmService.confirm('Close Complaint', `Close complaint ${issue.complaintNumber}?`, { confirmText: 'Close', type: 'warning' }).subscribe(confirmed => {
      if (confirmed) {
        this.complaintService.updateComplaint({ id: issue.id, status: 'CLOSED', actionTaken: 'Closed by admin' }).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar('Complaint closed successfully', 'SUCCESS');
              this.loadComplaints();
            }
          }
        });
      }
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'OPEN': return 'status-open';
      case 'IN_PROGRESS': return 'status-progress';
      case 'CLOSED': return 'status-closed';
      case 'ON_HOLD': return 'status-hold';
      default: return '';
    }
  }

  getPriorityClass(priority: string): string {
    switch (priority) {
      case 'HIGH': return 'priority-high';
      case 'MEDIUM': return 'priority-medium';
      case 'LOW': return 'priority-low';
      default: return '';
    }
  }
}

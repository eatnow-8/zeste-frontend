import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ComplaintsManagementModalComponent } from '../complaints-management-modal/complaints-management-modal.component';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { Complaint } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { NotificationService } from '../../../shared/services/notification.service';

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

  public complaints: Complaint[] = [];
  public pagedCases: Complaint[] = [];
  public displayedColumns: string[] = ['complaintNumber', 'roomNumber', 'floorName', 'raisedByUsername', 'complaintTypeName', 'priority', 'status', 'createdAt', 'actions'];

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
      this.currentPage = 1;
      this.loadComplaints();
    });
    this.loadComplaints();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  loadComplaints(): void {
    const hasSearch = this.searchText.trim().length > 0;
    const hasStatusFilter = this.selectedCaseFilter !== 'All';
    const page = this.currentPage - 1;

    // Use search API when either a text query or status filter is active
    const call$ = hasSearch || hasStatusFilter
      ? this.complaintService.searchComplaints({
          ...(hasStatusFilter ? { status: this.selectedCaseFilter } : {}),
          ...(hasSearch ? { search: this.searchText.trim() } : {}),
          page,
          size: this.pageSize
        })
      : this.complaintService.getComplaints(page, this.pageSize);

    call$.subscribe({
      next: (res) => {
        if (res.success) {
          this.pagedCases = res.data.records;
          this.totalItems = res.data.totalCount;
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        console.error('Error loading complaints:', err);
        this.apiService.openSnackBar('Failed to load complaints', 'ERROR');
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

  // UI Actions — results are now server-filtered; pagedCases reflects the current API response
  get filteredCases(): Complaint[] {
    return this.pagedCases;
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onCycleFilter(): void {
    const order: Array<'All' | 'OPEN' | 'IN_PROGRESS' | 'ON_HOLD' | 'CLOSED'> = ['All', 'OPEN', 'IN_PROGRESS', 'ON_HOLD', 'CLOSED'];
    const idx = order.indexOf(this.selectedCaseFilter as any);
    this.selectedCaseFilter = order[(idx + 1) % order.length];
    this.currentPage = 1;
    this.loadComplaints();
  }

  onSelectCasesChange(value: any): void {
    this.selectedCaseFilter = value;
    this.currentPage = 1;
    this.loadComplaints();
  }

  onReset(): void {
    this.selectedCaseFilter = 'All';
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

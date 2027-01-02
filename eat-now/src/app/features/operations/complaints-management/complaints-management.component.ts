import { Subscription } from 'rxjs';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, TemplateRef, DestroyRef, inject } from '@angular/core';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ComplaintsManagementModalComponent } from '../complaints-management-modal/complaints-management-modal.component';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { Complaint, ComplaintStatus, COMPLAINT_STATUS_TRANSITIONS } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { onSearchParam } from '../../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-complaints-management',
  templateUrl: './complaints-management.component.html',
  styleUrl: './complaints-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ComplaintsManagementComponent implements OnInit, OnDestroy {
  @ViewChild('residentTpl', { static: true }) residentTpl!: TemplateRef<any>;
  @ViewChild('complaintTpl', { static: true }) complaintTpl!: TemplateRef<any>;
  @ViewChild('typeTpl', { static: true }) typeTpl!: TemplateRef<any>;
  @ViewChild('slaTpl', { static: true }) slaTpl!: TemplateRef<any>;

  public selectedCaseFilter: 'All' | ComplaintStatus = 'All';
  public searchText: string = '';

  public complaintStats = {
    total: 0,
    open: 0,
    inProgress: 0,
    resolvedTotal: 0,
    avgResolutionHours: '0',
    slaBreaches: 0
  };

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalItems = 0;
  public noDataMessage: string = 'No complaints found.';
  public isLoading = false;
  public loadError = false;

  public complaints: Complaint[] = [];
  public pagedCases: Complaint[] = [];
  public displayedColumns: string[] = ['complaintNumber', 'roomNumber', 'floorName', 'raisedByUsername', 'complaintTypeName', 'priority', 'status', 'createdAt', 'actions'];

  public tableColumns: TableColumn[] = [];

  // Active filters
  public activeFilters: Record<string, any> = {};

  private readonly filterFields: FilterField[] = [
    // Complaint search takes a flat field map (contains-match on text fields); `q` searches all of them.
    { key: 'description', label: 'Search Content', type: 'text', placeholder: 'e.g. water leakage', icon: 'bi-search' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'OPEN', label: 'Open' },
        { value: 'IN_PROGRESS', label: 'In Progress' },
        { value: 'RESOLVED', label: 'Resolved' },
        { value: 'CLOSED', label: 'Closed' },
        { value: 'REJECTED', label: 'Rejected' }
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
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) { }

  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);
  /** Complaint to open once the list has loaded (`?open=`, from a notification). */
  private openNumber: string | null = null;

  ngOnInit(): void {
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.openNumber = this.searchRoute.snapshot?.queryParamMap.get('open') ?? null; this.searchText = q; this.activeFilters = {}; this.selectedCaseFilter = 'All'; this.currentPage = 1; }, () => this.loadComplaints());
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Operations', url: '/core/operations' },
      { label: 'Complaints', url: '/core/operations/complaints' }
    ]);
    this.tableColumns = [
      { key: 'complaintNumber', header: 'ID', type: 'text', cssClass: 'text-brand-primary f-13-m' },
      { key: 'raisedByUsername', header: 'Resident', type: 'template', cellTemplate: this.residentTpl },
      { key: 'description', header: 'Complaint', type: 'template', cellTemplate: this.complaintTpl },
      { key: 'complaintTypeName', header: 'Type', type: 'template', cellTemplate: this.typeTpl },
      { key: 'priority', header: 'Priority', type: 'priority',
        priorityClassMap: { 'HIGH': 'priority-high', 'MEDIUM': 'priority-medium', 'LOW': 'priority-low' } },
      { key: 'status', header: 'Status', type: 'status',
        valueGetter: (r: any) => r.status === 'IN_PROGRESS' ? 'IN PROGRESS' : r.status,
        statusClassMap: { 'OPEN': 'status-open', 'IN PROGRESS': 'status-progress', 'RESOLVED': 'status-closed', 'CLOSED': 'status-closed', 'REJECTED': 'status-hold' } },
      { key: 'createdAt', header: 'SLA', type: 'template', cellTemplate: this.slaTpl },
      // The second action button advances the complaint to its next allowed status.
      {
        key: 'actions', header: 'Action', type: 'actions', deleteIcon: 'bi bi-arrow-right-circle',
        deleteLabel: (r: Complaint) => {
          const next = this.getNextStatus(r.status);
          return next ? `Mark ${this.statusLabel(next)}` : '';
        }
      }
    ];

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.cdr.markForCheck();
    });
    this.loadComplaints();
    this.loadStats();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  private loadSub?: Subscription;

  loadComplaints(): void {
    // Typing searches again: a slow earlier answer must not overwrite the newer one.
    this.loadSub?.unsubscribe();
    const hasSearch = this.searchText.trim().length > 0;
    const hasStatusFilter = this.selectedCaseFilter !== 'All';
    const hasActiveFilters = Object.keys(this.activeFilters).length > 0;
    const page = this.currentPage - 1;

    // Use search API when either a text query or status filter is active
    const call$ = hasSearch || hasStatusFilter || hasActiveFilters
      ? this.complaintService.searchComplaints({
          ...(hasStatusFilter ? { status: this.selectedCaseFilter } : {}),
          ...(hasSearch ? { q: this.searchText.trim() } : {}),
          ...this.activeFilters,
          page,
          size: this.pageSize
        })
      : this.complaintService.getComplaints(page, this.pageSize);

    this.isLoading = true;
    this.loadError = false;
    this.loadSub = call$.subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.pagedCases = res.data.records;
          this.totalItems = res.data.totalCount;
          this.noDataMessage = 'No complaints found.';
          const target = this.pagedCases.find(c => c.complaintNumber === this.openNumber);
          this.openNumber = null;
          if (target) this.onEdit(target);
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
        this.loadError = true;
        this.pagedCases = [];
        this.totalItems = 0;
        this.noDataMessage = err.error?.message || err.message || 'No matching complaints found';
        this.cdr.markForCheck();
      }
    });
  }

  loadStats(): void {
    // One list call counted client-side: /complaints/search answers "not found" (shown as a toast) when a status has no rows.
    // shortcut: counts cover the newest 500 complaints only, move to a server-side count endpoint if hostels exceed that.
    this.complaintService.getComplaints(0, 500).subscribe({
      next: (res: any) => {
        const records: Complaint[] = res?.data?.records ?? [];
        const count = (status: string) => records.filter(c => c.status === status).length;
        this.complaintStats.total = res?.data?.totalCount ?? records.length;
        this.complaintStats.open = count('OPEN');
        this.complaintStats.inProgress = count('IN_PROGRESS');
        this.complaintStats.resolvedTotal = count('RESOLVED');
        this.computeTimings(records);
        this.cdr.markForCheck();
      }
    });
  }

  /** Avg resolution and SLA breaches over all complaints, not just the open page. */
  private computeTimings(records: Complaint[]): void {
    const closed = records.filter(c => (c.status === 'RESOLVED' || c.status === 'CLOSED') && c.actionAt && c.createdAt);
    const totalMs = closed.reduce((sum, c) => sum + (new Date(c.actionAt!).getTime() - new Date(c.createdAt!).getTime()), 0);
    this.complaintStats.avgResolutionHours = closed.length ? (totalMs / closed.length / 3_600_000).toFixed(1) : '0';
    this.complaintStats.slaBreaches = records.filter(c => this.getSlaInfo(c).label === 'Overdue').length;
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
      if (!result) return; // cancelled, also by a click outside (undefined)
      this.activeFilters = result;

      if (result['status']) {
        this.selectedCaseFilter = result['status'] as ComplaintStatus;
      } else {
        this.selectedCaseFilter = 'All';
      }

      this.currentPage = 1;
      this.loadComplaints();
    });
  }

  onSelectCasesChange(value: any): void {
    this.selectedCaseFilter = value;
    delete this.activeFilters['status']; // the tab is the status filter now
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
    this.loadStats();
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
          description: result.description,
          attachmentNames: result.attachmentNames
        };

        this.complaintService.createComplaint(createPayload).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar('Complaint created successfully', 'SUCCESS');
              
              this.loadComplaints();
              this.loadStats();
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
              // ComplaintServiceImpl.update applies only status (validated transition) and actionTaken
              // (also used as the rejection reason; the modal makes it mandatory for REJECTED).
              const updatePayload = {
                id: issue.id,
                status: updated.status || res.data.status,
                actionTaken: (updated.actionTaken || '').trim() || 'Updated from dashboard'
              };
              this.complaintService.updateComplaint(updatePayload).subscribe({
                next: (updateRes) => {
                  if (updateRes.success) {
                    this.apiService.openSnackBar('Complaint updated successfully', 'SUCCESS');
                    this.loadComplaints();
                    this.loadStats();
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

  /**
   * Quick action: move the complaint to its next status along the only forward path the backend
   * allows (OPEN -> IN_PROGRESS -> RESOLVED -> CLOSED). Rejecting (OPEN -> REJECTED) needs a reason,
   * so it is done from the edit dialog.
   */
  onDelete(issue: Complaint): void {
    const next = this.getNextStatus(issue.status);
    if (!issue.id || !next) {
      this.apiService.openSnackBar(`Complaint ${issue.complaintNumber || ''} is ${this.statusLabel(issue.status)}; no further status change is possible.`, 'INFO');
      return;
    }
    const label = this.statusLabel(next);
    this.confirmService.confirm('Update Complaint', `Mark complaint ${issue.complaintNumber} as ${label}?`, { confirmText: `Mark ${label}`, type: next === 'RESOLVED' ? 'success' : 'warning' }).subscribe(confirmed => {
      if (confirmed) {
        this.complaintService.updateComplaint({ id: issue.id, status: next, actionTaken: `Marked ${label} by admin` }).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar(`Complaint marked ${label}`, 'SUCCESS');
              this.loadComplaints();
              this.loadStats();
            }
          }
        });
      }
    });
  }

  /** Next status on the forward path (REJECTED is never the quick action). */
  getNextStatus(status: ComplaintStatus | undefined): ComplaintStatus | null {
    const allowed = COMPLAINT_STATUS_TRANSITIONS[status || 'OPEN'] || [];
    return allowed.find(s => s !== 'REJECTED') || null;
  }

  private statusLabel(status: string | undefined): string {
    return (status || '').replace('_', ' ');
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'OPEN': return 'status-open';
      case 'IN_PROGRESS': return 'status-progress';
      case 'RESOLVED': return 'status-closed';
      case 'CLOSED': return 'status-closed';
      case 'REJECTED': return 'status-hold';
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

  getInitials(name: string): string {
    if (!name) return '?';
    return name.trim().split(/\s+/).slice(0, 2).map(n => n[0]?.toUpperCase() ?? '').join('');
  }

  getAvatarClass(name: string): string {
    const classes = ['av-teal', 'av-indigo', 'av-amber', 'av-purple', 'av-slate', 'av-rose'];
    if (!name) return classes[0];
    const code = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    return classes[code % classes.length];
  }

  getRelativeTime(date: string | undefined): string {
    if (!date) return '';
    const diff = Date.now() - new Date(date).getTime();
    const days = Math.floor(diff / 86_400_000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  getSlaInfo(row: Complaint): { label: string; cssClass: string } {
    if (row.status === 'RESOLVED' || row.status === 'CLOSED') return { label: 'On time', cssClass: 'sla-ontime' };
    if (row.status === 'REJECTED') return { label: '—', cssClass: '' };
    if (!row.createdAt) return { label: '—', cssClass: '' };
    const slaHours: Record<string, number> = { HIGH: 4, MEDIUM: 24, LOW: 72 };
    const hours = slaHours[row.priority] ?? 24;
    const remaining = new Date(row.createdAt).getTime() + hours * 3_600_000 - Date.now();
    if (remaining <= 0) return { label: 'Overdue', cssClass: 'sla-overdue' };
    const h = Math.floor(remaining / 3_600_000);
    const d = Math.floor(h / 24);
    if (d >= 1) return { label: `${d}d left`, cssClass: 'sla-ok' };
    return { label: `${h}h left`, cssClass: h <= 4 ? 'sla-urgent' : 'sla-ok' };
  }
}

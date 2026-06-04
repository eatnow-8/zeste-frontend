import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  ViewChild
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import {
  MatPaginator,
  MatPaginatorIntl,
  PageEvent
} from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  Announcement,
  AnnouncementFilter,
  AnnouncementType,
  Priority
} from '../../../common-library/model';
import { AnnouncementsService } from '../../../shared/services/announcements.service';
import { AnnouncementsModalComponent } from '../announcements-modal/announcements-modal.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';

/** Custom labels: "Rows per page" + "Showing 1 to 5 of 7 entries" */
export class AnnouncementPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Rows per page:';

  override getRangeLabel = (
    page: number,
    pageSize: number,
    length: number
  ): string => {
    if (length === 0 || pageSize === 0) {
      return 'Showing 0 of 0 entries';
    }

    const startIndex = page * pageSize;
    const endIndex =
      startIndex < length
        ? Math.min(startIndex + pageSize, length)
        : startIndex + pageSize;

    return `Showing ${startIndex + 1} to ${endIndex} of ${length} entries`;
  };
}

interface ScheduleEntry {
  date: Date | null;
  hour: string;
  minute: string;
}

@Component({
  selector: 'app-announcements',
  templateUrl: './announcements.component.html',
  styleUrls: ['./announcements.component.scss'],
  providers: [{ provide: MatPaginatorIntl, useClass: AnnouncementPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnnouncementsComponent implements OnInit, AfterViewInit {
  announcements: Announcement[] = [];
  dataSource!: MatTableDataSource<Announcement>;
  displayedColumns: string[] = [
    'type',
    'title',
    'priority',
    'targetAudience',
    'createdAt',
    'status',
    'actions'
  ];

  isLoading: boolean = false;
  viewMode: 'cards' | 'table' = 'cards';

  // Quick announcement form
  quickTitle   = '';
  quickMessage = '';
  quickAudience = 'all';
  quickChannels = { push: true, email: false, sms: false, whatsapp: false };
  quickSelectedRooms: string[] = [];
  quickSelectedFloors: string[] = [];
  showScheduleFields = false;
  schedules: ScheduleEntry[] = [];

  scheduleHours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  scheduleMinutes = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

  availableRooms = ['101', '102', '103', '104', '201', '202', '203', '204', '301', '302', '303'];
  availableFloors = ['Ground Floor', 'Floor 1', 'Floor 2', 'Floor 3'];

  // Filter options
  selectedType: AnnouncementType | '' = '';
  selectedPriority: Priority | '' = '';
  selectedStatus: boolean | '' = '';
  searchTerm: string = '';
  private searchSubject = new Subject<string>();

  // Stats
  stats = {
    total: 0,
    active: 0,
    urgent: 0,
    expiringSoon: 0
  };

  pageSize = 5;
  pageSizeOptions: number[] = [5, 10, 25, 50];

  announcementTypes = [
    {
      value: AnnouncementType.GENERAL,
      label: 'General',
      icon: 'bi-info-circle',
      theme: 'info'
    },
    {
      value: AnnouncementType.MAINTENANCE,
      label: 'Maintenance',
      icon: 'bi-tools',
      theme: 'warning'
    },
    {
      value: AnnouncementType.EMERGENCY,
      label: 'Emergency',
      icon: 'bi-exclamation-triangle',
      theme: 'error'
    },
    {
      value: AnnouncementType.EVENT,
      label: 'Event',
      icon: 'bi-calendar-event',
      theme: 'secondary'
    },
    {
      value: AnnouncementType.PAYMENT,
      label: 'Payment',
      icon: 'bi-credit-card',
      theme: 'success'
    },
    {
      value: AnnouncementType.RULES,
      label: 'Rules',
      icon: 'bi-journal-text',
      theme: 'primary'
    }
  ];

  priorities = [
    { value: Priority.LOW, label: 'Low', color: 'success' },
    { value: Priority.MEDIUM, label: 'Medium', color: 'info' },
    { value: Priority.HIGH, label: 'High', color: 'warning' },
    { value: Priority.URGENT, label: 'Urgent', color: 'danger' }
  ];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  private readonly filterFields: FilterField[] = [
    { key: 'searchTerm', label: 'Title / Message', type: 'text', placeholder: 'e.g. outage', icon: 'bi-search' },
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      options: [
        { value: AnnouncementType.GENERAL, label: 'General' },
        { value: AnnouncementType.MAINTENANCE, label: 'Maintenance' },
        { value: AnnouncementType.EMERGENCY, label: 'Emergency' },
        { value: AnnouncementType.EVENT, label: 'Event' },
        { value: AnnouncementType.PAYMENT, label: 'Payment' },
        { value: AnnouncementType.RULES, label: 'Rules' }
      ],
      icon: 'bi-grid'
    },
    {
      key: 'priority',
      label: 'Priority',
      type: 'select',
      options: [
        { value: Priority.LOW, label: 'Low' },
        { value: Priority.MEDIUM, label: 'Medium' },
        { value: Priority.HIGH, label: 'High' },
        { value: Priority.URGENT, label: 'Urgent' }
      ],
      icon: 'bi-flag'
    },
    {
      key: 'isActive',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'true', label: 'Active' },
        { value: 'false', label: 'Inactive' }
      ],
      icon: 'bi-check-circle'
    }
  ];

  public activeFilters: Record<string, any> = {};

  constructor(
    private announcementService: AnnouncementsService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Operations', url: '/core/operations' },
      { label: 'Announcements', url: '/core/operations/announcements' }
    ]);
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchTerm = text;
      this.loadAnnouncements();
    });
    this.loadAnnouncements();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      this.dataSource.paginator = this.paginator;
      this.dataSource.sort = this.sort;
    }
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  loadAnnouncements(): void {
    this.isLoading = true;
    const filter: AnnouncementFilter = {};

    if (this.selectedType) filter.type = this.selectedType;
    if (this.selectedPriority) filter.priority = this.selectedPriority;
    if (this.selectedStatus !== '')
      filter.isActive = this.selectedStatus as boolean;
    if (this.searchTerm) filter.searchTerm = this.searchTerm;

    this.announcementService.getAnnouncements(filter).subscribe({
      next: (data) => {
        this.announcements = data;
        this.dataSource = new MatTableDataSource(data);

        if (this.paginator) {
          this.dataSource.paginator = this.paginator;
        }
        if (this.sort) {
          this.dataSource.sort = this.sort;
        }

        this.calculateStats();
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Error loading announcements:', error);
        this.showSnackBar('Error loading announcements', 'error');
        this.isLoading = false;
      }
    });
  }

  onMatPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.cdr.markForCheck();
  }

  get paginatedAnnouncements(): Announcement[] {
    if (!this.paginator || !this.announcements.length) return this.announcements;
    const start = this.paginator.pageIndex * this.paginator.pageSize;
    return this.announcements.slice(start, start + this.paginator.pageSize);
  }

  get allChannelsSelected(): boolean {
    return this.quickChannels.push && this.quickChannels.email &&
           this.quickChannels.sms && this.quickChannels.whatsapp;
  }

  get someChannelsSelected(): boolean {
    const count = [this.quickChannels.push, this.quickChannels.email,
                   this.quickChannels.sms, this.quickChannels.whatsapp].filter(Boolean).length;
    return count > 0 && count < 4;
  }

  get isQuickFormValid(): boolean {
    return this.quickTitle.trim().length > 0 && this.quickMessage.trim().length > 0;
  }

  toggleAllChannels(): void {
    const val = !this.allChannelsSelected;
    this.quickChannels = { push: val, email: val, sms: val, whatsapp: val };
  }

  onSendNow(): void {
    if (!this.quickTitle.trim() || !this.quickMessage.trim()) {
      this.showSnackBar('Please fill in title and message.', 'error');
      return;
    }
    this.openCreateDialog();
    this.quickTitle = '';
    this.quickMessage = '';
  }

  onToggleSchedule(): void {
    this.showScheduleFields = !this.showScheduleFields;
    if (this.showScheduleFields) {
      this.schedules = [{ date: null, hour: '', minute: '' }];
    } else {
      this.schedules = [];
    }
  }

  addSchedule(): void {
    this.schedules = [...this.schedules, { date: null, hour: '', minute: '' }];
  }

  removeSchedule(index: number): void {
    this.schedules = this.schedules.filter((_, i) => i !== index);
    if (this.schedules.length === 0) {
      this.showScheduleFields = false;
    }
  }

  onConfirmSchedule(): void {
    if (!this.quickTitle.trim() || !this.quickMessage.trim()) {
      this.showSnackBar('Please fill in title and message.', 'error');
      return;
    }
    if (this.schedules.some(s => !s.date)) {
      this.showSnackBar('Please select a date for all schedules.', 'error');
      return;
    }
    const count = this.schedules.length;
    this.showSnackBar(`${count} schedule${count > 1 ? 's' : ''} confirmed successfully.`, 'success');
    this.quickTitle = '';
    this.quickMessage = '';
    this.schedules = [];
    this.showScheduleFields = false;
  }

  getSenderInitials(name: string): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
  }

  getSenderAvatarClass(name: string): string {
    const palette = ['av-purple', 'av-green', 'av-blue', 'av-teal', 'av-pink', 'av-indigo', 'av-orange', 'av-amber'];
    return palette[name ? name.charCodeAt(0) % palette.length : 0];
  }

  getAnnouncementChannels(ann: Announcement): string[] {
    const channels: string[] = ['push'];
    if ([AnnouncementType.EMERGENCY, AnnouncementType.PAYMENT].includes(ann.type)) channels.push('sms');
    if ([AnnouncementType.GENERAL, AnnouncementType.EVENT].includes(ann.type)) channels.push('email');
    return channels;
  }

  calculateStats(): void {
    const now = new Date();
    const threeDaysFromNow = new Date(
      now.getTime() + 3 * 24 * 60 * 60 * 1000
    );

    this.stats = {
      total: this.announcements.length,
      active: this.announcements.filter((a) => a.isActive).length,
      urgent: this.announcements.filter(
        (a) => a.priority === Priority.URGENT && a.isActive
      ).length,
      expiringSoon: this.announcements.filter(
        (a) =>
          a.expiryDate &&
          new Date(a.expiryDate) <= threeDaysFromNow &&
          a.isActive
      ).length
    };
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(AnnouncementsModalComponent, {
      width: '520px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      data: { isEdit: false }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        this.showSnackBar('Announcement created successfully!', 'success');
        this.loadAnnouncements();
      }
    });
  }

  openEditDialog(announcement: Announcement): void {
    const dialogRef = this.dialog.open(AnnouncementsModalComponent, {
      width: '520px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      data: { isEdit: true, announcement }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        this.showSnackBar('Announcement updated successfully!', 'success');
        this.loadAnnouncements();
      }
    });
  }

  deleteAnnouncement(announcement: Announcement): void {
    this.confirmService.confirmDelete(announcement.title).subscribe(confirmed => {
      if (confirmed) {
        this.announcementService.deleteAnnouncement(announcement.id).subscribe({
          next: () => {
            this.showSnackBar('Announcement deleted successfully!', 'success');
            this.loadAnnouncements();
          },
          error: (error) => {
            console.error('Error deleting announcement:', error);
            this.showSnackBar('Error deleting announcement', 'error');
          }
        });
      }
    });
  }

  toggleStatus(announcement: Announcement): void {
    this.announcementService.toggleAnnouncementStatus(
      announcement.id
    ).subscribe({
      next: (updated) => {
        const status = updated.isActive ? 'activated' : 'deactivated';
        this.showSnackBar(`Announcement ${status} successfully!`, 'success');
        this.loadAnnouncements();
      },
      error: (error) => {
        console.error('Error toggling status:', error);
        this.showSnackBar('Error updating status', 'error');
      }
    });
  }

  applyFilter(): void {
    this.loadAnnouncements();
  }

  clearFilters(): void {
    this.selectedType = '';
    this.selectedPriority = '';
    this.selectedStatus = '';
    this.searchTerm = '';
    this.loadAnnouncements();
  }

  getTypeInfo(type: AnnouncementType) {
    return this.announcementTypes.find((t) => t.value === type);
  }

  getPriorityInfo(priority: Priority) {
    return this.priorities.find((p) => p.value === priority);
  }

  getTargetAudienceLabel(audience: string): string {
    const labels: { [key: string]: string } = {
      all: 'All Tenants',
      specific_rooms: 'Specific Rooms',
      specific_floors: 'Specific Floors',
      new_tenants: 'New Tenants'
    };
    return labels[audience] || audience;
  }

  isExpiringSoon(date: Date | undefined): boolean {
    if (!date) return false;
    const now = new Date();
    const expiry = new Date(date);
    const diffDays = Math.ceil(
      (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diffDays <= 3 && diffDays >= 0;
  }

  isExpired(date: Date | undefined): boolean {
    if (!date) return false;
    return new Date(date) < new Date();
  }

  showSnackBar(message: string, type: 'success' | 'error'): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: type === 'success' ? 'snackbar-success' : 'snackbar-error'
    });
  }

  trackByFn(index: number, item: Announcement): number {
    return item.id;
  }

  // ---------- Custom paginator helpers ----------

  getPageNumbers(paginator: MatPaginator | null | undefined): number[] {
    if (!paginator) return [];
    const length = paginator.length ?? 0;
    const pageSize = paginator.pageSize || 0;
    if (length === 0 || pageSize === 0) return [];
    const totalPages = Math.ceil(length / pageSize);
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  hasPreviousPage(paginator: MatPaginator | null | undefined): boolean {
    return !!paginator && paginator.pageIndex > 0;
  }

  hasNextPage(paginator: MatPaginator | null | undefined): boolean {
    if (!paginator) return false;
    const length = paginator.length ?? 0;
    const pageSize = paginator.pageSize || 0;
    if (length === 0 || pageSize === 0) return false;
    const totalPages = Math.ceil(length / pageSize);
    return paginator.pageIndex < totalPages - 1;
  }

  goToPreviousPage(paginator: MatPaginator | null | undefined): void {
    if (paginator && this.hasPreviousPage(paginator)) {
      paginator.previousPage();
    }
  }

  goToNextPage(paginator: MatPaginator | null | undefined): void {
    if (paginator && this.hasNextPage(paginator)) {
      paginator.nextPage();
    }
  }

  goToPage(paginator: MatPaginator | null | undefined, pageIndex: number): void {
    if (!paginator) return;
    const length = paginator.length ?? 0;
    const pageSize = paginator.pageSize || 0;
    if (length === 0 || pageSize === 0) return;
    const totalPages = Math.ceil(length / pageSize);
    if (pageIndex < 0 || pageIndex >= totalPages) return;
    paginator.pageIndex = pageIndex;
    (paginator as any)._changePageSize(paginator.pageSize);
    return;
  }

  onCustomPageSizeChange(paginator: MatPaginator | null | undefined, value: any): void {
    if (!paginator) return;
    const newSize = Number(value);
    if (!newSize) return;
    (paginator as any)._changePageSize(newSize);
  }

  getCustomRangeLabel(paginator: MatPaginator | null | undefined): string {
    if (!paginator || !paginator.length) return 'Showing 0 to 0 of 0 entries';
    const startIndex = paginator.pageIndex * paginator.pageSize;
    const endIndex = Math.min(startIndex + paginator.pageSize, paginator.length);
    return `Showing ${startIndex + 1} to ${endIndex} of ${paginator.length} entries`;
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter Announcements',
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
      
      this.selectedType = result['type'] || '';
      this.selectedPriority = result['priority'] || '';
      this.selectedStatus = result['isActive'] !== undefined ? (result['isActive'] === 'true') : '';
      this.searchTerm = result['searchTerm'] || '';

      this.loadAnnouncements();
      this.cdr.markForCheck();
    });
  }

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  onReset(): void {
    this.clearFilters();
  }
}

import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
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
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  Announcement,
  AnnouncementAudienceType,
  AnnouncementChannel,
  AnnouncementFilter,
  AnnouncementPriority,
  Floor,
  Room
} from '../../../common-library/model';
import { AnnouncementsService, CreateAnnouncementRequest } from '../../../shared/services/announcements.service';
import { RoomService } from '../../../shared/services/room.service';
import { FloorService } from '../../../shared/services/floor.service';
import { AnnouncementsModalComponent } from '../announcements-modal/announcements-modal.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import {
  SearchFilterDialogComponent,
  SearchFilterDialogData,
  FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';

import { trackRow } from '../../../common-library/utils/track-by';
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

interface QuickChannels {
  push: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
}

@Component({
  selector: 'app-announcements',
  templateUrl: './announcements.component.html',
  styleUrls: ['./announcements.component.scss'],
  providers: [{ provide: MatPaginatorIntl, useClass: AnnouncementPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnnouncementsComponent implements OnInit, AfterViewInit, OnDestroy {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  announcements: Announcement[] = [];

  isLoading: boolean = false;

  // Quick announcement form
  quickOpen = false; // phones: the quick form is a pop-up card opened by the New announcement button
  quickTitle = '';
  quickMessage = '';
  quickPriority: AnnouncementPriority = 'NORMAL';
  quickAudience: AnnouncementAudienceType = 'ALL_TENANTS';
  quickChannels: QuickChannels = { push: true, email: false, sms: false, whatsapp: false };
  quickSelectedRooms: string[] = [];
  quickSelectedFloors: string[] = [];
  showScheduleFields = false;
  schedules: ScheduleEntry[] = [];
  isQuickSubmitting = false;

  scheduleHours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  scheduleMinutes = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

  availableRooms: Room[] = [];
  availableFloors: Floor[] = [];

  // Filters
  searchTerm: string = '';
  private searchSubject = new Subject<string>();
  public activeFilters: Record<string, any> = {};

  // Server-side pagination
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions: number[] = [5, 10, 25, 50];
  totalItems = 0;

  // Stats (from dashboard endpoint)
  stats = {
    total: 0,
    active: 0,
    urgent: 0,
    expiringSoon: 0
  };

  priorities = [
    { value: 'NORMAL' as AnnouncementPriority, label: 'Normal', color: 'info' },
    { value: 'URGENT' as AnnouncementPriority, label: 'Urgent', color: 'danger' }
  ];

  audiences = [
    { value: 'ALL_TENANTS' as AnnouncementAudienceType, label: 'All tenants', icon: 'bi-people' },
    { value: 'SPECIFIC_ROOMS' as AnnouncementAudienceType, label: 'Specific rooms', icon: 'bi-door-open' },
    { value: 'SPECIFIC_FLOORS' as AnnouncementAudienceType, label: 'Specific floors', icon: 'bi-building' },
    { value: 'NEW_TENANTS_ONLY' as AnnouncementAudienceType, label: 'New tenants only', icon: 'bi-person-plus' }
  ];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild('quickCol') quickCol!: ElementRef<HTMLElement>;
  private quickAnchor: Comment | null = null;

  /** Phones: the form is moved to <body> while open, so it covers the whole screen (the page's own wrapper clips fixed content). */
  openQuick(): void {
    const el = this.quickCol.nativeElement;
    this.quickAnchor = document.createComment('quick-announcement');
    el.parentNode?.insertBefore(this.quickAnchor, el);
    document.body.appendChild(el);
    this.quickOpen = true;
  }

  closeQuick(): void {
    this.quickOpen = false;
    if (this.quickAnchor?.parentNode) this.quickAnchor.parentNode.replaceChild(this.quickCol.nativeElement, this.quickAnchor);
    this.quickAnchor = null;
    this.cdr.markForCheck();
  }

  @HostListener('window:resize')
  onResize(): void { if (this.quickOpen && window.innerWidth >= 992) this.closeQuick(); }

  ngOnDestroy(): void { this.quickCol?.nativeElement.remove(); }

  private readonly filterFields: FilterField[] = [
    { key: 'title', label: 'Title', type: 'text', placeholder: 'e.g. outage', icon: 'bi-search' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'SENT', label: 'Sent' },
        { value: 'SCHEDULED', label: 'Scheduled' },
        { value: 'CANCELLED', label: 'Cancelled' }
      ],
      icon: 'bi-check-circle'
    },
    {
      key: 'priority',
      label: 'Priority',
      type: 'select',
      options: [
        { value: 'NORMAL', label: 'Normal' },
        { value: 'URGENT', label: 'Urgent' }
      ],
      icon: 'bi-flag'
    }
  ];

  constructor(
    private announcementService: AnnouncementsService,
    private roomService: RoomService,
    private floorService: FloorService,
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
      this.pageIndex = 0;
      this.loadAnnouncements();
    });
    this.loadAnnouncements();
    this.loadDashboard();
    this.loadRoomsAndFloors();
  }

  ngAfterViewInit(): void {
    this.syncPaginatorLength();
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  loadRoomsAndFloors(): void {
    this.roomService.getRooms(0, 500).subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.availableRooms = res.data.records;
          this.cdr.markForCheck();
        }
      }
    });
    this.floorService.getAllFloorsForDropdown().subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.availableFloors = res.data.records;
          this.cdr.markForCheck();
        }
      }
    });
  }

  loadDashboard(): void {
    this.announcementService.getDashboard().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.stats = {
            total: response.data.total || 0,
            active: response.data.active || 0,
            urgent: response.data.urgent || 0,
            expiringSoon: response.data.expiring || 0
          };
          this.cdr.markForCheck();
        }
      }
    });
  }

  loadAnnouncements(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    const hasFilters = Object.keys(this.activeFilters).length > 0;
    const hasSearch = !!this.searchTerm.trim();

    const request$ = (hasFilters || hasSearch)
      ? this.announcementService.searchAnnouncements({
          ...this.activeFilters,
          ...(hasSearch ? { title: this.searchTerm.trim() } : {}),
          page: this.pageIndex,
          size: this.pageSize
        } as AnnouncementFilter & { page: number, size: number })
      : this.announcementService.getAllAnnouncements(this.pageIndex, this.pageSize);

    request$.subscribe({
      next: (response) => {
        this.isLoading = false;
        if (response.success && response.data) {
          this.announcements = response.data.records || [];
          this.totalItems = response.data.totalCount || 0;
        } else {
          this.announcements = [];
          this.totalItems = 0;

          const isNoData = response.message?.toLowerCase().includes('no data') ||
            response.message?.toLowerCase().includes('not found') ||
            !response.message;

          if (!isNoData) {
            this.showSnackBar(response.message || 'Failed to load announcements', 'error');
          }
        }
        this.syncPaginatorLength();
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.announcements = [];
        this.totalItems = 0;
        this.showSnackBar('Error loading announcements. Please try again.', 'error');
        this.syncPaginatorLength();
        this.cdr.markForCheck();
      }
    });
  }

  private syncPaginatorLength(): void {
    if (this.paginator) {
      this.paginator.length = this.totalItems;
    }
  }

  onMatPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadAnnouncements();
  }

  get paginatedAnnouncements(): Announcement[] {
    return this.announcements;
  }

  /* -------------------  Quick create form  ------------------- */

  // SMS and WhatsApp checkboxes are hidden until those channels are supported,
  // so "All" only spans the channels actually shown: Push and Email.
  get allChannelsSelected(): boolean {
    return this.quickChannels.push && this.quickChannels.email;
  }

  get someChannelsSelected(): boolean {
    const count = [this.quickChannels.push, this.quickChannels.email].filter(Boolean).length;
    return count > 0 && count < 2;
  }

  get isQuickFormValid(): boolean {
    if (!this.quickTitle.trim() || !this.quickMessage.trim()) return false;
    if (this.quickAudience === 'SPECIFIC_ROOMS' && this.quickSelectedRooms.length === 0) return false;
    if (this.quickAudience === 'SPECIFIC_FLOORS' && this.quickSelectedFloors.length === 0) return false;
    if (!this.quickChannels.push && !this.quickChannels.email && !this.quickChannels.sms && !this.quickChannels.whatsapp) return false;
    return true;
  }

  toggleAllChannels(): void {
    const val = !this.allChannelsSelected;
    this.quickChannels = { ...this.quickChannels, push: val, email: val };
  }

  onSendNow(): void {
    if (!this.isQuickFormValid) {
      this.showSnackBar('Please fill in the required fields.', 'error');
      return;
    }
    this.submitQuickAnnouncement();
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
    if (!this.isQuickFormValid) {
      this.showSnackBar('Please fill in the required fields.', 'error');
      return;
    }
    if (this.schedules.some(s => !s.date || !s.hour || !s.minute)) {
      this.showSnackBar('Please select a date and time for all schedules.', 'error');
      return;
    }
    const scheduledSends = this.schedules.map(s => ({ scheduledAt: this.toIsoLocal(s.date!, s.hour, s.minute) }));
    this.submitQuickAnnouncement(scheduledSends);
  }

  private toIsoLocal(date: Date, hour: string, minute: string): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}T${hour}:${minute}:00`;
  }

  private buildAudiencePayload(): Pick<CreateAnnouncementRequest, 'audienceType' | 'audienceRoomIds' | 'audienceFloorIds'> {
    switch (this.quickAudience) {
      case 'SPECIFIC_ROOMS':
        return { audienceType: 'SPECIFIC_ROOMS', audienceRoomIds: this.quickSelectedRooms };
      case 'SPECIFIC_FLOORS':
        return { audienceType: 'SPECIFIC_FLOORS', audienceFloorIds: this.quickSelectedFloors };
      case 'NEW_TENANTS_ONLY':
        return { audienceType: 'NEW_TENANTS_ONLY' };
      default:
        return { audienceType: 'ALL_TENANTS' };
    }
  }

  private buildChannelsPayload(): { channels: AnnouncementChannel[]; pushEnabled: boolean } {
    const channels: AnnouncementChannel[] = [];
    if (this.quickChannels.email) channels.push('EMAIL');
    if (this.quickChannels.sms) channels.push('SMS');
    if (this.quickChannels.whatsapp) channels.push('WHATSAPP');
    if (this.quickChannels.push) channels.push('PUSH_NOTIFICATION');
    return { channels, pushEnabled: !!this.quickChannels.push };
  }

  private submitQuickAnnouncement(scheduledSends?: { scheduledAt: string }[]): void {
    this.isQuickSubmitting = true;
    this.cdr.markForCheck();

    const payload: CreateAnnouncementRequest = {
      title: this.quickTitle.trim(),
      message: this.quickMessage.trim(),
      priority: this.quickPriority,
      ...this.buildAudiencePayload(),
      ...this.buildChannelsPayload()
    };
    if (scheduledSends?.length) {
      payload.scheduledSends = scheduledSends;
    }

    this.announcementService.createAnnouncement(payload).subscribe({
      next: (response) => {
        this.isQuickSubmitting = false;
        if (response.success) {
          this.showSnackBar(scheduledSends?.length ? 'Announcement scheduled successfully!' : 'Announcement sent successfully!', 'success');
          this.resetQuickForm();
          this.pageIndex = 0;
          this.loadAnnouncements();
          this.loadDashboard();
        } else {
          this.showSnackBar(response.message || 'Failed to create announcement.', 'error');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isQuickSubmitting = false;
        this.showSnackBar('Error creating announcement. Please try again.', 'error');
        this.cdr.markForCheck();
      }
    });
  }

  private resetQuickForm(): void {
    this.closeQuick();
    this.quickTitle = '';
    this.quickMessage = '';
    this.quickPriority = 'NORMAL';
    this.quickAudience = 'ALL_TENANTS';
    this.quickChannels = { push: true, email: false, sms: false, whatsapp: false };
    this.quickSelectedRooms = [];
    this.quickSelectedFloors = [];
    this.schedules = [];
    this.showScheduleFields = false;
  }

  getSenderInitials(name: string | undefined): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
  }

  getSenderAvatarClass(name: string | undefined): string {
    const palette = ['av-purple', 'av-green', 'av-blue', 'av-teal', 'av-pink', 'av-indigo', 'av-orange', 'av-amber'];
    return palette[name ? name.charCodeAt(0) % palette.length : 0];
  }

  getAnnouncementChannels(ann: Announcement): string[] {
    const tags: string[] = [];
    if (ann.pushEnabled) tags.push('push');
    (ann.channels || []).forEach(c => tags.push(c.toLowerCase()));
    return tags;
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
      data: { announcement }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        this.showSnackBar('Announcement updated successfully!', 'success');
        this.loadAnnouncements();
        this.loadDashboard();
      }
    });
  }

  cancelAnnouncement(announcement: Announcement): void {
    if (announcement.status === 'SENT') {
      this.showSnackBar('Sent announcements cannot be cancelled.', 'error');
      return;
    }
    this.confirmService.confirm(
      'Cancel Announcement',
      `Are you sure you want to cancel "${announcement.title}"? This action cannot be undone.`,
      { confirmText: 'Cancel Announcement', type: 'danger' }
    ).subscribe(confirmed => {
      if (confirmed) {
        this.announcementService.cancelAnnouncement(announcement.id).subscribe({
          next: (response) => {
            if (response.success) {
              this.showSnackBar('Announcement cancelled.', 'success');
              this.loadAnnouncements();
              this.loadDashboard();
            } else {
              this.showSnackBar(response.message || 'Failed to cancel announcement.', 'error');
            }
          },
          error: () => this.showSnackBar('Error cancelling announcement.', 'error')
        });
      }
    });
  }

  getPriorityInfo(priority: AnnouncementPriority) {
    return this.priorities.find((p) => p.value === priority);
  }

  getTargetAudienceLabel(ann: Announcement): string {
    switch (ann.audienceType) {
      case 'ALL_TENANTS':
        return 'All Tenants';
      case 'SPECIFIC_ROOMS':
        return `${ann.audienceRoomNumbers?.length || ann.audienceRoomIds?.length || 0} Room(s)`;
      case 'SPECIFIC_FLOORS':
        return `${ann.audienceFloorNames?.length || ann.audienceFloorIds?.length || 0} Floor(s)`;
      case 'NEW_TENANTS_ONLY':
        return 'New Tenants Only';
      default:
        return ann.audienceType;
    }
  }

  isExpiringSoon(dateStr: string | null | undefined): boolean {
    if (!dateStr) return false;
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const expiry = new Date(dateStr);
    return expiry <= threeDaysFromNow && expiry >= now;
  }

  isExpired(dateStr: string | null | undefined): boolean {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  }

  showSnackBar(message: string, type: 'success' | 'error'): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: type === 'success' ? 'snackbar-success' : 'snackbar-error'
    });
  }

  trackByFn(_: number, item: Announcement): string {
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
      this.pageIndex = 0;
      this.loadAnnouncements();
      this.cdr.markForCheck();
    });
  }

  get hasActiveFilters(): boolean {
    return Object.keys(this.activeFilters).length > 0;
  }

  onReset(): void {
    this.activeFilters = {};
    this.searchTerm = '';
    this.pageIndex = 0;
    this.loadAnnouncements();
  }
}

import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { AnnouncementsService } from '../../../shared/services/announcements.service';
import { TenantService } from '../../../shared/services/tenant.service';
import { tenantBack } from '../tenant-back';

import { trackRow } from '../../../common-library/utils/track-by';
interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: string;
  targetAudience: string;
  createdAt: Date;
  expiryDate?: Date;
  isActive: boolean;
  isRead?: boolean;
  author?: string;
}

@Component({
  selector: 'app-tenant-announcements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tenant-announcements.component.html',
  styleUrls: ['./tenant-announcements.component.scss']
})
export class TenantAnnouncementsComponent implements OnInit, OnDestroy {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  private destroy$ = new Subject<void>();

  announcements: Announcement[] = [];
  filteredAnnouncements: Announcement[] = [];
  selectedAnnouncement: Announcement | null = null;

  selectedFilter: string = 'all';
  searchTerm: string = '';

  isLoading: boolean = false;
  loadFailed = false;

  stats = {
    total: 0,
    unread: 0,
    important: 0
  };

  filterOptions = [
    { value: 'all', label: 'All', icon: 'bi-list-ul' },
    { value: 'unread', label: 'Unread', icon: 'bi-envelope' },
    { value: 'important', label: 'Important', icon: 'bi-star' }
  ];

  constructor(
    private breadcrumbService: BreadcrumbService,
    private announcementService: AnnouncementsService,
    private tenantService: TenantService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  private readonly location = inject(Location);
  /** Shown as the sender in the detail sheet: announcements come from the resident's own hostel. */
  hostelName = '';

  onBack(): void { tenantBack(this.router, this.location); }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Announcements', url: '/core/tenant/announcements' }
    ]);
    this.loadAnnouncements();
    this.tenantService.getMyProfile().pipe(takeUntil(this.destroy$)).subscribe(p => {
      if (p?.hostelName) { this.hostelName = p.hostelName; this.cdr.markForCheck(); }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAnnouncements(): void {
    this.isLoading = true;
    this.loadFailed = false;
    this.cdr.markForCheck();

    this.announcementService.getAllAnnouncements(0, 100).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res && res.success && res.data?.records && Array.isArray(res.data.records) && res.data.records.length > 0) {
          const apiAnnouncements: Announcement[] = res.data.records.map((item: any) => ({
            id: item.id || String(Math.random()),
            title: item.title,
            message: item.message,
            priority: (item.priority || 'normal').toLowerCase(),
            targetAudience: (item.audienceType || 'all_tenants').toLowerCase(),
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
            expiryDate: item.endDate ? new Date(item.endDate) : undefined,
            isActive: item.status !== 'CANCELLED',
            isRead: !!item.read,
            author: item.createdByUsername || 'SuperAdmin / Hostel Admin'
          }));
          this.announcements = apiAnnouncements;
        } else {
          this.loadFailed = !res?.success;
          this.announcements = []; // never show sample data to residents
        }
        this.applyFilters();
        this.calculateStats();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.warn('Failed to load announcements:', err);
        this.isLoading = false;
        this.loadFailed = true;
        this.announcements = []; // never show sample data to residents
        this.applyFilters();
        this.calculateStats();
        this.cdr.markForCheck();
      }
    });
  }

  applyFilters(): void {
    let filtered = [...this.announcements];

    if (this.selectedFilter === 'unread') {
      filtered = filtered.filter(a => !a.isRead);
    } else if (this.selectedFilter === 'important') {
      filtered = filtered.filter(a => a.priority === 'urgent' || a.priority === 'high');
    }

    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(a =>
        a.title.toLowerCase().includes(search) ||
        a.message.toLowerCase().includes(search)
      );
    }

    this.filteredAnnouncements = filtered;
  }

  calculateStats(): void {
    this.stats.total = this.announcements.length;
    this.stats.unread = this.announcements.filter(a => !a.isRead).length;
    this.stats.important = this.announcements.filter(a => a.priority === 'urgent' || a.priority === 'high').length;
  }

  onFilterChange(filter: string): void {
    this.selectedFilter = filter;
    this.applyFilters();
  }

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm = target.value;
    this.applyFilters();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.applyFilters();
  }

  viewAnnouncement(announcement: Announcement): void {
    this.selectedAnnouncement = announcement;
    
    this.setRead(announcement);
  }

  closeAnnouncementDetail(): void {
    this.selectedAnnouncement = null;
  }

  markAsRead(announcement: Announcement, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.setRead(announcement);
    this.applyFilters();
  }

  markAllAsRead(): void {
    this.announcements.forEach(a => this.setRead(a));
    this.applyFilters();
  }

  /** Remembered on the server, so it stays read after a reload. */
  private setRead(announcement: Announcement): void {
    if (announcement.isRead) return;
    announcement.isRead = true;
    this.calculateStats();
    // not tied to destroy$: leaving the screen at once must not cancel the save
    this.announcementService.markRead(announcement.id)
      .subscribe({ error: err => console.warn('Could not save the read mark:', err) });
  }

  getPriorityIcon(priority: string): string {
    const icons: any = {
      urgent: 'bi-exclamation-triangle',
      high: 'bi-exclamation-circle',
      medium: 'bi-bell',
      normal: 'bi-bell',
      low: 'bi-info-circle'
    };
    return icons[priority] || 'bi-bell';
  }

  getPriorityStyle(priority: string): { bg: string; color: string } {
    const styles: any = {
      urgent: { bg: 'var(--status-error-bg)', color: 'var(--status-error-color)' },
      high: { bg: 'var(--status-error-bg)', color: 'var(--status-error-color)' },
      medium: { bg: 'var(--status-info-bg)', color: 'var(--status-info-color)' },
      normal: { bg: 'var(--status-info-bg)', color: 'var(--status-info-color)' },
      low: { bg: 'var(--status-success-bg)', color: 'var(--status-success-color)' }
    };
    return styles[priority] || styles['normal'];
  }

  getAudienceLabel(audience: string): string {
    const labels: any = {
      all_tenants: 'All Tenants',
      specific_rooms: 'Selected Rooms',
      specific_floors: 'Selected Floors',
      new_tenants_only: 'New Tenants'
    };
    return labels[audience] || 'All Tenants';
  }

  isExpiringSoon(announcement: Announcement): boolean {
    if (!announcement.expiryDate) return false;
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    return announcement.expiryDate <= threeDaysFromNow && announcement.expiryDate >= new Date();
  }

  getDaysUntilExpiry(announcement: Announcement): number {
    if (!announcement.expiryDate) return 0;
    const diff = announcement.expiryDate.getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  refreshAnnouncements(): void {
    this.loadAnnouncements();
  }
}
import { ConfirmService } from '../../shared/services/confirm.service';
import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { takeUntil } from 'rxjs/operators';
import { NotificationService } from '../../shared/services/notification.service';
import { Notification, complaintNumberOf } from '../../shared/models/notification.model';
import { Router } from '@angular/router';
import { LoginService } from '../../auth/login.service';

import { trackRow } from '../../common-library/utils/track-by';
@Component({
  selector: 'app-notifications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notifications-page.component.html',
  styleUrls: ['./notifications-page.component.scss']
})
export class NotificationsPageComponent implements OnInit, OnDestroy {
  private readonly confirmService = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly login = inject(LoginService);
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  allNotifications: Notification[] = [];
  filteredNotifications: Notification[] = [];
  activeTab: 'all' | 'unread' = 'all';
  isLoading = false;
  unreadCount = 0;

  private destroy$ = new Subject<void>();

  constructor(
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Notifications', url: '/notifications' }
    ]);
    this.notificationService.loadNotificationsFromApi();

    this.notificationService.isLoading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
        this.cdr.markForCheck();
      });

    this.notificationService.notificationsList$
      .pipe(takeUntil(this.destroy$))
      .subscribe(list => {
        this.allNotifications = list;
        this.applyFilter();
        this.cdr.markForCheck();
      });

    this.notificationService.unreadCount$
      .pipe(takeUntil(this.destroy$))
      .subscribe(count => {
        this.unreadCount = count;
        this.cdr.markForCheck();
      });
  }

  setTab(tab: 'all' | 'unread'): void {
    this.activeTab = tab;
    this.applyFilter();
  }

  private applyFilter(): void {
    this.filteredNotifications = this.activeTab === 'unread'
      ? this.allNotifications.filter(n => !n.isRead)
      : [...this.allNotifications];
  }

  markAsRead(notification: Notification): void {
    if (!notification.isRead && notification.id) {
      this.notificationService.markAsReadLocal(notification.id);
    }
    const complaint = complaintNumberOf(notification);
    if (!complaint) return;
    if (this.login.hasAnyRole(['TENANT'])) {
      this.router.navigate(['/core/tenant/complaints']);
    } else {
      this.router.navigate(['/core/operations/complaints'], { queryParams: { q: complaint, open: complaint } });
    }
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead();
  }

  deleteNotification(notification: Notification, event: MouseEvent): void {
    event.stopPropagation();
    const id = notification.id;
    if (!id) return;
    this.confirmService.confirmDelete('this notification').subscribe(ok => {
      if (ok) this.notificationService.deleteNotificationLocal(id);
    });
  }

  getNotificationIcon(type: string): string {
    const t = (type || '').toUpperCase();
    switch (t) {
      case 'PAYMENT_RECEIVED':
      case 'SUCCESS':
        return 'bi-check-circle';
      case 'PAYMENT_DUE':
      case 'COMPLAINT_CREATED':
      case 'MAINTENANCE':
      case 'WARNING':
        return 'bi-exclamation-triangle';
      case 'ERROR':
        return 'bi-x-circle';
      default:
        return 'bi-info-circle';
    }
  }

  getNotificationClass(type: string): string {
    const t = (type || '').toUpperCase();
    switch (t) {
      case 'PAYMENT_RECEIVED':
      case 'SUCCESS':
        return 'success';
      case 'PAYMENT_DUE':
      case 'COMPLAINT_CREATED':
      case 'MAINTENANCE':
      case 'WARNING':
        return 'warning';
      case 'ERROR':
        return 'error';
      default:
        return 'info';
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

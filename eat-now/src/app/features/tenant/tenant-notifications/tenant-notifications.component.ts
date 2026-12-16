import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { NotificationService } from '../../../shared/services/notification.service';
import { Notification } from '../../../shared/models/notification.model';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { trackRow } from '../../../common-library/utils/track-by';

@Component({
  selector: 'app-tenant-notifications',
  templateUrl: './tenant-notifications.component.html',
  styleUrls: ['./tenant-notifications.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantNotificationsComponent implements OnInit, OnDestroy {
  readonly trackRow = trackRow;

  notifications: Notification[] = [];
  unreadCount = 0;
  isLoading = false;

  private destroy$ = new Subject<void>();

  constructor(
    private notificationService: NotificationService,
    private breadcrumbService: BreadcrumbService,
    private location: Location,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([{ label: 'Notifications', url: '/core/tenant/notifications' }]);
    this.notificationService.notificationsList$.pipe(takeUntil(this.destroy$)).subscribe(list => {
      this.notifications = list;
      this.cdr.markForCheck();
    });
    this.notificationService.unreadCount$.pipe(takeUntil(this.destroy$)).subscribe(n => {
      this.unreadCount = n;
      this.cdr.markForCheck();
    });
    this.notificationService.isLoading$.pipe(takeUntil(this.destroy$)).subscribe(l => {
      this.isLoading = l;
      this.cdr.markForCheck();
    });
    this.notificationService.loadNotificationsFromApi();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  back(): void { this.location.back(); }

  markRead(n: Notification): void {
    if (n.id && !n.isRead) this.notificationService.markAsReadLocal(n.id);
  }

  markAllRead(): void { this.notificationService.markAllAsRead(); }
}

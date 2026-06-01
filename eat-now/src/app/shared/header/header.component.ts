import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  Input,
  Output,
  EventEmitter,
  HostListener,
  ChangeDetectorRef
} from '@angular/core';
import { Router } from '@angular/router';
import { Subject, EMPTY } from 'rxjs';
import { takeUntil, switchMap, map } from 'rxjs/operators';
import { ThemeService } from '../services/theme.service';
import { LayoutService } from '../services/layout.service';
import { TranslateService } from '@ngx-translate/core';
import { UamService } from '../../uam/services/uam.service';
import { LoginService } from '../../auth/login.service';
import { NotificationService } from '../services/notification.service';
import { Notification as AppNotification } from '../models/notification.model';
import { PreferenceService, PreferenceType, PreferenceConfig } from '../../common-library/services/preference.service';
import { BranchService } from '../../common-library/services/branch.service';
import { ConfirmService } from '../services/confirm.service';


@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss']
})
export class HeaderComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() sidebarCollapsed = false;
  @Output() sidebarToggle = new EventEmitter<void>();

  isMobile = false;
  isTablet = false;

  userName = '';
  userRole = '';
  userEmail = '';
  userAvatar: string | null = null;

  loggedInUser = '';

  notifications: AppNotification[] = [];
  notificationCount = 0;

  preferenceConfig: PreferenceConfig = {
    preferenceValue: PreferenceType.YOURS,
    showDropdown: false,
    hasBranches: false,
    isParent: false
  };

  private readonly MOBILE_BREAKPOINT = 768;
  private readonly TABLET_BREAKPOINT = 1024;
  private destroy$ = new Subject<void>();

  constructor(
    private readonly router: Router,
    private readonly theme: ThemeService,
    public layout: LayoutService,
    private translate: TranslateService,
    private uamService: UamService,
    private loginService: LoginService,
    private notificationService: NotificationService,
    private preferenceService: PreferenceService,
    private branchService: BranchService,
    private confirmService: ConfirmService,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.currentLang = this.translate.currentLang || this.translate.defaultLang || 'en';
  }

  currentLang = 'en';
  currentMode: 'light' | 'dark' = 'light';

  switchLanguage(lang: string): void {
    this.translate.use(lang);
    this.currentLang = lang;
    localStorage.setItem('app-lang', lang);
  }

  ngOnInit(): void {
    this.checkScreenSize();
    this.initializeUser();
    this.initializeTheme();
    this.subscribeToNotifications();
    this.subscribeToLayoutChanges();
    this.initializePreference();
    this.loadBranchDetails();
  }

  /**
   * Fetch full user details from the UAM inquiry API
   */
  private fetchUserDetails(): void {
    // API changed to require ID for inquiry, but we only have username here.
    // Disabling comprehensive user details fetch for now.
    /*
    const username = this.loginService.getUsername();
    if (username) {
      this.uamService.inquiryUser(username).subscribe({
        next: (res) => {
          if (res.success && res.data && res.data.content && res.data.content.length > 0) {
            // Robustly find the user that matches the current username
            const matchingUser = res.data.content.find(u =>
              u.username.toLowerCase() === username.toLowerCase() ||
              u.email?.toLowerCase() === username.toLowerCase()
            );

            if (matchingUser) {
              const rawData = matchingUser as any;
              // Prioritize Full Name or First + Last Name if they exist in the response
              if (rawData.fullName) {
                this.userName = rawData.fullName;
              } else if (rawData.firstName || rawData.lastName) {
                this.userName = `${rawData.firstName || ''} ${rawData.lastName || ''}`.trim();
              } else {
                // Fallback to formatted username
                this.userName = this.formatUserName(matchingUser.username);
              }

              this.userEmail = matchingUser.email;
              this.userRole = matchingUser.roleNames && matchingUser.roleNames.length > 0
                ? matchingUser.roleNames[0]
                : this.userRole;
            } else {
              console.warn(`User ${username} not found in inquiry results. Falling back to session data.`);
            }
          }
        },
        error: (err) => {
          console.error('Error fetching user details in header:', err);
        }
      });
    }
    */
  }

  ngAfterViewInit(): void {
    if ((window as any).lucide) {
      (window as any).lucide.createIcons();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    const width = window.innerWidth;
    this.isMobile = width < this.MOBILE_BREAKPOINT;
    this.isTablet =
      width >= this.MOBILE_BREAKPOINT && width < this.TABLET_BREAKPOINT;
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    if (session) {
      this.userName = this.formatUserName(session.username);
      this.userRole = session.roles.length > 0 ? session.roles[0] : 'User';
      this.userEmail = session.username; // Assuming username is email or similar
    } else {
      // Fallback or secondary check
      this.loggedInUser = sessionStorage.getItem('loggedInUser') || '';
      if (this.loggedInUser) {
        this.userName = this.formatUserName(this.loggedInUser);
      }
    }
  }

  private formatUserName(email: string): string {
    if (!email) return '';
    const namePart = email.split('@')[0];
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  private initializePreference(): void {
    this.preferenceConfig = this.preferenceService.getPreferenceConfig();
  }

  onPreferenceChange(value: any): void {
    const pref = value as PreferenceType;
    this.preferenceService.savePreference(pref);
    this.preferenceConfig.preferenceValue = pref;
    
    // Refresh the current route to reload data with new preference
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([currentUrl]);
    });
  }

  selectedHostelName = 'Sunrise Boys Hostel · Bengaluru';
  branchesList: any[] = [];

  private loadBranchDetails(): void {
    const session = this.loginService.getUserSession();
    if (session && session.clientId) {
      this.branchService.getAllBranches(session.clientId, 0, 100)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            if (res.success && res.data && res.data.branches && res.data.branches.length > 0) {
              this.branchesList = res.data.branches;
              const childId = session.childId;
              const currentBranch = this.branchesList.find(b => b.childId === childId) || this.branchesList[0];
              if (currentBranch) {
                this.selectedHostelName = `${currentBranch.hostelName} · ${currentBranch.city}`;
                sessionStorage.setItem('active_branch_name', currentBranch.hostelName || currentBranch.branchName || '');
              }
              this.cdr.markForCheck();
            }
          },
          error: (err) => {
            console.error('Error loading branches in header:', err);
          }
        });
    }
  }

  get userInitials(): string {
    return this.userName
      .split(' ')
      .filter(Boolean)
      .map(p => p[0].toUpperCase())
      .slice(0, 2)
      .join('');
  }

  private initializeTheme(): void {
    const state = this.theme.getState();
    this.theme.init();
    this.currentMode = state.mode;
    document.documentElement.setAttribute('data-brand-color', state.color);
    document.body.classList.toggle('dark-theme', state.mode === 'dark');
  }

  toggleDarkMode(event?: any): void {
    if (event && event.stopPropagation) {
      event.stopPropagation();
    }
    this.currentMode = this.currentMode === 'light' ? 'dark' : 'light';
    this.theme.setMode(this.currentMode);
    document.body.classList.toggle('dark-theme', this.currentMode === 'dark');
  }

  private subscribeToLayoutChanges(): void {
    this.layout.collapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.sidebarCollapsed = collapsed;
        this.cdr.markForCheck();
      });
  }

  toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  // ================= Notifications =================
  private subscribeToNotifications(): void {
    // Always show the latest 10 from the shared list (reacts to mark-read, delete, new arrivals)
    this.notificationService.notificationsList$
      .pipe(
        takeUntil(this.destroy$),
        map(list => list.slice(0, 10))
      )
      .subscribe(notifications => {
        this.notifications = notifications;
        this.cdr.markForCheck();
      });

    this.notificationService.unreadCount$
      .pipe(takeUntil(this.destroy$))
      .subscribe(count => {
        this.notificationCount = count;
        this.cdr.markForCheck();
      });
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead();
  }

  onNotificationClick(notification: AppNotification): void {
    if (!notification.isRead && notification.id) {
      this.notificationService.markAsReadLocal(notification.id);
    }
  }

  dismissNotification(notification: AppNotification, event: MouseEvent): void {
    event.stopPropagation();
    if (notification.id) {
      this.notificationService.deleteNotificationLocal(notification.id);
    }
  }

  onNotificationIconClick(): void {
    this.notificationService.loadUnreadNotifications();
  }

  viewAllNotifications(): void {
    this.router.navigate(['/notifications']);
  }

  getNotificationIcon(type: string | any): string {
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
      case 'ANNOUNCEMENT':
      case 'INFO':
      default:
        return 'bi-info-circle';
    }
  }

  getNotificationClass(type: string | any): string {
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

  goToProfile(): void {
    this.router.navigate(['/core/user-profile']);
  }

  goToSettings(): void {
    this.router.navigate(['/settings']);
  }

  psdChange(): void {
    this.router.navigate(['/core/user-profile']);
  }

  goToHelp(): void {
    this.router.navigate(['/help']);
  }

  logout(): void {
    this.confirmService.confirm(
      'Confirm Logout',
      'Are you sure you want to log out of your session?',
      {
        confirmText: 'Yes, Logout',
        cancelText: 'Cancel',
        type: 'danger',
        icon: 'logout',
        iconType: 'mat'
      }
    ).pipe(
      switchMap(confirmed => {
        if (!confirmed) return EMPTY;
        const username = this.loginService.getUsername() || 'admin';
        return this.uamService.logout(username);
      })
    ).subscribe({
      next: () => this.loginService.logout(),
      error: () => this.loginService.logout()
    });
  }
}
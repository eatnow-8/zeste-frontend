import { TourService } from '../tour/tour.service';
import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  Input,
  Output,
  EventEmitter,
  HostListener,
  ChangeDetectorRef,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { Subject, EMPTY } from 'rxjs';
import { takeUntil, switchMap, map, filter } from 'rxjs/operators';
import { BreadcrumbService } from '../services/breadcrumb.service';
import { ThemeService } from '../services/theme.service';
import { LayoutService } from '../services/layout.service';
import { TranslateService } from '@ngx-translate/core';
import { UamService } from '../../uam/services/uam.service';
import { LoginService } from '../../auth/login.service';
import { NotificationService } from '../services/notification.service';
import { Notification as AppNotification } from '../models/notification.model';
import { PreferenceService, PreferenceType, PreferenceConfig, Preference, BRANCH_PREFIX, branchIdOf } from '../../common-library/services/preference.service';
import { BranchService } from '../../common-library/services/branch.service';
import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';
import { FileService } from '../services/file.service';
import { ConfirmService } from '../services/confirm.service';
import { NavigationEnd } from '@angular/router';
import { MatMenuTrigger } from '@angular/material/menu';
import { FavoritePage, FavoritesService } from '../services/favorites.service';


@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  // Rendered on every page: OnPush keeps it out of app-wide change detection. All async state
  // changes below already call markForCheck(); template and host-listener events mark it automatically.
  changeDetection: ChangeDetectionStrategy.OnPush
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

  /** Pages starred from the sidenav, shown in the header "Favorites" card. */
  favorites: FavoritePage[] = [];
  filteredFavorites: FavoritePage[] = [];
  favoritesFilter = '';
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
    private fileService: FileService,
    private confirmService: ConfirmService,
    private readonly cdr: ChangeDetectorRef,
    private readonly tour: TourService,
    private favoritesService: FavoritesService,
    private onboardingService: ClientOnboardingService
  ) {
    this.currentLang = this.translate.currentLang || this.translate.defaultLang || 'en';
  }

  /** Current page name shown in the phone app bar (last breadcrumb). */
  pageTitle = '';
  private readonly breadcrumbs = inject(BreadcrumbService);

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
    this.breadcrumbs.breadcrumbs.pipe(takeUntil(this.destroy$)).subscribe(items => {
      this.pageTitle = items.length ? items[items.length - 1].label : '';
      this.cdr.markForCheck();
    });
    this.subscribeToNotifications();
    this.subscribeToLayoutChanges();
    this.initializePreference();
    this.syncBranchViewClass();
    this.loadBranchDetails();

    this.favoritesService.favorites$
      .pipe(takeUntil(this.destroy$))
      .subscribe(favorites => {
        this.favorites = favorites;
        this.applyFavoritesFilter();
        this.cdr.markForCheck();
      });

    this.router.events
      .pipe(
        filter(e => e instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.initializeUser();
        this.cdr.markForCheck();
      });
  }

  @HostListener('window:profileUpdated')
  @HostListener('window:storage')
  onProfileUpdated(): void {
    this.initializeUser();
    this.cdr.markForCheck();
  }

  /**
   * Fetch full user details from the UAM inquiry API
   */
  private fetchUserDetails(): void {
  }

  ngAfterViewInit(): void {
    if ((window as any).lucide) {
      (window as any).lucide.createIcons();
    }
  }

  /** A branch is view-only for the owner: styles/_buttons.scss greys out action buttons under body.branch-view. */
  private syncBranchViewClass(): void {
    document.body.classList.toggle('branch-view', this.viewingBranch);
  }

  ngOnDestroy(): void {
    document.body.classList.remove('branch-view');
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
      this.userEmail = session.username;
    } else {
      this.loggedInUser = sessionStorage.getItem('loggedInUser') || '';
      if (this.loggedInUser) {
        this.userName = this.formatUserName(this.loggedInUser);
      }
    }

    const savedProfile = localStorage.getItem('zeste_user_profile');
    if (savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        if (parsed.name) this.userName = parsed.name;
        if (parsed.email) this.userEmail = parsed.email;
      } catch (e) {}
    }

    const storedAvatar = localStorage.getItem('zeste_user_profile_avatar');
    if (storedAvatar) {
      this.userAvatar = storedAvatar;
    } else {
      const savedFileName = localStorage.getItem('zeste_avatar_file_name');
      if (savedFileName) {
        this.fileService.downloadFile(savedFileName).subscribe({
          next: (downloadRes: any) => {
            if (downloadRes?.success && downloadRes.data?.content) {
              this.userAvatar = `data:image/png;base64,${downloadRes.data.content}`;
              localStorage.setItem('zeste_user_profile_avatar', this.userAvatar);
              this.cdr.markForCheck();
            }
          }
        });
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

  /** Switch what the owner is looking at: every branch, the main hostel, or one branch. */
  onPreferenceChange(pref: Preference): void {
    if (pref === this.preferenceConfig.preferenceValue) return;
    this.preferenceService.savePreference(pref);
    this.preferenceConfig = { ...this.preferenceConfig, preferenceValue: pref };
    this.cdr.markForCheck();

    this.syncBranchViewClass();
    // Let the sidenav hide or show Branches for the new view.
    window.dispatchEvent(new Event('branchConfigChanged'));

    // Switching view always lands on the dashboard (the detour through '/' makes it reload even when already there).
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => this.router.navigateByUrl('/core/dashboard'));
  }

  /** The owner's own hostel, shown in the switcher instead of a generic "Main hostel". */
  mainHostelName = '';

  selectedHostelName = '';
  branchesList: any[] = [];

  readonly PreferenceType = PreferenceType;
  readonly branchPref = (id: string): Preference => `${BRANCH_PREFIX}${id}`;

  /** The owner is looking at one branch only. */
  get viewingBranch(): boolean {
    return !!branchIdOf(this.preferenceConfig.preferenceValue);
  }

  /** Text on the switcher button. */
  get viewLabel(): string {
    const pref = this.preferenceConfig.preferenceValue;
    if (pref === PreferenceType.ALL) return 'All branches';
    if (pref === PreferenceType.YOURS) return this.mainHostelName || 'Main hostel';
    const b = this.branchesList.find(x => x.childId === branchIdOf(pref));
    return b ? (b.hostelName || 'Branch') : 'Branch';
  }

  private loadBranchDetails(): void {
    // Hostel records are BRANCHES:VIEW; residents and most staff would only get a 403.
    if (!this.loginService.hasPermission('BRANCHES', 'VIEW')) return;
    this.onboardingService.getMyOnboarding().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.mainHostelName = res?.data?.records?.[0]?.hostelName || '';
        this.cdr.markForCheck();
      },
      error: () => { /* keep the generic label */ }
    });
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

  trackByNotification(index: number, n: AppNotification): string | number {
    return n.id ?? index;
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

  /** Hostel owners manage their own plan from the profile menu. */
  get canViewMySubscription(): boolean {
    return this.loginService.hasAnyRole(['SUPER_ADMIN']);
  }

  goToMySubscription(): void {
    this.router.navigate(['/core/finance/subscription-upgrade']);
  }

  goToSettings(): void {
    this.router.navigate(['/settings']);
  }

  replayTour(): void { if (!this.tour.startScreen(true)) this.tour.start(true); }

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

  // ===== Favorites card =====

  onFavoritesOpened(): void {
    this.onFavoritesFilter('');
  }

  onFavoritesFilter(term: string): void {
    this.favoritesFilter = term;
    this.applyFavoritesFilter();
    this.cdr.markForCheck();
  }

  openFavorite(route: string, trigger?: MatMenuTrigger): void {
    const { path, queryParams } = FavoritesService.toNavigation(route);
    this.router.navigate([path], { queryParams });
    trigger?.closeMenu();
  }

  /** Enter in the filter box opens the first match. */
  openFirstFavorite(trigger?: MatMenuTrigger): void {
    const first = this.filteredFavorites[0];
    if (first) {
      this.openFavorite(first.route, trigger);
    }
  }

  removeFavorite(route: string, event?: Event): void {
    event?.stopPropagation();
    this.favoritesService.remove(route);
  }

  isFavoriteActive(route: string): boolean {
    const { path } = FavoritesService.toNavigation(route);
    return this.router.isActive(path, { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' });
  }

  trackByFavorite(_index: number, fav: FavoritePage): string {
    return fav.route;
  }

  private applyFavoritesFilter(): void {
    const term = this.favoritesFilter.trim().toLowerCase();
    this.filteredFavorites = term
      ? this.favorites.filter(f => String(this.translate.instant(f.title) || '').toLowerCase().includes(term))
      : this.favorites;
  }
}
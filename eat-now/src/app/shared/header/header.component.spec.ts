import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { NavigationEnd, Router, Event as RouterEvent } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { LayoutService } from '../services/layout.service';
import { LoginService } from '../../auth/login.service';
import { UamService } from '../../uam/services/uam.service';
import { NotificationService } from '../services/notification.service';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { TranslateService } from '@ngx-translate/core';
import { ConfirmService } from '../services/confirm.service';
import { BranchService } from '../../common-library/services/branch.service';
import { FileService } from '../services/file.service';
import { MaskPipe } from '../pipes/mask.pipe';
import { GetAllBranchesResponse } from '../../common-library/models/branch.models';
import { UserSession } from '../../auth/models/auth.models';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { Notification as AppNotification } from '../models/notification.model';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let themeServiceSpy: jasmine.SpyObj<ThemeService>;
  let layoutServiceSpy: jasmine.SpyObj<LayoutService>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let notifServiceSpy: jasmine.SpyObj<NotificationService>;
  let prefServiceSpy: jasmine.SpyObj<PreferenceService>;
  let translateSpy: jasmine.SpyObj<TranslateService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let fileServiceSpy: jasmine.SpyObj<FileService>;
  let routerEvents$: Subject<RouterEvent>;

  const collapsed$ = new BehaviorSubject<boolean>(false);
  let notificationsList$: BehaviorSubject<AppNotification[]>;
  let unreadCount$: BehaviorSubject<number>;

  const sampleNotification: AppNotification = {
    id: 'n1',
    clientId: 'client-001',
    receiverId: 'admin@example.com',
    title: 'New Order',
    message: 'A new order has been placed',
    type: 'INFO',
    isRead: false,
    createdAt: new Date().toISOString()
  };

  const baseSession = (overrides: Partial<UserSession> = {}): UserSession => ({
    username: 'john.doe@example.com',
    roles: ['ROLE_ADMIN'],
    token: 'mock-token',
    clientId: 'c001',
    childId: undefined,
    issuedAt: new Date(),
    expiresAt: new Date(Date.now() + 3600000),
    forcePasswordChange: false,
    ...overrides
  });

  const branchesResponse: GetAllBranchesResponse = {
    success: true,
    status: 200,
    message: '',
    data: {
      branches: [
        { childId: 'b1', hostelName: 'Alpha Hostel', hostelType: 'BOYS', city: 'Pune', state: 'MH', status: 'ACTIVE', createdAt: new Date() },
        { childId: 'b2', hostelName: 'Beta Hostel', hostelType: 'GIRLS', city: 'Goa', state: 'GA', status: 'ACTIVE', createdAt: new Date() }
      ],
      totalElements: 2,
      totalPages: 1,
      currentPage: 0
    }
  };

  beforeEach(async () => {
    localStorage.removeItem('zeste_user_profile');
    localStorage.removeItem('zeste_user_profile_avatar');
    localStorage.removeItem('zeste_avatar_file_name');
    notificationsList$ = new BehaviorSubject<AppNotification[]>([sampleNotification]);
    unreadCount$ = new BehaviorSubject<number>(0);
    routerEvents$ = new Subject<RouterEvent>();

    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl'], { events: routerEvents$.asObservable() });
    routerSpy.navigateByUrl.and.returnValue(Promise.resolve(true));
    routerSpy.navigate.and.returnValue(Promise.resolve(true));
    Object.defineProperty(routerSpy, 'url', { value: '/core/dashboard' });

    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState', 'setMode', 'init']);
    themeServiceSpy.getState.and.returnValue({ mode: 'light', color: '#002B61', fontFamily: 'Poppins' });

    layoutServiceSpy = jasmine.createSpyObj('LayoutService', ['toggle', 'setCollapsed'], {
      collapsed$: collapsed$.asObservable()
    });

    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'getUserSession',
      'hasPermission',
      'getUserRoles',
      'logout',
      'getUsername',
      'hasAnyRole'
    ]);
    loginServiceSpy.getUserSession.and.returnValue(baseSession());
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    loginServiceSpy.getUsername.and.returnValue('john.doe@example.com');
    loginServiceSpy.hasAnyRole.and.callFake((roles: string[]) => roles.includes('ADMIN'));

    uamServiceSpy = jasmine.createSpyObj('UamService', ['logout', 'inquiryUser']);
    uamServiceSpy.logout.and.returnValue(of({ success: true, message: 'Logged out' } as any));

    notifServiceSpy = jasmine.createSpyObj('NotificationService', [
      'markAllAsRead',
      'markAsReadLocal',
      'deleteNotificationLocal',
      'loadUnreadNotifications'
    ], {
      notificationsList$: notificationsList$.asObservable(),
      unreadCount$: unreadCount$.asObservable()
    });

    prefServiceSpy = jasmine.createSpyObj('PreferenceService', [
      'getPreferenceConfig',
      'savePreference'
    ]);
    prefServiceSpy.getPreferenceConfig.and.returnValue({
      preferenceValue: PreferenceType.YOURS,
      showDropdown: false,
      hasBranches: false,
      isParent: false
    });

    translateSpy = jasmine.createSpyObj('TranslateService', ['use', 'get']);
    (translateSpy as any).currentLang = 'en';
    (translateSpy as any).defaultLang = 'en';

    confirmServiceSpy = jasmine.createSpyObj('ConfirmService', ['confirm']);
    confirmServiceSpy.confirm.and.returnValue(of(true));

    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches']);
    branchServiceSpy.getAllBranches.and.returnValue(of(branchesResponse));

    fileServiceSpy = jasmine.createSpyObj('FileService', ['downloadFile']);
    fileServiceSpy.downloadFile.and.returnValue(of({ success: true, data: { content: 'QUJD' } }));

    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      imports: [HttpClientTestingModule, MaskPipe, MatMenuModule, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: LayoutService, useValue: layoutServiceSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: UamService, useValue: uamServiceSpy },
        { provide: NotificationService, useValue: notifServiceSpy },
        { provide: PreferenceService, useValue: prefServiceSpy },
        { provide: TranslateService, useValue: translateSpy },
        { provide: ConfirmService, useValue: confirmServiceSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: FileService, useValue: fileServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    localStorage.removeItem('zeste_user_profile');
    localStorage.removeItem('zeste_user_profile_avatar');
    localStorage.removeItem('zeste_avatar_file_name');
    sessionStorage.removeItem('active_branch_name');
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ── @Input() / @Output() properties ──────────────────────────────────────

  it('should accept sidebarCollapsed @Input()', () => {
    component.sidebarCollapsed = true;
    expect(component.sidebarCollapsed).toBeTrue();
  });

  it('should have sidebarToggle @Output() EventEmitter', () => {
    expect(component.sidebarToggle).toBeDefined();
  });

  it('should emit sidebarToggle when toggleSidebar() is called', () => {
    spyOn(component.sidebarToggle, 'emit');
    component.toggleSidebar();
    expect(component.sidebarToggle.emit).toHaveBeenCalled();
  });

  // ── User initialization ───────────────────────────────────────────────────

  it('should set userName from user session on init', () => {
    expect(component.userName).toBeTruthy();
    // 'john.doe@example.com' -> 'John Doe'
    expect(component.userName).toBe('John Doe');
  });

  it('should set userRole from first role in session', () => {
    expect(component.userRole).toBe('ROLE_ADMIN');
  });

  it('should use sessionStorage loggedInUser as fallback when session is null', () => {
    loginServiceSpy.getUserSession.and.returnValue(null as any);
    spyOn(sessionStorage, 'getItem').and.returnValue('fallback@example.com');

    component.ngOnInit();

    expect(component.loggedInUser).toBe('fallback@example.com');
  });

  it('should set userRole to "User" when session roles array is empty', () => {
    loginServiceSpy.getUserSession.and.returnValue(baseSession({ username: 'admin@example.com', roles: [] }));
    component.ngOnInit();
    expect(component.userRole).toBe('User');
  });

  it('should prefer the saved profile name/email from localStorage', () => {
    localStorage.setItem('zeste_user_profile', JSON.stringify({ name: 'Johnny', email: 'johnny@example.com' }));
    component.onProfileUpdated();
    expect(component.userName).toBe('Johnny');
    expect(component.userEmail).toBe('johnny@example.com');
  });

  it('should use a cached avatar from localStorage', () => {
    localStorage.setItem('zeste_user_profile_avatar', 'data:image/png;base64,XYZ');
    component.onProfileUpdated();
    expect(component.userAvatar).toBe('data:image/png;base64,XYZ');
    expect(fileServiceSpy.downloadFile).not.toHaveBeenCalled();
  });

  it('should download and cache the avatar when only the file name is stored', () => {
    localStorage.setItem('zeste_avatar_file_name', 'avatars/me.png');
    component.onProfileUpdated();
    expect(fileServiceSpy.downloadFile).toHaveBeenCalledWith('avatars/me.png');
    expect(component.userAvatar).toBe('data:image/png;base64,QUJD');
    expect(localStorage.getItem('zeste_user_profile_avatar')).toBe('data:image/png;base64,QUJD');
  });

  it('should re-read the user on NavigationEnd', () => {
    loginServiceSpy.getUserSession.and.returnValue(baseSession({ username: 'jane_smith@example.com' }));
    routerEvents$.next(new NavigationEnd(1, '/a', '/a'));
    expect(component.userName).toBe('Jane Smith');
  });

  // ── Branch details ────────────────────────────────────────────────────────

  it('should load branches for the session client and default to the first branch', () => {
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledWith('c001', 0, 100);
    expect(component.branchesList.length).toBe(2);
    expect(component.selectedHostelName).toBe('Alpha Hostel · Pune');
    expect(sessionStorage.getItem('active_branch_name')).toBe('Alpha Hostel');
  });

  it('should select the branch matching the session childId', () => {
    loginServiceSpy.getUserSession.and.returnValue(baseSession({ childId: 'b2' }));
    component.ngOnInit();
    expect(component.selectedHostelName).toBe('Beta Hostel · Goa');
  });

  it('should leave the hostel name empty when branch loading fails', () => {
    branchServiceSpy.getAllBranches.and.returnValue(throwError(() => new Error('boom')));
    spyOn(console, 'error');
    const fresh = TestBed.createComponent(HeaderComponent);
    fresh.detectChanges();
    expect(fresh.componentInstance.branchesList).toEqual([]);
    expect(fresh.componentInstance.selectedHostelName).toBe('');
    fresh.destroy();
  });

  // ── userInitials getter ───────────────────────────────────────────────────

  it('should return correct userInitials for a two-word name', () => {
    component.userName = 'John Doe';
    expect(component.userInitials).toBe('JD');
  });

  it('should return first letter only for a single-word username', () => {
    component.userName = 'Admin';
    expect(component.userInitials).toBe('A');
  });

  it('should return at most 2 initials for a multi-word name', () => {
    component.userName = 'John Michael Doe';
    expect(component.userInitials.length).toBeLessThanOrEqual(2);
  });

  it('should return empty string when userName is empty', () => {
    component.userName = '';
    expect(component.userInitials).toBe('');
  });

  // ── Theme ─────────────────────────────────────────────────────────────────

  it('should initialize currentMode from theme state', () => {
    expect(component.currentMode).toBe('light');
  });

  it('should call themeService.init() during ngOnInit', () => {
    expect(themeServiceSpy.init).toHaveBeenCalled();
  });

  it('should toggle dark mode from light to dark', () => {
    component.currentMode = 'light';
    component.toggleDarkMode();
    expect(component.currentMode).toBe('dark');
    expect(themeServiceSpy.setMode).toHaveBeenCalledWith('dark');
  });

  it('should toggle dark mode from dark to light', () => {
    component.currentMode = 'dark';
    component.toggleDarkMode();
    expect(component.currentMode).toBe('light');
    expect(themeServiceSpy.setMode).toHaveBeenCalledWith('light');
  });

  it('should call event.stopPropagation() when event is passed to toggleDarkMode()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy('stopPropagation') };
    component.toggleDarkMode(mockEvent);
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  // ── Language ──────────────────────────────────────────────────────────────

  it('should call translate.use() on switchLanguage()', () => {
    component.switchLanguage('ar');
    expect(translateSpy.use).toHaveBeenCalledWith('ar');
  });

  it('should update currentLang on switchLanguage()', () => {
    component.switchLanguage('ar');
    expect(component.currentLang).toBe('ar');
  });

  it('should persist language to localStorage on switchLanguage()', () => {
    spyOn(localStorage, 'setItem');
    component.switchLanguage('fr');
    expect(localStorage.setItem).toHaveBeenCalledWith('app-lang', 'fr');
  });

  // ── Screen size detection ─────────────────────────────────────────────────

  it('should detect mobile on onResize() when width < 768', () => {
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();
  });

  it('should detect tablet on onResize() when width is between 768 and 1024', () => {
    Object.defineProperty(window, 'innerWidth', { value: 900, configurable: true });
    component.onResize();
    expect(component.isTablet).toBeTrue();
    expect(component.isMobile).toBeFalse();
  });

  it('should detect desktop on onResize() when width >= 1024', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeFalse();
    expect(component.isTablet).toBeFalse();
  });

  // ── Layout subscription ───────────────────────────────────────────────────

  it('should update sidebarCollapsed when layout collapsed$ emits', () => {
    collapsed$.next(true);
    expect(component.sidebarCollapsed).toBeTrue();

    collapsed$.next(false);
    expect(component.sidebarCollapsed).toBeFalse();
  });

  // ── Notifications ─────────────────────────────────────────────────────────

  it('should show the shared notifications list on init', () => {
    expect(component.notifications).toEqual([sampleNotification]);
  });

  it('should update notificationCount when unreadCount$ emits', () => {
    unreadCount$.next(5);
    expect(component.notificationCount).toBe(5);
  });

  it('should reflect updates of the shared notifications list', () => {
    const newNotif: AppNotification = {
      id: 'n2',
      clientId: 'c1',
      receiverId: 'r1',
      title: 'Alert',
      message: 'Test',
      type: 'WARNING',
      isRead: false,
      createdAt: new Date().toISOString()
    };
    notificationsList$.next([newNotif, sampleNotification]);
    expect(component.notifications.length).toBe(2);
    expect(component.notifications[0].id).toBe('n2');
  });

  it('should keep at most 10 notifications in the list', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...sampleNotification, id: `n${i}` }));
    notificationsList$.next(many);
    expect(component.notifications.length).toBe(10);
    expect(component.notifications[0].id).toBe('n0');
  });

  it('should call notificationService.markAllAsRead() on markAllAsRead()', () => {
    component.markAllAsRead();
    expect(notifServiceSpy.markAllAsRead).toHaveBeenCalled();
  });

  it('should mark an unread notification as read via the service on onNotificationClick()', () => {
    component.onNotificationClick({ ...sampleNotification, isRead: false });
    expect(notifServiceSpy.markAsReadLocal).toHaveBeenCalledWith('n1');
  });

  it('should not mark an already-read notification on onNotificationClick()', () => {
    component.onNotificationClick({ ...sampleNotification, isRead: true });
    expect(notifServiceSpy.markAsReadLocal).not.toHaveBeenCalled();
  });

  it('should delete the notification via the service on dismissNotification()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.dismissNotification(sampleNotification, mockEvent);
    expect(notifServiceSpy.deleteNotificationLocal).toHaveBeenCalledWith('n1');
  });

  it('should call event.stopPropagation() on dismissNotification()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.dismissNotification(sampleNotification, mockEvent);
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  it('should load unread notifications when the bell is clicked', () => {
    component.onNotificationIconClick();
    expect(notifServiceSpy.loadUnreadNotifications).toHaveBeenCalled();
  });

  it('should navigate to /notifications on viewAllNotifications()', () => {
    component.viewAllNotifications();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/notifications']);
  });

  // ── getNotificationIcon() ─────────────────────────────────────────────────

  it('should return "bi-check-circle" for success type', () => {
    expect(component.getNotificationIcon('success')).toBe('bi-check-circle');
  });

  it('should return "bi-exclamation-triangle" for warning type', () => {
    expect(component.getNotificationIcon('warning')).toBe('bi-exclamation-triangle');
  });

  it('should return "bi-x-circle" for error type', () => {
    expect(component.getNotificationIcon('error')).toBe('bi-x-circle');
  });

  it('should return "bi-info-circle" for info type', () => {
    expect(component.getNotificationIcon('info')).toBe('bi-info-circle');
  });

  it('should return "bi-info-circle" for unknown type', () => {
    expect(component.getNotificationIcon('unknown')).toBe('bi-info-circle');
  });

  it('should map domain notification types to icons and classes', () => {
    expect(component.getNotificationIcon('PAYMENT_RECEIVED')).toBe('bi-check-circle');
    expect(component.getNotificationIcon('PAYMENT_DUE')).toBe('bi-exclamation-triangle');
    expect(component.getNotificationClass('PAYMENT_RECEIVED')).toBe('success');
    expect(component.getNotificationClass('MAINTENANCE')).toBe('warning');
    expect(component.getNotificationClass('ERROR')).toBe('error');
    expect(component.getNotificationClass(null)).toBe('info');
  });

  it('should return "bi-info-circle" for null/undefined type', () => {
    expect(component.getNotificationIcon(null)).toBe('bi-info-circle');
    expect(component.getNotificationIcon(undefined)).toBe('bi-info-circle');
  });

  it('should be case-insensitive for notification type', () => {
    expect(component.getNotificationIcon('SUCCESS')).toBe('bi-check-circle');
    expect(component.getNotificationIcon('Warning')).toBe('bi-exclamation-triangle');
  });

  // ── Navigation methods ────────────────────────────────────────────────────

  it('should navigate to /core/user-profile on goToProfile()', () => {
    component.goToProfile();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/user-profile']);
  });

  it('should navigate to /settings on goToSettings()', () => {
    component.goToSettings();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/settings']);
  });

  it('should navigate to /core/user-profile on psdChange()', () => {
    component.psdChange();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/user-profile']);
  });

  it('should navigate to /help on goToHelp()', () => {
    component.goToHelp();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/help']);
  });

  // ── Preference ────────────────────────────────────────────────────────────

  it('should load preference config on init', () => {
    expect(prefServiceSpy.getPreferenceConfig).toHaveBeenCalled();
  });

  it('should update preferenceConfig on onPreferenceChange()', () => {
    component.onPreferenceChange(PreferenceType.ALL);
    expect(prefServiceSpy.savePreference).toHaveBeenCalledWith(PreferenceType.ALL);
    expect(component.preferenceConfig.preferenceValue).toBe(PreferenceType.ALL);
  });

  it('should reload the current route on onPreferenceChange()', async () => {
    component.onPreferenceChange(PreferenceType.ALL);
    expect(routerSpy.navigateByUrl).toHaveBeenCalledWith('/', { skipLocationChange: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  // ── Logout ────────────────────────────────────────────────────────────────

  it('should call uamService.logout() and loginService.logout() on logout() if confirmed', () => {
    confirmServiceSpy.confirm.and.returnValue(of(true));
    component.logout();
    expect(uamServiceSpy.logout).toHaveBeenCalled();
    expect(loginServiceSpy.logout).toHaveBeenCalled();
  });

  it('should not call uamService.logout() or loginService.logout() on logout() if cancelled', () => {
    confirmServiceSpy.confirm.and.returnValue(of(false));
    component.logout();
    expect(uamServiceSpy.logout).not.toHaveBeenCalled();
    expect(loginServiceSpy.logout).not.toHaveBeenCalled();
  });

  it('should call loginService.logout() even when uamService.logout() errors', () => {
    confirmServiceSpy.confirm.and.returnValue(of(true));
    uamServiceSpy.logout.and.returnValue(throwError(() => new Error('Server error')));
    component.logout();
    expect(loginServiceSpy.logout).toHaveBeenCalled();
  });

  it('should use "admin" as fallback username when getUsername() returns null', () => {
    confirmServiceSpy.confirm.and.returnValue(of(true));
    loginServiceSpy.getUsername.and.returnValue(null);
    component.logout();
    expect(uamServiceSpy.logout).toHaveBeenCalledWith('admin');
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  it('should complete destroy$ on ngOnDestroy()', () => {
    const nextSpy = spyOn((component as any).destroy$, 'next').and.callThrough();
    const completeSpy = spyOn((component as any).destroy$, 'complete').and.callThrough();

    component.ngOnDestroy();

    expect(nextSpy).toHaveBeenCalled();
    expect(completeSpy).toHaveBeenCalled();
  });

  it('should not throw on ngOnDestroy()', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
  describe('My Subscription in the profile menu', () => {
    it('is offered to hostel owners (SUPER_ADMIN)', () => {
      loginServiceSpy.hasAnyRole.and.callFake((roles: string[]) => roles.includes('SUPER_ADMIN'));
      expect(component.canViewMySubscription).toBeTrue();
    });

    it('is hidden for other roles', () => {
      expect(component.canViewMySubscription).toBeFalse();
    });

    it('opens the subscription page', () => {
      component.goToMySubscription();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/subscription-upgrade']);
    });
  });

  it('asks for hostel records only with BRANCHES:VIEW', () => {
    const onboarding = TestBed.inject(ClientOnboardingService);
    const get = spyOn(onboarding, 'getMyOnboarding').and.returnValue(of({ data: { records: [] } } as any));
    loginServiceSpy.hasPermission.and.returnValue(false);
    (component as any).loadBranchDetails();
    expect(get).not.toHaveBeenCalled();
    loginServiceSpy.hasPermission.and.returnValue(true);
    loginServiceSpy.getUserSession.and.returnValue(null as any);
    (component as any).loadBranchDetails();
    expect(get).toHaveBeenCalledTimes(1);
  });
});


import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { Router } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { LayoutService } from '../services/layout.service';
import { LoginService } from '../../auth/login.service';
import { UamService } from '../../uam/services/uam.service';
import { NotificationService } from '../services/notification.service';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { TranslateService } from '@ngx-translate/core';
import { ConfirmService } from '../services/confirm.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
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

  const collapsed$ = new BehaviorSubject<boolean>(false);
  const notifications$ = new Subject<AppNotification>();
  const unreadCount$ = new BehaviorSubject<number>(0);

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

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
    routerSpy.navigateByUrl.and.returnValue(Promise.resolve(true));
    routerSpy.navigate.and.returnValue(Promise.resolve(true));
    (routerSpy as any).url = '/core/dashboard';

    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState', 'setMode', 'init']);
    themeServiceSpy.getState.and.returnValue({ mode: 'light', color: '#002B61', fontFamily: 'Poppins' });

    layoutServiceSpy = jasmine.createSpyObj('LayoutService', ['toggle', 'setCollapsed'], {
      collapsed$: collapsed$.asObservable()
    });

    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'getUserSession',
      'getUserRoles',
      'logout',
      'getUsername'
    ]);
    loginServiceSpy.getUserSession.and.returnValue({
      username: 'john.doe@example.com',
      roles: ['ROLE_ADMIN'],
      token: 'mock-token',
      clientId: 'c001',
      childId: null,
      issuedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600000),
      forcePasswordChange: false
    });
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    loginServiceSpy.getUsername.and.returnValue('john.doe@example.com');

    uamServiceSpy = jasmine.createSpyObj('UamService', ['logout', 'inquiryUser']);
    uamServiceSpy.logout.and.returnValue(of({ success: true, message: 'Logged out' } as any));

    notifServiceSpy = jasmine.createSpyObj('NotificationService', [
      'getNotifications',
      'markAllAsRead'
    ]);
    notifServiceSpy.getNotifications.and.returnValue([sampleNotification]);
    (notifServiceSpy as any).notifications$ = notifications$.asObservable();
    (notifServiceSpy as any).unreadCount$ = unreadCount$.asObservable();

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

    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: LayoutService, useValue: layoutServiceSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: UamService, useValue: uamServiceSpy },
        { provide: NotificationService, useValue: notifServiceSpy },
        { provide: PreferenceService, useValue: prefServiceSpy },
        { provide: TranslateService, useValue: translateSpy },
        { provide: ConfirmService, useValue: confirmServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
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
    loginServiceSpy.getUserSession.and.returnValue({
      username: 'admin@example.com',
      roles: [],
      token: 'tok',
      clientId: 'c1',
      childId: null,
      issuedAt: new Date(),
      expiresAt: new Date(),
      forcePasswordChange: false
    });
    component.ngOnInit();
    expect(component.userRole).toBe('User');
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

  it('should load existing notifications from service on init', () => {
    expect(notifServiceSpy.getNotifications).toHaveBeenCalled();
    expect(component.notifications.length).toBeGreaterThan(0);
  });

  it('should update notificationCount when unreadCount$ emits', () => {
    unreadCount$.next(5);
    expect(component.notificationCount).toBe(5);
  });

  it('should prepend new notification to list when notifications$ emits', () => {
    const initialCount = component.notifications.length;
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
    notifications$.next(newNotif);
    expect(component.notifications.length).toBe(initialCount + 1);
    expect(component.notifications[0].id).toBe('n2');
  });

  it('should keep at most 10 notifications in the list', () => {
    for (let i = 0; i < 12; i++) {
      notifications$.next({ ...sampleNotification, id: `n${i}` });
    }
    expect(component.notifications.length).toBeLessThanOrEqual(10);
  });

  it('should call notificationService.markAllAsRead() on markAllAsRead()', () => {
    component.markAllAsRead();
    expect(notifServiceSpy.markAllAsRead).toHaveBeenCalled();
  });

  it('should mark notification as read on onNotificationClick()', () => {
    const notif = { ...sampleNotification, isRead: false };
    component.notificationCount = 3;
    component.onNotificationClick(notif);
    expect(notif.isRead).toBeTrue();
    expect(component.notificationCount).toBe(2);
  });

  it('should not decrement notificationCount below 0 on onNotificationClick()', () => {
    const notif = { ...sampleNotification, isRead: false };
    component.notificationCount = 0;
    component.onNotificationClick(notif);
    expect(component.notificationCount).toBe(0);
  });

  it('should remove notification from list on dismissNotification()', () => {
    component.notifications = [sampleNotification];
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.dismissNotification(sampleNotification, mockEvent);
    expect(component.notifications.length).toBe(0);
  });

  it('should call event.stopPropagation() on dismissNotification()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.dismissNotification(sampleNotification, mockEvent);
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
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
    uamServiceSpy.logout.and.returnValue(
      new (require('rxjs').Observable)((obs: any) => obs.error(new Error('Server error')))
    );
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
});

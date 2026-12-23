import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidenavComponent } from './sidenav.component';
import { Router, NavigationEnd } from '@angular/router';
import { LoginService } from '../../auth/login.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject, of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';

describe('SidenavComponent', () => {
  let component: SidenavComponent;
  let fixture: ComponentFixture<SidenavComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let prefServiceSpy: jasmine.SpyObj<PreferenceService>;
  const routerEvents$ = new Subject<any>();
  let authStateSubject: BehaviorSubject<boolean>;

  beforeEach(async () => {
    // Other specs override window.innerWidth; start every test from a desktop width.
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'isActive']);
    (routerSpy as any).events = routerEvents$.asObservable();
    (routerSpy as any).url = '/core/dashboard';
    routerSpy.isActive.and.returnValue(false);

    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserRoles', 'logout', 'hasPermission', 'hasAnyRole', 'getUserSession', 'isUserLoggedIn']);
    loginServiceSpy.hasPermission.and.returnValue(false);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    authStateSubject = new BehaviorSubject<boolean>(true);
    (loginServiceSpy as any).authState$ = authStateSubject.asObservable();

    prefServiceSpy = jasmine.createSpyObj('PreferenceService', ['isParentAccount', 'getPreferenceConfig']);
    prefServiceSpy.isParentAccount.and.returnValue(false);
    prefServiceSpy.getPreferenceConfig.and.returnValue({ preferenceValue: 'YOURS' } as any);

    const onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['getMyOnboarding']);
    onboardingServiceSpy.getMyOnboarding.and.returnValue(of({ success: true, message: '', status: 200, data: { records: [], totalCount: 0, page: 0, size: 1 } }));

    await TestBed.configureTestingModule({
      declarations: [SidenavComponent],
      imports: [HttpClientTestingModule, TranslateModule.forRoot()],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: PreferenceService, useValue: prefServiceSpy },
        { provide: ClientOnboardingService, useValue: onboardingServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SidenavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize isCollapsed to false by default', () => {
    expect(component.isCollapsed).toBeFalse();
  });

  it('should initialize selectedMenu to "dashboard"', () => {
    expect(component.selectedMenu).toBe('dashboard');
  });

  it('should accept isCollapsed as @Input()', () => {
    component.isCollapsed = true;
    expect(component.isCollapsed).toBeTrue();
  });

  it('should have toggle @Output() EventEmitter', () => {
    expect(component.toggle).toBeDefined();
  });

  it('should emit toggle event when toggleSidenav is called', () => {
    spyOn(component.toggle, 'emit');
    component.toggleSidenav();
    expect(component.isCollapsed).toBeTrue();
    expect(component.toggle.emit).toHaveBeenCalled();
  });

  it('should detect mobile when window width < 768 on onResize()', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    try {
      component.onResize();
      expect(component.isMobile).toBeTrue();
      expect(component.isCollapsed).toBeTrue();
    } finally {
      // Restore the real width so other tests are not run in "mobile" mode.
      if (original) {
        Object.defineProperty(window, 'innerWidth', original);
      } else {
        delete (window as unknown as { innerWidth?: number }).innerWidth;
      }
    }
  });

  it('should navigate to the given route on navigateTo()', () => {
    component.navigateTo('/core/finance/payments');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/payments'], { onSameUrlNavigation: 'reload' });
    expect(component.selectedMenu).toBe('/core/finance/payments');
  });

  it('should return true when user has the specified role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    expect(component.hasRole('ADMIN')).toBeTrue();
  });

  it('should return false when user does not have the specified role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    expect(component.hasRole('CEO')).toBeFalse();
  });

  it('should show the owner CONFIGURATION items (no system-config) for SUPER_ADMIN', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    authStateSubject.next(true);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    expect(configSection).toBeTruthy();
    expect(configSection?.items.map(i => i.route)).toEqual([
      '/core/hostel-details',
      '/features/config/product-config',
      '/features/config/payment-config',
      '/core/audit-log'
    ]);
  });

  it('should only show audit logs in CONFIGURATION for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    expect(configSection?.items.map(i => i.route)).toEqual(['/core/audit-log']);
  });

  it('should show items granted by permission even without the role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_STAFF']);
    loginServiceSpy.hasPermission.and.callFake((module: string) => module === 'USERS');
    (component as any).calculateVisibleMenu();

    const uamSection = component.visibleSections.find(s => s.title === 'USER MANAGEMENT');
    expect(uamSection?.items.map(i => i.route)).toEqual(['/access/users', '/access/roles']);
  });

  it('should show system-config and payment-config for CEO role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_CEO']);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    expect(configSection).toBeTruthy();
    const routes = configSection?.items.map(i => i.route);
    expect(routes).toContain('/features/config/system-config');
    expect(routes).toContain('/features/config/payment-config');
    expect(routes).not.toContain('/features/config/product-config');
  });

  it('should show payment-config for SUPER_ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    const routes = configSection?.items.map(i => i.route);
    expect(routes).toContain('/features/config/payment-config');
    expect(routes).not.toContain('/features/config/system-config');
  });

  it('should show expenses in FINANCE section for SUPER_ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();

    const financeSection = component.visibleSections.find(s => s.title === 'FINANCE');
    expect(financeSection).toBeTruthy();
    const routes = financeSection?.items.map(i => i.route);
    expect(routes).toContain('/core/finance/expenses');
  });

  it('should not show expenses in FINANCE section for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    (component as any).calculateVisibleMenu();

    const financeSection = component.visibleSections.find(s => s.title === 'FINANCE');
    expect(financeSection).toBeTruthy();
    const routes = financeSection?.items.map(i => i.route);
    expect(routes).not.toContain('/core/finance/expenses');
  });

  it('should show USER MANAGEMENT section for CEO role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_CEO']);
    (component as any).calculateVisibleMenu();

    const uamSection = component.visibleSections.find(s => s.title === 'USER MANAGEMENT');
    expect(uamSection).toBeTruthy();
    const routes = uamSection?.items.map(i => i.route);
    expect(routes).toContain('/access/users');
    expect(routes).toContain('/access/roles');
    expect(uamSection?.items[0].title).toBe('NAV.USERS');
    expect(uamSection?.items[1].title).toBe('NAV.ROLES');
  });

  it('should show USER MANAGEMENT section for SUPER_ADMIN (hostel owner) role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();

    const uamSection = component.visibleSections.find(s => s.title === 'USER MANAGEMENT');
    expect(uamSection?.items.map(i => i.route)).toEqual(['/access/users', '/access/roles']);
  });

  it('should not show USER MANAGEMENT section for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    (component as any).calculateVisibleMenu();

    expect(component.visibleSections.find(s => s.title === 'USER MANAGEMENT')).toBeUndefined();
  });

  it('should show COMMUNICATION section for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    (component as any).calculateVisibleMenu();

    const communicationSection = component.visibleSections.find(s => s.title === 'COMMUNICATION');
    expect(communicationSection).toBeTruthy();
  });

  it('should not show COMMUNICATION section for SUPER_ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();

    const communicationSection = component.visibleSections.find(s => s.title === 'COMMUNICATION');
    expect(communicationSection).toBeUndefined();
  });

  it('should NOT show hostels list for SUPER_ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();
    const coreSection = component.visibleSections.find(s => s.title === 'CORE');
    const clientItem = coreSection?.items.find(i => i.route === '/core/outlet-getAll');
    expect(clientItem).toBeUndefined();
  });

  it('should show branches list for SUPER_ADMIN when isParentAccount is true', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    prefServiceSpy.isParentAccount.and.returnValue(true);
    (component as any).calculateVisibleMenu();
    const coreSection = component.visibleSections.find(s => s.title === 'CORE');
    const branchItem = coreSection?.items.find(i => i.route === '/core/branches-management');
    expect(branchItem).toBeTruthy();
  });

  it('should NOT show branches list for SUPER_ADMIN when isParentAccount is false', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    prefServiceSpy.isParentAccount.and.returnValue(false);
    (component as any).calculateVisibleMenu();
    const coreSection = component.visibleSections.find(s => s.title === 'CORE');
    const branchItem = coreSection?.items.find(i => i.route === '/core/branches-management');
    expect(branchItem).toBeUndefined();
  });

  it('should update selectedMenu to "dashboard" when navigating to dashboard URL via router events', () => {
    routerEvents$.next(new NavigationEnd(1, '/core/dashboard', '/core/dashboard'));
    expect(component.selectedMenu).toBe('dashboard');
  });

  describe('role-based menus', () => {
    const routesFor = (roles: string[], hasAllPermissions: boolean): string[] => {
      loginServiceSpy.getUserRoles.and.returnValue(roles);
      loginServiceSpy.hasPermission.and.returnValue(hasAllPermissions);
      (component as any).calculateVisibleMenu(true);
      return component.visibleSections.flatMap(s => s.items.map(i => i.route));
    };

    it('CEO sees the platform menu only, even though every permission check passes', () => {
      const routes = routesFor(['CEO'], true);
      expect(routes).toContain('/core/outlet-getAll');
      expect(routes).toContain('/core/finance/platform-subscriptions');
      expect(routes).toContain('/features/config/system-config');
      expect(routes).toContain('/features/promotions');
      expect(routes).toContain('/access/users');
      expect(routes).not.toContain('/core/staff-onboarding-getAll');
      expect(routes).not.toContain('/core/rooms');
      expect(routes).not.toContain('/core/tenant/management');
      expect(routes).not.toContain('/core/inventory/items');
      expect(routes).not.toContain('/core/menu-list');
      expect(routes).not.toContain('/core/finance/subscription-upgrade');
      expect(routes).not.toContain('/core/tenant/pay-rent');
    });

    it('Owner (SUPER_ADMIN) sees hostel pages and billing history, not platform pages', () => {
      const routes = routesFor(['SUPER_ADMIN'], true);
      expect(routes).toContain('/core/tenant/management');
      expect(routes).toContain('/core/inventory/items');
      // My Subscription lives in the header profile menu, not the sidenav.
      expect(routes).not.toContain('/core/finance/subscription-upgrade');
      expect(routes).toContain('/core/finance/subscription-billing-history');
      expect(routes).toContain('/core/rooms');
      expect(routes).not.toContain('/core/outlet-getAll');
      expect(routes).not.toContain('/core/finance/platform-subscriptions');
      expect(routes).not.toContain('/features/config/system-config');
      expect(routes).not.toContain('/communication/templates');
      expect(routes).not.toContain('/core/tenant/pay-rent');
    });

    it('Tenant sees only the resident pages, whatever permissions they hold', () => {
      const routes = routesFor(['TENANT'], true);
      expect(routes.sort()).toEqual([
        '/core/tenant/announcements',
        '/core/tenant/complaints',
        '/core/tenant/menu',
        '/core/tenant/pay-rent',
        '/core/tenant/room-change'
      ]);
      expect(component.homeRoute).toBe('/core/tenant/home');
    });

    it('custom roles still get pages through their permissions', () => {
      const routes = routesFor(['HOSTEL_WARDEN'], true);
      expect(routes).toContain('/core/tenant/management');
      expect(component.homeRoute).toBe('/core/dashboard');
    });
  });

  it('asks for the hostel record only with BRANCHES:VIEW', () => {
    const onboarding = TestBed.inject(ClientOnboardingService) as jasmine.SpyObj<ClientOnboardingService>;
    onboarding.getMyOnboarding.calls.reset();
    component.onBranchConfigChanged();
    expect(onboarding.getMyOnboarding).not.toHaveBeenCalled();
    loginServiceSpy.hasPermission.and.returnValue(true);
    component.onBranchConfigChanged();
    expect(onboarding.getMyOnboarding).toHaveBeenCalledTimes(1);
  });
});

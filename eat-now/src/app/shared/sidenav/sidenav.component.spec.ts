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
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'isActive']);
    (routerSpy as any).events = routerEvents$.asObservable();
    (routerSpy as any).url = '/core/dashboard';
    routerSpy.isActive.and.returnValue(false);

    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserRoles', 'logout']);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    authStateSubject = new BehaviorSubject<boolean>(true);
    (loginServiceSpy as any).authState$ = authStateSubject.asObservable();

    prefServiceSpy = jasmine.createSpyObj('PreferenceService', ['isParentAccount', 'getPreferenceConfig']);
    prefServiceSpy.isParentAccount.and.returnValue(false);

    const onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['getMyOnboarding']);
    onboardingServiceSpy.getMyOnboarding.and.returnValue(of({ success: true, message: '', status: 200, data: { records: [], totalCount: 0, page: 0, size: 1 } }));

    await TestBed.configureTestingModule({
      declarations: [SidenavComponent],
      imports: [TranslateModule.forRoot()],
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
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();
    expect(component.isCollapsed).toBeTrue();
  });

  it('should navigate to the given route on navigateTo()', () => {
    component.navigateTo('/core/finance/payments');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/payments']);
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

  it('should show CONFIGURATION section for SUPER_ADMIN with product-config and payment-config only', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    authStateSubject.next(true);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    expect(configSection).toBeTruthy();
    expect(configSection?.items.length).toBe(2);
    expect(configSection?.items[0].route).toBe('/features/config/product-config');
    expect(configSection?.items[1].route).toBe('/features/config/payment-config');
  });

  it('should not show CONFIGURATION section for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    (component as any).calculateVisibleMenu();

    const configSection = component.visibleSections.find(s => s.title === 'CONFIGURATION');
    expect(configSection).toBeUndefined();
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
    expect(routes).toContain('/uam/users');
    expect(routes).toContain('/uam/roles');
    expect(uamSection?.items[0].title).toBe('NAV.USERS');
    expect(uamSection?.items[1].title).toBe('NAV.ROLES');
  });

  it('should not show USER MANAGEMENT section for SUPER_ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    (component as any).calculateVisibleMenu();

    const uamSection = component.visibleSections.find(s => s.title === 'USER MANAGEMENT');
    expect(uamSection).toBeUndefined();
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
});

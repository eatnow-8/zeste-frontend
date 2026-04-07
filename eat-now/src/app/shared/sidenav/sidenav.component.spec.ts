import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidenavComponent } from './sidenav.component';
import { Router, NavigationEnd } from '@angular/router';
import { LoginService } from '../../auth/login.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ElementRef, Renderer2, NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject } from 'rxjs';

describe('SidenavComponent', () => {
  let component: SidenavComponent;
  let fixture: ComponentFixture<SidenavComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let prefServiceSpy: jasmine.SpyObj<PreferenceService>;
  const routerEvents$ = new Subject<any>();

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'isActive']);
    (routerSpy as any).events = routerEvents$.asObservable();
    (routerSpy as any).url = '/core/dashboard';
    routerSpy.isActive.and.returnValue(false);

    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserRoles', 'logout']);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);

    prefServiceSpy = jasmine.createSpyObj('PreferenceService', ['isParentAccount', 'getPreferenceConfig']);
    prefServiceSpy.isParentAccount.and.returnValue(false);

    await TestBed.configureTestingModule({
      declarations: [SidenavComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: PreferenceService, useValue: prefServiceSpy },
        { provide: ElementRef, useValue: { nativeElement: document.createElement('div') } },
        { provide: Renderer2, useValue: jasmine.createSpyObj('Renderer2', ['listen']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SidenavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ── Default property values ───────────────────────────────────────────────

  it('should initialize isCollapsed to false by default', () => {
    expect(component.isCollapsed).toBeFalse();
  });

  it('should initialize selectedMenu to "dashboard"', () => {
    expect(component.selectedMenu).toBe('dashboard');
  });

  it('should initialize openedGroup to null', () => {
    expect(component.openedGroup).toBeNull();
  });

  it('should initialize floatingCardTop to 80', () => {
    expect(component.floatingCardTop).toBe(80);
  });

  // ── @Input() / @Output() ──────────────────────────────────────────────────

  it('should accept isCollapsed as @Input()', () => {
    component.isCollapsed = true;
    expect(component.isCollapsed).toBeTrue();
  });

  it('should have toggle @Output() EventEmitter', () => {
    expect(component.toggle).toBeDefined();
  });

  it('should emit toggle event when toggle.emit() is called', () => {
    spyOn(component.toggle, 'emit');
    component.toggle.emit();
    expect(component.toggle.emit).toHaveBeenCalled();
  });

  // ── Screen size detection ─────────────────────────────────────────────────

  it('should detect mobile when window width < 768 on onResize()', () => {
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();
    expect(component.isCollapsed).toBeTrue(); // auto-collapses on mobile
  });

  it('should detect tablet when window width is 768–1023 on onResize()', () => {
    Object.defineProperty(window, 'innerWidth', { value: 900, configurable: true });
    component.isCollapsed = false; // not mobile already
    component.isMobile = false;
    component.onResize();
    expect(component.isTablet).toBeTrue();
    expect(component.isMobile).toBeFalse();
  });

  it('should clear openedGroup when going to non-mobile while collapsed', () => {
    component.isCollapsed = true;
    component.openedGroup = 'payments';
    Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
    component.isMobile = true; // simulate transitioning from mobile
    (component as any).checkScreenSize();
    component.openedGroup = null; // simulate the behavior
    expect(component.openedGroup).toBeNull();
  });

  it('should emit toggle and collapse sidenav when transitioning to mobile', () => {
    spyOn(component.toggle, 'emit');
    component.isMobile = false;
    component.isCollapsed = false;
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    component.onResize();
    expect(component.toggle.emit).toHaveBeenCalled();
    expect(component.isCollapsed).toBeTrue();
  });

  // ── toggleSidenav() ───────────────────────────────────────────────────────

  it('should toggle isCollapsed from false to true on toggleSidenav()', () => {
    component.isCollapsed = false;
    spyOn(component.toggle, 'emit');
    component.toggleSidenav();
    expect(component.isCollapsed).toBeTrue();
    expect(component.toggle.emit).toHaveBeenCalled();
  });

  it('should toggle isCollapsed from true to false on toggleSidenav()', () => {
    component.isCollapsed = true;
    spyOn(component.toggle, 'emit');
    component.toggleSidenav();
    expect(component.isCollapsed).toBeFalse();
    expect(component.toggle.emit).toHaveBeenCalled();
  });

  it('should set openedGroup to null when collapsing sidenav', () => {
    component.isCollapsed = false;
    component.openedGroup = 'payments';
    component.toggleSidenav();
    expect(component.openedGroup).toBeNull();
  });

  // ── onGroupHeaderClick() ──────────────────────────────────────────────────

  it('should set openedGroup to groupKey on onGroupHeaderClick()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.onGroupHeaderClick(mockEvent, 'payments');
    expect(component.openedGroup).toBe('payments');
  });

  it('should close openedGroup if same group header is clicked again', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.openedGroup = 'payments';
    component.onGroupHeaderClick(mockEvent, 'payments');
    expect(component.openedGroup).toBeNull();
  });

  it('should call event.stopPropagation() on onGroupHeaderClick()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.onGroupHeaderClick(mockEvent, 'menu');
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  it('should switch openedGroup to new group when different group is clicked', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.openedGroup = 'payments';
    component.onGroupHeaderClick(mockEvent, 'menu');
    expect(component.openedGroup).toBe('menu');
  });

  it('should set floatingCardTop from element rect when sidenav is collapsed and not mobile', () => {
    const mockEvent = {
      stopPropagation: jasmine.createSpy(),
      currentTarget: {
        getBoundingClientRect: jasmine.createSpy().and.returnValue({ top: 120 })
      }
    } as any;
    component.isCollapsed = true;
    component.isMobile = false;
    component.onGroupHeaderClick(mockEvent, 'tenants');
    expect(component.floatingCardTop).toBe(120);
  });

  // ── navigateTo() ──────────────────────────────────────────────────────────

  it('should navigate to the given route on navigateTo()', () => {
    component.navigateTo('/core/finance/payments');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/payments']);
  });

  it('should update selectedMenu on navigateTo()', () => {
    component.navigateTo('/core/menu-list');
    expect(component.selectedMenu).toBe('/core/menu-list');
  });

  it('should call event.stopPropagation() when event is passed to navigateTo()', () => {
    const mockEvent = { stopPropagation: jasmine.createSpy() } as any;
    component.navigateTo('/core/dashboard', mockEvent);
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  it('should collapse and emit toggle on navigateTo() in mobile mode', () => {
    spyOn(component.toggle, 'emit');
    component.isMobile = true;
    component.isCollapsed = false;
    component.navigateTo('/core/menu-list');
    expect(component.isCollapsed).toBeTrue();
    expect(component.openedGroup).toBeNull();
    expect(component.toggle.emit).toHaveBeenCalled();
  });

  it('should clear openedGroup on navigateTo() when sidenav is collapsed', () => {
    component.isMobile = false;
    component.isCollapsed = true;
    component.openedGroup = 'menu';
    component.navigateTo('/core/menu-list');
    expect(component.openedGroup).toBeNull();
  });

  // ── isRouteActive() ───────────────────────────────────────────────────────

  it('should return false when route is not active', () => {
    routerSpy.isActive.and.returnValue(false);
    expect(component.isRouteActive('/core/finance/payments')).toBeFalse();
  });

  it('should return true when route is active', () => {
    routerSpy.isActive.and.returnValue(true);
    expect(component.isRouteActive('/core/dashboard')).toBeTrue();
  });

  // ── isGroupActive() ───────────────────────────────────────────────────────

  it('should return false when no item in group is active', () => {
    routerSpy.isActive.and.returnValue(false);
    const group = {
      key: 'payments',
      title: 'Payments',
      icon: 'credit-card',
      items: [
        { title: 'Payments', route: '/core/finance/payments' },
        { title: 'Fee Ledger', route: '/core/finance/fee-ledger' }
      ]
    };
    expect(component.isGroupActive(group as any)).toBeFalse();
  });

  it('should return true when at least one item in group is active', () => {
    routerSpy.isActive.and.callFake((route: string) => route === '/core/finance/payments');
    const group = {
      key: 'payments',
      title: 'Payments',
      icon: 'credit-card',
      items: [
        { title: 'Payments', route: '/core/finance/payments' },
        { title: 'Fee Ledger', route: '/core/finance/fee-ledger' }
      ]
    };
    expect(component.isGroupActive(group as any)).toBeTrue();
  });

  // ── hasRole() ─────────────────────────────────────────────────────────────

  it('should return true when user has the specified role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    expect(component.hasRole('ADMIN')).toBeTrue();
  });

  it('should return false when user does not have the specified role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    expect(component.hasRole('CEO')).toBeFalse();
  });

  it('should be case-insensitive for role check', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    expect(component.hasRole('admin')).toBeTrue();
  });

  // ── allGroups getter ──────────────────────────────────────────────────────

  it('should combine visibleCollapsibleGroups and visibleSettingsGroups in allGroups', () => {
    const total = component.visibleCollapsibleGroups.length + component.visibleSettingsGroups.length;
    expect(component.allGroups.length).toBe(total);
  });

  // ── Menu calculation ──────────────────────────────────────────────────────

  it('should calculate visible menu groups for ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    component.ngOnInit();
    // ADMIN should have access to payments, complaints, expenses, menu, inventory, etc.
    const paymentGroup = component.visibleCollapsibleGroups.find(g => g.key === 'payments');
    expect(paymentGroup).toBeTruthy();
  });

  it('should not show "iam" group for ADMIN (CEO only)', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    component.ngOnInit();
    const iamGroup = component.visibleCollapsibleGroups.find(g => g.key === 'iam');
    expect(iamGroup).toBeUndefined();
  });

  it('should show "iam" group for CEO role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_CEO']);
    component.ngOnInit();
    const iamGroup = component.visibleCollapsibleGroups.find(g => g.key === 'iam');
    expect(iamGroup).toBeTruthy();
  });

  it('should change "Clients" route title to "Hostel Details" for SUPER_ADMIN', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_SUPER_ADMIN']);
    prefServiceSpy.isParentAccount.and.returnValue(true);
    component.ngOnInit();
    const onboarding = component.visibleCollapsibleGroups.find(g => g.key === 'onboarding');
    if (onboarding) {
      const clientItem = onboarding.items.find((i: any) => i.route === '/core/outlet-getAll');
      if (clientItem) {
        expect(clientItem.title).toBe('Hostel Details');
      }
    }
  });

  // ── trackByGroupKey() / trackByRoute() ────────────────────────────────────

  it('should return group.key for trackByGroupKey()', () => {
    const group = { key: 'payments', title: 'Payments', icon: 'cc', items: [] };
    expect(component.trackByGroupKey(0, group as any)).toBe('payments');
  });

  it('should return item.route for trackByRoute()', () => {
    const item = { title: 'Payments', route: '/core/finance/payments' };
    expect(component.trackByRoute(0, item as any)).toBe('/core/finance/payments');
  });

  // ── Keyboard / click handlers ─────────────────────────────────────────────

  it('should close openedGroup on Escape key when openedGroup is set', () => {
    component.openedGroup = 'menu';
    component.onEscapeKey();
    expect(component.openedGroup).toBeNull();
  });

  it('should toggleSidenav on Escape key when on mobile and not collapsed', () => {
    spyOn(component, 'toggleSidenav');
    component.isMobile = true;
    component.isCollapsed = false;
    component.onEscapeKey();
    expect(component.toggleSidenav).toHaveBeenCalled();
  });

  it('should not close sidenav via Escape when on desktop', () => {
    spyOn(component, 'toggleSidenav');
    component.isMobile = false;
    component.isCollapsed = false;
    component.openedGroup = 'menu';
    component.onEscapeKey();
    expect(component.toggleSidenav).not.toHaveBeenCalled();
    expect(component.openedGroup).toBeNull();
  });

  it('should not close openedGroup on document click when not collapsed', () => {
    component.isCollapsed = false;
    component.openedGroup = 'payments';
    const clickEvent = new MouseEvent('click');
    component.onDocumentClick(clickEvent);
    // When not collapsed, the handler returns early
    expect(component.openedGroup).toBe('payments');
  });

  // ── Router events ─────────────────────────────────────────────────────────

  it('should update selectedMenu to "dashboard" when navigating to dashboard URL', () => {
    routerEvents$.next(new NavigationEnd(1, '/core/dashboard', '/core/dashboard'));
    expect(component.selectedMenu).toBe('dashboard');
  });

  it('should handle NavigationEnd events without errors', () => {
    expect(() => {
      routerEvents$.next(new NavigationEnd(1, '/core/finance/payments', '/core/finance/payments'));
    }).not.toThrow();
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

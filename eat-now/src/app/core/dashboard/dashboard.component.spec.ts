import { RevenueTargetService } from './revenue-target.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { DashboardService } from './dashboard.service';
import { DashboardSummary, RecentPayment } from './dashboard.model';
import { LoginService } from '../../auth/login.service';
import { SubscriptionService } from '../../features/finance/services/subscription.service';
import { InventoryManagementService } from '../../features/inventory/services/inventory-management.service';
import { ThemeService } from '../../shared/services/theme.service';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { Chart, registerables } from 'chart.js';

// AppModule registers the Chart.js controllers globally; the standalone component under test needs the same.
Chart.register(...registerables);

const mockSummary: DashboardSummary = {
  residentPopulation: { total: 186 },
  bedOccupancy: {
    totalBeds: 198, occupiedBeds: 186, reservedBeds: 6, vacantBeds: 6,
    occupiedPercentage: 93.94, reservedPercentage: 3.03, vacantPercentage: 3.03
  },
  bookingStatus: { activeResidents: 186, pendingCheckIn: 6, overdueRentInvoices: 12, totalCapacity: 198 },
  serviceRequests: [
    { taskName: 'Laundry Request', category: null, frequency: null, status: 'OPEN' }
  ],
  revenue: {
    period: '6M', totalCollected: 458200, averagePerMonth: 76366.67,
    bestMonth: { month: 'Jun 2026', amount: 92000 }, pendingAmount: 34500,
    chart: [{ label: 'Aug 2026', amount: 67000 }]
  },
  monthlyRevenue: [{ label: 'Aug 2026', amount: 67000 }]
};

const mockRecentPayments: RecentPayment[] = [
  { resident: 'Ananya Rao', description: 'Rent for Aug 2026', paymentMethod: 'UPI', status: 'SUCCESS', amount: 8500, paymentDate: '2026-08-09T14:22:10' }
];

// 150 payments of 10 across two pages of the server's 100.
function subscriptionSpy() {
  const spy = jasmine.createSpyObj('SubscriptionService', ['getPlanPackages', 'listSubscriptions', 'getPlatformTransactions']);
  spy.getPlanPackages.and.returnValue(of([]));
  spy.listSubscriptions.and.returnValue(of({ success: true, data: { records: [] } }));
  spy.getPlatformTransactions.and.callFake((req: { page: number }) => of({ success: true, data: {
    totalCount: 150,
    records: Array.from({ length: req.page ? 50 : 100 }, () => ({ clientId: 'a', amount: 10, kind: 'PLAN', paidAt: new Date().toISOString() }))
  } }));
  return spy;
}

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let themeServiceSpy: jasmine.SpyObj<ThemeService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let dashboardServiceSpy: jasmine.SpyObj<DashboardService>;

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserSession', 'getUserRoles', 'hasAnyRole', 'hasPermission']);
    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    dashboardServiceSpy = jasmine.createSpyObj('DashboardService', ['getSummary', 'getRecentPayments', 'getHostels']);

    loginServiceSpy.getUserSession.and.returnValue({ username: 'lokesh@zeste.com' } as any);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    loginServiceSpy.hasAnyRole.and.returnValue(false);
    loginServiceSpy.hasPermission.and.returnValue(true);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light', fontFamily: 'Inter' });
    dashboardServiceSpy.getHostels.and.returnValue(of({ total: 2, records: [{ clientId: 'a' }, { clientId: 'b' }] }));
    dashboardServiceSpy.getSummary.and.returnValue(of({ success: true, message: null, data: mockSummary, status: 200 }));
    dashboardServiceSpy.getRecentPayments.and.returnValue(of({ success: true, message: null, data: mockRecentPayments, status: 200 }));

    await TestBed.configureTestingModule({
      imports: [DashboardComponent, TranslateModule.forRoot()],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: SubscriptionService, useValue: subscriptionSpy() },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: InventoryManagementService, useValue: {} },
        { provide: Router, useValue: routerSpy },
        { provide: DashboardService, useValue: dashboardServiceSpy },
        { provide: RevenueTargetService, useValue: { list: () => of({ success: true, message: null, data: { records: [] } }), set: () => of({ success: true, message: null, data: true }) } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format username from email on init', () => {
    expect(component.userName).toBe('Lokesh');
  });

  it('should default to Guest if no session', () => {
    loginServiceSpy.getUserSession.and.returnValue(null);
    component.ngOnInit();
    expect(component.userName).toBe('Guest');
  });

  it('should add collections to the stat boxes when the API returns revenue', () => {
    expect(component.applicationStatus.length).toBe(5);
  });

  it('should have recentTransactions defined', () => {
    expect(component.recentTransactions.length).toBeGreaterThan(0);
  });

  it('should have serviceRequests loaded from the dashboard summary', () => {
    expect(component.serviceRequests.length).toBeGreaterThan(0);
    expect(dashboardServiceSpy.getSummary).toHaveBeenCalledWith('6M');
  });

  it('should filter quickActions by ADMIN role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    const actions = component.visibleQuickActions;
    expect(actions.length).toBeGreaterThan(0);
  });

  it('should filter quickActions for TENANT role', () => {
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_TENANT']);
    const actions = component.visibleQuickActions;
    expect(actions.some(a => a.route.includes('pay-rent'))).toBeTrue();
  });

  it('should set greetingKey based on time of day', () => {
    expect(component.greetingKey).toMatch(/^GREETING_|^WELCOME_TITLE/);
  });

  it('should navigate to route on navigateTo()', () => {
    component.navigateTo('/core/finance/payments');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/payments']);
  });

  it('should return index in trackByIndex()', () => {
    expect(component.trackByIndex(3)).toBe(3);
  });

  it('should update isMobileView on resize', () => {
    Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
    component.onResize();
    expect(component.isMobileView).toBeTrue();
    Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
    component.onResize();
    expect(component.isMobileView).toBeFalse();
  });

  it('should cleanup interval on ngOnDestroy()', () => {
    spyOn(window, 'clearInterval');
    component.ngOnDestroy();
    expect(clearInterval).toHaveBeenCalled();
  });
  describe('role based loading', () => {
    const open = (roles: string[], modules: string[]) => {
      dashboardServiceSpy.getSummary.calls.reset();
      dashboardServiceSpy.getRecentPayments.calls.reset();
      loginServiceSpy.hasAnyRole.and.callFake((wanted: string[]) => wanted.some(r => roles.includes(r)));
      loginServiceSpy.hasPermission.and.callFake((module: string) => modules.includes(module));
      component = TestBed.createComponent(DashboardComponent).componentInstance;
      component.ngOnInit();
    };

    it('asks for no resident or money data for an inventory role', () => {
      const inventory = TestBed.inject(InventoryManagementService) as any;
      inventory.getDashboardSummary = () => of({ success: false });
      inventory.getRecentPurchaseOrdersForDashboard = () => of({ success: false });
      open(['INVENTORY_MANAGER'], ['INVENTORY']);
      expect(dashboardServiceSpy.getSummary).not.toHaveBeenCalled();
      expect(dashboardServiceSpy.getRecentPayments).not.toHaveBeenCalled();
    });

    it('loads the summary but no payments for staff', () => {
      open(['STAFF'], ['RESIDENTS', 'PROPERTY', 'COMPLAINTS']);
      expect(dashboardServiceSpy.getSummary).toHaveBeenCalled();
      expect(dashboardServiceSpy.getRecentPayments).not.toHaveBeenCalled();
    });
  });
  describe('CEO platform dashboard', () => {
    let subscriptions: any;
    beforeEach(() => {
      subscriptions = TestBed.inject(SubscriptionService);
      loginServiceSpy.hasAnyRole.and.returnValue(true);
      fixture = TestBed.createComponent(DashboardComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    it('builds the cards from platform data, not from the hostel summary', () => {
      expect(component.view.kpis[0]).toEqual(jasmine.objectContaining({ title: 'Hostels incl. Branches', value: '2' }));
      expect(component.view.headline.value).toBe('₹1,500');
      expect(component.hasResidentTrend).toBeTrue();
    });

    it('fetches every page of payments, and re-slices them when the period changes', () => {
      subscriptions.getPlatformTransactions.calls.reset();
      component.selectPeriod('MONTH');
      expect(component.view.headline.label).toBe('Plan revenue (this month)');
      expect(subscriptions.getPlatformTransactions).not.toHaveBeenCalled();
    });
  });
});

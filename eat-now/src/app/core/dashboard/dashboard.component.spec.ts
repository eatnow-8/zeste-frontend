import { RevenueTargetService } from './revenue-target.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { DashboardService } from './dashboard.service';
import { DashboardSummary, RecentPayment } from './dashboard.model';
import { LoginService } from '../../auth/login.service';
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
    dashboardServiceSpy = jasmine.createSpyObj('DashboardService', ['getSummary', 'getRecentPayments', 'getExecutiveSummary', 'getExecutiveTransactions']);

    loginServiceSpy.getUserSession.and.returnValue({ username: 'lokesh@zeste.com' } as any);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    loginServiceSpy.hasAnyRole.and.returnValue(false);
    loginServiceSpy.hasPermission.and.returnValue(true);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light', fontFamily: 'Inter' });
    dashboardServiceSpy.getSummary.and.returnValue(of({ success: true, message: null, data: mockSummary, status: 200 }));
    dashboardServiceSpy.getRecentPayments.and.returnValue(of({ success: true, message: null, data: mockRecentPayments, status: 200 }));

    await TestBed.configureTestingModule({
      imports: [DashboardComponent, TranslateModule.forRoot()],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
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
  describe('CEO executive dashboard', () => {
    const executive = {
      revenue: { amount: 1250000, currency: 'INR' },
      revenueYtd: { amount: 24000000, currency: 'INR' },
      occupancyRate: { percentage: 87.456 },
      activeBranches: { count: 3 },
      netProfitMargin: { percentage: 21 },
      revenueByBranch: [
        { branchName: 'North', location: 'Pune', revenue: 600000, percentageContribution: 60 },
        { branchName: 'South', revenue: 400000 }
      ],
      topPerformingHostels: [
        { hostelName: 'Sunrise', location: 'Pune', occupancyRate: 92, revenue: 600000, growthPercentage: -1.5, performanceStatus: 'WATCH' }
      ],
      revenueVsTarget: [
        { period: 'Oct', revenue: 300000, target: 250000 },
        { period: 'Nov', revenue: 200000, target: 300000 }
      ],
      ytdRevenueVsTarget: [{ period: 'Jan', revenue: 100000, target: 120000 }]
    };

    const loadAsCeo = (data: any, items: any[] = []) => {
      loginServiceSpy.hasAnyRole.and.returnValue(true);
      dashboardServiceSpy.getExecutiveSummary.and.returnValue(of({ success: true, message: null, data, status: 200 }) as any);
      dashboardServiceSpy.getExecutiveTransactions.and.returnValue(of({ success: true, message: null, data: { items, totalCount: items.length, page: 0, size: 10 }, status: 200 }) as any);
      fixture = TestBed.createComponent(DashboardComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    it('derives KPIs, tables and charts from the executive summary', () => {
      loadAsCeo(executive, [{ branchName: 'North', type: 'Rent', scheme: 'UPI', status: 'SUCCESS', amount: 8500 }]);
      expect(component.ceoApplicationStatus.map(k => k.value)).toEqual(['₹2.4Cr', '87.5%', '3 Hostels', '21%']);
      expect(component.ceoPeriodRevenueLabel).toBe('₹12.5L');
      expect(component.ceoBranchRevenueTotalLabel).toBe('₹10L');
      expect(component.ceoHostelData.map(h => [h.name, h.percent])).toEqual([['Pune', 60], ['South', 40]]);
      expect(component.ceoTopHostels[0]).toEqual(jasmine.objectContaining({ name: 'Sunrise — Pune', growth: '-1.5%', status: 'Watch', statusKey: 'watch' }));
      expect(component.ceoRevenueFooter).toEqual({ total: '₹5,00,000', best: 'Oct - ₹3,00,000', variance: '₹50,000 behind', ahead: false });
      expect(component.ceoBarChartData.datasets[0].data).toEqual([300000, 200000]);
      expect(component.ceoTransactions[0]).toEqual({ name: 'North', type: 'Rent', scheme: 'UPI', status: 'Success', amount: '₹8,500' });
    });

    it('shows empty values instead of sample data when the API returns nothing', () => {
      loadAsCeo(null);
      expect(component.ceoApplicationStatus.every(k => k.value === '—')).toBeTrue();
      expect(component.ceoTopHostels).toEqual([]);
      expect(component.ceoHostelData).toEqual([]);
      expect(component.ceoTransactions).toEqual([]);
      expect(component.ceoBarChartData.labels).toEqual([]);
      expect(component.ceoRevenueFooter.total).toBe('—');
    });

    it('reloads the executive data for the chosen period', () => {
      loadAsCeo(executive);
      component.selectPeriod('YEAR');
      expect(dashboardServiceSpy.getExecutiveSummary).toHaveBeenCalledWith('YEAR', null, 5, new Date().getFullYear());
    });
  });
});

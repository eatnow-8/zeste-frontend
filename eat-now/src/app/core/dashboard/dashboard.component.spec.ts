import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard.component';
import { LoginService } from '../../auth/login.service';
import { ThemeService } from '../../shared/services/theme.service';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let themeServiceSpy: jasmine.SpyObj<ThemeService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserSession', 'getUserRoles']);
    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    loginServiceSpy.getUserSession.and.returnValue({ username: 'lokesh@zeste.com' } as any);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light', fontFamily: 'Inter' });

    await TestBed.configureTestingModule({
      imports: [DashboardComponent, TranslateModule.forRoot()],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: Router, useValue: routerSpy }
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

  it('should have applicationStatus with 4 items', () => {
    expect(component.applicationStatus.length).toBe(4);
  });

  it('should have recentTransactions defined', () => {
    expect(component.recentTransactions.length).toBeGreaterThan(0);
  });

  it('should have onDemandProducts defined', () => {
    expect(component.onDemandProducts.length).toBeGreaterThan(0);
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
});

import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BreadcrumbComponent } from './breadcrumb.component';
import { Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { BreadcrumbService } from '../services/breadcrumb.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { Subject, BehaviorSubject, of } from 'rxjs';
import { BreadcrumbItem } from '../../common-library/breadcrumb.model';
import { CleanBreadcrumbPipe } from './clean-breadcrumb.pipe';
import { TranslateModule } from '@ngx-translate/core';

describe('BreadcrumbComponent', () => {
  let component: BreadcrumbComponent;
  let fixture: ComponentFixture<BreadcrumbComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let breadcrumbServiceSpy: jasmine.SpyObj<BreadcrumbService>;
  let cdrSpy: jasmine.SpyObj<ChangeDetectorRef>;
  const routerEvents$ = new Subject<any>();

  const sampleBreadcrumbs: BreadcrumbItem[] = [
    { label: 'Home', url: '/' },
    { label: 'Dashboard', url: '/core/dashboard' },
    { label: 'Tenants', url: '/core/tenant/management' }
  ];

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
    (routerSpy as any).events = routerEvents$.asObservable();

    breadcrumbServiceSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs', 'clearBreadcrumbs']);
    (breadcrumbServiceSpy as any).breadcrumbs = of(sampleBreadcrumbs);

    cdrSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    await TestBed.configureTestingModule({
      declarations: [BreadcrumbComponent, CleanBreadcrumbPipe],
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { params: of({}) } },
        { provide: BreadcrumbService, useValue: breadcrumbServiceSpy },
        { provide: ChangeDetectorRef, useValue: cdrSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(BreadcrumbComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ── @Input() properties ───────────────────────────────────────────────────

  it('should initialize sidebarCollapsed to false by default', () => {
    expect(component.sidebarCollapsed).toBeFalse();
  });

  it('should accept sidebarCollapsed as true via @Input()', () => {
    component.sidebarCollapsed = true;
    expect(component.sidebarCollapsed).toBeTrue();
  });

  // ── Screen size detection ─────────────────────────────────────────────────

  it('should detect mobile when window width < 768', () => {
    Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();
    expect(component.isTablet).toBeFalse();
  });

  it('should detect tablet when window width is between 768 and 1024', () => {
    Object.defineProperty(window, 'innerWidth', { value: 900, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeFalse();
    expect(component.isTablet).toBeTrue();
  });

  it('should detect desktop when window width >= 1024', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeFalse();
    expect(component.isTablet).toBeFalse();
  });

  it('should call checkScreenSize on onResize()', () => {
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();
  });

  // ── Navigation ────────────────────────────────────────────────────────────

  it('should navigate to the given url when navigateTo() is called with a valid url', () => {
    component.navigateTo('/core/dashboard');
    expect(routerSpy.navigateByUrl).toHaveBeenCalledWith('/core/dashboard');
  });

  it('should not navigate when url is empty', () => {
    component.navigateTo('');
    expect(routerSpy.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should not navigate when url is undefined', () => {
    component.navigateTo(undefined as any);
    expect(routerSpy.navigateByUrl).not.toHaveBeenCalled();
  });

  // ── shouldShowBreadcrumb ─────────────────────────────────────────────────

  it('should show all breadcrumbs on desktop (not mobile)', () => {
    component.isMobile = false;
    expect(component.shouldShowBreadcrumb(0, 4)).toBeTrue();
    expect(component.shouldShowBreadcrumb(1, 4)).toBeTrue();
    expect(component.shouldShowBreadcrumb(2, 4)).toBeTrue();
    expect(component.shouldShowBreadcrumb(3, 4)).toBeTrue();
  });

  it('should show only last 2 breadcrumbs on mobile', () => {
    component.isMobile = true;
    expect(component.shouldShowBreadcrumb(0, 3)).toBeFalse();
    expect(component.shouldShowBreadcrumb(1, 3)).toBeTrue();
    expect(component.shouldShowBreadcrumb(2, 3)).toBeTrue();
  });

  it('should show all breadcrumbs on mobile when total is 2', () => {
    component.isMobile = true;
    expect(component.shouldShowBreadcrumb(0, 2)).toBeTrue();
    expect(component.shouldShowBreadcrumb(1, 2)).toBeTrue();
  });

  it('should show all breadcrumbs on mobile when total is 1', () => {
    component.isMobile = true;
    expect(component.shouldShowBreadcrumb(0, 1)).toBeTrue();
  });

  // ── getTruncatedLabel ─────────────────────────────────────────────────────

  it('should not truncate label on desktop regardless of length', () => {
    component.isMobile = false;
    const longLabel = 'A very long breadcrumb label that exceeds twenty characters';
    expect(component.getTruncatedLabel(longLabel)).toBe(longLabel);
  });

  it('should not truncate label on mobile when it fits within maxLength', () => {
    component.isMobile = true;
    const shortLabel = 'Short Label';
    expect(component.getTruncatedLabel(shortLabel, 20)).toBe(shortLabel);
  });

  it('should truncate label on mobile when it exceeds default maxLength of 20', () => {
    component.isMobile = true;
    const result = component.getTruncatedLabel('A very long breadcrumb label here', 20);
    expect(result.endsWith('...')).toBeTrue();
    expect(result.length).toBeLessThanOrEqual(23); // 20 chars + '...'
  });

  it('should truncate label on mobile using custom maxLength', () => {
    component.isMobile = true;
    const result = component.getTruncatedLabel('This is a label', 5);
    expect(result).toBe('This ...');
  });

  it('should not truncate label on mobile when label length equals maxLength', () => {
    component.isMobile = true;
    const label = '12345678901234567890'; // exactly 20 chars
    expect(component.getTruncatedLabel(label, 20)).toBe(label);
  });

  // ── trackByUrl ────────────────────────────────────────────────────────────

  it('should return the url for trackByUrl()', () => {
    const item: BreadcrumbItem = { url: '/core/dashboard', label: 'Dashboard' };
    expect(component.trackByUrl(0, item)).toBe('/core/dashboard');
  });

  it('should return a different url for a different breadcrumb item', () => {
    const item: BreadcrumbItem = { url: '/core/tenant/management', label: 'Tenants' };
    expect(component.trackByUrl(2, item)).toBe('/core/tenant/management');
  });

  // ── isFirstVisible ────────────────────────────────────────────────────────

  it('isFirstVisible() should return true for index 0 on desktop', () => {
    component.isMobile = false;
    expect(component.isFirstVisible(0, 4)).toBeTrue();
  });

  it('isFirstVisible() should return false for index > 0 on desktop', () => {
    component.isMobile = false;
    expect(component.isFirstVisible(1, 4)).toBeFalse();
    expect(component.isFirstVisible(3, 4)).toBeFalse();
  });

  it('isFirstVisible() should return true when mobile, total > 2, index = total - 2', () => {
    component.isMobile = true;
    expect(component.isFirstVisible(2, 4)).toBeTrue(); // 4 - 2 = 2
  });

  it('isFirstVisible() should return false when mobile and total <= 2', () => {
    component.isMobile = true;
    expect(component.isFirstVisible(0, 2)).toBeFalse();
  });

  // ── currentPageTitle ──────────────────────────────────────────────────────

  it('should set currentPageTitle to last breadcrumb label', fakeAsync(() => {
    // Re-create the subscription using the sample breadcrumbs
    (breadcrumbServiceSpy as any).breadcrumbs = of(sampleBreadcrumbs);
    component.ngOnInit();
    tick();
    // Last breadcrumb label in sampleBreadcrumbs is 'Tenants'
    expect(component.currentPageTitle).toBe('Tenants');
  }));

  it('should set currentPageTitle to "Dashboard" when breadcrumbs are empty', fakeAsync(() => {
    // breadcrumbs$ is captured from the service in the constructor
    (component as unknown as { breadcrumbs$: unknown }).breadcrumbs$ = of([]);
    component.ngOnInit();
    tick();
    expect(component.currentPageTitle).toBe('Dashboard');
  }));

  // ── breadcrumbs$ observable ───────────────────────────────────────────────

  it('breadcrumbs$ should emit the mapped breadcrumb items', (done) => {
    component.breadcrumbs$.subscribe(crumbs => {
      expect(crumbs.length).toBe(sampleBreadcrumbs.length);
      done();
    });
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  it('should complete destroy$ on ngOnDestroy()', () => {
    const destroySpy = spyOn((component as any).destroy$, 'next').and.callThrough();
    const completeSpy = spyOn((component as any).destroy$, 'complete').and.callThrough();

    component.ngOnDestroy();

    expect(destroySpy).toHaveBeenCalled();
    expect(completeSpy).toHaveBeenCalled();
  });

  it('should not throw on ngOnDestroy()', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  // ── Router events ─────────────────────────────────────────────────────────

  it('should handle NavigationEnd router events without error', () => {
    expect(() => {
      routerEvents$.next(new NavigationEnd(1, '/core/dashboard', '/core/dashboard'));
    }).not.toThrow();
  });
});

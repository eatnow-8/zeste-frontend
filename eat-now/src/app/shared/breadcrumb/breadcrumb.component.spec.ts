import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreadcrumbComponent } from './breadcrumb.component';
import { Router, ActivatedRoute } from '@angular/router';
import { BreadcrumbService } from '../services/breadcrumb.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { Subject, of } from 'rxjs';

describe('BreadcrumbComponent', () => {
  let component: BreadcrumbComponent;
  let fixture: ComponentFixture<BreadcrumbComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let breadcrumbServiceSpy: jasmine.SpyObj<BreadcrumbService>;
  const routerEvents = new Subject<any>();

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    (routerSpy as any).events = routerEvents.asObservable();
    breadcrumbServiceSpy = jasmine.createSpyObj('BreadcrumbService', ['getBreadcrumbs']);
    (breadcrumbServiceSpy as any).breadcrumbs = of([]);

    await TestBed.configureTestingModule({
      declarations: [BreadcrumbComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { params: of({}) } },
        { provide: BreadcrumbService, useValue: breadcrumbServiceSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(BreadcrumbComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize sidebarCollapsed to false', () => {
    expect(component.sidebarCollapsed).toBeFalse();
  });

  it('should navigate to url on navigateTo()', () => {
    component.navigateTo('/core/dashboard');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should not navigate when url is empty', () => {
    component.navigateTo('');
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('should show all breadcrumbs on desktop (not mobile)', () => {
    component.isMobile = false;
    expect(component.shouldShowBreadcrumb(0, 3)).toBeTrue();
    expect(component.shouldShowBreadcrumb(1, 3)).toBeTrue();
  });

  it('should show only last 2 on mobile', () => {
    component.isMobile = true;
    expect(component.shouldShowBreadcrumb(0, 3)).toBeFalse();
    expect(component.shouldShowBreadcrumb(1, 3)).toBeTrue();
    expect(component.shouldShowBreadcrumb(2, 3)).toBeTrue();
  });

  it('should truncate label on mobile when exceeds maxLength', () => {
    component.isMobile = true;
    const result = component.getTruncatedLabel('A very long breadcrumb label here', 20);
    expect(result.endsWith('...')).toBeTrue();
    expect(result.length).toBeLessThanOrEqual(23);
  });

  it('should not truncate label on desktop', () => {
    component.isMobile = false;
    const label = 'A very long breadcrumb label here';
    expect(component.getTruncatedLabel(label)).toBe(label);
  });

  it('should track breadcrumbs by url via trackByUrl()', () => {
    const item: any = { url: '/dashboard', label: 'Dashboard' };
    expect(component.trackByUrl(0, item)).toBe('/dashboard');
  });

  it('should update isMobile on onResize()', () => {
    Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeTrue();

    Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
    component.onResize();
    expect(component.isMobile).toBeFalse();
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BreadcrumbService } from './breadcrumb.service';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';

describe('BreadcrumbService', () => {
  let service: BreadcrumbService;
  let routerSpy: jasmine.SpyObj<Router>;
  let routerEvents$: Subject<any>;
  let translateSpy: jasmine.SpyObj<TranslateService>;

  /**
   * Minimal mock of ActivatedRoute with children, used inside the router state root.
   */
  function makeRouteRoot(label?: string, path = 'dashboard'): any {
    return {
      children: label
        ? [
            {
              snapshot: {
                url: [{ path }],
                data: { breadcrumb: label }
              },
              children: []
            }
          ]
        : [],
      snapshot: { url: [], data: {} }
    };
  }

  beforeEach(() => {
    routerEvents$ = new Subject<any>();

    routerSpy = jasmine.createSpyObj('Router', ['navigate'], {
      events: routerEvents$.asObservable(),
      url: '/core/dashboard',
      routerState: {
        root: makeRouteRoot()
      }
    });

    translateSpy = jasmine.createSpyObj('TranslateService', ['instant']);
    translateSpy.instant.and.callFake((key: string) => key);

    TestBed.configureTestingModule({
      providers: [
        BreadcrumbService,
        { provide: Router, useValue: routerSpy },
        { provide: TranslateService, useValue: translateSpy }
      ]
    });

    service = TestBed.inject(BreadcrumbService);
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ── Initial state ─────────────────────────────────────────────────────────

  it('should expose breadcrumbs as an Observable', () => {
    expect(service.breadcrumbs).toBeDefined();
  });

  it('should initialize with an empty breadcrumb list', () => {
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('getCurrentPageTitle() should return empty string initially', () => {
    expect(service.getCurrentPageTitle()).toBe('');
  });

  // ── setBreadcrumbs() ──────────────────────────────────────────────────────

  it('setBreadcrumbs() should replace the entire breadcrumb list', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Dashboard', url: '/core/dashboard' }
    ]);
    expect(service.getCurrentBreadcrumbs().length).toBe(2);
  });

  it('setBreadcrumbs() should overwrite previously set breadcrumbs', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.setBreadcrumbs([{ label: 'Reports', url: '/reports' }]);
    const crumbs = service.getCurrentBreadcrumbs();
    expect(crumbs.length).toBe(1);
    expect(crumbs[0].label).toBe('Reports');
  });

  it('setBreadcrumbs() with empty array should clear breadcrumbs', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.setBreadcrumbs([]);
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('setBreadcrumbs() should clean labels — strip slashes', () => {
    service.setBreadcrumbs([{ label: 'tenant/management', url: '/tenants' }]);
    const crumbs = service.getCurrentBreadcrumbs();
    expect(crumbs[0].label).not.toContain('/');
  });

  it('setBreadcrumbs() should capitalize first letter of each word', () => {
    service.setBreadcrumbs([{ label: 'dashboard overview', url: '/overview' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).toBe('Dashboard Overview');
  });

  it('setBreadcrumbs() should strip special characters from labels', () => {
    service.setBreadcrumbs([{ label: 'tenant@management!', url: '/tenants' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).not.toMatch(/[^a-zA-Z0-9\s]/);
  });

  // ── getCurrentPageTitle() ─────────────────────────────────────────────────

  it('getCurrentPageTitle() should return label of the last breadcrumb', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Tenants', url: '/core/tenant' }
    ]);
    expect(service.getCurrentPageTitle()).toBe('Tenants');
  });

  it('getCurrentPageTitle() should return the only breadcrumb label when list has one item', () => {
    service.setBreadcrumbs([{ label: 'Payments', url: '/core/finance/payments' }]);
    expect(service.getCurrentPageTitle()).toBe('Payments');
  });

  it('getCurrentPageTitle() should return empty string when breadcrumbs are cleared', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.clearBreadcrumbs();
    expect(service.getCurrentPageTitle()).toBe('');
  });

  // ── addBreadcrumb() ───────────────────────────────────────────────────────

  it('addBreadcrumb() should append a breadcrumb to the list', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.addBreadcrumb({ label: 'Rooms', url: '/rooms' });

    const crumbs = service.getCurrentBreadcrumbs();
    expect(crumbs.length).toBe(2);
    expect(crumbs[1].label).toBe('Rooms');
  });

  it('addBreadcrumb() should work on an empty list', () => {
    service.addBreadcrumb({ label: 'Home', url: '/' });
    expect(service.getCurrentBreadcrumbs().length).toBe(1);
    expect(service.getCurrentBreadcrumbs()[0].label).toBe('Home');
  });

  it('addBreadcrumb() should clean the label', () => {
    service.addBreadcrumb({ label: 'my/page!', url: '/my-page' });
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).not.toContain('/');
    expect(label).not.toContain('!');
  });

  it('addBreadcrumb() should preserve existing breadcrumbs when adding', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Dashboard', url: '/dashboard' }
    ]);
    service.addBreadcrumb({ label: 'Tenants', url: '/tenants' });
    expect(service.getCurrentBreadcrumbs().length).toBe(3);
    expect(service.getCurrentBreadcrumbs()[0].label).toBe('Home');
  });

  it('addBreadcrumb() should include optional icon if provided', () => {
    service.addBreadcrumb({ label: 'Home', url: '/', icon: 'home-icon' });
    expect(service.getCurrentBreadcrumbs()[0].icon).toBe('home-icon');
  });

  // ── removeLastBreadcrumb() ────────────────────────────────────────────────

  it('removeLastBreadcrumb() should remove the last breadcrumb', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Rooms', url: '/rooms' }
    ]);
    service.removeLastBreadcrumb();

    const crumbs = service.getCurrentBreadcrumbs();
    expect(crumbs.length).toBe(1);
    expect(crumbs[0].label).toBe('Home');
  });

  it('removeLastBreadcrumb() should result in empty list when only one breadcrumb exists', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.removeLastBreadcrumb();
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('removeLastBreadcrumb() on empty list should not throw', () => {
    expect(() => service.removeLastBreadcrumb()).not.toThrow();
  });

  it('removeLastBreadcrumb() on empty list should keep list empty', () => {
    service.removeLastBreadcrumb();
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  // ── clearBreadcrumbs() ────────────────────────────────────────────────────

  it('clearBreadcrumbs() should empty all breadcrumbs', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Tenants', url: '/tenants' },
      { label: 'Room 101', url: '/rooms/101' }
    ]);
    service.clearBreadcrumbs();
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('clearBreadcrumbs() on empty list should not throw', () => {
    expect(() => service.clearBreadcrumbs()).not.toThrow();
  });

  // ── breadcrumbs$ observable ───────────────────────────────────────────────

  it('breadcrumbs$ should emit on setBreadcrumbs()', (done) => {
    service.breadcrumbs.subscribe(crumbs => {
      if (crumbs.length > 0) {
        expect(crumbs[0].label).toBe('Dashboard');
        done();
      }
    });
    service.setBreadcrumbs([{ label: 'Dashboard', url: '/dashboard' }]);
  });

  it('breadcrumbs$ should emit on clearBreadcrumbs()', (done) => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);

    let emitCount = 0;
    service.breadcrumbs.subscribe(crumbs => {
      emitCount++;
      if (emitCount === 2) {
        expect(crumbs).toEqual([]);
        done();
      }
    });

    service.clearBreadcrumbs();
  });

  it('breadcrumbs$ should emit on addBreadcrumb()', (done) => {
    let emitCount = 0;
    service.breadcrumbs.subscribe(crumbs => {
      emitCount++;
      if (emitCount === 2) {
        expect(crumbs.length).toBe(1);
        done();
      }
    });
    service.addBreadcrumb({ label: 'Payments', url: '/payments' });
  });

  it('breadcrumbs$ should emit on removeLastBreadcrumb()', (done) => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Page', url: '/page' }
    ]);

    let emitCount = 0;
    service.breadcrumbs.subscribe(crumbs => {
      emitCount++;
      if (emitCount === 2) {
        expect(crumbs.length).toBe(1);
        done();
      }
    });

    service.removeLastBreadcrumb();
  });

  // ── NavigationEnd integration ─────────────────────────────────────────────

  it('should not throw when NavigationEnd event is emitted', fakeAsync(() => {
    expect(() => {
      routerEvents$.next(new NavigationEnd(1, '/core/dashboard', '/core/dashboard'));
      tick(10);
    }).not.toThrow();
  }));

  it('should call buildBreadcrumbs after navigation end event', fakeAsync(() => {
    const buildSpy = spyOn<any>(service, 'buildBreadcrumbs').and.callThrough();
    routerEvents$.next(new NavigationEnd(1, '/core/dashboard', '/core/dashboard'));
    tick(10);
    expect(buildSpy).toHaveBeenCalled();
  }));

  // ── Label cleaning edge cases ─────────────────────────────────────────────

  it('cleanLabel: should return empty string for empty input', () => {
    service.setBreadcrumbs([{ label: '', url: '/' }]);
    expect(service.getCurrentBreadcrumbs().length).toBe(1);
    expect(service.getCurrentBreadcrumbs()[0].label).toBe('');
  });

  it('cleanLabel: should handle multiple consecutive spaces gracefully', () => {
    service.setBreadcrumbs([{ label: 'my   page', url: '/my-page' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).toBe('My Page');
  });

  it('cleanLabel: should remove backslashes', () => {
    service.setBreadcrumbs([{ label: 'tenant\\management', url: '/tenants' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).not.toContain('\\');
  });

  it('cleanLabel: should handle numeric labels', () => {
    service.setBreadcrumbs([{ label: '12345', url: '/12345' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).toBe('12345');
  });
});

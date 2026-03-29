import { TestBed } from '@angular/core/testing';
import { BreadcrumbService } from './breadcrumb.service';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';

describe('BreadcrumbService', () => {
  let service: BreadcrumbService;
  let routerSpy: jasmine.SpyObj<Router>;
  let routerEvents$: Subject<any>;

  beforeEach(() => {
    routerEvents$ = new Subject();
    routerSpy = jasmine.createSpyObj('Router', ['navigate'], {
      events: routerEvents$.asObservable(),
      url: '/core/dashboard',
      routerState: {
        root: {
          children: [],
          snapshot: { url: [], data: {} }
        }
      }
    });

    TestBed.configureTestingModule({
      providers: [
        BreadcrumbService,
        { provide: Router, useValue: routerSpy }
      ]
    });

    service = TestBed.inject(BreadcrumbService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize breadcrumbs as empty array', () => {
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('getCurrentPageTitle() should return empty string when no breadcrumbs', () => {
    expect(service.getCurrentPageTitle()).toBe('');
  });

  it('setBreadcrumbs() should update breadcrumbs', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Dashboard', url: '/core/dashboard' }
    ]);
    expect(service.getCurrentBreadcrumbs().length).toBe(2);
  });

  it('getCurrentPageTitle() should return last breadcrumb label', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Tenants', url: '/tenants' }
    ]);
    expect(service.getCurrentPageTitle()).toBe('Tenants');
  });

  it('addBreadcrumb() should append a breadcrumb', () => {
    service.setBreadcrumbs([{ label: 'Home', url: '/' }]);
    service.addBreadcrumb({ label: 'Rooms', url: '/rooms' });
    expect(service.getCurrentBreadcrumbs().length).toBe(2);
    expect(service.getCurrentBreadcrumbs()[1].label).toBe('Rooms');
  });

  it('removeLastBreadcrumb() should remove the last item', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Rooms', url: '/rooms' }
    ]);
    service.removeLastBreadcrumb();
    expect(service.getCurrentBreadcrumbs().length).toBe(1);
    expect(service.getCurrentBreadcrumbs()[0].label).toBe('Home');
  });

  it('removeLastBreadcrumb() on empty list should not throw', () => {
    expect(() => service.removeLastBreadcrumb()).not.toThrow();
  });

  it('clearBreadcrumbs() should empty all breadcrumbs', () => {
    service.setBreadcrumbs([
      { label: 'Home', url: '/' },
      { label: 'Tenants', url: '/tenants' }
    ]);
    service.clearBreadcrumbs();
    expect(service.getCurrentBreadcrumbs()).toEqual([]);
  });

  it('setBreadcrumbs() should clean labels (capitalize, remove special chars)', () => {
    service.setBreadcrumbs([{ label: 'tenant/management', url: '/tenants' }]);
    const label = service.getCurrentBreadcrumbs()[0].label;
    expect(label).not.toContain('/');
  });

  it('breadcrumbs observable should emit on setBreadcrumbs()', (done) => {
    service.breadcrumbs.subscribe(crumbs => {
      if (crumbs.length > 0) {
        expect(crumbs[0].label).toBeTruthy();
        done();
      }
    });
    service.setBreadcrumbs([{ label: 'Dashboard', url: '/dashboard' }]);
  });

  it('addBreadcrumb() should clean the label', () => {
    service.addBreadcrumb({ label: 'my/page', url: '/my/page' });
    const added = service.getCurrentBreadcrumbs()[0];
    expect(added.label).not.toContain('/');
  });
});

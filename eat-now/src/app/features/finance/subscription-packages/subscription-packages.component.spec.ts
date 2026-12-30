import { SubscriptionService } from '../services/subscription.service';
import { BehaviorSubject, of } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionPackagesComponent, SubscriptionPackage } from './subscription-packages.component';
import { Router } from '@angular/router';
import { ApiService } from '../../../common-library/services/api.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ConfirmService } from '../../../shared/services/confirm.service';

describe('SubscriptionPackagesComponent', () => {
  let component: SubscriptionPackagesComponent;
  let fixture: ComponentFixture<SubscriptionPackagesComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let subscriptionSpy: jasmine.SpyObj<SubscriptionService>;
  let packages$: BehaviorSubject<SubscriptionPackage[]>;

  const pkg = (id: string, name: string, planType: 'paid' | 'free', isDefault = false): SubscriptionPackage => ({
    id, apiId: 'api-' + id, name, planType, packageType: 'standard', currency: 'INR',
    recommended: false, isPrivate: false, isActive: true, isDefault,
    modules: [{ key: 'rooms', label: 'Rooms', included: true }, { key: 'inventory', label: 'Inventory', included: planType === 'paid' }]
  } as SubscriptionPackage);

  const mockPackages = [pkg('1', 'Starter', 'free', true), pkg('2', 'Growth', 'paid'), pkg('3', 'Enterprise', 'paid')];

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    packages$ = new BehaviorSubject<SubscriptionPackage[]>(mockPackages);
    subscriptionSpy = jasmine.createSpyObj('SubscriptionService',
      ['fetchPackagesFromApi', 'fetchAllSubscriptionsFromApi', 'deletePackageFromApi', 'calculatePerBedPrice'],
      { packages$: packages$.asObservable() });
    subscriptionSpy.fetchPackagesFromApi.and.returnValue(of(mockPackages));
    subscriptionSpy.fetchAllSubscriptionsFromApi.and.returnValue(of({ success: true, message: '', data: [] } as any));

    await TestBed.configureTestingModule({
      declarations: [SubscriptionPackagesComponent],
      providers: [
        { provide: SubscriptionService, useValue: subscriptionSpy },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: Router, useValue: routerSpy },
        { provide: ApiService, useValue: apiSpy },
        ChangeDetectorRef,
        { provide: ConfirmService, useValue: { confirmDelete: () => of(true) } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionPackagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize searchTerm as empty string', () => {
    expect(component.searchTerm).toBe('');
  });

  it('should initialize pageIndex to 0', () => {
    expect(component.pageIndex).toBe(0);
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should load the package catalogue and all subscriptions on init', () => {
    expect(subscriptionSpy.fetchPackagesFromApi).toHaveBeenCalled();
    expect(subscriptionSpy.fetchAllSubscriptionsFromApi).toHaveBeenCalled();
    expect(component.packages.length).toBe(3);
    expect(component.allSubscriptions).toEqual([]);
  });

  it('should not count message packs as free or paid plans', () => {
    packages$.next([...mockPackages, { ...pkg('4', 'SMS 1000', 'free'), packageCategory: 'SMS_ADDON' }]);
    expect(component.stats).toEqual({ total: 4, active: 4, premium: 2, free: 1 });
  });

  it('should recalculate stats when the package stream emits', () => {
    packages$.next([mockPackages[1]]);
    expect(component.stats).toEqual({ total: 1, active: 1, premium: 1, free: 0 });
  });

  it('should calculate stats on init', () => {
    expect(component.stats.total).toBe(3);
    expect(component.stats.active).toBe(3);
    expect(component.stats.premium).toBe(2);
    expect(component.stats.free).toBe(1);
  });

  it('should return all packages when searchTerm is empty', () => {
    expect(component.filteredPackages.length).toBe(3);
  });

  it('should filter packages by name', () => {
    component.searchTerm = 'Growth';
    expect(component.filteredPackages.length).toBe(1);
    expect(component.filteredPackages[0].name).toBe('Growth');
  });

  it('should return paginated packages based on pageIndex and pageSize', () => {
    component.pageSize = 2;
    component.pageIndex = 0;
    expect(component.paginatedPackages.length).toBe(2);
  });

  it('should update pageIndex on onPageChange()', () => {
    component.onPageChange(2);
    expect(component.pageIndex).toBe(2);
  });

  it('should reset search and pagination on onReset()', () => {
    component.searchTerm = 'test';
    component.pageIndex = 2;
    component.pageSize = 25;
    component.onReset();
    expect(component.searchTerm).toBe('');
    expect(component.pageIndex).toBe(0);
    expect(component.pageSize).toBe(5);
  });

  it('should navigate to create modal on openCreateModal()', () => {
    component.openCreateModal();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/subscription-packages-modal']);
  });

  it('should navigate to edit modal on openEditModal()', () => {
    const pkg = component.packages[0];
    component.openEditModal(pkg);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/finance/subscription-packages-modal'],
      { queryParams: { id: pkg.apiId } }
    );
  });

  it('should not delete default package', () => {
    const defaultPkg = component.packages.find(p => p.isDefault)!;
    component.deletePackage(defaultPkg);
    expect(subscriptionSpy.deletePackageFromApi).not.toHaveBeenCalled();
  });

  it('should delete a non-default package by its API id and report success', () => {
    subscriptionSpy.deletePackageFromApi.and.returnValue(of({ success: true, message: '' } as any));
    const nonDefaultPkg = component.packages.find(p => !p.isDefault)!;
    component.deletePackage(nonDefaultPkg);
    expect(subscriptionSpy.deletePackageFromApi).toHaveBeenCalledWith('api-2');
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Package "Growth" deleted.', 'SUCCESS');
  });

  it('should report an error when the package is in use', () => {
    subscriptionSpy.deletePackageFromApi.and.returnValue(of({ success: false, message: '' } as any));
    component.deletePackage(component.packages[2]);
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Cannot delete package as it is currently in use.', 'ERROR');
  });

  it('should count included modules correctly', () => {
    const pkg = component.packages[0]; // Default package
    const included = pkg.modules.filter(m => m.included).length;
    expect(component.countIncludedModules(pkg)).toBe(included);
  });

  it('should return correct totalRecords', () => {
    expect(component.totalRecords).toBe(3);
  });

  it('should return correct startIndex', () => {
    component.pageIndex = 0;
    component.pageSize = 5;
    expect(component.startIndex).toBe(1);
  });
});

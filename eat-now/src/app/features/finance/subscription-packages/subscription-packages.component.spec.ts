import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionPackagesComponent } from './subscription-packages.component';
import { Router } from '@angular/router';
import { ApiService } from '../../../common-library/services/api.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';

describe('SubscriptionPackagesComponent', () => {
  let component: SubscriptionPackagesComponent;
  let fixture: ComponentFixture<SubscriptionPackagesComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['get', 'post']);

    await TestBed.configureTestingModule({
      declarations: [SubscriptionPackagesComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ApiService, useValue: apiSpy },
        ChangeDetectorRef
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

  it('should have 3 packages', () => {
    expect(component.packages.length).toBe(3);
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
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/finance/subscription-packages-modal'],
      { state: { mode: 'create' } }
    );
  });

  it('should navigate to edit modal on openEditModal()', () => {
    const pkg = component.packages[0];
    component.openEditModal(pkg);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/finance/subscription-packages-modal'],
      { state: { mode: 'edit', value: pkg } }
    );
  });

  it('should not delete default package', () => {
    const defaultPkg = component.packages.find(p => p.isDefault)!;
    const countBefore = component.packages.length;
    component.deletePackage(defaultPkg);
    expect(component.packages.length).toBe(countBefore);
  });

  it('should delete non-default package', () => {
    const nonDefaultPkg = component.packages.find(p => !p.isDefault)!;
    const countBefore = component.packages.length;
    component.deletePackage(nonDefaultPkg);
    expect(component.packages.length).toBe(countBefore - 1);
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

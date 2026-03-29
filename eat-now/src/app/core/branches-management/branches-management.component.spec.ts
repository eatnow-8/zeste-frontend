import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BranchesManagementComponent } from './branches-management.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('BranchesManagementComponent', () => {
  let component: BranchesManagementComponent;
  let fixture: ComponentFixture<BranchesManagementComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockBranchResponse = {
    success: true,
    data: { branches: [{ childId: '1', hostelName: 'Branch A', status: 'active', city: 'Hyd', managerName: 'John' }], totalElements: 1, totalPages: 1 },
    message: ''
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId']);
    confirmServiceSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    branchServiceSpy.getAllBranches.and.returnValue(of(mockBranchResponse as any));
    preferenceServiceSpy.getClientId.and.returnValue('client-001');

    await TestBed.configureTestingModule({
      imports: [BranchesManagementComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ConfirmService, useValue: confirmServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BranchesManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load branches on init', () => {
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
    expect(component.branches.length).toBe(1);
  });

  it('should initialize with default pagination', () => {
    expect(component.currentPage).toBe(1);
    expect(component.pageSize).toBe(5);
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should filter branches by active status', () => {
    component.branches = [
      { childId: '1', hostelName: 'A', status: 'active' } as any,
      { childId: '2', hostelName: 'B', status: 'inactive' } as any
    ];
    component.selectedStatusFilter = 'Active';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('A');
  });

  it('should filter branches by inactive status', () => {
    component.branches = [
      { childId: '1', hostelName: 'A', status: 'active' } as any,
      { childId: '2', hostelName: 'B', status: 'inactive' } as any
    ];
    component.selectedStatusFilter = 'Inactive';
    expect(component.filteredBranches.length).toBe(1);
  });

  it('should filter branches by search text', () => {
    component.branches = [
      { childId: '1', hostelName: 'Alpha Hostel', status: 'active', city: 'Hyd', managerName: 'Alice' } as any,
      { childId: '2', hostelName: 'Beta Stay', status: 'active', city: 'Mumbai', managerName: 'Bob' } as any
    ];
    component.selectedStatusFilter = 'All';
    component.searchText = 'alpha';
    expect(component.filteredBranches.length).toBe(1);
  });

  it('should cycle status filter through All->Active->Inactive->All', () => {
    component.selectedStatusFilter = 'All';
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Active');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Inactive');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should reset filters and reload on onReset()', () => {
    component.selectedStatusFilter = 'Active';
    component.searchText = 'test';
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.searchText).toBe('');
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledTimes(2);
  });

  it('should navigate to branch-onboarding on onAddBranch()', () => {
    component.onAddBranch();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding']);
  });

  it('should navigate to branch-onboarding with id on onEditBranch()', () => {
    component.onEditBranch({ childId: 'b1', hostelName: 'Test' } as any);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding'], { queryParams: { id: 'b1' } });
  });

  it('should compute showingFrom correctly', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(1);
  });

  it('should compute showingTo correctly', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingTo).toBe(5);
  });
});

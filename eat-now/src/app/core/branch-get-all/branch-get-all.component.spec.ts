import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BranchGetAllComponent } from './branch-get-all.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('BranchGetAllComponent', () => {
  let component: BranchGetAllComponent;
  let fixture: ComponentFixture<BranchGetAllComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockResponse = {
    success: true,
    data: {
      branches: [
        { childId: 'b1', hostelName: 'Branch A', status: 'active', city: 'Hyd', managerName: 'Alice' },
        { childId: 'b2', hostelName: 'Branch B', status: 'inactive', city: 'Mumbai', managerName: 'Bob' }
      ],
      totalElements: 2,
      totalPages: 1
    },
    message: ''
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId']);
    confirmServiceSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    branchServiceSpy.getAllBranches.and.returnValue(of(mockResponse as any));
    preferenceServiceSpy.getClientId.and.returnValue('client-001');
    confirmServiceSpy.confirmDelete.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [BranchGetAllComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ConfirmService, useValue: confirmServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BranchGetAllComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load 2 branches on init', () => {
    expect(component.branches.length).toBe(2);
    expect(component.totalItems).toBe(2);
  });

  it('should default filter to All', () => {
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should show all branches when filter is All', () => {
    expect(component.filteredBranches.length).toBe(2);
  });

  it('should filter to active branches only', () => {
    component.selectedStatusFilter = 'Active';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Branch A');
  });

  it('should filter to inactive branches only', () => {
    component.selectedStatusFilter = 'Inactive';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Branch B');
  });

  it('should search branches by hostelName', () => {
    component.searchText = 'branch a';
    expect(component.filteredBranches.length).toBe(1);
  });

  it('should search branches by city', () => {
    component.searchText = 'mumbai';
    expect(component.filteredBranches.length).toBe(1);
  });

  it('should cycle status filter on onFilter()', () => {
    expect(component.selectedStatusFilter).toBe('All');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Active');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Inactive');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should reset to defaults on onReset()', () => {
    component.selectedStatusFilter = 'Active';
    component.searchText = 'test';
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.searchText).toBe('');
  });

  it('should navigate to branch-onboarding on onAddBranch()', () => {
    component.onAddBranch();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding']);
  });

  it('should navigate with id on onEditBranch()', () => {
    component.onEditBranch({ childId: 'b1', hostelName: 'Branch A' } as any);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding'], { queryParams: { id: 'b1' } });
  });

  it('should return 0 showingFrom when totalItems is 0', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });
});

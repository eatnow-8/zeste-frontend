import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BranchGetAllComponent } from './branch-get-all.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { BranchData } from '../../common-library/models/branch.models';

describe('BranchGetAllComponent', () => {
  let component: BranchGetAllComponent;
  let fixture: ComponentFixture<BranchGetAllComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockBranches: Partial<BranchData>[] = [
    { childId: 'b1', hostelName: 'Branch Alpha', status: 'active', city: 'Hyderabad', managerName: 'Alice' },
    { childId: 'b2', hostelName: 'Branch Beta', status: 'inactive', city: 'Mumbai', managerName: 'Bob' },
    { childId: 'b3', hostelName: 'Branch Gamma', status: 'active', city: 'Chennai', managerName: 'Charlie' }
  ];

  const mockSuccessResponse = {
    success: true,
    data: {
      branches: mockBranches,
      totalElements: 3,
      totalPages: 1
    },
    message: ''
  };

  const mockFailureResponse = {
    success: false,
    data: null,
    message: 'Failed to load branches'
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId']);
    confirmServiceSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    branchServiceSpy.getAllBranches.and.returnValue(of(mockSuccessResponse as any));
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

  afterEach(() => {
    component.ngOnDestroy();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('should call getClientId on init', () => {
    expect(preferenceServiceSpy.getClientId).toHaveBeenCalled();
  });

  it('should call getAllBranches on init when clientId is present', () => {
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledWith('client-001', 0, 5);
  });

  it('should redirect to login and show snackbar when clientId is missing', async () => {
    preferenceServiceSpy.getClientId.and.returnValue(null);
    branchServiceSpy.getAllBranches.calls.reset();

    const fixture2 = TestBed.createComponent(BranchGetAllComponent);
    const component2 = fixture2.componentInstance;
    fixture2.detectChanges();

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Client ID not found. Please login again.',
      'Close',
      { duration: 3000 }
    );
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();

    component2.ngOnDestroy();
  });

  // ─── Data Loading ─────────────────────────────────────────────────────────────

  it('should populate branches array on successful load', () => {
    expect(component.branches.length).toBe(3);
  });

  it('should set totalItems from response on successful load', () => {
    expect(component.totalItems).toBe(3);
  });

  it('should set totalPages from response on successful load', () => {
    expect(component.totalPages).toBe(1);
  });

  it('should set loading to false after data load completes', () => {
    expect(component.loading).toBeFalse();
  });

  it('should show snackbar when API returns success:false', () => {
    branchServiceSpy.getAllBranches.and.returnValue(of(mockFailureResponse as any));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load branches', 'Close', { duration: 3000 });
  });

  it('should show error snackbar when API call throws error', () => {
    branchServiceSpy.getAllBranches.and.returnValue(throwError(() => new Error('Network Error')));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Error loading branches. Please try again.', 'Close', { duration: 3000 });
  });

  it('should not call loadBranches when parentClientId is null', () => {
    (component as any).parentClientId = null;
    branchServiceSpy.getAllBranches.calls.reset();
    component.loadBranches();
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  // ─── Default State ────────────────────────────────────────────────────────────

  it('should initialize selectedStatusFilter to "All"', () => {
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should initialize searchText as empty string', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toEqual(['hostelName', 'type', 'manager', 'phone', 'city', 'status', 'actions']);
  });

  // ─── filteredBranches getter ──────────────────────────────────────────────────

  it('should return all branches when filter is "All" and no search text', () => {
    expect(component.filteredBranches.length).toBe(3);
  });

  it('should filter to only active branches when selectedStatusFilter is "Active"', () => {
    component.selectedStatusFilter = 'Active';
    const result = component.filteredBranches;
    expect(result.length).toBe(2);
    result.forEach(b => expect(b.status?.toLowerCase()).toBe('active'));
  });

  it('should filter to only inactive branches when selectedStatusFilter is "Inactive"', () => {
    component.selectedStatusFilter = 'Inactive';
    const result = component.filteredBranches;
    expect(result.length).toBe(1);
    expect(result[0].hostelName).toBe('Branch Beta');
  });

  it('should search branches by hostelName (case-insensitive)', () => {
    component.searchText = 'alpha';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Branch Alpha');
  });

  it('should search branches by managerName', () => {
    component.searchText = 'bob';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].managerName).toBe('Bob');
  });

  it('should search branches by city', () => {
    component.searchText = 'chennai';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].city).toBe('Chennai');
  });

  it('should return empty array when search text matches nothing', () => {
    component.searchText = 'zzznomatch';
    expect(component.filteredBranches.length).toBe(0);
  });

  it('should apply both status filter and search together', () => {
    component.selectedStatusFilter = 'Active';
    component.searchText = 'hyderabad';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Branch Alpha');
  });

  // ─── onSearchChange ───────────────────────────────────────────────────────────

  it('should emit to searchSubject on onSearchChange', fakeAsync(() => {
    component.onSearchChange('test search');
    tick(300);
    expect(component.searchText).toBe('test search');
  }));

  // ─── onFilter ────────────────────────────────────────────────────────────────

  it('should cycle from "All" to "Active" on first onFilter() call', () => {
    component.selectedStatusFilter = 'All';
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Active');
  });

  it('should cycle from "Active" to "Inactive" on second onFilter() call', () => {
    component.selectedStatusFilter = 'Active';
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Inactive');
  });

  it('should cycle from "Inactive" back to "All" on third onFilter() call', () => {
    component.selectedStatusFilter = 'Inactive';
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('All');
  });

  // ─── onReset ─────────────────────────────────────────────────────────────────

  it('should reset selectedStatusFilter to "All" on onReset()', () => {
    component.selectedStatusFilter = 'Inactive';
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should reset searchText to empty string on onReset()', () => {
    component.searchText = 'something';
    component.onReset();
    expect(component.searchText).toBe('');
  });

  it('should reset pageSize to first pageSizeOption on onReset()', () => {
    component.pageSize = 25;
    component.onReset();
    expect(component.pageSize).toBe(component.pageSizeOptions[0]);
  });

  it('should reset currentPage to 1 on onReset()', () => {
    component.currentPage = 3;
    component.onReset();
    expect(component.currentPage).toBe(1);
  });

  it('should reload branches on onReset()', () => {
    branchServiceSpy.getAllBranches.calls.reset();
    component.onReset();
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledTimes(1);
  });

  // ─── Pagination Getters ───────────────────────────────────────────────────────

  it('should return 0 for showingFrom when totalItems is 0', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should return 1 for showingFrom on first page with items', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(1);
  });

  it('should return 6 for showingFrom on second page (pageSize 5, 10 items)', () => {
    component.currentPage = 2;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(6);
  });

  it('should return 5 for showingTo on first page (pageSize 5, 10 items)', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingTo).toBe(5);
  });

  it('should not exceed totalItems in showingTo', () => {
    component.currentPage = 2;
    component.pageSize = 5;
    component.totalItems = 8;
    expect(component.showingTo).toBe(8);
  });

  it('should compute pageNumbers correctly for single page', () => {
    component.totalPages = 1;
    component.currentPage = 1;
    expect(component.pageNumbers).toEqual([1]);
  });

  it('should compute up to 5 visible page numbers', () => {
    component.totalPages = 10;
    component.currentPage = 1;
    expect(component.pageNumbers.length).toBeLessThanOrEqual(5);
  });

  // ─── Pagination Actions ───────────────────────────────────────────────────────

  it('should change pageSize and reload on onPageSizeChange()', () => {
    branchServiceSpy.getAllBranches.calls.reset();
    component.onPageSizeChange(10);
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should go to specified page and reload on goToPage()', () => {
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.goToPage(2);
    expect(component.currentPage).toBe(2);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should not change page when goToPage() receives page < 1', () => {
    component.currentPage = 1;
    branchServiceSpy.getAllBranches.calls.reset();
    component.goToPage(0);
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  it('should not change page when goToPage() receives page > totalPages', () => {
    component.totalPages = 3;
    component.currentPage = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.goToPage(5);
    expect(component.currentPage).toBe(3);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  it('should decrement currentPage and reload on prevPage()', () => {
    component.currentPage = 2;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should not decrement below 1 on prevPage()', () => {
    component.currentPage = 1;
    branchServiceSpy.getAllBranches.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  it('should increment currentPage and reload on nextPage()', () => {
    component.currentPage = 1;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should not increment beyond totalPages on nextPage()', () => {
    component.currentPage = 3;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(3);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  // ─── trackById ────────────────────────────────────────────────────────────────

  it('should return item childId from trackById', () => {
    const item = { childId: 'test-id' } as BranchData;
    expect(component.trackById(0, item)).toBe('test-id');
  });

  // ─── Actions ─────────────────────────────────────────────────────────────────

  it('should navigate to /core/branch-onboarding on onAddBranch()', () => {
    component.onAddBranch();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding']);
  });

  it('should navigate to /core/branch-onboarding with id queryParam on onEditBranch()', () => {
    const item = { childId: 'b1', hostelName: 'Branch Alpha' } as BranchData;
    component.onEditBranch(item);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/branch-onboarding'],
      { queryParams: { id: 'b1' } }
    );
  });

  it('should call confirmService.confirmDelete on onDeleteBranch()', () => {
    const item = { childId: 'b1', hostelName: 'Branch Alpha' } as BranchData;
    component.onDeleteBranch(item);
    expect(confirmServiceSpy.confirmDelete).toHaveBeenCalledWith('Branch Alpha');
  });

  it('should show snackbar when delete is confirmed', () => {
    confirmServiceSpy.confirmDelete.and.returnValue(of(true));
    const item = { childId: 'b1', hostelName: 'Branch Alpha' } as BranchData;
    component.onDeleteBranch(item);
    expect(snackBarSpy.open).toHaveBeenCalledWith('Delete functionality coming soon', 'Close', { duration: 2000 });
  });

  it('should not show snackbar when delete is cancelled', () => {
    confirmServiceSpy.confirmDelete.and.returnValue(of(false));
    snackBarSpy.open.calls.reset();
    const item = { childId: 'b1', hostelName: 'Branch Alpha' } as BranchData;
    component.onDeleteBranch(item);
    expect(snackBarSpy.open).not.toHaveBeenCalled();
  });

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────────

  it('should complete destroy$ subject on ngOnDestroy()', () => {
    const destroySpy = spyOn((component as any).destroy$, 'next');
    const completeSpy = spyOn((component as any).destroy$, 'complete');
    component.ngOnDestroy();
    expect(destroySpy).toHaveBeenCalled();
    expect(completeSpy).toHaveBeenCalled();
  });
});

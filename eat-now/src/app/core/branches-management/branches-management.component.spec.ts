import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BranchesManagementComponent } from './branches-management.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { BranchData } from '../../common-library/models/branch.models';

describe('BranchesManagementComponent', () => {
  let component: BranchesManagementComponent;
  let fixture: ComponentFixture<BranchesManagementComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockBranches: Partial<BranchData>[] = [
    { childId: '1', hostelName: 'Alpha Hostel', status: 'active', city: 'Hyderabad', managerName: 'John' },
    { childId: '2', hostelName: 'Beta Stay', status: 'inactive', city: 'Mumbai', managerName: 'Jane' },
    { childId: '3', hostelName: 'Gamma Inn', status: 'active', city: 'Chennai', managerName: 'Bob' }
  ];

  const mockSuccessResponse = {
    success: true,
    data: { branches: mockBranches, totalElements: 3, totalPages: 1 },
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

  afterEach(() => {
    component.ngOnDestroy();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('should call getAllBranches on init', () => {
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledWith('client-001', 0, 5);
  });

  it('should redirect to login and show snackbar when clientId is null', () => {
    preferenceServiceSpy.getClientId.and.returnValue(null);
    branchServiceSpy.getAllBranches.calls.reset();

    const fixture2 = TestBed.createComponent(BranchesManagementComponent);
    fixture2.detectChanges();

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Client ID not found. Please login again.',
      'Close',
      { duration: 3000 }
    );
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();

    fixture2.componentInstance.ngOnDestroy();
  });

  // ─── Default State ────────────────────────────────────────────────────────────

  it('should initialize with currentPage = 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should initialize with pageSize = 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should initialize selectedStatusFilter to "All"', () => {
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should initialize searchText as empty string', () => {
    expect(component.searchText).toBe('');
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toEqual([
      'hostelName', 'type', 'manager', 'phone', 'city', 'status', 'actions'
    ]);
  });

  it('should have pageSizeOptions [5, 10, 25]', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25]);
  });

  // ─── Data Loading ─────────────────────────────────────────────────────────────

  it('should populate branches on successful load', () => {
    expect(component.branches.length).toBe(3);
    expect(component.totalItems).toBe(3);
    expect(component.totalPages).toBe(1);
  });

  it('should set loading to false after successful load', () => {
    expect(component.loading).toBeFalse();
  });

  it('should show snackbar message when API returns success:false', () => {
    branchServiceSpy.getAllBranches.and.returnValue(of(mockFailureResponse as any));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load branches', 'Close', { duration: 3000 });
  });

  it('should show error snackbar when API throws an error', () => {
    branchServiceSpy.getAllBranches.and.returnValue(throwError(() => new Error('Server error')));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Error loading branches. Please try again.',
      'Close',
      { duration: 3000 }
    );
  });

  it('should not call API when parentClientId is null', () => {
    (component as any).parentClientId = null;
    branchServiceSpy.getAllBranches.calls.reset();
    component.loadBranches();
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  // ─── filteredBranches getter ──────────────────────────────────────────────────

  it('should return all branches when filter is "All" and no search text', () => {
    expect(component.filteredBranches.length).toBe(3);
  });

  it('should filter to active branches only when selectedStatusFilter is "Active"', () => {
    component.selectedStatusFilter = 'Active';
    const result = component.filteredBranches;
    expect(result.length).toBe(2);
    result.forEach(b => expect(b.status?.toLowerCase()).toBe('active'));
  });

  it('should filter to inactive branches only when selectedStatusFilter is "Inactive"', () => {
    component.selectedStatusFilter = 'Inactive';
    const result = component.filteredBranches;
    expect(result.length).toBe(1);
    expect(result[0].hostelName).toBe('Beta Stay');
  });

  it('should search branches by hostelName (case-insensitive)', () => {
    component.searchText = 'alpha';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Alpha Hostel');
  });

  it('should search branches by managerName', () => {
    component.searchText = 'jane';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].managerName).toBe('Jane');
  });

  it('should search branches by city', () => {
    component.searchText = 'chennai';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].city).toBe('Chennai');
  });

  it('should return empty array when no branches match search text', () => {
    component.searchText = 'zzznomatch';
    expect(component.filteredBranches.length).toBe(0);
  });

  it('should combine status filter and search text', () => {
    component.selectedStatusFilter = 'Active';
    component.searchText = 'hyderabad';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Alpha Hostel');
  });

  // ─── onSearchChange ───────────────────────────────────────────────────────────

  it('should emit search text to searchSubject on onSearchChange()', fakeAsync(() => {
    component.onSearchChange('new search');
    tick(300);
    expect(component.searchText).toBe('new search');
  }));

  // ─── onFilter ────────────────────────────────────────────────────────────────

  it('should cycle from All -> Active -> Inactive -> All on repeated onFilter() calls', () => {
    expect(component.selectedStatusFilter).toBe('All');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Active');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Inactive');
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('All');
  });

  // ─── onReset ─────────────────────────────────────────────────────────────────

  it('should reset selectedStatusFilter to "All" on onReset()', () => {
    component.selectedStatusFilter = 'Active';
    component.onReset();
    expect(component.selectedStatusFilter).toBe('All');
  });

  it('should reset searchText to empty string on onReset()', () => {
    component.searchText = 'test query';
    component.onReset();
    expect(component.searchText).toBe('');
  });

  it('should reset pageSize to 5 on onReset()', () => {
    component.pageSize = 25;
    component.onReset();
    expect(component.pageSize).toBe(5);
  });

  it('should reset currentPage to 1 on onReset()', () => {
    component.currentPage = 3;
    component.onReset();
    expect(component.currentPage).toBe(1);
  });

  it('should call getAllBranches again on onReset()', () => {
    branchServiceSpy.getAllBranches.calls.reset();
    component.onReset();
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledTimes(1);
  });

  // ─── Pagination Getters ───────────────────────────────────────────────────────

  it('should return 0 for showingFrom when totalItems is 0', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should return 1 for showingFrom on first page', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(1);
  });

  it('should return 6 for showingFrom on second page (pageSize 5)', () => {
    component.currentPage = 2;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(6);
  });

  it('should return correct showingTo on first page', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingTo).toBe(5);
  });

  it('should cap showingTo at totalItems on last page', () => {
    component.currentPage = 2;
    component.pageSize = 5;
    component.totalItems = 8;
    expect(component.showingTo).toBe(8);
  });

  it('should compute pageNumbers up to 5 visible pages', () => {
    component.totalPages = 10;
    component.currentPage = 5;
    expect(component.pageNumbers.length).toBeLessThanOrEqual(5);
  });

  // ─── Pagination Actions ───────────────────────────────────────────────────────

  it('should update pageSize and reload on onPageSizeChange()', () => {
    branchServiceSpy.getAllBranches.calls.reset();
    component.onPageSizeChange(10);
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should navigate to page and reload on goToPage()', () => {
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.goToPage(2);
    expect(component.currentPage).toBe(2);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should ignore goToPage() when page is out of bounds', () => {
    component.currentPage = 1;
    component.totalPages = 2;
    branchServiceSpy.getAllBranches.calls.reset();
    component.goToPage(0);
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
    component.goToPage(5);
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  it('should decrement page and reload on prevPage()', () => {
    component.currentPage = 2;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should not go below page 1 on prevPage()', () => {
    component.currentPage = 1;
    branchServiceSpy.getAllBranches.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  it('should increment page and reload on nextPage()', () => {
    component.currentPage = 1;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalled();
  });

  it('should not go beyond totalPages on nextPage()', () => {
    component.currentPage = 3;
    component.totalPages = 3;
    branchServiceSpy.getAllBranches.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(3);
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  // ─── trackById ────────────────────────────────────────────────────────────────

  it('should return childId from trackById', () => {
    const item = { childId: 'abc-123' } as BranchData;
    expect(component.trackById(0, item)).toBe('abc-123');
  });

  // ─── Actions ─────────────────────────────────────────────────────────────────

  it('should navigate to /core/branch-onboarding on onAddBranch()', () => {
    component.onAddBranch();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding']);
  });

  it('should navigate to branch-onboarding with id on onEditBranch()', () => {
    const item = { childId: 'b2', hostelName: 'Beta Stay' } as BranchData;
    component.onEditBranch(item);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/branch-onboarding'],
      { queryParams: { id: 'b2' } }
    );
  });

  it('should call confirmDelete with hostelName on onDeleteBranch()', () => {
    const item = { childId: 'b1', hostelName: 'Alpha Hostel' } as BranchData;
    component.onDeleteBranch(item);
    expect(confirmServiceSpy.confirmDelete).toHaveBeenCalledWith('Alpha Hostel');
  });

  it('should show snackbar when delete is confirmed', () => {
    confirmServiceSpy.confirmDelete.and.returnValue(of(true));
    snackBarSpy.open.calls.reset();
    const item = { childId: 'b1', hostelName: 'Alpha Hostel' } as BranchData;
    component.onDeleteBranch(item);
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Delete functionality coming soon',
      'Close',
      { duration: 2000 }
    );
  });

  it('should not show snackbar when delete is cancelled', () => {
    confirmServiceSpy.confirmDelete.and.returnValue(of(false));
    snackBarSpy.open.calls.reset();
    const item = { childId: 'b1', hostelName: 'Alpha Hostel' } as BranchData;
    component.onDeleteBranch(item);
    expect(snackBarSpy.open).not.toHaveBeenCalled();
  });

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────────

  it('should emit and complete destroy$ on ngOnDestroy()', () => {
    const nextSpy = spyOn((component as any).destroy$, 'next');
    const completeSpy = spyOn((component as any).destroy$, 'complete');
    component.ngOnDestroy();
    expect(nextSpy).toHaveBeenCalled();
    expect(completeSpy).toHaveBeenCalled();
  });
});

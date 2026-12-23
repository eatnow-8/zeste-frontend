import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BranchesManagementComponent } from './branches-management.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { BranchData, GetAllBranchesResponse } from '../../common-library/models/branch.models';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import {
  ClientOnboardingResponseData,
  GetAllOnboardingResponse
} from '../outlet-onboarding/models/onboarding.models';

import { PlanLimitService } from '../../shared/services/plan-limit.service';
import { BranchViewDialogComponent } from './branch-view-dialog.component';
import { PreferenceType } from '../../common-library/services/preference.service';

describe('BranchesManagementComponent', () => {
  let component: BranchesManagementComponent;
  let fixture: ComponentFixture<BranchesManagementComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let confirmServiceSpy: jasmine.SpyObj<ConfirmService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let onboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  const mockRecords: ClientOnboardingResponseData[] = [
    { id: 'b1', hostelName: 'Branch Alpha', hostelType: 'BOYS', city: 'Hyderabad', ownerFullName: 'Alice', active: true, status: 'Active' },
    { id: 'b2', hostelName: 'Branch Beta', hostelType: 'GIRLS', city: 'Mumbai', ownerFullName: 'Bob', active: false },
    { id: 'b3', hostelName: 'Branch Gamma', hostelType: 'BOYS', city: 'Chennai', ownerFullName: 'Charlie', active: true, status: 'Active' }
  ];

  const onboardingResponse = (records: ClientOnboardingResponseData[]): GetAllOnboardingResponse => ({
    success: true,
    message: '',
    status: 200,
    data: { records, totalCount: records.length, page: 0, size: 5, totalPages: 1 }
  });

  const branchServiceResponse: GetAllBranchesResponse = {
    success: true,
    message: '',
    status: 200,
    data: {
      branches: [{ childId: 'c1', hostelName: 'Fallback Branch', hostelType: 'BOYS', city: 'Pune', state: 'MH', status: 'Active', createdAt: new Date() }],
      totalElements: 1,
      totalPages: 1,
      currentPage: 0
    }
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId']);
    confirmServiceSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['getAllOnboardings', 'searchOnboardings']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    onboardingServiceSpy.getAllOnboardings.and.returnValue(of(onboardingResponse(mockRecords)));
    onboardingServiceSpy.searchOnboardings.and.returnValue(of(onboardingResponse([mockRecords[0]])));
    branchServiceSpy.getAllBranches.and.returnValue(of(branchServiceResponse));
    preferenceServiceSpy.getClientId.and.returnValue('client-001');
    confirmServiceSpy.confirmDelete.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [BranchesManagementComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: ClientOnboardingService, useValue: onboardingServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ConfirmService, useValue: confirmServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: PlanLimitService, useValue: { state$: of({ branches: false, beds: false }), refresh: () => {}, goUpgrade: () => {} } }
      ]
    })
      .overrideProvider(MatDialog, { useValue: dialogSpy })
      .compileComponents();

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

  it('should call getClientId on init', () => {
    expect(preferenceServiceSpy.getClientId).toHaveBeenCalled();
  });

  it('should load onboardings (page 0, size 5) on init when no filters/search are active', () => {
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalledWith({ page: 0, size: 5 }, PreferenceType.ALL);
    expect(onboardingServiceSpy.searchOnboardings).not.toHaveBeenCalled();
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
  });

  // ─── Data Loading ─────────────────────────────────────────────────────────────

  it('should map onboarding records to branches on successful load', () => {
    expect(component.branches.length).toBe(3);
    expect(component.branches[0]).toEqual(jasmine.objectContaining({
      childId: 'b1', hostelName: 'Branch Alpha', managerName: 'Alice', status: 'Active'
    }));
    expect(component.branches[1].status).toBe('Inactive');
  });

  it('should set totalItems and totalPages from response on successful load', () => {
    expect(component.totalItems).toBe(3);
    expect(component.totalPages).toBe(1);
  });

  it('should set loading to false after data load completes', () => {
    expect(component.loading).toBeFalse();
  });

  it('should fall back to BranchService when onboarding list is empty and clientId exists', () => {
    onboardingServiceSpy.getAllOnboardings.and.returnValue(of(onboardingResponse([])));
    component.loadBranches();
    expect(branchServiceSpy.getAllBranches).toHaveBeenCalledWith('client-001', 0, 5);
    expect(component.branches.length).toBe(1);
    expect(component.branches[0].hostelName).toBe('Fallback Branch');
  });

  it('should show snackbar when BranchService fallback returns success:false with a real message', () => {
    onboardingServiceSpy.getAllOnboardings.and.returnValue(of(onboardingResponse([])));
    branchServiceSpy.getAllBranches.and.returnValue(of({ success: false, data: null, message: 'Failed to load branches', status: 500 }));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load branches', 'Close', { duration: 3000 });
    expect(component.branches).toEqual([]);
  });

  it('should not show snackbar when BranchService fallback reports no data', () => {
    onboardingServiceSpy.getAllOnboardings.and.returnValue(of(onboardingResponse([])));
    branchServiceSpy.getAllBranches.and.returnValue(of({ success: false, data: null, message: 'No data found', status: 404 }));
    snackBarSpy.open.calls.reset();
    component.loadBranches();
    expect(snackBarSpy.open).not.toHaveBeenCalled();
  });

  it('should show error snackbar when the fallback BranchService call throws', () => {
    onboardingServiceSpy.getAllOnboardings.and.returnValue(throwError(() => new Error('Network Error')));
    branchServiceSpy.getAllBranches.and.returnValue(throwError(() => new Error('Network Error')));
    component.loadBranches();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Error loading branches. Please try again.', 'Close', { duration: 3000 });
  });

  it('should clear branches and show error snackbar when load fails and there is no clientId', () => {
    (component as any).parentClientId = null;
    onboardingServiceSpy.getAllOnboardings.and.returnValue(throwError(() => new Error('Network Error')));
    component.loadBranches();
    expect(branchServiceSpy.getAllBranches).not.toHaveBeenCalled();
    expect(component.branches).toEqual([]);
    expect(snackBarSpy.open).toHaveBeenCalledWith('Error loading branches. Please try again.', 'Close', { duration: 3000 });
  });

  it('should use searchOnboardings when filters are active', () => {
    component.activeFilters = { status: 'active' };
    component.loadBranches();
    expect(onboardingServiceSpy.searchOnboardings).toHaveBeenCalledWith({ status: 'active' }, 0, 5, PreferenceType.ALL);
  });

  // ─── Default State ────────────────────────────────────────────────────────────

  it('should initialize with no active filters', () => {
    expect(component.activeFilters).toEqual({});
    expect(component.hasActiveFilters).toBeFalse();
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

  it('should return all branches when no filter and no search text', () => {
    expect(component.filteredBranches.length).toBe(3);
  });

  it('should filter to only active branches when status filter is "active"', () => {
    component.activeFilters = { status: 'active' };
    const result = component.filteredBranches;
    expect(result.length).toBe(2);
    result.forEach(b => expect(b.status?.toLowerCase()).toBe('active'));
  });

  it('should filter to only inactive branches when status filter is "inactive"', () => {
    component.activeFilters = { status: 'inactive' };
    const result = component.filteredBranches;
    expect(result.length).toBe(1);
    expect(result[0].hostelName).toBe('Branch Beta');
  });

  it('should filter by hostelType', () => {
    component.activeFilters = { hostelType: 'GIRLS' };
    expect(component.filteredBranches.map(b => b.hostelName)).toEqual(['Branch Beta']);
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
    component.activeFilters = { status: 'active' };
    component.searchText = 'hyderabad';
    expect(component.filteredBranches.length).toBe(1);
    expect(component.filteredBranches[0].hostelName).toBe('Branch Alpha');
  });

  // ─── onSearchChange ───────────────────────────────────────────────────────────

  it('should debounce onSearchChange and reload via searchOnboardings', fakeAsync(() => {
    component.onSearchChange('test search');
    tick(300);
    expect(component.searchText).toBe('test search');
    expect(component.currentPage).toBe(1);
    expect(onboardingServiceSpy.searchOnboardings).toHaveBeenCalledWith({ search: 'test search' }, 0, 5, PreferenceType.ALL);
  }));

  // ─── onFilter ────────────────────────────────────────────────────────────────

  it('should open the filter dialog with current filters and apply the result', () => {
    component.activeFilters = { hostelType: 'BOYS' };
    dialogSpy.open.and.returnValue({ afterClosed: () => of({ status: 'inactive' }) } as any);
    component.onFilter();
    const config = dialogSpy.open.calls.mostRecent().args[1] as any;
    expect(config.data.title).toBe('Filter Branches');
    expect(config.data.currentFilters).toEqual({ hostelType: 'BOYS' });
    expect(component.activeFilters).toEqual({ status: 'inactive' });
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('should keep filters unchanged when the filter dialog is dismissed', () => {
    component.activeFilters = { hostelType: 'BOYS' };
    dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as any);
    component.onFilter();
    expect(component.activeFilters).toEqual({ hostelType: 'BOYS' });
  });

  // ─── onReset ─────────────────────────────────────────────────────────────────

  it('should clear activeFilters on onReset()', () => {
    component.activeFilters = { status: 'inactive' };
    component.onReset();
    expect(component.activeFilters).toEqual({});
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
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.onReset();
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalledTimes(1);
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
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.onPageSizeChange(10);
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(1);
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalled();
  });

  it('should go to specified page and reload on goToPage()', () => {
    component.totalPages = 3;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.goToPage(2);
    expect(component.currentPage).toBe(2);
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalled();
  });

  it('should not change page when goToPage() receives page < 1', () => {
    component.currentPage = 1;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.goToPage(0);
    expect(component.currentPage).toBe(1);
    expect(onboardingServiceSpy.getAllOnboardings).not.toHaveBeenCalled();
  });

  it('should not change page when goToPage() receives page > totalPages', () => {
    component.totalPages = 3;
    component.currentPage = 3;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.goToPage(5);
    expect(component.currentPage).toBe(3);
    expect(onboardingServiceSpy.getAllOnboardings).not.toHaveBeenCalled();
  });

  it('should decrement currentPage and reload on prevPage()', () => {
    component.currentPage = 2;
    component.totalPages = 3;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalled();
  });

  it('should not decrement below 1 on prevPage()', () => {
    component.currentPage = 1;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(onboardingServiceSpy.getAllOnboardings).not.toHaveBeenCalled();
  });

  it('should increment currentPage and reload on nextPage()', () => {
    component.currentPage = 1;
    component.totalPages = 3;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(onboardingServiceSpy.getAllOnboardings).toHaveBeenCalled();
  });

  it('should not increment beyond totalPages on nextPage()', () => {
    component.currentPage = 3;
    component.totalPages = 3;
    onboardingServiceSpy.getAllOnboardings.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(3);
    expect(onboardingServiceSpy.getAllOnboardings).not.toHaveBeenCalled();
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

  it('should navigate to /core/outlet-onboarding with id queryParam on onEditBranch()', () => {
    const item = { childId: 'b1', hostelName: 'Branch Alpha' } as BranchData;
    component.onEditBranch(item);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/outlet-onboarding'],
      { queryParams: { id: 'b1', from: 'branches' } }
    );
  });

  it('should navigate to /core/branch-onboarding on onEditBranch() when the item has no id', () => {
    component.onEditBranch({ childId: '', hostelName: 'X' } as BranchData);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branch-onboarding']);
  });

  it('should open the branch details dialog on onViewBranch()', () => {
    component.onViewBranch({ id: 'onb-1', childId: 'b1', hostelName: 'Branch Alpha' } as BranchData);
    const [dialog, config] = dialogSpy.open.calls.mostRecent().args as [unknown, any];
    expect(dialog).toBe(BranchViewDialogComponent);
    expect(config.data).toEqual({ id: 'onb-1', color: component.getCardColor(0) });
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('should open the details dialog with an empty id when the item has none (the dialog shows the failure)', () => {
    component.onViewBranch({ childId: '', hostelName: 'X' } as BranchData);
    expect((dialogSpy.open.calls.mostRecent().args[1] as any).data.id).toBe('');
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

  // ─── View mode & card colors ─────────────────────────────────────────────────

  it('should default viewMode to grid and toggle it', () => {
    expect(component.viewMode).toBe('grid');
    component.toggleViewMode('list');
    expect(component.viewMode).toBe('list');
  });

  it('should cycle card colors by index', () => {
    expect(component.getCardColor(0)).toBe('#0F766E');
    expect(component.getCardColor(6)).toBe(component.getCardColor(0));
    expect(component.getCardColor(7)).toBe('#9B2C47');
  });

  it('should reset currentPage to 1 on onSearch()', () => {
    component.currentPage = 3;
    component.onSearch();
    expect(component.currentPage).toBe(1);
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

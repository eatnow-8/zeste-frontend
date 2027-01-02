import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ExpensesManagementComponent } from './expenses-management.component';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import {
  FinancialTransaction,
  FinancialTransactionListResponse,
  TransactionSearchRequest
} from '../financial-transaction.model';

describe('ExpensesManagementComponent', () => {
  let component: ExpensesManagementComponent;
  let fixture: ComponentFixture<ExpensesManagementComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let txServiceSpy: jasmine.SpyObj<FinancialTransactionService>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  const mockExpenses: FinancialTransaction[] = [
    { id: 'EXP001', transactionType: 'EXPENSE', category: 'ELECTRICITY_BILL', amount: 500, narration: 'Power Bill', paymentMode: 'CASH', partyName: 'Utility Co' },
    { id: 'EXP002', transactionType: 'EXPENSE', category: 'PETTY_CASH', amount: 200, narration: 'Office Supplies', paymentMode: 'UPI', partyName: 'Stationery Shop' }
  ];

  const listResponse = (records: FinancialTransaction[], totalCount = records.length): FinancialTransactionListResponse => ({
    success: true,
    message: '',
    status: 200,
    data: { records, totalCount }
  });

  const lastRequest = (): TransactionSearchRequest =>
    txServiceSpy.search.calls.mostRecent().args[0];

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    txServiceSpy = jasmine.createSpyObj('FinancialTransactionService', ['search']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    txServiceSpy.search.and.returnValue(of(listResponse(mockExpenses, 25)));

    await TestBed.configureTestingModule({
      imports: [NoopAnimationsModule, InrPipe],
      declarations: [ExpensesManagementComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: FinancialTransactionService, useValue: txServiceSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: ApiService, useValue: apiServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set breadcrumbs and load expenses via search on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(txServiceSpy.search).toHaveBeenCalledWith({ transactionType: 'EXPENSE', page: 0, size: 10 }, 'ALL');
    expect(component.expenses.length).toBe(2);
    expect(component.totalItems).toBe(25);
    expect(component.loading).toBeFalse();
  });

  it('should treat success:false as an empty page', () => {
    txServiceSpy.search.and.returnValue(of({ success: false, message: 'No data found', status: 200, data: { records: [], totalCount: 0 } }));
    component.onSearch();
    expect(component.expenses).toEqual([]);
    expect(component.totalItems).toBe(0);
  });

  it('should show a failed load as an error and keep system or cancelled entries read-only', () => {
    txServiceSpy.search.and.returnValue(of({ success: false, message: 'Server error', status: 500, data: { records: [], totalCount: 0 } }));
    component.onSearch();
    expect(component.loadFailed).toBeTrue();
    expect(component.canEdit(mockExpenses[0])).toBeTrue();
    expect(component.canEdit({ ...mockExpenses[0], referenceType: 'REFUND' })).toBeFalse();
    expect(component.canEdit({ ...mockExpenses[0], status: 'CANCELLED' })).toBeFalse();
  });

  it('should stop loading on a search error', () => {
    txServiceSpy.search.and.returnValue(throwError(() => new Error('boom')));
    component.onSearch();
    expect(component.loading).toBeFalse();
  });

  it('should calculate pagination correctly and request the next page', () => {
    expect(component.totalPages).toBe(3);
    expect(component.showingFrom).toBe(1);
    expect(component.showingTo).toBe(10);
    expect(component.pageNumbers).toEqual([1, 2, 3]);

    component.nextPage();
    expect(component.currentPage).toBe(1);
    expect(component.currentPageDisplay).toBe(2);
    expect(lastRequest().page).toBe(1);

    component.prevPage();
    expect(component.currentPage).toBe(0);
  });

  it('should ignore out-of-range pages in goToPage()', () => {
    const calls = txServiceSpy.search.calls.count();
    component.goToPage(0);
    component.goToPage(4);
    expect(txServiceSpy.search.calls.count()).toBe(calls);
    component.goToPage(3);
    expect(component.currentPage).toBe(2);
  });

  it('should search by narration after debounce', fakeAsync(() => {
    component.onSearchChange(' Power ');
    tick(301);
    expect(component.searchText).toBe(' Power ');
    expect(lastRequest().narration).toBe('Power');
    expect(lastRequest().page).toBe(0);
  }));

  it('should filter by category', () => {
    component.onCategoryFilterChange('ELECTRICITY_BILL');
    expect(component.selectedCategoryFilter).toBe('ELECTRICITY_BILL');
    expect(component.hasActiveFilters).toBeTrue();
    expect(lastRequest().category).toBe('ELECTRICITY_BILL');

    component.onCategoryFilterChange('All');
    expect(component.hasActiveFilters).toBeFalse();
    expect(lastRequest().category).toBeUndefined();
  });

  it('should reload from page 0 when the page size changes', () => {
    component.currentPage = 2;
    component.onPageSizeChange(25);
    expect(component.pageSize).toBe(25);
    expect(lastRequest()).toEqual(jasmine.objectContaining({ page: 0, size: 25 }));
  });

  it('should map category and payment method labels', () => {
    expect(component.getCategoryLabel('RENT_COLLECTION')).toBe('Rent Collection');
    expect(component.getCategoryLabel('UNKNOWN')).toBe('UNKNOWN');
    expect(component.getPaymentMethodLabel('BANK_TRANSFER')).toBe('Bank Transfer');
    expect(component.trackById(0, mockExpenses[0])).toBe('EXP001');
  });

  it('should open modal to add expense and reload when saved', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of({ ...mockExpenses[0], id: 'EXP003' }));
    dialogSpy.open.and.returnValue(dialogRefSpy);
    component.currentPage = 1;
    const calls = txServiceSpy.search.calls.count();

    component.onAddNewExpenses();

    expect(dialogSpy.open).toHaveBeenCalled();
    expect((dialogSpy.open.calls.mostRecent().args[1]?.data as { expense: unknown }).expense).toBeNull();
    expect(component.currentPage).toBe(0);
    expect(txServiceSpy.search.calls.count()).toBe(calls + 1);
  });

  it('should not reload when the add modal is cancelled', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of(null));
    dialogSpy.open.and.returnValue(dialogRefSpy);
    const calls = txServiceSpy.search.calls.count();

    component.onAddNewExpenses();

    expect(txServiceSpy.search.calls.count()).toBe(calls);
  });

  it('should open the modal with a copy of the expense on edit', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of(mockExpenses[0]));
    dialogSpy.open.and.returnValue(dialogRefSpy);

    component.onEditExpense(mockExpenses[0]);

    const passed = (dialogSpy.open.calls.mostRecent().args[1]?.data as { expense: unknown }).expense;
    expect(passed).toEqual(mockExpenses[0]);
    expect(passed).not.toBe(mockExpenses[0]);
  });

  it('should reset all filters on onReset()', () => {
    component.selectedCategoryFilter = 'PETTY_CASH';
    component.hasActiveFilters = true;
    component.searchText = 'test';
    component.pageSize = 25;
    component.onReset();

    expect(component.selectedCategoryFilter).toBe('All');
    expect(component.hasActiveFilters).toBeFalse();
    expect(component.searchText).toBe('');
    expect(component.pageSize).toBe(10);
    expect(lastRequest()).toEqual({ transactionType: 'EXPENSE', page: 0, size: 10 });
  });
});

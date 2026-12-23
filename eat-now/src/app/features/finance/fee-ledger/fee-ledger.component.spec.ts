import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FeeLedgerComponent } from './fee-ledger.component';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { LedgerListResponse, TenantFeeLedger } from '../../../shared/models/ledger.model';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { LoginService } from '../../../auth/login.service';

describe('FeeLedgerComponent', () => {
  let component: FeeLedgerComponent;
  let fixture: ComponentFixture<FeeLedgerComponent>;
  let ledgerServiceSpy: jasmine.SpyObj<LedgerService>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  const base = { clientId: 'c1', childClientId: 'b1', tenantId: 't1' };
  const mockLedgers: TenantFeeLedger[] = [
    { ...base, id: 'l1', dueDate: '2025-01-05', totalAmount: 15000, paidAmount: 0, dueAmount: 15000, status: 'PENDING' },
    { ...base, id: 'l2', dueDate: '2025-02-05', totalAmount: 15000, paidAmount: 15000, dueAmount: 0, status: 'PAID' },
    { ...base, id: 'd1', dueDate: '2025-01-01', totalAmount: 30000, paidAmount: 30000, dueAmount: 0, status: 'PAID', ledgerType: 'DEPOSIT' }
  ];
  const listResponse: LedgerListResponse = {
    success: true,
    message: '',
    status: 200,
    data: { records: mockLedgers, totalCount: 3, page: 0, size: 10 }
  };

  beforeEach(async () => {
    ledgerServiceSpy = jasmine.createSpyObj('LedgerService', ['getLedgerAll']);
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', ['initiateRazorpayPayment', 'recordOfflinePayment']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    ledgerServiceSpy.getLedgerAll.and.returnValue(of(listResponse));

    await TestBed.configureTestingModule({
      declarations: [FeeLedgerComponent],
      imports: [NoopAnimationsModule, InrPipe],
      providers: [
        { provide: LedgerService, useValue: ledgerServiceSpy },
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: LoginService, useValue: { getUserSession: () => ({ roles: ['SUPER_ADMIN'] }), hasPermission: () => true } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(FeeLedgerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set breadcrumbs and load rent ledgers (deposits excluded) on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(ledgerServiceSpy.getLedgerAll).toHaveBeenCalledWith(0, 10);
    expect(component.ledgers.map(l => l.id)).toEqual(['l1', 'l2']);
  });

  it('should set total records and paging from API response', () => {
    expect(component.totalRecords).toBe(3);
    expect(component.currentPage).toBe(0);
    expect(component.pageSize).toBe(10);
  });

  it('should filter the loaded page locally by status on search', () => {
    component.onSearchChange('paid');
    expect(component.ledgers.map(l => l.id)).toEqual(['l2']);
    component.onReset();
    expect(component.searchText).toBe('');
    expect(component.ledgers.length).toBe(2);
  });

  it('should only allow paying open rent ledgers with a due amount', () => {
    expect(component.canPay(mockLedgers[0])).toBeTrue();
    expect(component.canPay(mockLedgers[1])).toBeFalse();
    expect(component.canPay({ ...mockLedgers[0], ledgerType: 'DEPOSIT' })).toBeFalse();
    expect(component.canPay({ ...mockLedgers[0], status: 'CARRY_FORWARD' })).toBeFalse();
  });

  it('should not open the payment dialog for a carried-forward ledger', async () => {
    await component.onPay({ ...mockLedgers[0], status: 'CARRY_FORWARD' });
    expect(dialogSpy.open).not.toHaveBeenCalled();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'This balance was carried forward; collect it on the latest ledger.', 'Close', { duration: 3000 });
  });

  it('should map status labels and classes', () => {
    expect(component.getStatusLabel('CARRY_FORWARD')).toBe('CARRIED FORWARD');
    expect(component.getStatusLabel('PAID')).toBe('PAID');
    expect(component.getStatusClass('SETTLED')).toBe('status-paid');
    expect(component.getStatusClass('OVERDUE')).toBe('status-overdue');
    expect(component.getStatusClass('UNKNOWN')).toBe('');
  });

  it('should not be loading after data loads', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should have correct displayed columns', () => {
    expect(component.displayedColumns).toContain('dueDate');
    expect(component.displayedColumns).toContain('totalAmount');
    expect(component.displayedColumns).toContain('status');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should have default page size of 10', () => {
    expect(component.pageSize).toBe(10);
  });

  it('should have pageSizeOptions defined', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25, 50]);
  });
});

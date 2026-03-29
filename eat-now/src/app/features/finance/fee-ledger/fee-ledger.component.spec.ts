import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FeeLedgerComponent } from './fee-ledger.component';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('FeeLedgerComponent', () => {
  let component: FeeLedgerComponent;
  let fixture: ComponentFixture<FeeLedgerComponent>;
  let ledgerServiceSpy: jasmine.SpyObj<LedgerService>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  const mockLedgers = [
    { id: 'l1', dueDate: '2025-01-05', totalAmount: 15000, paidAmount: 0, dueAmount: 15000, status: 'PENDING' },
    { id: 'l2', dueDate: '2025-02-05', totalAmount: 15000, paidAmount: 15000, dueAmount: 0, status: 'PAID' }
  ];

  beforeEach(async () => {
    ledgerServiceSpy = jasmine.createSpyObj('LedgerService', ['getLedgerAll']);
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', ['initiateRazorpayPayment', 'recordOfflinePayment']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    ledgerServiceSpy.getLedgerAll.and.returnValue(of({
      success: true,
      data: { records: mockLedgers as any, totalCount: 2 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      declarations: [FeeLedgerComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: LedgerService, useValue: ledgerServiceSpy },
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: dialogSpy }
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

  it('should load ledgers on init', () => {
    expect(ledgerServiceSpy.getLedgerAll).toHaveBeenCalledWith(0, 10);
    expect(component.ledgers.length).toBe(2);
  });

  it('should set total records from API response', () => {
    expect(component.totalRecords).toBe(2);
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

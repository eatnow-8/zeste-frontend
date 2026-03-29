import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantPayRentComponent } from './tenant-pay-rent.component';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('TenantPayRentComponent', () => {
  let component: TenantPayRentComponent;
  let fixture: ComponentFixture<TenantPayRentComponent>;
  let ledgerServiceSpy: jasmine.SpyObj<LedgerService>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockLedger = {
    id: 'l1',
    dueDate: '2025-01-05',
    totalAmount: 15000,
    paidAmount: 0,
    dueAmount: 15000,
    status: 'PENDING'
  };

  beforeEach(async () => {
    ledgerServiceSpy = jasmine.createSpyObj('LedgerService', ['getLedgerAll']);
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', ['initiateRazorpayPayment', 'recordOfflinePayment']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    ledgerServiceSpy.getLedgerAll.and.returnValue(of({
      success: true,
      data: { records: [mockLedger as any], totalCount: 1 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      declarations: [TenantPayRentComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: LedgerService, useValue: ledgerServiceSpy },
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantPayRentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load current ledger on init', () => {
    expect(ledgerServiceSpy.getLedgerAll).toHaveBeenCalledWith(0, 1);
    expect(component.currentLedger).toEqual(mockLedger as any);
  });

  it('should set payableAmount to dueAmount on load', () => {
    expect(component.payableAmount).toBe(15000);
  });

  it('should not be loading after data loads', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should initialize paymentMode to ONLINE', () => {
    expect(component.paymentMode).toBe('ONLINE');
  });

  it('should initialize offlineMethod to UPI', () => {
    expect(component.offlineMethod).toBe('UPI');
  });

  it('should not be processing initially', () => {
    expect(component.isProcessing).toBeFalse();
  });

  it('should not show payment success initially', () => {
    expect(component.paymentSuccess).toBeFalse();
  });

  it('should show snackbar when payableAmount is 0 on onPayNow()', async () => {
    component.payableAmount = 0;
    await component.onPayNow();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Please enter a valid amount to pay.', 'Close', { duration: 3000 });
  });

  it('should show snackbar when currentLedger is null on onPayNow()', async () => {
    component.currentLedger = null;
    await component.onPayNow();
    expect(snackBarSpy.open).toHaveBeenCalled();
  });
});

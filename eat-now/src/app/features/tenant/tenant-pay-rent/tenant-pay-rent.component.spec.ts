import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantPayRentComponent } from './tenant-pay-rent.component';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { LedgerListResponse, PaymentOrder, TenantFeeLedger } from '../../../shared/models/ledger.model';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { UtilityService } from '../../../shared/services/utility.service';
import { HumanizePipe } from '../../../shared/pipes/humanize.pipe';

describe('TenantPayRentComponent', () => {
  let component: TenantPayRentComponent;
  let fixture: ComponentFixture<TenantPayRentComponent>;
  let ledgerServiceSpy: jasmine.SpyObj<LedgerService>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;
  let routerSpy: jasmine.SpyObj<Router>;

  const base = { clientId: 'c1', childClientId: 'b1', tenantId: 't1' };
  const olderLedger: TenantFeeLedger = {
    ...base, id: 'l0', dueDate: '2024-12-05', totalAmount: 15000, paidAmount: 0, dueAmount: 15000, status: 'OVERDUE'
  };
  const mockLedger: TenantFeeLedger = {
    ...base, id: 'l1', dueDate: '2025-01-05', totalAmount: 18000, oldDueAmount: 3000, paidAmount: 0, dueAmount: 18000, status: 'PENDING'
  };
  const paidLedger: TenantFeeLedger = {
    ...base, id: 'l2', dueDate: '2025-02-05', totalAmount: 15000, paidAmount: 15000, dueAmount: 0, status: 'PAID'
  };
  const depositLedger: TenantFeeLedger = {
    ...base, id: 'd1', dueDate: '2025-03-05', totalAmount: 30000, paidAmount: 0, dueAmount: 30000, status: 'PENDING', ledgerType: 'DEPOSIT'
  };

  const listResponse = (records: TenantFeeLedger[]): LedgerListResponse => ({
    success: true,
    message: '',
    status: 200,
    data: { records, totalCount: records.length, page: 0, size: 100 }
  });

  beforeEach(async () => {
    ledgerServiceSpy = jasmine.createSpyObj('LedgerService', ['getLedgerAll']);
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', [
      'initiatePayment', 'openRazorpayCheckout', 'verifyPayment', 'getPaymentInquiry', 'saveReceipt', 'getAllPayments'
    ]);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    ledgerServiceSpy.getLedgerAll.and.returnValue(of(listResponse([olderLedger, mockLedger, paidLedger, depositLedger])));

    paymentServiceSpy.getAllPayments.and.returnValue(of({ success: true, data: { records: [] } } as any));

    await TestBed.configureTestingModule({
      declarations: [TenantPayRentComponent],
      imports: [NoopAnimationsModule, InrPipe, HumanizePipe],
      providers: [
        { provide: LedgerService, useValue: ledgerServiceSpy },
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: Router, useValue: routerSpy },
        { provide: UtilityService, useValue: { myBills: () => of({ success: true, data: [] }) } }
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

  it('should set breadcrumbs on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
  });

  it('should load the latest open rent ledger on init (skipping paid and deposit ledgers)', () => {
    expect(ledgerServiceSpy.getLedgerAll).toHaveBeenCalledWith(0, 100);
    expect(component.currentLedger).toEqual(mockLedger);
  });

  it('should set payableAmount to dueAmount on load', () => {
    expect(component.payableAmount).toBe(18000);
  });

  it('should compute currentRent without the carried-forward balance', () => {
    expect(component.currentRent).toBe(15000);
  });

  it('should have no current ledger when nothing is payable', () => {
    ledgerServiceSpy.getLedgerAll.and.returnValue(of(listResponse([paidLedger, depositLedger])));
    component.loadCurrentLedger();
    expect(component.currentLedger).toBeNull();
    expect(component.payableAmount).toBe(0);
    expect(component.currentRent).toBe(0);
  });

  it('should not be loading after data loads', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should not be processing initially', () => {
    expect(component.isProcessing).toBeFalse();
  });

  it('should not show payment success initially', () => {
    expect(component.paymentSuccess).toBeFalse();
    expect(component.paymentPending).toBeFalse();
  });

  it('should navigate back to tenant home on goBack()', () => {
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/tenant/home']);
  });

  it('should show snackbar when payableAmount is 0 on onPayNow()', async () => {
    component.payableAmount = 0;
    await component.onPayNow();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Please enter a valid amount to pay.', 'Close', { duration: 3000 });
    expect(paymentServiceSpy.initiatePayment).not.toHaveBeenCalled();
  });

  it('should show snackbar when currentLedger is null on onPayNow()', async () => {
    component.currentLedger = null;
    await component.onPayNow();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Please enter a valid amount to pay.', 'Close', { duration: 3000 });
  });

  it('should refuse to pay more than the amount due', async () => {
    component.payableAmount = 20000;
    await component.onPayNow();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Amount cannot be more than the amount due.', 'Close', { duration: 3000 });
    expect(paymentServiceSpy.initiatePayment).not.toHaveBeenCalled();
  });

  it('should initiate, check out and verify an online payment', async () => {
    const order: PaymentOrder = { orderId: 'o1', razorpayKey: 'rzp', amount: 18000, amountPaise: 1800000, currency: 'INR', txnId: 'tx1' };
    paymentServiceSpy.initiatePayment.and.returnValue(of({ success: true, message: '', data: order }));
    paymentServiceSpy.openRazorpayCheckout.and.resolveTo({
      status: 'SUCCESS', razorpay_order_id: 'o1', razorpay_payment_id: 'p1', razorpay_signature: 'sig'
    });
    paymentServiceSpy.verifyPayment.and.returnValue(of({ success: true, message: '', data: { status: 'SUCCESS', txnId: 'tx1' } }));
    paymentServiceSpy.getPaymentInquiry.and.returnValue(of({ success: true, message: '', data: { receiptNumber: 'R-1' } } as any));

    await component.onPayNow();

    expect(paymentServiceSpy.initiatePayment).toHaveBeenCalledWith('l1', 18000);
    expect(paymentServiceSpy.openRazorpayCheckout).toHaveBeenCalledWith(order);
    expect(paymentServiceSpy.verifyPayment).toHaveBeenCalledWith('o1', 'p1', 'sig');
    expect(component.paymentSuccess).toBeTrue();
    expect(component.lastPaidAmount).toBe(18000);
    expect(component.lastTxnId).toBe('tx1');
    expect(component.lastReceiptNumber).toBe('R-1');
    expect(component.isProcessing).toBeFalse();
  });

  it('should show a cancelled message when checkout is cancelled', async () => {
    paymentServiceSpy.initiatePayment.and.returnValue(of({ success: true, message: '', data: { orderId: 'o1' } }));
    paymentServiceSpy.openRazorpayCheckout.and.rejectWith({ status: 'CANCELLED' });

    await component.onPayNow();

    expect(snackBarSpy.open).toHaveBeenCalledWith('Payment cancelled.', 'Close', { duration: 3000 });
    expect(component.paymentSuccess).toBeFalse();
    expect(component.isProcessing).toBeFalse();
  });

  it('should download the receipt of the last payment', () => {
    component.lastTxnId = 'tx1';
    component.lastReceiptNumber = 'R-1';
    component.downloadReceipt();
    expect(paymentServiceSpy.saveReceipt).toHaveBeenCalledWith('tx1', 'R-1');
  });

  it('should close the receipt dialog', () => {
    component.paymentSuccess = true;
    component.paymentPending = true;
    component.closeReceipt();
    expect(component.paymentSuccess).toBeFalse();
    expect(component.paymentPending).toBeFalse();
  });
});

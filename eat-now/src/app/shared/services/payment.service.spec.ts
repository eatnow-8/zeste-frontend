import { TestBed } from '@angular/core/testing';
import { PaymentService } from './payment.service';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceType } from '../../common-library/services/preference.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { SinglePaymentResponse } from '../../features/finance/finance.model';

describe('PaymentService', () => {
  let service: PaymentService;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  const mockSuccessResponse = { success: true, data: {}, message: 'OK' };

  beforeEach(() => {
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']);
    apiServiceSpy.doPost.and.returnValue(of(mockSuccessResponse));

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        PaymentService,
        { provide: ApiService, useValue: apiServiceSpy }
      ]
    });

    service = TestBed.inject(PaymentService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── initiatePayment ────────────────────────────────────────────────────────

  it('initiatePayment() should call apiService.doPost with correct payload', () => {
    service.initiatePayment('ledger-001', 5000).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/initiate'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          ledgerId: 'ledger-001',
          amount: 5000,
          paymentMode: 'ONLINE'
        })
      })
    );
  });

  it('initiatePayment() should return observable response', (done) => {
    service.initiatePayment('ledger-001', 1000).subscribe(res => {
      expect(res.success).toBeTrue();
      done();
    });
  });

  // ─── verifyPayment ──────────────────────────────────────────────────────────

  it('verifyPayment() should call doPost with orderId, paymentId, signature', () => {
    service.verifyPayment('order-123', 'pay-456', 'sig-789').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/verify'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          orderId: 'order-123',
          paymentId: 'pay-456',
          signature: 'sig-789'
        })
      })
    );
  });

  // ─── getAllPayments ─────────────────────────────────────────────────────────

  it('getAllPayments() should call doPost with page and size', () => {
    service.getAllPayments(0, 10).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/all'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ page: 0, size: 10 })
      })
    );
  });

  it('getAllPayments() should default preference to YOURS', () => {
    service.getAllPayments(0, 10).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('getAllPayments() should accept custom preference', () => {
    service.getAllPayments(1, 5, undefined, PreferenceType.ALL).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.ALL);
  });

  it('getAllPayments() should use the search endpoint with tenantName when a search term is given', () => {
    service.getAllPayments(0, 10, '  Ravi ').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/search'),
      jasmine.objectContaining({
        requestObject: { page: 0, size: 10, tenantName: 'Ravi' }
      })
    );
  });

  // ─── getPaymentInquiry ──────────────────────────────────────────────────────

  it('getPaymentInquiry() should call doPost with payment id', () => {
    service.getPaymentInquiry('payment-001').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/inquiry'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ id: 'payment-001' })
      })
    );
  });

  // ─── getPaymentStatus ───────────────────────────────────────────────────────

  it('getPaymentStatus() should delegate to getPaymentInquiry', () => {
    const inquiry = { success: true, message: 'OK', status: 200, data: { id: 'payment-001' } } as SinglePaymentResponse;
    spyOn(service, 'getPaymentInquiry').and.returnValue(of(inquiry));

    service.getPaymentStatus('payment-001').subscribe();

    expect(service.getPaymentInquiry).toHaveBeenCalledWith('payment-001');
  });

  // ─── recordOfflinePayment ───────────────────────────────────────────────────

  it('recordOfflinePayment() should call doPost with all required fields', () => {
    service.recordOfflinePayment('ledger-001', 2000, 'CASH', 'REF123').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payments/offline'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          ledgerId: 'ledger-001',
          amount: 2000,
          paymentChannel: 'CASH',
          referenceNumber: 'REF123'
        })
      })
    );
  });

  // ─── verifyRazorpayKeys ─────────────────────────────────────────────────────

  it('verifyRazorpayKeys() should call doPost with keyId and keySecret', () => {
    service.verifyRazorpayKeys('rzp_test_key', 'secret_key').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/onboarding/verify-razorpay'),
      jasmine.objectContaining({
        razorpayKeyId: 'rzp_test_key',
        razorpayKeySecret: 'secret_key'
      })
    );
  });

  // ─── savePaymentGateway ─────────────────────────────────────────────────────

  it('savePaymentGateway() should call doPost with gateway details', () => {
    service.savePaymentGateway('RAZORPAY', 'rzp_key', 'rzp_secret').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payment-gateway/create'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          gateway: 'RAZORPAY',
          keyId: 'rzp_key',
          keySecret: 'rzp_secret'
        })
      })
    );
  });

  // ─── getPaymentGateway ──────────────────────────────────────────────────────

  it('getPaymentGateway() should call doPost silently (by default) with gateway name', () => {
    service.getPaymentGateway('RAZORPAY').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payment-gateway/get'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ gateway: 'RAZORPAY' })
      }),
      true
    );
  });

  it('getPaymentGateway() should allow a non-silent call', () => {
    service.getPaymentGateway('RAZORPAY', false).subscribe();
    expect(apiServiceSpy.doPost.calls.mostRecent().args[2]).toBeFalse();
  });

  // ─── updatePaymentGateway ───────────────────────────────────────────────────

  it('updatePaymentGateway() should call doPost with id, keys, and active flag', () => {
    service.updatePaymentGateway('gw-001', { keyId: 'new_key', keySecret: 'new_secret', active: true }).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/payment-gateway/update'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          id: 'gw-001',
          keyId: 'new_key',
          keySecret: 'new_secret',
          active: true
        })
      })
    );
  });
});

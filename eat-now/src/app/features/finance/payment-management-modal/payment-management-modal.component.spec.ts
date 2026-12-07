import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentManagementModalComponent } from './payment-management-modal.component';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { PaymentService } from '../../../shared/services/payment.service';
import { LoginService } from '../../../auth/login.service';
import { PaymentItem } from '../finance.model';

describe('PaymentManagementModalComponent', () => {
  let component: PaymentManagementModalComponent;
  let fixture: ComponentFixture<PaymentManagementModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<PaymentManagementModalComponent>>;
  let loginSpy: jasmine.SpyObj<LoginService>;
  let paymentSpy: jasmine.SpyObj<PaymentService>;

  const mockPayment: PaymentItem = {
    id: 'TX-1',
    referenceNumber: 'REF-001',
    tenantId: 'T-01',
    tenantName: 'Asha',
    amount: 5000,
    amountPaise: 500000,
    refundedPaise: 100000,
    paymentMode: 'OFFLINE',
    createdAt: '2025-01-01T10:00:00',
    status: 'SUCCESS',
    type: 'PAYMENT',
    paymentChannel: 'CASH',
    initiatedBy: 'ADMIN_PANEL',
    childClientId: 'c',
    clientId: 'c',
    gatewayOrderId: null,
    gatewayPaymentId: null,
    ledgerId: 'L-1',
    receiptNumber: 'RCPT/1'
  };

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    loginSpy = jasmine.createSpyObj('LoginService', ['hasPermission']);
    paymentSpy = jasmine.createSpyObj('PaymentService', ['saveReceipt', 'getPaymentInquiry']);
    loginSpy.hasPermission.and.returnValue(true);

    await TestBed.configureTestingModule({
      declarations: [PaymentManagementModalComponent],
      imports: [NoopAnimationsModule, InrPipe],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { payment: mockPayment } },
        { provide: LoginService, useValue: loginSpy },
        { provide: PaymentService, useValue: paymentSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentManagementModalComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('computes refunded and refundable amounts from paise', () => {
    expect(component.refundedAmount).toBe(1000);
    expect(component.refundableAmount).toBe(4000);
  });

  it('allows refund only with BILLING:APPROVE', () => {
    expect(component.canRefund).toBeTrue();
    loginSpy.hasPermission.and.returnValue(false);
    expect(component.canRefund).toBeFalse();
  });

  it('downloads the receipt through the blob download', () => {
    component.onDownloadReceipt();
    expect(paymentSpy.saveReceipt).toHaveBeenCalledWith('TX-1', 'RCPT/1');
  });

  it('closes with false when nothing changed', () => {
    component.onClose();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
  });
});

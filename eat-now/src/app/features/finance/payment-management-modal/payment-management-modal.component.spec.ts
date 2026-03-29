import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentManagementModalComponent } from './payment-management-modal.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('PaymentManagementModalComponent', () => {
  let component: PaymentManagementModalComponent;
  let fixture: ComponentFixture<PaymentManagementModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<PaymentManagementModalComponent>>;

  const mockPayment = {
    referenceNumber: 'REF-001',
    tenantId: 'T-01',
    amount: 5000,
    paymentMode: 'OFFLINE',
    createdAt: new Date('2025-01-01'),
    status: 'PENDING',
    paymentChannel: 'CASH',
    initiatedBy: 'ADMIN_PANEL'
  };

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      declarations: [PaymentManagementModalComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { payment: mockPayment } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should populate payment from dialog data', () => {
    expect(component.payment.referenceNumber).toBe('REF-001');
    expect((component.payment as any).amount).toBe(5000);
  });

  it('should ensure createdAt is a Date object', () => {
    expect(component.payment.createdAt instanceof Date).toBeTrue();
  });

  it('should close dialog on onCancel()', () => {
    component.onCancel();
    expect(dialogRefSpy.close).toHaveBeenCalled();
  });

  it('should close dialog with result on onSave()', () => {
    component.onSave();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(jasmine.objectContaining({
      referenceNumber: 'REF-001',
      amount: 5000
    }));
  });

  it('should return ISO string for createdAt on save', () => {
    component.onSave();
    const result = dialogRefSpy.close.calls.mostRecent().args[0];
    expect(typeof result.createdAt).toBe('string');
  });
});

describe('PaymentManagementModalComponent (no data)', () => {
  let component: PaymentManagementModalComponent;
  let fixture: ComponentFixture<PaymentManagementModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PaymentManagementModalComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: {} }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should use default payment values when no data provided', () => {
    expect(component.payment.paymentMode).toBe('OFFLINE');
    expect(component.payment.paymentChannel).toBe('CASH');
    expect(component.payment.status).toBe('PENDING');
  });
});

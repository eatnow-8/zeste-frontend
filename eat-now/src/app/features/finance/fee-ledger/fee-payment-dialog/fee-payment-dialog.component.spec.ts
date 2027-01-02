import { LoginService } from '../../../../auth/login.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FeePaymentDialogComponent } from './fee-payment-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('FeePaymentDialogComponent', () => {
  let component: FeePaymentDialogComponent;
  let fixture: ComponentFixture<FeePaymentDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<FeePaymentDialogComponent>>;

  const mockLedger = {
    id: 'l1',
    dueDate: '2025-01-05',
    totalAmount: 15000,
    paidAmount: 0,
    dueAmount: 15000,
    status: 'PENDING'
  };

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      declarations: [FeePaymentDialogComponent],
      imports: [ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { ledger: mockLedger } },
        { provide: LoginService, useValue: { hasPermission: () => true } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(FeePaymentDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set maxAmount from ledger dueAmount', () => {
    expect(component.maxAmount).toBe(15000);
  });

  it('should initialize amount to dueAmount', () => {
    expect(component.paymentForm.get('amount')?.value).toBe(15000);
  });

  it('should initialize paymentMode to ONLINE', () => {
    expect(component.paymentForm.get('paymentMode')?.value).toBe('ONLINE');
  });

  it('should require amount', () => {
    component.paymentForm.get('amount')?.setValue(null);
    expect(component.paymentForm.get('amount')?.hasError('required')).toBeTrue();
  });

  it('should not allow amount less than 1', () => {
    component.paymentForm.get('amount')?.setValue(0);
    expect(component.paymentForm.get('amount')?.hasError('min')).toBeTrue();
  });

  it('should not allow amount greater than dueAmount', () => {
    component.paymentForm.get('amount')?.setValue(20000);
    expect(component.paymentForm.get('amount')?.hasError('max')).toBeTrue();
  });

  it('should refuse more than 2 decimals and move the slider value with typing', () => {
    component.paymentForm.get('amount')?.setValue(10.555);
    expect(component.paymentForm.get('amount')?.hasError('pattern')).toBeTrue();
    component.paymentForm.get('amount')?.setValue(2500);
    expect(component.paymentForm.valid).toBeTrue();
  });

  it('should require offlineMethod when paymentMode is OFFLINE', () => {
    component.paymentForm.get('paymentMode')?.setValue('OFFLINE');
    component.paymentForm.get('offlineMethod')?.setValue('');
    expect(component.paymentForm.get('offlineMethod')?.hasError('required')).toBeTrue();
  });
});

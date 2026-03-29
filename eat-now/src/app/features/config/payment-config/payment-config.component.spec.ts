import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentConfigComponent } from './payment-config.component';
import { PaymentService } from '../../../shared/services/payment.service';
import { ApiService } from '../../../common-library/services/api.service';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

describe('PaymentConfigComponent', () => {
  let component: PaymentConfigComponent;
  let fixture: ComponentFixture<PaymentConfigComponent>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', [
      'getPaymentGateway', 'verifyRazorpayKeys', 'savePaymentGateway', 'updatePaymentGateway'
    ]);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);

    paymentServiceSpy.getPaymentGateway.and.returnValue(of({ success: true, data: { id: 'db1', keyId: 'rzp_key', keySecret: 'secret', active: true }, message: '' }));
    paymentServiceSpy.verifyRazorpayKeys.and.returnValue(of({ success: true, data: true, message: 'Verified' }));
    paymentServiceSpy.savePaymentGateway.and.returnValue(of({ success: true, data: null, message: 'Saved' }));
    paymentServiceSpy.updatePaymentGateway.and.returnValue(of({ success: true, data: null, message: 'Updated' }));

    await TestBed.configureTestingModule({
      declarations: [PaymentConfigComponent],
      imports: [FormsModule, NoopAnimationsModule, MatCardModule, MatSlideToggleModule, MatFormFieldModule, MatInputModule],
      providers: [
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have 2 gateways defined', () => {
    expect(component.gateways.length).toBe(2);
  });

  it('should have Razorpay as first gateway', () => {
    expect(component.gateways[0].id).toBe('razorpay');
    expect(component.gateways[0].name).toBe('Razorpay');
  });

  it('should have Stripe as second gateway', () => {
    expect(component.gateways[1].id).toBe('stripe');
    expect(component.gateways[1].name).toBe('Stripe');
  });

  it('should use local assets for logos', () => {
    expect(component.gateways[0].logo).toContain('assets/Images/razorpay-logo.svg');
    expect(component.gateways[1].logo).toContain('assets/Images/stripe-logo.svg');
  });

  it('should not have selectedGateway initially', () => {
    expect(component.selectedGateway).toBeNull();
  });

  it('should set selectedGateway and call API on connect()', () => {
    component.connect(component.gateways[0]);
    expect(component.selectedGateway).toBeTruthy();
    expect(component.selectedGateway.id).toBe('razorpay');
    expect(paymentServiceSpy.getPaymentGateway).toHaveBeenCalledWith('RAZORPAY');
  });

  it('should populate keyId and keySecret from API on connect()', () => {
    component.connect(component.gateways[0]);
    expect(component.selectedGateway.keyId).toBe('rzp_key');
    expect(component.selectedGateway.keySecret).toBe('secret');
    expect(component.isVerified).toBeTrue();
  });

  it('should toggle showSecret', () => {
    expect(component.showSecret).toBeFalse();
    component.toggleSecret();
    expect(component.showSecret).toBeTrue();
    component.toggleSecret();
    expect(component.showSecret).toBeFalse();
  });

  it('should show snackBar when verifying without keys', () => {
    component.selectedGateway = { id: 'razorpay', keyId: '', keySecret: '' };
    component.verifyRazorpay();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Please enter both Key ID and Secret Key', 'ERROR');
  });

  it('should call verifyRazorpayKeys with keys and set isVerified true on success', () => {
    component.selectedGateway = { id: 'razorpay', keyId: 'rzp_test', keySecret: 'sec' };
    component.verifyRazorpay();
    expect(paymentServiceSpy.verifyRazorpayKeys).toHaveBeenCalledWith('rzp_test', 'sec');
    expect(component.isVerified).toBeTrue();
  });

  it('should warn when saving razorpay without verification', () => {
    component.selectedGateway = { id: 'razorpay', keyId: 'k', keySecret: 's', dbId: null };
    component.isVerified = false;
    component.saveConfig();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Please verify your credentials before saving', 'WARN');
  });

  it('should call savePaymentGateway when no dbId on saveConfig()', () => {
    component.selectedGateway = { id: 'stripe', keyId: 'pk_test', keySecret: 'sk', dbId: null };
    component.isVerified = false;
    component.saveConfig();
    expect(paymentServiceSpy.savePaymentGateway).toHaveBeenCalledWith('STRIPE', 'pk_test', 'sk');
  });

  it('should call updatePaymentGateway when dbId exists on saveConfig()', () => {
    component.selectedGateway = { id: 'razorpay', keyId: 'rzp_key', keySecret: 'sec', dbId: 'db1' };
    component.isVerified = true;
    component.saveConfig();
    expect(paymentServiceSpy.updatePaymentGateway).toHaveBeenCalled();
  });
});

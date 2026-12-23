import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentConfigComponent } from './payment-config.component';
import { PaymentService } from '../../../shared/services/payment.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { LoginService } from '../../../auth/login.service';

describe('PaymentConfigComponent', () => {
  let component: PaymentConfigComponent;
  let fixture: ComponentFixture<PaymentConfigComponent>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  const savedConfig = { id: 'db1', gateway: 'RAZORPAY', keyId: 'rzp_test_key', active: true, keySecretConfigured: true };

  beforeEach(async () => {
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', [
      'getPaymentGateway', 'verifyRazorpayKeys', 'savePaymentGateway', 'updatePaymentGateway'
    ]);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    paymentServiceSpy.getPaymentGateway.and.returnValue(of({ success: true, status: 200, data: savedConfig, message: '' }));
    paymentServiceSpy.verifyRazorpayKeys.and.returnValue(of({ success: true, status: 200, data: true, message: 'Verified' }));
    paymentServiceSpy.savePaymentGateway.and.returnValue(of({ success: true, status: 200, data: { ...savedConfig, newWebhookSecret: 'whsec_once' }, message: 'Saved' }));
    paymentServiceSpy.updatePaymentGateway.and.returnValue(of({ success: true, status: 200, data: { ...savedConfig, active: false }, message: 'Updated' }));

    await TestBed.configureTestingModule({
      declarations: [PaymentConfigComponent],
      imports: [FormsModule, NoopAnimationsModule, MatCardModule, MatSlideToggleModule, MatFormFieldModule, MatInputModule],
      providers: [
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: LoginService, useValue: { getUserRoles: () => ['SUPER_ADMIN'] } }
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

  it('should expose Razorpay as the only gateway with a local logo', () => {
    expect(component.gateway.id).toBe('razorpay');
    expect(component.gateway.name).toBe('Razorpay');
    expect(component.gateway.logo).toContain('assets/Images/razorpay-logo.svg');
  });

  it('should set breadcrumbs and load the RAZORPAY config on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(paymentServiceSpy.getPaymentGateway).toHaveBeenCalledWith('RAZORPAY');
    expect(component.config?.id).toBe('db1');
    expect(component.connected).toBeTrue();
    expect(component.isLoadingConfig).toBeFalse();
  });

  it('should treat a load error as "not configured"', () => {
    paymentServiceSpy.getPaymentGateway.and.returnValue(throwError(() => new Error('Gateway config not found')));
    component.loadConfig();
    expect(component.config).toBeNull();
    expect(component.connected).toBeFalse();
    expect(component.isLoadingConfig).toBeFalse();
  });

  it('should open the form prefilled with the saved keyId and an empty secret on connect()', () => {
    component.keySecret = 'leftover';
    component.connect();
    expect(component.showForm).toBeTrue();
    expect(component.keyId).toBe('rzp_test_key');
    expect(component.keySecret).toBe('');
    expect(component.paymentGatewayEnabled).toBeTrue();
  });

  it('should clear the secret and hide the form on closeForm()', () => {
    component.connect();
    component.keySecret = 'abc';
    component.closeForm();
    expect(component.showForm).toBeFalse();
    expect(component.keySecret).toBe('');
  });

  it('should toggle showSecret', () => {
    expect(component.showSecret).toBeFalse();
    component.toggleSecret();
    expect(component.showSecret).toBeTrue();
    component.toggleSecret();
    expect(component.showSecret).toBeFalse();
  });

  it('should warn when saving without a Key ID', () => {
    component.keyId = '  ';
    component.saveConfig();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Please enter the Razorpay Key ID', 'WARN');
    expect(paymentServiceSpy.savePaymentGateway).not.toHaveBeenCalled();
    expect(paymentServiceSpy.updatePaymentGateway).not.toHaveBeenCalled();
  });

  it('should warn when the Key ID has the wrong prefix', () => {
    component.keyId = 'pk_test_123';
    component.saveConfig();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Key ID must start with rzp_test_ or rzp_live_', 'WARN');
  });

  it('should require a secret when creating a new config', () => {
    component.config = null;
    component.keyId = 'rzp_test_new';
    component.keySecret = '';
    component.saveConfig();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Please enter the Razorpay Key Secret', 'WARN');
    expect(paymentServiceSpy.savePaymentGateway).not.toHaveBeenCalled();
  });

  it('should call savePaymentGateway when nothing is configured yet and keep the one-time webhook secret', () => {
    component.config = null;
    component.keyId = 'rzp_test_new';
    component.keySecret = 'sec';
    component.saveConfig();
    expect(paymentServiceSpy.savePaymentGateway).toHaveBeenCalledWith('RAZORPAY', 'rzp_test_new', 'sec');
    expect(component.newWebhookSecret).toBe('whsec_once');
    expect(component.showForm).toBeFalse();
    expect(component.isSaving).toBeFalse();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Razorpay configuration saved successfully', 'SUCCESS');
  });

  it('should call updatePaymentGateway with only changed fields when a config exists', () => {
    component.connect();
    component.keySecret = '';
    component.paymentGatewayEnabled = false;
    component.saveConfig();
    expect(paymentServiceSpy.updatePaymentGateway).toHaveBeenCalledWith('db1', {
      keyId: undefined,
      keySecret: undefined,
      active: false,
      rotateWebhookSecret: false
    });
    expect(component.config?.active).toBeFalse();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Razorpay configuration updated successfully', 'SUCCESS');
  });

  it('should reset isSaving when saving fails', () => {
    paymentServiceSpy.updatePaymentGateway.and.returnValue(throwError(() => new Error('Razorpay rejected these keys')));
    component.connect();
    component.saveConfig();
    expect(component.isSaving).toBeFalse();
    expect(component.showForm).toBeTrue();
  });

  it('should clear the one-time webhook secret on dismissWebhookSecret()', () => {
    component.newWebhookSecret = 'whsec_once';
    component.dismissWebhookSecret();
    expect(component.newWebhookSecret).toBeNull();
  });
});

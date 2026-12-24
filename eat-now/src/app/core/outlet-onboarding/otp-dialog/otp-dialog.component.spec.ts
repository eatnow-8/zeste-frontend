import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { OtpDialogComponent } from './otp-dialog.component';
import { SignupService } from '../../../shared/services/signup.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClientOnboardingService } from '../services/client-onboarding.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

describe('OtpDialogComponent', () => {
  let component: OtpDialogComponent;
  let fixture: ComponentFixture<OtpDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<OtpDialogComponent>>;
  let onboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['validateOtp', 'sendOtp']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    onboardingServiceSpy.validateOtp.and.returnValue(of({ success: true, message: 'Verified', data: null }));
    onboardingServiceSpy.sendOtp.and.returnValue(of({ success: true, message: 'OTP sent', data: null }));

    await TestBed.configureTestingModule({
      imports: [OtpDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { email: 'test@example.com', purpose: 'EMAIL_VERIFY' } },
        { provide: ClientOnboardingService, useValue: onboardingServiceSpy },
        { provide: SignupService, useValue: jasmine.createSpyObj('SignupService', ['sendOtp', 'validateOtp', 'apply']) },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OtpDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    if (component.timerInterval) clearInterval(component.timerInterval);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize OTP form with 6 digit controls', () => {
    for (let i = 0; i < 6; i++) {
      expect(component.otpForm.contains(`digit${i}`)).toBeTrue();
    }
  });

  it('should start timer at 60', () => {
    expect(component.timer).toBe(60);
  });

  it('should format timer as MM:SS', () => {
    component.timer = 65;
    expect(component.formattedTime).toBe('1:05');
    component.timer = 9;
    expect(component.formattedTime).toBe('0:09');
  });

  it('should detect incomplete form', () => {
    expect(component.isFormIncomplete).toBeTrue();
  });

  it('should detect complete form when all digits filled', () => {
    for (let i = 0; i < 6; i++) {
      component.otpForm.get(`digit${i}`)?.setValue(String(i));
    }
    expect(component.isFormIncomplete).toBeFalse();
  });

  it('should assemble OTP string from digits', () => {
    ['1','2','3','4','5','6'].forEach((v, i) => component.otpForm.get(`digit${i}`)?.setValue(v));
    expect(component.getOtp()).toBe('123456');
  });

  it('should call validateOtp and close dialog on success', () => {
    ['1','2','3','4','5','6'].forEach((v, i) => component.otpForm.get(`digit${i}`)?.setValue(v));
    component.verifyOtp();
    expect(onboardingServiceSpy.validateOtp).toHaveBeenCalledWith('test@example.com', '123456', 'EMAIL_VERIFY');
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ verified: true, message: 'Verified' });
  });

  it('should not call validateOtp if form invalid', () => {
    component.verifyOtp();
    expect(onboardingServiceSpy.validateOtp).not.toHaveBeenCalled();
  });

  it('should close dialog with "edit" on editEmail()', () => {
    component.editEmail();
    expect(dialogRefSpy.close).toHaveBeenCalledWith('edit');
  });

  it('should close dialog with false on close()', () => {
    component.close();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
  });

  it('should not resend OTP when timer > 0', () => {
    component.timer = 30;
    component.resendOtp();
    expect(onboardingServiceSpy.sendOtp).not.toHaveBeenCalled();
  });

  it('should resend OTP when timer is 0', () => {
    component.timer = 0;
    component.resendOtp();
    expect(onboardingServiceSpy.sendOtp).toHaveBeenCalled();
  });
});

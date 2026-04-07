import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { ChangePasswordComponent } from './change-password.component';
import { LoginService } from '../login.service';
import { ChangePasswordResponse } from '../models/auth.models';

describe('ChangePasswordComponent', () => {
  let component: ChangePasswordComponent;
  let fixture: ComponentFixture<ChangePasswordComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let routerSpy: jasmine.SpyObj<Router>;
  let loadingSubject: Subject<boolean>;

  const validFormValues = {
    tempPassword: 'temp123',
    newPassword: 'NewPass1@',
    confirmPassword: 'NewPass1@'
  };

  const mockSuccessResponse: ChangePasswordResponse = {
    success: true,
    message: 'Password changed successfully!',
    data: null,
    status: 200
  };

  beforeEach(async () => {
    loadingSubject = new Subject<boolean>();

    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'getUsername',
      'isUserLoggedIn',
      'getLoginPassword',
      'changePassword',
      'logout',
      'clearLoginPassword'
    ]);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    (loginServiceSpy as any).loading$ = loadingSubject.asObservable();
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.getUsername.and.returnValue('testuser');
    loginServiceSpy.getLoginPassword.and.returnValue('temp123');

    await TestBed.configureTestingModule({
      declarations: [ChangePasswordComponent],
      imports: [
        ReactiveFormsModule,
        NoopAnimationsModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    loadingSubject.complete();
  });

  // ─── Creation ────────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ────────────────────────────────────────────────────────────────

  it('should retrieve username from loginService on init', () => {
    expect(loginServiceSpy.getUsername).toHaveBeenCalled();
    expect(component.username).toBe('testuser');
  });

  it('should patch tempPassword field from loginService on init when login password exists', () => {
    expect(component.changePasswordForm.get('tempPassword')?.value).toBe('temp123');
  });

  it('should not patch tempPassword when loginService returns null', async () => {
    loginServiceSpy.getLoginPassword.and.returnValue(null);
    const freshFixture = TestBed.createComponent(ChangePasswordComponent);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();
    expect(freshComponent.changePasswordForm.get('tempPassword')?.value).toBeFalsy();
    freshFixture.destroy();
  });

  it('should navigate to /auth/login when user is not logged in on init', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);
    const freshFixture = TestBed.createComponent(ChangePasswordComponent);
    freshFixture.componentInstance;
    freshFixture.detectChanges();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
    freshFixture.destroy();
  });

  it('should update isLoading when loading$ emits', () => {
    loadingSubject.next(true);
    expect(component.isLoading).toBeTrue();

    loadingSubject.next(false);
    expect(component.isLoading).toBeFalse();
  });

  // ─── Form structure ──────────────────────────────────────────────────────────

  it('should initialize form with tempPassword, newPassword and confirmPassword controls', () => {
    expect(component.changePasswordForm.contains('tempPassword')).toBeTrue();
    expect(component.changePasswordForm.contains('newPassword')).toBeTrue();
    expect(component.changePasswordForm.contains('confirmPassword')).toBeTrue();
  });

  it('should expose form controls via the f getter', () => {
    expect(component.f['tempPassword']).toBeDefined();
    expect(component.f['newPassword']).toBeDefined();
    expect(component.f['confirmPassword']).toBeDefined();
  });

  // ─── Form validation ─────────────────────────────────────────────────────────

  it('should require tempPassword', () => {
    const ctrl = component.changePasswordForm.get('tempPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce minimum length of 4 on tempPassword', () => {
    const ctrl = component.changePasswordForm.get('tempPassword');
    ctrl?.setValue('abc');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('abcd');
    expect(ctrl?.hasError('minlength')).toBeFalse();
  });

  it('should require newPassword', () => {
    const ctrl = component.changePasswordForm.get('newPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce minimum length of 8 on newPassword', () => {
    const ctrl = component.changePasswordForm.get('newPassword');
    ctrl?.setValue('Ab1@123');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('Ab1@1234');
    expect(ctrl?.hasError('minlength')).toBeFalse();
  });

  it('should enforce password pattern on newPassword', () => {
    const ctrl = component.changePasswordForm.get('newPassword');
    // Missing uppercase
    ctrl?.setValue('password1@');
    expect(ctrl?.hasError('pattern')).toBeTrue();
    // Missing lowercase
    ctrl?.setValue('PASSWORD1@');
    expect(ctrl?.hasError('pattern')).toBeTrue();
    // Missing digit
    ctrl?.setValue('Password@!');
    expect(ctrl?.hasError('pattern')).toBeTrue();
    // Missing special char
    ctrl?.setValue('Password1A');
    expect(ctrl?.hasError('pattern')).toBeTrue();
    // Valid password
    ctrl?.setValue('Password1@');
    expect(ctrl?.hasError('pattern')).toBeFalse();
  });

  it('should require confirmPassword', () => {
    const ctrl = component.changePasswordForm.get('confirmPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should detect password mismatch using cross-field validator', () => {
    component.changePasswordForm.get('newPassword')?.setValue('Password1@');
    component.changePasswordForm.get('confirmPassword')?.setValue('DifferentPass1@');
    component.changePasswordForm.updateValueAndValidity();
    expect(component.changePasswordForm.hasError('mismatch')).toBeTrue();
  });

  it('should pass validation when passwords match', () => {
    component.changePasswordForm.get('newPassword')?.setValue('Password1@');
    component.changePasswordForm.get('confirmPassword')?.setValue('Password1@');
    component.changePasswordForm.updateValueAndValidity();
    expect(component.changePasswordForm.hasError('mismatch')).toBeFalsy();
  });

  it('should clear mismatch error on confirmPassword when passwords subsequently match', () => {
    component.changePasswordForm.get('newPassword')?.setValue('Password1@');
    component.changePasswordForm.get('confirmPassword')?.setValue('WrongPass1@');
    component.changePasswordForm.updateValueAndValidity();
    // Now fix the mismatch
    component.changePasswordForm.get('confirmPassword')?.setValue('Password1@');
    component.changePasswordForm.updateValueAndValidity();
    expect(component.changePasswordForm.get('confirmPassword')?.hasError('mismatch')).toBeFalsy();
  });

  it('passwordMatchValidator should return null when no values are provided', () => {
    const mockGroup = {
      get: (_name: string) => ({
        value: '',
        errors: null,
        hasError: () => false,
        setErrors: () => {}
      })
    } as unknown as FormGroup;
    const result = component.passwordMatchValidator(mockGroup);
    expect(result).toBeNull();
  });

  // ─── Password visibility toggles ─────────────────────────────────────────────

  it('should initialize all password visibility flags to true (hidden)', () => {
    expect(component.hideTempPassword).toBeTrue();
    expect(component.hideNewPassword).toBeTrue();
    expect(component.hideConfirmPassword).toBeTrue();
  });

  it('should toggle temp password visibility', () => {
    component.togglePasswordVisibility('temp');
    expect(component.hideTempPassword).toBeFalse();
    component.togglePasswordVisibility('temp');
    expect(component.hideTempPassword).toBeTrue();
  });

  it('should toggle new password visibility', () => {
    component.togglePasswordVisibility('new');
    expect(component.hideNewPassword).toBeFalse();
    component.togglePasswordVisibility('new');
    expect(component.hideNewPassword).toBeTrue();
  });

  it('should toggle confirm password visibility', () => {
    component.togglePasswordVisibility('confirm');
    expect(component.hideConfirmPassword).toBeFalse();
    component.togglePasswordVisibility('confirm');
    expect(component.hideConfirmPassword).toBeTrue();
  });

  // ─── onSubmit – invalid form ──────────────────────────────────────────────────

  it('should mark all fields as touched when form is invalid on submit', () => {
    component.changePasswordForm.get('tempPassword')?.setValue('');
    component.onSubmit();
    expect(component.changePasswordForm.get('tempPassword')?.touched).toBeTrue();
    expect(component.changePasswordForm.get('newPassword')?.touched).toBeTrue();
    expect(component.changePasswordForm.get('confirmPassword')?.touched).toBeTrue();
  });

  it('should not call changePassword when form is invalid', () => {
    component.changePasswordForm.get('tempPassword')?.setValue('');
    component.onSubmit();
    expect(loginServiceSpy.changePassword).not.toHaveBeenCalled();
  });

  // ─── onSubmit – success path ──────────────────────────────────────────────────

  it('should call loginService.changePassword with correct arguments on valid form submission', () => {
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(loginServiceSpy.changePassword).toHaveBeenCalledWith('temp123', 'NewPass1@');
  });

  it('should show snackBar with success message on successful password change', () => {
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Password changed successfully!',
      'Close',
      jasmine.objectContaining({ duration: 3000 })
    );
  });

  it('should call clearLoginPassword after successful password change', () => {
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(loginServiceSpy.clearLoginPassword).toHaveBeenCalled();
  });

  it('should navigate to /core/dashboard after successful password change', () => {
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should reset form after successful password change', () => {
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(component.changePasswordForm.get('tempPassword')?.value).toBeNull();
  });

  it('should use default success message when response message is absent', () => {
    const responseNoMessage: ChangePasswordResponse = { success: true, message: '', data: null, status: 200 };
    loginServiceSpy.changePassword.and.returnValue(of(responseNoMessage));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Password changed successfully!',
      'Close',
      jasmine.any(Object)
    );
  });

  // ─── onSubmit – failure path ──────────────────────────────────────────────────

  it('should set errorMessage when response.success is false', () => {
    const failResponse: ChangePasswordResponse = {
      success: false,
      message: 'Old password is incorrect.',
      data: null,
      status: 400
    };
    loginServiceSpy.changePassword.and.returnValue(of(failResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(component.errorMessage).toBe('Old password is incorrect.');
  });

  it('should set default errorMessage when response.success is false with no message', () => {
    const failResponse: ChangePasswordResponse = { success: false, message: '', data: null, status: 400 };
    loginServiceSpy.changePassword.and.returnValue(of(failResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(component.errorMessage).toBe('Failed to change password.');
  });

  it('should set errorMessage from error object on HTTP error', () => {
    loginServiceSpy.changePassword.and.returnValue(throwError(() => new Error('Network error')));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(component.errorMessage).toBe('Network error');
  });

  it('should clear previous success and error messages before submitting', () => {
    component.successMessage = 'Previous success';
    component.errorMessage = 'Previous error';
    loginServiceSpy.changePassword.and.returnValue(of(mockSuccessResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    // After submit, successMessage is set by handleSuccess, but errorMessage cleared
    expect(component.errorMessage).toBeNull();
  });

  it('should auto-clear errorMessage after 5 seconds', fakeAsync(() => {
    const failResponse: ChangePasswordResponse = { success: false, message: 'Error!', data: null, status: 400 };
    loginServiceSpy.changePassword.and.returnValue(of(failResponse));
    component.changePasswordForm.setValue(validFormValues);
    component.onSubmit();
    expect(component.errorMessage).toBe('Error!');
    tick(5000);
    expect(component.errorMessage).toBeNull();
  }));

  // ─── goToLogin ───────────────────────────────────────────────────────────────

  it('should call loginService.logout when goToLogin() is called', () => {
    component.goToLogin();
    expect(loginServiceSpy.logout).toHaveBeenCalled();
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────────────────

  it('should complete the destroy$ subject on destroy', () => {
    const destroyNext = spyOn((component as any).destroy$, 'next').and.callThrough();
    const destroyComplete = spyOn((component as any).destroy$, 'complete').and.callThrough();
    component.ngOnDestroy();
    expect(destroyNext).toHaveBeenCalled();
    expect(destroyComplete).toHaveBeenCalled();
  });

  it('should unsubscribe from loading$ on destroy to prevent memory leaks', () => {
    component.ngOnDestroy();
    // Emitting after destroy should not update isLoading
    component.isLoading = false;
    loadingSubject.next(true);
    expect(component.isLoading).toBeFalse();
  });
});

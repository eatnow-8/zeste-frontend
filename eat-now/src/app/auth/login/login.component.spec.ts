import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { LoginComponent } from './login.component';
import { LoginService } from '../login.service';
import { ApiResponse, ChangePasswordResponse, LoginResponse } from '../models/auth.models';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let loadingSubject: Subject<boolean>;

  const validLoginForm = { username: 'testuser', password: 'pass1234' };

  const successResponse: LoginResponse = {
    success: true,
    message: 'Login successful!',
    status: 200,
    data: { token: 'mock-token', forcePasswordChange: false, roles: ['ROLE_ADMIN'] }
  };

  const forceChangeResponse: LoginResponse = {
    success: true,
    message: 'Login successful!',
    status: 200,
    data: { token: 'mock-token', forcePasswordChange: true, roles: [] }
  };

  const forgotOk: ApiResponse<null> = { success: true, message: '', status: 200, data: null };
  const resetOk: ChangePasswordResponse = { success: true, message: 'Password changed', status: 200, data: null };
  const validResetValue = { tempPassword: 'temp123', newPassword: 'NewPass1234', confirmPassword: 'NewPass1234' };

  beforeEach(async () => {
    loadingSubject = new Subject<boolean>();

    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'login',
      'forgotPassword',
      'resetPassword',
      'isUserLoggedIn',
      'isPasswordChangeRequired',
      'hasRole',
      'clearPasswordChangeFlag'
    ]);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    (loginServiceSpy as any).loading$ = loadingSubject.asObservable();
    loginServiceSpy.isUserLoggedIn.and.returnValue(false);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);
    loginServiceSpy.hasRole.and.returnValue(false);

    await TestBed.configureTestingModule({
      declarations: [LoginComponent],
      imports: [
        ReactiveFormsModule,
        NoopAnimationsModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule
      ],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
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

  it('should default currentMode to login on init', () => {
    expect(component.currentMode).toBe('login');
  });

  it('should update isLoading when loading$ emits', () => {
    loadingSubject.next(true);
    expect(component.isLoading).toBeTrue();
    loadingSubject.next(false);
    expect(component.isLoading).toBeFalse();
  });

  it('should navigate after login when already logged in on init', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);
    loginServiceSpy.hasRole.and.returnValue(false);
    const freshFixture = TestBed.createComponent(LoginComponent);
    freshFixture.detectChanges();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
    freshFixture.destroy();
  });

  it('should redirect to change-password on init when password change is required', () => {
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(true);
    const freshFixture = TestBed.createComponent(LoginComponent);
    freshFixture.detectChanges();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
    freshFixture.destroy();
  });

  // ─── Form structure ──────────────────────────────────────────────────────────

  it('should initialize loginForm with username and password controls', () => {
    expect(component.loginForm.contains('username')).toBeTrue();
    expect(component.loginForm.contains('password')).toBeTrue();
  });

  it('should initialize forgotForm with username control', () => {
    expect(component.forgotForm.contains('username')).toBeTrue();
  });

  it('should initialize resetForm with tempPassword, newPassword and confirmPassword controls', () => {
    expect(component.resetForm.contains('tempPassword')).toBeTrue();
    expect(component.resetForm.contains('newPassword')).toBeTrue();
    expect(component.resetForm.contains('confirmPassword')).toBeTrue();
  });

  it('should expose loginForm controls via the f getter', () => {
    expect(component.f['username']).toBeDefined();
    expect(component.f['password']).toBeDefined();
  });

  it('should expose forgotForm controls via the forgotF getter', () => {
    expect(component.forgotF['username']).toBeDefined();
  });

  it('should expose resetForm controls via the resetF getter', () => {
    expect(component.resetF['tempPassword']).toBeDefined();
    expect(component.resetF['newPassword']).toBeDefined();
    expect(component.resetF['confirmPassword']).toBeDefined();
  });

  // ─── Login form validation ────────────────────────────────────────────────────

  it('should require username', () => {
    const ctrl = component.loginForm.get('username');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce minimum length of 3 on username', () => {
    const ctrl = component.loginForm.get('username');
    ctrl?.setValue('ab');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('abc');
    expect(ctrl?.hasError('minlength')).toBeFalse();
  });

  it('should require password', () => {
    const ctrl = component.loginForm.get('password');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce minimum length of 4 on password', () => {
    const ctrl = component.loginForm.get('password');
    ctrl?.setValue('abc');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('abcd');
    expect(ctrl?.hasError('minlength')).toBeFalse();
  });

  // ─── Forgot form validation ───────────────────────────────────────────────────

  it('should require username in forgotForm', () => {
    const ctrl = component.forgotForm.get('username');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce minimum length of 3 on username in forgotForm', () => {
    const ctrl = component.forgotForm.get('username');
    ctrl?.setValue('ab');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('user@example.com');
    expect(ctrl?.valid).toBeTrue();
  });

  // ─── Reset form validation ────────────────────────────────────────────────────

  it('should require tempPassword in resetForm', () => {
    const ctrl = component.resetForm.get('tempPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should enforce the 10-72 char letters+digits policy on newPassword in resetForm', () => {
    const ctrl = component.resetForm.get('newPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
    ctrl?.setValue('Abc123456');
    expect(ctrl?.hasError('minlength')).toBeTrue();
    ctrl?.setValue('abcdefghijk');
    expect(ctrl?.hasError('pattern')).toBeTrue();
    ctrl?.setValue('a1'.repeat(37));
    expect(ctrl?.hasError('maxlength')).toBeTrue();
    ctrl?.setValue('NewPass1234');
    expect(ctrl?.valid).toBeTrue();
  });

  it('should detect password mismatch in resetForm', () => {
    component.resetForm.get('newPassword')?.setValue('NewPass1');
    component.resetForm.get('confirmPassword')?.setValue('Different1');
    component.resetForm.updateValueAndValidity();
    expect(component.resetForm.hasError('mismatch')).toBeTrue();
  });

  it('should pass resetForm cross-field validation when passwords match', () => {
    component.resetForm.get('newPassword')?.setValue('NewPass1');
    component.resetForm.get('confirmPassword')?.setValue('NewPass1');
    component.resetForm.updateValueAndValidity();
    expect(component.resetForm.hasError('mismatch')).toBeFalsy();
  });

  it('passwordMatchValidator should return null when passwords match', () => {
    const mockGroup = {
      get: (field: string) => ({ value: field === 'newPassword' ? 'same' : 'same' })
    } as unknown as FormGroup;
    expect(component.passwordMatchValidator(mockGroup)).toBeNull();
  });

  it('passwordMatchValidator should return mismatch error when passwords differ', () => {
    const mockGroup = {
      get: (field: string) => ({ value: field === 'newPassword' ? 'aaa' : 'bbb' })
    } as unknown as FormGroup;
    expect(component.passwordMatchValidator(mockGroup)).toEqual({ mismatch: true });
  });

  // ─── Password visibility toggles ─────────────────────────────────────────────

  it('should initialize hide flags to true', () => {
    expect(component.hide).toBeTrue();
    expect(component.hideNew).toBeTrue();
    expect(component.hideConfirm).toBeTrue();
  });

  it('should toggle main password visibility via togglePassword("hide")', () => {
    component.togglePassword('hide');
    expect(component.hide).toBeFalse();
    component.togglePassword('hide');
    expect(component.hide).toBeTrue();
  });

  it('should toggle new password visibility via togglePassword("hideNew")', () => {
    component.togglePassword('hideNew');
    expect(component.hideNew).toBeFalse();
  });

  it('should toggle confirm password visibility via togglePassword("hideConfirm")', () => {
    component.togglePassword('hideConfirm');
    expect(component.hideConfirm).toBeFalse();
  });

  it('should toggle main password visibility when togglePassword called with default field', () => {
    component.togglePassword();
    expect(component.hide).toBeFalse();
  });

  // ─── setMode ─────────────────────────────────────────────────────────────────

  it('should set currentMode to forgot when setMode("forgot") is called', () => {
    component.setMode('forgot');
    expect(component.currentMode).toBe('forgot');
  });

  it('should set currentMode to reset when setMode("reset") is called', () => {
    component.setMode('reset');
    expect(component.currentMode).toBe('reset');
  });

  it('should set currentMode back to login when setMode("login") is called', () => {
    component.setMode('forgot');
    component.setMode('login');
    expect(component.currentMode).toBe('login');
  });

  it('should clear messages when setMode is called', () => {
    component.successMessage = 'old success';
    component.errorMessage = 'old error';
    component.setMode('forgot');
    expect(component.successMessage).toBeNull();
    expect(component.errorMessage).toBeNull();
  });

  // ─── onForgotPassword ────────────────────────────────────────────────────────

  it('should switch mode to forgot on onForgotPassword()', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'preventDefault');
    component.onForgotPassword(event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(component.currentMode).toBe('forgot');
  });

  // ─── onSubmit (login) ────────────────────────────────────────────────────────

  it('should mark all loginForm fields touched when form is invalid on submit', () => {
    component.loginForm.get('username')?.setValue('');
    component.onSubmit();
    expect(component.loginForm.get('username')?.touched).toBeTrue();
    expect(component.loginForm.get('password')?.touched).toBeTrue();
  });

  it('should not call loginService.login when loginForm is invalid', () => {
    component.loginForm.get('username')?.setValue('');
    component.onSubmit();
    expect(loginServiceSpy.login).not.toHaveBeenCalled();
  });

  it('should call loginService.login with correct credentials on valid submit', () => {
    loginServiceSpy.login.and.returnValue(of(successResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(loginServiceSpy.login).toHaveBeenCalledWith('testuser', 'pass1234');
  });

  it('should navigate to /core/dashboard on successful login for non-tenant user', () => {
    loginServiceSpy.login.and.returnValue(of(successResponse));
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);
    loginServiceSpy.hasRole.and.returnValue(false);
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/dashboard']);
  });

  it('should navigate to /core/tenant/home on successful login for TENANT role', () => {
    loginServiceSpy.login.and.returnValue(of(successResponse));
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);
    loginServiceSpy.hasRole.and.callFake((role: string) => role === 'TENANT');
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/tenant/home']);
  });

  it('should navigate to /core/tenant/home on successful login for ROLE_TENANT role', () => {
    loginServiceSpy.login.and.returnValue(of(successResponse));
    loginServiceSpy.isPasswordChangeRequired.and.returnValue(false);
    loginServiceSpy.hasRole.and.callFake((role: string) => role === 'ROLE_TENANT');
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/tenant/home']);
  });

  it('should navigate to /auth/change-password after login when forcePasswordChange is true', fakeAsync(() => {
    loginServiceSpy.login.and.returnValue(of(forceChangeResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    tick(1000);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/change-password']);
  }));

  it('should set successMessage to prompt on forcePasswordChange', () => {
    loginServiceSpy.login.and.returnValue(of(forceChangeResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(component.successMessage).toBe('Please update your password.');
  });

  it('should set errorMessage when login response success is false', () => {
    const failResponse: LoginResponse = {
      success: false,
      message: 'Invalid credentials.',
      status: 401,
      data: { token: '', forcePasswordChange: false, roles: [] }
    };
    loginServiceSpy.login.and.returnValue(of(failResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(component.errorMessage).toBe('Invalid credentials.');
  });

  it('should use default errorMessage when login response has no message', () => {
    const failResponse: LoginResponse = {
      success: false,
      message: '',
      status: 401,
      data: { token: '', forcePasswordChange: false, roles: [] }
    };
    loginServiceSpy.login.and.returnValue(of(failResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(component.errorMessage).toBe('Login failed. Please try again.');
  });

  it('should set errorMessage from error object on HTTP error during login', () => {
    loginServiceSpy.login.and.returnValue(throwError(() => new Error('Server error')));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(component.errorMessage).toBe('Server error');
  });

  it('should auto-clear errorMessage after 5 seconds on login failure', fakeAsync(() => {
    const failResponse: LoginResponse = {
      success: false,
      message: 'Bad creds',
      status: 401,
      data: { token: '', forcePasswordChange: false, roles: [] }
    };
    loginServiceSpy.login.and.returnValue(of(failResponse));
    component.loginForm.setValue(validLoginForm);
    component.onSubmit();
    expect(component.errorMessage).toBe('Bad creds');
    const markForCheck = spyOn((component as any).cdr, 'markForCheck');
    tick(7999);
    expect(component.errorMessage).toBe('Bad creds');
    tick(1);
    expect(component.errorMessage).toBeNull();
    expect(markForCheck).toHaveBeenCalled();
  }));

  // ─── onForgotSubmit ──────────────────────────────────────────────────────────

  it('should mark forgotForm fields touched when forgotForm is invalid on submit', () => {
    component.forgotForm.get('username')?.setValue('');
    component.onForgotSubmit();
    expect(component.forgotForm.get('username')?.touched).toBeTrue();
  });

  it('should not call loginService.forgotPassword when forgotForm is invalid', () => {
    component.forgotForm.get('username')?.setValue('ab');
    component.onForgotSubmit();
    expect(loginServiceSpy.forgotPassword).not.toHaveBeenCalled();
  });

  it('should call loginService.forgotPassword with the username on valid submit', () => {
    loginServiceSpy.forgotPassword.and.returnValue(of(forgotOk));
    component.forgotForm.get('username')?.setValue('user@example.com');
    component.onForgotSubmit();
    expect(loginServiceSpy.forgotPassword).toHaveBeenCalledWith('user@example.com');
  });

  it('should switch mode to reset and remember the trimmed username after forgot password submit', () => {
    loginServiceSpy.forgotPassword.and.returnValue(of(forgotOk));
    component.forgotForm.get('username')?.setValue(' user@example.com ');
    component.onForgotSubmit();
    expect(component.currentMode).toBe('reset');
    expect(component.resetUsername).toBe('user@example.com');
  });

  it('should set a generic successMessage after forgot password submit', () => {
    loginServiceSpy.forgotPassword.and.returnValue(of(forgotOk));
    component.forgotForm.get('username')?.setValue('user@example.com');
    component.onForgotSubmit();
    expect(component.successMessage).toBe(
      'If the account exists, a temporary password (valid 15 minutes) has been sent to its registered email.'
    );
  });

  it('should set errorMessage on forgotPassword service error', () => {
    loginServiceSpy.forgotPassword.and.returnValue(throwError(() => new Error('Too many requests')));
    component.forgotForm.get('username')?.setValue('user@example.com');
    component.onForgotSubmit();
    expect(component.errorMessage).toBe('Too many requests');
    expect(component.currentMode).toBe('login');
  });

  // ─── onResetSubmit ────────────────────────────────────────────────────────────

  it('should mark resetForm fields touched when resetForm is invalid on submit', () => {
    component.resetForm.get('tempPassword')?.setValue('');
    component.onResetSubmit();
    expect(component.resetForm.get('tempPassword')?.touched).toBeTrue();
  });

  it('should not call loginService.resetPassword when resetForm is invalid', () => {
    component.resetForm.get('tempPassword')?.setValue('');
    component.onResetSubmit();
    expect(loginServiceSpy.resetPassword).not.toHaveBeenCalled();
  });

  it('should go back to forgot mode when no username was captured', () => {
    component.resetUsername = null;
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(loginServiceSpy.resetPassword).not.toHaveBeenCalled();
    expect(component.currentMode).toBe('forgot');
  });

  it('should call loginService.resetPassword with username, temp and new password on valid submit', () => {
    loginServiceSpy.resetPassword.and.returnValue(of(resetOk));
    component.resetUsername = 'user@example.com';
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(loginServiceSpy.resetPassword).toHaveBeenCalledWith({
      username: 'user@example.com',
      tempPassword: 'temp123',
      newPassword: 'NewPass1234'
    });
  });

  it('should switch mode to login and reset all forms after successful password reset', () => {
    loginServiceSpy.resetPassword.and.returnValue(of(resetOk));
    component.resetUsername = 'user@example.com';
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(component.currentMode).toBe('login');
    expect(component.loginForm.get('username')?.value).toBeNull();
    expect(component.forgotForm.get('username')?.value).toBeNull();
    expect(component.resetForm.get('tempPassword')?.value).toBeNull();
  });

  it('should set successMessage after successful password reset', () => {
    loginServiceSpy.resetPassword.and.returnValue(of(resetOk));
    component.resetUsername = 'user@example.com';
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(component.successMessage).toBe(
      'Password updated successfully. Please login with your new password.'
    );
  });

  it('should call clearPasswordChangeFlag after successful password reset', () => {
    loginServiceSpy.resetPassword.and.returnValue(of(resetOk));
    component.resetUsername = 'user@example.com';
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(loginServiceSpy.clearPasswordChangeFlag).toHaveBeenCalled();
  });

  it('should set errorMessage on resetPassword service error', () => {
    loginServiceSpy.resetPassword.and.returnValue(throwError(() => new Error('Reset failed')));
    component.resetUsername = 'user@example.com';
    component.resetForm.setValue(validResetValue);
    component.onResetSubmit();
    expect(component.errorMessage).toBe('Reset failed');
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────────────────

  it('should complete the destroy$ subject on ngOnDestroy', () => {
    const destroyNext = spyOn((component as any).destroy$, 'next').and.callThrough();
    const destroyComplete = spyOn((component as any).destroy$, 'complete').and.callThrough();
    component.ngOnDestroy();
    expect(destroyNext).toHaveBeenCalled();
    expect(destroyComplete).toHaveBeenCalled();
  });

  it('should unsubscribe from loading$ on destroy to prevent memory leaks', () => {
    component.ngOnDestroy();
    component.isLoading = false;
    loadingSubject.next(true);
    expect(component.isLoading).toBeFalse();
  });

  // ─── App metadata ─────────────────────────────────────────────────────────────

  it('should expose appVersion as a readonly property', () => {
    expect(component.appVersion).toBeDefined();
    expect(typeof component.appVersion).toBe('string');
  });

  it('should expose envName as a readonly property', () => {
    expect(component.envName).toBeDefined();
    expect(typeof component.envName).toBe('string');
  });

  it('asks for the two-factor code, then sends it', () => {
    loginServiceSpy.login.and.returnValue(of({ success: true, data: { mfaRequired: true } } as any));
    component.loginForm.setValue({ username: 'a@b.com', password: 'secret' });
    component.onSubmit();
    expect(component.mfaStep).toBeTrue();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    component.otp = ' 123456 ';
    component.onSubmit();
    expect(loginServiceSpy.login).toHaveBeenCalledWith('a@b.com', 'secret', '123456');
    component.loginForm.patchValue({ username: 'other@b.com' });
    expect(component.mfaStep).toBeFalse();
  });
});

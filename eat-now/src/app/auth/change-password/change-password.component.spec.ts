import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { ChangePasswordComponent } from './change-password.component';
import { LoginService } from '../login.service';
import { of, Subject } from 'rxjs';

describe('ChangePasswordComponent', () => {
  let component: ChangePasswordComponent;
  let fixture: ComponentFixture<ChangePasswordComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  const loadingSubject = new Subject<boolean>();

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', [
      'getUsername', 'isUserLoggedIn', 'getLoginPassword',
      'changePassword', 'logout', 'clearLoginPassword'
    ]);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    (loginServiceSpy as any).loading$ = loadingSubject.asObservable();
    loginServiceSpy.isUserLoggedIn.and.returnValue(true);
    loginServiceSpy.getUsername.and.returnValue('testuser');
    loginServiceSpy.getLoginPassword.and.returnValue('temp123');

    await TestBed.configureTestingModule({
      declarations: [ChangePasswordComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule,
        NoopAnimationsModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with tempPassword, newPassword and confirmPassword controls', () => {
    expect(component.changePasswordForm.contains('tempPassword')).toBeTrue();
    expect(component.changePasswordForm.contains('newPassword')).toBeTrue();
    expect(component.changePasswordForm.contains('confirmPassword')).toBeTrue();
  });

  it('should patch temp password from loginService on init', () => {
    expect(component.changePasswordForm.get('tempPassword')?.value).toBe('temp123');
  });

  it('should require tempPassword with min length 4', () => {
    const ctrl = component.changePasswordForm.get('tempPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
    ctrl?.setValue('abc');
    expect(ctrl?.hasError('minlength')).toBeTrue();
  });

  it('should require newPassword with min length 8', () => {
    const ctrl = component.changePasswordForm.get('newPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
    ctrl?.setValue('Ab1@123');
    expect(ctrl?.hasError('minlength')).toBeTrue();
  });

  it('should require confirmPassword', () => {
    const ctrl = component.changePasswordForm.get('confirmPassword');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBeTrue();
  });

  it('should detect password mismatch', () => {
    component.changePasswordForm.get('newPassword')?.setValue('Password1@');
    component.changePasswordForm.get('confirmPassword')?.setValue('Mismatch1@');
    expect(component.changePasswordForm.hasError('mismatch')).toBeTrue();
  });

  it('should not detect mismatch when passwords match', () => {
    component.changePasswordForm.get('newPassword')?.setValue('Password1@');
    component.changePasswordForm.get('confirmPassword')?.setValue('Password1@');
    expect(component.changePasswordForm.hasError('mismatch')).toBeFalsy();
  });

  it('should toggle temp password visibility', () => {
    expect(component.hideTempPassword).toBeTrue();
    component.togglePasswordVisibility('temp');
    expect(component.hideTempPassword).toBeFalse();
    component.togglePasswordVisibility('temp');
    expect(component.hideTempPassword).toBeTrue();
  });

  it('should toggle new password visibility', () => {
    expect(component.hideNewPassword).toBeTrue();
    component.togglePasswordVisibility('new');
    expect(component.hideNewPassword).toBeFalse();
  });

  it('should toggle confirm password visibility', () => {
    expect(component.hideConfirmPassword).toBeTrue();
    component.togglePasswordVisibility('confirm');
    expect(component.hideConfirmPassword).toBeFalse();
  });

  it('should not call changePassword when form is invalid', () => {
    component.changePasswordForm.get('tempPassword')?.setValue('');
    component.onSubmit();
    expect(loginServiceSpy.changePassword).not.toHaveBeenCalled();
  });

  it('should call loginService.changePassword when form is valid', () => {
    loginServiceSpy.changePassword.and.returnValue(of({ success: true, message: 'OK', data: null, status: 200 }));
    component.changePasswordForm.setValue({
      tempPassword: 'temp123',
      newPassword: 'NewPass1@',
      confirmPassword: 'NewPass1@'
    });
    component.onSubmit();
    expect(loginServiceSpy.changePassword).toHaveBeenCalledWith('temp123', 'NewPass1@');
  });

  it('should call loginService.logout on goToLogin()', () => {
    component.goToLogin();
    expect(loginServiceSpy.logout).toHaveBeenCalled();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserProfileComponent } from './user-profile.component';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { UamService } from '../../uam/services/uam.service';
import { LoginService } from '../../auth/login.service';
import { ApiService } from '../../common-library/services/api.service';
import { of, throwError } from 'rxjs';
import { FileService } from '../../shared/services/file.service';
import { ChangePasswordResponse } from '../../auth/models/auth.models';

describe('UserProfileComponent', () => {
  let component: UserProfileComponent;
  let fixture: ComponentFixture<UserProfileComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUsername', 'getUserSession', 'changePassword', 'logout']);
    loginServiceSpy.getUserSession.and.returnValue(null);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    loginServiceSpy.changePassword.and.returnValue(of({ success: true, message: 'Updated', status: 200, data: null } as ChangePasswordResponse));

    await TestBed.configureTestingModule({
      imports: [UserProfileComponent, ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        { provide: UamService, useValue: jasmine.createSpyObj('UamService', ['inquiryUser']) },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']) }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with "general" active tab', () => {
    expect(component.activeTab).toBe('general');
  });

  it('should switch active tab', () => {
    component.setActiveTab('security');
    expect(component.activeTab).toBe('security');
    component.setActiveTab('notifications');
    expect(component.activeTab).toBe('notifications');
  });

  it('should initialize profileForm with required controls', () => {
    expect(component.profileForm.contains('name')).toBeTrue();
    expect(component.profileForm.contains('email')).toBeTrue();
    expect(component.profileForm.contains('mobile')).toBeTrue();
    // role is a disabled (read-only) control: present, but excluded by contains()
    expect(component.profileForm.get('role')?.disabled).toBeTrue();
  });

  it('should initialize passwordForm with required controls', () => {
    expect(component.passwordForm.contains('currentPassword')).toBeTrue();
    expect(component.passwordForm.contains('newPassword')).toBeTrue();
    expect(component.passwordForm.contains('confirmPassword')).toBeTrue();
  });

  it('should require name in profileForm', () => {
    component.profileForm.get('name')?.setValue('');
    expect(component.profileForm.get('name')?.hasError('required')).toBeTrue();
  });

  it('should require email in profileForm (email is the username, not format-validated)', () => {
    component.profileForm.get('email')?.setValue('');
    expect(component.profileForm.get('email')?.hasError('required')).toBeTrue();
    component.profileForm.get('email')?.setValue('admin');
    expect(component.profileForm.get('email')?.valid).toBeTrue();
  });

  it('should toggle hideCurrent password visibility', () => {
    expect(component.hideCurrent).toBeTrue();
    component.togglePassword('current');
    expect(component.hideCurrent).toBeFalse();
  });

  it('should toggle hideNew password visibility', () => {
    component.togglePassword('new');
    expect(component.hideNew).toBeFalse();
  });

  it('should toggle hideConfirm password visibility', () => {
    component.togglePassword('confirm');
    expect(component.hideConfirm).toBeFalse();
  });

  it('should call openSnackBar on onSaveProfile when form valid', () => {
    component.onSaveProfile();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalled();
  });

  it('should call openSnackBar on onSaveNotifications', () => {
    component.onSaveNotifications();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Notification preferences saved', 'SUCCESS');
  });

  it('should call loginService.changePassword when passwordForm is valid', () => {
    component.passwordForm.setValue({
      currentPassword: 'OldPass1',
      newPassword: 'NewPass12',
      confirmPassword: 'NewPass12'
    });
    component.onChangePassword();
    expect(loginServiceSpy.changePassword).toHaveBeenCalledWith('OldPass1', 'NewPass12');
  });

  it('should show success and log out after a successful password change', () => {
    component.passwordForm.setValue({ currentPassword: 'OldPass1', newPassword: 'NewPass12', confirmPassword: 'NewPass12' });
    component.onChangePassword();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Password updated successfully. Logging out...', 'SUCCESS');
    expect(loginServiceSpy.logout).toHaveBeenCalled();
  });

  it('should show the server message when password change is not successful', () => {
    loginServiceSpy.changePassword.and.returnValue(of({ success: false, message: 'Wrong password', status: 400, data: null } as ChangePasswordResponse));
    component.passwordForm.setValue({ currentPassword: 'OldPass1', newPassword: 'NewPass12', confirmPassword: 'NewPass12' });
    component.onChangePassword();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Wrong password', 'ERROR');
    expect(loginServiceSpy.logout).not.toHaveBeenCalled();
  });

  it('should show the error message when password change fails', () => {
    loginServiceSpy.changePassword.and.returnValue(throwError(() => new Error('Invalid current password.')));
    component.passwordForm.setValue({ currentPassword: 'OldPass1', newPassword: 'NewPass12', confirmPassword: 'NewPass12' });
    component.onChangePassword();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Invalid current password.', 'ERROR');
    expect(component.isLoading).toBeFalse();
  });
});

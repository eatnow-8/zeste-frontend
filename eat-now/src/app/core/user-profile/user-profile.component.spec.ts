import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserProfileComponent } from './user-profile.component';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { UamService } from '../../uam/services/uam.service';
import { LoginService } from '../../auth/login.service';
import { ApiService } from '../../common-library/services/api.service';
import { of } from 'rxjs';

describe('UserProfileComponent', () => {
  let component: UserProfileComponent;
  let fixture: ComponentFixture<UserProfileComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUsername', 'changePassword']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    loginServiceSpy.changePassword.and.returnValue(of({ success: true, message: 'Updated' }));

    await TestBed.configureTestingModule({
      imports: [UserProfileComponent, ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        { provide: UamService, useValue: jasmine.createSpyObj('UamService', ['inquiryUser']) },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy }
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
    expect(component.profileForm.contains('role')).toBeTrue();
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

  it('should validate email format in profileForm', () => {
    component.profileForm.get('email')?.setValue('invalid-email');
    expect(component.profileForm.get('email')?.hasError('email')).toBeTrue();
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
});

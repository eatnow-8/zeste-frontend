import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { LoginService } from '../../auth/login.service';
import { ApiService } from '../../common-library/services/api.service';
import { Profile, ProfileService } from './profile.service';
import { UserProfileComponent } from './user-profile.component';

describe('UserProfileComponent', () => {
    let fixture: ComponentFixture<UserProfileComponent>;
    let component: UserProfileComponent;
    let profiles: jasmine.SpyObj<ProfileService>;
    let login: jasmine.SpyObj<LoginService>;

    const profile: Profile = {
        username: 'ceo@example.com', email: 'ceo@example.com', fullName: 'Asha', phone: '9876543210', avatar: null,
        roles: ['CEO'], active: true, emailNotifications: true, securityAlerts: true, twoFactorEnabled: false
    };
    const ok = <T>(data: T) => of({ success: true, data, message: '', status: 200 });
    const text = () => fixture.nativeElement.textContent as string;

    beforeEach(async () => {
        profiles = jasmine.createSpyObj<ProfileService>('ProfileService',
            ['get', 'save', 'setupTwoFactor', 'enableTwoFactor', 'disableTwoFactor']);
        profiles.get.and.returnValue(ok(profile));
        profiles.save.and.returnValue(ok({ ...profile, fullName: 'Asha K' }));
        login = jasmine.createSpyObj<LoginService>('LoginService', ['changePassword', 'logout']);
        login.changePassword.and.returnValue(of({ success: true } as any));

        await TestBed.configureTestingModule({
            imports: [UserProfileComponent, NoopAnimationsModule],
            providers: [
                { provide: ProfileService, useValue: profiles },
                { provide: LoginService, useValue: login },
                { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(UserProfileComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('shows the server profile and keeps e-mail and role locked', () => {
        expect(component.profileForm.getRawValue())
            .toEqual({ name: 'Asha', email: 'ceo@example.com', mobile: '9876543210', role: 'CEO' });
        expect(component.profileForm.controls.email.disabled).toBeTrue();
        expect(component.profileForm.controls.role.disabled).toBeTrue();
    });

    it('saves name and phone only, never the e-mail', () => {
        component.profileForm.patchValue({ name: ' Asha K ' });
        component.onSaveProfile();
        expect(profiles.save).toHaveBeenCalledWith({ fullName: 'Asha K', phone: '9876543210' });
        expect(component.displayName).toBe('Asha K');
    });

    it('does not save an invalid phone number', () => {
        component.profileForm.patchValue({ mobile: '123' });
        component.onSaveProfile();
        expect(profiles.save).not.toHaveBeenCalled();
    });

    it('Cancel restores what was loaded', () => {
        component.profileForm.patchValue({ name: 'Other', mobile: '' });
        component.pendingAvatar = '';
        component.reset();
        expect(component.profileForm.getRawValue().name).toBe('Asha');
        expect(component.pendingAvatar).toBeNull();
    });

    it('applies the server password rule and signs out after a change', () => {
        component.passwordForm.patchValue({ currentPassword: 'old', newPassword: 'short1', confirmPassword: 'short1' });
        expect(component.passwordForm.invalid).toBeTrue();
        component.passwordForm.patchValue({ newPassword: 'longenough1', confirmPassword: 'longenough1' });
        component.onChangePassword();
        expect(login.changePassword).toHaveBeenCalledWith('old', 'longenough1', undefined);
        expect(login.logout).toHaveBeenCalled();
    });

    it('asks for the password before setting up two-factor, and drops the secret on leaving the tab', () => {
        profiles.setupTwoFactor.and.returnValue(ok({ secret: 'ABC', uri: 'otpauth://totp/x?secret=ABC' }));
        component.startTwoFactor();
        component.submitTwoFactor();
        expect(profiles.setupTwoFactor).not.toHaveBeenCalled();
        component.twoFactorForm.patchValue({ password: 'pw' });
        component.submitTwoFactor();
        expect(component.tfaStep).toBe('scan');
        component.setActiveTab('general');
        expect(component.secret).toBe('');
    });

    it('saves e-mail preferences to the account and has no weekly reports option', () => {
        component.setActiveTab('notifications');
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        expect(text()).not.toContain('Weekly Reports');
        component.notificationForm.patchValue({ emailNotifications: false, pushNotifications: false });
        component.onSaveNotifications();
        expect(profiles.save).toHaveBeenCalledWith({ emailNotifications: false, securityAlerts: true });
    });

    it('offers a retry when the profile cannot be loaded', () => {
        profiles.get.and.returnValue(throwError(() => new Error('down')));
        component.profile = null;
        component.load();
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        expect(text()).toContain('Try again');
    });
});

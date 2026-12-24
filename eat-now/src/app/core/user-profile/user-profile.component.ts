import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import * as QRCode from 'qrcode';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { LoginService } from '../../auth/login.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { ApiService } from '../../common-library/services/api.service';
import { MaskInputDirective } from '../../shared/pipes/mask-input.directive';
import { SYSTEM_ALERTS_OFF } from '../../shared/services/notification.service';
import { Profile, ProfileService } from './profile.service';

/** Longest data: URL the server accepts for a photo. */
const MAX_AVATAR = 200_000;

@Component({
    selector: 'app-user-profile',
    templateUrl: './user-profile.component.html',
    styleUrls: ['./user-profile.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        MatSlideToggleModule,
        MaskInputDirective
    ]
})
export class UserProfileComponent implements OnInit {
    private readonly fb = inject(FormBuilder);
    private readonly profiles = inject(ProfileService);
    private readonly loginService = inject(LoginService);
    private readonly apiService = inject(ApiService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    activeTab: 'general' | 'security' | 'notifications' = 'general';
    profile: Profile | null = null;
    loadFailed = false;
    busy = false;

    /** Photo chosen but not saved yet; '' means remove. null = unchanged. */
    pendingAvatar: string | null = null;

    hideCurrent = true;
    hideNew = true;
    hideConfirm = true;
    hideTfaPassword = true;

    tfaStep: 'idle' | 'password' | 'scan' | 'codes' | 'off' = 'idle';
    qrCode = '';
    secret = '';
    keyCopied = false;
    recoveryCodes: string[] = [];

    readonly pushSupported = typeof window !== 'undefined' && 'Notification' in window;

    readonly profileForm = this.fb.nonNullable.group({
        name: ['', [Validators.required, Validators.maxLength(80)]],
        email: [{ value: '', disabled: true }],
        mobile: ['', Validators.pattern(/^[6-9]\d{9}$/)],
        role: [{ value: '', disabled: true }]
    });

    /** Same rule as the server: 10 to 72 characters with letters and digits. */
    readonly passwordForm = this.fb.nonNullable.group({
        currentPassword: ['', Validators.required],
        newPassword: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(72),
            Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
        confirmPassword: ['', Validators.required],
        otp: ['']
    }, { validators: UserProfileComponent.passwordsMatch });

    readonly twoFactorForm = this.fb.nonNullable.group({ password: [''], otp: [''] });

    readonly notificationForm = this.fb.nonNullable.group({
        emailNotifications: [true],
        pushNotifications: [false],
        securityAlerts: [true]
    });

    static passwordsMatch(group: AbstractControl): ValidationErrors | null {
        return group.get('newPassword')?.value === group.get('confirmPassword')?.value ? null : { mismatch: true };
    }

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.loadFailed = false;
        this.profiles.get().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: response => {
                if (response?.success && response.data) {
                    this.show(response.data);
                } else {
                    this.loadFailed = true;
                }
                this.cdr.markForCheck();
            },
            error: () => {
                this.loadFailed = true;
                this.cdr.markForCheck();
            }
        });
    }

    get displayName(): string {
        return this.profile?.fullName || this.profile?.username.split('@')[0] || '';
    }

    get role(): string {
        return this.profile?.roles?.[0]?.replace(/_/g, ' ') || 'User';
    }

    get avatar(): string {
        return this.pendingAvatar ?? this.profile?.avatar ?? '';
    }

    setActiveTab(tab: 'general' | 'security' | 'notifications'): void {
        this.activeTab = tab;
        // Secrets and recovery codes must not reappear when the user comes back to the tab.
        this.cancelTwoFactor();
    }

    /** Cancel on any form: back to what the server has. */
    reset(): void {
        if (!this.profile) return;
        this.pendingAvatar = null;
        this.profileForm.reset({
            name: this.displayName,
            email: this.profile.email || this.profile.username,
            mobile: this.profile.phone ?? '',
            role: this.role
        });
        this.notificationForm.reset({
            emailNotifications: this.profile.emailNotifications,
            pushNotifications: this.pushSupported && Notification.permission === 'granted'
                && !localStorage.getItem(SYSTEM_ALERTS_OFF),
            securityAlerts: this.profile.securityAlerts
        });
    }

    async onAvatarSelected(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
            this.apiService.openSnackBar('Choose an image under 5MB.', 'WARN');
            return;
        }
        try {
            const photo = await this.shrink(file);
            if (photo.length > MAX_AVATAR) throw new Error('too large');
            this.pendingAvatar = photo;
        } catch {
            this.apiService.openSnackBar('That image could not be used. Try another one.', 'WARN');
        }
        this.cdr.markForCheck();
    }

    /** Centre-cropped 256px JPEG, small enough to keep with the account. */
    protected async shrink(file: File): Promise<string> {
        const image = await createImageBitmap(file);
        const side = Math.min(image.width, image.height);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no canvas');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, 256, 256);
        context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
        image.close();
        return canvas.toDataURL('image/jpeg', 0.85);
    }

    onSaveProfile(): void {
        if (this.profileForm.invalid) {
            this.profileForm.markAllAsTouched();
            return;
        }
        const { name, mobile } = this.profileForm.getRawValue();
        this.run(this.profiles.save({
            fullName: name.trim(),
            phone: mobile.trim(),
            ...(this.pendingAvatar !== null ? { avatar: this.pendingAvatar } : {})
        }), response => {
            this.show(response.data);
            this.apiService.openSnackBar('Profile saved', 'SUCCESS');
        });
    }

    onChangePassword(): void {
        const { currentPassword, newPassword, otp } = this.passwordForm.getRawValue();
        if (this.passwordForm.invalid || (this.profile?.twoFactorEnabled && !otp.trim())) return;
        this.busy = true;
        this.loginService.changePassword(currentPassword, newPassword, otp.trim() || undefined)
            .pipe(finalize(() => this.done()), takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: response => {
                    if (!response.success) {
                        this.apiService.openSnackBar(response.message || 'Failed to update password', 'ERROR');
                        return;
                    }
                    this.apiService.openSnackBar('Password updated. Sign in with the new password.', 'SUCCESS');
                    this.loginService.logout();
                },
                error: (error: Error) => this.apiService.openSnackBar(error.message || 'Error updating password', 'ERROR')
            });
    }

    startTwoFactor(): void {
        this.cancelTwoFactor();
        this.tfaStep = this.profile?.twoFactorEnabled ? 'off' : 'password';
    }

    cancelTwoFactor(): void {
        this.tfaStep = 'idle';
        this.qrCode = this.secret = '';
        this.recoveryCodes = [];
        this.twoFactorForm.reset();
    }

    submitTwoFactor(): void {
        const { password, otp } = this.twoFactorForm.getRawValue();
        if (this.tfaStep === 'password' && password) {
            this.run(this.profiles.setupTwoFactor(password), response => {
                this.secret = response.data.secret;
                this.tfaStep = 'scan';
                this.twoFactorForm.reset();
                QRCode.toDataURL(response.data.uri, { width: 180, margin: 1 }).then(url => {
                    this.qrCode = url;
                    this.cdr.markForCheck();
                });
            });
        } else if (this.tfaStep === 'scan' && otp.trim()) {
            this.run(this.profiles.enableTwoFactor(otp.trim()), response => {
                this.recoveryCodes = response.data.recoveryCodes;
                this.secret = this.qrCode = '';
                this.tfaStep = 'codes';
                this.profile = this.profiles.current;
            });
        } else if (this.tfaStep === 'off' && password && otp.trim()) {
            this.run(this.profiles.disableTwoFactor(password, otp.trim()), response => {
                this.profile = response.data;
                this.cancelTwoFactor();
                this.apiService.openSnackBar('Two-factor sign-in is off', 'SUCCESS');
            });
        }
    }

    /** E-mail choices are stored on the account; push alerts are a setting of this browser. */
    async onSaveNotifications(): Promise<void> {
        const { emailNotifications, pushNotifications, securityAlerts } = this.notificationForm.getRawValue();
        let push = pushNotifications && this.pushSupported;
        if (push && Notification.permission !== 'granted') {
            push = (await Notification.requestPermission()) === 'granted';
            if (!push) {
                this.apiService.openSnackBar('Notifications are blocked for this site in your browser settings.', 'WARN');
            }
        }
        if (push) {
            localStorage.removeItem(SYSTEM_ALERTS_OFF);
        } else {
            localStorage.setItem(SYSTEM_ALERTS_OFF, '1');
        }
        this.run(this.profiles.save({ emailNotifications, securityAlerts }), response => {
            this.show(response.data);
            this.apiService.openSnackBar('Notification preferences saved', 'SUCCESS');
        });
    }

    copyKey(): void {
        navigator.clipboard.writeText(this.secret).then(
            () => {
                this.keyCopied = true;
                this.cdr.markForCheck();
                setTimeout(() => { this.keyCopied = false; this.cdr.markForCheck(); }, 2000);
            },
            () => this.apiService.openSnackBar('Could not copy. Select the key and copy it manually.', 'WARN')
        );
    }

    togglePassword(field: 'current' | 'new' | 'confirm' | 'tfa'): void {
        if (field === 'current') this.hideCurrent = !this.hideCurrent;
        if (field === 'new') this.hideNew = !this.hideNew;
        if (field === 'confirm') this.hideConfirm = !this.hideConfirm;
        if (field === 'tfa') this.hideTfaPassword = !this.hideTfaPassword;
    }

    private show(profile: Profile): void {
        this.profile = profile;
        this.reset();
    }

    /** success:false is already announced by the interceptor, so only HTTP failures are toasted here. */
    private run<T>(request: Observable<ApiResponse<T>>, onSuccess: (response: ApiResponse<T>) => void): void {
        this.busy = true;
        this.cdr.markForCheck();
        request.pipe(finalize(() => this.done()), takeUntilDestroyed(this.destroyRef)).subscribe({
            next: response => {
                if (response?.success) onSuccess(response);
            },
            error: () => this.apiService.openSnackBar('Could not save. Please try again.', 'ERROR')
        });
    }

    private done(): void {
        this.busy = false;
        this.cdr.markForCheck();
    }
}

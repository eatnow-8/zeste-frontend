import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { UamService } from '../../uam/services/uam.service';
import { LoginService } from '../../auth/login.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';

import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MaskInputDirective } from '../../shared/pipes/mask-input.directive';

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
    activeTab: 'general' | 'security' | 'notifications' = 'general';
    profileForm: FormGroup;
    passwordForm: FormGroup;
    notificationForm: FormGroup;
    isLoading = false;

    user = {
        name: 'Lokesh',
        email: 'lokesh@toucanus.com',
        mobile: '9876543210',
        role: 'Admin',
        status: 'Active',
        avatar: '' // Will show initials
    };

    hideCurrent = true;
    hideNew = true;
    hideConfirm = true;

    isUploadingAvatar = false;
    isSavingProfile = false;
    selectedAvatarFile: File | null = null;
    /** Server-side file path returned by the upload API */
    avatarFileName = '';

    constructor(
        private fb: FormBuilder,
        private uamService: UamService,
        private loginService: LoginService,
        private apiService: ApiService,
        private fileService: FileService,
        private cdr: ChangeDetectorRef
    ) {
        this.profileForm = this.fb.group({
            name: [this.user.name, Validators.required],
            email: [this.user.email, [Validators.required]],
            mobile: [this.user.mobile, [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
            role: [{ value: this.user.role, disabled: true }, Validators.required]
        });

        this.passwordForm = this.fb.group({
            currentPassword: ['', Validators.required],
            newPassword: ['', [Validators.required, Validators.minLength(8)]],
            confirmPassword: ['', Validators.required]
        }, { validators: this.passwordMatchValidator });

        this.notificationForm = this.fb.group({
            emailNotifications: [true],
            pushNotifications: [false],
            weeklyReports: [true],
            securityAlerts: [false]
        });
    }

    ngOnInit(): void {
        this.loadUserDetails();
    }

    /**
     * Fetch user details and restore saved profile photo via download API / localStorage
     */
    loadUserDetails(): void {
        const session = this.loginService.getUserSession();
        if (session) {
            this.user.name = this.formatUserName(session.username);
            this.user.email = session.username;
            this.user.role = session.roles && session.roles.length > 0 ? session.roles[0] : 'User';
        }

        const savedProfile = localStorage.getItem('zeste_user_profile');
        if (savedProfile) {
            try {
                const parsed = JSON.parse(savedProfile);
                this.user = { ...this.user, ...parsed };
            } catch (e) {
                console.error('Error parsing saved profile', e);
            }
        }

        this.profileForm.patchValue({
            name: this.user.name,
            email: this.user.email,
            mobile: this.user.mobile,
            role: this.user.role
        });

        const savedFileName = localStorage.getItem('zeste_avatar_file_name');
        if (savedFileName) {
            this.avatarFileName = savedFileName;
            this.fileService.downloadFile(savedFileName).subscribe({
                next: (downloadRes: any) => {
                    if (downloadRes?.success && downloadRes.data?.content) {
                        const base64 = `data:image/png;base64,${downloadRes.data.content}`;
                        this.user = { ...this.user, avatar: base64 };
                        localStorage.setItem('zeste_user_profile_avatar', base64);
                        this.cdr.markForCheck();
                    }
                },
                error: () => {
                    const storedAvatar = localStorage.getItem('zeste_user_profile_avatar');
                    if (storedAvatar) {
                        this.user = { ...this.user, avatar: storedAvatar };
                        this.cdr.markForCheck();
                    }
                }
            });
        } else {
            const storedAvatar = localStorage.getItem('zeste_user_profile_avatar');
            if (storedAvatar) {
                this.user = { ...this.user, avatar: storedAvatar };
            }
        }
    }

    private formatUserName(email: string): string {
        if (!email) return '';
        const namePart = email.split('@')[0];
        return namePart
            .replace(/[._]/g, ' ')
            .split(' ')
            .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
    }

    setActiveTab(tab: 'general' | 'security' | 'notifications'): void {
        this.activeTab = tab;
    }

    onAvatarSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            this.apiService.openSnackBar('Please select an image file.', 'WARN');
            input.value = '';
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            this.apiService.openSnackBar('Image must be under 5MB.', 'WARN');
            input.value = '';
            return;
        }

        this.selectedAvatarFile = file;

        // Preview selected image locally without calling upload API
        const reader = new FileReader();
        reader.onload = (e: ProgressEvent<FileReader>) => {
            if (e.target?.result) {
                this.user = { ...this.user, avatar: e.target.result as string };
                this.profileForm.markAsDirty();
                this.cdr.markForCheck();
            }
        };
        reader.readAsDataURL(file);
        input.value = '';
    }

    passwordMatchValidator(g: FormGroup) {
        return g.get('newPassword')?.value === g.get('confirmPassword')?.value
            ? null : { 'mismatch': true };
    }

    async onSaveProfile(): Promise<void> {
        if (this.profileForm.invalid) return;

        this.isSavingProfile = true;
        this.cdr.markForCheck();

        try {
            // Upload photo API only when Save Changes is clicked
            if (this.selectedAvatarFile) {
                const uploadRes: any = await firstValueFrom(this.fileService.uploadFiles([this.selectedAvatarFile]));
                if (uploadRes?.success && uploadRes.data?.length > 0) {
                    this.avatarFileName = uploadRes.data[0];
                    localStorage.setItem('zeste_avatar_file_name', this.avatarFileName);

                    const downloadRes: any = await firstValueFrom(this.fileService.downloadFile(this.avatarFileName));
                    if (downloadRes?.success && downloadRes.data?.content) {
                        const base64 = `data:image/png;base64,${downloadRes.data.content}`;
                        this.user = { ...this.user, avatar: base64 };
                        localStorage.setItem('zeste_user_profile_avatar', base64);
                    }
                }
                this.selectedAvatarFile = null;
            }

            const formVal = this.profileForm.getRawValue();
            this.user.name = formVal.name;
            this.user.email = formVal.email;
            this.user.mobile = formVal.mobile;

            localStorage.setItem('zeste_user_profile', JSON.stringify({
                name: this.user.name,
                email: this.user.email,
                mobile: this.user.mobile,
                role: this.user.role,
                status: this.user.status
            }));

            if (this.user.avatar) {
                localStorage.setItem('zeste_user_profile_avatar', this.user.avatar);
            }
            if (this.avatarFileName) {
                localStorage.setItem('zeste_avatar_file_name', this.avatarFileName);
            }

            this.profileForm.markAsPristine();
            this.apiService.openSnackBar('Profile details and photo saved successfully', 'SUCCESS');
            window.dispatchEvent(new Event('profileUpdated'));
        } catch (err: any) {
            console.error('Error saving profile:', err);
            this.apiService.openSnackBar('Failed to save profile changes.', 'ERROR');
        } finally {
            this.isSavingProfile = false;
            this.cdr.markForCheck();
        }
    }

    /**
     * Call Change Password API
     */
    onChangePassword(): void {
        if (this.passwordForm.valid) {
            const { currentPassword, newPassword } = this.passwordForm.value;
            this.isLoading = true;
            this.loginService.changePassword(currentPassword, newPassword).subscribe({
                next: (res) => {
                    this.isLoading = false;
                    if (res.success) {
                        this.apiService.openSnackBar('Password updated successfully. Logging out...', 'SUCCESS');
                        this.passwordForm.reset();
                        // Logout and navigate to login as requested by user for security
                        this.loginService.logout();
                    } else {
                        this.apiService.openSnackBar(res.message || 'Failed to update password', 'ERROR');
                    }
                    this.cdr.markForCheck();
                },
                error: (err) => {
                    this.isLoading = false;
                    this.apiService.openSnackBar(err.message || 'Error updating password', 'ERROR');
                    this.cdr.markForCheck();
                }
            });
        }
    }

    onSaveNotifications(): void {
        this.apiService.openSnackBar('Notification preferences saved', 'SUCCESS');
    }

    togglePassword(field: string): void {
        if (field === 'current') this.hideCurrent = !this.hideCurrent;
        if (field === 'new') this.hideNew = !this.hideNew;
        if (field === 'confirm') this.hideConfirm = !this.hideConfirm;
    }
}

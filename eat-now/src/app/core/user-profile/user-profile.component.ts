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
    /** Server-side file path returned by the upload API; not yet persisted to the user record (no update-profile API wired). */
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
            email: [this.user.email, [Validators.required, Validators.email]],
            mobile: [this.user.mobile, Validators.required],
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
     * Fetch user details from UAM Inquiry API
     */
    loadUserDetails(): void {
        /*
        const username = this.loginService.getUsername();
        if (username) {
            this.isLoading = true;
            this.uamService.inquiryUser(username).subscribe({
                next: (res) => {
                    this.isLoading = false;
                    if (res.success && res.data && res.data.content && res.data.content.length > 0) {
                        // Find the exact user in the response
                        const matchingUser = res.data.content.find(u =>
                            u.username.toLowerCase() === username.toLowerCase() ||
                            u.email?.toLowerCase() === username.toLowerCase()
                        );

                        if (matchingUser) {
                            const rawData = matchingUser as any;
                            this.user = {
                                name: rawData.fullName || (rawData.firstName ? `${rawData.firstName} ${rawData.lastName || ''}`.trim() : matchingUser.username),
                                email: matchingUser.email,
                                mobile: rawData.mobile || this.user.mobile,
                                role: matchingUser.roleNames && matchingUser.roleNames.length > 0 ? matchingUser.roleNames[0] : 'User',
                                status: matchingUser.active ? 'Active' : 'Inactive',
                                avatar: ''
                            };

                            this.profileForm.patchValue({
                                name: this.user.name,
                                email: this.user.email,
                                role: this.user.role
                            });
                        }
                    }
                },
                error: (err) => {
                    this.isLoading = false;
                    console.error('Error loading profile:', err);
                    this.apiService.openSnackBar('Failed to load user details', 'ERROR');
                }
            });
        }
        */
        console.warn('User profile loading disabled pending API update to use ID instead of username');
    }

    setActiveTab(tab: 'general' | 'security' | 'notifications'): void {
        this.activeTab = tab;
    }

    async onAvatarSelected(event: Event): Promise<void> {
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

        this.isUploadingAvatar = true;
        this.cdr.markForCheck();

        try {
            const uploadRes: any = await firstValueFrom(this.fileService.uploadFiles([file]));
            if (uploadRes?.success && uploadRes.data?.length > 0) {
                this.avatarFileName = uploadRes.data[0];

                const downloadRes: any = await firstValueFrom(this.fileService.downloadFile(this.avatarFileName));
                if (downloadRes?.success && downloadRes.data?.content) {
                    this.user = { ...this.user, avatar: `data:image/png;base64,${downloadRes.data.content}` };
                }
                this.apiService.openSnackBar('Profile photo updated.', 'SUCCESS');
            } else {
                this.apiService.openSnackBar('Failed to upload photo.', 'ERROR');
            }
        } catch {
            this.apiService.openSnackBar('Failed to upload photo.', 'ERROR');
        } finally {
            this.isUploadingAvatar = false;
            input.value = '';
            this.cdr.markForCheck();
        }
    }

    passwordMatchValidator(g: FormGroup) {
        return g.get('newPassword')?.value === g.get('confirmPassword')?.value
            ? null : { 'mismatch': true };
    }

    onSaveProfile(): void {
        if (this.profileForm.valid) {
            console.log('Profile saved:', this.profileForm.value);
            this.apiService.openSnackBar('Profile details saved locally', 'SUCCESS');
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

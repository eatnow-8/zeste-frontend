import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
    selector: 'app-user-profile',
    templateUrl: './user-profile.component.html',
    styleUrls: ['./user-profile.component.scss']
})
export class UserProfileComponent implements OnInit {
    activeTab: 'general' | 'security' | 'notifications' = 'general';
    profileForm: FormGroup;
    passwordForm: FormGroup;
    notificationForm: FormGroup;

    user = {
        name: 'Lokesh',
        email: 'lo*********a@toucanus.com',
        mobile: '+1 (555) 123-4567',
        role: 'Admin',
        status: 'Active',
        avatar: '' // Will show initials
    };

    hideCurrent = true;
    hideNew = true;
    hideConfirm = true;

    constructor(private fb: FormBuilder) {
        this.profileForm = this.fb.group({
            name: [this.user.name, Validators.required],
            email: [this.user.email, [Validators.required, Validators.email]],
            mobile: [this.user.mobile, Validators.required],
            role: [this.user.role, Validators.required]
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

    ngOnInit(): void { }

    setActiveTab(tab: 'general' | 'security' | 'notifications'): void {
        this.activeTab = tab;
    }

    passwordMatchValidator(g: FormGroup) {
        return g.get('newPassword')?.value === g.get('confirmPassword')?.value
            ? null : { 'mismatch': true };
    }

    onSaveProfile(): void {
        if (this.profileForm.valid) {
            console.log('Profile saved:', this.profileForm.value);
            // In a real app, update this.user and call service
        }
    }

    onChangePassword(): void {
        if (this.passwordForm.valid) {
            console.log('Password updated');
            this.passwordForm.reset();
        }
    }

    onSaveNotifications(): void {
        console.log('Notifications saved:', this.notificationForm.value);
    }

    togglePassword(field: string): void {
        if (field === 'current') this.hideCurrent = !this.hideCurrent;
        if (field === 'new') this.hideNew = !this.hideNew;
        if (field === 'confirm') this.hideConfirm = !this.hideConfirm;
    }
}

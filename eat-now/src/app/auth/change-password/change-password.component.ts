import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginService } from '../login.service';
import { MatSnackBar } from '@angular/material/snack-bar';


@Component({
    selector: 'app-change-password',
    templateUrl: './change-password.component.html',
    styleUrls: ['./change-password.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChangePasswordComponent implements OnInit, OnDestroy {
    changePasswordForm: FormGroup;

    // Password visibility toggles
    hideTempPassword = true;
    hideNewPassword = true;
    hideConfirmPassword = true;

    // Loading state
    isLoading = false;

    // Messages
    successMessage: string | null = null;
    errorMessage: string | null = null;

    // User info
    username: string | null = null;

    // Subscription cleanup
    private destroy$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private router: Router,
        private loginService: LoginService,
        private cdr: ChangeDetectorRef,
        private snackBar: MatSnackBar
    ) {
        this.changePasswordForm = this.fb.group({
            tempPassword: ['', [Validators.required, Validators.minLength(4)]],
            newPassword: ['', [
                Validators.required,
                Validators.minLength(10),
                Validators.maxLength(72), // backend (BCrypt) limit
                Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{10,}$/)
            ]],
            confirmPassword: ['', [Validators.required]]
        }, { validators: this.passwordMatchValidator });
    }

    ngOnInit(): void {
        // Get username from session
        this.username = this.loginService.getUsername();

        // Subscribe to loading state
        this.loginService.loading$
            .pipe(takeUntil(this.destroy$))
            .subscribe(loading => {
                this.isLoading = loading;
                this.cdr.markForCheck();
            });

        // Redirect if not authenticated
        if (!this.loginService.isUserLoggedIn()) {
            this.router.navigate(['/auth/login']);
            return;
        }

        // Auto-patch temporary password from login attempt
        const loginPwd = this.loginService.getLoginPassword();
        if (loginPwd) {
            this.changePasswordForm.patchValue({
                tempPassword: loginPwd
            });
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    /**
     * Custom validator to check if passwords match
     */
    passwordMatchValidator(group: FormGroup) {
        const newPassword = group.get('newPassword')?.value;
        const confirmPasswordControl = group.get('confirmPassword');
        const confirmPassword = confirmPasswordControl?.value;

        if (newPassword && confirmPassword && newPassword !== confirmPassword) {
            confirmPasswordControl?.setErrors({ ...confirmPasswordControl.errors, mismatch: true });
            return { mismatch: true };
        } else if (confirmPasswordControl?.hasError('mismatch')) {
            const errors = { ...confirmPasswordControl.errors };
            delete errors['mismatch'];
            confirmPasswordControl?.setErrors(Object.keys(errors).length ? errors : null);
        }
        return null;
    }

    get f() { return this.changePasswordForm.controls; }

    get passwordStrength(): number {
        const pwd: string = this.changePasswordForm.get('newPassword')?.value || '';
        return (
            (pwd.length >= 10 ? 1 : 0) +
            (/\d/.test(pwd) ? 1 : 0) +
            (/[A-Z]/.test(pwd) ? 1 : 0) +
            (/[@$!%*?&]/.test(pwd) ? 1 : 0)
        );
    }

    get strengthLabel(): string {
        switch (this.passwordStrength) {
            case 1: return 'Weak';
            case 2: return 'Fair';
            case 3: return 'Strong';
            case 4: return 'Very Strong';
            default: return '';
        }
    }

    get pwdHasLength(): boolean { return (this.changePasswordForm.get('newPassword')?.value || '').length >= 10; }
    get pwdHasNumber(): boolean { return /\d/.test(this.changePasswordForm.get('newPassword')?.value || ''); }
    get pwdHasUpper(): boolean { return /[A-Z]/.test(this.changePasswordForm.get('newPassword')?.value || ''); }
    get pwdHasSymbol(): boolean { return /[@$!%*?&]/.test(this.changePasswordForm.get('newPassword')?.value || ''); }

    /**
     * Toggle password visibility
     */
    togglePasswordVisibility(field: 'temp' | 'new' | 'confirm'): void {
        switch (field) {
            case 'temp':
                this.hideTempPassword = !this.hideTempPassword;
                break;
            case 'new':
                this.hideNewPassword = !this.hideNewPassword;
                break;
            case 'confirm':
                this.hideConfirmPassword = !this.hideConfirmPassword;
                break;
        }
    }

    /**
     * Handle form submission
     */
    onSubmit(): void {
        if (this.changePasswordForm.invalid) {
            this.changePasswordForm.markAllAsTouched();
            return;
        }

        this.clearMessages();

        const { tempPassword, newPassword } = this.changePasswordForm.value;

        // A successful change revokes the current token, so sign in again with the new password.
        this.loginService.changePasswordAndSignIn(tempPassword, newPassword)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: response => {
                    if (response?.data?.mfaRequired) {
                        // The code used to sign in cannot be produced here, so a two-factor user signs in again.
                        this.successMessage = 'Password changed. Sign in with your new password and code.';
                        setTimeout(() => this.loginService.logout(), 2500);
                    } else {
                        this.handleSuccess();
                    }
                    this.cdr.markForCheck();
                },
                error: (error: Error) => {
                    this.errorMessage = error.message;
                    this.autoClearError();
                    this.cdr.markForCheck();
                }
            });
    }

    /**
     * Handle successful password change
     */
    private handleSuccess(): void {
        this.successMessage = 'Password changed successfully!';

        // Show snackbar for persistent feedback across navigation
        this.snackBar.open(this.successMessage, 'Close', {
            duration: 3000,
            horizontalPosition: 'right',
            verticalPosition: 'top'
        });

        // Clear the patched login password from storage now that it's consumed
        this.loginService.clearLoginPassword();

        // Reset form (though we are navigating)
        this.changePasswordForm.reset();

        // Ensure UI updates properly before navigation
        this.isLoading = false;
        this.cdr.detectChanges();

        // Signed in again with the new password; go to the role's landing page
        this.router.navigate([this.loginService.homeRoute()]);
    }

    /**
     * Clear all messages
     */
    private clearMessages(): void {
        this.successMessage = null;
        this.errorMessage = null;
    }

    /**
     * Auto clear error message after delay
     */
    private autoClearError(delay: number = 5000): void {
        setTimeout(() => this.errorMessage = null, delay);
    }

    /**
     * Navigate back to login
     */
    goToLogin(): void {
        this.loginService.logout();
    }
}

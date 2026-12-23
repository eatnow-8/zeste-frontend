import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginService } from '../login.service';
import { LoginResponse } from '../models/auth.models';
import { APP_VERSION } from '../../common-library/constants/app-version';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent implements OnInit, OnDestroy {
  loginForm: FormGroup;
  forgotForm: FormGroup;
  resetForm: FormGroup;
  hide = true;
  hideNew = true;
  hideConfirm = true;
  isLoading = false;

  // States: 'login', 'forgot', 'reset'
  currentMode: 'login' | 'forgot' | 'reset' = 'login';
  /** Username entered on the forgot-password step; change-password needs it. */
  resetUsername: string | null = null;
  successMessage: string | null = null;
  errorMessage: string | null = null;
  /** Set when the account has two-factor sign-in and the code is being asked for. */
  mfaStep = false;
  otp = '';

  readonly appVersion = APP_VERSION;
  readonly envName = environment.envName;

  // Subscription cleanup
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private loginService: LoginService,
    private cdr: ChangeDetectorRef
  ) {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(4)]]
    });

    // A code belongs to one account: ask again only if the server says so for the new one.
    this.loginForm.get('username')?.valueChanges.subscribe(() => this.mfaStep = false);

    // UAM looks users up by username; for new users that is their lowercased email.
    this.forgotForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]]
    });

    // Mirrors the backend policy (AuthService): 10-72 characters with letters and digits.
    this.resetForm = this.fb.group({
      tempPassword: ['', Validators.required],
      newPassword: ['', [
        Validators.required,
        Validators.minLength(10),
        Validators.maxLength(72),
        Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)
      ]],
      confirmPassword: ['', Validators.required]
    }, { validators: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    // Subscribe to loading state
    this.loginService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
        this.cdr.markForCheck();
      });

    // Check if already logged in
    if (this.loginService.isUserLoggedIn()) {
      this.navigateAfterLogin();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  passwordMatchValidator(g: FormGroup) {
    const newPassword = g.get('newPassword')?.value;
    const confirmPassword = g.get('confirmPassword')?.value;
    return newPassword === confirmPassword ? null : { 'mismatch': true };
  }

  get f() { return this.loginForm.controls; }
  get forgotF() { return this.forgotForm.controls; }
  get resetF() { return this.resetForm.controls; }

  /**
   * Handle login form submission
   */
  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    // Clear previous messages
    this.clearMessages();

    const { username, password } = this.loginForm.value;

    const attempt = this.mfaStep
      ? this.loginService.login(username, password, this.otp.trim())
      : this.loginService.login(username, password);
    attempt
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: LoginResponse) => {
          if (response.data?.mfaRequired) {
            this.mfaStep = true;
            this.otp = '';
          } else if (response.success) {
            this.handleLoginSuccess(response);
          } else {
            this.errorMessage = response.message || 'Login failed. Please try again.';
            this.autoClearError();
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
   * Handle successful login
   */
  private handleLoginSuccess(response: LoginResponse): void {
    this.successMessage = response.message || 'Login successful!';

    // Check if password change is required
    if (response.data.forcePasswordChange) {
      this.successMessage = 'Please update your password.';
      setTimeout(() => {
        // Navigate to change password screen
        this.router.navigate(['/auth/change-password']);
      }, 1000);
      return;
    }

    // Navigate to dashboard/home
    this.navigateAfterLogin();
  }

  /**
   * Navigate to appropriate page after successful login
   */
  private navigateAfterLogin(): void {
    // Check if password change is required before navigating
    if (this.loginService.isPasswordChangeRequired()) {
      this.router.navigate(['/auth/change-password']);
      return;
    }

    // Role-based redirection based on login response context
    if (this.loginService.hasRole('TENANT') || this.loginService.hasRole('ROLE_TENANT')) {
      this.router.navigate(['/core/tenant/home']);
    } else {
      // Navigate to main application dashboard for admin/staff roles
      this.router.navigate(['/core/dashboard']);
    }
  }

  /**
   * Handle forgot password form submission
   */
  onForgotSubmit(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }

    this.clearMessages();

    const { username } = this.forgotForm.value;

    this.loginService.forgotPassword(username)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.resetUsername = username.trim();
          this.currentMode = 'reset';
          // Generic on purpose: the backend never reveals whether the account exists.
          this.successMessage = 'If the account exists, a temporary password (valid 15 minutes) has been sent to its registered email.';
          this.autoClearSuccess();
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
   * Handle reset password form submission
   */
  onResetSubmit(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.clearMessages();

    if (!this.resetUsername) {
      this.setMode('forgot');
      return;
    }
    const { tempPassword, newPassword } = this.resetForm.value;

    this.loginService.resetPassword({ username: this.resetUsername, tempPassword, newPassword })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.loginService.clearPasswordChangeFlag();
          this.currentMode = 'login';
          this.successMessage = 'Password updated successfully. Please login with your new password.';
          this.loginForm.reset();
          this.forgotForm.reset();
          this.resetForm.reset();
          this.autoClearSuccess();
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
   * Set current mode (login, forgot, reset)
   */
  setMode(mode: 'login' | 'forgot' | 'reset'): void {
    this.currentMode = mode;
    this.mfaStep = false;
    this.clearMessages();
    this.cdr.markForCheck();
  }

  /**
   * Toggle password visibility
   */
  togglePassword(field: string = 'hide'): void {
    if (field === 'hide') this.hide = !this.hide;
    if (field === 'hideNew') this.hideNew = !this.hideNew;
    if (field === 'hideConfirm') this.hideConfirm = !this.hideConfirm;
  }

  navigateToOtp(): void {
    this.router.navigate(['/auth/login-otp']);
  }

  /**
   * Handle forgot password link click
   */
  onForgotPassword(event: Event): void {
    event.preventDefault();
    this.setMode('forgot');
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
  private autoClearError(delay: number = 8000): void {
    setTimeout(() => { this.errorMessage = null; this.cdr.markForCheck(); }, delay);
  }

  /**
   * Auto clear success message after delay
   */
  private autoClearSuccess(delay: number = 5000): void {
    setTimeout(() => { this.successMessage = null; this.cdr.markForCheck(); }, delay);
  }
}
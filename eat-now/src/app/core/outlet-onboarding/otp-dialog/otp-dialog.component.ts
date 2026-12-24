import { inject, Component, Inject, OnInit, AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { SignupService } from '../../../shared/services/signup.service';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ClientOnboardingService } from '../services/client-onboarding.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
    selector: 'app-otp-dialog',
    templateUrl: './otp-dialog.component.html',
    styleUrl: './otp-dialog.component.scss',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatButtonModule,
        MatIconModule,
        MatFormFieldModule,
        MatInputModule,
        MatProgressSpinnerModule
    ]
})
export class OtpDialogComponent implements OnInit, AfterViewInit {
    private readonly signup = inject(SignupService);
    otpForm: FormGroup;
    loading = false;
    resending = false;
    timer = 60; 
    timerInterval: any;
    otpDigits = [0, 1, 2, 3, 4, 5];

    constructor(
        private fb: FormBuilder,
        private onboardingService: ClientOnboardingService,
        private snackBar: MatSnackBar,
        public dialogRef: MatDialogRef<OtpDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: { email: string, purpose: string, selfSignup?: boolean },
        private cdr: ChangeDetectorRef
    ) {
        this.otpForm = this.fb.group({
            digit0: ['', [Validators.required, Validators.pattern('^[0-9]$')]],
            digit1: ['', [Validators.required, Validators.pattern('^[0-9]$')]],
            digit2: ['', [Validators.required, Validators.pattern('^[0-9]$')]],
            digit3: ['', [Validators.required, Validators.pattern('^[0-9]$')]],
            digit4: ['', [Validators.required, Validators.pattern('^[0-9]$')]],
            digit5: ['', [Validators.required, Validators.pattern('^[0-9]$')]]
        });
    }

    get formattedTime(): string {
        const minutes = Math.floor(this.timer / 60);
        const seconds = this.timer % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    ngOnInit(): void {
        this.startTimer();
    }

    ngAfterViewInit(): void {
        setTimeout(() => {
            const firstInput = document.getElementById('otp-input-0') as HTMLInputElement;
            if (firstInput) {
                firstInput.focus();
                firstInput.select();
            }
        }, 150);
    }

    startTimer() {
        this.timer = 60; // 1 minute as requested
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            if (this.timer > 0) {
                this.timer--;
            } else {
                clearInterval(this.timerInterval);
            }
            this.cdr.markForCheck();
        }, 1000);
    }

    onDigitInput(event: any, index: number) {
        const input = event.target as HTMLInputElement;
        // Keep only the last character if more than 1 was entered
        if (input.value.length > 1) {
            input.value = input.value.slice(-1);
            this.otpForm.get(`digit${index}`)?.setValue(input.value, { emitEvent: false });
        }
        const value = input.value;
        if (value && index < 5) {
            const nextInput = document.getElementById(`otp-input-${index + 1}`) as HTMLInputElement;
            if (nextInput) {
                nextInput.focus();
                nextInput.select();
            }
        }
        this.cdr.markForCheck();
    }

    onKeyDown(event: any, index: number) {
        if (event.key === 'Backspace') {
            const currentVal = this.otpForm.get(`digit${index}`)?.value;
            if (!currentVal && index > 0) {
                const prevInput = document.getElementById(`otp-input-${index - 1}`) as HTMLInputElement;
                if (prevInput) {
                    prevInput.focus();
                    prevInput.select();
                }
            }
        }
        this.cdr.markForCheck();
    }

    onPaste(event: ClipboardEvent) {
        event.preventDefault();
        // Accept "123456", "123 456", "123-456" or a pasted sentence; keep digits only.
        const digits = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
        if (!digits) return;
        for (let i = 0; i < 6; i++) {
            this.otpForm.get(`digit${i}`)?.setValue(digits[i] ?? '');
        }
        document.getElementById(`otp-input-${Math.min(digits.length, 5)}`)?.focus();
        this.cdr.markForCheck();
    }

    getOtp(): string {
        const values = this.otpForm.getRawValue();
        const otp = [
            values.digit0, values.digit1, values.digit2,
            values.digit3, values.digit4, values.digit5
        ].join('');
        return otp;
    }

    get isFormIncomplete(): boolean {
        const values = this.otpForm.getRawValue();
        const otp = [
            values.digit0, values.digit1, values.digit2,
            values.digit3, values.digit4, values.digit5
        ];
        return otp.some(v => v === null || v=== '' || v === undefined) || this.otpForm.invalid;
    }

    verifyOtp() {
        if (this.otpForm.invalid) return;

        this.loading = true;
        const otp = this.getOtp();

        const check$ = this.data.selfSignup
            ? this.signup.validateOtp(this.data.email, otp)
            : this.onboardingService.validateOtp(this.data.email, otp, this.data.purpose);
        check$.subscribe({
            next: (res) => {
                this.loading = false;
                if (res.success) {
                    this.dialogRef.close({ verified: true, message: res.message });
                } else {
                    this.snackBar.open(res.message || 'Invalid code. Please try again.', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.loading = false;
                this.snackBar.open(err.message || 'Verification failed. Please check the code.', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                this.cdr.markForCheck();
            }
        });
    }

    resendOtp() {
        if (this.timer > 0) return;

        this.resending = true;
        const send$ = this.data.selfSignup
            ? this.signup.sendOtp(this.data.email)
            : this.onboardingService.sendOtp(this.data.email, this.data.purpose);
        send$.subscribe({
            next: (res) => {
                this.resending = false;
                if (res.success) {
                    this.snackBar.open('Verification code resent!', 'Close', { duration: 3000, panelClass: ['success-snackbar'] });
                    this.startTimer();
                } else {
                    this.snackBar.open(res.message || 'Failed to resend code', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.resending = false;
                this.snackBar.open(err.message || 'Failed to resend code', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                this.cdr.markForCheck();
            }
        });
    }

    editEmail() {
        this.dialogRef.close('edit');
    }

    close() {
        this.dialogRef.close(false);
    }
}

import { Component, Inject, OnInit } from '@angular/core';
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
export class OtpDialogComponent implements OnInit {
    otpForm: FormGroup;
    loading = false;
    resending = false;
    timer = 60;
    timerInterval: any;

    constructor(
        private fb: FormBuilder,
        private onboardingService: ClientOnboardingService,
        private snackBar: MatSnackBar,
        public dialogRef: MatDialogRef<OtpDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: { email: string, purpose: string }
    ) {
        this.otpForm = this.fb.group({
            otp: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6), Validators.pattern('^[0-9]*$')]]
        });
    }

    ngOnInit(): void {
        this.startTimer();
    }

    startTimer() {
        this.timer = 60;
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            if (this.timer > 0) {
                this.timer--;
            } else {
                clearInterval(this.timerInterval);
            }
        }, 1000);
    }

    verifyOtp() {
        if (this.otpForm.invalid) return;

        this.loading = true;
        const otp = this.otpForm.get('otp')?.value;

        this.onboardingService.validateOtp(this.data.email, otp, this.data.purpose).subscribe({
            next: (res) => {
                this.loading = false;
                if (res.success) {
                    this.snackBar.open(res.message || 'OTP validated successfully', 'Close', { duration: 3000, panelClass: ['success-snackbar'] });
                    this.dialogRef.close(true);
                } else {
                    this.snackBar.open(res.message || 'Invalid OTP', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                }
            },
            error: (err) => {
                this.loading = false;
                this.snackBar.open(err.message || 'Verification failed', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
            }
        });
    }

    resendOtp() {
        if (this.timer > 0) return;

        this.resending = true;
        this.onboardingService.sendOtp(this.data.email, this.data.purpose).subscribe({
            next: (res) => {
                this.resending = false;
                if (res.success) {
                    this.snackBar.open('OTP resent successfully', 'Close', { duration: 3000, panelClass: ['success-snackbar'] });
                    this.startTimer();
                } else {
                    this.snackBar.open(res.message || 'Failed to resend OTP', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
                }
            },
            error: (err) => {
                this.resending = false;
                this.snackBar.open(err.message || 'Failed to resend OTP', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
            }
        });
    }

    close() {
        this.dialogRef.close(false);
    }
}

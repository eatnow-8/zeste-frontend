import { Component, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';

@Component({
  selector: 'app-login-otp',
  templateUrl: './login-otp.component.html',
  styleUrls: ['./login-otp.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginOtpComponent implements OnDestroy {

  step: 'phone' | 'otp' = 'phone';
  phone = '';
  phoneError = '';
  isLoading = false;

  otpval1 = '';
  otpval2 = '';
  otpval3 = '';
  otpval4 = '';
  otpval5 = '';
  otpval6 = '';

  seconds = 60;
  formattedTime = '1:00';
  private intervalId: any;

  constructor(
    private router: Router,
    private postService: ApiService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  sendOtp(): void {
    this.phoneError = '';
    if (!this.phone || this.phone.trim().length < 6) {
      this.phoneError = 'Please enter a valid phone number or email.';
      this.cdr.markForCheck();
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();

    const payload = { requestObject: { email: this.phone.trim() } };

    this.postService.doPost(APIPath.OTP_SEND, payload)
      .subscribe({
        next: (res: any) => {
          this.isLoading = false;
          if (res?.success) {
            localStorage.setItem('loginOtpTarget', this.phone.trim());
            this.step = 'otp';
            this.startTimer();
          } else {
            this.phoneError = res?.message || 'Failed to send OTP. Please try again.';
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.phoneError = 'Failed to send OTP. Please try again.';
          this.cdr.markForCheck();
        }
      });
  }

  submitOtp(): void {
    const otpCode = this.otpval1 + this.otpval2 + this.otpval3 + this.otpval4 + this.otpval5 + this.otpval6;
    const target = localStorage.getItem('loginOtpTarget') || this.phone;

    const payload = { requestObject: { emailId: target, otp: otpCode } };

    this.postService.doPost(APIPath.OTP_VALIDATE, payload)
      .subscribe({
        next: (res: any) => {
          if (res?.success) {
            localStorage.removeItem('loginOtpTarget');
            this.postService.openSnackBar(res.message || 'Login successful', 'SUCCESS');
            this.router.navigate(['/core/dashboard']);
          } else {
            this.postService.openSnackBar(res?.message || 'OTP verification failed', 'ERROR');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.postService.openSnackBar('Login failed. Please try again.', 'ERROR');
          this.cdr.markForCheck();
        }
      });
  }

  startTimer(): void {
    this.seconds = 60;
    this.updateFormattedTime();
    clearInterval(this.intervalId);
    this.intervalId = setInterval(() => {
      this.seconds--;
      this.updateFormattedTime();
      if (this.seconds <= 0) {
        clearInterval(this.intervalId);
      }
      this.cdr.markForCheck();
    }, 1000);
  }

  resetTimer(): void {
    this.otpval1 = this.otpval2 = this.otpval3 = this.otpval4 = this.otpval5 = this.otpval6 = '';
    this.sendOtp();
  }

  updateFormattedTime(): void {
    const mins = Math.floor(this.seconds / 60);
    const secs = this.seconds % 60;
    this.formattedTime = `${mins}:${secs < 10 ? '0' + secs : secs}`;
  }

  movetoNext(event: KeyboardEvent): void {
    const pattern = /^[0-9]+$/;
    if (!pattern.test(event.key)) {
      event.preventDefault();
    }
  }

  move(e: KeyboardEvent, prev: any, current: any, next: any): void {
    if (current.value.length === Number(current.getAttribute('maxlength')) && next !== '') {
      next.focus();
    }
    if (e.key === 'Backspace' && prev !== '') {
      prev.focus();
    }
  }

  get maskedTarget(): string {
    const t = localStorage.getItem('loginOtpTarget') || this.phone;
    if (!t) return '';
    if (t.includes('@')) {
      const [user, domain] = t.split('@');
      return user.substring(0, 2) + '••' + user.slice(-1) + '@' + domain;
    }
    return t.substring(0, 3) + ' ••••• ' + t.slice(-3);
  }

  get isOtpComplete(): boolean {
    return !!(this.otpval1 && this.otpval2 && this.otpval3 && this.otpval4 && this.otpval5 && this.otpval6);
  }

  goBackToLogin(): void {
    this.router.navigate(['/auth/login']);
  }

  goBackToPhone(): void {
    clearInterval(this.intervalId);
    this.step = 'phone';
    this.otpval1 = this.otpval2 = this.otpval3 = this.otpval4 = this.otpval5 = this.otpval6 = '';
    this.cdr.markForCheck();
  }
}

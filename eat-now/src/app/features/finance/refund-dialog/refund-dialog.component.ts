import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatIconModule } from '@angular/material/icon';
import { PaymentService } from '../../../shared/services/payment.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { PaymentItem } from '../finance.model';
import { paidPaise, refundablePaise, refundedRupees } from './refund.utils';

export interface RefundDialogData {
  payment: PaymentItem;
}

/** Closes with the refund transaction returned by /payments/refund, or nothing when cancelled. */
export type RefundDialogResult = PaymentItem | true | undefined;

type RefundMode = 'FULL' | 'PARTIAL';

@Component({
  selector: 'app-refund-dialog',
  standalone: true,
  imports: [MatIconModule, CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatRadioModule, InrPipe],
  templateUrl: './refund-dialog.component.html',
  styleUrls: ['./refund-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RefundDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly paymentService = inject(PaymentService);
  private readonly apiService = inject(ApiService);

  payment: PaymentItem;
  isRefreshing = false;
  isSaving = false;

  readonly form = this.fb.nonNullable.group({
    mode: this.fb.nonNullable.control<RefundMode>('FULL'),
    amount: this.fb.control<number | null>(null),
    reason: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(5000), Validators.pattern(/\S/)])
  });

  constructor(
    private dialogRef: MatDialogRef<RefundDialogComponent, RefundDialogResult>,
    @Inject(MAT_DIALOG_DATA) public data: RefundDialogData
  ) {
    this.payment = data.payment;
  }

  ngOnInit(): void {
    this.applyAmountValidators();
    this.form.controls.mode.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.applyAmountValidators());

    // Refresh the transaction so the refundable amount reflects refunds made since the list loaded.
    if (this.payment?.id) {
      this.isRefreshing = true;
      this.paymentService.getPaymentInquiry(this.payment.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            if (res?.success && res.data) {
              this.payment = res.data;
              this.applyAmountValidators();
            }
            this.isRefreshing = false;
            this.cdr.markForCheck();
          },
          error: () => {
            this.isRefreshing = false;
            this.cdr.markForCheck();
          }
        });
    }
  }

  get paidAmount(): number {
    return paidPaise(this.payment) / 100;
  }

  get refundedAmount(): number {
    return refundedRupees(this.payment);
  }

  /** Still refundable, in rupees: amount - refundedPaise / 100. */
  get refundableAmount(): number {
    return refundablePaise(this.payment) / 100;
  }

  get isPartial(): boolean {
    return this.form.controls.mode.value === 'PARTIAL';
  }

  get isOnline(): boolean {
    return (this.payment.paymentMode || '').toUpperCase() === 'ONLINE';
  }

  get refundNowAmount(): number {
    return this.isPartial ? Number(this.form.controls.amount.value) || 0 : this.refundableAmount;
  }

  private applyAmountValidators(): void {
    const ctrl = this.form.controls.amount;
    if (this.isPartial) {
      ctrl.setValidators([Validators.required, Validators.min(0.01), this.maxRefundableValidator(), this.twoDecimalsValidator()]);
    } else {
      ctrl.clearValidators();
    }
    ctrl.updateValueAndValidity({ emitEvent: false });
  }

  private maxRefundableValidator(): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const v = Number(c.value);
      if ((c.value === null || c.value === undefined) || c.value === '' || isNaN(v)) return null;
      return Math.round(v * 100) > refundablePaise(this.payment) ? { maxRefundable: true } : null;
    };
  }

  private twoDecimalsValidator(): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      if ((c.value === null || c.value === undefined) || c.value === '') return null;
      return /^\d+(\.\d{1,2})?$/.test(String(c.value)) ? null : { decimals: true };
    };
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onConfirm(): void {
    if (this.isSaving) return;
    this.form.markAllAsTouched();
    if (this.form.invalid || this.refundableAmount <= 0) return;

    const { reason, amount } = this.form.getRawValue();
    // Full refund: leave the amount out so the backend refunds everything not yet refunded.
    const refundAmount = this.isPartial ? Number(amount) : null;

    this.isSaving = true;
    this.form.disable({ emitEvent: false });
    this.cdr.markForCheck();

    this.paymentService.refund(this.payment.id, refundAmount, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res?.success) {
            this.apiService.openSnackBar(res.message && res.message !== 'Success'
              ? res.message
              : (this.isOnline ? 'Refund started through Razorpay.' : 'Refund recorded.'), 'SUCCESS');
            this.dialogRef.close(res.data ?? true);
            return;
          }
          this.form.enable({ emitEvent: false });
          this.applyAmountValidators();
          this.apiService.openSnackBar(res?.message || 'Refund could not be processed.', 'ERROR');
          this.cdr.markForCheck();
        },
        error: () => {
          // ApiService already showed the backend message.
          this.isSaving = false;
          this.form.enable({ emitEvent: false });
          this.applyAmountValidators();
          this.cdr.markForCheck();
        }
      });
  }
}

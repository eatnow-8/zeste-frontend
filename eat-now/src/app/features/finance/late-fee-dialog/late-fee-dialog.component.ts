import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ApiService } from '../../../common-library/services/api.service';
import { LateFeeRule, PaymentService } from '../../../shared/services/payment.service';

const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;

/** Late-fee rule of the signed-in hostel: closes with true once saved. */
@Component({
  selector: 'app-late-fee-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSlideToggleModule],
  templateUrl: './late-fee-dialog.component.html',
  styleUrls: ['./late-fee-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LateFeeDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly paymentService = inject(PaymentService);
  private readonly apiService = inject(ApiService);
  private readonly dialogRef = inject<MatDialogRef<LateFeeDialogComponent, boolean>>(MatDialogRef);

  isLoading = true;
  isSaving = false;

  readonly form = this.fb.nonNullable.group({
    enabled: [false],
    perDay: [0, [Validators.min(0), Validators.max(10000), Validators.pattern(TWO_DECIMALS)]],
    graceDays: [3, [Validators.required, Validators.min(0), Validators.max(60), Validators.pattern(/^\d+$/)]],
    maxAmount: [0, [Validators.min(0), Validators.pattern(TWO_DECIMALS)]]
  });

  ngOnInit(): void {
    // Drops the "more than 0" error when the rule is switched off or on.
    this.form.controls.enabled.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.perDay.updateValueAndValidity());

    this.paymentService.getLateFeeRule().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        if (res?.success && res.data) {
          this.form.patchValue({
            enabled: !!res.data.enabled,
            perDay: Number(res.data.perDay) || 0,
            graceDays: res.data.graceDays ?? 3,
            maxAmount: Number(res.data.maxAmount) || 0
          });
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  get enabled(): boolean {
    return this.form.controls.enabled.value;
  }

  /** Example shown under the form, so the owner sees what the rule does. */
  get example(): string {
    const { perDay, graceDays, maxAmount } = this.form.getRawValue();
    if (!perDay) return '';
    const capNote = maxAmount > 0 ? `, up to ₹${maxAmount} in total` : '';
    return `The resident owes ₹${perDay} for each day the rent is late, starting ${graceDays} day(s) after the due date${capNote}.`;
  }

  onSave(): void {
    const value = this.form.getRawValue();
    if (value.enabled && !(value.perDay > 0)) {
      this.form.controls.perDay.setErrors({ notPositive: true });
      this.form.controls.perDay.markAsTouched();
      return;
    }
    if (this.form.invalid) return;
    this.isSaving = true;
    const rule: LateFeeRule = { ...value, perDay: Number(value.perDay), graceDays: Number(value.graceDays), maxAmount: Number(value.maxAmount) };
    this.paymentService.saveLateFeeRule(rule).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res?.success) {
          this.apiService.openSnackBar('Late fee rule saved', 'SUCCESS');
          this.dialogRef.close(true);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSaving = false;
        this.cdr.markForCheck();
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}

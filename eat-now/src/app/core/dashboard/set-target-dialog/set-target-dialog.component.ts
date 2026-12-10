import { parseIsoDate, toIsoMonthString } from '../../../common-library/utils/date-input';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_FORMATS, MatDateFormats } from '@angular/material/core';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../../common-library/services/api.service';
import { RevenueTargetService } from '../revenue-target.service';
import { RevenueTarget } from '../revenue-target.models';

const MONTH_PICKER_FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { year: 'numeric', month: 'long' },
    monthYearLabel: { year: 'numeric', month: 'short' },
    dateA11yLabel: { year: 'numeric', month: 'long' },
    monthYearA11yLabel: { year: 'numeric', month: 'long' }
  }
};

export interface SetTargetDialogData {
  /** Month to preselect, yyyy-MM. */
  month: string;
  /** Current target of that month, if any. */
  targetAmount?: number | null;
}

/** Owner / finance: set the monthly revenue target (dashboard/targets/set). */
@Component({
  selector: 'app-set-target-dialog',
  standalone: true,
  imports: [MatIconModule, CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatDatepickerModule],
  // The month picker shows "March 2026" instead of a full date.
  providers: [{ provide: MAT_DATE_FORMATS, useValue: MONTH_PICKER_FORMATS }],
  templateUrl: './set-target-dialog.component.html',
  styleUrls: ['./set-target-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SetTargetDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly targetService = inject(RevenueTargetService);
  private readonly apiService = inject(ApiService);

  isSaving = false;

  readonly form = this.fb.group({
    month: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/^\d{4}-(0[1-9]|1[0-2])$/)]),
    targetAmount: this.fb.control<number | null>(null, [Validators.required, Validators.min(1), Validators.max(1_000_000_000)])
  });

  constructor(
    private dialogRef: MatDialogRef<SetTargetDialogComponent, RevenueTarget | true>,
    @Inject(MAT_DIALOG_DATA) public data: SetTargetDialogData
  ) {
    this.form.setValue({ month: data?.month || '', targetAmount: data?.targetAmount ?? null });
  }

  /** The selected 'yyyy-MM' as a Date, for the month picker. */
  get monthDate(): Date | null {
    return parseIsoDate(this.form.controls.month.value ? `${this.form.controls.month.value}-01` : null);
  }

  /** Month view: store 'yyyy-MM' and close without going down to the day view. */
  onMonthSelected(month: Date, picker: MatDatepicker<Date>): void {
    this.form.controls.month.setValue(toIsoMonthString(month));
    this.form.controls.month.markAsTouched();
    picker.close();
    this.cdr.markForCheck();
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (this.isSaving) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { month, targetAmount } = this.form.getRawValue();
    this.isSaving = true;
    this.form.disable({ emitEvent: false });
    this.cdr.markForCheck();
    this.targetService.set({ month, targetAmount: Number(targetAmount), currency: 'INR' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isSaving = false;
          if (res?.success) {
            this.apiService.openSnackBar('Revenue target saved.', 'SUCCESS');
            this.dialogRef.close(res.data ?? true);
            return;
          }
          this.form.enable({ emitEvent: false });
          this.apiService.openSnackBar(res?.message || 'Target could not be saved.', 'ERROR');
          this.cdr.markForCheck();
        },
        error: () => {
          this.isSaving = false;
          this.form.enable({ emitEvent: false });
          this.cdr.markForCheck();
        }
      });
  }
}

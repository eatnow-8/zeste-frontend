import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';

export interface StayDateDialogData {
  mode: 'CHECKIN' | 'PLAN_CHECKOUT';
  tenantId: string;
  tenantName: string;
  /** Pre-filled ISO date (current planned check-out). */
  date?: string | null;
}

const isoToday = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Staff: record a resident's actual check-in date, or set / change the planned check-out date for them. */
@Component({
  selector: 'app-stay-date-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule],
  templateUrl: './stay-date-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StayDateDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly stay = inject(StayService);
  private readonly api = inject(ApiService);

  readonly today = isoToday();
  /** One year ahead, as the server allows. */
  readonly latest = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
  saving = false;
  readonly form = this.fb.nonNullable.group({
    date: [this.data.date || this.today, Validators.required],
    reason: ['', Validators.maxLength(500)]
  });

  constructor(private ref: MatDialogRef<StayDateDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: StayDateDialogData) { }

  get isCheckin(): boolean {
    return this.data.mode === 'CHECKIN';
  }

  save(): void {
    if (this.form.invalid || this.saving) return;
    const { date, reason } = this.form.getRawValue();
    this.saving = true;
    const call = this.isCheckin
      ? this.stay.markCheckin(this.data.tenantId, date)
      : this.stay.requestCheckout({ tenantId: this.data.tenantId, expectedCheckOutDate: date, reason: reason.trim() || undefined });
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.api.openSnackBar(this.isCheckin ? 'Check-in recorded.' : 'Check-out date saved.', 'SUCCESS');
          this.ref.close(true);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.saving = false;
        this.cdr.markForCheck();
      }
    });
  }

  cancel(): void {
    this.ref.close(false);
  }
}

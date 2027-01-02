import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { toDate, toIsoDate } from '../../../shared/utils/form-panel';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BedStay } from '../../../shared/services/stay.models';

export interface ReserveBedDialogData {
  /** Leave out to book before a bed is known. */
  bed?: BedStay;
}

const isoOf = (d: Date): string => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Reserve a bed for a named person from a date (not before the bed is free), usually against an advance. */
@Component({
  selector: 'app-reserve-bed-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './reserve-bed-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReserveBedDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly stay = inject(StayService);
  private readonly api = inject(ApiService);

  readonly bed = this.data.bed;
  /** Earliest allowed start: today for a free bed, the resident's check-out date otherwise. */
  readonly minFrom = toDate(this.bed?.availableFrom || isoOf(new Date()));
  /** One year ahead, as the server allows. */
  readonly maxDate = new Date(Date.now() + 365 * 86400000);
  readonly modes = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD'];
  saving = false;

  readonly form = this.fb.group({
    fullName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(100)]),
    phone: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/^[0-9+\-\s]{7,15}$/)]),
    email: this.fb.nonNullable.control('', [Validators.email, Validators.maxLength(100)]),
    reservedFrom: this.fb.control<Date | null>(this.minFrom, Validators.required),
    holdUntil: this.fb.control<Date | null>(null),
    advanceAmount: this.fb.nonNullable.control(0, [Validators.min(0)]),
    advanceMode: this.fb.nonNullable.control('CASH'),
    notes: this.fb.nonNullable.control('', Validators.maxLength(1000))
  });

  constructor(private ref: MatDialogRef<ReserveBedDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: ReserveBedDialogData) { }

  save(): void {
    if (this.saving) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; } // shows the red messages under each field
    const v = this.form.getRawValue();
    this.saving = true;
    this.stay.reserve({
      bedId: this.bed?.bedId,
      fullName: v.fullName.trim(),
      phone: v.phone.trim(),
      email: v.email.trim() || undefined,
      reservedFrom: toIsoDate(v.reservedFrom),
      holdUntil: v.holdUntil ? toIsoDate(v.holdUntil) : undefined,
      advanceAmount: Number(v.advanceAmount) || 0,
      advanceMode: Number(v.advanceAmount) > 0 ? v.advanceMode : undefined,
      notes: v.notes.trim() || undefined
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.api.openSnackBar(this.bed ? 'Bed reserved.' : 'Booked. Assign a bed when one is known.', 'SUCCESS');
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

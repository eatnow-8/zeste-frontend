import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BedStay } from '../../../shared/services/stay.models';

export interface ReserveBedDialogData {
  bed: BedStay;
}

const isoOf = (d: Date): string => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Reserve a bed for a named person from a date (not before the bed is free), usually against an advance. */
@Component({
  selector: 'app-reserve-bed-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule],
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
  readonly minFrom = this.bed.availableFrom || isoOf(new Date());
  readonly modes = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD'];
  saving = false;

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s]{7,15}$/)]],
    email: ['', [Validators.email, Validators.maxLength(100)]],
    reservedFrom: [this.minFrom, Validators.required],
    holdUntil: [''],
    advanceAmount: [0, [Validators.min(0)]],
    advanceMode: ['CASH'],
    notes: ['', Validators.maxLength(1000)]
  });

  constructor(private ref: MatDialogRef<ReserveBedDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: ReserveBedDialogData) { }

  save(): void {
    if (this.form.invalid || this.saving) return;
    const v = this.form.getRawValue();
    this.saving = true;
    this.stay.reserve({
      bedId: this.bed.bedId,
      fullName: v.fullName.trim(),
      phone: v.phone.trim(),
      email: v.email.trim() || undefined,
      reservedFrom: v.reservedFrom,
      holdUntil: v.holdUntil || undefined,
      advanceAmount: Number(v.advanceAmount) || 0,
      advanceMode: Number(v.advanceAmount) > 0 ? v.advanceMode : undefined,
      notes: v.notes.trim() || undefined
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.api.openSnackBar('Bed reserved.', 'SUCCESS');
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

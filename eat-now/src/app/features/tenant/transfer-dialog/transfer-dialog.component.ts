import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { StayService } from '../../../shared/services/stay.service';
import { BedTransferService } from '../../../shared/services/bed-transfer.service';
import { BedStay } from '../../../shared/services/stay.models';
import { ApiService } from '../../../common-library/services/api.service';
import { trackRow } from '../../../common-library/utils/track-by';

export interface TransferDialogData {
  tenantId: string;
  tenantName: string;
  roomNumber?: string;
  bedNumber?: number;
  rentAmount?: number;
}

const isoToday = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Staff: move an active resident to another vacant bed, optionally with a new monthly rent. */
@Component({
  selector: 'app-transfer-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule],
  templateUrl: './transfer-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransferDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly stay = inject(StayService);
  private readonly transfers = inject(BedTransferService);
  private readonly api = inject(ApiService);

  readonly trackRow = trackRow;
  readonly today = isoToday();
  vacantBeds: BedStay[] = [];
  loading = true;
  saving = false;
  readonly form = this.fb.nonNullable.group({
    toBedId: ['', Validators.required],
    transferDate: [this.today, Validators.required],
    newRent: [null as number | null, Validators.min(1)],
    reason: ['', Validators.maxLength(500)]
  });

  constructor(private ref: MatDialogRef<TransferDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: TransferDialogData) { }

  ngOnInit(): void {
    this.stay.beds().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.vacantBeds = (res?.data ?? []).filter(b => b.status === 'AVAILABLE' && !b.reservationId);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  save(): void {
    if (this.form.invalid || this.saving) return;
    const { toBedId, transferDate, newRent, reason } = this.form.getRawValue();
    this.saving = true;
    this.transfers.transfer({
      tenantId: this.data.tenantId, toBedId, transferDate,
      ...(newRent ? { newRent } : {}), ...(reason.trim() ? { reason: reason.trim() } : {})
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.api.openSnackBar('Resident transferred.', 'SUCCESS');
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

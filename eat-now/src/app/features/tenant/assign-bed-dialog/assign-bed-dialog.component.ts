import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ApiService } from '../../../common-library/services/api.service';
import { StayService } from '../../../shared/services/stay.service';
import { BedReservation, BedStay } from '../../../shared/services/stay.models';
import { toIsoDate } from '../../../shared/utils/form-panel';

/** Gives a booking its bed, or moves it to another one. */
@Component({
  selector: 'app-assign-bed-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Choose a bed for {{ booking.fullName }}</h2>
    <mat-dialog-content>
      <p class="text-muted mb-2">Beds free by {{ from | date: 'dd MMM yyyy' }}</p>
      <mat-form-field appearance="outline" class="w-100" *ngIf="beds.length; else none">
        <mat-select [value]="bedId" (selectionChange)="bedId = $event.value" aria-label="Bed" placeholder="Select a bed">
          <mat-option *ngFor="let b of beds" [value]="b.bedId">Room {{ b.roomNumber }} · Bed {{ b.bedNumber }}</mat-option>
        </mat-select>
      </mat-form-field>
      <ng-template #none><p>{{ loading ? 'Loading beds…' : 'No bed is free by that date.' }}</p></ng-template>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn-cancel" (click)="ref.close(false)">Cancel</button>
      <button type="button" class="btn-save" (click)="save()" [disabled]="!bedId || saving">Assign bed</button>
    </mat-dialog-actions>`
})
export class AssignBedDialogComponent implements OnInit {
  readonly booking = inject<BedReservation>(MAT_DIALOG_DATA);
  readonly ref = inject<MatDialogRef<AssignBedDialogComponent, boolean>>(MatDialogRef);
  private readonly stay = inject(StayService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  /** The arrival date, or today once that has passed. */
  readonly from = [this.booking.reservedFrom, toIsoDate(new Date())].sort()[1];
  beds: BedStay[] = [];
  bedId = '';
  loading = true;
  saving = false;

  ngOnInit(): void {
    this.stay.beds().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.beds = (res?.data || []).filter(b => b.reservable && !!b.availableFrom && b.availableFrom <= this.from);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    if (!this.bedId || this.saving) return;
    this.saving = true;
    this.stay.assignBed(this.booking.id, this.bedId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        this.cdr.markForCheck();
        if (res?.success) {
          this.api.openSnackBar('Bed assigned.', 'SUCCESS');
          this.ref.close(true);
        }
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }
}

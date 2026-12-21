import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { RoomChange, RoomChangeService } from '../../shared/services/room-change.service';
import { ApiService } from '../../common-library/services/api.service';

/** Approve a room change; the rent can be adjusted and applies from the resident's next bill. */
@Component({
  selector: 'app-room-change-approve-dialog',
  standalone: true,
  imports: [InrPipe, CommonModule, FormsModule],
  templateUrl: './approve-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomChangeApproveDialogComponent {
  private readonly service = inject(RoomChangeService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  newRent: number;
  note = '';
  saving = false;

  constructor(private ref: MatDialogRef<RoomChangeApproveDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: RoomChange) {
    this.newRent = data.newRent;
  }

  get valid(): boolean { return this.newRent !== null && Number(this.newRent) >= 0; }

  save(): void {
    if (!this.valid || this.saving) return;
    this.saving = true;
    this.service.approve(this.data.id, Number(this.newRent), this.note.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res.success) { this.api.openSnackBar('Room change approved.', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  close(): void { this.ref.close(false); }
}

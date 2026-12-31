import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { RoomChange, RoomChangeService } from '../../shared/services/room-change.service';
import { ApiService } from '../../common-library/services/api.service';

@Component({
  selector: 'app-room-change-reject-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reject-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomChangeRejectDialogComponent {
  private readonly service = inject(RoomChangeService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  note = '';
  saving = false;
  /** Calling off an approved, scheduled move is a cancellation, not a refusal. */
  get cancelling(): boolean { return this.data.status === 'SCHEDULED'; }

  constructor(private ref: MatDialogRef<RoomChangeRejectDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: RoomChange) {}

  save(): void {
    if (this.saving) return;
    this.saving = true;
    this.service.reject(this.data.id, this.note.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res.success) { this.api.openSnackBar(this.cancelling ? 'Planned move cancelled.' : 'Room change rejected.', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  close(): void { this.ref.close(false); }
}

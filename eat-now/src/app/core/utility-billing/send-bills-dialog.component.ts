import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { RoomBill, UtilityService, UtilityType } from '../../shared/services/utility.service';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface SendBillsData { month: string; type: UtilityType; bills: RoomBill[]; }

const isoToday = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Pick meters (all by default), then send their bills now or on a chosen day. */
@Component({
  selector: 'app-send-bills-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule],
  templateUrl: './send-bills-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SendBillsDialogComponent {
  private readonly service = inject(UtilityService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly today = isoToday();
  selected = new Set<string>();
  mode: 'now' | 'later' = 'now';
  sendOn = '';
  saving = false;

  constructor(private ref: MatDialogRef<SendBillsDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: SendBillsData) {
    this.selected = new Set(data.bills.map(b => b.meterId));
  }

  get allSelected(): boolean { return this.selected.size === this.data.bills.length; }
  toggleAll(): void { this.selected = this.allSelected ? new Set() : new Set(this.data.bills.map(b => b.meterId)); }
  toggle(id: string): void { this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
  get canSend(): boolean { return !!this.selected.size && (this.mode === 'now' || this.sendOn > this.today) && !this.saving; }

  send(): void {
    if (!this.canSend) return;
    this.saving = true;
    // All rooms picked: send the whole month (an empty list means every room).
    const ids = this.allSelected ? [] : [...this.selected];
    this.service.send(this.data.month, this.data.type, ids, this.mode === 'later' ? this.sendOn : undefined)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.saving = false;
          if (res?.success) { this.api.openSnackBar(res.message || 'Done', 'SUCCESS'); this.ref.close(true); }
          this.cdr.markForCheck();
        },
        error: () => { this.saving = false; this.cdr.markForCheck(); }
      });
  }

  cancel(): void { this.ref.close(false); }
}

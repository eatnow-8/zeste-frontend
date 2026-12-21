import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { Agreement, AgreementsService } from '../../shared/services/agreements.service';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface SendAgreementsData { rows: Agreement[]; resend: boolean; }

/** Pick agreements (all by default) and send them, or remind tenants who have not accepted, in one go. */
@Component({
  selector: 'app-send-agreements-dialog',
  standalone: true,
  imports: [InrPipe, CommonModule, MatDialogModule],
  templateUrl: './send-agreements-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SendAgreementsDialogComponent {
  private readonly service = inject(AgreementsService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  selected: Set<string>;
  saving = false;

  constructor(private ref: MatDialogRef<SendAgreementsDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: SendAgreementsData) {
    this.selected = new Set(data.rows.map(d => d.id!));
  }

  get drafts(): Agreement[] { return this.data.rows; }

  get allSelected(): boolean { return this.selected.size === this.drafts.length; }
  toggleAll(): void { this.selected = this.allSelected ? new Set() : new Set(this.drafts.map(d => d.id!)); }
  toggle(id: string): void { this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }

  send(): void {
    if (!this.selected.size || this.saving) return;
    this.saving = true;
    const ids = [...this.selected];
    const call = (this.data.resend ? this.service.resend(ids) : this.service.sendMany(ids)) as Observable<ApiResponse<{ sent?: number; resent?: number }>>;
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        const d = res?.data;
        if (res?.success) { this.api.openSnackBar(`${this.data.resend ? 'Reminded' : 'Sent to'} ${d?.sent ?? d?.resent ?? 0} tenant(s).`, 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}

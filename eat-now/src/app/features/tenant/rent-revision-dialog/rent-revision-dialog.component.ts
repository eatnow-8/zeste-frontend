import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { RentRevision, SettlementService } from '../../../shared/services/settlement.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { trackRow } from '../../../common-library/utils/track-by';

export interface RentRevisionDialogData {
  tenantId: string;
  tenantName: string;
}

const isoToday = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Staff: change a resident's monthly rent from a date. Rent ledgers already generated never change. */
@Component({
  selector: 'app-rent-revision-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
<div class="modal-header">
  <p class="f-18-m mb-0">Revise rent</p>
  <small class="text-muted">{{ data.tenantName }}<ng-container *ngIf="currentRent !== null"> · now {{ currentRent | inr }}</ng-container></small>
</div>
<form [formGroup]="form" (ngSubmit)="save()">
  <div class="modal-body">
    <label class="field-label required" for="rr-rent">New monthly rent</label>
    <input id="rr-rent" type="number" min="1" step="0.01" class="form-control" formControlName="rentAmount" />
    <label class="field-label required mt-3" for="rr-date">Effective from</label>
    <input id="rr-date" type="date" class="form-control" formControlName="effectiveFrom" />
    <div class="f-12-r text-muted mt-1">Rent bills due on or after this date use the new rent. Bills already created are not changed.</div>
    <label class="field-label mt-3" for="rr-reason">Reason (optional)</label>
    <textarea id="rr-reason" class="form-control" rows="2" maxlength="500" formControlName="reason"></textarea>

    <ng-container *ngIf="revisions.length">
      <div class="f-14-m mt-4 mb-2">History</div>
      <div class="f-12-r d-flex justify-content-between" *ngFor="let r of revisions; trackBy: trackRow">
        <span>From {{ r.effectiveFrom | date: 'dd MMM yyyy' }}</span><span>{{ r.rentAmount | inr }}</span>
      </div>
    </ng-container>
  </div>
  <div class="modal-footer d-flex justify-content-between gap-3">
    <button type="button" class="btn-cancel" (click)="cancel()" [disabled]="saving">Cancel</button>
    <button type="submit" class="btn-save" [disabled]="form.invalid || saving">
      <span *ngIf="saving" class="spinner-border spinner-border-sm" role="status"></span> Save
    </button>
  </div>
</form>`
})
export class RentRevisionDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly service = inject(SettlementService);
  private readonly api = inject(ApiService);

  readonly trackRow = trackRow;
  saving = false;
  currentRent: number | null = null;
  revisions: RentRevision[] = [];
  readonly form = this.fb.group({
    rentAmount: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    effectiveFrom: this.fb.nonNullable.control(isoToday(), Validators.required),
    reason: this.fb.nonNullable.control('', Validators.maxLength(500))
  });

  constructor(private ref: MatDialogRef<RentRevisionDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: RentRevisionDialogData) { }

  ngOnInit(): void {
    this.service.listRentRevisions(this.data.tenantId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success && res.data) {
        this.currentRent = res.data.currentRent;
        this.revisions = res.data.revisions || [];
        this.cdr.markForCheck();
      }
    });
  }

  save(): void {
    if (this.form.invalid || this.saving) return;
    const f = this.form.getRawValue();
    this.saving = true;
    this.service.saveRentRevision({
      tenantId: this.data.tenantId, effectiveFrom: f.effectiveFrom, rentAmount: Number(f.rentAmount),
      reason: f.reason.trim() || undefined
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.api.openSnackBar('Rent revision saved.', 'SUCCESS');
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

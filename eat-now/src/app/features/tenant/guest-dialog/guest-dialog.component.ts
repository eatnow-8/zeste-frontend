import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { LoginService } from '../../../auth/login.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { StayService } from '../../../shared/services/stay.service';
import { BedStay, GuestBill } from '../../../shared/services/stay.models';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { toIsoDate } from '../../../shared/utils/form-panel';
import { ApiResponse } from '../../../common-library/models/api-response.model';

export type GuestDialogData =
  | { mode: 'CHECKIN'; bed: BedStay }
  | { mode: 'EXTEND'; tenantId: string; name: string; leaves: string }
  /** Extra nights already billed (the guest stayed longer): only take the money. */
  | { mode: 'COLLECT'; name: string; bill: GuestBill };

/** Check a short guest in, add nights, or take the money for them. */
@Component({
  selector: 'app-guest-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, InrPipe],
  templateUrl: './guest-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GuestDialogComponent {
  readonly data = inject<GuestDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<GuestDialogComponent, boolean | GuestBill>>(MatDialogRef);
  private readonly stay = inject(StayService);
  private readonly payments = inject(PaymentService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  /** Recording money received needs this; other staff only check the guest in. */
  readonly canCollect = inject(LoginService).hasPermission('BILLING', 'APPROVE');
  readonly idTypes = ['AADHAAR', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID', 'PAN'];
  readonly modes = ['CASH', 'UPI', 'BANK_TRANSFER', 'QR'];
  saving = false;

  readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s]{7,15}$/)]],
    gender: ['', Validators.required],
    idProofType: ['AADHAAR', Validators.required],
    idProofNumber: ['', [Validators.required, Validators.maxLength(30)]],
    days: [1, [Validators.required, Validators.min(1), Validators.max(90), Validators.pattern(/^\d+$/)]],
    paymentChannel: ['CASH'],
    referenceNumber: ['', Validators.maxLength(100)]
  });

  constructor() {
    const off = this.data.mode === 'CHECKIN' ? []
      : ['fullName', 'phone', 'gender', 'idProofType', 'idProofNumber', ...(this.data.mode === 'COLLECT' ? ['days'] : [])];
    off.forEach(name => this.form.get(name)?.disable());
  }

  get title(): string {
    return this.data.mode === 'CHECKIN' ? 'Guest check-in' : this.data.mode === 'EXTEND' ? 'Extend stay' : 'Collect payment';
  }

  /** The date the guest will leave: today (or the current leaving date) plus the days asked for. */
  get leaves(): Date {
    const d = this.data.mode === 'EXTEND' ? new Date(this.data.leaves) : new Date();
    d.setDate(d.getDate() + (Number(this.form.controls.days.value) || 0));
    return d;
  }

  /** Null when only the server knows it (extending). */
  get amount(): number | null {
    if (this.data.mode === 'CHECKIN') return (this.data.bed.nightlyRate || 0) * (Number(this.form.controls.days.value) || 0);
    return this.data.mode === 'COLLECT' ? this.data.bill.amount ?? 0 : null;
  }

  /** Money is taken only once the amount is on screen, so not while extending. */
  get takesPayment(): boolean {
    return this.canCollect && this.data.mode !== 'EXTEND';
  }

  save(): void {
    if (this.saving) return;
    const v = this.form.getRawValue();
    const needsReference = this.takesPayment && v.paymentChannel !== 'CASH' && !v.referenceNumber.trim();
    if (this.form.invalid || needsReference) {
      this.form.markAllAsTouched();
      if (needsReference) this.api.openSnackBar('Enter the payment reference number.', 'ERROR');
      return;
    }
    this.saving = true;
    this.record().pipe(
      switchMap(res => !res?.success ? of(null)
        : this.collect(res.data).pipe(map(paid => ({ paid, bill: res.data })))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: done => {
        this.saving = false;
        this.cdr.markForCheck();
        if (!done) return; // the server's reason is already on screen
        if (this.data.mode === 'EXTEND') {
          this.api.openSnackBar('Stay extended.', 'SUCCESS');
          this.ref.close(done.bill || true);
          return;
        }
        this.api.openSnackBar(done.paid ? 'Saved and payment recorded.' : 'Saved. Payment is still to be recorded in Rent & payments.',
          done.paid ? 'SUCCESS' : 'ERROR');
        this.ref.close(true);
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  private record(): Observable<ApiResponse<GuestBill>> {
    const v = this.form.getRawValue();
    switch (this.data.mode) {
      case 'CHECKIN':
        return this.stay.guestCheckIn({
          bedId: this.data.bed.bedId, fullName: v.fullName.trim(), phone: v.phone.trim(), gender: v.gender,
          idProofType: v.idProofType, idProofNumber: v.idProofNumber.trim(), checkOutDate: toIsoDate(this.leaves)
        });
      case 'EXTEND':
        return this.stay.requestCheckout({ tenantId: this.data.tenantId, expectedCheckOutDate: toIsoDate(this.leaves) });
      default:
        return of({ success: true, data: this.data.bill } as ApiResponse<GuestBill>);
    }
  }

  /** True when the money got recorded. A failure here never undoes the check-in. */
  private collect(bill: GuestBill | undefined): Observable<boolean> {
    if (!this.takesPayment || !bill?.ledgerId || !bill.amount) return of(false);
    const v = this.form.getRawValue();
    return this.payments.recordOfflinePayment(bill.ledgerId, bill.amount, v.paymentChannel, v.referenceNumber.trim() || undefined)
      .pipe(map(res => !!res?.success), catchError(() => of(false)));
  }

  cancel(): void {
    this.ref.close(false);
  }
}

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, filter, of, startWith, switchMap } from 'rxjs';
import {
  AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators
} from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { DepositService } from '../../../shared/services/deposit.service';
import { DepositDeduction, DepositInfo, DepositSettleRequest } from '../../../shared/services/deposit.models';
import { TenantService } from '../../../shared/services/tenant.service';
import { StayService } from '../../../shared/services/stay.service';
import { CheckoutSettlement, SettlementService } from '../../../shared/services/settlement.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { Tenant } from '../../../common-library/model';

export interface MoveOutDialogData {
  tenant: Tenant;
}

type DeductionGroup = FormGroup<{ reason: FormControl<string>; amount: FormControl<number | null> }>;

/** Where the confirm flow stopped, so a retry resumes there (never re-settling a settled deposit). */
type MoveOutStage = 'SETTLE' | 'CHECKOUT' | 'DONE';

/**
 * Resident > Move out. There is no single move-out endpoint, the flow is:
 *  1. deposits/get   -> show the deposit held
 *  2. deposits/settle {tenantId, deductions[{reason, amount}], note} (deductions never more than held;
 *     retrying the same call after a failure is safe: the backend continues)
 *  3. stays/checkout/complete {tenantId, checkOutDate, reason, noticeServed, notes}: deactivates the
 *     resident, frees the bed and closes rent billing in one call.
 * If the settlement succeeded but the check-out failed, "Retry check-out" repeats only step 3.
 */
@Component({
  selector: 'app-move-out-dialog',
  standalone: true,
  imports: [MatIconModule, 
    CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatDatepickerModule, MatNativeDateModule, InrPipe
  ],
  templateUrl: './move-out-dialog.component.html',
  styleUrls: ['../security-deposit-dialog/security-deposit-dialog.component.scss', './move-out-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MoveOutDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly depositService = inject(DepositService);
  private readonly tenantService = inject(TenantService);
  private readonly stayService = inject(StayService);
  private readonly settlementService = inject(SettlementService);
  /** Suggested charges (prorated rent, notice shortfall, lock-in, unpaid dues) for the owner to review. */
  settlement: CheckoutSettlement | null = null;
  private readonly apiService = inject(ApiService);

  readonly steps = ['Deposit', 'Deductions', 'Check-out'];
  step = 0;

  tenant: Tenant;
  deposit: DepositInfo | null = null;
  depositLoading = false;
  /** deposits/get found nothing: there is no deposit to settle, only the check-out is done. */
  noDeposit = false;
  depositMessage = '';

  stage: MoveOutStage = 'SETTLE';
  isWorking = false;
  /** Message of the last failure, shown above the footer with the matching retry button. */
  failure = '';
  /**
   * Body of a settle call that failed with a server / network error. It may have half-run, so the
   * retry resends exactly this body and the deductions are locked.
   */
  private pendingSettle: DepositSettleRequest | null = null;
  private resultChanged = false;

  readonly deductions: FormArray<DeductionGroup> = this.fb.array<DeductionGroup>([], { validators: this.totalWithinHeldValidator() });

  readonly checkoutForm = this.fb.group({
    checkoutDate: this.fb.control<Date | null>(new Date(), Validators.required),
    note: this.fb.nonNullable.control('', Validators.maxLength(5000)),
    reason: this.fb.nonNullable.control('', Validators.maxLength(500)),
    noticeServed: this.fb.nonNullable.control(false)
  });

  readonly minCheckoutDate: Date | null;
  /** Staff record check-outs that happened; a later date is planned from the resident's profile. */
  readonly maxCheckoutDate = new Date();

  constructor(
    private dialogRef: MatDialogRef<MoveOutDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: MoveOutDialogData
  ) {
    this.tenant = data.tenant;
    this.minCheckoutDate = this.tenant?.checkInDate ? new Date(this.tenant.checkInDate) : null;
    // A resident who gave notice has the reason on file: start from it.
    if (this.tenant?.checkOutReason) this.checkoutForm.controls.reason.setValue(this.tenant.checkOutReason);
  }

  ngOnInit(): void {
    this.loadDeposit();
    this.loadSettlement();
  }

  /* ---------------------------- Deposit ---------------------------- */

  loadDeposit(): void {
    if (!this.tenant?.id) return;
    this.depositLoading = true;
    this.depositMessage = '';
    this.cdr.markForCheck();
    this.depositService.get(this.tenant.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.depositLoading = false;
          if (res?.success && res.data?.ledger) {
            this.deposit = { ...res.data, payments: res.data.payments || [], heldAmount: Number(res.data.heldAmount) || 0 };
            this.noDeposit = false;
            // Settled in an earlier attempt: go straight to the check-out.
            if (this.deposit.ledger?.settledAt) this.stage = 'CHECKOUT';
          } else {
            this.deposit = null;
            this.noDeposit = true;
            this.depositMessage = res?.message || 'No security deposit is recorded for this resident.';
          }
          this.deductions.updateValueAndValidity();
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          this.depositLoading = false;
          this.deposit = null;
          this.noDeposit = true;
          this.depositMessage = err?.message || 'No security deposit is recorded for this resident.';
          this.cdr.markForCheck();
        }
      });
  }

  get heldAmount(): number {
    return this.deposit?.heldAmount || 0;
  }

  get alreadySettled(): boolean {
    return !!this.deposit?.ledger?.settledAt;
  }

  /** Settlement is needed when a deposit exists and has not been settled yet. */
  get needsSettlement(): boolean {
    return !!this.deposit && !this.alreadySettled;
  }

  /* --------------------------- Settlement --------------------------- */

  /** Worked out for the date on screen, and again whenever that date changes. */
  private loadSettlement(): void {
    const id = this.tenant?.id;
    if (!id) return;
    const date = this.checkoutForm.controls.checkoutDate;
    date.valueChanges
      .pipe(
        startWith(date.value),
        filter(() => date.valid),
        // A failed preview clears the figures but keeps listening for the next date.
        switchMap(d => this.settlementService.preview(id, this.toIsoDate(d as Date)).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        this.settlement = res?.success ? res.data ?? null : null;
        // Ticked only when the notice really was long enough, unless staff have already chosen.
        const served = this.checkoutForm.controls.noticeServed;
        if (served.pristine) {
          served.setValue(!!this.tenant.noticeGivenOn && this.settlement?.noticeShortfallDays === 0);
        }
        this.cdr.markForCheck();
      });
  }

  /** Charges the deposit deductions do not cover. */
  get stillOwed(): number {
    const s = this.settlement;
    if (!s) return 0;
    if (this.alreadySettled) return s.unpaidDues;
    const notice = this.checkoutForm.controls.noticeServed.value ? s.noticeShortfallCharge : 0;
    const waived = this.waiveDues ? s.unpaidDues : 0;
    const covered = this.needsSettlement ? this.deductionTotal : 0;
    return Math.max(0, Math.round((s.totalCharges - notice - waived - covered) * 100) / 100);
  }

  /** Charges of the settlement that can be deducted: label and amount, zero lines left out. */
  get settlementLines(): { reason: string; amount: number }[] {
    const s = this.settlement;
    if (!s) return [];
    return [
      { reason: 'Unpaid rent dues', amount: s.unpaidDues },
      { reason: `Rent for last ${s.daysStayed} of ${s.daysInMonth} days`, amount: s.proratedRent },
      { reason: `Short notice (${s.noticeShortfallDays} days)`, amount: s.noticeShortfallCharge },
      { reason: 'Lock-in period penalty', amount: s.lockInPenalty }
    ].filter(l => l.amount > 0);
  }

  /** Fills the deductions with the suggested charges (editable), never more than the deposit held. */
  useSettlementAsDeductions(): void {
    if (this.deductionsLocked || this.heldAmount <= 0) return;
    this.deductions.clear();
    let leftPaise = Math.round(this.heldAmount * 100);
    for (const l of this.settlementLines) {
      const paise = Math.min(leftPaise, Math.round(l.amount * 100));
      if (paise <= 0) break;
      this.addDeduction(l.reason, paise / 100);
      leftPaise -= paise;
    }
    this.cdr.markForCheck();
  }

  /* --------------------------- Deductions --------------------------- */

  get deductionRows(): DeductionGroup[] {
    return this.deductions.controls;
  }

  /** The note is part of the settle body: frozen while a half-run settlement waits for its retry. */
  get pendingSettleLocked(): boolean {
    return !!this.pendingSettle;
  }

  get deductionsLocked(): boolean {
    return !!this.pendingSettle || this.stage !== 'SETTLE' || this.isWorking;
  }

  addDeduction(reason = '', amount: number | null = null): void {
    if (this.deductionsLocked) return;
    this.deductions.push(this.fb.group({
      reason: this.fb.nonNullable.control(reason, [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]),
      amount: this.fb.control<number | null>(amount, [Validators.required, Validators.min(0.01), this.twoDecimalsValidator()])
    }));
    this.cdr.markForCheck();
  }

  removeDeduction(index: number): void {
    if (this.deductionsLocked) return;
    this.deductions.removeAt(index);
    this.cdr.markForCheck();
  }

  get deductionTotal(): number {
    const paise = this.deductions.controls.reduce((sum, g) => sum + Math.round((Number(g.controls.amount.value) || 0) * 100), 0);
    return paise / 100;
  }

  get refundDue(): number {
    return Math.max(0, Math.round((this.heldAmount - this.deductionTotal) * 100) / 100);
  }

  get deductionsExceedHeld(): boolean {
    return this.deductions.hasError('exceedsHeld');
  }

  private totalWithinHeldValidator(): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      const arr = c as FormArray<DeductionGroup>;
      const totalPaise = arr.controls.reduce((s, g) => s + Math.round((Number(g.controls.amount.value) || 0) * 100), 0);
      const heldPaise = Math.round((this.deposit?.heldAmount || 0) * 100);
      return totalPaise > heldPaise ? { exceedsHeld: true } : null;
    };
  }

  private twoDecimalsValidator(): ValidatorFn {
    return (c: AbstractControl): ValidationErrors | null => {
      if ((c.value === null || c.value === undefined) || c.value === '') return null;
      return /^\d+(\.\d{1,2})?$/.test(String(c.value)) ? null : { decimals: true };
    };
  }

  trackByIndex(i: number): number {
    return i;
  }

  /* ---------------------------- Wizard ---------------------------- */

  canGoNext(): boolean {
    if (this.step === 0) return !this.depositLoading;
    // Step 2 validation runs in next() so the errors can be shown.
    return this.step === 1;
  }

  next(): void {
    if (this.step === 1 && this.needsSettlement && !this.deductionsLocked) {
      this.deductions.markAllAsTouched();
      if (this.deductions.invalid) return;
    }
    if (this.canGoNext() && this.step < this.steps.length - 1) {
      this.step++;
      this.cdr.markForCheck();
    }
  }

  back(): void {
    if (this.step > 0 && !this.isWorking) {
      this.step--;
      this.cdr.markForCheck();
    }
  }

  /** Label of the main footer button on the last step. */
  get confirmLabel(): string {
    if (this.isWorking) return this.stage === 'SETTLE' ? 'Settling deposit...' : 'Checking out...';
    if (this.failure && this.stage === 'SETTLE' && this.pendingSettle) return 'Retry settlement';
    if (this.failure && this.stage === 'CHECKOUT') return 'Retry check-out';
    return 'Confirm move-out';
  }

  private toIsoDate(d: Date): string {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  waiveDues = false;

  /** Unpaid rent that the deductions do not yet cover (capped at the deposit held): staff must deduct it or waive it. */
  get uncoveredDues(): number {
    const dues = this.settlement?.unpaidDues ?? 0;
    return Math.max(0, Math.round((Math.min(dues, this.heldAmount) - this.deductionTotal) * 100) / 100);
  }

  private buildSettleRequest(): DepositSettleRequest {
    const date = this.checkoutForm.controls.checkoutDate.value;
    const note = this.checkoutForm.controls.note.value.trim()
      || (date ? `Check-out on ${this.toIsoDate(date)}` : '');
    const deductions: DepositDeduction[] = this.deductions.controls.map(g => ({
      reason: g.controls.reason.value.trim(),
      amount: Number(g.controls.amount.value)
    }));
    return { tenantId: this.tenant.id as string, deductions, ...(note ? { note } : {}), ...(this.waiveDues ? { waiveDues: true } : {}) };
  }

  confirm(): void {
    if (this.isWorking || this.stage === 'DONE') return;
    this.checkoutForm.markAllAsTouched();
    if (this.checkoutForm.invalid) return;
    this.failure = '';

    if (this.stage === 'SETTLE' && this.needsSettlement) {
      if (!this.pendingSettle && this.deductions.invalid) {
        this.step = 1;
        this.cdr.markForCheck();
        return;
      }
      this.runSettle(this.pendingSettle ?? this.buildSettleRequest());
    } else {
      if (this.stage === 'SETTLE') this.stage = 'CHECKOUT';
      this.runCheckout();
    }
  }

  private runSettle(request: DepositSettleRequest): void {
    this.isWorking = true;
    this.cdr.markForCheck();
    this.depositService.settle(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (res?.success) {
            this.pendingSettle = null;
            this.resultChanged = true;
            this.stage = 'CHECKOUT';
            this.apiService.openSnackBar(`Deposit settled. Refund due: ₹${this.refundDue.toLocaleString('en-IN')}`, 'SUCCESS');
            this.runCheckout();
            return;
          }
          // Business refusal (e.g. deductions above the held amount): nothing happened, let the user fix it.
          this.isWorking = false;
          this.pendingSettle = null;
          this.failure = res?.message || 'The deposit could not be settled.';
          this.apiService.openSnackBar(this.failure, 'ERROR');
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          // Server / network error: it may have stopped half-way. Retry the very same call.
          this.isWorking = false;
          this.pendingSettle = request;
          this.failure = err?.message || 'Settlement did not finish. Retry to continue it.';
          this.cdr.markForCheck();
        }
      });
  }

  /** One server call: deactivates the resident, frees the bed and closes rent billing. */
  private runCheckout(): void {
    const date = this.checkoutForm.controls.checkoutDate.value;
    if (!this.tenant.id || !date) return;
    const f = this.checkoutForm.getRawValue();
    this.isWorking = true;
    this.cdr.markForCheck();
    this.stayService.completeCheckout({
      tenantId: this.tenant.id,
      checkOutDate: this.toIsoDate(date),
      reason: f.reason.trim() || undefined,
      noticeServed: f.noticeServed,
      // Nothing else records charges the deposit did not cover, so keep the figure with the check-out.
      notes: [this.stillOwed > 0 ? `Still owed at move-out: ₹${this.stillOwed}.` : '', f.note.trim()]
        .filter(Boolean).join(' ').slice(0, 5000) || undefined
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (res?.success) {
            this.resultChanged = true;
            this.finish();
            return;
          }
          this.isWorking = false;
          this.failure = (res?.message || 'The resident could not be checked out.') + (this.deposit ? ' The deposit is already settled: retry the check-out only.' : '');
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          this.isWorking = false;
          this.failure = (err?.message || 'The resident could not be checked out.')
            + (this.deposit ? ' The deposit is already settled: retry the check-out only.' : '');
          this.cdr.markForCheck();
        }
      });
  }

  private finish(): void {
    this.isWorking = false;
    this.stage = 'DONE';
    this.apiService.openSnackBar(`${this.tenant.fullName || 'Resident'} checked out.`, 'SUCCESS');
    this.dialogRef.close(true);
  }

  onCancel(): void {
    if (this.isWorking) return;
    this.dialogRef.close(this.resultChanged);
  }
}

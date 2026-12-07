import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DepositService } from '../../../shared/services/deposit.service';
import { DepositInfo, DepositDeduction } from '../../../shared/services/deposit.models';
import { PaymentService } from '../../../shared/services/payment.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { Tenant } from '../../../common-library/model';
import { PaymentItem } from '../../finance/finance.model';

export interface SecurityDepositDialogData {
  tenant: Tenant;
}

/**
 * Resident > Security deposit: shows the separate deposit ledger (held amount, payments, settlement)
 * from deposits/get, and lets staff create the record (deposits/create) for residents admitted
 * before deposits were tracked.
 */
@Component({
  selector: 'app-security-deposit-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, InrPipe],
  templateUrl: './security-deposit-dialog.component.html',
  styleUrls: ['./security-deposit-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SecurityDepositDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly depositService = inject(DepositService);
  private readonly paymentService = inject(PaymentService);
  private readonly apiService = inject(ApiService);

  tenant: Tenant;
  deposit: DepositInfo | null = null;
  isLoading = false;
  isCreating = false;
  /** Set when deposits/get found no deposit (or failed): the message is shown with the create form. */
  loadMessage = '';
  private created = false;

  readonly createForm = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.min(0.01)])
  });

  constructor(
    private dialogRef: MatDialogRef<SecurityDepositDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: SecurityDepositDialogData
  ) {
    this.tenant = data.tenant;
  }

  ngOnInit(): void {
    if (this.tenant?.securityDeposit) {
      this.createForm.controls.amount.setValue(this.tenant.securityDeposit);
    }
    this.load();
  }

  get isSettled(): boolean {
    const l = this.deposit?.ledger;
    return !!l?.settledAt;
  }

  get payments(): PaymentItem[] {
    return this.deposit?.payments || [];
  }

  deductionLines(): DepositDeduction[] {
    const raw = this.deposit?.ledger?.deductions || [];
    return raw.map(d => typeof d === 'string' ? { reason: d, amount: 0 } : d);
  }

  load(): void {
    if (!this.tenant?.id) return;
    this.isLoading = true;
    this.loadMessage = '';
    this.cdr.markForCheck();
    this.depositService.get(this.tenant.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isLoading = false;
          if (res?.success && res.data?.ledger) {
            this.deposit = { ...res.data, payments: res.data.payments || [], heldAmount: Number(res.data.heldAmount) || 0 };
          } else {
            this.deposit = null;
            this.loadMessage = res?.message || 'No security deposit is recorded for this resident.';
          }
          this.cdr.markForCheck();
        },
        error: (err: Error) => {
          this.isLoading = false;
          this.deposit = null;
          this.loadMessage = err?.message || 'No security deposit is recorded for this resident.';
          this.cdr.markForCheck();
        }
      });
  }

  onCreate(): void {
    if (this.isCreating || !this.tenant?.id || this.createForm.invalid) return;
    const amount = this.createForm.controls.amount.value;
    if (((amount === null || amount === undefined) || amount <= 0) && !this.tenant.securityDeposit) {
      this.apiService.openSnackBar('Enter the deposit amount.', 'WARN');
      return;
    }
    this.isCreating = true;
    this.cdr.markForCheck();
    this.depositService.create(this.tenant.id, amount)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isCreating = false;
          if (res?.success) {
            this.created = true;
            this.apiService.openSnackBar('Deposit record created.', 'SUCCESS');
            this.load();
          } else {
            this.apiService.openSnackBar(res?.message || 'Deposit record could not be created.', 'ERROR');
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.isCreating = false;
          this.cdr.markForCheck();
        }
      });
  }

  onDownloadReceipt(p: PaymentItem): void {
    this.paymentService.saveReceipt(p.id, p.receiptNumber || `deposit-receipt-${p.id}`);
  }

  trackById(_: number, p: PaymentItem): string {
    return p.id;
  }

  trackByIndex(i: number): number {
    return i;
  }

  onClose(): void {
    this.dialogRef.close(this.created);
  }
}

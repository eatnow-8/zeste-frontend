import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { PaymentItem } from '../finance.model';
import { PaymentService } from '../../../shared/services/payment.service';
import { LoginService } from '../../../auth/login.service';
import { RefundDialogComponent, RefundDialogResult } from '../refund-dialog/refund-dialog.component';
import { canDownloadReceipt, canRefundPayment, refundablePaise, refundedRupees } from '../refund-dialog/refund.utils';

export interface PaymentDetailsDialogData {
  payment: PaymentItem;
}

/**
 * Read-only payment details (payments cannot be edited: they are recorded from the rent ledger with
 * payments/offline or paid online). Offers Download receipt and, for owner / finance, Refund.
 * Closes with `true` when a refund was made so the list reloads.
 */
@Component({
  selector: 'app-payment-management-modal',
  templateUrl: './payment-management-modal.component.html',
  styleUrls: ['./payment-management-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentManagementModalComponent {
  private readonly destroyRef = inject(DestroyRef);
  payment: PaymentItem;
  private changed = false;

  constructor(
    public dialogRef: MatDialogRef<PaymentManagementModalComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: PaymentDetailsDialogData,
    private paymentService: PaymentService,
    private loginService: LoginService,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) {
    this.payment = data.payment;
  }

  get canRefund(): boolean {
    return this.loginService.hasPermission('BILLING', 'APPROVE') && canRefundPayment(this.payment);
  }

  get canDownload(): boolean {
    return canDownloadReceipt(this.payment);
  }

  get refundedAmount(): number {
    return refundedRupees(this.payment);
  }

  /** Colour of the hero card and status pill: green = done, amber = waiting, red = failed. */
  get statusTone(): 'success' | 'warning' | 'error' {
    const s = (this.payment.status || '').toUpperCase();
    if (s === 'FAILED' || s === 'ERROR' || s === 'CANCELLED') return 'error';
    if (s === 'INITIATED' || s === 'PENDING' || s === 'CREATED') return 'warning';
    return 'success';
  }

  get statusIcon(): string {
    return { success: 'bi-check-circle-fill', warning: 'bi-hourglass-split', error: 'bi-x-circle-fill' }[this.statusTone];
  }

  get modeIcon(): string {
    const m = (this.payment.paymentMode || '').toLowerCase();
    if (m === 'upi') return 'bi-qr-code';
    if (m.includes('card')) return 'bi-credit-card';
    if (m === 'cash') return 'bi-cash-stack';
    if (m === 'cheque') return 'bi-journal-check';
    if (m === 'neft' || m.includes('bank')) return 'bi-bank';
    return 'bi-globe2';
  }

  get initial(): string {
    return (this.payment.tenantName || '?').trim().charAt(0).toUpperCase();
  }

  /** "Rent payment", "Rent refund": plain words instead of the raw type / purpose codes. */
  get description(): string {
    const purpose = (this.payment.purpose || 'RENT').toLowerCase();
    const type = (this.payment.type || 'PAYMENT').toLowerCase();
    return `${purpose.charAt(0).toUpperCase()}${purpose.slice(1)} ${type}`;
  }

  get refundedPercent(): number {
    return this.payment.amount > 0 ? Math.min(100, Math.round((this.refundedAmount / this.payment.amount) * 100)) : 0;
  }

  get refundableAmount(): number {
    return refundablePaise(this.payment) / 100;
  }

  onDownloadReceipt(): void {
    this.paymentService.saveReceipt(this.payment.id, this.payment.receiptNumber || `receipt-${this.payment.id}`);
  }

  onRefund(): void {
    this.dialog.open<RefundDialogComponent, { payment: PaymentItem }, RefundDialogResult>(RefundDialogComponent, {
      width: '560px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { payment: this.payment }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (!result) return;
      this.changed = true;
      // Reload the original payment so the refunded amount shown here is current.
      this.paymentService.getPaymentInquiry(this.payment.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: res => {
            if (res?.success && res.data) {
              this.payment = res.data;
              this.cdr.markForCheck();
            }
          },
          error: () => this.cdr.markForCheck()
        });
    });
  }

  onClose(): void {
    this.dialogRef.close(this.changed);
  }
}

import { tenantBack } from '../tenant-back';
import { Location } from '@angular/common';
import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LedgerService } from '../../../shared/services/ledger.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TenantFeeLedger, isPayableRentLedger, PaymentOrder, PaymentVerifyResult } from '../../../shared/models/ledger.model';
import { MyUtilityBill, UtilityService } from '../../../shared/services/utility.service';
import { firstValueFrom } from 'rxjs';
import { PaymentItem } from '../../finance/finance.model';
import { HISTORY_STATUSES } from '../payment-row/payment-row.component';

@Component({
  selector: 'app-tenant-pay-rent',
  templateUrl: './tenant-pay-rent.component.html',
  styleUrls: ['./tenant-pay-rent.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantPayRentComponent implements OnInit {
  private readonly location = inject(Location);

  // Current Ledger Data
  currentLedger: TenantFeeLedger | null = null;
  isLoading = false;

  // Payment UI State. Residents can only pay online: the backend refuses offline payments
  // recorded by residents ("Residents cannot record offline payments").
  payableAmount: number = 0;

  isProcessing = false;
  paymentSuccess = false;
  /** True when Razorpay authorised the payment but it is not captured yet (verify returned PENDING). */
  paymentPending = false;
  /** Amount of the payment shown in the result dialog (payableAmount is reset on reload). */
  lastPaidAmount = 0;
  lastTxnId: string | null = null;
  lastReceiptNumber: string | null = null;
  today = new Date();
  /** Electricity / water bills the owner has sent: separate dues, each payable on its own. */
  bills: MyUtilityBill[] = [];
  /** The resident's own payments, newest first (payments/all is limited to the caller's records). */
  history: PaymentItem[] = [];
  historyLoading = false;
  /** Receipt being downloaded (disables its button). */
  downloadingId: string | null = null;
  /** The ledger of the bill being paid (disables its button). */
  payingLedgerId: string | null = null;

  constructor(
    private ledgerService: LedgerService,
    private paymentService: PaymentService,
    private utilityService: UtilityService,
    private snackBar: MatSnackBar,
    private breadcrumbService: BreadcrumbService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  /** How many payments the history card shows before "View all". */
  readonly recentCount = 3;

  get recentHistory(): PaymentItem[] { return this.history.slice(0, this.recentCount); }

  trackById = (_: number, p: PaymentItem): string => p.id;

  goBack(): void {
    tenantBack(this.router, this.location);
  }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Pay Rent', url: '/core/tenant/pay-rent' }
    ]);
    this.loadCurrentLedger();
    this.loadBills();
    this.loadHistory();
  }

  loadHistory(): void {
    this.historyLoading = true;
    this.paymentService.getAllPayments(0, 50).subscribe({
      next: res => {
        const rows = res?.success ? res.data?.records ?? [] : [];
        // Started-but-abandoned orders are noise to a resident.
        this.history = rows
          .filter(p => HISTORY_STATUSES.includes(p.status))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        this.historyLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.historyLoading = false; this.cdr.markForCheck(); }
    });
  }

  downloadHistoryReceipt(p: PaymentItem): void {
    if (!p.receiptNumber || this.downloadingId) return;
    this.downloadingId = p.id;
    this.paymentService.saveReceipt(p.id, p.receiptNumber);
    // saveReceipt shows its own errors; free the button shortly after the request starts.
    setTimeout(() => { this.downloadingId = null; this.cdr.markForCheck(); }, 1500);
    this.cdr.markForCheck();
  }

  /** This month's rent: totalAmount already includes the balance carried forward (oldDueAmount) and any late fee. */
  get currentRent(): number {
    if (!this.currentLedger) return 0;
    return Math.max(0, (Number(this.currentLedger.totalAmount) || 0) - (Number(this.currentLedger.oldDueAmount) || 0)
      - (Number(this.currentLedger.lateFeeAmount) || 0)
      - (Number(this.currentLedger.utilityAmount) || 0));
  }

  loadBills(): void {
    this.utilityService.myBills().subscribe({
      next: res => { this.bills = res?.success ? res.data ?? [] : []; this.cdr.markForCheck(); },
      error: () => { this.bills = []; this.cdr.markForCheck(); }
    });
  }

  get openBills(): MyUtilityBill[] { return this.bills.filter(b => b.dueAmount > 0); }

  billTitle(b: MyUtilityBill): string {
    const kind = b.type === 'WATER' ? 'Water' : b.type === 'COMBINED' ? 'Electricity & water' : 'Electricity';
    return `${kind} bill · ${new Date(b.month + '-01').toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`;
  }

  /** Pays one electricity / water bill in full (its own order, separate from the rent). */
  payBill(b: MyUtilityBill): void {
    if (this.isProcessing || this.payingLedgerId) return;
    this.payingLedgerId = b.ledgerId;
    this.cdr.markForCheck();
    this.startPayment(b.ledgerId, b.dueAmount).finally(() => { this.payingLedgerId = null; this.cdr.markForCheck(); });
  }

  loadCurrentLedger(): void {
    this.isLoading = true;
    // /tenant-fee-ledger/all is unsorted and also holds the deposit and carried-forward ledgers,
    // so fetch the resident's ledgers and pick the latest open rent ledger.
    this.ledgerService.getLedgerAll(0, 100).subscribe({
      next: (res) => {
        const open = (res?.success && res.data?.records ? res.data.records : [])
          .filter(l => isPayableRentLedger(l))
          .sort((a, b) => new Date(b.dueDate as string).getTime() - new Date(a.dueDate as string).getTime());
        this.currentLedger = open.length ? open[0] : null;
        this.payableAmount = this.currentLedger ? this.currentLedger.dueAmount : 0;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        // ApiService already shows the backend message.
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  async onPayNow() {
    if (this.isProcessing || this.payingLedgerId) return; // one checkout at a time
    if (!this.currentLedger || this.payableAmount <= 0) {
      this.snackBar.open('Please enter a valid amount to pay.', 'Close', { duration: 3000 });
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(String(this.payableAmount))) {
      this.snackBar.open('Use at most 2 decimal places.', 'Close', { duration: 3000 });
      return;
    }
    if (this.payableAmount > this.currentLedger.dueAmount) {
      this.snackBar.open('Amount cannot be more than the amount due.', 'Close', { duration: 3000 });
      return;
    }

    this.isProcessing = true;
    this.cdr.markForCheck();
    try {
      await this.startPayment(this.currentLedger.id, this.payableAmount);
    } finally {
      this.isProcessing = false;
      this.cdr.markForCheck();
    }
  }

  /** Opens Razorpay for one ledger (the rent or one bill) and verifies the result. */
  private async startPayment(ledgerId: string, amount: number): Promise<void> {
    try {
      const initiationResponse = await firstValueFrom(this.paymentService.initiatePayment(ledgerId, amount));

      if (initiationResponse?.success && initiationResponse.data) {
        const order: PaymentOrder = initiationResponse.data;
        const paymentResult = await this.paymentService.openRazorpayCheckout(order);

        if (paymentResult && paymentResult.status === 'SUCCESS') {
          await this.verifyAndSuccess(paymentResult, amount);
        }
      }
      // success:false: the backend message is already shown by the global interceptor.
    } catch (error: any) {
      if (error?.status === 'CANCELLED') {
        this.snackBar.open('Payment cancelled.', 'Close', { duration: 3000 });
      } else if (error?.status === 'FAILED') {
        this.snackBar.open(`Payment failed: ${error.error?.description || 'please try again.'}`, 'Close', { duration: 5000 });
      } else if (error?.message?.includes('SDK_LOAD_FAILED')) {
        // checkout.razorpay.com did not load: no internet, an ad blocker, or a network that blocks it.
        this.snackBar.open('Could not load the Razorpay payment window. Check your internet connection or ad blocker and try again.', 'Close', { duration: 6000 });
      } else if (error?.message?.includes('CONFIG_ERROR')) {
        // The order was created but the response carried no Razorpay key.
        this.snackBar.open('Online payment is not set up correctly for this hostel. Please contact the hostel.', 'Close', { duration: 6000 });
      } else {
        // HTTP errors are toasted with the backend message by ApiService.
        console.error('Payment error:', error);
      }
    } finally {
      // Razorpay's callbacks can resolve outside Angular's zone: always flag the view.
      this.cdr.markForCheck();
    }
  }

  private async verifyAndSuccess(paymentResult: any, amount: number) {
    try {
      const res = await firstValueFrom(this.paymentService.verifyPayment(
        paymentResult.razorpay_order_id,
        paymentResult.razorpay_payment_id,
        paymentResult.razorpay_signature
      ));

      if (res?.success) {
        const result: PaymentVerifyResult | undefined = res.data;
        this.lastPaidAmount = amount;
        this.lastTxnId = result?.txnId ?? null;
        this.lastReceiptNumber = null;
        this.paymentPending = result?.status === 'PENDING';
        this.paymentSuccess = !this.paymentPending;
        if (this.paymentSuccess && this.lastTxnId) {
          this.loadReceiptNumber(this.lastTxnId);
        }
        this.cdr.markForCheck();
        this.loadCurrentLedger();
        this.loadBills();
      }
    } catch (err) {
      // "Payment could not be verified" etc. is toasted by ApiService; refresh in case the webhook settled it.
      this.loadCurrentLedger();
      this.loadBills();
    }
  }

  private loadReceiptNumber(txnId: string): void {
    this.paymentService.getPaymentInquiry(txnId).subscribe({
      next: (res) => {
        if (res?.success && this.lastTxnId === txnId) {
          this.lastReceiptNumber = res.data?.receiptNumber ?? null;
          this.cdr.markForCheck();
        }
      },
      error: () => { /* receipt number is optional in the dialog */ }
    });
  }

  downloadReceipt(): void {
    if (this.lastTxnId) {
      this.paymentService.saveReceipt(this.lastTxnId, this.lastReceiptNumber || 'receipt');
    }
  }

  closeReceipt() {
    this.paymentSuccess = false;
    this.paymentPending = false;
  }
}

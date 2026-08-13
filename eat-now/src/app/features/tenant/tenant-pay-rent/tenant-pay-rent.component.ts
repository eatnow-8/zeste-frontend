import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LedgerService } from '../../../shared/services/ledger.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TenantFeeLedger } from '../../../shared/models/ledger.model';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-tenant-pay-rent',
  templateUrl: './tenant-pay-rent.component.html',
  styleUrls: ['./tenant-pay-rent.component.scss']
})
export class TenantPayRentComponent implements OnInit {

  // Current Ledger Data
  currentLedger: TenantFeeLedger | null = null;
  isLoading = false;

  // Payment UI State
  payableAmount: number = 0;
  paymentMode: 'ONLINE' | 'OFFLINE' = 'ONLINE';
  offlineMethod: string = 'UPI'; // Default offline method for mobile
  transactionId: string = '';

  isProcessing = false;
  paymentSuccess = false;
  today = new Date();

  constructor(
    private ledgerService: LedgerService,
    private paymentService: PaymentService,
    private snackBar: MatSnackBar,
    private breadcrumbService: BreadcrumbService,
    private router: Router
  ) { }

  goBack(): void {
    this.router.navigate(['/core/tenant/home']);
  }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Pay Rent', url: '/core/tenant/pay-rent' }
    ]);
    this.loadCurrentLedger();
  }

  loadCurrentLedger(): void {
    this.isLoading = true;
    // Fetch only the most recent ledger item
    this.ledgerService.getLedgerAll(0, 1).subscribe({
      next: (res) => {
        if (res.success && res.data && res.data.records.length > 0) {
          this.currentLedger = res.data.records[0];
          this.payableAmount = this.currentLedger.dueAmount;
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.snackBar.open('Unable to fetch rent details.', 'Close', { duration: 3000 });
      }
    });
  }

  async onPayNow() {
    if (!this.currentLedger || this.payableAmount <= 0) {
      this.snackBar.open('Please enter a valid amount to pay.', 'Close', { duration: 3000 });
      return;
    }

    this.isProcessing = true;

    try {
      if (this.paymentMode === 'ONLINE') {
        this.snackBar.open('Initiating online payment...', 'Close', { duration: 2000 });
        const initiationResponse = await firstValueFrom(this.paymentService.initiatePayment(this.currentLedger.id, this.payableAmount));

        if (initiationResponse.success) {
          const paymentResult = await this.paymentService.openRazorpayCheckout(initiationResponse.data);

          if (paymentResult && paymentResult.status === 'SUCCESS') {
            await this.verifyAndSuccess(paymentResult);
          }
        } else {
          throw new Error(initiationResponse.message || 'Payment initiation failed.');
        }

      } else {
        // Offline Payment Flow
        const res = await firstValueFrom(this.paymentService.recordOfflinePayment(
          this.currentLedger.id,
          this.payableAmount,
          this.offlineMethod,
          this.transactionId || `OFFLINE-${Date.now()}`
        ));

        if (res.success) {
          this.paymentSuccess = true;
          this.loadCurrentLedger();
        } else {
          throw new Error(res.message || 'Failed to record offline payment.');
        }
      }
    } catch (error: any) {
      console.error('Payment error:', error);
      this.snackBar.open(error.message || 'Payment failed. Please try again.', 'Close', { duration: 5000 });
    } finally {
      this.isProcessing = false;
    }
  }

  private async verifyAndSuccess(paymentResult: any) {
    try {
      const res = await firstValueFrom(this.paymentService.verifyPayment(
        paymentResult.razorpay_order_id,
        paymentResult.razorpay_payment_id,
        paymentResult.razorpay_signature
      ));

      if (res.success) {
        this.paymentSuccess = true;
        this.loadCurrentLedger();
      }
    } catch (err) {
      this.snackBar.open('Payment verification in progress. Refreshing...', 'Close', { duration: 3000 });
      this.loadCurrentLedger();
    }
  }

  closeReceipt() {
    this.paymentSuccess = false;
  }
}

import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit } from '@angular/core';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-payment-config',
  templateUrl: './payment-config.component.html',
  styleUrls: ['./payment-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentConfigComponent implements OnInit {
  // Razorpay Configuration
  paymentGatewayEnabled: boolean = true;
  showSecret: boolean = false;
  isVerifying: boolean = false;
  isVerified: boolean = false;
  
  constructor(
    private paymentService: PaymentService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'Payments', url: '/features/config/payment-config' }
    ]);
  }

  gateways = [
    {
      id: 'razorpay',
      name: 'Razorpay',
      logo: 'assets/Images/razorpay-logo.svg',
      description: 'Accept UPI, cards, netbanking, wallets & more across India.',
      connected: true,
      apiKey: 'rzp_test_51N...',
      secretKey: 'sk_test_51N...'
    },
    {
      id: 'stripe',
      name: 'Stripe',
      logo: 'assets/Images/stripe-logo.svg',
      description: 'Accept international payments via cards, Apple Pay & Google Pay.',
      connected: false,
      apiKey: 'pk_test_...',
      secretKey: 'sk_test_...'
    }
  ];

  selectedGateway: any = null;

  connect(gateway: any) {
    this.selectedGateway = { ...gateway, dbId: null };
    this.isVerified = false;

    // Load existing config from API
    const gatewayName = gateway.id.toUpperCase(); // e.g. 'RAZORPAY'
    this.paymentService.getPaymentGateway(gatewayName).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          // Store the database ID so we can call the UPDATE API later
          this.selectedGateway.dbId = res.data.id;
          this.selectedGateway.keyId = res.data.keyId;
          this.selectedGateway.keySecret = res.data.keySecret;
          this.isVerified = true;
          this.paymentGatewayEnabled = res.data.active !== false;
        }
        this.cdr.markForCheck();
      },
      error: (err) => { console.error('Failed to load gateway config', err); this.cdr.markForCheck(); }
    });
  }

  toggleSecret() {
    this.showSecret = !this.showSecret;
  }

  verifyRazorpay() {
    if (!this.selectedGateway.keyId || !this.selectedGateway.keySecret) {
      this.apiService.openSnackBar('Please enter both Key ID and Secret Key', 'ERROR');
      return;
    }

    this.isVerifying = true;
    this.paymentService.verifyRazorpayKeys(this.selectedGateway.keyId, this.selectedGateway.keySecret).subscribe({
      next: (res) => {
        this.isVerifying = false;
        if (res.success && res.data === true) {
          this.isVerified = true;
          this.apiService.openSnackBar('Razorpay keys verified successfully!', 'SUCCESS');
        } else {
          this.isVerified = false;
          this.apiService.openSnackBar(res.message || 'Verification failed. Please check your keys.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: (_err) => {
        this.isVerifying = false;
        this.isVerified = false;
        this.apiService.openSnackBar('An error occurred during verification.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  saveConfig() {
    if (this.selectedGateway.id === 'razorpay' && !this.isVerified) {
      this.apiService.openSnackBar('Please verify your credentials before saving', 'WARN');
      return;
    }

    const gatewayName = this.selectedGateway.id.toUpperCase();
    
    // Branch logic: if dbId exists, UPDATE. Else, CREATE.
    const request$ = this.selectedGateway.dbId 
      ? this.paymentService.updatePaymentGateway(
          this.selectedGateway.dbId,
          this.selectedGateway.keyId,
          this.selectedGateway.keySecret,
          this.paymentGatewayEnabled
        )
      : this.paymentService.savePaymentGateway(
          gatewayName,
          this.selectedGateway.keyId,
          this.selectedGateway.keySecret
        );

    request$.subscribe({
      next: (res) => {
        if (res.success) {
          const idx = this.gateways.findIndex(g => g.id === this.selectedGateway.id);
          if (idx > -1) {
            this.gateways[idx].connected = true;
          }
          this.apiService.openSnackBar(`${this.selectedGateway.name} configuration ${this.selectedGateway.dbId ? 'updated' : 'saved'} successfully`, 'SUCCESS');
          this.selectedGateway = null;
        } else {
          this.apiService.openSnackBar(res.message || 'Action failed', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Config error:', err);
        this.apiService.openSnackBar('Error processing configuration', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }
}

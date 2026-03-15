import { Component } from '@angular/core';
import { PaymentService } from '../../../shared/services/payment.service';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-payment-config',
  templateUrl: './payment-config.component.html',
  styleUrls: ['./payment-config.component.scss']
})
export class PaymentConfigComponent {
  // Razorpay Configuration
  paymentGatewayEnabled: boolean = true;
  showSecret: boolean = false;
  isVerifying: boolean = false;
  isVerified: boolean = false;
  
  constructor(
    private paymentService: PaymentService,
    private apiService: ApiService
  ) {}

  gateways = [
    {
      id: 'razorpay',
      name: 'Razorpay',
      logo: 'https://cdn.razorpay.com/logo.svg',
      connected: true,
      apiKey: 'rzp_test_51N...',
      secretKey: 'sk_test_51N...'
    },
    {
      id: 'stripe',
      name: 'Stripe',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/b/ba/Stripe_Logo%2C_revised_2016.svg',
      connected: false,
      apiKey: 'pk_test_...',
      secretKey: 'sk_test_...'
    }
  ];

  selectedGateway: any = null;

  connect(gateway: any) {
    this.selectedGateway = { ...gateway };
    this.isVerified = false; // Reset verification status when switching gateways
  }

  toggleSecret() {
    this.showSecret = !this.showSecret;
  }

  verifyRazorpay() {
    if (!this.selectedGateway.apiKey || !this.selectedGateway.secretKey) {
      this.apiService.openSnackBar('Please enter both API Key and Secret Key', 'ERROR');
      return;
    }

    this.isVerifying = true;
    this.paymentService.verifyRazorpayKeys(this.selectedGateway.apiKey, this.selectedGateway.secretKey).subscribe({
      next: (res) => {
        this.isVerifying = false;
        if (res.success && res.data === true) {
          this.isVerified = true;
          this.apiService.openSnackBar('Razorpay keys verified successfully!', 'SUCCESS');
        } else {
          this.isVerified = false;
          this.apiService.openSnackBar(res.message || 'Verification failed. Please check your keys.', 'ERROR');
        }
      },
      error: (err) => {
        this.isVerifying = false;
        this.isVerified = false;
        this.apiService.openSnackBar(err.message || 'An error occurred during verification.', 'ERROR');
      }
    });
  }

  saveConfig() {
    if (this.selectedGateway.id === 'razorpay' && !this.isVerified) {
       this.apiService.openSnackBar('Please verify your credentials before saving', 'WARN');
       return;
    }

    const idx = this.gateways.findIndex(g => g.id === this.selectedGateway.id);
    if (idx > -1) {
      this.gateways[idx] = { ...this.selectedGateway, connected: true };
      this.apiService.openSnackBar(`${this.selectedGateway.name} configuration saved`, 'SUCCESS');
    }
    this.selectedGateway = null;
  }
}

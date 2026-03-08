import { Component } from '@angular/core';

@Component({
  selector: 'app-payment-config',
  templateUrl: './payment-config.component.html',
  styleUrls: ['./payment-config.component.scss']
})
export class PaymentConfigComponent {
  // Razorpay Configuration
  paymentGatewayEnabled: boolean = true;
  showSecret: boolean = false;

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
  }

  toggleSecret() {
    this.showSecret = !this.showSecret;
  }

  saveConfig() {
    const idx = this.gateways.findIndex(g => g.id === this.selectedGateway.id);
    if (idx > -1) {
      this.gateways[idx] = { ...this.selectedGateway, connected: true };
    }
    this.selectedGateway = null;
  }
}

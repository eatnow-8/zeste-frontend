import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit } from '@angular/core';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { LoginService } from '../../../auth/login.service';
import { ApiService } from '../../../common-library/services/api.service';

/** zestecore PaymentGatewayConfig as returned by /payment-gateway/get|create|update (secrets are never returned). */
interface GatewayConfig {
  id: string;
  gateway: string;
  keyId: string;
  active: boolean;
  verifiedAt?: string | null;
  mode?: 'TEST' | 'LIVE' | string | null;
  keySecretConfigured?: boolean;
  webhookSecretConfigured?: boolean;
  /** URL to register in Razorpay Dashboard -> Webhooks. */
  webhookUrl?: string | null;
  /** One secret shared by every hostel, from backend config; empty when the backend has none. */
  sharedWebhookSecret?: string | null;
  /** Fallback only, when sharedWebhookSecret is empty: in the create / rotate response, shown once. */
  newWebhookSecret?: string | null;
}

@Component({
  selector: 'app-payment-config',
  templateUrl: './payment-config.component.html',
  styleUrls: ['./payment-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentConfigComponent implements OnInit {
  // Razorpay is the only gateway zestecore supports.
  readonly gateway = {
    id: 'razorpay',
    name: 'Razorpay',
    logo: 'assets/Images/razorpay-logo.svg',
    description: 'Accept UPI, cards, netbanking, wallets & more across India.'
  };

  /** Saved configuration (null when the hostel has not connected Razorpay yet). */
  config: GatewayConfig | null = null;
  isLoadingConfig = false;

  // Form state
  showForm = false;
  keyId = '';
  /** Always starts empty: the backend never returns the secret. Blank on update = keep the current one. */
  keySecret = '';
  paymentGatewayEnabled = true;
  rotateWebhookSecret = false;
  showSecret = false;
  isSaving = false;

  /** One-time webhook secret from the last create / rotate response. */
  newWebhookSecret: string | null = null;

  constructor(
    private paymentService: PaymentService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private loginService: LoginService
  ) {}

  /** The CEO configures Zeste's own Razorpay keys (plan fees); everyone else configures the hostel's keys (rent). */
  readonly isCeo = this.loginService.getUserRoles().some(r => r.replace('ROLE_', '').toUpperCase() === 'CEO');

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'Payments', url: '/features/config/payment-config' }
    ]);
    if (!this.isCeo) this.loadConfig();
  }

  get connected(): boolean {
    return !!this.config?.id;
  }

  loadConfig(): void {
    this.isLoadingConfig = true;
    this.paymentService.getPaymentGateway('RAZORPAY').subscribe({
      next: (res) => {
        this.config = res?.success && res.data ? res.data as GatewayConfig : null;
        this.isLoadingConfig = false;
        this.cdr.markForCheck();
      },
      error: () => {
        // "Gateway config not found": nothing configured yet.
        this.config = null;
        this.isLoadingConfig = false;
        this.cdr.markForCheck();
      }
    });
  }

  connect(): void {
    this.showForm = true;
    this.keyId = this.config?.keyId ?? '';
    this.keySecret = '';
    this.paymentGatewayEnabled = this.config ? this.config.active !== false : true;
    this.rotateWebhookSecret = false;
    this.showSecret = false;
    this.cdr.markForCheck();
  }

  closeForm(): void {
    this.showForm = false;
    this.keySecret = '';
    this.cdr.markForCheck();
  }

  toggleSecret() {
    this.showSecret = !this.showSecret;
  }

  saveConfig() {
    const keyId = this.keyId.trim();
    const keySecret = this.keySecret.trim();
    if (!keyId) {
      this.apiService.openSnackBar('Please enter the Razorpay Key ID', 'WARN');
      return;
    }
    if (!/^rzp_(test|live)_/.test(keyId)) {
      this.apiService.openSnackBar('Key ID must start with rzp_test_ or rzp_live_', 'WARN');
      return;
    }
    if (!this.connected && !keySecret) {
      this.apiService.openSnackBar('Please enter the Razorpay Key Secret', 'WARN');
      return;
    }

    // The backend validates the keys with Razorpay on create / update.
    const request$ = this.config?.id
      ? this.paymentService.updatePaymentGateway(this.config.id, {
          keyId: keyId !== this.config.keyId ? keyId : undefined,
          keySecret: keySecret || undefined,
          active: this.paymentGatewayEnabled,
          rotateWebhookSecret: this.rotateWebhookSecret
        })
      : this.paymentService.savePaymentGateway('RAZORPAY', keyId, keySecret);

    const wasUpdate = this.connected;
    this.isSaving = true;
    this.cdr.markForCheck();
    request$.subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res?.success && res.data) {
          this.config = res.data as GatewayConfig;
          this.newWebhookSecret = this.config.newWebhookSecret || null;
          this.showForm = false;
          this.keySecret = '';
          this.apiService.openSnackBar(`Razorpay configuration ${wasUpdate ? 'updated' : 'saved'} successfully`, 'SUCCESS');
        }
        // success:false: the backend message is already shown by the global interceptor.
        this.cdr.markForCheck();
      },
      error: () => {
        // ApiService already shows the backend reason (e.g. "Razorpay rejected these keys").
        this.isSaving = false;
        this.cdr.markForCheck();
      }
    });
  }

  copy(value: string | null | undefined, label: string): void {
    if (!value) return;
    if (!navigator.clipboard) {
      this.apiService.openSnackBar('Copy is not available in this browser; select and copy the text.', 'WARN');
      return;
    }
    navigator.clipboard.writeText(value).then(
      () => this.apiService.openSnackBar(`${label} copied`, 'SUCCESS'),
      () => this.apiService.openSnackBar('Could not copy; select and copy the text.', 'WARN')
    );
  }

  dismissWebhookSecret(): void {
    this.newWebhookSecret = null;
    this.cdr.markForCheck();
  }
}

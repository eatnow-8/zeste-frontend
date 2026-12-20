import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';

/** subscriptioncore /platform-gateway/get|save. The secret is never returned. */
interface PlatformGateway {
  keyId?: string | null;
  active?: boolean;
  mode?: 'TEST' | 'LIVE' | string | null;
  keySecretConfigured?: boolean;
  verifiedAt?: string | null;
  webhookUrl?: string | null;
  sharedWebhookSecret?: string | null;
  /** DATABASE = saved in the app; ENVIRONMENT = still from server config. */
  source?: 'DATABASE' | 'ENVIRONMENT' | string | null;
}

/** Zeste's own Razorpay keys, used to charge hostels for their plan. Platform admin (CEO) only; shown inside Config > Payments. */
@Component({
  selector: 'app-platform-gateway',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule, MatSlideToggleModule, MatProgressSpinnerModule],
  templateUrl: './platform-gateway.component.html',
  styleUrls: ['../../config/payment-config/payment-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformGatewayComponent implements OnInit {
  private readonly paymentService = inject(PaymentService);
  private readonly apiService = inject(ApiService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  config: PlatformGateway | null = null;
  isLoading = false;
  isSaving = false;
  showForm = false;
  keyId = '';
  /** Always starts empty. Blank on save = keep the saved secret. */
  keySecret = '';
  active = true;
  showSecret = false;

  get connected(): boolean { return !!this.config?.keyId; }

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'Payments', url: '/features/config/payment-config' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.paymentService.getPlatformGateway().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.config = res?.success && res.data ? res.data as PlatformGateway : null; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.config = null; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  edit(): void {
    this.keyId = this.config?.keyId ?? '';
    this.keySecret = '';
    this.active = this.config ? this.config.active !== false : true;
    this.showSecret = false;
    this.showForm = true;
    this.cdr.markForCheck();
  }

  close(): void { this.showForm = false; this.keySecret = ''; this.cdr.markForCheck(); }

  save(): void {
    const keyId = this.keyId.trim(), keySecret = this.keySecret.trim();
    if (!/^rzp_(test|live)_/.test(keyId)) {
      this.apiService.openSnackBar('Key ID must start with rzp_test_ or rzp_live_', 'WARN');
      return;
    }
    if (!this.config?.keySecretConfigured && !keySecret) {
      this.apiService.openSnackBar('Please enter the Razorpay Key Secret', 'WARN');
      return;
    }
    this.isSaving = true;
    this.cdr.markForCheck();
    this.paymentService.savePlatformGateway(keyId, keySecret || undefined, this.active).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res?.success) {
          if (res.data) this.config = res.data as PlatformGateway; else this.load();
          this.showForm = false;
          this.keySecret = '';
          this.apiService.openSnackBar('Platform Razorpay keys saved', 'SUCCESS');
        }
        // success:false: the global interceptor already shows the backend message.
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  copy(value: string | null | undefined, label: string): void {
    if (!value) return;
    if (!navigator.clipboard) { this.apiService.openSnackBar('Copy is not available in this browser; select and copy the text.', 'WARN'); return; }
    navigator.clipboard.writeText(value).then(
      () => this.apiService.openSnackBar(`${label} copied`, 'SUCCESS'),
      () => this.apiService.openSnackBar('Could not copy; select and copy the text.', 'WARN')
    );
  }
}

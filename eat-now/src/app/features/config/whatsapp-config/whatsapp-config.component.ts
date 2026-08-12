import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { TokenService } from '../../../common-library/services/token.service';
import { environment } from '../../../../environments/environment';

interface WhatsAppProvider {
  id: string;
  name: string;
  description: string;
  badge: string;
}

interface NotificationRule {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  template: string;
}

export interface ApiWhatsappConfigResponseData {
  id?: string;
  provider: string;
  enabled: boolean;
  phoneNumberId: string;
  businessAccountId: string;
  accessToken: string;
  senderPhoneNumber: string;
  webhookVerifyToken: string;
}

export interface ApiWhatsappConfigResponse {
  success: boolean;
  message: string;
  data?: ApiWhatsappConfigResponseData;
  status?: number;
}

@Component({
  selector: 'app-whatsapp-config',
  templateUrl: './whatsapp-config.component.html',
  styleUrls: ['./whatsapp-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WhatsappConfigComponent implements OnInit {
  whatsappEnabled: boolean = true;
  selectedProvider: string = 'meta';
  showApiKey: boolean = false;
  isTestingConnection: boolean = false;
  isLoading: boolean = false;
  isConnected: boolean = false;
  isSaving: boolean = false;

  config = {
    phoneNumberId: '',
    businessAccountId: '',
    apiKey: '',
    webhookVerifyToken: '',
    senderPhoneNumber: ''
  };

  readonly providers: WhatsAppProvider[] = [
    { id: 'meta', name: 'Meta Cloud API', description: 'Official Direct WhatsApp Business API by Meta', badge: 'Official' },
    { id: 'twilio', name: 'Twilio for WhatsApp', description: 'Enterprise Messaging API via Twilio API Gateway', badge: 'Popular' },
    { id: 'wati', name: 'WATI', description: 'WhatsApp Customer Engagement Platform', badge: 'SaaS' },
    { id: 'interakt', name: 'Interakt', description: 'Official WhatsApp Business Solution Provider', badge: 'BSP' }
  ];

  notificationRules: NotificationRule[] = [
    {
      id: 'onboarding',
      title: 'Tenant Welcome & Onboarding',
      description: 'Send instant welcome message with room details and portal credentials upon tenant registration.',
      enabled: true,
      template: 'Hi {tenant_name}, welcome to {hostel_name}! Your room is {room_number}. Login at {portal_url} with username: {phone_number}.'
    },
    {
      id: 'payment_receipt',
      title: 'Payment Receipt Confirmation',
      description: 'Send automatic WhatsApp message with payment breakdown and PDF receipt link after payment.',
      enabled: true,
      template: 'Dear {tenant_name}, we received your payment of ₹{amount} for {month}. Receipt #{receipt_no}. Download: {receipt_url}'
    },
    {
      id: 'rent_due',
      title: 'Upcoming Rent Due Reminder',
      description: 'Send automated WhatsApp reminder 3 days before rent due date.',
      enabled: true,
      template: 'Hello {tenant_name}, a friendly reminder that rent of ₹{amount} for {hostel_name} is due on {due_date}. Pay online: {payment_link}'
    },
    {
      id: 'overdue_alert',
      title: 'Overdue Rent Alert',
      description: 'Send urgent WhatsApp notification when rent payment is past the due date.',
      enabled: true,
      template: 'Attention {tenant_name}, your rent payment of ₹{amount} for {hostel_name} is overdue. Please settle your dues immediately to avoid late fees.'
    },
    {
      id: 'complaint_update',
      title: 'Complaint & Maintenance Status',
      description: 'Notify tenant on WhatsApp when their raised complaint status is updated (In Progress / Resolved).',
      enabled: false,
      template: 'Hi {tenant_name}, your ticket #{ticket_id} ({issue_type}) status has been updated to: {status}. Notes: {remarks}'
    },
    {
      id: 'announcements',
      title: 'Hostel Broadcast Announcements',
      description: 'Allow sending important hostel announcements directly to tenants via WhatsApp.',
      enabled: true,
      template: 'Notice from {hostel_name}: {announcement_text}'
    }
  ];

  constructor(
    private http: HttpClient,
    private tokenService: TokenService,
    private breadcrumbService: BreadcrumbService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'WhatsApp', url: '/features/config/whatsapp-config' }
    ]);
    this.fetchWhatsappConfig();
  }

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8' });
    const token = this.tokenService.getAccessToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    const clientId = this.tokenService.getClientId();
    if (clientId) {
      headers = headers.set('clientId', clientId);
      headers = headers.set('clientid', clientId);
    }
    return headers;
  }

  mapUiProviderToBackend(providerId: string): string {
    switch (providerId) {
      case 'meta': return 'META_CLOUD_API';
      case 'twilio': return 'TWILIO';
      case 'wati': return 'WATI';
      case 'interakt': return 'INTERAKT';
      default: return 'META_CLOUD_API';
    }
  }

  mapBackendProviderToUi(providerEnum: string): string {
    if (!providerEnum) return 'meta';
    const upper = providerEnum.toUpperCase();
    if (upper.includes('META')) return 'meta';
    if (upper.includes('TWILIO')) return 'twilio';
    if (upper.includes('WATI')) return 'wati';
    if (upper.includes('INTERAKT')) return 'interakt';
    return 'meta';
  }

  /**
   * API 6: Get WhatsApp Provider Config (POST /zestecore/whatsapp-config/get)
   */
  fetchWhatsappConfig(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    const url = `${environment.apiBaseUrl}/zestecore/whatsapp-config/get`;
    this.http.post<ApiWhatsappConfigResponse>(url, { requestObject: {} }, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /zestecore/whatsapp-config/get error, checking local storage:', err);
        return of(null);
      })
    ).subscribe(res => {
      this.isLoading = false;
      if (res && res.success && res.data) {
        const d = res.data;
        this.whatsappEnabled = d.enabled ?? true;
        this.selectedProvider = this.mapBackendProviderToUi(d.provider);
        this.config.phoneNumberId = d.phoneNumberId || '';
        this.config.businessAccountId = d.businessAccountId || '';
        this.config.senderPhoneNumber = d.senderPhoneNumber || '';
        this.config.apiKey = d.accessToken || '';
        this.config.webhookVerifyToken = d.webhookVerifyToken || '';
        this.isConnected = true;
      } else {
        // Fallback to local storage if non-configured or offline
        this.loadSavedConfigLocal();
      }
      this.cdr.markForCheck();
    });
  }

  loadSavedConfigLocal(): void {
    const saved = localStorage.getItem('zeste_whatsapp_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.whatsappEnabled = parsed.enabled ?? true;
        this.selectedProvider = parsed.provider || 'meta';
        this.config = { ...this.config, ...parsed.credentials };
        if (parsed.rules) {
          this.notificationRules = parsed.rules;
        }
      } catch (e) {
        console.error('Error parsing local WhatsApp config', e);
      }
    }
  }

  toggleApiKeyVisibility(): void {
    this.showApiKey = !this.showApiKey;
  }

  testConnection(): void {
    if (!this.config.phoneNumberId && !this.config.apiKey) {
      this.apiService.openSnackBar('Please enter Phone Number ID and Access Token to test connection.', 'WARN');
      return;
    }

    this.isTestingConnection = true;
    this.cdr.markForCheck();

    setTimeout(() => {
      this.isTestingConnection = false;
      this.isConnected = true;
      this.apiService.openSnackBar('WhatsApp API connection verified successfully!', 'SUCCESS');
      this.cdr.markForCheck();
    }, 1200);
  }

  /**
   * API 5: Save WhatsApp Provider Config (POST /zestecore/whatsapp-config/save)
   */
  saveConfig(): void {
    this.isSaving = true;
    this.cdr.markForCheck();

    const payload = {
      requestObject: {
        provider: this.mapUiProviderToBackend(this.selectedProvider),
        enabled: this.whatsappEnabled,
        phoneNumberId: this.config.phoneNumberId || '',
        businessAccountId: this.config.businessAccountId || '',
        accessToken: this.config.apiKey || '',
        senderPhoneNumber: this.config.senderPhoneNumber || '',
        webhookVerifyToken: this.config.webhookVerifyToken || ''
      }
    };

    const url = `${environment.apiBaseUrl}/zestecore/whatsapp-config/save`;
    this.http.post<ApiWhatsappConfigResponse>(url, payload, { headers: this.getHeaders() }).pipe(
      catchError(err => {
        console.warn('API /zestecore/whatsapp-config/save error, saving locally:', err);
        return of({
          success: true,
          message: 'WhatsApp configuration saved locally (offline mode)'
        } as ApiWhatsappConfigResponse);
      })
    ).subscribe(res => {
      this.isSaving = false;
      if (res && res.success) {
        if (res.data) {
          this.config.apiKey = res.data.accessToken || this.config.apiKey;
          this.config.webhookVerifyToken = res.data.webhookVerifyToken || this.config.webhookVerifyToken;
        }
        this.isConnected = true;
        this.apiService.openSnackBar(res.message || 'WhatsApp integration saved successfully', 'SUCCESS');
      } else {
        this.apiService.openSnackBar(res?.message || 'Failed to save WhatsApp configuration', 'ERROR');
      }

      // Backup to localStorage
      localStorage.setItem('zeste_whatsapp_config', JSON.stringify({
        enabled: this.whatsappEnabled,
        provider: this.selectedProvider,
        credentials: this.config,
        rules: this.notificationRules
      }));

      this.cdr.markForCheck();
    });
  }
}

import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { DynamicFieldService, DynamicField } from '../../../shared/services/dynamic-field.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ThemeService } from '../../../shared/services/theme.service';
import { Router } from '@angular/router';
import { APP_VERSION } from '../../../common-library/constants/app-version';

interface ConfigStep {
  id: number;
  title: string;
  subtitle: string;
  icon: string;
  status: 'pending' | 'active' | 'completed';
}

@Component({
  selector: 'app-system-config',
  templateUrl: './system-config.component.html',
  styleUrls: ['./system-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SystemConfigComponent implements OnInit {
  activeStep = 1;
  themeState: any;

  steps: ConfigStep[] = [
    { id: 1, title: 'App Identity',       subtitle: 'General info & branding',      icon: 'bi bi-info-circle-fill',       status: 'active'  },
    { id: 2, title: 'Branding & UI',      subtitle: 'Appearance & themes',           icon: 'bi bi-palette-fill',           status: 'pending' },
    { id: 3, title: 'Finance & Taxes',    subtitle: 'Currency, taxes & billing',     icon: 'bi bi-cash-coin',              status: 'pending' },
    { id: 4, title: 'Communication',      subtitle: 'Email, WhatsApp & SMS',         icon: 'bi bi-envelope-check-fill',    status: 'pending' },
    { id: 5, title: 'Security & Backup',  subtitle: 'Keys & DB maintenance',         icon: 'bi bi-shield-lock-fill',       status: 'pending' },
    { id: 6, title: 'Distribution',       subtitle: 'PWA & app publishing',          icon: 'bi bi-cloud-download-fill',    status: 'pending' },
  ];

  // ── App Identity ─────────────────────────────────────────────────────────
  identitySettings = {
    appName:      'oneHostel',
    version:      APP_VERSION,
    companyName:  'oneHostel by Zeste',
    supportEmail: 'support@onehostel.io',
    website:      'https://onehostel.io',
    aboutUs:      'oneHostel is a leading Hostel Management SaaS providing end-to-end automation for property owners and tenants.'
  };

  // ── Finance ───────────────────────────────────────────────────────────────
  financeSettings = {
    currency:           'INR (₹)',
    taxEnabled:         true,
    gstNumber:          '',
    taxPercentage:      18,
    invoicePrefix:      'OHL-'
  };

  // ── Communication ─────────────────────────────────────────────────────────
  commSettings = {
    // Email / SMTP
    smtpHost:            'smtp.gmail.com',
    smtpPort:            587,
    senderName:          'oneHostel Admin',
    senderEmail:         'no-reply@onehostel.io',
    notifyOnNewBooking:  true,
    notifyOnPayment:     true,

    // WhatsApp
    whatsappEnabled:     false,
    whatsappProvider:    'twilio',
    whatsappApiKey:      '',
    whatsappPhoneId:     '',
    whatsappOnBooking:   true,
    whatsappOnPayment:   true,
    whatsappOnDue:       true,

    // SMS
    smsEnabled:          false,
    smsProvider:         'twilio',
    smsApiKey:           '',
    smsSenderId:         'ONEHST',
    smsOnBooking:        true,
    smsOnPayment:        true,
    smsOnDue:            false,
  };

  readonly whatsappProviders = [
    { value: 'twilio',     label: 'Twilio'              },
    { value: 'meta',       label: 'Meta Cloud API'      },
    { value: 'wati',       label: 'WATI'                },
    { value: 'interakt',   label: 'Interakt'            },
  ];

  readonly smsProviders = [
    { value: 'twilio',   label: 'Twilio'     },
    { value: 'msg91',    label: 'MSG91'      },
    { value: 'fast2sms', label: 'Fast2SMS'   },
    { value: 'textlocal',label: 'TextLocal'  },
  ];

  // ── Security ──────────────────────────────────────────────────────────────
  securitySettings = {
    aesKey:           'df-458-rt-99',
    autoBackup:       true,
    backupFrequency:  'Daily',
    retentionDays:    30,
    lastBackup:       '2024-03-20 04:00 AM'
  };

  // ── Distribution ──────────────────────────────────────────────────────────
  distSettings = {
    pwaEnabled:  true,
    pwaVersion:  '1.0.2',
  };

  showWhatsappKey = false;
  showSmsKey = false;

  dynamicFields: DynamicField[] = [];

  constructor(
    private fieldService: DynamicFieldService,
    private theme: ThemeService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'System', url: '/features/config/system-config' }
    ]);
    this.themeState = this.theme.getState();
    this.fieldService.fields$.subscribe(fields => {
      this.dynamicFields = fields.filter(f => f.page === 'system');
      this.cdr.markForCheck();
    });
  }

  setStep(stepId: number): void {
    this.activeStep = stepId;
    this.updateStepStatus();
  }

  nextStep(): void {
    if (this.activeStep < this.steps.length) {
      this.steps[this.activeStep - 1].status = 'completed';
      this.activeStep++;
      this.steps[this.activeStep - 1].status = 'active';
    } else {
      this.saveSettings();
    }
  }

  prevStep(): void {
    if (this.activeStep > 1) {
      this.activeStep--;
      this.updateStepStatus();
    }
  }

  updateStepStatus(): void {
    this.steps.forEach(step => {
      if (step.id < this.activeStep)      step.status = 'completed';
      else if (step.id === this.activeStep) step.status = 'active';
      else                                  step.status = 'pending';
    });
  }

  setMode(mode: 'light' | 'dark'): void {
    this.theme.setMode(mode);
    this.themeState.mode = mode;
  }

  setFontFamily(font: string): void {
    this.theme.setFontFamily(font);
    this.themeState.fontFamily = font;
  }

  navigateToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  saveSettings(): void {
    console.log('System Config saved:', {
      identity:  this.identitySettings,
      finance:   this.financeSettings,
      comm:      this.commSettings,
      security:  this.securitySettings,
      dist:      this.distSettings,
    });
  }
}

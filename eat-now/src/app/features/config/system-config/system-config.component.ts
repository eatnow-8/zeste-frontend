import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { DynamicFieldService, DynamicField } from '../../../shared/services/dynamic-field.service';
import { ThemeService } from '../../../shared/services/theme.service';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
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
  activeStep: number = 1;
  themeState: any;

  steps: ConfigStep[] = [
    { id: 1, title: 'App Identity', subtitle: 'General info & About us', icon: 'bi bi-info-circle-fill', status: 'active' },
    { id: 2, title: 'Branding & UI', subtitle: 'Appearance & Themes', icon: 'bi bi-palette-fill', status: 'pending' },
    { id: 3, title: 'Finance & Taxes', subtitle: 'Currency, Taxes & Billing', icon: 'bi bi-cash-coin', status: 'pending' },
    { id: 4, title: 'Communication', subtitle: 'Email & Notification setup', icon: 'bi bi-envelope-check-fill', status: 'pending' },
    { id: 5, title: 'Connectivity', subtitle: 'Gateway & Cloud Storage', icon: 'bi bi-signpost-split-fill', status: 'pending' },
    { id: 6, title: 'Security & Backup', subtitle: 'Keys & DB Maintenance', icon: 'bi bi-shield-lock-fill', status: 'pending' },
    { id: 7, title: 'Distribution', subtitle: 'PWA & Desktop Apps', icon: 'bi bi-cloud-download-fill', status: 'pending' },
    { id: 8, title: 'Hostel Settings', subtitle: 'Hostel profile & rules', icon: 'bi bi-building-fill', status: 'pending' },
    { id: 9, title: 'Tenant Protocol', subtitle: 'Application & UI workflows', icon: 'bi bi-person-badge-fill', status: 'pending' },
    { id: 10, title: 'Languages', subtitle: 'Translation & Multi-lingual', icon: 'bi bi-translate', status: 'pending' }
  ];

  // IDENTITY SETTINGS
  identitySettings = {
    appName: 'oneHostel',
    version: APP_VERSION,
    aboutUs: 'oneHostel is a leading Hostel Management SaaS providing end-to-end automation for property owners and tenants.',
    companyName: 'oneHostel by Zeste',
    supportEmail: 'support@onehostel.io',
    website: 'https://onehostel.io'
  };

  // FINANCE SETTINGS
  financeSettings = {
    currency: 'INR (₹)',
    language: 'English (India)',
    taxEnabled: true,
    gstNumber: '',
    taxPercentage: 18,
    financialYearStart: 'April',
    invoicePrefix: 'OHL-'
  };

  // COMMUNICATION
  commSettings = {
    emailProvider: 'smtp',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    senderName: 'oneHostel Admin',
    senderEmail: 'no-reply@onehostel.io',
    notifyOnNewBooking: true,
    notifyOnPayment: true,
    smsGatewayEnabled: false
  };

  // CONNECTIVITY
  connSettings = {
    paymentGateway: 'razorpay',
    razorpayKeyId: '',
    razorpaySecret: '',
    storageProvider: 's3',
    s3Bucket: 'onehostel-assets',
    s3Region: 'ap-south-1'
  };

  // SECURITY
  securitySettings = {
    aesKey: 'df-458-rt-99',
    autoBackup: true,
    backupFrequency: 'Daily',
    retentionDays: 30,
    lastBackup: '2024-03-20 04:00 AM'
  };

  // DISTRIBUTION
  distSettings = {
    pwaEnabled: true,
    pwaVersion: '1.0.2',
    desktopAppWindows: 'https://get.onehostel.io/win',
    desktopAppMac: 'https://get.onehostel.io/mac',
    appStoreLink: '',
    playStoreLink: ''
  };

  // HOSTEL SETTINGS
  hostelSettings = {
    propertyName: 'oneHostel Elite Residency',
    hostelEmail: 'elite.residency@onehostel.io',
    hostelMobile: '9876543210',
    hostelAddress: '123, Jubilee Hills, Hyderabad, 500033',
    propertyType: 'Co-living / Hostel',
    totalCapacity: 200,
    checkInTime: '10:00 AM',
    checkOutTime: '09:00 AM',
    amenities: ['Wifi', 'Laundry', 'Gym', 'Meals']
  };

  // TENANT PROTOCOL
  tenantSettings = {
    autoApproveApplications: false,
    requireAadhar: true,
    securityDepositMonths: 1,
    noticePeriodDays: 30,
    allowPartialPayments: false,

    // Owner-managed Tenant Rules
    rentDueDate: 5, // 5th of every month
    latePaymentFine: 100, // INR per day
    electricityChargeType: 'Fixed', // Fixed or Unit-base
    electricityFixedRate: 500,
    allowRoommateRequests: true,
    visitorEntryRestriction: 'Strict', // Open, Strictly 8PM, No-Entry
    laundryLimitWeekly: 2,
    guestStayAllowed: true,
    guestChargePerNight: 500
  };

  // LANGUAGES
  languageSettings = {
    defaultLanguage: 'en',
    supportedLanguages: [
      { code: 'en', name: 'English (US)', status: 'active', isDefault: true },
      { code: 'hi', name: 'Hindi', status: 'active', isDefault: false },
      { code: 'te', name: 'Telugu', status: 'active', isDefault: false },
      { code: 'fr', name: 'French', status: 'pending', isDefault: false }
    ],
    autoTranslate: false,
    googleApiKey: ''
  };

  availableLanguages = [
    { code: 'en', name: 'English (US)' },
    { code: 'en-IN', name: 'English (India)' },
    { code: 'te', name: 'Telugu' },
    { code: 'hi', name: 'Hindi' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'ar', name: 'Arabic' }
  ];

  dynamicFields: DynamicField[] = [];
  showAddLangForm = false;
  newLangCode = '';
  saving = false;

  constructor(
    private fieldService: DynamicFieldService,
    private theme: ThemeService,
    private router: Router,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef
  ) { }

  onLanguageChange() {
    this.translate.use(this.languageSettings.defaultLanguage);
    localStorage.setItem('preferredLang', this.languageSettings.defaultLanguage);
  }

  removeLanguage(code: string) {
    this.languageSettings.supportedLanguages =
      this.languageSettings.supportedLanguages.filter(l => l.code !== code);
  }

  toggleAddLangForm() {
    this.showAddLangForm = !this.showAddLangForm;
    this.newLangCode = '';
  }

  addLanguage() {
    const lang = this.availableLanguages.find(l => l.code === this.newLangCode);
    if (lang && !this.languageSettings.supportedLanguages.find(l => l.code === lang.code)) {
      this.languageSettings.supportedLanguages.push({
        code: lang.code,
        name: lang.name,
        status: 'pending',
        isDefault: false
      });
      this.toggleAddLangForm();
    }
  }

  navigateToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  ngOnInit(): void {
    this.themeState = this.theme.getState();
    this.fieldService.fields$.subscribe(fields => {
      this.dynamicFields = fields.filter(f => f.page === 'system');
      this.cdr.markForCheck();
    });
  }

  setStep(stepId: number) {
    this.activeStep = stepId;
    this.updateStepStatus();
  }

  nextStep() {
    if (this.activeStep < this.steps.length) {
      this.steps[this.activeStep - 1].status = 'completed';
      this.activeStep++;
      this.steps[this.activeStep - 1].status = 'active';
    } else {
      this.saveSettings();
    }
  }

  prevStep() {
    if (this.activeStep > 1) {
      this.activeStep--;
      this.updateStepStatus();
    }
  }

  updateStepStatus() {
    this.steps.forEach(step => {
      if (step.id < this.activeStep) step.status = 'completed';
      else if (step.id === this.activeStep) step.status = 'active';
      else step.status = 'pending';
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

  saveSettings() {
    console.log('Final System Config:', {
      identity: this.identitySettings,
      finance: this.financeSettings,
      comm: this.commSettings,
      conn: this.connSettings,
      security: this.securitySettings,
      dist: this.distSettings,
      hostel: this.hostelSettings,
      tenant: this.tenantSettings,
      language: this.languageSettings
    });
  }
}

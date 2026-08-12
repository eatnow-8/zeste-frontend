import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { DynamicFieldService, DynamicField } from '../../../shared/services/dynamic-field.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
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

interface SupportedLanguage {
  code: string;
  name: string;
}

export interface ApiSystemConfig {
  id?: string;
  applicationName?: string;
  version?: string;
  companyName?: string;
  supportEmail?: string;
  aboutDescription?: string;

  legalBusinessName?: string;
  businessType?: string;
  gstin?: string;
  pan?: string;
  registeredAddress?: string;

  timezone?: string;
  dateFormat?: string;
  financialYearStartMonth?: string;
  supportedLanguages?: SupportedLanguage[];
  defaultLanguageCode?: string;

  pwaEnabled?: boolean;
  serviceWorkerVersion?: string;

  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-system-config',
  templateUrl: './system-config.component.html',
  styleUrls: ['./system-config.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SystemConfigComponent implements OnInit {
  activeStep = 1;
  isLoading = false;
  isSaving = false;
  isGeneratingManifest = false;
  hasExistingConfig = false;

  steps: ConfigStep[] = [
    { id: 1, title: 'App Identity',        subtitle: 'General info & branding',        icon: 'bi bi-info-circle-fill',    status: 'active'  },
    { id: 2, title: 'Business Profile',    subtitle: 'Legal entity & tax details',      icon: 'bi bi-building-fill',       status: 'pending' },
    { id: 3, title: 'Regional & Language', subtitle: 'Timezone, dates & translations',  icon: 'bi bi-globe2',              status: 'pending' },
    { id: 4, title: 'Distribution',        subtitle: 'PWA & app publishing',            icon: 'bi bi-cloud-download-fill', status: 'pending' },
  ];

  // ── 1. App Identity ─────────────────────────────────────────────────────
  identitySettings = {
    appName:      'oneHostel',
    version:      APP_VERSION,
    companyName:  'oneHostel by Zeste',
    supportEmail: 'support@onehostel.io',
    website:      'https://onehostel.io',
    aboutUs:      'oneHostel is a leading Hostel Management SaaS providing end-to-end automation for property owners and tenants.'
  };

  // ── 2. Business Profile ─────────────────────────────────────────────────
  businessProfile = {
    legalBusinessName: 'oneHostel Ventures Pvt Ltd',
    businessType: 'private_limited',
    gstin: '',
    pan: '',
    registeredAddress: ''
  };

  businessTypeOptions = [
    { value: 'proprietorship', label: 'Sole Proprietorship' },
    { value: 'partnership', label: 'Partnership' },
    { value: 'llp', label: 'LLP' },
    { value: 'private_limited', label: 'Private Limited' },
    { value: 'other', label: 'Other' }
  ];

  // ── 3. Regional & Language ──────────────────────────────────────────────
  regionalSettings = {
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD/MM/YYYY',
    financialYearStartMonth: 4
  };

  timezoneOptions = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Kathmandu', 'UTC'];
  dateFormatOptions = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
  monthOptions = [
    { value: 1, label: 'January' }, { value: 4, label: 'April' },
    { value: 7, label: 'July' }, { value: 10, label: 'October' }
  ];

  languageSettings = {
    defaultLanguage: 'en',
    supportedLanguages: [
      { code: 'en', name: 'English' },
      { code: 'hi', name: 'Hindi' },
      { code: 'te', name: 'Telugu' }
    ] as SupportedLanguage[]
  };
  newLangCode = '';
  showAddLangForm = false;

  // ── 4. Distribution ─────────────────────────────────────────────────────
  distSettings = {
    pwaEnabled:  true,
    pwaVersion:  'v1.0.2',
  };

  dynamicFields: DynamicField[] = [];

  constructor(
    private fieldService: DynamicFieldService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private translate: TranslateService,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Configuration', url: '/features/config' },
      { label: 'System', url: '/features/config/system-config' }
    ]);
    this.fieldService.fields$.subscribe(fields => {
      this.dynamicFields = fields.filter(f => f.page === 'system');
      this.cdr.markForCheck();
    });
    this.fetchSystemConfig();
  }

  /**
   * API 1: INQUIRY / GET System Config (POST /zestecore/system-config/inquiry or /get)
   */
  fetchSystemConfig(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    const payload = { requestObject: {} };

    // Try Inquiry endpoint first (POST /zestecore/system-config/inquiry)
    this.apiService.doPost<any>(APIPath.SYSTEM_CONFIG_INQUIRY, payload).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res && res.success && res.data) {
          this.hasExistingConfig = true;
          this.applySystemConfigData(res.data);
        } else {
          this.fallbackGetConfig();
        }
        this.cdr.markForCheck();
      },
      error: () => {
        // Fallback to GET endpoint if Inquiry returns 404/error
        this.fallbackGetConfig();
      }
    });
  }

  private fallbackGetConfig(): void {
    const payload = { requestObject: {} };
    this.apiService.doPost<any>(APIPath.SYSTEM_CONFIG_GET, payload).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res && res.success && res.data) {
          if (res.data.id || res.data.applicationName) {
            this.hasExistingConfig = true;
          }
          this.applySystemConfigData(res.data);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        console.warn('System config GET fallback error:', err);
        this.cdr.markForCheck();
      }
    });
  }

  private applySystemConfigData(d: ApiSystemConfig): void {
    if (d.applicationName) this.identitySettings.appName = d.applicationName;
    if (d.version) this.identitySettings.version = d.version;
    if (d.companyName) this.identitySettings.companyName = d.companyName;
    if (d.supportEmail) this.identitySettings.supportEmail = d.supportEmail;
    if (d.aboutDescription) this.identitySettings.aboutUs = d.aboutDescription;

    if (d.legalBusinessName) this.businessProfile.legalBusinessName = d.legalBusinessName;
    if (d.businessType) this.businessProfile.businessType = d.businessType.toLowerCase().replace(/ /g, '_');
    if (d.gstin) this.businessProfile.gstin = d.gstin;
    if (d.pan) this.businessProfile.pan = d.pan;
    if (d.registeredAddress) this.businessProfile.registeredAddress = d.registeredAddress;

    if (d.timezone) this.regionalSettings.timezone = d.timezone;
    if (d.dateFormat) this.regionalSettings.dateFormat = d.dateFormat;
    if (d.financialYearStartMonth) {
      this.regionalSettings.financialYearStartMonth = this.monthStringToNum(d.financialYearStartMonth);
    }

    if (d.supportedLanguages && Array.isArray(d.supportedLanguages) && d.supportedLanguages.length > 0) {
      this.languageSettings.supportedLanguages = d.supportedLanguages;
    }
    if (d.defaultLanguageCode) {
      this.languageSettings.defaultLanguage = d.defaultLanguageCode;
    }

    if (d.pwaEnabled !== undefined && d.pwaEnabled !== null) this.distSettings.pwaEnabled = d.pwaEnabled;
    if (d.serviceWorkerVersion) this.distSettings.pwaVersion = d.serviceWorkerVersion;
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
      this.saveSettings();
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

  navigateToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  // ── Regional & Language actions ─────────────────────────────────────────
  toggleAddLangForm(): void {
    this.showAddLangForm = !this.showAddLangForm;
  }

  addLanguage(): void {
    const code = this.newLangCode.trim().toLowerCase();
    if (!code) return;
    if (this.languageSettings.supportedLanguages.some(l => l.code === code)) return;
    this.languageSettings.supportedLanguages.push({ code, name: code.toUpperCase() });
    this.newLangCode = '';
    this.showAddLangForm = false;
    this.cdr.markForCheck();
  }

  removeLanguage(code: string): void {
    this.languageSettings.supportedLanguages = this.languageSettings.supportedLanguages.filter(l => l.code !== code);
    this.cdr.markForCheck();
  }

  onLanguageChange(): void {
    this.translate.use(this.languageSettings.defaultLanguage);
  }

  /**
   * API 2: SAVE / UPDATE System Config (POST /zestecore/system-config/update or /save)
   * Uses /update if configuration already exists, otherwise /save for first-time creation.
   */
  saveSettings(): void {
    this.isSaving = true;
    this.cdr.markForCheck();

    const requestObject: ApiSystemConfig = {
      applicationName: this.identitySettings.appName,
      version: this.identitySettings.version,
      companyName: this.identitySettings.companyName,
      supportEmail: this.identitySettings.supportEmail,
      aboutDescription: this.identitySettings.aboutUs,

      legalBusinessName: this.businessProfile.legalBusinessName,
      businessType: this.businessProfile.businessType ? this.businessProfile.businessType.toUpperCase().replace(/_/g, ' ') : 'Private Limited',
      gstin: this.businessProfile.gstin,
      pan: this.businessProfile.pan,
      registeredAddress: this.businessProfile.registeredAddress,

      timezone: this.regionalSettings.timezone,
      dateFormat: this.regionalSettings.dateFormat,
      financialYearStartMonth: this.monthNumToString(this.regionalSettings.financialYearStartMonth),
      supportedLanguages: this.languageSettings.supportedLanguages,
      defaultLanguageCode: this.languageSettings.defaultLanguage,

      pwaEnabled: this.distSettings.pwaEnabled,
      serviceWorkerVersion: this.distSettings.pwaVersion
    };

    const targetApi = this.hasExistingConfig ? APIPath.SYSTEM_CONFIG_UPDATE : APIPath.SYSTEM_CONFIG_SAVE;
    const payload = { requestObject };

    this.apiService.doPost<any>(targetApi, payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res && res.success) {
          this.hasExistingConfig = true;
          this.apiService.openSnackBar(res.message || 'System configuration saved successfully.', 'SUCCESS');
        } else {
          this.apiService.openSnackBar(res?.message || 'Failed to save system configuration.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isSaving = false;
        const msg = err?.error?.message || 'Failed to save system configuration.';
        this.apiService.openSnackBar(msg, 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  /**
   * API 3: Generate PWA Asset Manifest (POST /zestecore/system-config/pwa/manifest)
   */
  generatePwaManifest(): void {
    this.isGeneratingManifest = true;
    this.cdr.markForCheck();

    const payload = { requestObject: {} };
    this.apiService.doPost<any>(APIPath.SYSTEM_CONFIG_PWA_MANIFEST, payload).subscribe({
      next: (res) => {
        this.isGeneratingManifest = false;
        if (res && res.success) {
          this.apiService.openSnackBar('PWA Asset Manifest generated successfully!', 'SUCCESS');
          if (res.data) {
            console.log('PWA Manifest JSON:', res.data);
          }
        } else {
          this.apiService.openSnackBar(res?.message || 'Failed to generate PWA Manifest.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isGeneratingManifest = false;
        this.apiService.openSnackBar('Failed to generate PWA Manifest.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  private monthNumToString(num: number): string {
    switch (num) {
      case 1: return 'JANUARY';
      case 4: return 'APRIL';
      case 7: return 'JULY';
      case 10: return 'OCTOBER';
      default: return 'APRIL';
    }
  }

  private monthStringToNum(monthStr: string): number {
    if (!monthStr) return 4;
    switch (monthStr.toUpperCase()) {
      case 'JANUARY': return 1;
      case 'APRIL': return 4;
      case 'JULY': return 7;
      case 'OCTOBER': return 10;
      default: return 4;
    }
  }
}

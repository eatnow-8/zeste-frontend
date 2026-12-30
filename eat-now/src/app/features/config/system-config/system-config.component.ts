import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { DynamicFieldService, DynamicField } from '../../../shared/services/dynamic-field.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { isVersionHigher } from '../../../shared/services/app-config.service';
import { environment } from '../../../../environments/environment';
import { readMediaMeta } from '../../promotions/media-meta';
import { APP_VERSION } from '../../../common-library/constants/app-version';
import { TIMEPICKER_THEME } from '../../../shared/utils/form-panel';

interface ConfigStep {
  id: number;
  title: string;
  subtitle: string;
  icon: string;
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

  supportPhone?: string | null;
  supportWhatsapp?: string | null;
  website?: string | null;
  termsUrl?: string | null;
  privacyUrl?: string | null;
  primaryColor?: string | null;
  themeColor?: string | null;
  backgroundColor?: string | null;
  minVersionPwa?: string | null;
  latestVersionPwa?: string | null;
  minVersionAndroid?: string | null;
  latestVersionAndroid?: string | null;
  updateUrlAndroid?: string | null;
  forceUpdate?: boolean;
  maintenanceEnabled?: boolean;
  maintenanceMessage?: string | null;
  maintenanceEndsAt?: string | null;
  flags?: Record<string, boolean> | null;
  revision?: number;

  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
  logoKey?: string | null;
  iconKey?: string | null;
  faviconKey?: string | null;
}

export type AssetKind = 'LOGO' | 'ICON' | 'FAVICON';

interface AssetState { key: string; url: string; busy: boolean; error: string; }

export interface ConfigHistoryRow {
  id?: string;
  revision: number;
  changedBy?: string;
  changedAt?: string;
  changes: { field: string; from: unknown; to: unknown }[];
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
    { id: 1, title: 'App Identity',        subtitle: 'General info & branding',        icon: 'bi bi-info-circle' },
    { id: 2, title: 'Business Profile',    subtitle: 'Legal entity & tax details',      icon: 'bi bi-building' },
    { id: 3, title: 'Regional & Language', subtitle: 'Timezone, dates & translations',  icon: 'bi bi-globe2' },
    { id: 4, title: 'Distribution',        subtitle: 'PWA & app publishing',            icon: 'bi bi-cloud-download' },
    { id: 5, title: 'Contact',             subtitle: 'Support and legal links',         icon: 'bi bi-telephone' },
    { id: 6, title: 'Branding',            subtitle: 'App colours',                     icon: 'bi bi-palette' },
    { id: 7, title: 'Release',             subtitle: 'App versions and updates',        icon: 'bi bi-rocket-takeoff' },
    { id: 8, title: 'Maintenance',         subtitle: 'Pause the apps for everyone',     icon: 'bi bi-cone-striped' },
    { id: 9, title: 'Feature switches',    subtitle: 'Turn small features on or off',   icon: 'bi bi-toggles' },
    { id: 10, title: 'History',            subtitle: 'Who changed what',                icon: 'bi bi-clock-history' },
  ];

  // ── 1. App Identity ─────────────────────────────────────────────────────
  identitySettings = {
    // The backend needs an application name on the first save, so this one default stays.
    appName:      'OneHostel',
    version:      APP_VERSION,
    companyName:  '',
    supportEmail: '',
    aboutUs:      ''
  };

  // ── 2. Business Profile ─────────────────────────────────────────────────
  businessProfile = {
    legalBusinessName: '',
    businessType: 'private_limited',
    gstin: '',
    pan: '',
    registeredAddress: ''
  };

  /** Zeste's GST on plan invoices (subscriptioncore billing settings). Invoice name, GSTIN and address are the Business Profile fields. */
  tax = { gstRate: null as number | null, gstInclusive: false, sacCode: '' };
  taxSaved: { updatedBy?: string | null; updatedAt?: string | null } | null = null;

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
    pwaVersion:  '',
  };

  // ── 5-9. Contact, branding, release, maintenance, feature switches ───────
  contact = { supportPhone: '', supportWhatsapp: '', website: '', termsUrl: '', privacyUrl: '' };
  branding = { primaryColor: '', themeColor: '', backgroundColor: '' };
  readonly colorKinds: { key: 'primaryColor' | 'themeColor' | 'backgroundColor'; label: string; hint: string }[] = [
    { key: 'primaryColor', label: 'Primary colour', hint: 'Buttons and highlights.' },
    { key: 'themeColor', label: 'Theme colour', hint: 'Browser bar and app header.' },
    { key: 'backgroundColor', label: 'Background colour', hint: 'Page background and splash screen.' }
  ];
  release = { minVersionPwa: '', latestVersionPwa: '', minVersionAndroid: '', latestVersionAndroid: '', updateUrlAndroid: '', forceUpdate: false };
  maintenance = { enabled: false, message: '', endsAt: '' };
  // endsAt stays "YYYY-MM-DDTHH:mm" (what save sends); the date picker and time box edit its two halves.
  endDate: Date | null = null;
  readonly today = new Date();
  readonly timeTheme = TIMEPICKER_THEME;

  private static toDate(endsAt: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(endsAt);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  get endTime(): string { return this.maintenance.endsAt.slice(11, 16); }

  onEndDate(d: Date | null): void {
    this.endDate = d;
    if (!d) { this.maintenance.endsAt = ''; return; }
    const p = (n: number) => String(n).padStart(2, '0');
    this.maintenance.endsAt = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${this.endTime || '18:00'}`;
  }

  onEndTime(t: string): void {
    if (this.maintenance.endsAt) this.maintenance.endsAt = this.maintenance.endsAt.slice(0, 11) + (t || '00:00');
  }
  flags: { key: string; value: boolean }[] = [];
  newFlagKey = '';
  readonly appVersion = APP_VERSION;

  /** What was typed, as the key the apps read: "Show offers" becomes show_offers. */
  get flagKey(): string {
    return this.newFlagKey.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }

  flagLabel(key: string): string {
    const words = key.replace(/_+/g, ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  revision?: number;

  // ── Branding images ──
  readonly assetKinds: { kind: AssetKind; label: string; hint: string }[] = [
    { kind: 'LOGO', label: 'Logo', hint: 'PNG, JPG or WebP, up to 512 KB.' },
    { kind: 'ICON', label: 'App icon', hint: 'Square, at least 192 x 192 pixels, up to 512 KB.' },
    { kind: 'FAVICON', label: 'Favicon', hint: 'Square, up to 512 KB. Shown in the browser tab.' }
  ];
  assets: Record<AssetKind, AssetState> = {
    LOGO: { key: '', url: '', busy: false, error: '' }, ICON: { key: '', url: '', busy: false, error: '' }, FAVICON: { key: '', url: '', busy: false, error: '' }
  };

  // ── History ──
  history: ConfigHistoryRow[] = [];
  historyTotal = 0;
  historyPage = 0;
  readonly historySize = 10;
  historyLoading = false;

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
    this.loadTax();
  }

  loadTax(): void {
    this.apiService.doPost<any>(APIPath.PLATFORM_BILLING_GET, { requestObject: {} }).subscribe({
      next: res => {
        const d = res?.success ? res.data : null;
        if (!d) return;
        // Only a saved rate fills the box: copying the server default would save it as the CEO's choice.
        const saved = d.source === 'DATABASE';
        this.tax = { gstRate: saved ? d.gstRate ?? null : null, gstInclusive: saved && !!d.gstInclusive, sacCode: d.sacCode ?? '' };
        this.taxSaved = d.source === 'DATABASE' ? d : null;
        if (d.source === 'DATABASE') {
          // Details saved before GST moved here: show them, so saving this tab does not wipe them.
          const p = this.businessProfile;
          p.legalBusinessName ||= d.legalName ?? '';
          p.gstin ||= d.gstin ?? '';
          p.registeredAddress ||= d.address ?? '';
        }
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  /** Runs after the Business Profile tab saved; the next plan quote uses the new rate. */
  private saveTax(): void {
    const p = this.businessProfile;
    const requestObject = {
      gstRate: this.tax.gstRate, gstInclusive: this.tax.gstInclusive, sacCode: this.tax.sacCode.trim(),
      legalName: p.legalBusinessName.trim(), gstin: p.gstin.trim().toUpperCase(), address: p.registeredAddress.trim()
    };
    this.apiService.doPost<any>(APIPath.PLATFORM_BILLING_SAVE, { requestObject }).subscribe({
      next: res => {
        if (res?.success) { this.taxSaved = res.data ?? null; this.apiService.openSnackBar('Business profile and GST saved.', 'SUCCESS'); }
        else this.apiService.openSnackBar(res?.message || 'Business profile saved, but GST was not saved.', 'ERROR');
        this.cdr.markForCheck();
      },
      error: err => {
        this.apiService.openSnackBar(err?.error?.message || 'Business profile saved, but GST was not saved.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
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

    this.contact = {
      supportPhone: d.supportPhone ?? '', supportWhatsapp: d.supportWhatsapp ?? '', website: d.website ?? '',
      termsUrl: d.termsUrl ?? '', privacyUrl: d.privacyUrl ?? ''
    };
    this.branding = { primaryColor: d.primaryColor ?? '', themeColor: d.themeColor ?? '', backgroundColor: d.backgroundColor ?? '' };
    this.release = {
      minVersionPwa: d.minVersionPwa ?? '', latestVersionPwa: d.latestVersionPwa ?? '', minVersionAndroid: d.minVersionAndroid ?? '', latestVersionAndroid: d.latestVersionAndroid ?? '',
      updateUrlAndroid: d.updateUrlAndroid ?? '', forceUpdate: !!d.forceUpdate
    };
    this.maintenance = { enabled: !!d.maintenanceEnabled, message: d.maintenanceMessage ?? '', endsAt: (d.maintenanceEndsAt ?? '').slice(0, 16) };
    this.endDate = SystemConfigComponent.toDate(this.maintenance.endsAt);
    this.flags = Object.entries(d.flags ?? {}).map(([key, value]) => ({ key, value: !!value }));
    this.revision = d.revision;
    for (const [kind, key] of [['LOGO', d.logoKey], ['ICON', d.iconKey], ['FAVICON', d.faviconKey]] as [AssetKind, string | null | undefined][]) {
      this.assets[kind] = { key: key ?? '', url: key ? this.publicAssetUrl(kind) : '', busy: false, error: '' };
    }
  }

  // ── Branding images ─────────────────────────────────────────────────────
  /** Public image address. In dev the API is on another origin; in production it is the same origin. */
  publicAssetUrl(kind: AssetKind): string {
    return `${environment.zesteApiBaseUrl}/zestecore/app-config/asset/${kind.toLowerCase()}?v=${this.revision ?? 0}`;
  }

  async onAsset(kind: AssetKind, ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const a = this.assets[kind];
    a.error = '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) a.error = 'Use a PNG, JPG or WebP image.';
    else if (file.size > 512 * 1024) a.error = 'The image is over 512 KB. Choose a smaller one.';
    else {
      try {
        const m = await readMediaMeta(file);
        if (kind !== 'LOGO' && m.width !== m.height) a.error = 'This image must be square (the same width and height).';
        else if (kind === 'ICON' && m.width < 192) a.error = 'The app icon must be at least 192 x 192 pixels.';
      } catch { a.error = 'We could not read this image. Try another file.'; }
    }
    if (a.error) { this.cdr.markForCheck(); return; }
    a.busy = true;
    this.cdr.markForCheck();
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    this.apiService.doPostParams<any>(APIPath.SYSTEM_CONFIG_ASSET_UPLOAD, fd).subscribe({
      next: res => {
        a.busy = false;
        if (res?.success) { a.key = res.data?.key ?? a.key; a.url = URL.createObjectURL(file); }
        this.cdr.markForCheck();
      },
      error: () => { a.busy = false; this.cdr.markForCheck(); }
    });
  }

  // ── History ─────────────────────────────────────────────────────────────
  private onStepOpened(): void {
    if (this.activeStep === this.steps.length && !this.history.length) this.loadHistory();
  }

  loadHistory(page = this.historyPage): void {
    this.historyLoading = true;
    this.historyPage = page;
    this.cdr.markForCheck();
    this.apiService.doPost<any>(APIPath.SYSTEM_CONFIG_HISTORY, { requestObject: { page, size: this.historySize } }).subscribe({
      next: res => {
        this.historyLoading = false;
        this.history = res?.data?.records ?? [];
        this.historyTotal = res?.data?.totalCount ?? 0;
        this.cdr.markForCheck();
      },
      error: () => { this.historyLoading = false; this.cdr.markForCheck(); }
    });
  }

  get historyLastPage(): boolean { return (this.historyPage + 1) * this.historySize >= this.historyTotal; }

  /** 'supportPhone' to 'Support phone'. */
  fieldLabel(f: string): string {
    const t = f.replace(/([A-Z])/g, ' $1').replace(/[_.]/g, ' ').trim().toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  showValue(v: unknown): string {
    if (v === null || v === undefined || v === '') return 'empty';
    const t = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return t.length > 80 ? t.slice(0, 77) + '...' : t;
  }

  // ── Client-side checks, same rules as the server ────────────────────────
  private static readonly HEX = /^#[0-9a-fA-F]{6}$/;
  private static readonly VERSION = /^\d+\.\d+\.\d+$/;
  private static readonly HTTPS = /^https:\/\/\S+$/i;
  private static readonly FLAG_KEY = /^[a-z0-9_]{1,40}$/;

  private bad(v: string, ok: (x: string) => boolean): boolean { return !!v && !ok(v.trim()); }
  private phoneOk = (x: string) => /^\d{7,15}$/.test(x.replace(/[\s+\-()]/g, ''));
  private httpsOk = (x: string) => SystemConfigComponent.HTTPS.test(x);

  /** Error text per field name; an empty object means the form can be saved. */
  get errors(): Record<string, string> {
    const e: Record<string, string> = {};
    const phone = 'Enter 7 to 15 digits.';
    const url = 'The address must start with https://.';
    const col = 'Use a colour like #1A2B3C.';
    const ver = 'Use a version like 1.2.3.';
    if ((this.identitySettings.appName ?? '').trim().length < 3) e['appName'] = 'Enter an application name of at least 3 characters.';
    if (this.bad(this.contact.supportPhone, this.phoneOk)) e['supportPhone'] = phone;
    if (this.bad(this.contact.supportWhatsapp, this.phoneOk)) e['supportWhatsapp'] = phone;
    if (this.bad(this.contact.website, this.httpsOk)) e['website'] = url;
    if (this.bad(this.contact.termsUrl, this.httpsOk)) e['termsUrl'] = url;
    if (this.bad(this.contact.privacyUrl, this.httpsOk)) e['privacyUrl'] = url;
    if (this.bad(this.release.updateUrlAndroid, this.httpsOk)) e['updateUrlAndroid'] = url;
    for (const k of ['primaryColor', 'themeColor', 'backgroundColor'] as const) {
      if (this.bad(this.branding[k], x => SystemConfigComponent.HEX.test(x))) e[k] = col;
    }
    for (const k of ['minVersionPwa', 'latestVersionPwa', 'minVersionAndroid', 'latestVersionAndroid'] as const) {
      if (this.bad(this.release[k], x => SystemConfigComponent.VERSION.test(x))) e[k] = ver;
    }
    // A web version nobody has deployed would block or nag everyone, the CEO included.
    for (const k of ['minVersionPwa', 'latestVersionPwa'] as const) {
      if (!e[k] && isVersionHigher(this.release[k], APP_VERSION)) e[k] = `Deploy and open version ${this.release[k]} first. This one is ${APP_VERSION}.`;
    }
    if (this.bad(this.businessProfile.gstin, x => x.length === 15)) e['gstin'] = 'A GSTIN has 15 characters, like 29ABCDE1234F1Z5.';
    const rate = this.tax.gstRate;
    if (rate != null && (rate < 0 || rate > 50)) e['gstRate'] = 'Enter a rate from 0 to 50.';
    if (this.bad(this.tax.sacCode, x => /^\d{4,8}$/.test(x))) e['sacCode'] = 'Use 4 to 8 digits.';
    if (this.maintenance.message.length > 200) e['maintenanceMessage'] = 'Keep the message to 200 characters.';
    return e;
  }

  get hasErrors(): boolean { return Object.keys(this.errors).length > 0; }

  hexOr(v: string): string { return SystemConfigComponent.HEX.test(v) ? v : '#000000'; }

  get flagKeyError(): string {
    const k = this.flagKey;
    if (!k) return this.newFlagKey.trim() ? 'Use English letters and numbers, up to 40 characters.' : '';
    if (!SystemConfigComponent.FLAG_KEY.test(k)) return 'Use English letters and numbers, up to 40 characters.';
    return this.flags.some(f => f.key === k) ? 'That switch already exists.' : '';
  }

  addFlag(): void {
    const key = this.flagKey;
    if (!key || this.flagKeyError) return;
    this.flags = [...this.flags, { key, value: true }];
    this.newFlagKey = '';
    this.cdr.markForCheck();
  }

  removeFlag(key: string): void {
    this.flags = this.flags.filter(f => f.key !== key);
    this.cdr.markForCheck();
  }

  setStep(stepId: number): void {
    this.activeStep = stepId;
    this.onStepOpened();
  }

  readonly historyColumns = ['revision', 'changedBy', 'changedAt', 'changes'];
  trackHistory = (_: number, h: { revision: number }): number => h.revision;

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
  saveSettings(tab: number = this.activeStep): void {
    if (Object.keys(this.errorsFor(tab)).length) {
      this.apiService.openSnackBar('Fix the highlighted fields before saving.', 'ERROR');
      return;
    }
    this.isSaving = true;
    this.cdr.markForCheck();

    const requestObject = this.payloadFor(tab);

    const targetApi = this.hasExistingConfig ? APIPath.SYSTEM_CONFIG_UPDATE : APIPath.SYSTEM_CONFIG_SAVE;
    const payload = { requestObject };

    this.apiService.doPost<any>(targetApi, payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res && res.success) {
          this.hasExistingConfig = true;
          if (res.data?.revision != null) this.revision = res.data.revision;
          this.apiService.openSnackBar(res.message || 'System configuration saved successfully.', 'SUCCESS');
          if (tab === 2) this.saveTax();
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

  /** Saves the web app manifest, and the app icon when one is uploaded, to the device. */
  async downloadPwaAssets(): Promise<void> {
    this.isGeneratingManifest = true;
    this.cdr.markForCheck();
    try {
      const manifest = await this.fetchFile(APIPath.APP_CONFIG_MANIFEST);
      this.saveFile(manifest, 'manifest.webmanifest');
      const icon: string | undefined = JSON.parse(await manifest.text()).icons?.[0]?.src;
      if (icon) {
        const image = await this.fetchFile(icon);
        this.saveFile(image, `app-icon.${image.type.split('/')[1] || 'png'}`);
        this.apiService.openSnackBar('Manifest and app icon downloaded', 'SUCCESS');
      } else {
        this.apiService.openSnackBar('Manifest downloaded. Upload an app icon in Branding to include it.', 'WARN');
      }
    } catch {
      this.apiService.openSnackBar('Could not download the PWA assets. Check the connection and try again.', 'ERROR');
    } finally {
      this.isGeneratingManifest = false;
      this.cdr.markForCheck();
    }
  }

  /** Both files are public, so no token is sent. */
  private async fetchFile(path: string): Promise<Blob> {
    const response = await fetch(environment.apiBaseUrl + path, { cache: 'no-store' });
    if (!response.ok) throw new Error(String(response.status));
    return response.blob();
  }

  private saveFile(content: Blob, name: string): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(content);
    link.download = name;
    link.click();
    // Revoking at once can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  /** The fields each tab owns. Saving a tab sends only these, so other tabs are never touched. */
  private static readonly TAB_ERROR_FIELDS: Record<number, string[]> = {
    1: ['appName'],
    2: ['gstin', 'gstRate', 'sacCode'],
    5: ['supportPhone', 'supportWhatsapp', 'website', 'termsUrl', 'privacyUrl'],
    6: ['primaryColor', 'themeColor', 'backgroundColor'],
    7: ['minVersionPwa', 'latestVersionPwa', 'minVersionAndroid', 'latestVersionAndroid', 'updateUrlAndroid'],
    8: ['maintenanceMessage']
  };

  errorsFor(tab: number): Record<string, string> {
    const all = this.errors;
    const mine = SystemConfigComponent.TAB_ERROR_FIELDS[tab] ?? [];
    return Object.fromEntries(Object.entries(all).filter(([k]) => mine.includes(k)));
  }

  /** Optional text: a filled box is sent, an emptied box is listed in `clear` so the server removes it. */
  private text(o: ApiSystemConfig & { clear?: string[] }, key: keyof ApiSystemConfig, v: string): void {
    const t = (v ?? '').trim();
    if (t) (o as Record<string, unknown>)[key] = t;
    else (o.clear ??= []).push(key);
  }

  private payloadFor(tab: number): ApiSystemConfig & { clear?: string[] } {
    const o: ApiSystemConfig & { clear?: string[] } = {};
    // The very first save must carry the application name.
    if (!this.hasExistingConfig) o.applicationName = this.identitySettings.appName;
    switch (tab) {
      case 1:
        o.applicationName = this.identitySettings.appName;
        o.version = this.identitySettings.version;
        this.text(o, 'companyName', this.identitySettings.companyName);
        this.text(o, 'supportEmail', this.identitySettings.supportEmail);
        this.text(o, 'aboutDescription', this.identitySettings.aboutUs);
        break;
      case 2:
        o.businessType = this.businessProfile.businessType ? this.businessProfile.businessType.toUpperCase().replace(/_/g, ' ') : 'Private Limited';
        this.text(o, 'legalBusinessName', this.businessProfile.legalBusinessName);
        this.text(o, 'gstin', this.businessProfile.gstin);
        this.text(o, 'pan', this.businessProfile.pan);
        this.text(o, 'registeredAddress', this.businessProfile.registeredAddress);
        break;
      case 3:
        o.timezone = this.regionalSettings.timezone;
        o.dateFormat = this.regionalSettings.dateFormat;
        o.financialYearStartMonth = this.monthNumToString(this.regionalSettings.financialYearStartMonth);
        o.supportedLanguages = this.languageSettings.supportedLanguages;
        o.defaultLanguageCode = this.languageSettings.defaultLanguage;
        break;
      case 4:
        o.pwaEnabled = this.distSettings.pwaEnabled;
        break;
      case 5:
        for (const k of ['supportPhone', 'supportWhatsapp', 'website', 'termsUrl', 'privacyUrl'] as const) this.text(o, k, this.contact[k]);
        break;
      case 6:
        for (const k of ['primaryColor', 'themeColor', 'backgroundColor'] as const) this.text(o, k, this.branding[k]);
        break;
      case 7:
        for (const k of ['minVersionPwa', 'latestVersionPwa', 'minVersionAndroid', 'latestVersionAndroid', 'updateUrlAndroid'] as const) this.text(o, k, this.release[k]);
        o.forceUpdate = this.release.forceUpdate;
        break;
      case 8:
        o.maintenanceEnabled = this.maintenance.enabled;
        this.text(o, 'maintenanceMessage', this.maintenance.message);
        if (this.maintenance.endsAt) o.maintenanceEndsAt = this.maintenance.endsAt + ':00';
        else (o.clear ??= []).push('maintenanceEndsAt');
        break;
      case 9:
        o.flags = Object.fromEntries(this.flags.map(f => [f.key, f.value]));
        break;
    }
    return o;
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

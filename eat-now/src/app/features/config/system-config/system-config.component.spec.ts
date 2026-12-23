import { FormsModule } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SystemConfigComponent } from './system-config.component';
import { DynamicFieldService } from '../../../shared/services/dynamic-field.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';

describe('SystemConfigComponent', () => {
  let component: SystemConfigComponent;
  let fixture: ComponentFixture<SystemConfigComponent>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let translateServiceSpy: jasmine.SpyObj<TranslateService>;
  let fieldServiceSpy: jasmine.SpyObj<DynamicFieldService>;

  beforeEach(async () => {
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']);
    // Inquiry finds an existing configuration by default.
    apiServiceSpy.doPost.and.returnValue(of({ success: true, status: 200, message: 'Saved', data: { id: 'cfg1', applicationName: 'MyHostel', businessType: 'Private Limited', financialYearStartMonth: 'JULY', defaultLanguageCode: 'te', pwaEnabled: false } }));
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    translateServiceSpy = jasmine.createSpyObj('TranslateService', ['use']);
    fieldServiceSpy = jasmine.createSpyObj('DynamicFieldService', ['fields$']);
    (fieldServiceSpy as any).fields$ = of([]);

    await TestBed.configureTestingModule({
      declarations: [SystemConfigComponent],
      imports: [FormsModule],
      providers: [
        { provide: DynamicFieldService, useValue: fieldServiceSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: TranslateService, useValue: translateServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SystemConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize at step 1', () => {
    expect(component.activeStep).toBe(1);
  });

  it('should have 10 configuration steps', () => {
    expect(component.steps.length).toBe(10);
  });

  it('should switch tab on setStep()', () => {
    component.setStep(4);
    expect(component.activeStep).toBe(4);
  });

  it('should save only the fields of the tab being saved', () => {
    component.hasExistingConfig = true;
    component.contact.website = '';
    component.contact.supportPhone = '+91 98765 43210';
    component.saveSettings(5);
    const [path, body] = apiServiceSpy.doPost.calls.mostRecent().args as [APIPath, any];
    expect(path).toBe(APIPath.SYSTEM_CONFIG_UPDATE);
    expect(body.requestObject.supportPhone).toBe('+91 98765 43210');
    expect(body.requestObject.clear).toContain('website');
    expect(body.requestObject.applicationName).toBeUndefined();
    expect(body.requestObject.timezone).toBeUndefined();
    expect(body.requestObject.pwaEnabled).toBeUndefined();
  });

  it('should set breadcrumbs and load the existing config via inquiry on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.SYSTEM_CONFIG_INQUIRY, { requestObject: {} });
    expect(component.hasExistingConfig).toBeTrue();
    expect(component.isLoading).toBeFalse();
    expect(component.identitySettings.appName).toBe('MyHostel');
    expect(component.businessProfile.businessType).toBe('private_limited');
    expect(component.regionalSettings.financialYearStartMonth).toBe(7);
    expect(component.languageSettings.defaultLanguage).toBe('te');
    expect(component.distSettings.pwaEnabled).toBeFalse();
  });

  it('should fall back to the GET endpoint when inquiry fails', () => {
    apiServiceSpy.doPost.and.callFake(((path: APIPath) => path === APIPath.SYSTEM_CONFIG_INQUIRY
      ? throwError(() => new Error('not found'))
      : of({ success: true, status: 200, message: '', data: { applicationName: 'Fallback' } })) as any);
    component.hasExistingConfig = false;
    component.fetchSystemConfig();
    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.SYSTEM_CONFIG_GET, { requestObject: {} });
    expect(component.hasExistingConfig).toBeTrue();
    expect(component.identitySettings.appName).toBe('Fallback');
    expect(component.isLoading).toBeFalse();
  });

  it('should save to the SAVE endpoint when no config exists yet', () => {
    component.hasExistingConfig = false;
    component.regionalSettings.financialYearStartMonth = 10;
    component.saveSettings(3);
    const [path, body] = apiServiceSpy.doPost.calls.mostRecent().args as [APIPath, any];
    expect(path).toBe(APIPath.SYSTEM_CONFIG_SAVE);
    expect(body.requestObject.financialYearStartMonth).toBe('OCTOBER');
    expect(body.requestObject.applicationName).toBeTruthy();
    expect(component.hasExistingConfig).toBeTrue();
    expect(component.isSaving).toBeFalse();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Saved', 'SUCCESS');
  });

  it('should show an error snackbar when saving fails', () => {
    apiServiceSpy.doPost.and.returnValue(throwError(() => ({ error: { message: 'Invalid GSTIN' } })));
    component.saveSettings();
    expect(component.isSaving).toBeFalse();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Invalid GSTIN', 'ERROR');
  });

  it('downloads the manifest and the app icon', async () => {
    const manifest = new Blob([JSON.stringify({ icons: [{ src: '/zestecore/app-config/asset/icon?v=2' }] })]);
    const fetchSpy = spyOn(window, 'fetch').and.callFake(async url =>
      new Response(String(url).includes('manifest') ? manifest : new Blob(['x'], { type: 'image/png' })));
    const names: string[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) { names.push(this.download); });
    await component.downloadPwaAssets();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(names).toEqual(['manifest.webmanifest', 'app-icon.png']);
    expect(component.isGeneratingManifest).toBeFalse();
  });

  it('should add a new language', () => {
    const initialCount = component.languageSettings.supportedLanguages.length;
    component.newLangCode = 'es';
    component.addLanguage();
    expect(component.languageSettings.supportedLanguages.length).toBe(initialCount + 1);
  });

  it('should not add duplicate language', () => {
    component.newLangCode = 'en';
    const initialCount = component.languageSettings.supportedLanguages.length;
    component.addLanguage();
    expect(component.languageSettings.supportedLanguages.length).toBe(initialCount);
  });

  it('should remove a language', () => {
    const initial = component.languageSettings.supportedLanguages.length;
    component.removeLanguage('hi');
    expect(component.languageSettings.supportedLanguages.length).toBe(initial - 1);
  });

  it('should toggle addLangForm', () => {
    expect(component.showAddLangForm).toBeFalse();
    component.toggleAddLangForm();
    expect(component.showAddLangForm).toBeTrue();
    component.toggleAddLangForm();
    expect(component.showAddLangForm).toBeFalse();
  });

  it('should call translate.use on onLanguageChange()', () => {
    component.languageSettings.defaultLanguage = 'hi';
    component.onLanguageChange();
    expect(translateServiceSpy.use).toHaveBeenCalledWith('hi');
  });

  it('should navigate to dashboard on navigateToDashboard()', () => {
    component.navigateToDashboard();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should block saving and report errors for bad contact, colour and version values', () => {
    component.contact.termsUrl = 'http://x.com';
    component.branding.primaryColor = '#12';
    component.release.minVersionPwa = '1.2';
    expect(Object.keys(component.errors).sort()).toEqual(['minVersionPwa', 'primaryColor', 'termsUrl']);
    expect(Object.keys(component.errorsFor(6))).toEqual(['primaryColor']);
    apiServiceSpy.doPost.calls.reset();
    component.saveSettings(6);
    expect(apiServiceSpy.doPost).not.toHaveBeenCalled();
  });

  it('should save GST with the Business Profile name, GSTIN and address when that tab is saved', () => {
    component.hasExistingConfig = true;
    component.businessProfile.legalBusinessName = 'Zeste Pvt Ltd';
    component.businessProfile.gstin = '29abcde1234f1z5';
    component.businessProfile.registeredAddress = 'Bengaluru';
    component.tax = { gstRate: 28, gstInclusive: true, sacCode: '998314' };
    component.saveSettings(2);
    const [path, body] = apiServiceSpy.doPost.calls.mostRecent().args as [APIPath, any];
    expect(path).toBe(APIPath.PLATFORM_BILLING_SAVE);
    expect(body.requestObject).toEqual({ gstRate: 28, gstInclusive: true, sacCode: '998314', legalName: 'Zeste Pvt Ltd', gstin: '29ABCDE1234F1Z5', address: 'Bengaluru' });
  });

  it('should block the Business Profile save when the GST rate is out of range', () => {
    component.tax.gstRate = 60;
    apiServiceSpy.doPost.calls.reset();
    component.saveSettings(2);
    expect(apiServiceSpy.doPost).not.toHaveBeenCalled();
  });

  it('should only accept feature switch keys like show_offers', () => {
    component.newFlagKey = '!!!';
    component.addFlag();
    expect(component.flags.length).toBe(0);
    component.newFlagKey = 'show_offers';
    component.addFlag();
    expect(component.flags).toEqual([{ key: 'show_offers', value: true }]);
  });
  it('refuses a web version that is not deployed yet', () => {
    component.release.minVersionPwa = '999.0.0';
    component.release.latestVersionPwa = '999.0.0';
    expect(component.errors['minVersionPwa']).toContain('first');
    expect(component.errors['latestVersionPwa']).toContain('first');
  });

});

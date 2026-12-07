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

  it('should have 4 configuration steps', () => {
    expect(component.steps.length).toBe(4);
  });

  it('should set step 1 as active initially', () => {
    expect(component.steps[0].status).toBe('active');
  });

  it('should navigate to next step and save on nextStep()', () => {
    apiServiceSpy.doPost.calls.reset();
    component.nextStep();
    expect(component.activeStep).toBe(2);
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('active');
    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.SYSTEM_CONFIG_UPDATE, jasmine.any(Object));
  });

  it('should stay on the last step and save on nextStep()', () => {
    component.setStep(4);
    apiServiceSpy.doPost.calls.reset();
    component.nextStep();
    expect(component.activeStep).toBe(4);
    expect(apiServiceSpy.doPost).toHaveBeenCalledTimes(1);
  });

  it('should navigate to previous step on prevStep()', () => {
    component.activeStep = 3;
    component.prevStep();
    expect(component.activeStep).toBe(2);
  });

  it('should not go below step 1 on prevStep()', () => {
    component.activeStep = 1;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('should set a specific step on setStep()', () => {
    component.setStep(4);
    expect(component.activeStep).toBe(4);
  });

  it('should update step statuses when setStep called', () => {
    component.setStep(3);
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('completed');
    expect(component.steps[2].status).toBe('active');
    expect(component.steps[3].status).toBe('pending');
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
    component.saveSettings();
    const [path, body] = apiServiceSpy.doPost.calls.mostRecent().args as [APIPath, any];
    expect(path).toBe(APIPath.SYSTEM_CONFIG_SAVE);
    expect(body.requestObject.financialYearStartMonth).toBe('OCTOBER');
    expect(body.requestObject.businessType).toBe('PRIVATE LIMITED');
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

  it('should call the PWA manifest endpoint on generatePwaManifest()', () => {
    spyOn(console, 'log');
    component.generatePwaManifest();
    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.SYSTEM_CONFIG_PWA_MANIFEST, { requestObject: {} });
    expect(component.isGeneratingManifest).toBeFalse();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('PWA Asset Manifest generated successfully!', 'SUCCESS');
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
});

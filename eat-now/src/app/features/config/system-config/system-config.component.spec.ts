import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SystemConfigComponent } from './system-config.component';
import { DynamicFieldService } from '../../../shared/services/dynamic-field.service';
import { ThemeService } from '../../../shared/services/theme.service';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, Subject } from 'rxjs';

describe('SystemConfigComponent', () => {
  let component: SystemConfigComponent;
  let fixture: ComponentFixture<SystemConfigComponent>;
  let themeServiceSpy: jasmine.SpyObj<ThemeService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let translateServiceSpy: jasmine.SpyObj<TranslateService>;
  let fieldServiceSpy: jasmine.SpyObj<DynamicFieldService>;

  beforeEach(async () => {
    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState', 'setMode', 'setFontFamily']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    translateServiceSpy = jasmine.createSpyObj('TranslateService', ['use']);
    fieldServiceSpy = jasmine.createSpyObj('DynamicFieldService', ['fields$']);
    (fieldServiceSpy as any).fields$ = of([]);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light', fontFamily: 'Inter' });

    await TestBed.configureTestingModule({
      declarations: [SystemConfigComponent],
      providers: [
        { provide: DynamicFieldService, useValue: fieldServiceSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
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

  it('should set step 1 as active initially', () => {
    expect(component.steps[0].status).toBe('active');
  });

  it('should navigate to next step on nextStep()', () => {
    component.nextStep();
    expect(component.activeStep).toBe(2);
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('active');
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
    component.setStep(5);
    expect(component.activeStep).toBe(5);
  });

  it('should update step statuses when setStep called', () => {
    component.setStep(3);
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('completed');
    expect(component.steps[2].status).toBe('active');
    expect(component.steps[3].status).toBe('pending');
  });

  it('should call themeService.setMode on setMode()', () => {
    component.setMode('dark');
    expect(themeServiceSpy.setMode).toHaveBeenCalledWith('dark');
  });

  it('should call themeService.setFontFamily on setFontFamily()', () => {
    component.setFontFamily('Roboto');
    expect(themeServiceSpy.setFontFamily).toHaveBeenCalledWith('Roboto');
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

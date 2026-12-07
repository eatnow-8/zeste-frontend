import { ApiService } from '../../../common-library/services/api.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommunicationTemplateDetailComponent } from './communication-template-detail.component';
import { CommunicationTemplateService } from '../communication-template.service';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { MaterialModule } from '../../../material/material.module';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

describe('CommunicationTemplateDetailComponent', () => {
  let component: CommunicationTemplateDetailComponent;
  let fixture: ComponentFixture<CommunicationTemplateDetailComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let commServiceSpy: jasmine.SpyObj<CommunicationTemplateService>;
  let breadcrumbServiceSpy: jasmine.SpyObj<BreadcrumbService>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    commServiceSpy = jasmine.createSpyObj('CommunicationTemplateService', ['inquiryCommunication', 'saveCommunication', 'sendTest']);
    commServiceSpy.inquiryCommunication.and.returnValue(of({ success: true, data: null, message: '' }));
    breadcrumbServiceSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    await TestBed.configureTestingModule({
      declarations: [CommunicationTemplateDetailComponent],
      imports: [ReactiveFormsModule, MaterialModule, BrowserAnimationsModule, TranslateModule.forRoot()],
      providers: [
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: CommunicationTemplateService, useValue: commServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: BreadcrumbService, useValue: breadcrumbServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: (key: string) => key === 'id' ? 'new' : null },
              queryParamMap: { get: () => 'EMAIL' }
            }
          }
        }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(CommunicationTemplateDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize in create mode when id is "new"', () => {
    expect(component.isEditMode).toBeFalse();
  });

  it('should initialize templateForm with required controls', () => {
    expect(component.templateForm.contains('templateCode')).toBeTrue();
    expect(component.templateForm.contains('subject')).toBeTrue();
  });

  it('should require templateCode', () => {
    component.templateForm.get('templateCode')?.setValue('');
    expect(component.templateForm.get('templateCode')?.hasError('required')).toBeTrue();
  });

  it('should require subject', () => {
    component.templateForm.get('subject')?.setValue('');
    expect(component.templateForm.get('subject')?.hasError('required')).toBeTrue();
  });

  it('should have predefined variables list', () => {
    expect(component.variables.length).toBeGreaterThan(0);
    expect(component.variables).toContain('{{tenant_name}}');
    expect(component.variables).toContain('{{due_date}}');
  });
});

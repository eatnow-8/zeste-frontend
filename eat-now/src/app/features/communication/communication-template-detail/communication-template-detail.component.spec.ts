import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommunicationTemplateDetailComponent } from './communication-template-detail.component';
import { CommunicationTemplateService } from '../communication-template.service';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

describe('CommunicationTemplateDetailComponent', () => {
  let component: CommunicationTemplateDetailComponent;
  let fixture: ComponentFixture<CommunicationTemplateDetailComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let commServiceSpy: jasmine.SpyObj<CommunicationTemplateService>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    commServiceSpy = jasmine.createSpyObj('CommunicationTemplateService', ['getTemplateById', 'createTemplate', 'updateTemplate']);
    commServiceSpy.getTemplateById = jasmine.createSpy().and.returnValue(of({ success: true, data: null, message: '' }));

    await TestBed.configureTestingModule({
      declarations: [CommunicationTemplateDetailComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: CommunicationTemplateService, useValue: commServiceSpy },
        { provide: Router, useValue: routerSpy },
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

  it('should have predefined attributes list', () => {
    expect(component.attributes.length).toBeGreaterThan(0);
    expect(component.attributes).toContain('{{otp}}');
    expect(component.attributes).toContain('{{username}}');
  });

  it('should have predefined events list', () => {
    expect(component.events.length).toBeGreaterThan(0);
    expect(component.events).toContain('Payment Success');
  });
});

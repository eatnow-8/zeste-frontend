import { ApiService } from '../../../common-library/services/api.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommunicationTemplateListComponent } from './communication-template-list.component';
import { CommunicationTemplateService } from '../communication-template.service';
import { Router, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

describe('CommunicationTemplateListComponent', () => {
  let component: CommunicationTemplateListComponent;
  let fixture: ComponentFixture<CommunicationTemplateListComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let commServiceSpy: jasmine.SpyObj<CommunicationTemplateService>;
  let breadcrumbServiceSpy: jasmine.SpyObj<BreadcrumbService>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    commServiceSpy = jasmine.createSpyObj('CommunicationTemplateService', ['getAllCommunication', 'deleteCommunication']);
    commServiceSpy.getAllCommunication.and.returnValue(of({ success: true, data: { records: [], totalCount: 0 }, message: '' }));
    breadcrumbServiceSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    await TestBed.configureTestingModule({
      declarations: [CommunicationTemplateListComponent],
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: CommunicationTemplateService, useValue: commServiceSpy },
        { provide: Router, useValue: routerSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({}),
            snapshot: {
              queryParamMap: {
                get: (key: string) => null
              }
            }
          }
        },
        { provide: BreadcrumbService, useValue: breadcrumbServiceSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(CommunicationTemplateListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have 4 communication types', () => {
    expect(component.communicationTypes.length).toBe(4);
  });

  it('should have EMAIL as first type', () => {
    expect(component.communicationTypes[0].id).toBe('EMAIL');
  });

  it('should have WHATSAPP as last type', () => {
    const last = component.communicationTypes[component.communicationTypes.length - 1];
    expect(last.id).toBe('WHATSAPP');
  });

  it('should not have selected type initially', () => {
    expect(component.selectedType).toBeNull();
  });
});

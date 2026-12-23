import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComplaintsManagementModalComponent } from './complaints-management-modal.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { FormsModule } from '@angular/forms';

describe('ComplaintsManagementModalComponent (create mode)', () => {
  let component: ComplaintsManagementModalComponent;
  let fixture: ComponentFixture<ComplaintsManagementModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ComplaintsManagementModalComponent>>;
  let complaintTypeServiceSpy: jasmine.SpyObj<ComplaintTypeService>;

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    complaintTypeServiceSpy = jasmine.createSpyObj('ComplaintTypeService', ['getAllComplaintTypesForDropdown']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile', 'triggerDownloadFromBase64Blob']);

    complaintTypeServiceSpy.getAllComplaintTypesForDropdown.and.returnValue(of({
      success: true,
      data: { records: [] },
      message: ''
    }));

    await TestBed.configureTestingModule({
      declarations: [ComplaintsManagementModalComponent],
      imports: [NoopAnimationsModule, FormsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: {} },
        { provide: ComplaintTypeService, useValue: complaintTypeServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: FileService, useValue: fileSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ComplaintsManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize issue with empty fields', () => {
    expect(component.issue.complaintTypeId).toBe('');
    expect(component.issue.priority).toBe('');
    expect(component.issue.description).toBe('');
  });

  it('should have 3 priorities', () => {
    expect(component.priorities).toEqual(['LOW', 'MEDIUM', 'HIGH']);
  });

  it('should only offer OPEN as status when creating a complaint', () => {
    expect(component.statuses).toEqual(['OPEN']);
  });

  it('should load complaint types on init', () => {
    expect(complaintTypeServiceSpy.getAllComplaintTypesForDropdown).toHaveBeenCalled();
  });

  it('should not be submitting initially', () => {
    expect(component.isSubmitting).toBeFalse();
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

describe('ComplaintsManagementModalComponent (edit mode)', () => {
  let component: ComplaintsManagementModalComponent;
  let fixture: ComponentFixture<ComplaintsManagementModalComponent>;

  const existingIssue = {
    complaintTypeId: 'ct1',
    priority: 'high',
    description: 'Water leakage',
    tenantName: 'Bob',
    roomNumber: '101',
    status: 'IN_PROGRESS',
    actionTaken: ''
  };

  beforeEach(async () => {
    const complaintTypeServiceSpy = jasmine.createSpyObj('ComplaintTypeService', ['getAllComplaintTypesForDropdown']);
    complaintTypeServiceSpy.getAllComplaintTypesForDropdown.and.returnValue(of({ success: true, data: { records: [] }, message: '' }));

    await TestBed.configureTestingModule({
      declarations: [ComplaintsManagementModalComponent],
      imports: [NoopAnimationsModule, FormsModule],
      providers: [
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: { issue: existingIssue } },
        { provide: ComplaintTypeService, useValue: complaintTypeServiceSpy },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile', 'triggerDownloadFromBase64Blob']) },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ComplaintsManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should populate issue from dialog data in edit mode', () => {
    expect(component.issue.description).toBe('Water leakage');
    expect(component.issue.tenantName).toBe('Bob');
  });

  it('should uppercase priority from data', () => {
    expect(component.issue.priority).toBe('HIGH');
  });

  it('should set status from data', () => {
    expect(component.issue.status).toBe('IN_PROGRESS');
  });

  it('should offer the current status plus the allowed transitions', () => {
    expect(component.statuses).toEqual(['IN_PROGRESS', 'RESOLVED']);
  });
  it('loads the photo of a saved complaint for its preview', () => {
    const imageSrc = jasmine.createSpy('imageSrc').and.returnValue(of('data:image/png;base64,QUJD'));
    (component as any).fileService = { imageSrc };
    component.issue = { ...component.issue, id: 'c1', attachmentNames: ['tenants/c/a.png'] } as any;
    component.ngOnInit();
    expect(imageSrc).toHaveBeenCalledWith('tenants/c/a.png');
    expect(component.issue.imagePreview).toBe('data:image/png;base64,QUJD');
  });

});

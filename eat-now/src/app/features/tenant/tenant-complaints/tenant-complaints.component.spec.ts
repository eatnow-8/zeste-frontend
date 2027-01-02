import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantComplaintsComponent } from './tenant-complaints.component';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { FileService } from '../../../shared/services/file.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

describe('TenantComplaintsComponent', () => {
  let component: TenantComplaintsComponent;
  let fixture: ComponentFixture<TenantComplaintsComponent>;
  let complaintServiceSpy: jasmine.SpyObj<ComplaintService>;
  let complaintTypeServiceSpy: jasmine.SpyObj<ComplaintTypeService>;

  beforeEach(async () => {
    complaintServiceSpy = jasmine.createSpyObj('ComplaintService', ['getComplaints', 'createComplaint', 'searchComplaints']);
    complaintTypeServiceSpy = jasmine.createSpyObj('ComplaintTypeService', ['getAllComplaintTypes', 'getAllComplaintTypesForDropdown']);
    const notifSpy = jasmine.createSpyObj('NotificationService', ['sendManualNotification']);
    const fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile', 'triggerDownloadFromBase64Blob']);

    complaintServiceSpy.getComplaints.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));
    complaintTypeServiceSpy.getAllComplaintTypes.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      declarations: [TenantComplaintsComponent],
      providers: [
        { provide: ComplaintService, useValue: complaintServiceSpy },
        { provide: ComplaintTypeService, useValue: complaintTypeServiceSpy },
        { provide: NotificationService, useValue: notifSpy },
        { provide: FileService, useValue: fileSpy },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantComplaintsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize activeView to "list"', () => {
    expect(component.activeView).toBe('list');
  });

  it('should initialize statusFilter to "all"', () => {
    expect(component.statusFilter).toBe('all');
  });

  it('should initialize searchTerm as empty', () => {
    expect(component.searchTerm).toBe('');
  });

  it('should have 3 priorities', () => {
    expect(component.priorities).toEqual(['LOW', 'MEDIUM', 'HIGH']);
  });

  it('should load complaints on init', () => {
    expect(complaintServiceSpy.getComplaints).toHaveBeenCalledWith(0, 100);
  });

  it('should switch to create view on showCreateForm()', () => {
    component.showCreateForm();
    expect(component.activeView).toBe('create');
  });

  it('should switch back to list on showComplaintsList()', () => {
    component.activeView = 'create';
    component.showComplaintsList();
    expect(component.activeView).toBe('list');
  });

  it('should set selectedComplaint on viewComplaintDetail()', () => {
    const complaint: any = { id: 'c1', status: 'OPEN' };
    component.viewComplaintDetail(complaint);
    expect(component.selectedComplaint).toEqual(complaint);
  });

  it('should clear selectedComplaint on closeComplaintDetail()', () => {
    component.selectedComplaint = { id: 'c1' } as any;
    component.closeComplaintDetail();
    expect(component.selectedComplaint).toBeNull();
  });

  it('should filter complaints by status', () => {
    component.myComplaints = [
      { status: 'OPEN' } as any,
      { status: 'CLOSED' } as any
    ];
    component.onStatusFilterChange('OPEN');
    expect(component.filteredComplaints.every(c => c.status === 'OPEN')).toBeTrue();
  });

  it('should clear search and refilter on clearSearch()', () => {
    component.searchTerm = 'something';
    component.clearSearch();
    expect(component.searchTerm).toBe('');
  });

  it('should validate form correctly', () => {
    component.newComplaint = { complaintTypeId: '', description: '', priority: '' };
    expect(component.isFormValid()).toBeFalse();

    component.newComplaint = { complaintTypeId: 'ct1', description: 'broken pipe', priority: 'HIGH' };
    expect(component.isFormValid()).toBeTrue();
  });

  it('should return correct status class', () => {
    expect(component.getStatusClass('OPEN')).toBe('status-pending');
    expect(component.getStatusClass('CLOSED')).toBe('status-resolved');
    expect(component.getStatusClass('IN_PROGRESS')).toBe('status-progress');
  });

  it('should return correct priority class', () => {
    expect(component.getPriorityClass('LOW')).toBe('priority-low');
    expect(component.getPriorityClass('HIGH')).toBe('priority-high');
  });

  it('should not have image when no file set', () => {
    expect(component.hasImage).toBeFalse();
  });

  it('should format date safely for undefined', () => {
    expect(component.formatDate(undefined)).toBe('N/A');
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

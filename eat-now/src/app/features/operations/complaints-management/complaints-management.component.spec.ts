import { NotificationService } from '../../../shared/services/notification.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComplaintsManagementComponent } from './complaints-management.component';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { MatDialog } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

describe('ComplaintsManagementComponent', () => {
  let component: ComplaintsManagementComponent;
  let fixture: ComponentFixture<ComplaintsManagementComponent>;
  let complaintServiceSpy: jasmine.SpyObj<ComplaintService>;

  beforeEach(async () => {
    complaintServiceSpy = jasmine.createSpyObj('ComplaintService', ['getComplaints', 'searchComplaints', 'updateComplaint']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    complaintServiceSpy.getComplaints.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      declarations: [ComplaintsManagementComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', { sendManualNotification: of({}) }) },
        { provide: ComplaintService, useValue: complaintServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: MatDialog, useValue: dialogSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ComplaintsManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize selectedCaseFilter to "All"', () => {
    expect(component.selectedCaseFilter).toBe('All');
  });

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSize to 10', () => {
    expect(component.pageSize).toBe(10);
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('complaintNumber');
    expect(component.displayedColumns).toContain('priority');
    expect(component.displayedColumns).toContain('status');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should load complaints on init', () => {
    expect(complaintServiceSpy.getComplaints).toHaveBeenCalledWith(0, 10);
  });

  it('should use search API when status filter is active', () => {
    complaintServiceSpy.searchComplaints = jasmine.createSpy().and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));
    component.selectedCaseFilter = 'OPEN';
    component.loadComplaints();
    expect(complaintServiceSpy.searchComplaints).toHaveBeenCalled();
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

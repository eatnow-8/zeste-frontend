import { TestBed } from '@angular/core/testing';
import { ComplaintService } from './complaint.service';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { of } from 'rxjs';

describe('ComplaintService', () => {
  let service: ComplaintService;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;

  const mockPreference = PreferenceType.YOURS;
  const mockSuccessResponse = { success: true, data: {}, message: 'OK' };

  const mockComplaint = {
    id: 'complaint-001',
    complaintTypeId: 'type-001',
    description: 'Water leakage in room 201',
    priority: 'HIGH',
    status: 'OPEN'
  };

  beforeEach(() => {
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getPreferenceValue']);

    apiServiceSpy.doPost.and.returnValue(of(mockSuccessResponse));
    preferenceServiceSpy.getPreferenceValue.and.returnValue(mockPreference);

    TestBed.configureTestingModule({
      providers: [
        ComplaintService,
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy }
      ]
    });

    service = TestBed.inject(ComplaintService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── createComplaint ────────────────────────────────────────────────────────

  it('createComplaint() should call doPost with complaint data in requestObject', () => {
    const newComplaint = {
      complaintTypeId: 'type-001',
      description: 'Broken window',
      priority: 'MEDIUM'
    };
    service.createComplaint(newComplaint).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/complaints/create'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          complaintTypeId: 'type-001',
          description: 'Broken window',
          priority: 'MEDIUM'
        })
      })
    );
  });

  it('createComplaint() should include preference from PreferenceService', () => {
    service.createComplaint({}).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('createComplaint() should return the API response', (done) => {
    service.createComplaint(mockComplaint).subscribe(res => {
      expect(res.success).toBeTrue();
      done();
    });
  });

  // ─── updateComplaint ────────────────────────────────────────────────────────

  it('updateComplaint() should call doPost with id, status, and actionTaken', () => {
    const updateData = {
      id: 'complaint-001',
      status: 'RESOLVED',
      actionTaken: 'Replaced the window'
    };
    service.updateComplaint(updateData).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/complaints/update'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          id: 'complaint-001',
          status: 'RESOLVED',
          actionTaken: 'Replaced the window'
        })
      })
    );
  });

  it('updateComplaint() should include preference from PreferenceService', () => {
    service.updateComplaint({ id: 'c-001' }).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  // ─── getComplaints ──────────────────────────────────────────────────────────

  it('getComplaints() should call doPost with page and size', () => {
    service.getComplaints(0, 10).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/complaints/all'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ page: 0, size: 10 })
      })
    );
  });

  it('getComplaints() should include preference', () => {
    service.getComplaints(0, 5).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('getComplaints() should return paginated API response', (done) => {
    const mockListResponse = {
      success: true,
      data: { records: [mockComplaint], totalCount: 1 },
      message: ''
    };
    apiServiceSpy.doPost.and.returnValue(of(mockListResponse));

    service.getComplaints(0, 10).subscribe(res => {
      expect(res.data.records.length).toBe(1);
      expect(res.data.records[0].description).toBe('Water leakage in room 201');
      done();
    });
  });

  // ─── getComplaintById ───────────────────────────────────────────────────────

  it('getComplaintById() should call doPost with complaint id', () => {
    service.getComplaintById('complaint-001').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/complaints/inquiry'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ id: 'complaint-001' })
      })
    );
  });

  it('getComplaintById() should include preference', () => {
    service.getComplaintById('complaint-001').subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('getComplaintById() should return single complaint response', (done) => {
    const singleResponse = { success: true, data: mockComplaint, message: '' };
    apiServiceSpy.doPost.and.returnValue(of(singleResponse));

    service.getComplaintById('complaint-001').subscribe(res => {
      expect(res.data.id).toBe('complaint-001');
      expect(res.data.priority).toBe('HIGH');
      done();
    });
  });

  // ─── searchComplaints ───────────────────────────────────────────────────────

  it('searchComplaints() should call doPost with filter fields in requestObject', () => {
    const filter = { status: 'OPEN', page: 0, size: 10 };
    service.searchComplaints(filter).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/complaints/search'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          status: 'OPEN',
          page: 0,
          size: 10
        })
      })
    );
  });

  it('searchComplaints() should include preference', () => {
    service.searchComplaints({ status: 'OPEN' }).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('searchComplaints() should return filtered complaints', (done) => {
    const filteredResponse = {
      success: true,
      data: { records: [mockComplaint], totalCount: 1 },
      message: ''
    };
    apiServiceSpy.doPost.and.returnValue(of(filteredResponse));

    service.searchComplaints({ status: 'OPEN' }).subscribe(res => {
      expect(res.data.totalCount).toBe(1);
      expect(res.data.records[0].status).toBe('OPEN');
      done();
    });
  });

  it('searchComplaints() should call getPreferenceValue each time', () => {
    service.searchComplaints({ status: 'OPEN' }).subscribe();
    service.searchComplaints({ status: 'RESOLVED' }).subscribe();

    expect(preferenceServiceSpy.getPreferenceValue).toHaveBeenCalledTimes(2);
  });
});

import { TestBed } from '@angular/core/testing';
import { TenantService } from './tenant.service';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { Tenant } from '../../common-library/model';
import { of } from 'rxjs';

describe('TenantService', () => {
  let service: TenantService;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;

  const mockPreference = PreferenceType.YOURS;
  const mockSuccessResponse = { success: true, data: {}, message: 'OK' };

  const mockTenant: Tenant = {
    id: 'tenant-001',
    fullName: 'Alice Smith',
    email: 'alice@example.com',
    phone: '9876543210',
    roomId: 'room-001',
    checkInDate: '2024-01-01',
    stayType: 'MONTHLY',
    rentAmount: 15000,
    status: 'Active'
  };

  beforeEach(() => {
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getPreferenceValue']);

    apiServiceSpy.doPost.and.returnValue(of(mockSuccessResponse));
    preferenceServiceSpy.getPreferenceValue.and.returnValue(mockPreference);

    TestBed.configureTestingModule({
      providers: [
        TenantService,
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy }
      ]
    });

    service = TestBed.inject(TenantService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── createTenant ───────────────────────────────────────────────────────────

  it('createTenant() should call doPost with tenant data in requestObject', () => {
    service.createTenant(mockTenant).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/tenants/create'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          fullName: 'Alice Smith',
          email: 'alice@example.com'
        })
      })
    );
  });

  it('createTenant() should return the API response', (done) => {
    service.createTenant(mockTenant).subscribe(res => {
      expect(res.success).toBeTrue();
      done();
    });
  });

  // ─── updateTenant ───────────────────────────────────────────────────────────

  it('updateTenant() should call doPost with tenant id in requestObject', () => {
    const updateData = { id: 'tenant-001', email: 'alice_new@example.com' };
    service.updateTenant(updateData).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/tenants/update'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ id: 'tenant-001' })
      })
    );
  });

  // ─── getTenants ─────────────────────────────────────────────────────────────

  it('getTenants() should call doPost with page and size', () => {
    service.getTenants(0, 10).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/tenants/list'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ page: 0, size: 10 })
      })
    );
  });

  it('getTenants() should include preference from PreferenceService', () => {
    service.getTenants(0, 10).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('getTenants() should call getPreferenceValue()', () => {
    service.getTenants(0, 10).subscribe();
    expect(preferenceServiceSpy.getPreferenceValue).toHaveBeenCalled();
  });

  // ─── getTenantById ──────────────────────────────────────────────────────────

  it('getTenantById() should call doPost with tenant id', () => {
    service.getTenantById('tenant-001').subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/tenants/inquiry'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({ id: 'tenant-001' })
      })
    );
  });

  it('getTenantById() should return the API response', (done) => {
    const mockTenantResponse = { success: true, data: mockTenant, message: '' };
    apiServiceSpy.doPost.and.returnValue(of(mockTenantResponse));

    service.getTenantById('tenant-001').subscribe(res => {
      expect(res.data).toEqual(mockTenant);
      done();
    });
  });

  // ─── searchTenants ──────────────────────────────────────────────────────────

  it('searchTenants() should call doPost with filters, page, size', () => {
    const filters = { stayType: 'MONTHLY', status: 'ACTIVE' };
    service.searchTenants(filters, 0, 5).subscribe();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      jasmine.stringContaining('/tenants/search'),
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          filters: jasmine.objectContaining({ stayType: 'MONTHLY', status: 'ACTIVE' }),
          page: 0,
          size: 5
        })
      })
    );
  });

  it('searchTenants() should include preference from PreferenceService', () => {
    service.searchTenants({}, 0, 10).subscribe();

    const callArgs = apiServiceSpy.doPost.calls.mostRecent().args[1] as any;
    expect(callArgs.preference).toBe(PreferenceType.YOURS);
  });

  it('searchTenants() should return the API response', (done) => {
    const mockListResponse = {
      success: true,
      data: { records: [mockTenant], totalCount: 1 },
      message: ''
    };
    apiServiceSpy.doPost.and.returnValue(of(mockListResponse));

    service.searchTenants({}, 0, 10).subscribe(res => {
      expect(res.data.records.length).toBe(1);
      expect(res.data.records[0].fullName).toBe('Alice Smith');
      done();
    });
  });
});

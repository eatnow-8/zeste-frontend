import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantManagementModalComponent } from './tenant-management-modal.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { FileService } from '../../../shared/services/file.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ClientOnboardingService } from '../../../core/outlet-onboarding/services/client-onboarding.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('TenantManagementModalComponent (create mode)', () => {
  let component: TenantManagementModalComponent;
  let fixture: ComponentFixture<TenantManagementModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<TenantManagementModalComponent>>;
  let roomTypeServiceSpy: jasmine.SpyObj<RoomTypeService>;

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    roomTypeServiceSpy = jasmine.createSpyObj('RoomTypeService', ['getAllRoomTypesForDropdown']);
    const roomServiceSpy = jasmine.createSpyObj('RoomService', ['searchRooms']);
    const bedsServiceSpy = jasmine.createSpyObj('BedsService', ['searchBeds']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile', 'triggerDownloadFromBase64Blob']);
    const clientOnboardingSpy = jasmine.createSpyObj('ClientOnboardingService', ['sendOtp']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    roomTypeServiceSpy.getAllRoomTypesForDropdown.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [TenantManagementModalComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: { tenant: null } },
        { provide: RoomTypeService, useValue: roomTypeServiceSpy },
        { provide: RoomService, useValue: roomServiceSpy },
        { provide: BedsService, useValue: bedsServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: FileService, useValue: fileSpy },
        { provide: ClientOnboardingService, useValue: clientOnboardingSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: MatSnackBar, useValue: snackBarSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize tenant with empty fields', () => {
    expect(component.tenant.fullName).toBe('');
    expect(component.tenant.email).toBe('');
    expect(component.tenant.phone).toBe('');
  });

  it('should initialize isEmailVerified to false', () => {
    expect(component.isEmailVerified).toBeFalse();
  });

  it('should initialize saving to false', () => {
    expect(component.saving).toBeFalse();
  });

  it('should load room types on init', () => {
    expect(roomTypeServiceSpy.getAllRoomTypesForDropdown).toHaveBeenCalled();
  });

  it('should close dialog on onCancel()', () => {
    component.onCancel();
    expect(dialogRefSpy.close).toHaveBeenCalled();
  });

  it('should reset rooms and beds on onRoomTypeChange()', () => {
    component.rooms = [{ id: 'r1' }];
    component.onRoomTypeChange('');
    expect(component.rooms).toEqual([]);
    expect(component.filteredBeds).toEqual([]);
  });

  it('should detect camera availability via mediaDevices', () => {
    expect(typeof component.isCameraAvailable).toBe('boolean');
  });
});

describe('TenantManagementModalComponent (edit mode)', () => {
  let component: TenantManagementModalComponent;
  let fixture: ComponentFixture<TenantManagementModalComponent>;

  const existingTenant = {
    id: 'T-01',
    fullName: 'Alice Smith',
    email: 'alice@test.com',
    phone: '9876543210',
    roomTypeId: 'rt1',
    roomId: 'r1',
    bedId: 'b1',
    checkInDate: new Date()
  };

  beforeEach(async () => {
    const roomTypeServiceSpy = jasmine.createSpyObj('RoomTypeService', ['getAllRoomTypesForDropdown']);
    const roomServiceSpy = jasmine.createSpyObj('RoomService', ['searchRooms']);
    const bedsServiceSpy = jasmine.createSpyObj('BedsService', ['searchBeds']);

    roomTypeServiceSpy.getAllRoomTypesForDropdown.and.returnValue(of({ success: true, data: { records: [] }, message: '' }));
    roomServiceSpy.searchRooms.and.returnValue(of({ success: true, data: { records: [] }, message: '' }));
    bedsServiceSpy.searchBeds.and.returnValue(of({ success: true, data: { records: [] }, message: '' }));

    await TestBed.configureTestingModule({
      imports: [TenantManagementModalComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: { tenant: existingTenant } },
        { provide: RoomTypeService, useValue: roomTypeServiceSpy },
        { provide: RoomService, useValue: roomServiceSpy },
        { provide: BedsService, useValue: bedsServiceSpy },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile', 'triggerDownloadFromBase64Blob']) },
        { provide: ClientOnboardingService, useValue: jasmine.createSpyObj('ClientOnboardingService', ['sendOtp']) },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should populate tenant from dialog data in edit mode', () => {
    expect(component.tenant.fullName).toBe('Alice Smith');
    expect(component.tenant.email).toBe('alice@test.com');
  });

  it('should set isEmailVerified to true when tenant has id', () => {
    expect(component.isEmailVerified).toBeTrue();
  });
});

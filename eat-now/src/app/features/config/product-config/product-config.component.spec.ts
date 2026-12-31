import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductConfigComponent } from './product-config.component';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute } from '@angular/router';
import { RoomConfigService } from '../../../shared/services/room-config.service';
import { FloorService } from '../../../shared/services/floor.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { AmenityService } from '../../../shared/services/amenity.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { MealTypeService } from '../../../core/menu/services/meal-type.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, Subject } from 'rxjs';
import { FileService } from '../../../shared/services/file.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { MenuItemService } from '../../../core/menu/services/menu-item.service';

describe('ProductConfigComponent', () => {
  let component: ProductConfigComponent;
  let fixture: ComponentFixture<ProductConfigComponent>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  beforeEach(async () => {
    const mockPagedResponse = { success: true, data: { records: [], totalCount: 0, totalElements: 0 }, message: '' };
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    await TestBed.configureTestingModule({
      declarations: [ProductConfigComponent],
      imports: [ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        { provide: RoomConfigService, useValue: jasmine.createSpyObj('RoomConfigService', ['setFloors', 'setRoomTypes', 'setAmenities']) },
        { provide: FloorService, useValue: jasmine.createSpyObj('FloorService', ['getFloors', 'searchFloors', 'createFloor', 'updateFloor']) },
        { provide: RoomTypeService, useValue: jasmine.createSpyObj('RoomTypeService', ['getAllRoomTypes', 'searchRoomTypes', 'createRoomType', 'updateRoomType']) },
        { provide: AmenityService, useValue: jasmine.createSpyObj('AmenityService', ['getAllAmenities', 'searchAmenities', 'createAmenity', 'updateAmenity']) },
        { provide: RoomService, useValue: jasmine.createSpyObj('RoomService', ['getRooms', 'searchRooms', 'createRoom', 'updateRoom']) },
        { provide: BedsService, useValue: {} },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: ComplaintTypeService, useValue: jasmine.createSpyObj('ComplaintTypeService', ['getAllComplaintTypes', 'createComplaintType', 'updateComplaintType']) },
        { provide: ConfirmService, useValue: jasmine.createSpyObj('ConfirmService', ['confirmDelete']) },
        { provide: MealTypeService, useValue: jasmine.createSpyObj('MealTypeService', ['listMealType', 'searchMealType', 'saveMealType', 'updateMealType']) },
        { provide: MenuItemService, useValue: jasmine.createSpyObj('MenuItemService', ['listMenuItem', 'saveMenuItem', 'updateMenuItem']) },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']) },
        { provide: BreadcrumbService, useValue: breadcrumbSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('sends a blank WiFi value only for a field the user cleared', () => {
    const keys = (v: object) => (component as any).roomSecretKeys(v, true);
    expect(keys({ wifiSSID: '', wifiPassword: '' })).toBeUndefined();
    component.quickAddForm.get('wifiSSID')?.markAsDirty();
    expect(keys({ wifiSSID: '', wifiPassword: '' })).toEqual({ wifiSSID: '' });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set the breadcrumbs on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
  });

  it('should initialize activeSection to "rooms"', () => {
    expect(component.activeSection).toBe('rooms');
  });

  it('should have no selected sub-item initially', () => {
    expect(component.selectedSubItem).toBeNull();
  });

  it('should have 5 config sections', () => {
    expect(component.configSections.map(s => s.id)).toEqual(['rooms', 'menu-config', 'maintenance', 'expenses']);
  });

  it('should have pageSizeOptions defined', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25]);
  });

  it('should set active section on setActiveSection()', () => {
    component.setActiveSection('maintenance');
    expect(component.activeSection).toBe('maintenance');
    expect(component.selectedSubItem).toBeNull();
  });

  it('should reset form on backToMain()', () => {
    component.isEditMode = true;
    component.editingId = 'some-id';
    component.backToMain();
    expect(component.selectedSubItem).toBeNull();
    expect(component.isEditMode).toBeFalse();
    expect(component.editingId).toBeNull();
  });

  it('should reset form fields on resetForm()', () => {
    component.quickAddForm.get('name')?.setValue('Test');
    component.resetForm();
    expect(component.quickAddForm.get('name')?.value).toBeFalsy();
    expect(component.isEditMode).toBeFalse();
  });

  it('should return correct displayed columns for room-management', () => {
    component.selectedSubItem = 'room-management';
    expect(component.displayedColumns).toContain('roomNumber');
    expect(component.displayedColumns).toContain('monthlyRent');
  });

  it('should return correct displayed columns for beds-management', () => {
    component.selectedSubItem = 'beds-management';
    expect(component.displayedColumns).toContain('bedNumber');
    expect(component.displayedColumns).toContain('roomNumber');
  });

  it('should return default columns for other sections', () => {
    component.selectedSubItem = 'floors-management';
    expect(component.displayedColumns).toContain('name');
    expect(component.displayedColumns).toContain('description');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should compute totalPages correctly', () => {
    component.selectedSubItem = 'maintenance-category';
    component.masterData['maintenance-category'] = Array(12).fill({ id: '1', name: 'x' });
    component.pageSize = 5;
    expect(component.totalPages).toBe(3);
  });

  it('should update paged data for client-side items', () => {
    component.selectedSubItem = 'maintenance-category';
    component.masterData['maintenance-category'] = Array(10).fill({ id: '1', name: 'x' });
    component.currentPage = 1;
    component.pageSize = 5;
    component.updatePagedData();
    expect(component.pagedData.length).toBe(5);
  });

  it('should add WiFi zone form group on addWiFiZone()', () => {
    const initial = component.wifiZonesControls.length;
    component.addWiFiZone();
    expect(component.wifiZonesControls.length).toBe(initial + 1);
  });

  it('should remove WiFi zone on removeWiFiZone()', () => {
    component.addWiFiZone();
    component.addWiFiZone();
    const count = component.wifiZonesControls.length;
    component.removeWiFiZone(0);
    expect(component.wifiZonesControls.length).toBe(count - 1);
  });

  it('starts a new room on the automatic daily price, also after the form was used', () => {
    component.quickAddForm.patchValue({ dailyMode: 'own', dailyRent: 350 });
    component.resetForm();
    expect(component.quickAddForm.getRawValue().dailyMode).toBe('auto');
    expect(component.quickAddForm.getRawValue().dailyRent).toBeFalsy();
  });

  it('should keep the real total and say "No results found" when a search matches nothing', () => {
    const floors = TestBed.inject(FloorService) as jasmine.SpyObj<FloorService>;
    floors.getFloors.and.returnValue(of({ success: true, data: { records: [{ id: 'f1', floorName: 'Ground' }], totalCount: 1 } }) as any);
    floors.searchFloors.and.returnValue(of({ success: true, data: { records: [], totalCount: 0 } }) as any);
    component.selectSubItem('floors-management');
    component.onSearch('zzz');
    expect(component.recordCount).toBe(1);
    expect(component.totalItems).toBe(0);
    expect(component.noDataMessage).toBe('No results found');
  });

  it('should save once on a double click and reject blank names', () => {
    const floors = TestBed.inject(FloorService) as jasmine.SpyObj<FloorService>;
    floors.getFloors.and.returnValue(of({ success: true, data: { records: [], totalCount: 0 } }) as any);
    floors.createFloor.and.returnValue(new Subject<any>());
    component.selectSubItem('floors-management');
    component.quickAddForm.patchValue({ name: '   ' });
    component.onSave();
    expect(floors.createFloor).not.toHaveBeenCalled();
    component.quickAddForm.patchValue({ name: ' Ground ' });
    component.onSave();
    component.onSave();
    expect(floors.createFloor).toHaveBeenCalledTimes(1);
  });
});

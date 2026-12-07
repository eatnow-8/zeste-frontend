import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuModalComponent } from './menu-modal.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MealTypeService } from '../menu/services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';
import { DomSanitizer } from '@angular/platform-browser';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('MenuModalComponent (create mode)', () => {
  let component: MenuModalComponent;
  let fixture: ComponentFixture<MenuModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<MenuModalComponent>>;
  let mealTypeServiceSpy: jasmine.SpyObj<MealTypeService>;

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);
    mealTypeServiceSpy = jasmine.createSpyObj('MealTypeService', ['listMealType', 'createMealType', 'deleteMealType']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    const sanitizerSpy = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustUrl']);

    mealTypeServiceSpy.listMealType.and.returnValue(of({
      success: true, data: { records: [], totalCount: 0 }, message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [MenuModalComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: {} },
        { provide: MealTypeService, useValue: mealTypeServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: FileService, useValue: fileSpy },
        { provide: DomSanitizer, useValue: sanitizerSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(MenuModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize menu with empty itemName', () => {
    expect(component.menu.itemName).toBe('');
  });

  it('should initialize menu with empty itemType', () => {
    expect(component.menu.itemType).toBe('');
  });

  it('should have 3 item type options', () => {
    expect(component.itemTypeOptions.length).toBe(3);
    expect(component.itemTypeOptions.map(o => o.value)).toContain('VEG');
    expect(component.itemTypeOptions.map(o => o.value)).toContain('NON_VEG');
    expect(component.itemTypeOptions.map(o => o.value)).toContain('EGG');
  });

  it('should load meal types lazily (not on init in create mode)', () => {
    expect(mealTypeServiceSpy.listMealType).not.toHaveBeenCalled();
  });

  it('should load meal types when the dropdown is first opened', () => {
    mealTypeServiceSpy.listMealType.and.returnValue(of({
      success: true, data: { records: [{ id: 'mt1', name: 'Lunch' }], totalCount: 1 }, message: ''
    } as any));
    component.onDropdownOpened(true);
    expect(mealTypeServiceSpy.listMealType).toHaveBeenCalledWith(0, 100);
    expect(component.availableMealTypes.length).toBe(1);

    mealTypeServiceSpy.listMealType.calls.reset();
    component.onDropdownOpened(true);
    expect(mealTypeServiceSpy.listMealType).not.toHaveBeenCalled();
  });
});

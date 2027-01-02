import { DatePipe } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuListComponent } from './menu-list.component';
import { HostelMenuService } from '../menu/services/hostel-menu.service';
import { MenuItemService } from '../menu/services/menu-item.service';
import { MealTypeService } from '../menu/services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { FileService } from '../../shared/services/file.service';

describe('MenuListComponent', () => {
  let component: MenuListComponent;
  let fixture: ComponentFixture<MenuListComponent>;
  let hostelMenuServiceSpy: jasmine.SpyObj<HostelMenuService>;
  let menuItemServiceSpy: jasmine.SpyObj<MenuItemService>;
  let mealTypeServiceSpy: jasmine.SpyObj<MealTypeService>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;

  beforeEach(async () => {
    hostelMenuServiceSpy = jasmine.createSpyObj('HostelMenuService', ['listAllMenus', 'createMenu', 'updateMenu', 'deleteMenu']);
    menuItemServiceSpy = jasmine.createSpyObj('MenuItemService', ['listMenuItem']);
    mealTypeServiceSpy = jasmine.createSpyObj('MealTypeService', ['listMealType']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['getAllBranches', 'listBranch']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getChildId', 'getClientId']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    hostelMenuServiceSpy.listAllMenus = jasmine.createSpy().and.returnValue(of({
      success: true, data: { records: [], totalCount: 0 }, message: ''
    }));
    menuItemServiceSpy.listMenuItem.and.returnValue(of({
      success: true, data: { records: [], totalCount: 0 }, message: ''
    }));
    mealTypeServiceSpy.listMealType.and.returnValue(of({
      success: true, data: { records: [], totalCount: 0 }, message: ''
    }));
    preferenceServiceSpy.getChildId.and.returnValue('branch-1');
    preferenceServiceSpy.getClientId.and.returnValue('client-1');
    branchServiceSpy.getAllBranches.and.returnValue(of({
      success: true,
      message: '',
      status: 200,
      data: {
        branches: [{
          id: 'branch-1', childId: 'branch-1', hostelName: 'Test Branch', hostelType: 'BOYS',
          city: 'Pune', state: 'MH', status: 'ACTIVE', createdAt: new Date()
        }],
        totalElements: 1,
        totalPages: 1,
        currentPage: 0
      }
    }));

    await TestBed.configureTestingModule({
      imports: [MenuListComponent, NoopAnimationsModule],
      providers: [
        DatePipe, // provided by CoreModule in the app
        { provide: HostelMenuService, useValue: hostelMenuServiceSpy },
        { provide: MenuItemService, useValue: menuItemServiceSpy },
        { provide: MealTypeService, useValue: mealTypeServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['downloadFile']) },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(MenuListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize menuMode to "DATE"', () => {
    expect(component.menuMode).toBe('DATE');
  });

  it('should have 7 days of week options', () => {
    expect(component.daysOfWeek.length).toBe(7);
  });

  it('should have 4 recurrence options', () => {
    expect(component.recurrenceOptions.length).toBe(4);
    expect(component.recurrenceOptions.map(r => r.value)).toContain('ONE_TIME');
    expect(component.recurrenceOptions.map(r => r.value)).toContain('WEEKLY');
  });

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize mealTypeFilterOptions with "All"', () => {
    expect(component.mealTypeFilterOptions).toContain('All');
  });
});

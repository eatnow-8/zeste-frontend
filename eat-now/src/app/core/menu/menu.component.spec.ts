import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuComponent } from './menu.component';
import { MenuItemService } from './services/menu-item.service';
import { MealTypeService } from './services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { MatDialog } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('MenuComponent', () => {
  let component: MenuComponent;
  let fixture: ComponentFixture<MenuComponent>;
  let menuItemServiceSpy: jasmine.SpyObj<MenuItemService>;
  let mealTypeServiceSpy: jasmine.SpyObj<MealTypeService>;

  beforeEach(async () => {
    menuItemServiceSpy = jasmine.createSpyObj('MenuItemService', ['listMenuItem', 'deleteMenuItem']);
    mealTypeServiceSpy = jasmine.createSpyObj('MealTypeService', ['listMealType']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    mealTypeServiceSpy.listMealType.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));
    menuItemServiceSpy.listMenuItem.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [MenuComponent, NoopAnimationsModule],
      providers: [
        { provide: MenuItemService, useValue: menuItemServiceSpy },
        { provide: MealTypeService, useValue: mealTypeServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: FileService, useValue: fileSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: MatDialog, useValue: dialogSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(MenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize selectedMealTypeFilter to "All"', () => {
    expect(component.selectedMealTypeFilter).toBe('All');
  });

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('itemName');
    expect(component.displayedColumns).toContain('mealType');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

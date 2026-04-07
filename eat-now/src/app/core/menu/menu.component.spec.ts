import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { MenuComponent, MenuItem } from './menu.component';
import { MenuItemService } from './services/menu-item.service';
import { MealTypeService } from './services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

describe('MenuComponent', () => {
  let component: MenuComponent;
  let fixture: ComponentFixture<MenuComponent>;
  let menuItemServiceSpy: jasmine.SpyObj<MenuItemService>;
  let mealTypeServiceSpy: jasmine.SpyObj<MealTypeService>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let fileSpy: jasmine.SpyObj<FileService>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  const mockMealTypes = [
    { id: 'mt1', name: 'Breakfast', description: 'Morning meal' },
    { id: 'mt2', name: 'Lunch', description: 'Midday meal' }
  ];

  const mockMenuRecords = [
    { id: 'mi1', itemNameEn: 'Idli', descriptionEn: 'South Indian', mealTypeId: 'mt1', itemType: 'VEG', available: true, imageUrl: '' },
    { id: 'mi2', itemNameEn: 'Chicken Rice', descriptionEn: 'Non-veg lunch', mealTypeId: 'mt2', itemType: 'NON_VEG', available: false, imageUrl: '' }
  ];

  const mockMealTypesResponse = {
    success: true,
    data: { records: mockMealTypes, totalCount: 2 },
    message: ''
  };

  const mockMenuItemsResponse = {
    success: true,
    data: { records: mockMenuRecords, totalCount: 2 },
    message: ''
  };

  const mockDialogRef = {
    afterClosed: () => of(null)
  } as MatDialogRef<any>;

  beforeEach(async () => {
    menuItemServiceSpy = jasmine.createSpyObj('MenuItemService', [
      'listMenuItem', 'saveMenuItem', 'updateMenuItem', 'inquiryMenuItem'
    ]);
    mealTypeServiceSpy = jasmine.createSpyObj('MealTypeService', ['listMealType']);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    fileSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    mealTypeServiceSpy.listMealType.and.returnValue(of(mockMealTypesResponse));
    menuItemServiceSpy.listMenuItem.and.returnValue(of(mockMenuItemsResponse));
    menuItemServiceSpy.saveMenuItem.and.returnValue(of({ success: true, message: 'Saved' }));
    menuItemServiceSpy.updateMenuItem.and.returnValue(of({ success: true, message: 'Updated' }));
    confirmSpy.confirmDelete.and.returnValue(of(true));
    dialogSpy.open.and.returnValue(mockDialogRef as any);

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

  afterEach(() => {
    component.ngOnDestroy();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('should call listMealType on init', () => {
    expect(mealTypeServiceSpy.listMealType).toHaveBeenCalledWith(0, 100);
  });

  it('should call listMenuItem on init', () => {
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  // ─── Default State ────────────────────────────────────────────────────────────

  it('should initialize selectedMealTypeFilter to "All"', () => {
    expect(component.selectedMealTypeFilter).toBe('All');
  });

  it('should initialize searchText as empty string', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should initialize isLoading to false after data loads', fakeAsync(() => {
    tick();
    expect(component.isLoading).toBeFalse();
  }));

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toEqual(['itemName', 'mealType', 'itemType', 'status', 'actions']);
  });

  it('should have pageSizeOptions [5, 10, 25]', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25]);
  });

  // ─── loadInitialData ──────────────────────────────────────────────────────────

  it('should populate availableMealTypes on successful mealType load', fakeAsync(() => {
    tick();
    expect(component.availableMealTypes.length).toBe(2);
  }));

  it('should populate allMenuItems on successful menu item load', fakeAsync(() => {
    tick();
    expect(component.allMenuItems.length).toBe(2);
  }));

  it('should map itemNameEn to itemName in allMenuItems', fakeAsync(() => {
    tick();
    expect(component.allMenuItems[0].itemName).toBe('Idli');
  }));

  it('should set mealTypeName from availableMealTypes lookup', fakeAsync(() => {
    tick();
    const idli = component.allMenuItems.find(i => i.id === 'mi1');
    expect(idli?.mealTypeName).toBe('Breakfast');
  }));

  it('should fall back to "Unknown" mealTypeName when mealTypeId not found', fakeAsync(() => {
    menuItemServiceSpy.listMenuItem.and.returnValue(of({
      success: true,
      data: {
        records: [{ id: 'mi3', itemNameEn: 'Mystery', mealTypeId: 'unknown-id', itemType: 'VEG', available: true }],
        totalCount: 1
      },
      message: ''
    }));
    // Reload
    component.loadMenuItems();
    tick();
    expect(component.allMenuItems[0].mealTypeName).toBe('Unknown');
  }));

  it('should show error snackbar when listMenuItem fails', fakeAsync(() => {
    menuItemServiceSpy.listMenuItem.and.returnValue(throwError(() => new Error('API Error')));
    component.loadMenuItems();
    tick();
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Failed to fetch menu items', 'ERROR');
  }));

  it('should show error snackbar when loadInitialData fails', fakeAsync(() => {
    mealTypeServiceSpy.listMealType.and.returnValue(throwError(() => new Error('Meal type API Error')));
    component.loadInitialData();
    tick();
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Failed to load menu data', 'ERROR');
  }));

  // ─── filteredMenuItems getter ─────────────────────────────────────────────────

  it('should return all pagedMenuItems when searchText is empty', fakeAsync(() => {
    tick();
    expect(component.filteredMenuItems.length).toBe(component.pagedMenuItems.length);
  }));

  it('should filter pagedMenuItems by itemName (case-insensitive)', fakeAsync(() => {
    tick();
    component.searchText = 'idli';
    expect(component.filteredMenuItems.length).toBe(1);
    expect(component.filteredMenuItems[0].itemName).toBe('Idli');
  }));

  it('should filter pagedMenuItems by mealTypeName', fakeAsync(() => {
    tick();
    component.searchText = 'breakfast';
    expect(component.filteredMenuItems.some(i => i.mealTypeName === 'Breakfast')).toBeTrue();
  }));

  it('should return empty array when search text matches nothing', fakeAsync(() => {
    tick();
    component.searchText = 'zzznomatch';
    expect(component.filteredMenuItems.length).toBe(0);
  }));

  // ─── onSearchChange ───────────────────────────────────────────────────────────

  it('should update searchText via debounced searchSubject', fakeAsync(() => {
    component.onSearchChange('chicken');
    tick(300);
    expect(component.searchText).toBe('chicken');
  }));

  // ─── Pagination Getters ───────────────────────────────────────────────────────

  it('should return totalPages of at least 1', () => {
    component.totalItems = 0;
    expect(component.totalPages).toBe(1);
  });

  it('should compute totalPages correctly', () => {
    component.totalItems = 11;
    component.pageSize = 5;
    expect(component.totalPages).toBe(3);
  });

  it('should return 0 for showingFrom when totalItems is 0', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should return 1 for showingFrom on first page with items', () => {
    component.currentPage = 1;
    component.pageSize = 5;
    component.totalItems = 10;
    expect(component.showingFrom).toBe(1);
  });

  it('should cap showingTo at totalItems', () => {
    component.currentPage = 2;
    component.pageSize = 5;
    component.totalItems = 8;
    expect(component.showingTo).toBe(8);
  });

  it('should include consecutive page numbers in pageNumbers', () => {
    component.totalItems = 15;
    component.pageSize = 5;
    component.currentPage = 1;
    const pages = component.pageNumbers;
    expect(pages.length).toBe(3);
    expect(pages).toEqual([1, 2, 3]);
  });

  // ─── Pagination Actions ───────────────────────────────────────────────────────

  it('should update pageSize and reset to page 1 on onPageSizeChange()', () => {
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.onPageSizeChange(10);
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(1);
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  it('should go to specified page and reload on goToPage()', () => {
    component.totalItems = 15;
    component.pageSize = 5;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.goToPage(2);
    expect(component.currentPage).toBe(2);
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  it('should ignore goToPage() for out-of-range page numbers', () => {
    component.currentPage = 1;
    component.totalItems = 5;
    component.pageSize = 5;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.goToPage(0);
    expect(component.currentPage).toBe(1);
    expect(menuItemServiceSpy.listMenuItem).not.toHaveBeenCalled();
  });

  it('should decrement page and reload on prevPage()', () => {
    component.currentPage = 2;
    component.totalItems = 15;
    component.pageSize = 5;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  it('should not decrement below page 1 on prevPage()', () => {
    component.currentPage = 1;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.prevPage();
    expect(component.currentPage).toBe(1);
    expect(menuItemServiceSpy.listMenuItem).not.toHaveBeenCalled();
  });

  it('should increment page and reload on nextPage()', () => {
    component.currentPage = 1;
    component.totalItems = 15;
    component.pageSize = 5;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(2);
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  it('should not increment beyond totalPages on nextPage()', () => {
    component.currentPage = 3;
    component.totalItems = 15;
    component.pageSize = 5;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.nextPage();
    expect(component.currentPage).toBe(3);
    expect(menuItemServiceSpy.listMenuItem).not.toHaveBeenCalled();
  });

  // ─── onFilter / onReset ───────────────────────────────────────────────────────

  it('should call openSnackBar on onFilter()', () => {
    component.onFilter();
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith(
      'Filter by meal type is coming soon through API',
      'INFO'
    );
  });

  it('should reset selectedMealTypeFilter and reload on onReset()', () => {
    component.selectedMealTypeFilter = 'mt1';
    component.currentPage = 3;
    menuItemServiceSpy.listMenuItem.calls.reset();
    component.onReset();
    expect(component.selectedMealTypeFilter).toBe('All');
    expect(component.currentPage).toBe(1);
    expect(menuItemServiceSpy.listMenuItem).toHaveBeenCalled();
  });

  // ─── onAddNewMenu ─────────────────────────────────────────────────────────────

  it('should open dialog on onAddNewMenu()', () => {
    component.onAddNewMenu();
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('should open dialog with correct data (menu: null) on onAddNewMenu()', () => {
    component.onAddNewMenu();
    const callArgs = dialogSpy.open.calls.mostRecent().args[1];
    expect(callArgs?.data).toEqual({ menu: null });
  });

  it('should call saveMenuItem when dialog returns data on onAddNewMenu()', fakeAsync(() => {
    const dialogResult = {
      itemName: 'Poha', description: 'Breakfast item', mealTypeId: 'mt1',
      itemType: 'VEG', imageFile: null
    };
    dialogSpy.open.and.returnValue({ afterClosed: () => of(dialogResult) } as MatDialogRef<any>);
    menuItemServiceSpy.saveMenuItem.calls.reset();
    component.onAddNewMenu();
    tick();
    expect(menuItemServiceSpy.saveMenuItem).toHaveBeenCalled();
  }));

  it('should not call saveMenuItem when dialog is cancelled on onAddNewMenu()', fakeAsync(() => {
    dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as MatDialogRef<any>);
    menuItemServiceSpy.saveMenuItem.calls.reset();
    component.onAddNewMenu();
    tick();
    expect(menuItemServiceSpy.saveMenuItem).not.toHaveBeenCalled();
  }));

  // ─── onEditMenu ───────────────────────────────────────────────────────────────

  it('should open dialog with existing menu data on onEditMenu()', () => {
    const item: MenuItem = {
      id: 'mi1', itemName: 'Idli', mealTypeId: 'mt1', itemType: 'VEG',
      isAvailable: true, description: 'South Indian'
    };
    component.onEditMenu(item);
    const callArgs = dialogSpy.open.calls.mostRecent().args[1];
    expect(callArgs?.data?.menu).toEqual({ ...item });
  });

  it('should call updateMenuItem when edit dialog returns data', fakeAsync(() => {
    const item: MenuItem = {
      id: 'mi1', itemName: 'Idli', mealTypeId: 'mt1', itemType: 'VEG',
      isAvailable: true, description: 'South Indian'
    };
    const dialogResult = { ...item, itemName: 'Masala Idli', imageFile: null };
    dialogSpy.open.and.returnValue({ afterClosed: () => of(dialogResult) } as MatDialogRef<any>);
    menuItemServiceSpy.updateMenuItem.calls.reset();
    component.onEditMenu(item);
    tick();
    expect(menuItemServiceSpy.updateMenuItem).toHaveBeenCalled();
  }));

  it('should not call updateMenuItem when edit dialog is cancelled', fakeAsync(() => {
    const item: MenuItem = {
      id: 'mi1', itemName: 'Idli', mealTypeId: 'mt1', itemType: 'VEG',
      isAvailable: true
    };
    dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as MatDialogRef<any>);
    menuItemServiceSpy.updateMenuItem.calls.reset();
    component.onEditMenu(item);
    tick();
    expect(menuItemServiceSpy.updateMenuItem).not.toHaveBeenCalled();
  }));

  // ─── onDeleteMenu ─────────────────────────────────────────────────────────────

  it('should call confirmDelete on onDeleteMenu()', () => {
    component.onDeleteMenu('mi1');
    expect(confirmSpy.confirmDelete).toHaveBeenCalledWith('this menu item');
  });

  it('should call updateMenuItem with active:false when delete is confirmed', fakeAsync(() => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    menuItemServiceSpy.updateMenuItem.calls.reset();
    component.onDeleteMenu('mi1');
    tick();
    expect(menuItemServiceSpy.updateMenuItem).toHaveBeenCalledWith(
      jasmine.objectContaining({ id: 'mi1', active: false, available: false })
    );
  }));

  it('should not call updateMenuItem when delete is cancelled', fakeAsync(() => {
    confirmSpy.confirmDelete.and.returnValue(of(false));
    menuItemServiceSpy.updateMenuItem.calls.reset();
    component.onDeleteMenu('mi1');
    tick();
    expect(menuItemServiceSpy.updateMenuItem).not.toHaveBeenCalled();
  }));

  it('should show error snackbar when delete API fails', fakeAsync(() => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    menuItemServiceSpy.updateMenuItem.and.returnValue(throwError(() => new Error('Delete failed')));
    apiSpy.openSnackBar.calls.reset();
    component.onDeleteMenu('mi1');
    tick();
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Error deleting menu item', 'ERROR');
  }));

  // ─── trackById ────────────────────────────────────────────────────────────────

  it('should return item id from trackById', () => {
    const item: MenuItem = { id: 'mi5', itemName: 'Test', mealTypeId: 'mt1', itemType: 'VEG', isAvailable: true };
    expect(component.trackById(0, item)).toBe('mi5');
  });

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────────

  it('should complete searchSubject on ngOnDestroy()', () => {
    const completeSpy = spyOn((component as any).searchSubject, 'complete');
    component.ngOnDestroy();
    expect(completeSpy).toHaveBeenCalled();
  });
});

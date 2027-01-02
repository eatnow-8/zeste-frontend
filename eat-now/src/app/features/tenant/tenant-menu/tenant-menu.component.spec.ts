import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { TenantMenuComponent } from './tenant-menu.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { HostelMenuService } from '../../../core/menu/services/hostel-menu.service';
import { MenuItemService } from '../../../core/menu/services/menu-item.service';
import { MealTypeService } from '../../../core/menu/services/meal-type.service';
import { FileService } from '../../../shared/services/file.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

describe('TenantMenuComponent', () => {
  let component: TenantMenuComponent;
  let fixture: ComponentFixture<TenantMenuComponent>;
  let hostelMenuSpy: jasmine.SpyObj<HostelMenuService>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const todayDow = DAYS[new Date().getDay()];
  // another day of the same Monday-Sunday week
  const otherDowNum = new Date().getDay() === 1 ? 2 : 1;
  const otherDow = DAYS[otherDowNum];
  const menuRecords = [
    { id: 'w1', mealTypeId: 'mt1', menuType: 'WEEKLY', dayOfWeek: otherDow, fromTime: '08:00:00', tillTime: '10:00:00', active: true, itemIds: ['i1'] },
    { id: 'w2', mealTypeId: 'mt2', menuType: 'WEEKLY', dayOfWeek: todayDow, fromTime: '12:00:00', tillTime: '14:00:00', active: true, itemIds: ['i1'] },
    { id: 'd1', mealTypeId: 'mt2', menuType: 'DATE', menuDate: new Date().toISOString(), active: false, itemIds: ['i1'] }
  ];

  beforeEach(async () => {
    hostelMenuSpy = jasmine.createSpyObj('HostelMenuService', ['listAllMenus']);
    hostelMenuSpy.listAllMenus.and.returnValue(of({ success: true, data: { records: menuRecords } } as any));
    const mealTypeSpy = jasmine.createSpyObj('MealTypeService', ['listMealType']);
    mealTypeSpy.listMealType.and.returnValue(of({ success: true, data: { records: [{ id: 'mt1', name: 'Breakfast' }, { id: 'mt2', name: 'Lunch' }] } }));
    const menuItemSpy = jasmine.createSpyObj('MenuItemService', ['listMenuItem']);
    menuItemSpy.listMenuItem.and.returnValue(of({ success: true, data: { records: [
      { id: 'i1', itemNameEn: 'Idli', descriptionEn: 'Soft', itemType: 'VEG', imageUrl: 'http://img/idli.png', available: true }
    ] } }));
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    await TestBed.configureTestingModule({
      declarations: [TenantMenuComponent],
      providers: [
        { provide: HostelMenuService, useValue: hostelMenuSpy },
        { provide: MealTypeService, useValue: mealTypeSpy },
        { provide: MenuItemService, useValue: menuItemSpy },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', ['downloadFile']) },
        { provide: BreadcrumbService, useValue: breadcrumbSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantMenuComponent);
    component = fixture.componentInstance;
  });

  /** Runs ngOnInit and lets the async menu loading settle. */
  async function init(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    for (let i = 0; i < 10; i++) await Promise.resolve();
  }

  beforeEach(async () => init());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize viewMode to "today"', () => {
    expect(component.viewMode).toBe('today');
  });

  it('should initialize selectedMealFilter to "all"', () => {
    expect(component.selectedMealFilter).toBe('all');
  });

  it("should build the meal filter from the hostel's own meal types", () => {
    expect(component.mealTypes).toEqual(['all', 'Breakfast', 'Lunch']);
  });

  it('should have 7 days of week', () => {
    expect(component.daysOfWeek.length).toBe(7);
  });

  it('should set the breadcrumbs on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
  });

  it('should map weekly menus (meal type names, times, items) on init', () => {
    expect(hostelMenuSpy.listAllMenus).toHaveBeenCalled();
    expect(component.weeklyMenus.length).toBe(2);
    const other = component.weeklyMenus.find(m => m.id === 'w1')!;
    expect(other.mealType).toBe('Breakfast');
    expect(other.dayOfWeek).toBe(otherDowNum);
    expect(other.serveFrom).toBe('08:00');
    expect(other.items.length).toBe(1);
    expect(other.items[0].itemName).toBe('Idli');
    expect(component.isLoading).toBeFalse();
  });

  it("should put only today's active menus in todayMenus", () => {
    expect(component.todayMenus.map(m => m.id)).toEqual(['w2']);
  });

  it('should change viewMode on changeViewMode()', () => {
    component.changeViewMode('week');
    expect(component.viewMode).toBe('week');
    component.changeViewMode('calendar');
    expect(component.viewMode).toBe('calendar');
  });

  it('should update selectedMealFilter on filterByMealType()', () => {
    component.filterByMealType('Lunch');
    expect(component.selectedMealFilter).toBe('Lunch');
  });

  it('should return all menus when filter is "all"', () => {
    const menus: any[] = [
      { id: '1', mealType: 'Breakfast', status: 'AVAILABLE', items: [], menuMode: 'DATE', date: new Date() },
      { id: '2', mealType: 'Lunch', status: 'AVAILABLE', items: [], menuMode: 'DATE', date: new Date() }
    ];
    component.selectedMealFilter = 'all';
    expect(component.getFilteredMenus(menus).length).toBe(2);
  });

  it('should filter menus by meal type', () => {
    const menus: any[] = [
      { id: '1', mealType: 'Breakfast', status: 'AVAILABLE', items: [], menuMode: 'DATE' },
      { id: '2', mealType: 'Lunch', status: 'AVAILABLE', items: [], menuMode: 'DATE' }
    ];
    component.selectedMealFilter = 'Breakfast';
    const filtered = component.getFilteredMenus(menus);
    expect(filtered.length).toBe(1);
    expect(filtered[0].mealType).toBe('Breakfast');
  });

  it('should return menus for specific day via getMenusForDay()', () => {
    const monday = component.weeklyMenus.filter(m => m.dayOfWeek === 1);
    expect(component.getMenusForDay(1).length).toBe(monday.length);
  });

  it('should return correct meal icon class', () => {
    expect(component.getMealIconClass('Breakfast')).toBe('bi-sunrise');
    expect(component.getMealIconClass('Lunch')).toBe('bi-sun');
    expect(component.getMealIconClass('Dinner')).toBe('bi-moon-stars');
  });

  it('should return correct item type class', () => {
    expect(component.getItemTypeClass('VEG')).toBe('veg');
    expect(component.getItemTypeClass('NON_VEG')).toBe('non-veg');
  });

  it('should return correct item type dot emoji', () => {
    expect(component.getItemTypeDot('VEG')).toBe('🟢');
    expect(component.getItemTypeDot('NON_VEG')).toBe('🔴');
    expect(component.getItemTypeDot('EGG')).toBe('🟡');
  });

  it('should return day label from daysOfWeek', () => {
    expect(component.getDayLabel(1)).toBe('Monday');
    expect(component.getDayLabel(0)).toBe('Sunday');
  });

  it('should track menus by id via trackByMenuId()', () => {
    const menu: any = { id: 'm1', mealType: 'Lunch', status: 'AVAILABLE', items: [], menuMode: 'DATE' };
    expect(component.trackByMenuId(0, menu)).toBe('m1');
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
  it('shows only planned dishes, downloading each photo once', async () => {
    const files = TestBed.inject(FileService) as jasmine.SpyObj<FileService>;
    const items = TestBed.inject(MenuItemService) as jasmine.SpyObj<MenuItemService>;
    files.downloadFile.and.returnValue(of({ success: true, data: { content: 'QUJD' } }));
    items.listMenuItem.and.returnValue(of({ success: true, data: { records: [
      { id: 'i1', itemNameEn: 'Dosa', itemType: 'VEG', imageUrl: 'tenants/c/dosa.jpg', available: true },
      { id: 'i9', itemNameEn: 'Never planned', itemType: 'VEG', available: true }
    ] } }));

    await component.loadTodayMenus();
    await component.loadTodayMenus();

    expect(component.todayMenus.flatMap(m => m.items.map(i => i.itemName))).toEqual(['Dosa']);
    expect(component.todayMenus[0].items[0].imageUrl).toBe('data:image/png;base64,QUJD');
    expect(files.downloadFile).toHaveBeenCalledTimes(1);
  });

});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantMenuComponent } from './tenant-menu.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('TenantMenuComponent', () => {
  let component: TenantMenuComponent;
  let fixture: ComponentFixture<TenantMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TenantMenuComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize viewMode to "today"', () => {
    expect(component.viewMode).toBe('today');
  });

  it('should initialize selectedMealFilter to "all"', () => {
    expect(component.selectedMealFilter).toBe('all');
  });

  it('should have 5 meal types', () => {
    expect(component.mealTypes.length).toBe(5);
    expect(component.mealTypes).toContain('all');
    expect(component.mealTypes).toContain('Breakfast');
    expect(component.mealTypes).toContain('Dinner');
  });

  it('should have 7 days of week', () => {
    expect(component.daysOfWeek.length).toBe(7);
  });

  it('should load weekly menus on init', () => {
    expect(component.weeklyMenus.length).toBeGreaterThan(0);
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
});

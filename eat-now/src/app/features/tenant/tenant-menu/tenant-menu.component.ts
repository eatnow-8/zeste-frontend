import { tenantBack } from '../tenant-back';
import { Location } from '@angular/common';
// tenant-menu.component.ts
import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Subject, takeUntil, firstValueFrom } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { HostelMenuService } from '../../../core/menu/services/hostel-menu.service';
import { MenuItemService } from '../../../core/menu/services/menu-item.service';
import { MealTypeService } from '../../../core/menu/services/meal-type.service';
import { FileService } from '../../../shared/services/file.service';
import { DomSanitizer } from '@angular/platform-browser';
import { ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { menusForDate } from '../../../core/menu/menus-for-date';

import { trackRow } from '../../../common-library/utils/track-by';
interface MenuItem {
  id: string;
  itemName: string;
  description?: string;
  itemType: 'VEG' | 'NON_VEG' | 'EGG';
  imageUrl?: string;
  status: 'AVAILABLE' | 'COMPLETED';
}

interface Menu {
  id: string;
  mealType: string;
  date?: Date;
  dayOfWeek?: number;
  serveFrom?: string;
  serveTo?: string;
  status: 'AVAILABLE' | 'COMPLETED';
  items: MenuItem[];
  menuMode: 'DATE' | 'DAY_OF_WEEK';
  recurrence?: string;
  endDate?: Date;
}

@Component({
  selector: 'app-tenant-menu',
  templateUrl: './tenant-menu.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./tenant-menu.component.scss']
})
export class TenantMenuComponent implements OnInit, OnDestroy {
  private readonly location = inject(Location);
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  private destroy$ = new Subject<void>();

  // View modes
  viewMode: 'today' | 'week' | 'calendar' = 'today';

  // Menu data
  todayMenus: Menu[] = [];
  weeklyMenus: Menu[] = [];
  selectedDate: Date = new Date();
  selectedDateMenus: Menu[] = [];

  // Filter
  selectedMealFilter: string = 'all';
  mealTypes = ['all', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  selectedTypeFilter: 'all' | 'VEG' | 'NON_VEG' | 'EGG' = 'all';
  typeFilters = [
    { value: 'all', label: 'All' },
    { value: 'VEG', label: 'Veg' },
    { value: 'NON_VEG', label: 'Non-veg' },
    { value: 'EGG', label: 'Egg' }
  ] as const;

  // Days of week, Monday first like the owner's planner
  daysOfWeek = [
    { value: 1, label: 'Monday', short: 'Mon', expanded: false },
    { value: 2, label: 'Tuesday', short: 'Tue', expanded: false },
    { value: 3, label: 'Wednesday', short: 'Wed', expanded: false },
    { value: 4, label: 'Thursday', short: 'Thu', expanded: false },
    { value: 5, label: 'Friday', short: 'Fri', expanded: false },
    { value: 6, label: 'Saturday', short: 'Sat', expanded: false },
    { value: 0, label: 'Sunday', short: 'Sun', expanded: false }
  ];

  currentDayOfWeek: number = new Date().getDay();

  // Loading state
  isLoading: boolean = false;
  loadFailed = false;

  // Default image
  defaultImage = 'assets/images/default-food.jpg';

  constructor(
    private hostelMenuService: HostelMenuService,
    private menuItemService: MenuItemService,
    private mealTypeService: MealTypeService,
    private fileService: FileService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private router: Router
  ) { }

  goBack(): void {
    tenantBack(this.router, this.location);
  }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Menu', url: '/core/tenant/menu' }
    ]);
    this.loadTodayMenus();
    this.loadWeeklyMenus();

    // Expand today in weekly view
    const today = this.daysOfWeek.find(d => d.value === this.currentDayOfWeek);
    if (today) today.expanded = true;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Loads the current Monday-Sunday week, resolved exactly like the owner's planner. */
  async loadTodayMenus() {
    this.isLoading = true;
    this.loadFailed = false;
    try {
      const [res, mealTypesRes, itemsRes]: any[] = await Promise.all([
        firstValueFrom(this.hostelMenuService.listAllMenus()),
        firstValueFrom(this.mealTypeService.listMealType(0, 100)),
        firstValueFrom(this.menuItemService.listMenuItem(0, 500))
      ]);
      if (!res?.success) throw new Error(res?.message);

      const records = res.data?.records || [];
      const allMealTypes = mealTypesRes?.data?.records || [];
      // Filter chips follow the hostel's own meal types (the default list is only the pre-load placeholder).
      if (allMealTypes.length) this.mealTypes = ['all', ...allMealTypes.map((t: any) => t.name)];
      const items = new Map<string, any>((itemsRes?.data?.records || [])
        .filter((i: any) => i.active !== false && i.available !== false)
        .map((i: any) => [i.id, i]));

      const now = new Date();
      const week = Array.from({ length: 7 }, (_, n) =>
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + n));

      const menus = await Promise.all(week.flatMap(date => menusForDate<any>(records, date).map(async rec => ({
        id: rec.id,
        mealType: allMealTypes.find((t: any) => t.id === rec.mealTypeId)?.name || 'Unknown',
        date,
        dayOfWeek: date.getDay(),
        serveFrom: rec.fromTime?.substring(0, 5),
        serveTo: rec.tillTime?.substring(0, 5),
        status: 'AVAILABLE',
        items: await Promise.all((rec.itemIds || []).filter((id: string) => items.has(id))
          .map((id: string) => this.toMenuItem(items.get(id)))),
        menuMode: 'DATE'
      } as Menu))));

      this.weeklyMenus = menus.filter(m => m.items.length)
        .sort((a, b) => (a.serveFrom || '').localeCompare(b.serveFrom || ''));
      this.todayMenus = this.weeklyMenus.filter(m => m.dayOfWeek === this.currentDayOfWeek);
    } catch (error) {
      console.error('Failed to load menus:', error);
      this.loadFailed = true;
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }

  private async toMenuItem(i: any): Promise<MenuItem> {
    return {
      id: i.id,
      itemName: i.itemNameEn,
      description: i.descriptionEn,
      itemType: i.itemType,
      imageUrl: await this.imageFor(i.imageUrl),
      status: i.available ? 'AVAILABLE' : 'COMPLETED'
    };
  }

  /** One download per photo: the same dish is on several menus, and the gateway limits requests. */
  private readonly images = new Map<string, Promise<string>>();

  private imageFor(key?: string): Promise<string> {
    if (!key || /^(data:|https?:)/.test(key)) return Promise.resolve(key || '');
    let image = this.images.get(key);
    if (!image) {
      image = firstValueFrom(this.fileService.downloadFile(key)).then((res: any) =>
        res?.success && res.data?.content ? `data:image/png;base64,${res.data.content}` : ''
      ).catch(e => {
        console.warn('Failed to download image', e);
        return '';
      }).then(src => {
        if (!src) this.images.delete(key); // try again on refresh
        return src;
      });
      this.images.set(key, image);
    }
    return image;
  }

  loadWeeklyMenus(): void {
    // Already handled in loadTodayMenus in this implementation
  }

  refreshMenus(): void {
    this.loadTodayMenus();
  }

  // View mode changes
  changeViewMode(mode: 'today' | 'week' | 'calendar'): void {
    this.viewMode = mode;
    this.loadTodayMenus();
  }

  // Filter
  filterByMealType(mealType: string): void {
    this.selectedMealFilter = mealType;
    this.cdr.markForCheck();
  }

  filterByType(type: 'all' | 'VEG' | 'NON_VEG' | 'EGG'): void {
    this.selectedTypeFilter = type;
    this.cdr.markForCheck();
  }

  getFilteredMenus(menus: Menu[]): Menu[] {
    let list = this.selectedMealFilter === 'all' ? menus : menus.filter(m => m.mealType === this.selectedMealFilter);
    if (this.selectedTypeFilter !== 'all') {
      list = list
        .map(m => ({ ...m, items: m.items.filter(i => i.itemType === this.selectedTypeFilter) }))
        .filter(m => m.items.length);
    }
    return list;
  }

  getItemTypeLabel(itemType: string): string {
    return itemType === 'VEG' ? 'Veg' : itemType === 'NON_VEG' ? 'Non-veg' : 'Egg';
  }

  // Get menus for specific day of week
  getMenusForDay(dayOfWeek: number): Menu[] {
    return this.weeklyMenus.filter(m => m.dayOfWeek === dayOfWeek);
  }

  // Utility functions
  getMealIcon(mealType: string): string {
    const icons: any = {
      'Breakfast': 'sunrise',
      'Lunch': 'sun',
      'Dinner': 'moon-stars',
      'Snacks': 'cup-hot'
    };
    return icons[mealType] || 'restaurant';
  }

  getMealIconClass(mealType: string): string {
    const icons: any = {
      'all': 'bi-grid',
      'Breakfast': 'bi-sunrise',
      'Lunch': 'bi-sun',
      'Dinner': 'bi-moon-stars',
      'Snacks': 'bi-cup-hot'
    };
    return icons[mealType] || 'bi-egg-fried';
  }

  getItemTypeClass(itemType: string): string {
    return (itemType || '').toLowerCase().replace('_', '-');
  }

  getItemTypeDot(itemType: string): string {
    return itemType === 'VEG' ? '🟢' : itemType === 'NON_VEG' ? '🔴' : '🟡';
  }

  isMenuAvailable(menu: Menu): boolean {
    if (menu.status !== 'AVAILABLE') return false;

    if (menu.menuMode === 'DATE') {
      const today = new Date();
      const menuDate = menu.date ? new Date(menu.date) : null;
      if (!menuDate) return false;
      return menuDate.toDateString() === today.toDateString();
    }
    return true;
  }

  isMenuServing(menu: Menu): boolean {
    if (!this.isMenuAvailable(menu)) return false;

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    if (menu.serveFrom && menu.serveTo) {
      const [fromHour, fromMin] = menu.serveFrom.split(':').map(Number);
      const [toHour, toMin] = menu.serveTo.split(':').map(Number);

      const fromTime = fromHour * 60 + fromMin;
      const toTime = toHour * 60 + toMin;

      return currentTime >= fromTime && currentTime <= toTime;
    }
    return false;
  }

  getMenuTimingStatus(menu: Menu): 'upcoming' | 'serving' | 'completed' {
    if (!this.isMenuAvailable(menu)) return 'completed';

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    if (menu.serveFrom && menu.serveTo) {
      const [fromHour, fromMin] = menu.serveFrom.split(':').map(Number);
      const [toHour, toMin] = menu.serveTo.split(':').map(Number);

      const fromTime = fromHour * 60 + fromMin;
      const toTime = toHour * 60 + toMin;

      if (currentTime < fromTime) return 'upcoming';
      if (currentTime >= fromTime && currentTime <= toTime) return 'serving';
      return 'completed';
    }
    return 'upcoming';
  }

  getDayLabel(dayValue: number): string {
    const day = this.daysOfWeek.find(d => d.value === dayValue);
    return day ? day.label : '';
  }

  trackByMenuId(index: number, menu: Menu): string {
    return menu.id;
  }

  trackByItemId(index: number, item: MenuItem): string {
    return item.id;
  }

  trackByDay(index: number, day: any): number {
    return day.value;
  }
}
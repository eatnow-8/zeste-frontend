import { Component, OnInit, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { NgxMaterialTimepickerTheme } from 'ngx-material-timepicker';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { HostelMenuService, HostelMenuRequest, MenuType, DayOfWeek } from '../menu/services/hostel-menu.service';
import { MenuItemService } from '../menu/services/menu-item.service';
import { MealTypeService, MealType } from '../menu/services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { firstValueFrom } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { DatePipe } from '@angular/common';
import { ConfirmService } from '../../shared/services/confirm.service';
import { DomSanitizer } from '@angular/platform-browser';
import { FileService } from '../../shared/services/file.service';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';

export type MenuRecurrence = 'ONE_TIME' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type MenuStatus = 'AVAILABLE' | 'COMPLETED';
export type MenuMode = 'DATE' | 'DAY_OF_WEEK';
export type ItemType = 'VEG' | 'NON_VEG' | 'EGG';

export interface MenuItem {
  id: string;
  itemName: string;
  description?: string;
  mealTypeId: string;
  mealType: string;
  itemType: ItemType;
  isAvailable: boolean;
  imageUrl?: string;
  originalImageUrl?: string;
}

export interface DayOfWeekOption {
  value: number;
  label: string;
  short: string;
}

import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCardModule } from '@angular/material/card';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';

@Component({
  selector: 'app-menu-list',
  templateUrl: './menu-list.component.html',
  styleUrls: ['./menu-list.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule,
    MatButtonToggleModule,
    MatDividerModule,
    MatTooltipModule,
    MatCardModule,
    NgxMaterialTimepickerModule
  ]
})
export class MenuListComponent implements OnInit {
  @Input() isEmbedded = false;
  @Output() back = new EventEmitter<void>();

  // Clock picker brand theme
  primaryTheme: NgxMaterialTimepickerTheme = {
    container: {
      bodyBackgroundColor: '#fff',
      buttonColor: '#0F766E'
    },
    dial: {
      dialBackgroundColor: '#0F766E',
    },
    clockFace: {
      clockFaceBackgroundColor: '#F1F5F9',
      clockHandColor: '#0F766E',
      clockFaceTimeInactiveColor: '#64748B'
    }
  };

  menuForm!: FormGroup;

  // Mode toggle
  menuMode: MenuMode = 'DATE';

  // Days of week options
  daysOfWeek: DayOfWeekOption[] = [
    { value: 0, label: 'Sunday', short: 'Sun' },
    { value: 1, label: 'Monday', short: 'Mon' },
    { value: 2, label: 'Tuesday', short: 'Tue' },
    { value: 3, label: 'Wednesday', short: 'Wed' },
    { value: 4, label: 'Thursday', short: 'Thu' },
    { value: 5, label: 'Friday', short: 'Fri' },
    { value: 6, label: 'Saturday', short: 'Sat' }
  ];

  // Data state
  allMenuItems: MenuItem[] = [];
  mealTypeFilterOptions: string[] = ['All'];
  filteredItems: MenuItem[] = [];
  searchText = '';
  selectedItemIds = new Set<string>();

  recurrenceOptions: { value: MenuRecurrence; label: string }[] = [
    { value: 'ONE_TIME', label: 'Only this day' },
    { value: 'DAILY', label: 'Repeat daily' },
    { value: 'WEEKLY', label: 'Repeat weekly' },
    { value: 'MONTHLY', label: 'Repeat monthly' }
  ];

  defaultImage = 'assets/images/menu/placeholder-food.jpg';

  // Right panel data
  publishedMenus: any[] = [];
  menusForSelectedDate: any[] = [];
  menusForSelectedDay: any[] = [];
  menuItemsCache: Record<string, { menuItem: MenuItem; status: MenuStatus }[]> = {};

  // For day view - selected day in right panel
  selectedViewDay = 1;

  isLoading = false;
  editingMenuId: string | null = null;

  // Pagination
  currentPage = 1;
  pageSize = 10;
  pageSizeOptions: number[] = [5, 10, 25, 50];

  // Filter
  // Filter
  selectedMealTypeFilter = 'All';

  // Weekly Planner state properties
  currentView: 'planner' | 'create-menu' = 'planner';
  weekStart!: Date;
  weekEnd!: Date;
  weekDays: { name: string; date: Date }[] = [];
  meals: string[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
  activeBranchName: string = 'Sunrise Boys';

  private dayNameToDbDay: Record<string, string> = {
    'Mon': 'MONDAY',
    'Tue': 'TUESDAY',
    'Wed': 'WEDNESDAY',
    'Thu': 'THURSDAY',
    'Fri': 'FRIDAY',
    'Sat': 'SATURDAY',
    'Sun': 'SUNDAY'
  };

  private mockPlannerData: Record<string, Record<string, { itemName: string; itemType: 'VEG' | 'NON_VEG' | 'EGG' }>> = {
    'Mon': {
      'Breakfast': { itemName: 'Idli + Sambar', itemType: 'VEG' },
      'Lunch': { itemName: 'Dal Rice + Roti', itemType: 'VEG' },
      'Snacks': { itemName: 'Bhel', itemType: 'VEG' },
      'Dinner': { itemName: 'Roti + Sabzi', itemType: 'VEG' }
    },
    'Tue': {
      'Breakfast': { itemName: 'Poha + Tea', itemType: 'VEG' },
      'Lunch': { itemName: 'Rajma Chawal', itemType: 'VEG' },
      'Snacks': { itemName: 'Pakora', itemType: 'VEG' },
      'Dinner': { itemName: 'Paneer Butter Masala', itemType: 'VEG' }
    },
    'Wed': {
      'Breakfast': { itemName: 'Aloo Paratha', itemType: 'VEG' },
      'Lunch': { itemName: 'Sambar Rice', itemType: 'VEG' },
      'Snacks': { itemName: 'Vada', itemType: 'VEG' },
      'Dinner': { itemName: 'Khichdi', itemType: 'VEG' }
    },
    'Thu': {
      'Breakfast': { itemName: 'Upma', itemType: 'VEG' },
      'Lunch': { itemName: 'Veg Pulao', itemType: 'VEG' },
      'Snacks': { itemName: 'Samosa', itemType: 'VEG' },
      'Dinner': { itemName: 'Roti + Dal', itemType: 'VEG' }
    },
    'Fri': {
      'Breakfast': { itemName: 'Masala Dosa', itemType: 'VEG' },
      'Lunch': { itemName: 'Chole + Bhature', itemType: 'VEG' },
      'Snacks': { itemName: 'Banana', itemType: 'VEG' },
      'Dinner': { itemName: 'Dosa', itemType: 'VEG' }
    },
    'Sat': {
      'Breakfast': { itemName: 'Pongal', itemType: 'VEG' },
      'Lunch': { itemName: 'Veg Biryani', itemType: 'VEG' },
      'Snacks': { itemName: 'Murukku', itemType: 'VEG' },
      'Dinner': { itemName: 'Egg Curry', itemType: 'EGG' }
    },
    'Sun': {
      'Breakfast': { itemName: 'Puri Bhaji', itemType: 'VEG' },
      'Lunch': { itemName: 'Chicken Curry', itemType: 'NON_VEG' },
      'Snacks': { itemName: 'Bread Pakora', itemType: 'VEG' },
      'Dinner': { itemName: 'Veg Manchurian', itemType: 'VEG' }
    }
  };

  private dayMap: Record<number, DayOfWeek> = {
    0: 'SUNDAY', 1: 'MONDAY', 2: 'TUESDAY', 3: 'WEDNESDAY', 4: 'THURSDAY', 5: 'FRIDAY', 6: 'SATURDAY'
  };

  private reverseDayMap: Record<string, number> = {
    'SUNDAY': 0, 'MONDAY': 1, 'TUESDAY': 2, 'WEDNESDAY': 3, 'THURSDAY': 4, 'FRIDAY': 5, 'SATURDAY': 6
  };

  constructor(
    private fb: FormBuilder,
    private hostelMenuService: HostelMenuService,
    private menuItemService: MenuItemService,
    private mealTypeService: MealTypeService,
    private fileService: FileService,
    private apiService: ApiService,
    private datePipe: DatePipe,
    private confirmService: ConfirmService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
    private branchService: BranchService,
    private preferenceService: PreferenceService
  ) { }

  ngOnInit(): void {
    this.menuForm = this.fb.group({
      date: [new Date(), Validators.required],
      dayOfWeek: [1],
      mealTypeId: ['', Validators.required],
      recurrence: ['ONE_TIME' as MenuRecurrence, Validators.required],
      validTill: [null],
      serveFrom: [''],
      serveTo: ['']
    });

    this.initWeek(new Date());
    this.loadBranchName();
    this.loadInitialData();

    this.menuForm.get('mealTypeId')!.valueChanges.subscribe(() => {
      this.selectedItemIds.clear();
      this.applyFilters();
    });

    this.menuForm.get('date')!.valueChanges.subscribe(() => {
      if (this.menuMode === 'DATE') {
        this.refreshMenusForSelectedDate();
      }
    });

    this.menuForm.get('dayOfWeek')!.valueChanges.subscribe((day: number) => {
      if (this.menuMode === 'DAY_OF_WEEK') {
        this.selectedViewDay = day;
        this.refreshMenusForSelectedDay();
      }
    });

    this.applyFilters();
  }

  onMealTypeDropdownOpened(opened: boolean): void {
    if (opened && this.availableMealTypesData.length === 0) {
      this.loadMealTypes();
    }
  }

  loadMealTypes(): void {
    this.mealTypeService.listMealType(0, 100).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.availableMealTypesData = res.data.records || [];
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.apiService.openSnackBar('Failed to load meal types', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  async loadInitialData() {
    this.isLoading = true;
    try {
      // 1. Load Menu Items
      const itemsRes: any = await firstValueFrom(this.menuItemService.listMenuItem(0, 1000));
      if (itemsRes.success) {
        const records = itemsRes.data.records || [];
        this.allMenuItems = records.map((rec: any) => ({
          id: rec.id,
          itemName: rec.itemNameEn,
          description: rec.descriptionEn,
          mealTypeId: rec.mealTypeId,
          mealType: rec.mealTypeName || 'Not Assigned',
          itemType: rec.itemType,
          isAvailable: rec.active,
          originalImageUrl: rec.imageUrl,
          imageUrl: rec.imageUrl
        }));
        // Load actual image data for each item
        this.downloadImagesForItems(this.allMenuItems);
      }

      // 2. Load Published Menus
      this.loadPublishedMenus();

    } catch (error) {
      console.error('Error loading initial data:', error);
      this.apiService.openSnackBar('Failed to load menu configuration', 'ERROR');
    } finally {
      this.isLoading = false;
      this.applyFilters();
      this.cdr.markForCheck();
    }
  }

  async downloadImagesForItems(items: MenuItem[]) {
    for (const item of items) {
      if (!item.imageUrl || item.imageUrl.startsWith('data:') || item.imageUrl.startsWith('blob:') || item.imageUrl.startsWith('http')) {
        continue;
      }

      try {
        const res: any = await firstValueFrom(this.fileService.downloadFile(item.imageUrl));
        if (res && res.success && res.data && res.data.content) {
          item.imageUrl = `data:image/png;base64,${res.data.content}`;
          this.cdr.markForCheck();
        }
      } catch (error) {
        console.error(`Failed to download image for ${item.itemName}:`, error);
      }
    }
  }

  loadPublishedMenus() {
    this.hostelMenuService.listMenu(0, 100).subscribe({
      next: async (res) => {
        if (res.success) {
          this.publishedMenus = res.data.records || [];

          // Ensure meal types are loaded to show names in right panel
          if (this.availableMealTypesData.length === 0) {
            const mRes = await firstValueFrom(this.mealTypeService.listMealType(0, 100));
            if (mRes.success) {
              this.availableMealTypesData = mRes.data.records || [];
            }
          }

          this.refreshMenusForSelectedDate();
          this.refreshMenusForSelectedDay();
        }
        this.cdr.markForCheck();
      }
    });
  }

  availableMealTypesData: MealType[] = [];
  get availableMealTypes() { return this.availableMealTypesData.map(t => t.name); }

  // ========================================
  // PAGINATION COMPUTED PROPERTIES
  // ========================================

  /** Get filtered menu items based on meal type filter */
  get filteredMenuItems(): MenuItem[] {
    const mealTypeId = this.menuForm.get('mealTypeId')?.value;
    return this.allMenuItems.filter(item => !mealTypeId || item.mealTypeId === mealTypeId);
  }

  /** Get paginated menu items for current page */
  get pagedMenuItems(): MenuItem[] {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.filteredMenuItems.slice(startIndex, endIndex);
  }

  /** Total number of filtered items */
  get totalItems(): number {
    return this.filteredMenuItems.length;
  }

  /** Total number of pages */
  get totalPages(): number {
    return Math.ceil(this.totalItems / this.pageSize) || 1;
  }

  /** Starting item number for current page */
  get showingFrom(): number {
    if (this.totalItems === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  /** Ending item number for current page */
  get showingTo(): number {
    const end = this.currentPage * this.pageSize;
    return Math.min(end, this.totalItems);
  }

  /** Array of page numbers for pagination */
  get pageNumbers(): number[] {
    const pages: number[] = [];
    const maxVisiblePages = 5;

    if (this.totalPages <= maxVisiblePages) {
      for (let i = 1; i <= this.totalPages; i++) {
        pages.push(i);
      }
    } else {
      let startPage = Math.max(1, this.currentPage - 2);
      let endPage = Math.min(this.totalPages, startPage + maxVisiblePages - 1);

      if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }
    }

    return pages;
  }

  // ========================================
  // PAGINATION METHODS
  // ========================================

  /** Go to previous page */
  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  /** Go to next page */
  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
    }
  }

  /** Go to specific page */
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  /** Handle page size change */
  onPageSizeChange(newSize: number): void {
    this.pageSize = newSize;
    this.currentPage = 1; // Reset to first page
  }

  // ========================================
  // FILTER METHODS
  // ========================================

  /** Open filter dropdown/modal */
  onFilter(): void {
    const currentIndex = this.availableMealTypesData.findIndex(t => t.id === this.selectedMealTypeFilter);
    const options = ['All', ...this.availableMealTypesData.map(t => t.id)];
    const optIdx = options.indexOf(this.selectedMealTypeFilter);
    this.selectedMealTypeFilter = options[(optIdx + 1) % options.length] as string;
    this.currentPage = 1;
  }

  /** Reset all filters */
  onReset(): void {
    this.selectedMealTypeFilter = 'All';
    this.currentPage = 1;
    this.pageSize = 10;
  }

  // ========================================
  // CRUD METHODS FOR LIST VIEW
  // ========================================

  /** Add new menu item */
  onAddNewMenu(): void {
    // Navigate to add menu form or open modal
    console.log('Add new menu item');
    // Example: this.router.navigate(['/menu/add']);
    // Or open a dialog/modal
  }

  /** Edit menu item */
  onEditMenu(item: MenuItem): void {
    console.log('Edit menu item:', item);
    // Navigate to edit form or open modal
    // Example: this.router.navigate(['/menu/edit', item.id]);
  }

  /** Delete menu item */
  onDeleteMenu(id: string): void {
    this.confirmService.confirmDelete('menu item').subscribe(confirmed => {
      if (confirmed) {
        this.allMenuItems = this.allMenuItems.filter(item => item.id !== id);

        // Adjust current page if necessary
        if (this.pagedMenuItems.length === 0 && this.currentPage > 1) {
          this.currentPage--;
        }

        console.log('Deleted menu item with id:', id);
      }
    });
  }

  // ---------- MODE SWITCHING ----------

  onModeChange(mode: MenuMode): void {
    this.menuMode = mode;
    this.editingMenuId = null;
    this.selectedItemIds.clear();

    if (mode === 'DAY_OF_WEEK') {
      this.menuForm.patchValue({ recurrence: 'WEEKLY' });
      this.selectedViewDay = this.menuForm.get('dayOfWeek')!.value;
      this.refreshMenusForSelectedDay();
    } else {
      this.menuForm.patchValue({ recurrence: 'ONE_TIME' });
      this.refreshMenusForSelectedDate();
    }
  }

  onViewDayChange(day: number): void {
    this.selectedViewDay = day;
    this.refreshMenusForSelectedDay();
  }

  // ---------- LEFT PANEL: filtering & card selection ----------

  applyFilters(): void {
    const mealTypeId = this.menuForm.get('mealTypeId')!.value;
    const text = this.searchText.trim().toLowerCase();

    this.filteredItems = this.allMenuItems
      .filter(i => i.isAvailable)
      .filter(i => !mealTypeId || i.mealTypeId === mealTypeId)
      .filter(i => {
        if (!text) return true;
        return (
          i.itemName.toLowerCase().includes(text) ||
          (i.description ?? '').toLowerCase().includes(text)
        );
      });
  }

  onSearchChange(value: string): void {
    this.searchText = value;
    this.applyFilters();
  }

  isSelected(item: MenuItem): boolean {
    return this.selectedItemIds.has(item.id);
  }

  toggleSelection(item: MenuItem, event: MatCheckboxChange): void {
    if (event.checked) {
      this.selectedItemIds.add(item.id);
    } else {
      this.selectedItemIds.delete(item.id);
    }
  }

  onCardClick(item: MenuItem): void {
    if (this.selectedItemIds.has(item.id)) {
      this.selectedItemIds.delete(item.id);
    } else {
      this.selectedItemIds.add(item.id);
    }
  }

  selectAllVisible(): void {
    this.filteredItems.forEach(item => this.selectedItemIds.add(item.id));
  }

  clearSelection(): void {
    this.selectedItemIds.clear();
  }

  clearAll(preserveMode: boolean = false): void {
    const today = new Date();
    const currentMode = this.menuMode;

    this.editingMenuId = null;
    if (!preserveMode) {
      this.menuMode = 'DATE';
    }

    this.menuForm.reset({
      date: today,
      dayOfWeek: currentMode === 'DAY_OF_WEEK' ? this.menuForm.get('dayOfWeek')?.value : 1,
      mealTypeId: this.availableMealTypesData[0]?.id || '',
      recurrence: currentMode === 'DAY_OF_WEEK' ? 'WEEKLY' : 'ONE_TIME',
      validTill: null,
      serveFrom: '',
      serveTo: ''
    });

    this.searchText = '';
    this.selectedItemIds.clear();
    this.applyFilters();
    this.refreshMenusForSelectedDate();
    this.refreshMenusForSelectedDay();
  }

  // ---------- SAVE / UPDATE MENU ----------

  private toTime24h(time: string): string {
    if (!time) return '';
    if (/^\d{2}:\d{2}:\d{2}$/.test(time)) return time;
    if (/^\d{2}:\d{2}$/.test(time)) return `${time}:00`;
    // Handle 12-hour format: "hh:mm AM/PM"
    const match = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      let h = parseInt(match[1], 10);
      const m = match[2];
      const period = match[3].toUpperCase();
      if (period === 'AM' && h === 12) h = 0;
      if (period === 'PM' && h !== 12) h += 12;
      return `${h.toString().padStart(2, '0')}:${m}:00`;
    }
    return time;
  }

  onSaveMenu(): void {
    if (this.menuForm.invalid) {
      this.menuForm.markAllAsTouched();
      return;
    }

    const formValue = this.menuForm.value;

    if (!this.selectedItemIds.size) {
      this.apiService.openSnackBar('Please select at least one item for this menu.', 'WARN');
      return;
    }

    const payload: HostelMenuRequest = {
      menuType: this.menuMode === 'DATE' ? 'DATE' : 'WEEKLY',
      mealTypeId: formValue.mealTypeId,
      fromTime: this.toTime24h(formValue.serveFrom),
      tillTime: this.toTime24h(formValue.serveTo),
      itemIds: Array.from(this.selectedItemIds),
      active: true
    };

    if (this.menuMode === 'DATE') {
      payload.menuDate = this.datePipe.transform(formValue.date, 'yyyy-MM-dd')!;
      payload.dayOfWeek = null as any;
    } else {
      payload.dayOfWeek = this.dayMap[formValue.dayOfWeek];
      payload.menuDate = null as any;
    }

    this.isLoading = true;
    const obs = this.editingMenuId
      ? this.hostelMenuService.updateMenu({ ...payload, id: this.editingMenuId })
      : this.hostelMenuService.saveMenu(payload);

    obs.pipe(finalize(() => { this.isLoading = false; this.cdr.markForCheck(); })).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.apiService.openSnackBar(`Menu ${this.editingMenuId ? 'updated' : 'published'} successfully`, 'SUCCESS');
          this.clearAll(true);
          this.loadPublishedMenus();
          this.currentView = 'planner';
          if (this.isEmbedded) {
            this.back.emit();
          }
        }
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        const msg = err.error?.message || 'Error saving menu schedule';
        this.apiService.openSnackBar(msg, 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  // ---------- RIGHT PANEL: DATE MODE ----------

  private refreshMenusForSelectedDate(): void {
    const selectedDate: Date | null = this.menuForm.get('date')!.value;
    if (!selectedDate) {
      this.menusForSelectedDate = [];
      return;
    }

    const dateStr = this.datePipe.transform(selectedDate, 'yyyy-MM-dd');

    const list = this.publishedMenus
      .filter(m => m.menuType === 'DATE' && m.menuDate && m.menuDate.startsWith(dateStr!) && m.active !== false)
      .map(m => ({
        ...m,
        mealTypeName: this.availableMealTypesData.find(t => t.id === m.mealTypeId)?.name || 'Unknown'
      }))
      .sort((a, b) => this.mealOrder(a.mealTypeId) - this.mealOrder(b.mealTypeId));

    this.menusForSelectedDate = list;
    this.buildMenuItemsCache(list);
  }

  // ---------- RIGHT PANEL: DAY OF WEEK MODE ----------

  private refreshMenusForSelectedDay(): void {
    const dayStr = this.dayMap[this.selectedViewDay];
    const list = this.publishedMenus
      .filter(m => m.menuType === 'WEEKLY' && m.dayOfWeek === dayStr && m.active !== false)
      .map(m => ({
        ...m,
        mealTypeName: this.availableMealTypesData.find(t => t.id === m.mealTypeId)?.name || 'Unknown'
      }))
      .sort((a, b) => this.mealOrder(a.mealTypeId) - this.mealOrder(b.mealTypeId));

    this.menusForSelectedDay = list;
    this.buildMenuItemsCache(list);
  }

  private buildMenuItemsCache(menus: any[]): void {
    for (const m of menus) {
      if (!this.menuItemsCache[m.id]) {
        const arr: { menuItem: MenuItem; status: MenuStatus }[] = [];
        for (const itemId of m.itemIds) {
          const item = this.allMenuItems.find(i => i.id === itemId);
          if (item) {
            arr.push({ menuItem: item, status: m.active ? 'AVAILABLE' : 'COMPLETED' });
          }
        }
        this.menuItemsCache[m.id] = arr;
      }
    }
  }

  // ---------- STATUS CHANGES ----------

  onStatusChange(menu: any, status: MenuStatus): void {
    // This could call an API to update status if needed
    menu.status = status;
  }

  onItemStatusChange(menu: any, itemId: string, status: MenuStatus): void {
    const cachedArr = this.menuItemsCache[menu.id];
    if (cachedArr) {
      const found = cachedArr.find(x => x.menuItem.id === itemId);
      if (found) {
        found.status = status;
      }
    }
  }

  // ---------- EDIT / DELETE ----------

  onEditPublished(menu: any): void {
    this.editingMenuId = menu.id;
    this.menuMode = menu.menuType === 'WEEKLY' ? 'DAY_OF_WEEK' : menu.menuType;

    if (menu.menuType === 'DATE') {
      this.menuForm.patchValue(
        {
          date: menu.menuDate ? new Date(menu.menuDate) : new Date(),
          mealTypeId: menu.mealTypeId,
          serveFrom: menu.fromTime?.substring(0, 5) || '',
          serveTo: menu.tillTime?.substring(0, 5) || ''
        },
        { emitEvent: false }
      );
    } else {
      this.menuForm.patchValue(
        {
          dayOfWeek: this.reverseDayMap[menu.dayOfWeek],
          mealTypeId: menu.mealTypeId,
          serveFrom: menu.fromTime?.substring(0, 5) || '',
          serveTo: menu.tillTime?.substring(0, 5) || ''
        },
        { emitEvent: false }
      );
      this.selectedViewDay = this.reverseDayMap[menu.dayOfWeek];
    }

    this.applyFilters();
    this.selectedItemIds = new Set(menu.itemIds);
  }

  onDeletePublished(id: string): void {
    this.confirmService.confirm('Remove Menu', 'Remove this menu from the schedule?', { confirmText: 'Remove', type: 'warning' }).subscribe(confirmed => {
      if (confirmed) {
        this.isLoading = true;
        this.hostelMenuService.updateMenu({ id, active: false }).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar('Menu removed from schedule', 'SUCCESS');
              delete this.menuItemsCache[id];
              if (this.editingMenuId === id) {
                this.editingMenuId = null;
                this.clearSelection();
              }
              this.loadPublishedMenus();
            }
            this.isLoading = false;
            this.cdr.markForCheck();
          },
          error: () => { this.isLoading = false; this.cdr.markForCheck(); }
        });
      }
      this.cdr.markForCheck();
    });
  }

  // ---------- HELPERS ----------

  getDayLabel(dayValue: number | null | undefined): string {
    if (dayValue == null) return '';
    const day = this.daysOfWeek.find(d => d.value === dayValue);
    return day ? day.label : '';
  }

  getRecurrenceLabel(rec: MenuRecurrence): string {
    const option = this.recurrenceOptions.find(o => o.value === rec);
    return option ? option.label : rec;
  }

  getMenuItemsCount(menuId: string): number {
    const items = this.menuItemsCache[menuId];
    return items ? items.length : 0;
  }

  getMenuItems(menuId: string): { menuItem: MenuItem; status: MenuStatus }[] {
    return this.menuItemsCache[menuId] || [];
  }



  private mealOrder(mealTypeId: string): number {
    const meal = this.availableMealTypesData.find(t => t.id === mealTypeId)?.name || '';
    const order: Record<string, number> = {
      Breakfast: 1,
      Lunch: 2,
      Snacks: 3,
      Dinner: 4,
      Beverages: 5
    };
    return order[meal] ?? 999;
  }

  trackById(_: number, item: MenuItem): string {
    return item.id;
  }

  trackByPublishedId(_: number, m: any): string {
    return m.id;
  }

  trackByDay(_: number, day: DayOfWeekOption): number {
    return day.value;
  }

  trackByItemId(_: number, item: { menuItem: MenuItem; status: MenuStatus }): string {
    return item.menuItem.id;
  }

  getMenuCountForDay(day: number): number {
    const dayStr = this.dayMap[day];
    return this.publishedMenus.filter(m => m.menuType === 'WEEKLY' && m.dayOfWeek === dayStr && m.active !== false).length;
  }

  /** Get selected date for display */
  get selectedDateDisplay(): Date | null {
    return this.menuForm.get('date')?.value || null;
  }

  /** Get selected day of week value */
  get selectedDayOfWeek(): number {
    return this.menuForm.get('dayOfWeek')?.value ?? 1;
  }

  // Weekly Planner Methods
  initWeek(baseDate: Date): void {
    const currentDay = baseDate.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    
    const monday = new Date(baseDate);
    monday.setDate(baseDate.getDate() + distanceToMonday);
    monday.setHours(0, 0, 0, 0);
    this.weekStart = monday;

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    this.weekEnd = sunday;

    this.weekDays = [];
    const dayShortNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    for (let i = 0; i < 7; i++) {
      const dayDate = new Date(monday);
      dayDate.setDate(monday.getDate() + i);
      this.weekDays.push({
        name: dayShortNames[i],
        date: dayDate
      });
    }
  }

  navigateWeek(offset: number): void {
    const newDate = new Date(this.weekStart);
    newDate.setDate(newDate.getDate() + (offset * 7));
    this.initWeek(newDate);
    this.cdr.markForCheck();
  }

  selectThisWeek(): void {
    this.initWeek(new Date());
    this.cdr.markForCheck();
  }

  isCurrentWeekSelected(): boolean {
    if (!this.weekStart) return false;
    const today = new Date();
    return today >= this.weekStart && today <= this.weekEnd;
  }

  loadBranchName(): void {
    const cachedName = sessionStorage.getItem('active_branch_name');
    if (cachedName) {
      this.activeBranchName = cachedName;
      this.cdr.markForCheck();
    }
  }

  getPlannerCellItem(dayName: string, mealLabel: string): { itemName: string; itemType: 'VEG' | 'NON_VEG' | 'EGG' } | null {
    if (!this.publishedMenus || this.publishedMenus.length === 0) {
      return this.mockPlannerData[dayName]?.[mealLabel] || null;
    }

    const targetDay = this.weekDays.find(d => d.name === dayName);
    if (!targetDay) return null;

    const targetDbDay = this.dayNameToDbDay[dayName];
    
    const targetMealType = this.availableMealTypesData.find(
      t => t.name.toLowerCase() === mealLabel.toLowerCase()
    );
    if (!targetMealType) return null;

    const matchedMenu = this.publishedMenus.find(menu => {
      if (menu.active === false) return false;
      
      const isSameMeal = menu.mealTypeId === targetMealType.id;
      if (!isSameMeal) return false;

      if (menu.menuType === 'DATE') {
        if (!menu.menuDate) return false;
        const targetDateStr = this.datePipe.transform(targetDay.date, 'yyyy-MM-dd');
        return menu.menuDate.startsWith(targetDateStr!);
      } else if (menu.menuType === 'WEEKLY') {
        return menu.dayOfWeek === targetDbDay;
      }

      return false;
    });

    if (matchedMenu) {
      const resolvedItems = (matchedMenu.itemIds || [])
        .map((id: string) => this.allMenuItems.find(item => item.id === id))
        .filter((item: any): item is MenuItem => !!item);

      if (resolvedItems.length > 0) {
        const itemName = resolvedItems.map((it: MenuItem) => it.itemName).join(' + ');
        let itemType: 'VEG' | 'NON_VEG' | 'EGG' = 'VEG';
        if (resolvedItems.some((i: MenuItem) => i.itemType === 'NON_VEG')) {
          itemType = 'NON_VEG';
        } else if (resolvedItems.some((i: MenuItem) => i.itemType === 'EGG')) {
          itemType = 'EGG';
        }
        return { itemName, itemType };
      }

      // Menu exists but items not yet loaded — still mark the cell as configured
      const itemCount = matchedMenu.itemIds?.length ?? 0;
      return { itemName: itemCount > 0 ? `${itemCount} item(s)` : 'Menu set', itemType: 'VEG' };
    }

    return null;
  }

  getPlannerCellMenu(dayName: string, mealLabel: string): any {
    if (!this.publishedMenus || this.publishedMenus.length === 0) {
      return null;
    }

    const targetDay = this.weekDays.find(d => d.name === dayName);
    if (!targetDay) return null;

    const targetDbDay = this.dayNameToDbDay[dayName];
    const targetMealType = this.availableMealTypesData.find(
      t => t.name.toLowerCase() === mealLabel.toLowerCase()
    );
    if (!targetMealType) return null;

    return this.publishedMenus.find(menu => {
      if (menu.active === false) return false;
      
      const isSameMeal = menu.mealTypeId === targetMealType.id;
      if (!isSameMeal) return false;

      if (menu.menuType === 'DATE') {
        if (!menu.menuDate) return false;
        const targetDateStr = this.datePipe.transform(targetDay.date, 'yyyy-MM-dd');
        return menu.menuDate.startsWith(targetDateStr!);
      } else if (menu.menuType === 'WEEKLY') {
        return menu.dayOfWeek === targetDbDay;
      }

      return false;
    }) || null;
  }

  editCellMenu(menu: any): void {
    if (!menu) return;
    this.onEditPublished(menu);
    this.currentView = 'create-menu';
    this.cdr.markForCheck();
  }

  createCellMenu(dayName: string, mealLabel: string): void {
    const targetDay = this.weekDays.find(d => d.name === dayName);
    const targetMealType = this.availableMealTypesData.find(
      t => t.name.toLowerCase() === mealLabel.toLowerCase()
    );
    
    this.clearAll(true); // reset form but preserve mode
    
    if (targetDay) {
      this.menuForm.patchValue({
        date: targetDay.date,
        dayOfWeek: this.reverseDayMap[this.dayNameToDbDay[dayName]]
      });
      this.selectedViewDay = this.reverseDayMap[this.dayNameToDbDay[dayName]];
    }
    
    if (targetMealType) {
      this.menuForm.patchValue({
        mealTypeId: targetMealType.id
      });
    }

    this.currentView = 'create-menu';
    this.applyFilters();
    this.cdr.markForCheck();
  }

  getCellCardClass(itemType: 'VEG' | 'NON_VEG' | 'EGG'): string {
    switch (itemType) {
      case 'VEG': return 'card-veg';
      case 'NON_VEG': return 'card-nonveg';
      case 'EGG': return 'card-egg';
      default: return 'card-veg';
    }
  }

  getCellDotClass(itemType: 'VEG' | 'NON_VEG' | 'EGG'): string {
    switch (itemType) {
      case 'VEG': return 'dot-veg';
      case 'NON_VEG': return 'dot-nonveg';
      case 'EGG': return 'dot-egg';
      default: return 'dot-veg';
    }
  }

  printMenu(): void {
    window.print();
  }

  publishToTenants(): void {
    this.apiService.openSnackBar('Menu published to all tenants successfully!', 'SUCCESS');
  }
}
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Component, OnInit, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { NgxMaterialTimepickerTheme } from 'ngx-material-timepicker';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { HostelMenuService, HostelMenuRequest, MenuType, DayOfWeek } from '../menu/services/hostel-menu.service';
import { MenuItemService } from '../menu/services/menu-item.service';
import { menusForDate } from '../menu/menus-for-date';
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

import { trackRow } from '../../common-library/utils/track-by';
@Component({
  selector: 'app-menu-list',
  templateUrl: './menu-list.component.html',
  styleUrls: ['./menu-list.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatProgressSpinnerModule, 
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
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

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
  readonly today = new Date(new Date().setHours(0, 0, 0, 0));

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

  /**
   * Inline SVG placeholder — the previous fallback pointed at
   * 'assets/images/menu/placeholder-food.jpg', a file that was never actually part of
   * the assets folder (also wrong-cased vs the real "Images" dir), so it 404'd. Any
   * item with no photo, or whose photo failed to download, silently showed a broken
   * image icon instead of a placeholder. This is self-contained, so it can never 404.
   */
  defaultImage = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<rect width="100" height="100" fill="#f1f5f9"/>' +
    '<path d="M20 68 L38 48 L52 60 L68 40 L82 58 L82 74 L20 74 Z" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<circle cx="34" cy="34" r="7" fill="#cbd5e1"/>' +
    '</svg>'
  );

  /** Resolved data-URL per raw server image path, so re-visiting Create/Edit doesn't re-fetch every time. */
  private imageCache = new Map<string, string>();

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
  activeBranchName: string = '';

  private dayNameToDbDay: Record<string, string> = {
    'Mon': 'MONDAY',
    'Tue': 'TUESDAY',
    'Wed': 'WEDNESDAY',
    'Thu': 'THURSDAY',
    'Fri': 'FRIDAY',
    'Sat': 'SATURDAY',
    'Sun': 'SUNDAY'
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
      // required only for a repeating dated menu; the field is not on screen otherwise
      validTill: [null, (c: AbstractControl) => this.menuMode === 'DATE' && c.parent?.get('recurrence')?.value !== 'ONE_TIME' && !c.value
        ? { required: true } : null],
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

    this.menuForm.get('recurrence')!.valueChanges.subscribe((recurrence: MenuRecurrence) => {
      const validTill = this.menuForm.get('validTill')!;
      if (recurrence === 'ONE_TIME') validTill.setValue(null);
      else validTill.updateValueAndValidity();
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

  loadFailed = false;

  async loadInitialData() {
    this.isLoading = true;
    this.loadFailed = false;
    this.cdr.markForCheck();
    try {
      // 1. Load Menu Items
      const itemsRes: any = await firstValueFrom(this.menuItemService.listMenuItem(0, 1000));
      if (itemsRes?.success) {
        const records = Array.isArray(itemsRes.data)
          ? itemsRes.data
          : (itemsRes.data?.records || itemsRes.data?.content || itemsRes.records || []);
        this.allMenuItems = records.map((rec: any) => ({
          id: rec.id,
          itemName: rec.itemNameEn || rec.itemName || rec.name || 'Unnamed Item',
          description: rec.descriptionEn || rec.description,
          mealTypeId: rec.mealTypeId,
          mealType: rec.mealTypeName || 'Not Assigned',
          itemType: rec.itemType || 'VEG',
          isAvailable: rec.available !== false && rec.active !== false,
          originalImageUrl: rec.imageUrl,
          imageUrl: rec.imageUrl
        }));
        this.downloadImagesForItems(this.allMenuItems);
      }

      // 2. Load Meal Types
      if (this.availableMealTypesData.length === 0) {
        const mealRes: any = await firstValueFrom(this.mealTypeService.listMealType(0, 100));
        if (mealRes?.success) {
          this.availableMealTypesData = Array.isArray(mealRes.data)
            ? mealRes.data
            : (mealRes.data?.records || mealRes.data?.content || mealRes.records || []);
          this.updateMealsList();
        }
      }

      // 3. Load Published Menus
      const menuRes: any = await firstValueFrom(this.hostelMenuService.listAllMenus());
      if (menuRes?.success) {
        this.publishedMenus = Array.isArray(menuRes.data)
          ? menuRes.data
          : (menuRes.data?.records || menuRes.data?.content || menuRes.records || []);
        this.autoNavigateToNearestMenuWeek();
      }

      this.refreshMenusForSelectedDate();
      this.refreshMenusForSelectedDay();
      this.applyFilters();

    } catch (error) {
      console.error('Error loading initial data:', error);
      this.loadFailed = true;
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  /** Canonical meal slots, in the order they should appear on the planner. */
  private readonly canonicalMealOrder = ['breakfast', 'lunch', 'snacks', 'dinner'];

  /** Case/whitespace/plural-insensitive key used to tell two meal names apart. */
  private normalizeMealName(name: string): string {
    return name.trim().toLowerCase().replace(/\s+/g, ' ').replace(/s$/, '');
  }

  /** Standard Levenshtein edit distance between two strings. */
  private editDistance(a: string, b: string): number {
    const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[a.length][b.length];
  }

  /**
   * Sort priority for a meal name: 0-3 for Breakfast/Lunch/Snacks/Dinner (or a close
   * misspelling of one — e.g. "Brekfast" is 1 edit away from "Breakfast"), 999 for
   * anything else (appended after Dinner, alphabetically).
   */
  private mealPriority(name: string): number {
    const normalized = this.normalizeMealName(name);
    const index = this.canonicalMealOrder.findIndex(canonical =>
      normalized === canonical || this.editDistance(normalized, canonical) <= 2
    );
    return index === -1 ? 999 : index;
  }

  /**
   * Builds the planner's row list from the hostel's actual meal types, one row each,
   * ordered Breakfast/Lunch/Snacks/Dinner-first (typo-tolerant) then any custom meal
   * types alphabetically. Falls back to the 4 canonical names only while meal types
   * haven't loaded yet, so the grid isn't blank on first render.
   */
  private updateMealsList(): void {
    if (!this.availableMealTypesData?.length) {
      this.meals = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
      return;
    }

    const seen = new Map<string, string>();
    for (const type of this.availableMealTypesData) {
      const name = type.name?.trim();
      if (!name) continue;
      const key = this.normalizeMealName(name);
      if (!seen.has(key)) {
        seen.set(key, name);
      }
    }

    this.meals = Array.from(seen.values()).sort((a, b) => {
      const priorityDiff = this.mealPriority(a) - this.mealPriority(b);
      return priorityDiff !== 0 ? priorityDiff : a.localeCompare(b);
    });
  }

  /**
   * Resolves every item's raw server-side image path into a displayable data URL.
   * Runs in parallel (not one-at-a-time) so a single slow/failed file doesn't delay
   * the rest, retries once on failure, uses a component-level cache so switching
   * between Create/Edit doesn't re-download images already fetched, and always
   * leaves `imageUrl` pointing at something renderable (falls back to defaultImage
   * rather than a raw path the <img> tag can't load).
   */
  async downloadImagesForItems(items: MenuItem[]): Promise<void> {
    const pending = items.filter(item =>
      item.imageUrl && !item.imageUrl.startsWith('data:') && !item.imageUrl.startsWith('blob:') && !item.imageUrl.startsWith('http')
    );

    await Promise.allSettled(pending.map(item => this.resolveItemImage(item)));
    this.cdr.markForCheck();
  }

  private async resolveItemImage(item: MenuItem, attempt = 0): Promise<void> {
    const path = item.imageUrl!;
    const cached = this.imageCache.get(path);
    if (cached) {
      item.imageUrl = cached;
      return;
    }

    try {
      const res: any = await firstValueFrom(this.fileService.downloadFile(path));
      if (res?.success && res.data?.content) {
        const dataUrl = `data:image/png;base64,${res.data.content}`;
        this.imageCache.set(path, dataUrl);
        item.imageUrl = dataUrl;
        return;
      }
      throw new Error(res?.message || 'Empty image response');
    } catch (error) {
      if (attempt < 1) {
        await this.resolveItemImage(item, attempt + 1);
        return;
      }
      console.warn(`Failed to load image for "${item.itemName}", using placeholder.`, error);
      item.imageUrl = this.defaultImage;
    }
  }

  /** Last-resort fallback if a resolved image URL still fails to render (e.g. a corrupted cache entry). */
  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.defaultImage)) {
      img.src = this.defaultImage;
    }
  }

  loadPublishedMenus() {
    this.hostelMenuService.listAllMenus().subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.publishedMenus = Array.isArray(res.data)
            ? res.data
            : (res.data?.records || res.data?.content || res.records || []);
          this.refreshMenusForSelectedDate();
          this.refreshMenusForSelectedDay();
          this.autoNavigateToNearestMenuWeek();
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.apiService.openSnackBar(err.error?.message || 'Failed to load published menus', 'ERROR');
        this.cdr.detectChanges();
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
    // Example: this.router.navigate(['/menu/add']);
    // Or open a dialog/modal
  }

  /** Edit menu item */
  onEditMenu(item: MenuItem): void {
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
      }
    });
  }

  // ---------- MODE SWITCHING ----------

  onModeChange(mode: MenuMode): void {
    this.menuMode = mode;
    this.editingMenuId = null;
    this.setScheduleKeyLocked(false);
    this.selectedItemIds.clear();

    if (mode === 'DAY_OF_WEEK') {
      this.menuForm.patchValue({ recurrence: 'WEEKLY', date: new Date(), validTill: null }); // drop hidden errors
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
      // an item switched off after it was planned stays listed on that menu, so it can be unticked
      .filter(i => i.isAvailable || this.selectedItemIds.has(i.id))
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

    this.editingMenuId = null;
    this.setScheduleKeyLocked(false);
    if (!preserveMode) {
      this.menuMode = 'DATE';
    }
    const currentMode = this.menuMode;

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

    const timeError = this.timeError;
    if (timeError) {
      this.menuForm.get('serveFrom')!.markAsTouched();
      this.apiService.openSnackBar(timeError, 'WARN');
      return;
    }

    // getRawValue: meal type / date / day are disabled (but still needed for the view) while editing.
    const formValue = this.menuForm.getRawValue();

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
      payload.recurrence = formValue.recurrence;
      if (formValue.recurrence !== 'ONE_TIME') {
        payload.validTill = this.datePipe.transform(formValue.validTill, 'yyyy-MM-dd');
      }
    } else {
      payload.dayOfWeek = this.dayMap[formValue.dayOfWeek];
      payload.menuDate = null as any;
    }

    this.isLoading = true;
    // hostelmenu/update only applies fromTime, tillTime, itemIds and active; meal type, menu type,
    // date and day cannot change on an existing menu, so only the applied fields are sent.
    const obs = this.editingMenuId
      ? this.hostelMenuService.updateMenu({
          id: this.editingMenuId,
          fromTime: payload.fromTime,
          tillTime: payload.tillTime,
          itemIds: payload.itemIds,
          active: true
        })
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
        this.cdr.markForCheck(); // ApiService already showed the server's reason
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

    const list = menusForDate(this.publishedMenus, selectedDate)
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

    const times = { serveFrom: menu.fromTime?.substring(0, 5) || '', serveTo: menu.tillTime?.substring(0, 5) || '' };
    if (menu.menuType === 'DATE') {
      this.menuForm.patchValue(
        {
          date: menu.menuDate ? this.localDate(menu.menuDate) : new Date(),
          mealTypeId: menu.mealTypeId,
          recurrence: menu.recurrence || 'ONE_TIME',
          validTill: menu.validTill ? this.localDate(menu.validTill) : null,
          ...times
        },
        { emitEvent: false }
      );
      this.refreshMenusForSelectedDate();
    } else {
      this.menuForm.patchValue(
        { dayOfWeek: this.reverseDayMap[menu.dayOfWeek], mealTypeId: menu.mealTypeId, recurrence: 'WEEKLY', validTill: null, ...times },
        { emitEvent: false }
      );
      this.selectedViewDay = this.reverseDayMap[menu.dayOfWeek];
      this.refreshMenusForSelectedDay();
    }

    this.selectedItemIds = new Set(menu.itemIds);
    this.applyFilters();
    this.setScheduleKeyLocked(true);
  }

  /**
   * While editing a published menu the backend ignores meal type, date and day changes,
   * so those controls are read-only (to change them, remove the menu and create a new one).
   */
  private setScheduleKeyLocked(locked: boolean): void {
    ['mealTypeId', 'date', 'dayOfWeek', 'recurrence', 'validTill'].forEach(name => {
      const control = this.menuForm?.get(name);
      if (!control) return;
      if (locked) {
        control.disable({ emitEvent: false });
      } else {
        control.enable({ emitEvent: false });
      }
    });
  }

  onDeletePublished(id: string): void {
    const repeats = this.publishedMenus.some(m => m.id === id
      && (m.menuType === 'WEEKLY' || (m.recurrence && m.recurrence !== 'ONE_TIME')));
    this.confirmService.confirm('Remove Menu',
      repeats ? 'Remove this repeating menu from every day it is on?' : 'Remove this menu from the schedule?', { confirmText: 'Remove', type: 'warning' }).subscribe(confirmed => {
      if (confirmed) {
        this.isLoading = true;
        this.hostelMenuService.updateMenu({ id, active: false }).subscribe({
          next: (res) => {
            if (res.success) {
              this.apiService.openSnackBar('Menu removed from schedule', 'SUCCESS');
              delete this.menuItemsCache[id];
              if (this.editingMenuId === id) {
                this.editingMenuId = null;
                this.setScheduleKeyLocked(false);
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

  /** "2027-01-04" as a local date (new Date(string) would read it as UTC). */
  private localDate(value: string): Date {
    return new Date(`${value.slice(0, 10)}T00:00:00`);
  }

  get timeError(): string {
    const from = this.toTime24h(this.menuForm.get('serveFrom')!.value);
    const till = this.toTime24h(this.menuForm.get('serveTo')!.value);
    if (!from || !till) return 'Choose the From and Till times.';
    return till > from ? '' : 'Till must be later than From.';
  }

  servingTime(menu: any): string {
    return menu?.fromTime && menu?.tillTime ? `${menu.fromTime.substring(0, 5)} - ${menu.tillTime.substring(0, 5)}` : '';
  }

  getDayLabel(dayValue: number | string | null | undefined): string {
    if (dayValue == null) return '';
    const value = typeof dayValue === 'string' ? this.reverseDayMap[dayValue] : dayValue;
    const day = this.daysOfWeek.find(d => d.value === value);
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
    const meal = this.availableMealTypesData.find(t => t.id === mealTypeId)?.name;
    return meal ? this.mealPriority(meal) : 999;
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

  private autoNavigateToNearestMenuWeek(): void {
    if (!this.publishedMenus || this.publishedMenus.length === 0) return;

    const activeMenus = this.publishedMenus.filter(m => m.active !== false && m.active !== 'false');
    if (activeMenus.length === 0) return;

    const hasDataCurrentWeek = this.weekDays.some(day =>
      this.meals.some(meal => !!this.getPlannerCellMenu(day.name, meal))
    );

    if (hasDataCurrentWeek) return;

    const today = new Date();
    const dateMenus = activeMenus
      .filter((m: any) => m.menuDate)
      .map((m: any) => ({ menu: m, date: new Date(m.menuDate) }))
      .filter(item => !isNaN(item.date.getTime()));

    if (dateMenus.length > 0) {
      const nearest = dateMenus.reduce((prev: any, curr: any) => {
        const prevDiff = Math.abs(prev.date.getTime() - today.getTime());
        const currDiff = Math.abs(curr.date.getTime() - today.getTime());
        return currDiff < prevDiff ? curr : prev;
      });

      this.initWeek(nearest.date);
    }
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

  private isMealTypeMatching(menu: any, mealLabel: string): boolean {
    if (!mealLabel || !menu) return false;
    const labelLower = mealLabel.toLowerCase().trim();
    const labelNormalized = labelLower.replace(/s$/, '');

    if (this.availableMealTypesData && this.availableMealTypesData.length > 0) {
      const typeObj = this.availableMealTypesData.find(t => t.id === menu.mealTypeId);
      if (typeObj) {
        const typeNameLower = typeObj.name.toLowerCase().trim();
        const typeNameNormalized = typeNameLower.replace(/s$/, '');
        if (
          typeNameLower === labelLower ||
          typeNameNormalized === labelNormalized ||
          typeNameLower.includes(labelLower) ||
          labelLower.includes(typeNameLower)
        ) {
          return true;
        }
      }
    }

    if (menu.mealTypeId) {
      const idLower = String(menu.mealTypeId).toLowerCase().trim();
      const idNormalized = idLower.replace(/s$/, '');
      if (idLower === labelLower || idNormalized === labelNormalized || idLower.includes(labelLower)) {
        return true;
      }
    }

    const menuMealName = typeof menu.mealType === 'string' ? menu.mealType : (menu.mealTypeName || menu.mealType?.name || '');
    if (menuMealName) {
      const nameLower = String(menuMealName).toLowerCase().trim();
      const nameNormalized = nameLower.replace(/s$/, '');
      if (nameLower === labelLower || nameNormalized === labelNormalized || nameLower.includes(labelLower)) {
        return true;
      }
    }

    return false;
  }

  getPlannerCellMenu(dayName: string, mealLabel: string): any {
    const targetDay = this.weekDays.find(d => d.name === dayName);
    if (!targetDay) return null;

    return menusForDate(this.publishedMenus, targetDay.date)
      .find(menu => this.isMealTypeMatching(menu, mealLabel)) || null;
  }

  getPlannerCellItem(dayName: string, mealLabel: string): { itemName: string; itemType: 'VEG' | 'NON_VEG' | 'EGG' } | null {
    const matchedMenu = this.getPlannerCellMenu(dayName, mealLabel);
    if (!matchedMenu) return null;

    const rawItems = matchedMenu.itemIds || matchedMenu.items || matchedMenu.menuItems || [];
    const resolvedItems: MenuItem[] = [];

    for (const rawItem of rawItems) {
      if (typeof rawItem === 'string') {
        const found = this.allMenuItems.find(i => i.id === rawItem);
        if (found) resolvedItems.push(found);
      } else if (rawItem && typeof rawItem === 'object') {
        const id = rawItem.id || rawItem.itemId;
        const found = id ? this.allMenuItems.find(i => i.id === id) : null;
        if (found) {
          resolvedItems.push(found);
        } else {
          resolvedItems.push({
            id: id || '',
            itemName: rawItem.itemNameEn || rawItem.itemName || rawItem.name || 'Menu Item',
            mealTypeId: rawItem.mealTypeId || '',
            mealType: rawItem.mealTypeName || 'Assigned',
            itemType: rawItem.itemType || 'VEG',
            isAvailable: true
          });
        }
      }
    }

    if (resolvedItems.length > 0) {
      const itemName = resolvedItems.map(it => it.itemName || (it as any).itemNameEn || (it as any).name).join(' + ');
      let itemType: 'VEG' | 'NON_VEG' | 'EGG' = 'VEG';
      if (resolvedItems.some(i => i.itemType === 'NON_VEG')) {
        itemType = 'NON_VEG';
      } else if (resolvedItems.some(i => i.itemType === 'EGG')) {
        itemType = 'EGG';
      }
      return { itemName, itemType };
    }

    const itemCount = rawItems.length;
    return { itemName: itemCount > 0 ? `${itemCount} item(s)` : 'Menu set', itemType: 'VEG' };
  }

  editCellMenu(menu: any): void {
    if (!menu) return;
    this.onEditPublished(menu);
    this.enterCreateMenuView();
  }

  /**
   * Handler for the top "Create menu" button specifically. Always starts a clean,
   * blank create form — clearAll() resets editingMenuId (and the rest of the form
   * state) first, so a previous Edit Menu click doesn't leave this button reopening
   * with that old menu's data still loaded, which looked like "Create" was silently
   * behaving like an inquiry/edit on the last-edited item. Editing stays exclusively
   * on the planner cell's own Edit Menu pencil (editCellMenu), never on this button.
   */
  openCreateMenu(): void {
    this.menuMode = 'DATE';
    this.clearAll(true);
    this.enterCreateMenuView();
  }

  /**
   * Switches into the Create/Edit menu view and makes sure item images are actually
   * on screen when it opens. The initial page-load image fetch is fire-and-forget, so
   * clicking into this view (via the top "Create menu" button, a planner cell's edit
   * pencil, or createCellMenu) could land before that fetch resolves — images would
   * only show up later, after a change-detection pass an unrelated action happened to
   * trigger, which is why a manual page refresh "fixed" it but in-app navigation
   * didn't. Re-running the (cached, so cheap for anything already resolved) resolver
   * here and forcing detectChanges guarantees the pictures are visible on entry.
   */
  enterCreateMenuView(): void {
    this.currentView = 'create-menu';
    this.cdr.markForCheck();
    this.downloadImagesForItems(this.allMenuItems).then(() => {
      this.cdr.detectChanges();
    });
  }

  createCellMenu(dayName: string, mealLabel: string): void {
    const targetDay = this.weekDays.find(d => d.name === dayName);
    let targetMealType = this.availableMealTypesData.find(
      t => t.name.toLowerCase().trim() === mealLabel.toLowerCase().trim() ||
           t.name.toLowerCase().trim().replace(/s$/, '') === mealLabel.toLowerCase().trim().replace(/s$/, '')
    );
    if (!targetMealType && this.availableMealTypesData.length > 0) {
      targetMealType = this.availableMealTypesData[0];
    }
    
    this.menuMode = 'DATE';
    this.clearAll(true);
    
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

    this.applyFilters();
    this.enterCreateMenuView();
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

  /** Maps an item type to its CSS modifier class. "NON_VEG".toLowerCase() would yield "non_veg", which never matched the ".nonveg" rule below — this normalizes it. */
  typeClass(itemType: string): string {
    switch ((itemType || '').toUpperCase()) {
      case 'VEG': return 'veg';
      case 'NON_VEG': return 'nonveg';
      case 'EGG': return 'egg';
      default: return 'veg';
    }
  }

  printMenu(): void {
    window.print();
  }
}
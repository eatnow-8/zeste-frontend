import { Sort } from '@angular/material/sort';
import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Floor, RoomType, Amenity, ComplaintType, Room } from '../../../common-library/model';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { RoomService } from '../../../shared/services/room.service';
import { ProductConfigDataService } from './product-config-data.service';
import { MealType, MealTypeService } from '../../../core/menu/services/meal-type.service';
import { ITEM_IMAGE_TYPES, isItemImage } from '../../../core/menu/image-check';
import { FileService } from '../../../shared/services/file.service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { finalize, firstValueFrom } from 'rxjs';
import {
    SearchFilterDialogComponent,
    SearchFilterDialogData,
    FilterField
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';

import { trackRow } from '../../../common-library/utils/track-by';
import { apiErrorStatus } from '../../../common-library/services/api.service';
interface ConfigItem { id: string; name: string; description?: string; extra?: any; [key: string]: any; }

@Component({
    selector: 'app-product-config',
    templateUrl: './product-config.component.html',
    styleUrls: ['./product-config.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductConfigComponent implements OnInit {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

    @ViewChild('menuItemImageInput') menuItemImageInput!: ElementRef<HTMLInputElement>;
    @ViewChild('mealConfigTemplate') mealConfigTemplate!: any;
    mealConfigDialogRef: any = null;
    @ViewChild('quickAddTemplate') quickAddTemplate!: any;
    quickAddDialogRef: any = null;

    // ─── UI state ─────────────────────────────────────────────────────────────
    activeSection = 'rooms';
    selectedSubItem: string | null = null;
    isEditMode = false;
    editingId: string | null = null;
    /** When the edited room was last saved, so the server can refuse to overwrite a newer change. */
    private editingUpdatedAt?: string;
    isLoading = false;
    /** A save is on the wire: the save button stays disabled so a double-click cannot create twice. */
    isSaving = false;
    /** Search/filter text behind the rows now shown ('' = unfiltered). */
    appliedQuery = '';
    private unfilteredTotal = 0;
    noDataMessage = 'No records found';
    loadFailed = false;
    searchQuery = '';
    showForm = false;
    activeFilters: Record<string, any> = {};

    // ─── Pagination ───────────────────────────────────────────────────────────
    pageSizeOptions = [5, 10, 25];
    pageSize = 5;
    currentPage = 1;
    serverSideTotal = 0;

    // ─── Data ─────────────────────────────────────────────────────────────────
    masterData: Record<string, ConfigItem[]> = {
        'floors-management': [], 'room-type-management': [], 'beds-management': [],
        'amenities-management': [], 'complaints-category': [], 'maintenance-category': [],
        'expenses-category': [], 'room-management': [], 'meal-type-management': []
    };
    pagedData: ConfigItem[] = [];

    floorsList: any[] = [];
    roomTypesList: any[] = [];
    amenityOptions: any[] = [];
    statusOptions = ['Available', 'Occupied', 'Maintenance'];

    selectedFloorIndex = 0;
    floorLayouts: {
        floorName: string;
        roomsCount: number;
        bedsCount: number;
        rooms: {
            id?: string;
            roomNumber: string;
            bedsCount: number;
            roomType: string;
            roomTypeName: string;
        }[];
    }[] = [];

    viewMode: 'grid' | 'table' = 'grid';
    selectedFloorId: string = 'all';
    selectedRoomTypeId: string | null = null;
    roomsList: any[] = [];

    // ─── Menu item fields ─────────────────────────────────────────────────────
    availableMealTypes: MealType[] = [];
    menuImagePreviewUrl: SafeUrl | null = null;
    menuImageFile: File | undefined;
    showMealConfig = false;
    newMealTypeName = '';
    newMealDescription = '';
    editingMealId: string | null = null;
    isLoadingMealTypes = false;

    readonly itemTypeOptions: { value: 'VEG' | 'NON_VEG' | 'EGG'; label: string; icon: string; colorClass: string }[] = [
        { value: 'VEG',     label: 'Veg',     icon: 'bi-record-circle', colorClass: 'text-success' },
        { value: 'NON_VEG', label: 'Non-Veg', icon: 'bi-caret-up-square', colorClass: 'text-danger'  },
        { value: 'EGG',     label: 'Egg',     icon: 'bi-egg',    colorClass: 'text-warning'  }
    ];

    // ─── Password visibility ──────────────────────────────────────────────────
    showWiFiPassword = false;
    showRoomWiFiPassword = false;
    wifiZoneVisibility: Record<number, boolean> = {};

    // ─── Hostel Settings (super_admin) ───────────────────────────────────────
    hostelBasicsForm!: FormGroup;

    featureFlags = [
        { key: 'foodOrdering',       label: 'Food ordering',       description: 'Tenants can request meals & view weekly menu',      enabled: false },
        { key: 'inventoryTracking',  label: 'Inventory tracking',  description: 'Track items, stocks, suppliers and POs',            enabled: false },
        { key: 'complaintsModule',   label: 'Complaints module',   description: 'Tenants can raise complaints with priority',        enabled: false },
        { key: 'announcements',      label: 'Announcements',       description: 'Broadcast messages to tenants & staff',             enabled: false },
        { key: 'visitorLog',         label: 'Visitor log',         description: 'Track and approve visitors at gate',                enabled: false },
        { key: 'messAttendance',     label: 'Mess attendance',     description: 'Tenants confirm meal attendance for waste reduction', enabled: false },
        { key: 'upiAutoCollect',     label: 'UPI auto-collect',    description: 'Auto-debit rent on due date via UPI mandate',       enabled: false },
    ];

    readonly hostelTypeOptions = [
        { value: 'boys',  label: 'Boys'  },
        { value: 'girls', label: 'Girls' },
        { value: 'coed',  label: 'Co-Ed' },
    ];

    readonly rentCycleOptions = [
        { value: 'monthly-1st',  label: 'Monthly · 1st of month'  },
        { value: 'monthly-5th',  label: 'Monthly · 5th of month'  },
        { value: 'monthly-10th', label: 'Monthly · 10th of month' },
        { value: 'weekly',       label: 'Weekly'                  },
    ];

    private readonly defaultHostelBasics = {
        hostelName:      'Sunrise Boys Hostel — Koramangala',
        type:            'boys',
        defaultCapacity: 3,
        rentCycle:       'monthly-1st'
    };

    private readonly defaultFlags = new Set<string>();

    // ─── Config metadata ──────────────────────────────────────────────────────
    configSections = [
        {
            id: 'rooms', title: 'Room Configuration', icon: 'bi-door-open',
            description: 'Manage floors, room types, beds, and standard amenities.',
            items: [
                { id: 'floors-management',    label: 'Floors',       icon: 'bi-layers',      theme: 'primary' },
                { id: 'room-type-management', label: 'Room Types',   icon: 'bi-house-gear',  theme: 'success' },
                { id: 'beds-management',      label: 'Beds',         icon: 'bed',            theme: 'warning' },
                { id: 'amenities-management', label: 'Amenities',    icon: 'bi-stars',       theme: 'error' },
                { id: 'room-management',      label: 'Room Details', icon: 'bi-door-closed', theme: 'secondary' }
            ]
        },
        {
            id: 'menu-config', title: 'Menu Configuration', icon: 'restaurant',
            description: 'Manage meal types and mess configuration.',
            items: [
                { id: 'meal-type-management', label: 'Menu Items', icon: 'restaurant_menu', theme: 'success' }
            ]
        },
        {
            id: 'maintenance', label: 'Maintenance', icon: 'bi-tools',
            items: [
                { id: 'complaints-category',  label: 'Complaint Categories',    icon: 'bi-chat-left-dots',  theme: 'secondary' }
            ]
        },
        {
            id: 'expenses', label: 'Expenses', icon: 'bi-wallet2',
            items: [{ id: 'expenses-category', label: 'Expense Categories', icon: 'bi-cash-coin', theme: 'info' }]
        }
    ];

    quickAddForm!: FormGroup;

    constructor(
        private fb: FormBuilder,
        private data: ProductConfigDataService,
        private route: ActivatedRoute,
        private confirmService: ConfirmService,
        private dialog: MatDialog,
        private cdr: ChangeDetectorRef,
        private roomService: RoomService,
        private mealTypeService: MealTypeService,
        private fileService: FileService,
        private sanitizer: DomSanitizer,
        private breadcrumbService: BreadcrumbService
    ) {}

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Configuration', url: '/features/config' },
            { label: 'Product', url: '/features/config/product-config' }
        ]);
        this.buildForm();
        this.route.queryParams.subscribe(params => {
            if (params['section']) this.activeSection = params['section'];
            if (params['item']) this.selectSubItem(params['item']);
            this.cdr.markForCheck();
        });
    }

    // ─── Form ─────────────────────────────────────────────────────────────────

    private buildForm(): void {
        this.hostelBasicsForm = this.fb.group({
            hostelName:      [this.defaultHostelBasics.hostelName,      Validators.required],
            type:            [this.defaultHostelBasics.type,            Validators.required],
            defaultCapacity: [this.defaultHostelBasics.defaultCapacity, [Validators.required, Validators.min(1)]],
            rentCycle:       [this.defaultHostelBasics.rentCycle,       Validators.required],
        });

        this.quickAddForm = this.fb.group({
            name: ['', Validators.required], description: [''], extra: [''],
            roomNumber: [''], floor: [''], type: [''],
            beds: [{ value: '', disabled: true }],
            monthlyRent: [''], securityDeposit: [''], dailyMode: ['auto'], dailyRent: [''],
            status: ['Available'], amenities: [[]],
            wifiSSID: [''], wifiPassword: [''],
            wifiZones: this.fb.array([]), wifiZoneId: [''],
            // Menu item fields
            itemName: [''], mealTypeId: [''], itemType: [''], isAvailable: [null], imageUrl: ['']
        });
    }

    get wifiZonesControls(): FormArray {
        return this.quickAddForm.get('wifiZones') as FormArray;
    }

    addWiFiZone(): void {
        this.wifiZonesControls.push(this.fb.group({
            id: ['ZONE_' + Date.now()],
            zoneName: ['', Validators.required],
            ssid: ['', Validators.required],
            password: ['']
        }));
    }

    removeWiFiZone(index: number): void { this.wifiZonesControls.removeAt(index); }

    toggleZonePassword(index: number): void {
        this.wifiZoneVisibility[index] = !this.wifiZoneVisibility[index];
    }

    /** Room fields the backend cannot change after creation (disabled while editing a room). */
    private readonly roomLockedControls = ['roomNumber', 'floor', 'type'];

    resetForm(): void {
        this.roomLockedControls.forEach(c => this.quickAddForm.get(c)?.enable({ emitEvent: false }));
        this.quickAddForm.reset();
        this.isEditMode = false;
        this.editingId = null;
        this.wifiZonesControls.clear();
        this.quickAddForm.patchValue({ extra: '', status: 'Available', dailyMode: 'auto', amenities: [], wifiZoneId: '', isAvailable: null, itemType: '', mealTypeId: '', itemName: '', imageUrl: '' });
        this.menuImagePreviewUrl = null;
        this.menuImageFile = undefined;
        if (this.menuItemImageInput) this.menuItemImageInput.nativeElement.value = '';
        this.showForm = false;
        this.closeQuickAddDialog();
        // resetForm() is called directly from the Cancel/close buttons inside the
        // popup (a portaled <ng-template>, not this component's own top-level view),
        // so with OnPush change detection the "Add" button's *ngIf="!showForm" can
        // silently miss the update unless we force a check here.
        this.cdr.markForCheck();
    }

    // ─── Quick Add popup (matches the tenant-onboarding style slide-in dialog) ──

    private openQuickAddDialog(): void {
        if (this.quickAddDialogRef || this.selectedSubItem === 'beds-management') return;
        this.quickAddDialogRef = this.dialog.open(this.quickAddTemplate, {
            width: '480px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
            backdropClass: 'cdk-overlay-dark-backdrop',
            hasBackdrop: true,
            disableClose: false,
            autoFocus: false
        });
        this.quickAddDialogRef.afterClosed().subscribe(() => {
            this.quickAddDialogRef = null;
            if (this.showForm) {
                this.resetForm();
            }
        });
    }

    private closeQuickAddDialog(): void {
        if (this.quickAddDialogRef) {
            const ref = this.quickAddDialogRef;
            this.quickAddDialogRef = null;
            ref.close();
        }
    }

    toggleForm(show: boolean): void {
        this.showForm = show;
        if (show) {
            this.openQuickAddDialog();
        } else {
            this.resetForm();
        }
        this.cdr.markForCheck();
    }

    // ─── Navigation ───────────────────────────────────────────────────────────

    setActiveSection(sectionId: string): void {
        this.activeSection = sectionId;
        this.selectedSubItem = null;
        this.resetForm();
    }

    selectSubItem(itemId: string): void {
        this.selectedSubItem = itemId;
        this.currentPage = 1;
        this.searchQuery = '';
        this.activeFilters = {};
        this.appliedQuery = '';
        this.unfilteredTotal = 0;
        this.noDataMessage = 'No records found';
        this.setValidators(itemId);
        if (itemId === 'beds-management') {
            this.loadBedsLayout();
        } else {
            this.serverSideTotal = 0; // do not carry the previous section's count while loading
            this.fetchSection(itemId);
        }
        this.resetForm();
        this.showForm = false;
        this.updatePagedData();
    }

    onAddFloorClick(): void {
        this.selectSubItem('floors-management');
        this.toggleForm(true);
    }

    loadBedsLayout(): void {
        this.isLoading = true;
        this.roomService.getRooms(0, 500).subscribe({
            next: (res: { success: boolean; data?: { records?: Room[] } }) => {
                this.isLoading = false;
                if (res.success && res.data?.records) {
                    const rooms = res.data.records;
                    const floorsMap = new Map<string, Room[]>();
                    rooms.forEach((r: Room) => {
                        const floorName = r.floorName || 'Unknown Floor';
                        let list = floorsMap.get(floorName);
                        if (!list) {
                            list = [];
                            floorsMap.set(floorName, list);
                        }
                        list.push(r);
                    });

                    this.floorLayouts = Array.from(floorsMap.keys()).map(floorName => {
                        const fRooms = floorsMap.get(floorName) || [];
                        fRooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
                        
                        const roomsCount = fRooms.length;
                        const bedsCount = fRooms.reduce((acc, curr) => acc + (curr.beds || 0), 0);

                        return {
                            floorName,
                            roomsCount,
                            bedsCount,
                            rooms: fRooms.map((room: Room) => {
                                let roomType = 'other';
                                const typeLower = (room.roomTypeName || '').toLowerCase();
                                if (typeLower.includes('single') || room.beds === 1) {
                                    roomType = 'single';
                                } else if (typeLower.includes('double') || room.beds === 2) {
                                    roomType = 'double';
                                } else if (typeLower.includes('triple') || room.beds === 3) {
                                    roomType = 'triple';
                                } else if (typeLower.includes('quad') || typeLower.includes('four') || typeLower.includes('4 share') || typeLower.includes('4share') || room.beds === 4) {
                                    roomType = 'quad';
                                } else if (typeLower.includes('five') || typeLower.includes('5 share') || typeLower.includes('5share') || room.beds === 5) {
                                    roomType = 'five';
                                }
                                return {
                                    id: room.id,
                                    roomNumber: room.roomNumber,
                                    bedsCount: room.beds,
                                    roomType: roomType,
                                    roomTypeName: room.roomTypeName || (room.beds === 1 ? 'Single' : room.beds === 2 ? 'Double' : 'Triple')
                                };
                            })
                        };
                    });

                    this.floorLayouts.sort((a, b) => a.floorName.localeCompare(b.floorName, undefined, { numeric: true }));
                    
                    if (this.selectedFloorIndex >= this.floorLayouts.length) {
                        this.selectedFloorIndex = 0;
                    }
                } else {
                    this.floorLayouts = [];
                }
                this.cdr.markForCheck();
            },
            error: () => {
                this.isLoading = false;
                this.floorLayouts = [];
                this.cdr.markForCheck();
            }
        });
    }

    get currentFloorLayout() {
        if (!this.floorLayouts || this.floorLayouts.length === 0) return null;
        const currentLayout = this.floorLayouts[this.selectedFloorIndex];
        if (!currentLayout) return null;

        if (this.searchQuery.trim()) {
            const query = this.searchQuery.toLowerCase().trim();
            const filtered = currentLayout.rooms.filter(r => 
                r.roomNumber.toLowerCase().includes(query) || 
                r.roomTypeName.toLowerCase().includes(query)
            );
            return {
                ...currentLayout,
                rooms: filtered
            };
        }
        return currentLayout;
    }

    backToMain(): void { this.selectedSubItem = null; this.resetForm(); }

    // ─── Data loading ─────────────────────────────────────────────────────────

    private fetchSection(itemId: string): void {
        if (itemId === 'beds-management') {
            this.loadBedsLayout();
            return;
        }
        let page = this.currentPage - 1;
        let size = this.pageSize;
        if (itemId === 'room-type-management' && this.viewMode === 'grid') {
            page = 0;
            size = 1000;
        }
        const filters = itemId === 'room-management'
            ? { status: this.activeFilters['status'], roomTypeName: this.activeFilters['type'] }
            : undefined;
        const p = { page, size, query: this.searchQuery, sort: this.roomSortParams(), filters };

        const serverSections: Record<string, () => any> = {
            'floors-management':    () => this.data.loadFloors(p),
            'room-type-management': () => {
                this.data.loadDropdowns().floors$.subscribe(r => { if (r.success) this.floorsList = r.data.records; });
                this.roomService.getRooms(0, 500).subscribe(r => { if (r.success) { this.roomsList = r.data.records; this.cdr.markForCheck(); } });
                return this.data.loadRoomTypes(p);
            },
            'amenities-management': () => this.data.loadAmenities(p),
            'complaints-category':  () => this.data.loadComplaintTypes(p),
            'room-management':      () => { this.data.loadDropdowns().floors$.subscribe(r => { if (r.success) this.floorsList = r.data.records; }); this.data.loadDropdowns().roomTypes$.subscribe(r => { if (r.success) this.roomTypesList = r.data.records; }); this.data.loadDropdowns().amenities$.subscribe(r => { if (r.success) this.amenityOptions = r.data.records; }); return this.data.loadRooms(p); },
            'beds-management':      () => this.data.loadBeds(p),
            'meal-type-management': () => {
                this.mealTypeService.listMealType(0, 100).subscribe(r => {
                    if (r.success && r.data) this.availableMealTypes = r.data.records || [];
                    this.cdr.markForCheck();
                });
                return this.data.loadMenuItems(p);
            },
        };

        this.loadFailed = false;
        if (serverSections[itemId]) {
            this.isLoading = true;
            // Only used to tell "no results" from "nothing added yet", so a filter counts too.
            const query = this.searchQuery.trim() || Object.values(filters ?? {}).filter(Boolean).join(' ');
            serverSections[itemId]().subscribe({
                next: (res: any) => this.handleSectionResponse(itemId, res, query),
                error: (err: any) => this.handleSectionError(itemId, err, query)
            });
        } else {
            // Local-cache sections
            const cacheKey: Record<string, string> = {
                'maintenance-category': 'maintenanceCategories',
                'expenses-category':    'expenseCategories',
            };
            this.masterData[itemId] = this.data.loadFromCache(cacheKey[itemId] ?? itemId);
            this.updatePagedData();
        }
    }

    private handleSectionResponse(itemId: string, res: any, query: string): void {
        this.isLoading = false;
        this.loadFailed = !res.success;
        this.appliedQuery = query;
        if (res.success && (res.data?.records || res.data)) {
            this.serverSideTotal = res.data?.totalCount ?? res.data?.totalElements ?? 0;
            this.masterData[itemId] = (res.data.records ?? res.data).map((r: any) =>
                this.mapRecord(itemId, r));
            if (!query) this.unfilteredTotal = this.serverSideTotal;
            this.noDataMessage = query ? 'No results found' : 'No records found';
            this.data.persistToCache(itemId, this.masterData[itemId]);
        } else {
            this.masterData[itemId] = [];
            this.serverSideTotal = 0;
            this.noDataMessage = res.message ?? 'No matching records found';
        }
        this.updatePagedData();
        if (itemId === 'room-type-management' && this.pagedData.length > 0 && !this.selectedRoomTypeId) {
            this.selectedRoomTypeId = this.pagedData[0].id;
        }
        this.cdr.markForCheck();
    }

    private handleSectionError(itemId: string, err: any, query: string): void {
        this.isLoading = false;
        this.loadFailed = true;
        this.appliedQuery = query;
        this.masterData[itemId] = [];
        this.serverSideTotal = 0;
        this.noDataMessage = err.error?.message ?? err.message ?? 'Failed to load data';
        this.updatePagedData();
        this.cdr.markForCheck();
    }

    private mapRecord(sectionId: string, r: any): ConfigItem {
        const maps: Record<string, () => ConfigItem> = {
            'floors-management':    () => ({ id: r.id, name: r.floorName,   description: r.description, ...r }),
            'room-type-management': () => ({ id: r.id, name: r.roomTypeName,description: r.description, extra: r.noOfBeds, ...r }),
            'amenities-management': () => ({ id: r.id, name: r.amenityName, description: r.description, ...r }),
            'complaints-category':  () => ({ id: r.id, name: r.name,        description: r.description, ...r }),
            'beds-management':      () => ({ id: r.id, name: r.bedNumber,   bedNumber: r.bedNumber, roomNumber: r.roomNumber, monthlyRent: r.monthlyRent, status: r.status, description: `Bed ${r.bedNumber} in Room ${r.roomNumber}`, ...r }),
            'room-management':      () => ({ id: r.id, name: r.roomNumber,  description: r.description, extra: r.beds, type: r.roomTypeName, floor: r.floorName, monthlyRent: r.monthlyRent, status: r.status, roomNumber: r.roomNumber, beds: r.beds, ...r }),
            'meal-type-management': () => ({ id: r.id, name: r.itemNameEn, itemName: r.itemNameEn, description: r.descriptionEn, mealTypeId: r.mealTypeId, mealTypeName: this.availableMealTypes.find(t => t.id === r.mealTypeId)?.name || '', itemType: r.itemType, isAvailable: r.available, imageUrl: r.imageUrl, ...r }),
        };
        return maps[sectionId] ? maps[sectionId]() : { id: r.id, name: r.name, ...r };
    }

    // ─── Search & pagination ──────────────────────────────────────────────────

    onSearch(query: string): void {
        this.searchQuery = query;
        this.currentPage = 1;
        if (this.selectedSubItem === 'beds-management') {
            this.cdr.markForCheck();
        } else {
            this.fetchSection(this.selectedSubItem!);
        }
    }
    onClearSearch(): void {
        this.searchQuery = '';
        this.activeFilters = {};
        this.currentPage = 1;
        if (this.selectedSubItem === 'beds-management') {
            this.cdr.markForCheck();
        } else {
            this.fetchSection(this.selectedSubItem!);
        }
    }

    onFilter(): void {
        let fields: FilterField[] = [];
        if (this.selectedSubItem === 'room-management') {
            fields = [
                {
                    key: 'status', label: 'Status', type: 'select', icon: 'bi-info-circle',
                    options: [
                        { value: 'Available', label: 'Available' },
                        { value: 'Occupied', label: 'Occupied' },
                        { value: 'Maintenance', label: 'Maintenance' }
                    ]
                },
                { key: 'type', label: 'Room Type', type: 'text', placeholder: 'e.g. Deluxe', icon: 'bi-house' }
            ];
        } else {
            fields = [
                {
                    key: 'status', label: 'Status', type: 'select', icon: 'bi-info-circle',
                    options: [
                        { value: 'Available', label: 'Available' },
                        { value: 'Occupied', label: 'Occupied' },
                        { value: 'Maintenance', label: 'Maintenance' }
                    ]
                }
            ];
        }

        const data: SearchFilterDialogData = {
            title: `Filter ${this.currentSubItemLabel}`,
            fields: fields,
            currentFilters: { ...this.activeFilters }
        };

        const dialogRef = this.dialog.open(SearchFilterDialogComponent, {
            width: '420px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
            backdropClass: 'cdk-overlay-dark-backdrop',
            hasBackdrop: true,
            disableClose: false,
            autoFocus: false,
            data
        });

        dialogRef.afterClosed().subscribe((result: Record<string, any> | null) => {
            if (result === null) return;
            this.activeFilters = result;
            this.cdr.markForCheck();
            this.currentPage = 1;
            
            const filterKeys = Object.keys(result);
            if (this.selectedSubItem === 'room-management') {
                // sent as their own fields; the search box keeps what was typed
            } else if (filterKeys.length > 0) {
                const firstVal = result[filterKeys[0]];
                this.searchQuery = firstVal ? String(firstVal) : '';
            } else {
                this.searchQuery = '';
            }
            this.fetchSection(this.selectedSubItem!);
        });
    }

    /** Room Details column sorting; the server sorts the whole list, not just this page. */
    roomSort: Sort = { active: '', direction: '' };

    onSortChange(sort: Sort): void {
        this.roomSort = sort;
        this.currentPage = 1;
        this.fetchSection(this.selectedSubItem!);
    }

    private roomSortParams(): { sortBy?: string; sortDir?: string } {
        const column = this.roomSort.active === 'floor' ? 'floorName' : this.roomSort.active;
        return this.roomSort.direction ? { sortBy: column, sortDir: this.roomSort.direction } : {};
    }

    onPageSizeChange(size: number): void { this.pageSize = +size; this.currentPage = 1; this.fetchSection(this.selectedSubItem!); }
    goToPage(page: number): void { if (page < 1 || page > this.totalPages) return; this.currentPage = page; this.fetchSection(this.selectedSubItem!); }
    prevPage(): void { this.goToPage(this.currentPage - 1); }
    nextPage(): void { this.goToPage(this.currentPage + 1); }

    updatePagedData(): void {
        if (!this.selectedSubItem) { this.pagedData = []; return; }
        const serverSide = ['floors-management','room-type-management','amenities-management','complaints-category','room-management','beds-management','meal-type-management'];
        if (serverSide.includes(this.selectedSubItem)) {
            this.pagedData = this.masterData[this.selectedSubItem];
        } else {
            const s = (this.currentPage - 1) * this.pageSize;
            this.pagedData = this.masterData[this.selectedSubItem].slice(s, s + this.pageSize);
        }
    }

    get totalItems(): number {
        if (this.selectedSubItem === 'beds-management') {
            return this.floorLayouts.reduce((acc, curr) => acc + (curr.bedsCount || 0), 0);
        }
        const serverSide = ['floors-management','room-type-management','amenities-management','complaints-category','room-management','beds-management','meal-type-management'];
        return serverSide.includes(this.selectedSubItem!) ? this.serverSideTotal : (this.masterData[this.selectedSubItem!]?.length ?? 0);
    }
    /** All records of the section, whatever the search; `totalItems` is what the search matched. */
    get recordCount(): number {
        return this.appliedQuery ? this.unfilteredTotal : this.totalItems;
    }
    get totalPages(): number { return Math.max(1, Math.ceil(this.totalItems / this.pageSize)); }
    get showingFrom(): number { return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1; }
    get showingTo(): number { return Math.min(this.currentPage * this.pageSize, this.totalItems); }
    get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }

    // ─── Edit / Delete ────────────────────────────────────────────────────────

    onEdit(item: any): void {
        this.isEditMode = true;
        this.editingId = item.id;
        this.editingUpdatedAt = item.updatedAt;
        this.showForm = true;
        this.openQuickAddDialog();
        if (this.selectedSubItem === 'room-management') {
            const st = (item.status || 'AVAILABLE').toString().toLowerCase();
            this.statusOptions = st === 'occupied' ? ['Available', 'Occupied', 'Maintenance'] : ['Available', 'Maintenance'];
            const keys = item.secretkeys || {};
            this.quickAddForm.patchValue({ roomNumber: item.roomNumber, floor: item.floorId, type: item.roomTypeId, beds: item.beds, monthlyRent: item.monthlyRent, securityDeposit: item.securityDeposit, dailyMode: item.dailyRent ? 'own' : 'auto', dailyRent: item.dailyRent || '', status: st.charAt(0).toUpperCase() + st.slice(1), amenities: item.amenityIds || [], description: item.description, wifiSSID: keys['wifiSSID'] || '', wifiPassword: keys['wifiPassword'] || '', wifiZoneId: '' });
            // zestecore room update ignores floor, room type, room number and amenities: show them read-only.
            this.roomLockedControls.forEach(c => this.quickAddForm.get(c)?.disable({ emitEvent: false }));
            this.offerOccupied(item.id);
        } else if (this.selectedSubItem === 'meal-type-management') {
            this.quickAddForm.patchValue({ itemName: item.itemName, description: item.description, mealTypeId: item.mealTypeId, itemType: item.itemType, isAvailable: item.isAvailable, imageUrl: item.imageUrl || '' });
            this.menuImagePreviewUrl = null;
            this.menuImageFile = undefined;
            if (item.imageUrl) this.loadMenuImagePreview(item.imageUrl);
        } else {
            // An older room type may hold more than 20 beds; it stays editable while the number is unchanged.
            if (this.selectedSubItem === 'room-type-management' && +item.extra > 20) {
                this.quickAddForm.get('extra')?.setValidators([Validators.required, Validators.max(+item.extra), Validators.pattern(/^\d+$/)]);
            }
            this.quickAddForm.patchValue({ name: item.name, description: item.description, extra: item.extra, wifiSSID: item.wifiSSID || '', wifiPassword: item.wifiPassword || '', wifiZoneId: item.wifiZoneId || '' });
            if (this.selectedSubItem === 'floors-management') {
                this.wifiZonesControls.clear();
                (item.wifiZones ?? []).forEach((zone: any) =>
                    this.wifiZonesControls.push(this.fb.group({ id: [zone.id], zoneName: [zone.zoneName, Validators.required], ssid: [zone.ssid, Validators.required], password: [zone.password] })));
            }
        }
        // Older records can already hold a refused value: show why Save is disabled.
        this.quickAddForm.markAllAsTouched();
    }

    /** Hides delete actions for sections the backend cannot delete from. */
    get canDelete(): boolean {
        return this.data.canDelete(this.selectedSubItem);
    }

    onDelete(item: ConfigItem): void {
        if (!this.canDelete) return;
        this.confirmService.confirmDelete(item.name).subscribe(confirmed => {
            if (!confirmed) return;
            const obs = this.data.deleteBySection(this.selectedSubItem!, item.id);
            if (!obs) {
                // Local-only
                this.masterData[this.selectedSubItem!] = this.masterData[this.selectedSubItem!].filter(i => i.id !== item.id);
                this.data.persistToCache(this.selectedSubItem!, this.masterData[this.selectedSubItem!]);
                this.updatePagedData();
                this.cdr.markForCheck();
                return;
            }
            obs.subscribe({
                next: (res: any) => {
                    this.data.apiService.openSnackBar(res.success ? (res.message || 'Deleted') : (res.message || 'Failed to delete'), res.success ? 'SUCCESS' : 'ERROR');
                    if (res.success) this.fetchSection(this.selectedSubItem!);
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    this.data.apiService.openSnackBar(err.error?.message || 'Failed to delete', 'ERROR');
                    this.cdr.markForCheck();
                }
            });
        });
    }

    /** "Occupied" is offered only for a room that has a resident. A failed lookup changes nothing. */
    private offerOccupied(roomId: string): void {
        this.data.roomHasResident(roomId).subscribe(has => {
            if (has === null || this.editingId !== roomId) return;
            this.statusOptions = has ? ['Available', 'Occupied', 'Maintenance'] : ['Available', 'Maintenance'];
            const status = this.quickAddForm.get('status');
            if (!has && status?.value === 'Occupied') status.setValue('Available');
            this.cdr.markForCheck();
        });
    }

    // ─── Save ─────────────────────────────────────────────────────────────────

    async onSave(): Promise<void> {
        if (this.isSaving || !this.quickAddForm.valid || !this.selectedSubItem) return;

        if (this.selectedSubItem === 'meal-type-management') {
            await this.saveMenuItemWithImage();
            return;
        }

        const v = this.quickAddForm.getRawValue();
        v.name = v.name?.trim();
        v.roomNumber = v.roomNumber?.trim();
        const id = this.isEditMode && this.editingId ? this.editingId : undefined;
        if (this.selectedSubItem === 'room-management' && v.dailyMode === 'own' && !(+v.dailyRent > 0)) {
            this.data.apiService.openSnackBar('Enter your daily price, or choose Automatic.', 'ERROR');
            return;
        }

        const saveMap: Record<string, () => any> = {
            'floors-management':    () => this.data.saveFloor({ id, floorName: v.name, description: v.description, wifiSSID: v.wifiSSID, wifiPassword: v.wifiPassword, wifiZones: v.wifiZones } as Floor, !!id),
            'room-type-management': () => this.data.saveRoomType({ id, roomTypeName: v.name, noOfBeds: +v.extra || 0, description: v.description } as RoomType, !!id),
            'amenities-management': () => this.data.saveAmenity({ id, amenityName: v.name, description: v.description } as Amenity, !!id),
            'complaints-category':  () => this.data.saveComplaintType({ id, name: v.name, description: v.description } as ComplaintType, !!id),
            'room-management':      () => this.data.saveRoom({ id, updatedAt: id ? this.editingUpdatedAt : undefined, floorId: v.floor, roomTypeId: v.type, roomNumber: v.roomNumber, beds: +v.beds || 0, monthlyRent: +v.monthlyRent || 0, securityDeposit: +v.securityDeposit || 0, dailyRent: v.dailyMode === 'own' ? +v.dailyRent : 0, amenityIds: v.amenities || [], description: v.description, status: id ? v.status?.toUpperCase() : undefined, secretkeys: this.roomSecretKeys(v, !!id) }, !!id),
        };

        const obs = saveMap[this.selectedSubItem];
        if (obs) {
            this.isSaving = true;
            obs().pipe(finalize(() => { this.isSaving = false; this.cdr.markForCheck(); })).subscribe({
                next: (res: any) => {
                    this.data.apiService.openSnackBar(res.success ? (res.message || 'Saved') : (res.message || 'Failed'), res.success ? 'SUCCESS' : 'ERROR');
                    if (res.success) {
                        if (!id && this.appliedQuery) this.unfilteredTotal++;
                        // Rooms change the bed usage shown in the sidenav.
                        if (this.selectedSubItem === 'room-management') window.dispatchEvent(new Event('branchConfigChanged'));
                        this.fetchSection(this.selectedSubItem!);
                        this.resetForm();
                    }
                    this.cdr.markForCheck();
                },
                error: (err: any) => {
                    if (apiErrorStatus(err) === 0) {
                        // The write may have reached the server (ApiService already said so): show what is really saved.
                        this.fetchSection(this.selectedSubItem!);
                    }
                    this.cdr.markForCheck();
                }
            });
            return;
        }

        // Local-cache fallback (maintenance-category, expenses-category)
        const itemData: any = { id: id ?? 'ITEM_' + Date.now(), ...v };
        if (this.isEditMode && this.editingId) {
            const idx = this.masterData[this.selectedSubItem].findIndex(i => i.id === this.editingId);
            if (idx !== -1) this.masterData[this.selectedSubItem][idx] = itemData;
        } else {
            this.masterData[this.selectedSubItem].push(itemData);
        }
        this.data.persistToCache(this.selectedSubItem, this.masterData[this.selectedSubItem]);
        this.updatePagedData();
        this.resetForm();
    }

    // ─── Room Type Grid View Helpers ──────────────────────────────────────────

    setSelectedFloorId(id: string): void {
        this.selectedFloorId = id;
        this.cdr.markForCheck();
    }

    setViewMode(mode: 'grid' | 'table'): void {
        this.viewMode = mode;
        if (mode === 'grid') {
            this.selectedFloorId = 'all';
        }
        this.cdr.markForCheck();
    }

    selectRoomTypeCard(id: string): void {
        this.selectedRoomTypeId = id;
        this.cdr.markForCheck();
    }

    getRoomTypeStats(roomTypeId: string): { roomsCount: number; monthlyRent: number } {
        let rooms = this.roomsList || [];
        if (this.selectedFloorId && this.selectedFloorId !== 'all') {
            rooms = rooms.filter(r => r.floorId === this.selectedFloorId);
        }
        
        const typeRooms = rooms.filter(r => r.roomTypeId === roomTypeId);
        const roomsCount = typeRooms.length;
        
        let rent = 0;
        if (roomsCount > 0) {
            rent = typeRooms[0].monthlyRent;
        } else {
            const globalRooms = (this.roomsList || []).filter(r => r.roomTypeId === roomTypeId);
            if (globalRooms.length > 0) {
                rent = globalRooms[0].monthlyRent;
            } else {
                const type = this.pagedData.find(t => t.id === roomTypeId);
                const beds = type ? Number(type.extra) : 0;
                rent = beds === 1 ? 14500 : beds === 2 ? 9500 : beds === 3 ? 7500 : beds === 4 ? 6000 : 5000;
            }
        }

        let finalRoomsCount = roomsCount;
        if (roomsCount === 0 && (!this.roomsList || this.roomsList.length === 0)) {
            const type = this.pagedData.find(t => t.id === roomTypeId);
            const name = type ? String(type.name).toLowerCase() : '';
            if (name.includes('single')) finalRoomsCount = 6;
            else if (name.includes('double')) finalRoomsCount = 12;
            else if (name.includes('triple')) finalRoomsCount = 8;
            else if (name.includes('dorm') || name.includes('4-bed')) finalRoomsCount = 4;
        }
        
        return {
            roomsCount: finalRoomsCount,
            monthlyRent: rent
        };
    }

    // ─── Room helpers ─────────────────────────────────────────────────────────

    onRoomTypeChange(typeId: string): void {
        const t = this.roomTypesList.find(t => t.id === typeId);
        if (t) this.quickAddForm.patchValue({ beds: t.noOfBeds });
    }

    /** Room WiFi credentials go to zestecore Room.secretkeys (the only free key/value field). */
    private roomSecretKeys(v: any, isEdit: boolean): Record<string, string> | undefined {
        const keys: Record<string, string> = {};
        // On edit a blank value removes the saved one, so send a blank only for a field the user cleared.
        const send = (name: string, value: string) => {
            if (value || (isEdit && this.quickAddForm.get(name)?.dirty)) keys[name] = value;
        };
        send('wifiSSID', v.wifiSSID?.trim() ?? '');
        send('wifiPassword', v.wifiPassword ?? '');
        return Object.keys(keys).length ? keys : undefined;
    }

    isAmenitySelected(amenityId: string): boolean {
        return (this.quickAddForm.get('amenities')?.value || []).includes(amenityId);
    }

    onAmenityToggle(amenityId: string, selected: boolean): void {
        const cur = this.quickAddForm.get('amenities')?.value || [];
        this.quickAddForm.patchValue({ amenities: selected ? [...cur, amenityId] : cur.filter((a: string) => a !== amenityId) });
    }

    // ─── Computed helpers ─────────────────────────────────────────────────────

    get currentSubItem(): any {
        for (const s of this.configSections) {
            const found = s.items.find(i => i.id === this.selectedSubItem);
            if (found) return found;
        }
        return null;
    }

    get currentSubItemLabel(): string { return this.currentSubItem?.label ?? 'Item'; }
    get currentSubItemIcon(): string  { return this.currentSubItem?.icon  ?? 'bi-stack'; }

    get isMenuItemFormValid(): boolean {
        const v = this.quickAddForm.value;
        return !!(v.itemName?.trim() && v.mealTypeId && v.itemType && v.isAvailable !== null);
    }

    // ─── Menu item image handling ─────────────────────────────────────────────

    readonly itemImageTypes = ITEM_IMAGE_TYPES;

    mealTypeName(id: string): string {
        return this.availableMealTypes.find(t => t.id === id)?.name || '';
    }

    async onMenuImageSelected(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file && await isItemImage(file)) {
            this.menuImageFile = file;
            const reader = new FileReader();
            reader.onload = (e) => {
                if (e.target?.result) {
                    // security-ok: data: URL of an image the user just picked, shown only in <img>
                    this.menuImagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(e.target.result as string);
                }
                this.cdr.markForCheck();
            };
            reader.readAsDataURL(file);
        } else if (file) {
            input.value = '';
            this.data.apiService.openSnackBar('Please select a JPEG, PNG or WEBP image under 2MB', 'ERROR');
        }
    }

    removeMenuImage(): void {
        this.menuImageFile = undefined;
        this.quickAddForm.patchValue({ imageUrl: '' });
        this.menuImagePreviewUrl = null;
        if (this.menuItemImageInput) this.menuItemImageInput.nativeElement.value = '';
    }

    async loadMenuImagePreview(filename: string): Promise<void> {
        if (!filename || filename.startsWith('data:') || filename.startsWith('blob:') || filename.startsWith('http')) {
            this.menuImagePreviewUrl = filename;
            this.cdr.markForCheck();
            return;
        }
        try {
            const res = await firstValueFrom(this.fileService.downloadFile(filename));
            if (res?.success && res.data?.content) {
                this.menuImagePreviewUrl = `data:image/png;base64,${res.data.content}`;
            }
        } catch { }
        this.cdr.markForCheck();
    }

    async saveMenuItemWithImage(): Promise<void> {
        const v = this.quickAddForm.getRawValue();
        const id = this.isEditMode && this.editingId ? this.editingId : undefined;
        this.isLoading = true;
        this.isSaving = true;

        let imageUrl = v.imageUrl || '';
        if (this.menuImageFile) {
            let failure = '';
            try {
                const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.menuImageFile]));
                if (uploadRes?.success && uploadRes.data?.length > 0) imageUrl = uploadRes.data[0];
                else failure = uploadRes?.message || 'Image upload failed';
            } catch (err: any) {
                failure = err?.message || 'Image upload failed';
            }
            if (failure) { // saving now would drop the picture and still report success
                this.isLoading = this.isSaving = false;
                this.data.apiService.openSnackBar(`${failure} The item was not saved.`, 'ERROR');
                this.cdr.markForCheck();
                return;
            }
        }

        this.data.saveMenuItem({ id, itemNameEn: v.itemName, descriptionEn: v.description, mealTypeId: v.mealTypeId, itemType: v.itemType, imageUrl, available: v.isAvailable }, !!id).pipe(
            finalize(() => { this.isSaving = false; this.cdr.markForCheck(); })
        ).subscribe({
            next: (res: any) => {
                this.isLoading = false;
                if (res.success && !id && this.appliedQuery) this.unfilteredTotal++;
                this.data.apiService.openSnackBar(res.success ? (res.message || 'Saved') : (res.message || 'Failed'), res.success ? 'SUCCESS' : 'ERROR');
                if (res.success) { this.fetchSection(this.selectedSubItem!); this.resetForm(); }
                this.cdr.markForCheck();
            },
            error: () => {
                this.isLoading = false; // ApiService already showed the server's reason
                this.cdr.markForCheck();
            }
        });
    }

    // ─── Meal type config overlay ─────────────────────────────────────────────

    openMealTypeConfig(): void {
        this.showMealConfig = true;
        this.isLoadingMealTypes = true;
        this.mealTypeService.listMealType(0, 100).subscribe({
            next: (res) => {
                if (res.success && res.data) this.availableMealTypes = res.data.records || [];
                this.isLoadingMealTypes = false;
                this.cdr.markForCheck();
            },
            error: () => { this.isLoadingMealTypes = false; this.cdr.markForCheck(); }
        });

        this.mealConfigDialogRef = this.dialog.open(this.mealConfigTemplate, {
            panelClass: 'meal-config-dialog-panel',
            backdropClass: 'meal-config-backdrop',
            disableClose: false,
            autoFocus: false
        });

        this.mealConfigDialogRef.afterClosed().subscribe(() => {
            this.closeMealConfig();
        });
    }

    closeMealConfig(): void {
        this.showMealConfig = false;
        if (this.mealConfigDialogRef) {
            const ref = this.mealConfigDialogRef;
            this.mealConfigDialogRef = null;
            ref.close();
        }
        this.resetMealTypeForm();
        this.cdr.markForCheck();
    }

    onDropdownOpened(opened: boolean): void {
        if (opened && this.availableMealTypes.length === 0) {
            this.isLoadingMealTypes = true;
            this.mealTypeService.listMealType(0, 100).subscribe({
                next: (res) => {
                    if (res.success && res.data) this.availableMealTypes = res.data.records || [];
                    this.isLoadingMealTypes = false;
                    this.cdr.markForCheck();
                },
                error: () => { this.isLoadingMealTypes = false; this.cdr.markForCheck(); }
            });
        }
    }

    addOrUpdateMealType(event?: Event): void {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        const trimmed = this.newMealTypeName.trim();
        if (!trimmed) return;

        const payload: Partial<MealType> = { name: trimmed, description: this.newMealDescription || `${trimmed} meal` };

        if (this.editingMealId) {
            payload.id = this.editingMealId;
            this.mealTypeService.updateMealType(payload).subscribe({
                next: (res) => {
                    if (res.success) {
                        const idx = this.availableMealTypes.findIndex(t => t.id === this.editingMealId);
                        if (idx !== -1) { const list = [...this.availableMealTypes]; list[idx] = res.data; this.availableMealTypes = list; }
                        this.resetMealTypeForm();
                        this.data.apiService.openSnackBar('Meal type updated', 'SUCCESS');
                        this.closeMealConfig();
                    }
                    this.cdr.markForCheck();
                },
                error: () => { this.data.apiService.openSnackBar('Failed to update meal type', 'ERROR'); this.cdr.markForCheck(); }
            });
        } else {
            this.mealTypeService.saveMealType(payload).subscribe({
                next: (res) => {
                    if (res.success) {
                        this.availableMealTypes = [...this.availableMealTypes, res.data];
                        this.quickAddForm.patchValue({ mealTypeId: res.data.id });
                        this.resetMealTypeForm();
                        this.data.apiService.openSnackBar('Meal type added', 'SUCCESS');
                        this.closeMealConfig();
                    }
                    this.cdr.markForCheck();
                },
                error: () => { this.data.apiService.openSnackBar('Failed to save meal type', 'ERROR'); this.cdr.markForCheck(); }
            });
        }
    }

    onEditMealType(type: MealType): void {
        this.editingMealId = type.id || null;
        this.newMealTypeName = type.name;
        this.newMealDescription = type.description;
    }

    resetMealTypeForm(): void {
        this.newMealTypeName = '';
        this.newMealDescription = '';
        this.editingMealId = null;
    }

    trackByMealType(_: number, type: MealType): string { return type.id || _.toString(); }

    // ─── Hostel Settings methods ──────────────────────────────────────────────

    saveHostelSettings(): void {
        if (this.hostelBasicsForm.invalid) {
            this.hostelBasicsForm.markAllAsTouched();
            return;
        }
        this.data.apiService.openSnackBar('Settings saved successfully', 'SUCCESS');
        this.cdr.markForCheck();
    }

    resetHostelDefaults(): void {
        this.hostelBasicsForm.reset(this.defaultHostelBasics);
        this.featureFlags.forEach(f => { f.enabled = this.defaultFlags.has(f.key); });
        this.cdr.markForCheck();
    }

    get displayedColumns(): string[] {
        if (this.selectedSubItem === 'room-type-management') return ['name', 'extra', 'description', 'actions'];
        if (this.selectedSubItem === 'room-management')      return ['roomNumber', 'type', 'floor', 'monthlyRent', 'status', 'actions'];
        if (this.selectedSubItem === 'beds-management')      return ['bedNumber', 'roomNumber', 'status'];
        if (this.selectedSubItem === 'meal-type-management') return ['menuItemName', 'menuMealType', 'menuItemType', 'menuStatus', 'actions'];
        return ['name', 'description', 'actions'];
    }

    private setValidators(itemId: string): void {
        const c = (n: string) => this.quickAddForm.get(n);
        const fields = ['name','roomNumber','floor','type','monthlyRent','securityDeposit','extra','itemName','mealTypeId','itemType'];
        const notBlank = Validators.pattern(/\S/);
        // Same limits as zestecore InputLimits.
        const whole = (min: number, max: number) => [Validators.min(min), Validators.max(max), Validators.pattern(/^\d+$/)];
        fields.forEach(n => c(n)?.clearValidators());
        if (itemId === 'room-management') {
            c('roomNumber')?.setValidators([Validators.required, notBlank]);
            c('floor')?.setValidators([Validators.required]);
            c('type')?.setValidators([Validators.required]);
            c('monthlyRent')?.setValidators([Validators.required, ...whole(1, 1_000_000)]);
            c('securityDeposit')?.setValidators(whole(0, 1_000_000));
        } else if (itemId === 'meal-type-management') {
            c('itemName')?.setValidators([Validators.required]);
            c('mealTypeId')?.setValidators([Validators.required]);
            c('itemType')?.setValidators([Validators.required]);
        } else if (itemId !== 'beds-management') {
            c('name')?.setValidators([Validators.required, notBlank]);
            if (itemId === 'room-type-management') c('extra')?.setValidators([Validators.required, ...whole(1, 20)]);
        }
        fields.forEach(n => c(n)?.updateValueAndValidity());
    }
}

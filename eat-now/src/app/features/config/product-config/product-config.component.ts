import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RoomConfigService } from '../../../shared/services/room-config.service';
import { ActivatedRoute } from '@angular/router';
import { FloorService } from '../../../shared/services/floor.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { AmenityService } from '../../../shared/services/amenity.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { Floor, RoomType, Amenity, Room, Bed, ComplaintType } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { ConfirmService } from '../../../shared/services/confirm.service';

interface ConfigItem {
    id: string;
    name: string;
    description?: string;
    extra?: any;
    [key: string]: any;
}

@Component({
    selector: 'app-product-config',
    templateUrl: './product-config.component.html',
    styleUrls: ['./product-config.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductConfigComponent implements OnInit {
    activeSection: string = 'rooms';
    selectedSubItem: string | null = null;

    quickAddForm: FormGroup;
    isEditMode: boolean = false;
    editingId: string | null = null;
    isLoading: boolean = false;
    noDataMessage: string = 'No records found';
    searchQuery: string = '';

    // Pagination
    public pageSizeOptions: number[] = [5, 10, 25];
    public pageSize = 5;
    public currentPage = 1;

    masterData: { [key: string]: ConfigItem[] } = {
        'floors-management': [],
        'room-type-management': [],
        'beds-management': [],
        'amenities-management': [],
        'complaints-category': [],
        'maintenance-category': [],
        'expenses-category': [],
        'room-management': []
    };

    public pagedData: ConfigItem[] = [];

    serverSideTotal: number = 0;

    configSections = [
        {
            id: 'rooms',
            title: 'Room Configuration',
            icon: 'bi-door-open',
            description: 'Manage floors, room types, beds, and standard amenities.',
            items: [
                { id: 'floors-management', label: 'Floors', icon: 'bi-layers', theme: 'primary' },
                { id: 'room-type-management', label: 'Room Types', icon: 'bi-house-gear', theme: 'success' },
                { id: 'beds-management', label: 'Beds', icon: 'bed', theme: 'warning' },
                { id: 'amenities-management', label: 'Amenities', icon: 'bi-stars', theme: 'error' },
                { id: 'room-management', label: 'Room Details', icon: 'bi-door-closed', theme: 'secondary' }
            ]
        },
        {
            id: 'maintenance',
            label: 'Maintenance',
            icon: 'bi-tools',
            items: [
                { id: 'complaints-category', label: 'Complaint Categories', icon: 'bi-chat-left-dots', theme: 'secondary' },
                { id: 'maintenance-category', label: 'Maintenance Categories', icon: 'bi-clipboard-check', theme: 'warning' }
            ]
        },
        {
            id: 'expenses',
            label: 'Expenses',
            icon: 'bi-wallet2',
            items: [
                { id: 'expenses-category', label: 'Expense Categories', icon: 'bi-cash-coin', theme: 'info' }
            ]
        }
    ];

    floorsList: any[] = [];
    roomTypesList: any[] = [];
    statusOptions: string[] = ['Available', 'Occupied', 'Maintenance'];
    amenityOptions: any[] = [];

    constructor(
        private fb: FormBuilder,
        private roomService: RoomConfigService,
        private floorService: FloorService,
        private roomTypeService: RoomTypeService,
        private amenityService: AmenityService,
        private roomApiService: RoomService,
        private bedsService: BedsService,
        private apiService: ApiService,
        private complaintTypeService: ComplaintTypeService,
        private route: ActivatedRoute,
        private confirmService: ConfirmService,
        private cdr: ChangeDetectorRef
    ) {
        this.quickAddForm = this.fb.group({
            name: ['', Validators.required],
            description: [''],
            extra: [''],
            // Room Specific
            roomNumber: [''],
            floor: [''],
            type: [''],
            beds: [{ value: '', disabled: true }],
            monthlyRent: [''],
            securityDeposit: [''],
            status: ['Available'],
            amenities: [[]],
            wifiSSID: [''],
            wifiPassword: [''],
            wifiZones: this.fb.array([]),
            wifiZoneId: ['']
        });
    }

    get wifiZonesControls(): FormArray {
        return this.quickAddForm.get('wifiZones') as FormArray;
    }

    addWiFiZone() {
        this.wifiZonesControls.push(this.fb.group({
            id: ['ZONE_' + Date.now()],
            zoneName: ['', Validators.required],
            ssid: ['', Validators.required],
            password: ['']
        }));
    }

    removeWiFiZone(index: number) {
        this.wifiZonesControls.removeAt(index);
    }

    ngOnInit(): void {
        this.loadAllData();
        this.checkQueryParams();
    }

    checkQueryParams() {
        this.route.queryParams.subscribe(params => {
            if (params['section']) {
                this.activeSection = params['section'];
            }
            if (params['item']) {
                this.selectSubItem(params['item']);
            }
            this.cdr.markForCheck();
        });
    }

    loadAllData() {
        // Data loading is now deferred until the user selects a specific item (Lazy Loading)
    }

    private loadItemData(itemId: string, forceRefresh: boolean = false) {
        if (!forceRefresh && this.masterData[itemId] && this.masterData[itemId].length > 0) {
            return;
        }

        switch (itemId) {
            case 'floors-management':
                this.loadFloorsFromApi();
                break;
            case 'room-type-management':
                this.loadRoomTypesFromApi();
                break;
            case 'beds-management':
                this.loadBedsFromApi();
                break;
            case 'amenities-management':
                this.loadAmenitiesFromApi();
                break;
            case 'complaints-category':
                this.loadComplaintTypesFromApi();
                break;
            case 'maintenance-category':
                this.masterData[itemId] = this.loadDetailed('maintenanceCategories');
                break;
            case 'expenses-category':
                this.masterData[itemId] = this.loadDetailed('expenseCategories');
                break;
            case 'room-management':
                this.loadRoomsFromApi();
                this.loadDropdownData();
                break;
        }
    }


    // Password visibility toggles
    showWiFiPassword = false;
    showRoomWiFiPassword = false;
    wifiZoneVisibility: { [key: number]: boolean } = {};

    toggleZonePassword(index: number) {
        this.wifiZoneVisibility[index] = !this.wifiZoneVisibility[index];
    }

    onSearch(query: string) {
        this.searchQuery = query;
        this.currentPage = 1;
        this.loadItemData(this.selectedSubItem!, true);
    }

    onClearSearch() {
        this.searchQuery = '';
        this.currentPage = 1;
        this.cdr.markForCheck();
        this.loadItemData(this.selectedSubItem!, true);
    }

    private loadFloorsFromApi() {
        this.isLoading = true;

        const page = this.currentPage - 1;
        const size = this.pageSize;

        const floorsObs = this.searchQuery.trim()
            ? this.floorService.searchFloors({ floorName: this.searchQuery, page, size })
            : this.floorService.getFloors(page, size);

        floorsObs.subscribe({
            next: (res) => {
                this.isLoading = false;
                if (res.success) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['floors-management'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.floorName,
                        description: r.description,
                        ...r
                    }));
                    if (this.selectedSubItem === 'floors-management') {
                        this.updatePagedData();
                    }
                } else {
                    this.masterData['floors-management'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching floors found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                console.error('Error fetching floors:', err);
                this.apiService.openSnackBar('Failed to load floors', 'ERROR');
                this.cdr.markForCheck();
            }
        });
    }

    private loadRoomTypesFromApi() {
        this.isLoading = true;
        const page = this.currentPage - 1;
        const size = this.pageSize;

        const obs = this.searchQuery.trim()
            ? this.roomTypeService.searchRoomTypes({ roomTypeName: this.searchQuery, page, size })
            : this.roomTypeService.getAllRoomTypes(page, size);

        obs.subscribe({
            next: (res) => {
                this.isLoading = false;
                if (res.success) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['room-type-management'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.roomTypeName,
                        description: r.description,
                        extra: r.noOfBeds,
                        ...r
                    }));
                    if (this.selectedSubItem === 'room-type-management') {
                        this.updatePagedData();
                    }
                    this.saveData();
                } else {
                    this.masterData['room-type-management'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching room types found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                console.error('Error fetching room types:', err);
                this.apiService.openSnackBar('Failed to load room types', 'ERROR');
                this.cdr.markForCheck();
            }
        });
    }

    private loadAmenitiesFromApi() {
        this.isLoading = true;
        const page = this.currentPage - 1;
        const size = this.pageSize;

        const obs = this.searchQuery.trim()
            ? this.amenityService.searchAmenities({ amenityName: this.searchQuery, page, size })
            : this.amenityService.getAllAmenities(page, size);

        obs.subscribe({
            next: (res) => {
                this.isLoading = false;
                if (res.success) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['amenities-management'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.amenityName,
                        description: r.description,
                        ...r
                    }));
                    if (this.selectedSubItem === 'amenities-management') {
                        this.updatePagedData();
                    }
                    this.saveData();
                } else {
                    this.masterData['amenities-management'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching amenities found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                console.error('Error fetching amenities:', err);
                this.apiService.openSnackBar('Failed to load amenities', 'ERROR');
                this.cdr.markForCheck();
            }
        });
    }

    private loadComplaintTypesFromApi() {
        this.isLoading = true;
        const page = this.currentPage - 1;
        const size = this.pageSize;

        const obs = this.searchQuery.trim()
            ? this.complaintTypeService.searchComplaintTypes({ name: this.searchQuery, page, size })
            : this.complaintTypeService.getAllComplaintTypes(page, size);

        obs.subscribe({
            next: (res: any) => {
                this.isLoading = false;
                if (res.success && res.data?.records) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['complaints-category'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.name,
                        description: r.description,
                        ...r
                    }));
                    this.noDataMessage = 'No records found';
                    if (this.selectedSubItem === 'complaints-category') {
                        this.updatePagedData();
                    }
                    this.saveData();
                } else {
                    this.masterData['complaints-category'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching records found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err: any) => {
                this.isLoading = false;
                this.masterData['complaints-category'] = [];
                this.serverSideTotal = 0;
                this.noDataMessage = err.error?.message || err.message || 'No matching records found';
                this.updatePagedData();
                this.cdr.markForCheck();
            }
        });
    }

    private loadRoomsFromApi() {
        this.isLoading = true;
        const page = this.currentPage - 1;
        const size = this.pageSize;

        const obs = this.searchQuery.trim()
            ? this.roomApiService.searchRooms({
                roomNumber: this.searchQuery,
                floorName: this.searchQuery,
                roomTypeName: this.searchQuery,
                page,
                size
              })
            : this.roomApiService.getRooms(page, size);

        obs.subscribe({
            next: (res) => {
                this.isLoading = false;
                if (res.success && res.data?.records) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['room-management'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.roomNumber,
                        description: r.description,
                        extra: r.beds,
                        type: r.roomTypeName,
                        floor: r.floorName,
                        monthlyRent: r.monthlyRent,
                        status: r.status,
                        roomNumber: r.roomNumber,
                        beds: r.beds,
                        ...r
                    }));
                    this.noDataMessage = 'No records found';
                    if (this.selectedSubItem === 'room-management') {
                        this.updatePagedData();
                    }
                    this.saveData();
                } else {
                    this.masterData['room-management'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching records found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                this.masterData['room-management'] = [];
                this.serverSideTotal = 0;
                this.noDataMessage = err.error?.message || err.message || 'No matching records found';
                this.updatePagedData();
                this.cdr.markForCheck();
            }
        });
    }

    private loadBedsFromApi() {
        this.isLoading = true;
        const page = this.currentPage - 1;
        const size = this.pageSize;

        const obs = this.searchQuery.trim()
            ? this.bedsService.searchBeds({ status: this.searchQuery, page, size })
            : this.bedsService.getAllBeds(page, size);

        obs.subscribe({
            next: (res: any) => {
                this.isLoading = false;
                if (res.success && res.data?.records) {
                    this.serverSideTotal = res.data.totalCount || res.data.totalElements || 0;
                    this.masterData['beds-management'] = res.data.records.map((r: any) => ({
                        id: r.id,
                        name: r.bedNumber,
                        bedNumber: r.bedNumber,
                        roomNumber: r.roomNumber,
                        monthlyRent: r.monthlyRent,
                        status: r.status,
                        description: `Bed ${r.bedNumber} in Room ${r.roomNumber}`,
                        ...r
                    }));
                    this.noDataMessage = 'No records found';
                    if (this.selectedSubItem === 'beds-management') {
                        this.updatePagedData();
                    }
                    this.saveData();
                } else {
                    this.masterData['beds-management'] = [];
                    this.serverSideTotal = 0;
                    this.noDataMessage = res.message || 'No matching records found';
                    this.updatePagedData();
                }
                this.cdr.markForCheck();
            },
            error: (err: any) => {
                this.isLoading = false;
                this.masterData['beds-management'] = [];
                this.serverSideTotal = 0;
                this.noDataMessage = err.error?.message || err.message || 'No matching records found';
                this.updatePagedData();
                this.cdr.markForCheck();
            }
        });
    }

    private loadDropdownData() {
        this.floorService.getFloors(0, 100).subscribe(res => {
            if (res.success) this.floorsList = res.data.records;
            this.cdr.markForCheck();
        });
        this.roomTypeService.getAllRoomTypes(0, 100).subscribe(res => {
            if (res.success) this.roomTypesList = res.data.records;
            this.cdr.markForCheck();
        });
        this.amenityService.getAllAmenities(0, 100).subscribe(res => {
            if (res.success) this.amenityOptions = res.data.records;
            this.cdr.markForCheck();
        });
    }

    private loadDetailed(key: string): ConfigItem[] {
        const data = localStorage.getItem(key);
        if (!data) return [];
        try {
            return JSON.parse(data);
        } catch (e) {
            return [];
        }
    }

    setActiveSection(sectionId: string) {
        this.activeSection = sectionId;
        this.selectedSubItem = null;
        this.resetForm();
    }

    selectSubItem(itemId: string) {
        this.selectedSubItem = itemId;
        this.currentPage = 1;
        this.searchQuery = ''; // Clear search when navigating to a list
        this.updateValidators(itemId);
        this.loadItemData(itemId, true); // Force refresh data on navigation
        this.resetForm();
        this.updatePagedData();
    }

    private updateValidators(itemId: string) {
        const nameControl = this.quickAddForm.get('name');
        const roomNumberControl = this.quickAddForm.get('roomNumber');
        const floorControl = this.quickAddForm.get('floor');
        const typeControl = this.quickAddForm.get('type');
        const monthlyRentControl = this.quickAddForm.get('monthlyRent');

        // Clear all validators first
        nameControl?.clearValidators();
        roomNumberControl?.clearValidators();
        floorControl?.clearValidators();
        typeControl?.clearValidators();
        monthlyRentControl?.clearValidators();

        if (itemId === 'room-management') {
            roomNumberControl?.setValidators([Validators.required]);
            floorControl?.setValidators([Validators.required]);
            typeControl?.setValidators([Validators.required]);
            monthlyRentControl?.setValidators([Validators.required, Validators.min(0)]);
        } else if (itemId !== 'beds-management') {
            nameControl?.setValidators([Validators.required]);
        }

        // Update validity
        nameControl?.updateValueAndValidity();
        roomNumberControl?.updateValueAndValidity();
        floorControl?.updateValueAndValidity();
        typeControl?.updateValueAndValidity();
        monthlyRentControl?.updateValueAndValidity();
    }

    backToMain() {
        this.selectedSubItem = null;
        this.resetForm();
    }

    resetForm() {
        this.quickAddForm.reset();
        this.isEditMode = false;
        this.editingId = null;
        this.wifiZonesControls.clear();
        this.quickAddForm.patchValue({ extra: '', status: 'Available', amenities: [], wifiZoneId: '' });
    }

    onEdit(item: any) {
        this.isEditMode = true;
        this.editingId = item.id;

        if (this.selectedSubItem === 'room-management') {
            this.quickAddForm.patchValue({
                roomNumber: item.roomNumber,
                floor: item.floorId,
                type: item.roomTypeId,
                beds: item.beds,
                monthlyRent: item.monthlyRent,
                securityDeposit: item.securityDeposit,
                status: item.status,
                amenities: item.amenityIds || [],
                description: item.description,
                wifiSSID: item.wifiSSID || '',
                wifiPassword: item.wifiPassword || '',
                wifiZoneId: item.wifiZoneId || ''
            });
        } else {
            this.quickAddForm.patchValue({
                name: item.name,
                description: item.description,
                extra: item.extra,
                wifiSSID: item.wifiSSID || '',
                wifiPassword: item.wifiPassword || '',
                wifiZoneId: item.wifiZoneId || ''
            });

            if (this.selectedSubItem === 'floors-management') {
                this.wifiZonesControls.clear();
                if (item.wifiZones && item.wifiZones.length > 0) {
                    item.wifiZones.forEach((zone: any) => {
                        this.wifiZonesControls.push(this.fb.group({
                            id: [zone.id],
                            zoneName: [zone.zoneName, Validators.required],
                            ssid: [zone.ssid, Validators.required],
                            password: [zone.password]
                        }));
                    });
                }
            }
        }
    }

    onDelete(item: ConfigItem) {
        this.confirmService.confirmDelete(item.name).subscribe(confirmed => {
            if (!confirmed) return;
            this.performDelete(item);
        });
    }

    private performDelete(item: ConfigItem) {
        let deleteObs$: any = null;

        switch (this.selectedSubItem) {
            case 'floors-management':
                deleteObs$ = this.floorService.deleteFloor(item.id);
                break;
            case 'room-type-management':
                deleteObs$ = this.roomTypeService.deleteRoomType(item.id);
                break;
            case 'amenities-management':
                deleteObs$ = this.amenityService.deleteAmenity(item.id);
                break;
            case 'room-management':
                deleteObs$ = this.roomApiService.deleteRoom(item.id);
                break;
            case 'complaints-category':
                deleteObs$ = this.complaintTypeService.deleteComplaintType(item.id);
                break;
            default:
                // Local-only data (maintenance, expenses categories)
                if (this.selectedSubItem) {
                    this.masterData[this.selectedSubItem] = this.masterData[this.selectedSubItem].filter(i => i.id !== item.id);
                    this.saveData();
                    this.updatePagedData();
                    this.cdr.markForCheck();
                }
                return;
        }

        deleteObs$.subscribe({
            next: (res: any) => {
                if (res.success) {
                    this.apiService.openSnackBar(res.message || 'Record deleted successfully', 'SUCCESS');
                    this.loadItemData(this.selectedSubItem!, true);
                } else {
                    this.apiService.openSnackBar(res.message || 'Failed to delete record', 'ERROR');
                }
                this.cdr.markForCheck();
            },
            error: (err: any) => {
                const msg = err.error?.message || err.message || 'Failed to delete record';
                this.apiService.openSnackBar(msg, 'ERROR');
                this.cdr.markForCheck();
            }
        });
    }

    onSave() {
        if (this.quickAddForm.valid && this.selectedSubItem) {
            const formVal = this.quickAddForm.getRawValue();

            if (this.selectedSubItem === 'floors-management') {
                const floorData: Floor = {
                    id: this.isEditMode && this.editingId ? this.editingId : undefined,
                    floorName: formVal.name,
                    description: formVal.description,
                    wifiSSID: formVal.wifiSSID,
                    wifiPassword: formVal.wifiPassword,
                    wifiZones: formVal.wifiZones
                };
                const floorObs = this.isEditMode ? this.floorService.updateFloor(floorData) : this.floorService.createFloor(floorData);
                floorObs.subscribe({
                    next: (res) => {
                        if (res.success) {
                            this.apiService.openSnackBar(res.message || 'Floor saved successfully', 'SUCCESS');
                            this.loadFloorsFromApi();
                            this.resetForm();
                        } else {
                            this.apiService.openSnackBar(res.message || 'Failed to save floor', 'ERROR');
                        }
                        this.cdr.markForCheck();
                    },
                    error: (err) => {
                        const msg = err.error?.message || err.message || 'An error occurred while saving floor';
                        this.apiService.openSnackBar(msg, 'ERROR');
                        this.cdr.markForCheck();
                    }
                });
                return;
            }

            if (this.selectedSubItem === 'room-type-management') {
                const rtData: RoomType = {
                    id: this.isEditMode && this.editingId ? this.editingId : undefined,
                    roomTypeName: formVal.name,
                    noOfBeds: Number(formVal.extra) || 0,
                    description: formVal.description
                };
                const rtObs = this.isEditMode ? this.roomTypeService.updateRoomType(rtData) : this.roomTypeService.createRoomType(rtData);
                rtObs.subscribe({
                    next: (res) => {
                        if (res.success) {
                            this.apiService.openSnackBar(res.message || 'Room type saved successfully', 'SUCCESS');
                            this.loadRoomTypesFromApi();
                            this.resetForm();
                        } else {
                            this.apiService.openSnackBar(res.message || 'Failed to save room type', 'ERROR');
                        }
                        this.cdr.markForCheck();
                    },
                    error: (err) => {
                        const msg = err.error?.message || err.message || 'An error occurred while saving room type';
                        this.apiService.openSnackBar(msg, 'ERROR');
                        this.cdr.markForCheck();
                    }
                });
                return;
            }

            if (this.selectedSubItem === 'amenities-management') {
                const amenityData: Amenity = {
                    id: this.isEditMode && this.editingId ? this.editingId : undefined,
                    amenityName: formVal.name,
                    description: formVal.description
                };
                const amenityObs = this.isEditMode ? this.amenityService.updateAmenity(amenityData) : this.amenityService.createAmenity(amenityData);
                amenityObs.subscribe({
                    next: (res) => {
                        if (res.success) {
                            this.apiService.openSnackBar(res.message || 'Amenity saved successfully', 'SUCCESS');
                            this.loadAmenitiesFromApi();
                            this.resetForm();
                        } else {
                            this.apiService.openSnackBar(res.message || 'Failed to save amenity', 'ERROR');
                        }
                        this.cdr.markForCheck();
                    },
                    error: (err) => {
                        const msg = err.error?.message || err.message || 'An error occurred while saving amenity';
                        this.apiService.openSnackBar(msg, 'ERROR');
                        this.cdr.markForCheck();
                    }
                });
                return;
            }

            if (this.selectedSubItem === 'complaints-category') {
                const ctData: ComplaintType = {
                    id: this.isEditMode && this.editingId ? this.editingId : undefined,
                    name: formVal.name,
                    description: formVal.description
                };
                const ctObs = this.isEditMode ? this.complaintTypeService.updateComplaintType(ctData) : this.complaintTypeService.createComplaintType(ctData);
                ctObs.subscribe({
                    next: (res) => {
                        if (res.success) {
                            this.apiService.openSnackBar(res.message || 'Complaint category saved successfully', 'SUCCESS');
                            this.loadComplaintTypesFromApi();
                            this.resetForm();
                        } else {
                            this.apiService.openSnackBar(res.message || 'Failed to save complaint category', 'ERROR');
                        }
                        this.cdr.markForCheck();
                    },
                    error: (err) => {
                        console.error('Error saving complaint category:', err);
                        this.apiService.openSnackBar('An error occurred while saving complaint category', 'ERROR');
                        this.cdr.markForCheck();
                    }
                });
                return;
            }

            if (this.selectedSubItem === 'room-management') {
                const roomData: any = {
                    floorId: formVal.floor,
                    roomTypeId: formVal.type,
                    roomNumber: formVal.roomNumber,
                    beds: Number(formVal.beds) || 0,
                    monthlyRent: Number(formVal.monthlyRent) || 0,
                    securityDeposit: Number(formVal.securityDeposit) || 0,
                    amenityIds: formVal.amenities || [],
                    description: formVal.description,
                    status: formVal.status?.toUpperCase(),
                    wifiSSID: formVal.wifiSSID,
                    wifiPassword: formVal.wifiPassword,
                    wifiZoneId: formVal.wifiZoneId
                };

                if (this.isEditMode && this.editingId) {
                    roomData.id = this.editingId;
                }

                const roomObs = this.isEditMode ? this.roomApiService.updateRoom(roomData) : this.roomApiService.createRoom(roomData);
                roomObs.subscribe({
                    next: (res) => {
                        if (res.success) {
                            this.apiService.openSnackBar(res.message || 'Room saved successfully', 'SUCCESS');
                            this.loadRoomsFromApi();
                            this.resetForm();
                        } else {
                            this.apiService.openSnackBar(res.message || 'Failed to save room', 'ERROR');
                        }
                        this.cdr.markForCheck();
                    },
                    error: (err) => {
                        console.error('Error saving room:', err);
                        this.apiService.openSnackBar('An error occurred while saving room', 'ERROR');
                        this.cdr.markForCheck();
                    }
                });
                return;
            }

            // Fallback for local storage data
            const itemData: any = {
                id: this.isEditMode && this.editingId ? this.editingId : 'ITEM_' + Date.now(),
                ...formVal
            };
            if (this.isEditMode && this.editingId) {
                const index = this.masterData[this.selectedSubItem].findIndex(i => i.id === this.editingId);
                if (index !== -1) this.masterData[this.selectedSubItem][index] = itemData;
            } else {
                this.masterData[this.selectedSubItem].push(itemData);
            }
            this.saveData();
            this.updatePagedData();
            this.resetForm();
        }
    }

    onRoomTypeChange(typeId: string) {
        const type = this.roomTypesList.find(t => t.id === typeId);
        if (type) {
            this.quickAddForm.patchValue({ beds: type.noOfBeds });
        }
    }

    onAmenityToggle(amenityId: string, selected: boolean) {
        const current = this.quickAddForm.get('amenities')?.value || [];
        if (selected) {
            this.quickAddForm.patchValue({ amenities: [...current, amenityId] });
        } else {
            this.quickAddForm.patchValue({ amenities: current.filter((a: string) => a !== amenityId) });
        }
    }

    saveData() {
        if (!this.selectedSubItem) return;
        const data = this.masterData[this.selectedSubItem];
        let detailedKey = '';
        switch (this.selectedSubItem) {
            case 'floors-management':
                detailedKey = 'floors_detailed';
                this.roomService.setFloors(data.map(i => i.name));
                break;
            case 'room-type-management':
                detailedKey = 'roomTypes_detailed';
                const rt: any[] = data.map(i => ({ name: i.name, beds: Number(i.extra) || 0 }));
                this.roomService.setRoomTypes(rt);
                break;
            case 'amenities-management':
                detailedKey = 'amenities_detailed_info';
                this.roomService.setAmenities(data.map(i => i.name));
                break;
            case 'complaints-category': detailedKey = 'complaintsMaster'; break;
            case 'beds-management': detailedKey = 'bedsMaster'; break;
            case 'maintenance-category': detailedKey = 'maintenanceCategories'; break;
            case 'expenses-category': detailedKey = 'expenseCategories'; break;
            case 'room-management': detailedKey = 'rooms_detailed_list'; break;
        }
        if (detailedKey) localStorage.setItem(detailedKey, JSON.stringify(data));
    }

    /* ------------------- Pagination Logic ------------------- */
    get totalItems(): number {
        if (['floors-management', 'room-type-management', 'amenities-management', 'complaints-category', 'room-management', 'beds-management'].includes(this.selectedSubItem!)) {
            return this.serverSideTotal;
        }
        return this.selectedSubItem ? this.masterData[this.selectedSubItem].length : 0;
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
    }

    get showingFrom(): number {
        return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min(this.currentPage * this.pageSize, this.totalItems);
    }

    get pageNumbers(): number[] {
        return Array.from({ length: this.totalPages }, (_, i) => i + 1);
    }

    onPageSizeChange(size: number): void {
        this.pageSize = +size;
        this.currentPage = 1;
        if (this.selectedSubItem === 'floors-management') {
            this.loadFloorsFromApi();
        } else if (this.selectedSubItem === 'room-type-management') {
            this.loadRoomTypesFromApi();
        } else if (this.selectedSubItem === 'amenities-management') {
            this.loadAmenitiesFromApi();
        } else if (this.selectedSubItem === 'complaints-category') {
            this.loadComplaintTypesFromApi();
        } else if (this.selectedSubItem === 'room-management') {
            this.loadRoomsFromApi();
        } else if (this.selectedSubItem === 'beds-management') {
            this.loadBedsFromApi();
        } else {
            this.updatePagedData();
        }
    }

    goToPage(page: number): void {
        if (page < 1 || page > this.totalPages) return;
        this.currentPage = page;
        if (this.selectedSubItem === 'floors-management') {
            this.loadFloorsFromApi();
        } else if (this.selectedSubItem === 'room-type-management') {
            this.loadRoomTypesFromApi();
        } else if (this.selectedSubItem === 'amenities-management') {
            this.loadAmenitiesFromApi();
        } else if (this.selectedSubItem === 'complaints-category') {
            this.loadComplaintTypesFromApi();
        } else if (this.selectedSubItem === 'room-management') {
            this.loadRoomsFromApi();
        } else if (this.selectedSubItem === 'beds-management') {
            this.loadBedsFromApi();
        } else {
            this.updatePagedData();
        }
    }

    prevPage(): void {
        this.goToPage(this.currentPage - 1);
    }

    nextPage(): void {
        this.goToPage(this.currentPage + 1);
    }

    updatePagedData(): void {
        if (!this.selectedSubItem) {
            this.pagedData = [];
            return;
        }
        if (['floors-management', 'room-type-management', 'amenities-management', 'complaints-category', 'room-management', 'beds-management'].includes(this.selectedSubItem)) {
            this.pagedData = this.masterData[this.selectedSubItem];
        } else {
            const start = (this.currentPage - 1) * this.pageSize;
            const end = start + this.pageSize;
            this.pagedData = this.masterData[this.selectedSubItem].slice(start, end);
        }
    }

    get currentSubItemIcon() {
        return this.currentSubItem?.icon || 'bi-stack';
    }

    get currentSubItemLabel(): string {
        return this.currentSubItem?.label || 'Item';
    }

    get currentSubItem(): any {
        for (const section of this.configSections) {
            const found = section.items.find(i => i.id === this.selectedSubItem);
            if (found) return found;
        }
        return null;
    }

    get displayedColumns(): string[] {
        if (this.selectedSubItem === 'room-type-management') {
            return ['name', 'extra', 'description', 'actions'];
        }
        if (this.selectedSubItem === 'room-management') {
            return ['roomNumber', 'type', 'floor', 'monthlyRent', 'status', 'actions'];
        }
        if (this.selectedSubItem === 'beds-management') {
            return ['bedNumber', 'roomNumber', 'status'];
        }
        return ['name', 'description', 'actions'];
    }
}



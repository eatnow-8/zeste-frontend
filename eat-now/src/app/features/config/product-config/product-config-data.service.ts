import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { FloorService } from '../../../shared/services/floor.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { AmenityService } from '../../../shared/services/amenity.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { RoomConfigService } from '../../../shared/services/room-config.service';
import { ApiService } from '../../../common-library/services/api.service';
import { Floor, RoomType, Amenity, ComplaintType } from '../../../common-library/model';
import { MealTypeService } from '../../../core/menu/services/meal-type.service';
import { MenuItemService, MenuItemRequest } from '../../../core/menu/services/menu-item.service';

export interface SectionPage {
    page: number;
    size: number;
    query: string;
    sort?: { sortBy?: string; sortDir?: string };
    filters?: { status?: string; roomTypeName?: string };
}

@Injectable({ providedIn: 'root' })
export class ProductConfigDataService {

    constructor(
        private floorService: FloorService,
        private roomTypeService: RoomTypeService,
        private amenityService: AmenityService,
        private roomApiService: RoomService,
        private bedsService: BedsService,
        private complaintTypeService: ComplaintTypeService,
        private roomConfigService: RoomConfigService,
        private mealTypeService: MealTypeService,
        private menuItemService: MenuItemService,
        public apiService: ApiService
    ) {}

    // ─── Loaders ──────────────────────────────────────────────────────────────

    loadFloors(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.floorService.searchFloors({ floorName: p.query, page: p.page, size: p.size })
            : this.floorService.getFloors(p.page, p.size);
    }

    loadRoomTypes(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.roomTypeService.searchRoomTypes({ roomTypeName: p.query, page: p.page, size: p.size })
            : this.roomTypeService.getAllRoomTypes(p.page, p.size);
    }

    loadAmenities(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.amenityService.searchAmenities({ amenityName: p.query, page: p.page, size: p.size })
            : this.amenityService.getAllAmenities(p.page, p.size);
    }

    loadComplaintTypes(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.complaintTypeService.searchComplaintTypes({ name: p.query, page: p.page, size: p.size })
            : this.complaintTypeService.getAllComplaintTypes(p.page, p.size);
    }

    loadRooms(p: SectionPage): Observable<any> {
        const q = p.query.trim();
        const filtered = Object.values(p.filters ?? {}).some(Boolean);
        return q || filtered
            ? this.roomApiService.searchRooms({ q, ...p.filters, page: p.page, size: p.size, ...p.sort })
            : this.roomApiService.getRooms(p.page, p.size, p.sort);
    }

    loadBeds(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.bedsService.searchBeds({ status: p.query, page: p.page, size: p.size })
            : this.bedsService.getAllBeds(p.page, p.size);
    }

    loadMealTypes(p: SectionPage): Observable<any> {
        return p.query.trim()
            ? this.mealTypeService.searchMealType({ name: p.query }, p.page, p.size)
            : this.mealTypeService.listMealType(p.page, p.size);
    }

    loadDropdowns(): { floors$: Observable<any>; roomTypes$: Observable<any>; amenities$: Observable<any> } {
        return {
            floors$:    this.floorService.getFloors(0, 100),
            roomTypes$: this.roomTypeService.getAllRoomTypes(0, 100),
            amenities$: this.amenityService.getAllAmenities(0, 100),
        };
    }

    // ─── Save ─────────────────────────────────────────────────────────────────

    saveFloor(data: Floor, isEdit: boolean): Observable<any> {
        return isEdit ? this.floorService.updateFloor(data) : this.floorService.createFloor(data);
    }

    saveRoomType(data: RoomType, isEdit: boolean): Observable<any> {
        return isEdit ? this.roomTypeService.updateRoomType(data) : this.roomTypeService.createRoomType(data);
    }

    saveAmenity(data: Amenity, isEdit: boolean): Observable<any> {
        return isEdit ? this.amenityService.updateAmenity(data) : this.amenityService.createAmenity(data);
    }

    saveComplaintType(data: ComplaintType, isEdit: boolean): Observable<any> {
        return isEdit ? this.complaintTypeService.updateComplaintType(data) : this.complaintTypeService.createComplaintType(data);
    }

    /** null = could not tell. */
    roomHasResident(roomId: string): Observable<boolean | null> {
        return this.bedsService.searchBeds({ roomId, page: 0, size: 100 }).pipe(
            map(res => res?.success
                ? !!res.data?.records?.some((b: { status?: string }) => b.status?.toUpperCase() === 'OCCUPIED')
                : null)
        );
    }

    saveRoom(data: any, isEdit: boolean): Observable<any> {
        return isEdit ? this.roomApiService.updateRoom(data) : this.roomApiService.createRoom(data);
    }

    saveMealType(data: any, isEdit: boolean): Observable<any> {
        return isEdit ? this.mealTypeService.updateMealType(data) : this.mealTypeService.saveMealType(data);
    }

    loadMenuItems(p: SectionPage): Observable<any> {
        return this.menuItemService.listMenuItem(p.page, p.size, p.query);
    }

    saveMenuItem(data: MenuItemRequest, isEdit: boolean): Observable<any> {
        return isEdit ? this.menuItemService.updateMenuItem(data) : this.menuItemService.saveMenuItem(data);
    }

    // ─── Delete ───────────────────────────────────────────────────────────────

    /**
     * zestecore has no delete endpoint for floors, room types, amenities, rooms or complaint
     * types, so those sections offer no delete action. Only local-cache sections can delete.
     */
    private static readonly NO_SERVER_DELETE = [
        'floors-management', 'room-type-management', 'amenities-management', 'room-management', 'complaints-category'
    ];

    canDelete(sectionId: string | null | undefined): boolean {
        return !!sectionId && !ProductConfigDataService.NO_SERVER_DELETE.includes(sectionId);
    }

    /** Returns null for local-only sections (delete from the cache only). */
    deleteBySection(sectionId: string, itemId: string): Observable<any> | null {
        return null;
    }

    // ─── Local-cache helpers ──────────────────────────────────────────────────

    persistToCache(sectionId: string, data: any[]): void {
        const keyMap: Record<string, string> = {
            'floors-management':    'floors_detailed',
            'room-type-management': 'roomTypes_detailed',
            'amenities-management': 'amenities_detailed_info',
            'complaints-category':  'complaintsMaster',
            'beds-management':      'bedsMaster',
            'maintenance-category': 'maintenanceCategories',
            'expenses-category':    'expenseCategories',
            'room-management':      'rooms_detailed_list',
            'meal-type-management': 'mealTypes_detailed'
        };
        const key = keyMap[sectionId];
        if (key) localStorage.setItem(key, JSON.stringify(data));

        if (sectionId === 'floors-management')
            this.roomConfigService.setFloors(data.map(i => i.name));
        if (sectionId === 'room-type-management')
            this.roomConfigService.setRoomTypes(data.map(i => ({ name: i.name, beds: Number(i.extra) || 0 })));
        if (sectionId === 'amenities-management')
            this.roomConfigService.setAmenities(data.map(i => i.name));
    }

    loadFromCache(key: string): any[] {
        try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
    }
}

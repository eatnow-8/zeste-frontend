import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { RoomType } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

/**
 * Room Type Service
 * Handles API integrations for room type management (Create, Update, Get All, Search)
 * 
 * Security:
 * - Uses ApiService which injects Bearer token from sessionStorage
 * - Follows requestObject standard for all payloads
 */
@Injectable({
    providedIn: 'root'
})
export class RoomTypeService {
    private roomTypesCache$: Observable<any> | null = null;

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Returns all room types for dropdown use.
     * Result is cached for the lifetime of the service (session-scoped).
     * Call clearRoomTypesCache() after any create/update/delete.
     */
    getAllRoomTypesForDropdown(): Observable<any> {
        if (!this.roomTypesCache$) {
            const payload = {
                preference: this.preferenceService.getPreferenceValue(),
                requestObject: { page: 0, size: 200 }
            };
            this.roomTypesCache$ = this.apiService
                .doPost(APIPath.ROOM_TYPE_GET_ALL, payload)
                .pipe(shareReplay(1));
        }
        return this.roomTypesCache$;
    }

    /** Clears the cached room types. Call after any mutation. */
    clearRoomTypesCache(): void {
        this.roomTypesCache$ = null;
    }

    /**
     * Create a new room type
     * @param roomType - Room type data (name, beds, description)
     * @returns Observable of API response
     */
    createRoomType(roomType: RoomType): Observable<any> {
        const payload = {
            requestObject: {
                roomTypeName: roomType.roomTypeName,
                noOfBeds: roomType.noOfBeds,
                description: roomType.description
            }
        };
        return this.apiService.doPost(APIPath.ROOM_TYPE_CREATE, payload);
    }

    /**
     * Update an existing room type
     * @param roomType - Room type data with ID and updated fields
     * @returns Observable of API response
     */
    updateRoomType(roomType: RoomType): Observable<any> {
        const payload = {
            requestObject: {
                id: roomType.id,
                roomTypeName: roomType.roomTypeName,
                noOfBeds: roomType.noOfBeds,
                description: roomType.description
            }
        };
        return this.apiService.doPost(APIPath.ROOM_TYPE_UPDATE, payload);
    }

    /**
     * Fetch all room types with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getAllRoomTypes(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.ROOM_TYPE_GET_ALL, payload);
    }

    /**
     * Search and Filter room types
     * @param criteria - Search criteria (roomTypeName, noOfBeds, page, size)
     * @returns Observable of API response
     */
    searchRoomTypes(criteria: { roomTypeName?: string, noOfBeds?: number, page: number, size: number }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.ROOM_TYPE_SEARCH, payload);
    }

    /**
     * Delete a room type by ID
     * @param id Room type ID
     * @returns Observable of API response
     */
    deleteRoomType(id: string): Observable<any> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost(APIPath.ROOM_TYPE_DELETE, payload);
    }
}

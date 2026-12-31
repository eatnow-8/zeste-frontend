import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Room } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

/**
 * Room Service
 * Handles API integrations for room management (Create, Update, Get All, Search)
 * 
 * Security:
 * - Uses ApiService which injects Bearer token from sessionStorage
 * - Follows requestObject standard for all payloads
 */
@Injectable({
    providedIn: 'root'
})
export class RoomService {
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Create a new room
     * @param room - Room data
     * @returns Observable of API response
     */
    createRoom(room: Room): Observable<any> {
        const payload = {
            requestObject: {
                floorId: room.floorId,
                roomTypeId: room.roomTypeId,
                roomNumber: room.roomNumber,
                beds: room.beds,
                monthlyRent: room.monthlyRent,
                securityDeposit: room.securityDeposit,
                dailyRent: room.dailyRent,
                amenityIds: room.amenityIds,
                description: room.description,
                secretkeys: room.secretkeys && Object.keys(room.secretkeys).length ? room.secretkeys : undefined
            }
        };
        return this.apiService.doPost(APIPath.ROOM_CREATE, payload);
    }

    /**
     * Update an existing room
     * @param room - Room data with ID and updated fields
     * @returns Observable of API response
     */
    updateRoom(room: Partial<Room> & { id: string }): Observable<any> {
        const payload = {
            // zestecore update only honours beds, status, monthlyRent, securityDeposit, description
            // and secretkeys; floor, room type, room number and amenities cannot be changed.
            requestObject: {
                id: room.id,
                updatedAt: room.updatedAt,
                beds: room.beds,
                status: room.status,
                monthlyRent: room.monthlyRent,
                securityDeposit: room.securityDeposit,
                clearSecurityDeposit: room.securityDeposit === 0,
                dailyRent: room.dailyRent,
                description: room.description,
                secretkeys: room.secretkeys && Object.keys(room.secretkeys).length ? room.secretkeys : undefined
            }
        };
        return this.apiService.doPost(APIPath.ROOM_UPDATE, payload);
    }

    /**
     * Fetch all rooms with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getRooms(page: number, size: number, sort: { sortBy?: string; sortDir?: string } = {}): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size,
                ...sort
            }
        };
        return this.apiService.doPost(APIPath.ROOM_GET_ALL, payload);
    }

    /**
     * Search and Filter rooms
     * @param criteria - Search criteria (roomNumber, floorName, roomTypeName, status, page, size)
     * @returns Observable of API response
     */
    searchRooms(criteria: { q?: string, roomNumber?: string, floorName?: string, roomTypeName?: string, status?: string, page: number, size: number, sortBy?: string, sortDir?: string }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.ROOM_SEARCH, payload);
    }

    // No delete: zestecore has no /rooms/delete endpoint.
}

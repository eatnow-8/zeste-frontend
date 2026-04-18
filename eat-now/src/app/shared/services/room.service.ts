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
                amenityIds: room.amenityIds,
                description: room.description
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
            requestObject: {
                id: room.id,
                floorId: room.floorId,
                roomTypeId: room.roomTypeId,
                roomNumber: room.roomNumber,
                beds: room.beds,
                monthlyRent: room.monthlyRent,
                securityDeposit: room.securityDeposit,
                amenityIds: room.amenityIds,
                description: room.description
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
    getRooms(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.ROOM_GET_ALL, payload);
    }

    /**
     * Search and Filter rooms
     * @param criteria - Search criteria (roomNumber, floorName, roomTypeName, status, page, size)
     * @returns Observable of API response
     */
    searchRooms(criteria: { roomNumber?: string, floorName?: string, roomTypeName?: string, status?: string, page: number, size: number }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.ROOM_SEARCH, payload);
    }

    /**
     * Delete a room by ID
     * @param id Room ID
     * @returns Observable of API response
     */
    deleteRoom(id: string): Observable<any> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost(APIPath.ROOM_DELETE, payload);
    }
}

import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Floor } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

@Injectable({
    providedIn: 'root'
})
export class FloorService {
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Create a new floor
     * @param floor Floor data
     * @returns Observable of the response
     */
    createFloor(floor: Floor): Observable<any> {
        const payload = {
            requestObject: {
                floorName: floor.floorName,
                description: floor.description,
                wifiSSID: floor.wifiSSID,
                wifiPassword: floor.wifiPassword,
                wifiZones: floor.wifiZones
            }
        };
        return this.apiService.doPost(APIPath.CREATE_FLOOR, payload);
    }

    /**
     * Update an existing floor
     * @param floor Floor data with ID
     * @returns Observable of the response
     */
    updateFloor(floor: Floor): Observable<any> {
        const payload = {
            requestObject: {
                id: floor.id,
                floorName: floor.floorName,
                description: floor.description,
                wifiSSID: floor.wifiSSID,
                wifiPassword: floor.wifiPassword,
                wifiZones: floor.wifiZones
            }
        };
        return this.apiService.doPost(APIPath.UPDATE_FLOOR, payload);
    }

    /**
     * Fetch all floors with pagination
     * @param page Page number (0-indexed)
     * @param size Number of records per page
     * @returns Observable of the response containing records and metadata
     */
    getFloors(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.GETALL_FLOOR, payload);
    }

    /**
     * Search floors
     * @param criteria Search criteria
     * @returns Observable of the response
     */
    searchFloors(criteria: { floorName?: string, page: number, size: number }): Observable<any> {
        const payload = {
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.SEARCH_FLOOR, payload);
    }
}

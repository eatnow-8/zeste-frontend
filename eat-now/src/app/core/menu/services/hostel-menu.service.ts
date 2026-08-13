import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { PreferenceService } from '../../../common-library/services/preference.service';

export type MenuType = 'WEEKLY' | 'DATE';
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface HostelMenuRequest {
    id?: string;
    menuType: MenuType;
    dayOfWeek?: DayOfWeek;
    menuDate?: string; // YYYY-MM-DD
    mealTypeId: string;
    fromTime: string; // HH:mm
    tillTime: string; // HH:mm
    itemIds: string[];
    active?: boolean;
}

@Injectable({
    providedIn: 'root'
})
export class HostelMenuService {

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Save a new hostel menu (Weekly or Date based)
     * @param menu HostelMenu data
     */
    saveMenu(menu: HostelMenuRequest): Observable<any> {
        const request = { requestObject: menu };
        return this.apiService.doPost(APIPath.HOSTEL_MENU_SAVE, request);
    }

    /**
     * List all hostel menus with pagination
     * @param page Page number
     * @param size Page size
     */
    listMenu(page: number, size: number, silent = false): Observable<any> {
        const request = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.HOSTEL_MENU_LIST, request, silent);
    }

    /**
     * Update an existing hostel menu
     * @param menu Partial HostelMenu data with ID
     */
    updateMenu(menu: Partial<HostelMenuRequest>): Observable<any> {
        const request = { requestObject: menu };
        return this.apiService.doPost(APIPath.HOSTEL_MENU_UPDATE, request);
    }

    /**
     * Search menus with filters
     * @param filters Search filters (menuType, mealTypeId, etc.)
     * @param page Page number
     * @param size Page size
     */
    searchMenu(filters: any, page: number, size: number): Observable<any> {
        const request = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                filters,
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.HOSTEL_MENU_SEARCH, request);
    }

    /**
     * Inquiry details of a specific menu
     * @param id Menu ID
     */
    inquiryMenu(id: string): Observable<any> {
        const request = { requestObject: { id } };
        return this.apiService.doPost(APIPath.HOSTEL_MENU_INQUIRY, request);
    }
}

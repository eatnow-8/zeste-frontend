import { Injectable } from '@angular/core';
import { EMPTY, Observable } from 'rxjs';
import { expand, reduce } from 'rxjs/operators';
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
    recurrence?: 'ONE_TIME' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
    validTill?: string | null; // YYYY-MM-DD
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

    /** Every active menu: the planner and the tenant screens resolve dates from the whole set. */
    listAllMenus(silent = false): Observable<any> {
        const size = 500; // server maximum
        const page = (n: number) => this.listMenu(n, size, silent);
        return page(0).pipe(
            expand((res: any) => res?.success && (res.data.page + 1) * size < res.data.totalCount
                ? page(res.data.page + 1) : EMPTY),
            reduce((all: any, res: any) => all
                ? { ...res, data: { ...res.data, records: [...all.data.records, ...res.data.records] } }
                : res, null)
        );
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

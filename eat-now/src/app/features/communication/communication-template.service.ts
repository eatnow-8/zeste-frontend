import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { PreferenceService } from '../../common-library/services/preference.service';

@Injectable({
    providedIn: 'root'
})
export class CommunicationTemplateService {
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    getAllCommunication(search?: string): Observable<any> {
        console.log('Communication Service: Calling getAllCommunication with search:', search);
        const query = search?.trim();
        const requestObject: any = {
            page: 0,
            size: 100
        };

        if (query) {
            requestObject.search = query;
        }

        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject
        };
        return this.apiService.doPost(APIPath.GETALL_COMMUNICATION, payload);
    }

    saveCommunication(template: any): Observable<any> {
        return this.apiService.doPost(APIPath.SAVE_COMMUNICATION, { ...template });
    }

    inquiryCommunication(id: string): Observable<any> {
        return this.apiService.doPost(APIPath.INQUIRY_COMMUNICATION, { requestObject: { id } });
    }

    deleteCommunication(id: string): Observable<any> {
        return this.apiService.doPost(APIPath.DELETE_COMMUNICATION, { requestObject: { id } });
    }

    sendTest(id: string, recipient: string): Observable<any> {
        return this.apiService.doPost(APIPath.SEND_TEST_COMMUNICATION, {
            requestObject: { id, recipient }
        });
    }
}

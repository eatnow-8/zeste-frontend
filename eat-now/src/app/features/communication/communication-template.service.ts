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

    getAllCommunication(): Observable<any> {
        console.log('Communication Service: Calling getAllCommunication...');
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { page: 0, size: 100 }
        };
        return this.apiService.doPost(APIPath.GETALL_COMMUNICATION, payload);
    }

    saveCommunication(template: any): Observable<any> {
        return this.apiService.doPost(APIPath.SAVE_COMMUNICATION, { ...template });
    }

    inquiryCommunication(id: string): Observable<any> {
        const payload = {
            requestObject: { id }
        };
        return this.apiService.doPost(APIPath.INQUIRY_COMMUNICATION, payload);
    }
}

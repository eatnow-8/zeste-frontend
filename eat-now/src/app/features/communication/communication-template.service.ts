import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';

@Injectable({
    providedIn: 'root'
})
export class CommunicationTemplateService {

    private clientId = 'zeste07as';

    constructor(
        private apiService: ApiService,
        private http: HttpClient
    ) { }

    private getAuthHeaders(): HttpHeaders {
        let token = sessionStorage.getItem('zeste_access_token');
        let headers = new HttpHeaders({
            'Content-Type': 'application/json',
            'clientId': this.clientId
        });
        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }
        return headers;
    }

    getAllTemplates(page: number = 0, size: number = 10): Observable<any> {
        const url = this.apiService.getBaseURL() + APIPath.COMMUNICATION_TEMPLATE_GET_ALL;
        const payload = {
            requestObject: {
                page: page,
                size: size
            }
        };
        return this.http.post(url, payload, { headers: this.getAuthHeaders() });
    }

    saveTemplate(template: any): Observable<any> {
        const url = this.apiService.getBaseURL() + APIPath.COMMUNICATION_TEMPLATE_SAVE;
        const payload = { ...template, clientId: this.clientId };
        return this.http.post(url, payload, { headers: this.getAuthHeaders() });
    }
}

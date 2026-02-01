import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Bed } from '../../common-library/model';

@Injectable({
  providedIn: 'root'
})
export class BedsService {

  constructor(private apiService: ApiService) { }

  getAllBeds(page: number, size: number): Observable<any> {
    const payload = {
      requestObject: {
        page,
        size
      }
    };
    return this.apiService.doPost(APIPath.BED_GET_ALL, payload);
  }

  updateBed(bed: Partial<Bed> & { id: string }): Observable<any> {
    const payload = {
      requestObject: bed
    };
    return this.apiService.doPost(APIPath.BED_UPDATE, payload);
  }

  searchBeds(criteria: { roomId?: string, status?: string, page: number, size: number }): Observable<any> {
    const payload = {
      requestObject: criteria
    };
    return this.apiService.doPost(APIPath.BED_SEARCH, payload);
  }
}

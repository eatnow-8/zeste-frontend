import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Bed } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

@Injectable({
  providedIn: 'root'
})
export class BedsService {
  private bedsCache$: Observable<any> | null = null;

  constructor(
    private apiService: ApiService,
    private preferenceService: PreferenceService
  ) { }

  /**
   * Returns all beds for dropdown use.
   * Result is cached for the lifetime of the service (session-scoped).
   * Call clearBedsCache() after any create/update/delete.
   */
  getAllBedsForDropdown(): Observable<any> {
    if (!this.bedsCache$) {
      const payload = {
        preference: this.preferenceService.getPreferenceValue(),
        requestObject: { page: 0, size: 200 }
      };
      this.bedsCache$ = this.apiService
        .doPost(APIPath.BED_GET_ALL, payload)
        .pipe(shareReplay(1));
    }
    return this.bedsCache$;
  }

  /** Clears the cached beds. Call after any mutation. */
  clearBedsCache(): void {
    this.bedsCache$ = null;
  }

  getAllBeds(page: number, size: number): Observable<any> {
    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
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
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: criteria
    };
    return this.apiService.doPost(APIPath.BED_SEARCH, payload);
  }
}

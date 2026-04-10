import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * LocaldataService
 *
 * Loads static reference data (enums, lookup tables) from local JSON assets.
 * Lives in common-library because it is a low-level infrastructure service
 * used across multiple feature modules with no feature-specific dependencies.
 */
@Injectable({
  providedIn: 'root'
})
export class LocaldataService {

  private readonly dbEnumUrl = './assets/db.json';

  constructor(private http: HttpClient) {}

  getDBEnum(): Observable<any[]> {
    return this.http.get<any[]>(this.dbEnumUrl);
  }
}

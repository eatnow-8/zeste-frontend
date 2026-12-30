import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class HostelService {


  constructor(private http: HttpClient) {}

  // submitOnboarding(formData: FormData): Observable<any> {
  //   return this.http.post(`${this.apiUrl}/hostel/onboarding/submit`, formData);
  // }

  // getOnboardingStatus(id: string): Observable<any> {
  //   return this.http.get(`${this.apiUrl}/hostel/onboarding/status/${id}`);
  // }

  
}


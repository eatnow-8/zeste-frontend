import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';

export interface StaffMember {
  id?: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  aadharNumber: string;
  profilePhotoUrl?: string;
  mobileNumber: string;
  email?: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  role: string;
  shiftType: 'DAY' | 'NIGHT';
  salary: number;
  paymentType?: string;
  active?: boolean | null;
  emailVerified?: boolean;
  hostelName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  currentStreet: string;
  currentCity: string;
  currentPincode: string;
  permanentStreet: string;
  permanentCity: string;
  permanentPincode: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffListResponse {
  records: StaffMember[];
  totalCount: number;
  page: number;
  size: number;
}

@Injectable({
  providedIn: 'root'
})
export class StaffService {
  constructor(private apiService: ApiService) {}

  createStaff(staff: StaffMember): Observable<any> {
    const payload = {
      requestObject: staff
    };
    return this.apiService.doPost(APIPath.STAFF_CREATE, payload);
  }

  updateStaff(staff: Partial<StaffMember> & { id: string }): Observable<any> {
    const payload = {
      requestObject: staff
    };
    return this.apiService.doPost(APIPath.STAFF_UPDATE, payload);
  }

  getAllStaff(page: number = 0, size: number = 10, preference: string = 'YOURS'): Observable<any> {
    const payload = {
      preference: preference,
      requestObject: {
        page: page,
        size: size
      }
    };
    return this.apiService.doPost(APIPath.STAFF_GET_ALL, payload);
  }

  searchStaff(filters: any, page: number = 0, size: number = 10, preference: string = 'YOURS'): Observable<any> {
    const payload = {
      preference: preference,
      requestObject: {
        filters: filters,
        page: page,
        size: size
      }
    };
    return this.apiService.doPost(APIPath.STAFF_SEARCH, payload);
  }

  getStaffById(id: string): Observable<any> {
    const payload = {
      requestObject: {
        id: id
      }
    };
    return this.apiService.doPost(APIPath.STAFF_INQUIRY, payload);
  }

  sendOtp(email: string, purpose: string = 'STAFF_EMAIL_VERIFY'): Observable<any> {
    const payload = {
      requestObject: {
        email: email,
        purpose: purpose
      }
    };
    return this.apiService.doPost(APIPath.OTP_SEND, payload);
  }

  validateOtp(email: string, otp: string, purpose: string = 'STAFF_EMAIL_VERIFY'): Observable<any> {
    const payload = {
      requestObject: {
        email: email,
        purpose: purpose,
        otp: otp
      }
    };
    return this.apiService.doPost(APIPath.OTP_VALIDATE, payload);
  }
}

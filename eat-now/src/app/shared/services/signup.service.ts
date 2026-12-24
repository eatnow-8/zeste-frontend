import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

import { APIPath } from '../../common-library/api-enum';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { ApiService } from '../../common-library/services/api.service';

/** A hostel owner registering on their own: these calls need no login. */
@Injectable({ providedIn: 'root' })
export class SignupService {
  private readonly api = inject(ApiService);
  /** Proof that the email was verified; the server asks for it on submit. */
  private token = '';

  sendOtp(email: string): Observable<ApiResponse<unknown>> {
    return this.api.doPost(APIPath.SIGNUP_OTP_SEND, { requestObject: { email } });
  }

  validateOtp(email: string, otp: string): Observable<ApiResponse<{ token: string }>> {
    return this.api.doPost<ApiResponse<{ token: string }>>(APIPath.SIGNUP_OTP_VERIFY, { requestObject: { email, otp } })
      .pipe(tap(res => this.token = res.data?.token ?? ''));
  }

  apply(details: object): Observable<ApiResponse<unknown>> {
    return this.api.doPost(APIPath.SIGNUP_APPLY, { requestObject: { ...details, token: this.token } });
  }

  acknowledgement<T>(): Observable<ApiResponse<T>> {
    return this.api.doPost<ApiResponse<T>>(APIPath.SIGNUP_ACKNOWLEDGEMENT, { requestObject: {} });
  }
}

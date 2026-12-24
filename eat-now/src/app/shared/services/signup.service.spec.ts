import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { SignupService } from './signup.service';

describe('SignupService', () => {
  it('sends the token of the verified email with the application', () => {
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['doPost']);
    api.doPost.and.returnValue(of({ success: true, data: { token: 'tok' } }));
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    const service = TestBed.inject(SignupService);

    service.validateOtp('a@b.in', '123456').subscribe();
    service.apply({ hostelName: 'Asha PG' }).subscribe();

    expect(api.doPost).toHaveBeenCalledWith(APIPath.SIGNUP_APPLY,
      { requestObject: { hostelName: 'Asha PG', token: 'tok' } });
  });
});

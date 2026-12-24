import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { HostelApplication, HostelApplicationsComponent } from './hostel-applications.component';

describe('HostelApplicationsComponent', () => {
  const application: HostelApplication = {
    id: 'a1', email: 'a@b.in', status: 'PENDING', submittedAt: '2026-12-24T10:00:00',
    details: { hostelName: 'Asha PG', paymentGatewayEnabled: false }
  };
  let api: jasmine.SpyObj<ApiService>;
  let confirm: jasmine.SpyObj<ConfirmService>;

  function create(): HostelApplicationsComponent {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['doPost']);
    api.doPost.and.returnValue(of({ success: true, data: [application] }));
    confirm = jasmine.createSpyObj<ConfirmService>('ConfirmService', ['confirm']);
    TestBed.configureTestingModule({
      imports: [HostelApplicationsComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ConfirmService, useValue: confirm },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) }
      ]
    });
    const fixture = TestBed.createComponent(HostelApplicationsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('lists what is waiting and shows missing values as a dash', () => {
    const component = create();
    expect(component.items.length).toBe(1);
    expect(component.value(application, 'paymentGatewayEnabled')).toBe('No');
    expect(component.value(application, 'foodLicenseFssai')).toBe('-');
  });

  it('approves only after the confirmation', () => {
    const component = create();
    confirm.confirm.and.returnValue(of(false));
    component.approve(application);
    expect(api.doPost.calls.allArgs().some(a => a[0] === APIPath.APPLICATIONS_APPROVE)).toBeFalse();

    confirm.confirm.and.returnValue(of(true));
    component.approve(application);
    expect(api.doPost).toHaveBeenCalledWith(APIPath.APPLICATIONS_APPROVE, { requestObject: { id: 'a1' } });
  });

  it('does not reject without a reason', () => {
    const component = create();
    component.startReject(application);
    component.reject(application);
    expect(api.doPost).toHaveBeenCalledTimes(1);

    component.reason = ' Address proof missing ';
    component.reject(application);
    expect(api.doPost).toHaveBeenCalledWith(APIPath.APPLICATIONS_REJECT,
      { requestObject: { id: 'a1', reason: 'Address proof missing' } });
  });
});

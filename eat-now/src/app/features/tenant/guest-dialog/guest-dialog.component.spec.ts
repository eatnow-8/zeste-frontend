import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { GuestDialogComponent } from './guest-dialog.component';
import { LoginService } from '../../../auth/login.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { StayService } from '../../../shared/services/stay.service';

describe('GuestDialogComponent', () => {
  let stay: jasmine.SpyObj<StayService>;
  let payments: jasmine.SpyObj<PaymentService>;
  let api: jasmine.SpyObj<ApiService>;
  let cmp: GuestDialogComponent;

  const guest = { fullName: ' Ravi ', phone: '9000000000', gender: 'MALE', idProofNumber: 'X1', days: 3 };

  beforeEach(() => {
    stay = jasmine.createSpyObj('StayService', ['guestCheckIn', 'requestCheckout']);
    stay.guestCheckIn.and.returnValue(of({ success: true, data: { ledgerId: 'l1', amount: 600 } } as any));
    payments = jasmine.createSpyObj('PaymentService', ['recordOfflinePayment']);
    payments.recordOfflinePayment.and.returnValue(of({ success: true } as any));
    api = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    TestBed.configureTestingModule({
      imports: [GuestDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: StayService, useValue: stay },
        { provide: PaymentService, useValue: payments },
        { provide: ApiService, useValue: api },
        { provide: LoginService, useValue: { hasPermission: () => true } },
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: { mode: 'CHECKIN', bed: { bedId: 'b1', nightlyRate: 200 } } }
      ]
    });
    cmp = TestBed.createComponent(GuestDialogComponent).componentInstance;
    cmp.form.patchValue(guest);
  });

  it('shows days times the daily price, then checks in and records that payment', () => {
    expect(cmp.amount).toBe(600);
    cmp.save();
    expect(stay.guestCheckIn.calls.mostRecent().args[0].fullName).toBe('Ravi');
    expect(payments.recordOfflinePayment).toHaveBeenCalledWith('l1', 600, 'CASH', undefined);
  });

  it('asks for a reference before anything is saved when not paid in cash', () => {
    cmp.form.patchValue({ paymentChannel: 'UPI' });
    cmp.save();
    expect(stay.guestCheckIn).not.toHaveBeenCalled();
  });

  it('keeps the check-in and says so when the payment fails', () => {
    payments.recordOfflinePayment.and.returnValue(throwError(() => new Error('x')));
    cmp.save();
    expect(api.openSnackBar.calls.mostRecent().args[0]).toContain('still to be recorded');
  });
});

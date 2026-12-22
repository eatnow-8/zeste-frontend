import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ReserveBedDialogComponent } from './reserve-bed-dialog.component';
import { StayService } from '../../../shared/services/stay.service';
import { ApiService } from '../../../common-library/services/api.service';

describe('ReserveBedDialogComponent', () => {
  let stay: jasmine.SpyObj<StayService>;
  let ref: jasmine.SpyObj<MatDialogRef<ReserveBedDialogComponent>>;
  let cmp: ReserveBedDialogComponent;

  const valid = { fullName: ' Asha ', phone: '9876543210', email: '', advanceAmount: 0 };

  beforeEach(() => {
    stay = jasmine.createSpyObj('StayService', ['reserve']);
    stay.reserve.and.returnValue(of({ success: true } as any));
    ref = jasmine.createSpyObj('MatDialogRef', ['close']);
    TestBed.configureTestingModule({
      imports: [ReserveBedDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: StayService, useValue: stay },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: MatDialogRef, useValue: ref },
        { provide: MAT_DIALOG_DATA, useValue: { bed: { bedId: 'b1', availableFrom: '2027-01-10' } } }
      ]
    });
    cmp = TestBed.createComponent(ReserveBedDialogComponent).componentInstance;
  });

  it('starts on the bed\'s free date', () => {
    expect(cmp.form.value.reservedFrom?.getDate()).toBe(10);
  });

  it('does not call the API and marks fields touched when required fields are empty', () => {
    cmp.save();
    expect(stay.reserve).not.toHaveBeenCalled();
    expect(cmp.form.controls.fullName.touched).toBeTrue();
  });

  it('rejects bad phone numbers, bad emails and negative advances', () => {
    cmp.form.patchValue({ ...valid, phone: 'abc' });
    expect(cmp.form.controls.phone.invalid).toBeTrue();
    cmp.form.patchValue({ ...valid, phone: '123' });
    expect(cmp.form.controls.phone.invalid).toBeTrue();
    cmp.form.patchValue({ ...valid, email: 'not-an-email' });
    expect(cmp.form.controls.email.invalid).toBeTrue();
    cmp.form.patchValue({ ...valid, advanceAmount: -1 });
    expect(cmp.form.controls.advanceAmount.invalid).toBeTrue();
  });

  it('trims input, drops empty optionals and omits the pay mode when there is no advance', () => {
    cmp.form.patchValue(valid);
    cmp.save();
    const body = stay.reserve.calls.mostRecent().args[0];
    expect(body.fullName).toBe('Asha');
    expect(body.email).toBeUndefined();
    expect(body.holdUntil).toBeUndefined();
    expect(body.advanceMode).toBeUndefined();
    expect(body.reservedFrom).toBe('2027-01-10');
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('sends the pay mode when an advance is paid', () => {
    cmp.form.patchValue({ ...valid, advanceAmount: 500, advanceMode: 'UPI' });
    cmp.save();
    expect(stay.reserve.calls.mostRecent().args[0].advanceMode).toBe('UPI');
  });

  it('ignores a second save while one is in flight', () => {
    cmp.saving = true;
    cmp.form.patchValue(valid);
    cmp.save();
    expect(stay.reserve).not.toHaveBeenCalled();
  });
});

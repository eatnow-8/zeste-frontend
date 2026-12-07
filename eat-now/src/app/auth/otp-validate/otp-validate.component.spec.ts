import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';

import { OtpValidateComponent } from './otp-validate.component';
import { EncryptionService } from '../../shared/services/encryption.service';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';

describe('OtpValidateComponent', () => {
  let component: OtpValidateComponent;
  let fixture: ComponentFixture<OtpValidateComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let encryptServiceSpy: jasmine.SpyObj<EncryptionService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    encryptServiceSpy = jasmine.createSpyObj('EncryptionService', ['encrypt', 'decrypt']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost', 'openSnackBar']);

    spyOn(localStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'email') return 'test@example.com';
      return null;
    });
    spyOn(localStorage, 'removeItem').and.stub();

    await TestBed.configureTestingModule({
      declarations: [OtpValidateComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: EncryptionService, useValue: encryptServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(OtpValidateComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    // Clear any running intervals to avoid bleed between tests
    component.clearTimer();
    clearInterval(component.interval);
  });

  // ─── Creation ────────────────────────────────────────────────────────────────

  it('should create the component', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ────────────────────────────────────────────────────────────────

  it('should load email from localStorage on init', fakeAsync(() => {
    fixture.detectChanges();
    expect(component.email).toBe('test@example.com');
    discardPeriodicTasks();
  }));

  it('should use empty string when email is not in localStorage', fakeAsync(() => {
    (localStorage.getItem as jasmine.Spy).and.returnValue(null);
    fixture.detectChanges();
    expect(component.email).toBe('');
    discardPeriodicTasks();
  }));

  it('should start exactly one countdown timer on init', fakeAsync(() => {
    fixture.detectChanges();
    expect(component.interval).toBeTruthy();
    expect(component.intervalId).toBeFalsy();
    discardPeriodicTasks();
  }));

  it('should count down one second per tick', fakeAsync(() => {
    fixture.detectChanges();
    tick(3000);
    expect(component.seconds).toBe(57);
    discardPeriodicTasks();
  }));

  // ─── Initial state ────────────────────────────────────────────────────────────

  it('should initialize seconds to 60', fakeAsync(() => {
    fixture.detectChanges();
    expect(component.seconds).toBe(60);
    discardPeriodicTasks();
  }));

  it('should initialize formattedTime as a non-empty string after init', fakeAsync(() => {
    fixture.detectChanges();
    expect(typeof component.formattedTime).toBe('string');
    expect(component.formattedTime.length).toBeGreaterThan(0);
    discardPeriodicTasks();
  }));

  it('should initialize show as falsy', fakeAsync(() => {
    fixture.detectChanges();
    expect(component.show).toBeFalsy();
    discardPeriodicTasks();
  }));

  // ─── movetoNext ──────────────────────────────────────────────────────────────

  it('movetoNext should allow numeric key input', fakeAsync(() => {
    fixture.detectChanges();
    const event = { key: '5', preventDefault: jasmine.createSpy('preventDefault') };
    component.movetoNext(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('movetoNext should prevent non-numeric key input', fakeAsync(() => {
    fixture.detectChanges();
    const event = { key: 'a', preventDefault: jasmine.createSpy('preventDefault') };
    component.movetoNext(event);
    expect(event.preventDefault).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('movetoNext should prevent special character input', fakeAsync(() => {
    fixture.detectChanges();
    const event = { key: '@', preventDefault: jasmine.createSpy('preventDefault') };
    component.movetoNext(event);
    expect(event.preventDefault).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  // ─── move (focus management) ──────────────────────────────────────────────────

  it('move should focus next element when current field is filled to maxlength', fakeAsync(() => {
    fixture.detectChanges();
    const currentEl = { value: '5', getAttribute: () => '1' };
    const nextEl = { focus: jasmine.createSpy('focus') };
    component.move({} as any, '', currentEl, nextEl);
    expect(nextEl.focus).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('move should not focus next element when current field is not filled', fakeAsync(() => {
    fixture.detectChanges();
    const currentEl = { value: '', getAttribute: () => '1' };
    const nextEl = { focus: jasmine.createSpy('focus') };
    component.move({} as any, '', currentEl, nextEl);
    expect(nextEl.focus).not.toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('move should focus previous element on Backspace key', fakeAsync(() => {
    fixture.detectChanges();
    const currentEl = { value: '', getAttribute: () => '1' };
    const prevEl = { focus: jasmine.createSpy('focus') };
    component.move({ key: 'Backspace' } as any, prevEl, currentEl, '');
    expect(prevEl.focus).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('move should not focus previous element when prev is empty string', fakeAsync(() => {
    fixture.detectChanges();
    const currentEl = { value: '', getAttribute: () => '1' };
    component.move({ key: 'Backspace' } as any, '', currentEl, '');
    // No error expected — guard `if (p != '')` protects the call
    discardPeriodicTasks();
  }));

  // ─── submitOtp ────────────────────────────────────────────────────────────────

  it('should concatenate all 6 OTP values and POST to OTP_VALIDATE endpoint', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '1';
    component.otpval2 = '2';
    component.otpval3 = '3';
    component.otpval4 = '4';
    component.otpval5 = '5';
    component.otpval6 = '6';
    apiServiceSpy.doPost.and.returnValue(of({ success: true, message: 'Login Successful' }));

    component.submitOtp();

    expect(apiServiceSpy.doPost).toHaveBeenCalledWith(
      APIPath.OTP_VALIDATE,
      jasmine.objectContaining({
        requestObject: jasmine.objectContaining({
          emailId: 'test@example.com',
          otp: '123456'
        })
      })
    );
    discardPeriodicTasks();
  }));

  it('should navigate to home on successful OTP verification', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '1'; component.otpval2 = '2'; component.otpval3 = '3';
    component.otpval4 = '4'; component.otpval5 = '5'; component.otpval6 = '6';
    apiServiceSpy.doPost.and.returnValue(of({ success: true, message: 'OK' }));

    component.submitOtp();

    expect(routerSpy.navigate).toHaveBeenCalledWith(['./home']);
    discardPeriodicTasks();
  }));

  it('should remove email from localStorage on successful OTP verification', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '1'; component.otpval2 = '2'; component.otpval3 = '3';
    component.otpval4 = '4'; component.otpval5 = '5'; component.otpval6 = '6';
    apiServiceSpy.doPost.and.returnValue(of({ success: true, message: 'OK' }));

    component.submitOtp();

    expect(localStorage.removeItem).toHaveBeenCalledWith('email');
    discardPeriodicTasks();
  }));

  it('should open success snackBar on successful OTP verification', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '1'; component.otpval2 = '2'; component.otpval3 = '3';
    component.otpval4 = '4'; component.otpval5 = '5'; component.otpval6 = '6';
    apiServiceSpy.doPost.and.returnValue(of({ success: true, message: 'Login Successful' }));

    component.submitOtp();

    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Login Successful', 'SUCCESS');
    discardPeriodicTasks();
  }));

  it('should open error snackBar when OTP verification fails (success: false)', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '0'; component.otpval2 = '0'; component.otpval3 = '0';
    component.otpval4 = '0'; component.otpval5 = '0'; component.otpval6 = '0';
    apiServiceSpy.doPost.and.returnValue(of({ success: false, message: 'Invalid OTP' }));

    component.submitOtp();

    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Invalid OTP', 'ERROR');
    discardPeriodicTasks();
  }));

  it('should use default failure message when response has no message', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '0'; component.otpval2 = '0'; component.otpval3 = '0';
    component.otpval4 = '0'; component.otpval5 = '0'; component.otpval6 = '0';
    apiServiceSpy.doPost.and.returnValue(of({ success: false, message: '' }));

    component.submitOtp();

    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('OTP verification failed', 'ERROR');
    discardPeriodicTasks();
  }));

  it('should open error snackBar on HTTP error during OTP submission', fakeAsync(() => {
    fixture.detectChanges();
    component.otpval1 = '1'; component.otpval2 = '2'; component.otpval3 = '3';
    component.otpval4 = '4'; component.otpval5 = '5'; component.otpval6 = '6';
    apiServiceSpy.doPost.and.returnValue(throwError(() => new Error('Network error')));

    component.submitOtp();

    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith(
      'Login failed. Please try again.', 'ERROR'
    );
    discardPeriodicTasks();
  }));

  // ─── countDown / startTimer ───────────────────────────────────────────────────

  // ngOnInit starts two timers (countDown and startTimer) that both decrement `seconds`;
  // stop both so each one can be observed on its own.
  function stopAllTimers(): void {
    component.clearTimer();
    clearInterval(component.interval);
  }

  it('countDown should restart from 60 and decrement seconds each second', fakeAsync(() => {
    fixture.detectChanges();
    stopAllTimers();
    component.seconds = 5;
    component.countDown();
    tick(1000);
    expect(component.seconds).toBe(59);
    expect(component.formattedTime).toBe('00:59');
    component.clearTimer();
    discardPeriodicTasks();
  }));

  it('countDown should set show to true when seconds reach 0', fakeAsync(() => {
    fixture.detectChanges();
    stopAllTimers();
    component.countDown();
    component.seconds = 0;
    tick(1000);
    expect(component.show).toBeTrue();
    discardPeriodicTasks();
  }));

  it('startTimer should reset seconds to 60', fakeAsync(() => {
    fixture.detectChanges();
    clearInterval(component.interval);
    component.seconds = 10;
    component.startTimer();
    expect(component.seconds).toBe(60);
    discardPeriodicTasks();
  }));

  it('startTimer should decrement seconds over time', fakeAsync(() => {
    fixture.detectChanges();
    clearInterval(component.interval);
    component.startTimer();
    tick(3000);
    expect(component.seconds).toBeLessThan(60);
    discardPeriodicTasks();
  }));

  it('resetTimer should restart the countdown from 60', fakeAsync(() => {
    fixture.detectChanges();
    component.seconds = 30;
    component.resetTimer();
    expect(component.seconds).toBe(60);
    discardPeriodicTasks();
  }));

  // ─── updateFormattedTime ──────────────────────────────────────────────────────

  it('updateFormattedTime should format 60 seconds as "1:00"', fakeAsync(() => {
    fixture.detectChanges();
    component.seconds = 60;
    component.updateFormattedTime();
    expect(component.formattedTime).toBe('1:00');
    discardPeriodicTasks();
  }));

  it('updateFormattedTime should format 9 seconds as "0:09"', fakeAsync(() => {
    fixture.detectChanges();
    component.seconds = 9;
    component.updateFormattedTime();
    expect(component.formattedTime).toBe('0:09');
    discardPeriodicTasks();
  }));

  it('updateFormattedTime should format 0 seconds as "0:00"', fakeAsync(() => {
    fixture.detectChanges();
    component.seconds = 0;
    component.updateFormattedTime();
    expect(component.formattedTime).toBe('0:00');
    discardPeriodicTasks();
  }));

  // ─── clearTimer ──────────────────────────────────────────────────────────────

  it('clearTimer should stop the countdown interval', fakeAsync(() => {
    fixture.detectChanges();
    clearInterval(component.interval); // the separate startTimer() interval
    component.seconds = 5;
    component.clearTimer();
    tick(3000);
    // seconds should not have changed after clearing
    expect(component.seconds).toBe(5);
    discardPeriodicTasks();
  }));

  // ─── otpSuccess ──────────────────────────────────────────────────────────────

  it('otpSuccess should navigate to ./home', fakeAsync(() => {
    fixture.detectChanges();
    component.otpSuccess();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['./home']);
    discardPeriodicTasks();
  }));
});

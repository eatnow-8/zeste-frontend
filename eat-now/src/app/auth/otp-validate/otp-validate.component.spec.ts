import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OtpValidateComponent } from './otp-validate.component';
import { Router } from '@angular/router';
import { EncryptionService } from '../../shared/services/encryption.service';
import { ApiService } from '../../common-library/services/api.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';

describe('OtpValidateComponent', () => {
  let component: OtpValidateComponent;
  let fixture: ComponentFixture<OtpValidateComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const encryptSpy = jasmine.createSpyObj('EncryptionService', ['encrypt', 'decrypt']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['postDynamic', 'openSnackBar']);

    spyOn(localStorage, 'getItem').and.returnValue('test@example.com');

    await TestBed.configureTestingModule({
      declarations: [OtpValidateComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: EncryptionService, useValue: encryptSpy },
        { provide: ApiService, useValue: apiSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(OtpValidateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load email from localStorage on init', () => {
    expect(component.email).toBe('test@example.com');
  });

  it('should start with 60 seconds timer', () => {
    expect(component.seconds).toBe(60);
  });

  it('should initialize formattedTime as string', () => {
    expect(typeof component.formattedTime).toBe('string');
  });
});

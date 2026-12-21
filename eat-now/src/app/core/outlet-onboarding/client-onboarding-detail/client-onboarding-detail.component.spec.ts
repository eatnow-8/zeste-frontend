import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClientOnboardingDetailComponent } from './client-onboarding-detail.component';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClientOnboardingService } from '../services/client-onboarding.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { FileService } from '../../../shared/services/file.service';

describe('ClientOnboardingDetailComponent', () => {
  let component: ClientOnboardingDetailComponent;
  let fixture: ComponentFixture<ClientOnboardingDetailComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let onboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  const mockOnboardingData = { id: 'o1', hostelName: 'Test Hostel', hostelType: 'Boys' };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['inquiryOnboarding']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    onboardingServiceSpy.inquiryOnboarding.and.returnValue(of({
      success: true,
      data: mockOnboardingData as any,
      message: '',
      status: 200
    }));

    await TestBed.configureTestingModule({
      imports: [ClientOnboardingDetailComponent, NoopAnimationsModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'o1' }, queryParamMap: { get: () => null } } }
        },
        { provide: Router, useValue: routerSpy },
        { provide: ClientOnboardingService, useValue: onboardingServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: FileService, useValue: { imageSrc: (k: string) => of('data:image/jpeg;base64,' + k) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ClientOnboardingDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should fetch onboarding detail on init', () => {
    expect(onboardingServiceSpy.inquiryOnboarding).toHaveBeenCalledWith({ id: 'o1' });
    expect(component.onboardingData).toEqual(mockOnboardingData as any);
  });

  it('should set isLoading to false after successful fetch', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should navigate back on goBack()', () => {
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/outlet-getAll']);
  });

  it('should navigate to edit page on onEdit()', () => {
    (component as any).onboardingId = 'o1';
    component.onEdit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/outlet-onboarding'],
      { queryParams: { id: 'o1' } }
    );
  });

  it('should return "type-boys" class for boys hostel', () => {
    expect(component.getHostelTypeClass('Boys Hostel')).toBe('type-boys');
  });

  it('should return "type-girls" class for girls hostel', () => {
    expect(component.getHostelTypeClass('Girls Hostel')).toBe('type-girls');
  });

  it('should return "type-coed" class for co-ed', () => {
    expect(component.getHostelTypeClass('Co-Ed')).toBe('type-coed');
  });

  it('should return empty string for undefined type', () => {
    expect(component.getHostelTypeClass(undefined)).toBe('');
  });

  it('should navigate away when no id provided', async () => {
    TestBed.resetTestingModule();
    const routerSpy2 = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy2 = jasmine.createSpyObj('MatSnackBar', ['open']);
    const svcSpy2 = jasmine.createSpyObj('ClientOnboardingService', ['inquiryOnboarding']);

    await TestBed.configureTestingModule({
      imports: [ClientOnboardingDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null }, queryParamMap: { get: () => null } } } },
        { provide: Router, useValue: routerSpy2 },
        { provide: ClientOnboardingService, useValue: svcSpy2 },
        { provide: MatSnackBar, useValue: snackBarSpy2 },
        { provide: FileService, useValue: { imageSrc: (k: string) => of('data:image/jpeg;base64,' + k) } }
      ]
    }).compileComponents();
    const f = TestBed.createComponent(ClientOnboardingDetailComponent);
    f.detectChanges();
    expect(snackBarSpy2.open).toHaveBeenCalled();
    expect(routerSpy2.navigate).toHaveBeenCalledWith(['/core/outlet-getAll']);
  });
});

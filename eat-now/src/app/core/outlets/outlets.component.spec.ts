import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OutletsComponent } from './outlets.component';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { LoginService } from '../../auth/login.service';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

describe('OutletsComponent', () => {
  let component: OutletsComponent;
  let fixture: ComponentFixture<OutletsComponent>;
  let onboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;

  beforeEach(async () => {
    onboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', ['getAllOnboardings', 'searchOnboardings']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    onboardingServiceSpy.getAllOnboardings = jasmine.createSpy().and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0, page: 0, size: 5 },
      message: '',
      status: 200
    }));

    await TestBed.configureTestingModule({
      imports: [OutletsComponent, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: LoginService, useValue: jasmine.createSpyObj('LoginService', { hasAnyRole: false }) },
        { provide: ClientOnboardingService, useValue: onboardingServiceSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(OutletsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with no active filters', () => {
    expect(component.activeFilters).toEqual({});
    expect(component.hasActiveFilters).toBeFalse();
  });

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('hostelName');
    expect(component.displayedColumns).toContain('status');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should not be loading after init', () => {
    expect(component.loading).toBeFalse();
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StaffOnboardingGetAllComponent } from './staff-onboarding-get-all.component';
import { StaffService } from '../staff-onboarding/services/staff.service';
import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { FileService } from '../../shared/services/file.service';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

describe('StaffOnboardingGetAllComponent', () => {
  let component: StaffOnboardingGetAllComponent;
  let fixture: ComponentFixture<StaffOnboardingGetAllComponent>;
  let staffServiceSpy: jasmine.SpyObj<StaffService>;

  beforeEach(async () => {
    staffServiceSpy = jasmine.createSpyObj('StaffService', ['getAllStaff', 'searchStaff', 'deleteStaff']);
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirm']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    staffServiceSpy.getAllStaff = jasmine.createSpy().and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [StaffOnboardingGetAllComponent, NoopAnimationsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: StaffService, useValue: staffServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: FileService, useValue: { imageSrc: () => of('') } },
        { provide: Router, useValue: routerSpy },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(StaffOnboardingGetAllComponent);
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
    expect(component.displayedColumns).toContain('name');
    expect(component.displayedColumns).toContain('role');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should not be loading initially', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

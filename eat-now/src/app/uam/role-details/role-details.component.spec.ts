import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RoleDetailsComponent } from './role-details.component';
import { UamService } from '../services/uam.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { of } from 'rxjs';

describe('RoleDetailsComponent', () => {
  let component: RoleDetailsComponent;
  let fixture: ComponentFixture<RoleDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllPrivileges', 'inquiryRole', 'createRole', 'updateRole']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    uamServiceSpy.getAllPrivileges = jasmine.createSpy().and.returnValue(of({
      success: true, status: 200,
      data: { content: [], totalElements: 0, totalPages: 0, page: 0, size: 100 },
      message: ''
    } as any));

    await TestBed.configureTestingModule({
      declarations: [RoleDetailsComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: UamService, useValue: uamServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(RoleDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize in create mode by default', () => {
    expect(component.isEditMode).toBeFalse();
  });

  it('should initialize form with roleName and description', () => {
    expect(component.form.get('roleName')).toBeTruthy();
    expect(component.form.get('description')).toBeTruthy();
  });

  it('should mark roleName invalid when empty', () => {
    component.form.get('roleName')!.setValue('');
    expect(component.form.get('roleName')!.invalid).toBeTrue();
  });

  it('should mark roleName valid when provided', () => {
    component.form.get('roleName')!.setValue('ADMIN_ROLE');
    expect(component.form.get('roleName')!.valid).toBeTrue();
  });

  it('should initialize permissionsSelection as empty set', () => {
    expect(component.permissionsSelection.size).toBe(0);
  });

  it('should initialize groupedPrivileges as empty array', () => {
    expect(component.groupedPrivileges).toEqual([]);
  });

  it('should not be loading initially', () => {
    expect(component.loading).toBeFalse();
  });
});

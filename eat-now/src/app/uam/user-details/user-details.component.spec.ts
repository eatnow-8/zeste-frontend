import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserDetailsComponent } from './user-details.component';
import { UamService } from '../services/uam.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { of } from 'rxjs';

describe('UserDetailsComponent', () => {
  let component: UserDetailsComponent;
  let fixture: ComponentFixture<UserDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllRoles', 'inquiryUser', 'createUser', 'updateUser']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    uamServiceSpy.getAllRoles.and.returnValue(of({
      success: true, status: 200,
      data: { content: [], totalElements: 0, totalPages: 0, page: 0, size: 10 },
      message: ''
    } as any));

    await TestBed.configureTestingModule({
      declarations: [UserDetailsComponent],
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

    fixture = TestBed.createComponent(UserDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize in create mode by default', () => {
    expect(component.isEditMode).toBeFalse();
  });

  it('should initialize form with username and email controls', () => {
    expect(component.userForm.get('username')).toBeTruthy();
    expect(component.userForm.get('email')).toBeTruthy();
  });

  it('should mark username invalid when empty', () => {
    component.userForm.get('username')!.setValue('');
    expect(component.userForm.get('username')!.invalid).toBeTrue();
  });

  it('should mark email invalid when malformed', () => {
    component.userForm.get('email')!.setValue('notanemail');
    expect(component.userForm.get('email')!.invalid).toBeTrue();
  });

  it('should mark form valid with correct values', () => {
    component.userForm.get('username')!.setValue('admin');
    component.userForm.get('email')!.setValue('admin@test.com');
    expect(component.userForm.valid).toBeTrue();
  });

  it('should initialize active to true', () => {
    expect(component.userForm.get('active')!.value).toBeTrue();
  });

  it('should have roleDisplayedColumns', () => {
    expect(component.roleDisplayedColumns).toContain('roleName');
    expect(component.roleDisplayedColumns).toContain('select');
  });

  it('should load roles on init', () => {
    expect(uamServiceSpy.getAllRoles).toHaveBeenCalled();
  });

  it('should have 6 permission entries', () => {
    expect(component.permissions.length).toBe(6);
  });
});

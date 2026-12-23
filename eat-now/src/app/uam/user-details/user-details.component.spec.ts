import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserDetailsComponent } from './user-details.component';
import { UamService } from '../services/uam.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { of, throwError } from 'rxjs';
import { UamUser, UamRole } from '../models/uam.models';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { LoginService } from '../../auth/login.service';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { UserRole } from '../../common-library/constants/user-role.enum';
import { UAM_NAME_MAX } from '../models/uam.models';

/** Logged in as a CEO (may assign every role), who is not the user being edited. */
function loginServiceStub(): jasmine.SpyObj<LoginService> {
  const spy = jasmine.createSpyObj<LoginService>('LoginService', ['getUsername', 'hasAnyRole']);
  spy.getUsername.and.returnValue('ceo@example.com');
  spy.hasAnyRole.and.returnValue(true);
  return spy;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockRole: UamRole = {
  id: 'role-001',
  roleName: 'ADMIN',
  description: 'Administrator role',
  privilegeIds: ['P001'],
  clientId: 'CLI-001'
};

const mockRole2: UamRole = {
  id: 'role-002',
  roleName: 'OPERATOR',
  description: 'Operator role',
  privilegeIds: ['P002'],
  clientId: 'CLI-001'
};

const mockRolesPage = (roles: UamRole[] = []) => ({
  success: true, status: 200, message: '',
  data: { content: roles, totalElements: roles.length, totalPages: 1, page: 0, size: 100 }
});

const mockUser: UamUser = {
  id: 'user-001',
  username: 'john.doe',
  email: 'john@example.com',
  active: true,
  clientId: 'CLI-001',
  roleNames: ['ADMIN']
};

describe('UserDetailsComponent', () => {
  let component: UserDetailsComponent;
  let fixture: ComponentFixture<UserDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllRoles', 'inquiryUser', 'createUser', 'updateUser']);
    snackBarSpy   = jasmine.createSpyObj('MatSnackBar', ['open']);
    routerSpy     = jasmine.createSpyObj('Router', ['navigate']);

    uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage([mockRole, mockRole2]) as any));

    await TestBed.configureTestingModule({
      declarations: [UserDetailsComponent],
      imports: [ReactiveFormsModule, MatSlideToggleModule],
      providers: [
        { provide: UamService,     useValue: uamServiceSpy },
        { provide: MatSnackBar,    useValue: snackBarSpy },
        { provide: Router,         useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        { provide: LoginService,   useValue: loginServiceStub() },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture   = TestBed.createComponent(UserDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Creation ───────────────────────────────────────────────────────────────

  describe('Component Creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize in create mode (isEditMode = false)', () => {
      expect(component.isEditMode).toBeFalse();
    });

    it('should have loading as false after init', () => {
      expect(component.loading).toBeFalse();
    });

    it('should have submitted as false initially', () => {
      expect(component.submitted).toBeFalse();
    });

    it('should initialize currentUserId as null', () => {
      expect(component.currentUserId).toBeNull();
    });
  });

  // ─── Form Initialization ─────────────────────────────────────────────────────

  describe('Form Initialization', () => {
    it('should initialize form with username, email, active, and clientId controls', () => {
      expect(component.userForm.get('username')).toBeTruthy();
      expect(component.userForm.get('email')).toBeTruthy();
      expect(component.userForm.get('active')).toBeTruthy();
      expect(component.userForm.get('clientId')).toBeTruthy();
    });

    it('should initialize active to true', () => {
      expect(component.userForm.get('active')!.value).toBeTrue();
    });

    it('should initialize clientId empty (the backend takes the hostel from the token)', () => {
      expect(component.userForm.get('clientId')!.value).toBe('');
    });

    it('should mark username as invalid when empty', () => {
      component.userForm.get('username')!.setValue('');
      expect(component.userForm.get('username')!.invalid).toBeTrue();
    });

    it('should mark username as invalid when it exceeds UAM_NAME_MAX characters', () => {
      component.userForm.get('username')!.setValue('a'.repeat(UAM_NAME_MAX + 1));
      expect(component.userForm.get('username')!.invalid).toBeTrue();
    });

    it('should mark username as valid when within constraints', () => {
      component.userForm.get('username')!.setValue('valid.user');
      expect(component.userForm.get('username')!.valid).toBeTrue();
    });

    it('should mark email as invalid when empty', () => {
      component.userForm.get('email')!.setValue('');
      expect(component.userForm.get('email')!.invalid).toBeTrue();
    });

    it('should mark email as invalid when malformed', () => {
      component.userForm.get('email')!.setValue('notanemail');
      expect(component.userForm.get('email')!.invalid).toBeTrue();
    });

    it('should mark email as valid with correct format', () => {
      component.userForm.get('email')!.setValue('user@example.com');
      expect(component.userForm.get('email')!.valid).toBeTrue();
    });

    it('should mark whole form as valid when all required fields are filled correctly', () => {
      component.userForm.get('username')!.setValue('admin');
      component.userForm.get('email')!.setValue('admin@test.com');
      expect(component.userForm.valid).toBeTrue();
    });
  });

  // ─── Table Columns ───────────────────────────────────────────────────────────

  describe('Table Column Definitions', () => {
    it('should have roleDisplayedColumns containing select, roleName, description', () => {
      expect(component.roleDisplayedColumns).toContain('select');
      expect(component.roleDisplayedColumns).toContain('roleName');
      expect(component.roleDisplayedColumns).toContain('description');
    });

    it('should have permissionDisplayedColumns containing function, create, edit', () => {
      expect(component.permissionDisplayedColumns).toContain('function');
      expect(component.permissionDisplayedColumns).toContain('create');
      expect(component.permissionDisplayedColumns).toContain('edit');
    });
  });

  // ─── Permissions ─────────────────────────────────────────────────────────────

  describe('Permissions', () => {
    it('should initialize 6 permission entries', () => {
      expect(component.permissions.length).toBe(6);
    });

    it('should include User, Role, Operator, Connector, Workflow, Analytics functions', () => {
      const functions = component.permissions.map(p => p.function);
      expect(functions).toContain('User');
      expect(functions).toContain('Role');
      expect(functions).toContain('Operator');
      expect(functions).toContain('Connector');
      expect(functions).toContain('Workflow');
      expect(functions).toContain('Analytics');
    });

    it('should initialize all permissions with create=false and edit=false', () => {
      component.permissions.forEach(p => {
        expect(p.create).toBeFalse();
        expect(p.edit).toBeFalse();
      });
    });
  });

  // ─── loadRoles ───────────────────────────────────────────────────────────────

  describe('loadRoles()', () => {
    it('should call getAllRoles with page 0 and size 100', () => {
      expect(uamServiceSpy.getAllRoles).toHaveBeenCalledWith(0, 100);
    });

    it('should populate roles from API response plus the missing built-in roles', () => {
      const names = component.roles.map(r => r.roleName);
      expect(names.slice(0, 2)).toEqual(['ADMIN', 'OPERATOR']);
      Object.values(UserRole).forEach(code => expect(names).toContain(code));
      // ADMIN comes from the API, so it is not added twice
      expect(component.roles.length).toBe(2 + Object.values(UserRole).length - 1);
    });

    it('should add selected=false to all roles initially', () => {
      component.roles.forEach(r => expect(r.selected).toBeFalse());
    });
  });

  // ─── Role Selection ──────────────────────────────────────────────────────────

  describe('toggleRole()', () => {
    it('should set role.selected to true when checkbox is checked', () => {
      const role = component.roles[0];
      const event = { checked: true } as MatCheckboxChange;
      component.toggleRole(role, event);
      expect(role.selected).toBeTrue();
    });

    it('should set role.selected to false when checkbox is unchecked', () => {
      const role = component.roles[0];
      role.selected = true;
      const event = { checked: false } as MatCheckboxChange;
      component.toggleRole(role, event);
      expect(role.selected).toBeFalse();
    });
  });

  describe('onRowClick()', () => {
    it('should toggle role.selected on row click', () => {
      const role = component.roles[0];
      role.selected = false;
      component.onRowClick(role);
      expect(role.selected).toBeTrue();

      component.onRowClick(role);
      expect(role.selected).toBeFalse();
    });
  });

  describe('hasSelectedRoles', () => {
    it('should return false when no roles are selected', () => {
      component.roles.forEach(r => r.selected = false);
      expect(component.hasSelectedRoles).toBeFalse();
    });

    it('should return true when at least one role is selected', () => {
      component.roles[0].selected = true;
      expect(component.hasSelectedRoles).toBeTrue();
    });
  });

  // ─── updatePermissions ───────────────────────────────────────────────────────

  describe('updatePermissions() via toggleRole()', () => {
    it('should grant all create/edit permissions when an admin role is selected', () => {
      const adminRole = component.roles.find(r => r.roleName.toLowerCase().includes('admin'));
      if (adminRole) {
        adminRole.selected = true;
        component['updatePermissions']();
        const userPerm = component.permissions.find(p => p.function === 'User');
        expect(userPerm!.create).toBeTrue();
        expect(userPerm!.edit).toBeTrue();
      }
    });

    it('should reset all permissions to false when no roles are selected', () => {
      // First select admin
      component.roles[0].selected = true;
      component['updatePermissions']();
      // Then deselect
      component.roles[0].selected = false;
      component['updatePermissions']();
      component.permissions.forEach(p => {
        expect(p.create).toBeFalse();
        expect(p.edit).toBeFalse();
      });
    });

    it('should grant Operator permissions when operator role is selected', () => {
      const operatorRole = component.roles.find(r => r.roleName.toLowerCase().includes('operator'));
      if (operatorRole) {
        operatorRole.selected = true;
        component['updatePermissions']();
        const operPerm = component.permissions.find(p => p.function === 'Operator');
        expect(operPerm!.create).toBeTrue();
        expect(operPerm!.edit).toBeTrue();
      }
    });
  });

  // ─── onSaveUser - Create Mode ────────────────────────────────────────────────

  describe('onSaveUser() - Create Mode', () => {
    beforeEach(() => {
      component.isEditMode = false;
      component.userForm.get('username')!.setValue('new.user');
      component.userForm.get('email')!.setValue('new@example.com');
    });

    it('should set submitted to true on save attempt', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(of({ success: true, message: 'Created', status: 201, data: mockUser } as any));
      component.onSaveUser();
      expect(component.submitted).toBeTrue();
    });

    it('should not call createUser when form is invalid', () => {
      component.userForm.get('username')!.setValue('');
      component.roles[0].selected = true;
      component.onSaveUser();
      expect(uamServiceSpy.createUser).not.toHaveBeenCalled();
    });

    it('should show snackbar when no roles are selected', () => {
      component.roles.forEach(r => r.selected = false);
      component.onSaveUser();
      expect(snackBarSpy.open).toHaveBeenCalledWith(
        'Please select at least one role', 'Close', { duration: 3000 }
      );
    });

    it('should call createUser with correct payload when form is valid and role selected', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(of({ success: true, message: 'Created', status: 201, data: mockUser } as any));
      component.onSaveUser();
      expect(uamServiceSpy.createUser).toHaveBeenCalled();
      const payload = (uamServiceSpy.createUser as jasmine.Spy).calls.mostRecent().args[0] as UamUser;
      expect(payload.username).toBe('new.user');
      expect(payload.email).toBe('new@example.com');
      expect(payload.roleNames).toContain('ADMIN');
    });

    it('should navigate to /uam/users on successful create', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(of({ success: true, message: 'Created', status: 201, data: mockUser } as any));
      component.onSaveUser();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/users']);
    });

    it('should show success snackbar on create success', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(of({ success: true, message: 'User saved successfully', status: 201, data: mockUser } as any));
      component.onSaveUser();
      expect(snackBarSpy.open).toHaveBeenCalledWith('User saved successfully', 'Close', { duration: 3000 });
    });

    it('should show error snackbar when API returns success=false', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(of({ success: false, message: 'Email already in use', status: 409, data: null } as any));
      component.onSaveUser();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Email already in use', 'Close', { duration: 3000 });
    });

    it('should show fallback error message when API error has no message', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(throwError(() => ({})));
      component.onSaveUser();
      expect(snackBarSpy.open).toHaveBeenCalledWith('An error occurred', 'Close', { duration: 3000 });
    });

    it('should show specific error message when API error includes message', () => {
      component.roles[0].selected = true;
      uamServiceSpy.createUser.and.returnValue(throwError(() => ({ message: 'Server failure' })));
      component.onSaveUser();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Server failure', 'Close', { duration: 3000 });
    });
  });

  // ─── onSaveUser - Edit Mode ──────────────────────────────────────────────────

  describe('onSaveUser() - Edit Mode', () => {
    beforeEach(() => {
      component.isEditMode = true;
      component.currentUserId = 'user-001';
      component.userForm.get('username')!.setValue('edited.user');
      component.userForm.get('email')!.setValue('edited@example.com');
      component.roles[0].selected = true;
    });

    it('should call updateUser instead of createUser in edit mode', () => {
      uamServiceSpy.updateUser.and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockUser } as any));
      component.onSaveUser();
      expect(uamServiceSpy.updateUser).toHaveBeenCalled();
      expect(uamServiceSpy.createUser).not.toHaveBeenCalled();
    });

    it('should include current user id in the payload', () => {
      uamServiceSpy.updateUser.and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockUser } as any));
      component.onSaveUser();
      const payload = (uamServiceSpy.updateUser as jasmine.Spy).calls.mostRecent().args[0] as UamUser;
      expect(payload.id).toBe('user-001');
    });

    it('should navigate to /uam/users on successful update', () => {
      uamServiceSpy.updateUser.and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockUser } as any));
      component.onSaveUser();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/users']);
    });
  });

  // ─── onCancel ────────────────────────────────────────────────────────────────

  describe('onCancel()', () => {
    it('should navigate to /uam/users', () => {
      component.onCancel();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/users']);
    });
  });

  // ─── onAddNewRole ─────────────────────────────────────────────────────────────

  describe('onAddNewRole()', () => {
    it('should navigate to /uam/role-details', () => {
      component.onAddNewRole();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/role-details']);
    });
  });
});

// ─── Edit Mode via queryParams ────────────────────────────────────────────────

describe('UserDetailsComponent - Edit Mode (via queryParams)', () => {
  let component: UserDetailsComponent;
  let fixture: ComponentFixture<UserDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [UserDetailsComponent],
      imports: [ReactiveFormsModule, MatSlideToggleModule],
      providers: [
        { provide: UamService,     useValue: jasmine.createSpyObj('UamService', ['getAllRoles', 'inquiryUser', 'createUser', 'updateUser']) },
        { provide: MatSnackBar,    useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: Router,         useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: { queryParams: of({ id: 'user-001' }) } },
        { provide: LoginService,   useValue: loginServiceStub() },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    uamServiceSpy = TestBed.inject(UamService) as jasmine.SpyObj<UamService>;
    snackBarSpy   = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;

    uamServiceSpy.getAllRoles.and.returnValue(of({
      success: true, status: 200, message: '',
      data: { content: [mockRole, mockRole2], totalElements: 2, totalPages: 1, page: 0, size: 100 }
    } as any));

    uamServiceSpy.inquiryUser.and.returnValue(of({
      success: true, status: 200, message: '',
      data: { ...mockUser, roleNames: ['ADMIN'] }
    } as any));

    fixture   = TestBed.createComponent(UserDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should set isEditMode to true when id param is present', () => {
    expect(component.isEditMode).toBeTrue();
  });

  it('should set currentUserId from query params', () => {
    expect(component.currentUserId).toBe('user-001');
  });

  it('should call inquiryUser with the provided id', () => {
    expect(uamServiceSpy.inquiryUser).toHaveBeenCalledWith('user-001');
  });

  it('should patch form values from loaded user data', () => {
    expect(component.userForm.get('username')!.value).toBe('john.doe');
    expect(component.userForm.get('email')!.value).toBe('john@example.com');
    expect(component.userForm.get('active')!.value).toBeTrue();
  });

  it('should pre-select roles matching loaded user roleNames', () => {
    const adminRole = component.roles.find(r => r.roleName === 'ADMIN');
    expect(adminRole?.selected).toBeTrue();
  });

  it('should not select roles not in the user roleNames', () => {
    const operatorRole = component.roles.find(r => r.roleName === 'OPERATOR');
    expect(operatorRole?.selected).toBeFalse();
  });

  it('should show snackbar when inquiryUser fails', () => {
    uamServiceSpy.inquiryUser.and.returnValue(throwError(() => ({ message: 'Not found' })));
    component['loadUserDetails']('user-001');
    expect(snackBarSpy.open).toHaveBeenCalledWith('Not found', 'Close', { duration: 3000 });
  });

  it('should show default error message when inquiryUser fails with no message', () => {
    uamServiceSpy.inquiryUser.and.returnValue(throwError(() => ({})));
    component['loadUserDetails']('user-001');
    expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load user details', 'Close', { duration: 3000 });
  });
});

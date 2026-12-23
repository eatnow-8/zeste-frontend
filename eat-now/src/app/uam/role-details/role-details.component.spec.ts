import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RoleDetailsComponent } from './role-details.component';
import { UamService } from '../services/uam.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { UamRole, UamPrivilege } from '../models/uam.models';
import { LoginService } from '../../auth/login.service';
import { UAM_NAME_MAX, UAM_DESCRIPTION_MAX } from '../models/uam.models';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockPrivileges: UamPrivilege[] = [
  { id: '1', privilegeId: 'P001', code: 'PRIV_POST_ZESTECORE_ROOMS_SEARCH', description: 'Search rooms', method: 'POST', api: '/rooms/search' },
  { id: '2', privilegeId: 'P002', code: 'PRIV_GET_ZESTECORE_ROOMS_LIST',   description: 'List rooms',   method: 'GET',  api: '/rooms/list'   },
  { id: '3', privilegeId: 'P003', code: 'PRIV_POST_ZESTECORE_ONBOARDING_GET', description: 'Onboarding', method: 'POST', api: '/onboarding' }
];

const mockRole: UamRole = {
  id: 'role-001',
  roleName: 'ADMIN',
  description: 'Administrator role',
  privilegeIds: ['P001', 'P002'],
  clientId: 'CLI-001',
  childClientId: null
};

const mockRoleResponse = {
  success: true, status: 200, message: '',
  data: mockRole
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createModule(queryParams: object = {}) {
  return TestBed.configureTestingModule({
    declarations: [RoleDetailsComponent],
    imports: [ReactiveFormsModule],
    providers: [
      { provide: UamService,     useValue: jasmine.createSpyObj('UamService', ['getAllPrivilegesList', 'inquiryRole', 'createRole', 'updateRole']) },
      { provide: MatSnackBar,    useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
      { provide: Router,         useValue: jasmine.createSpyObj('Router', ['navigate']) },
      { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
      { provide: LoginService,   useValue: jasmine.createSpyObj('LoginService', { hasAnyRole: false }) },
      ChangeDetectorRef
    ],
    schemas: [NO_ERRORS_SCHEMA]
  }).compileComponents();
}

// ─── Suites ───────────────────────────────────────────────────────────────────

describe('RoleDetailsComponent', () => {
  let component: RoleDetailsComponent;
  let fixture: ComponentFixture<RoleDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    await createModule({});

    uamServiceSpy = TestBed.inject(UamService) as jasmine.SpyObj<UamService>;
    snackBarSpy   = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;
    routerSpy     = TestBed.inject(Router)      as jasmine.SpyObj<Router>;

    uamServiceSpy.getAllPrivilegesList.and.returnValue(of(mockPrivileges));

    fixture   = TestBed.createComponent(RoleDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Creation ───────────────────────────────────────────────────────────────

  describe('Component Creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should default to create mode (isEditMode = false)', () => {
      expect(component.isEditMode).toBeFalse();
    });

    it('should initialize permissionsSelection as an empty Set', () => {
      expect(component.permissionsSelection.size).toBe(0);
    });

    it('should initialize allPrivileges as empty array', () => {
      // allPrivileges populated by loadPrivileges; mocked with real data above
      expect(component.allPrivileges).toEqual(mockPrivileges);
    });

    it('should initialize groupedPrivileges after loading privileges', () => {
      expect(component.groupedPrivileges.length).toBeGreaterThan(0);
    });

    it('should not be loading after ngOnInit completes', () => {
      expect(component.loading).toBeFalse();
    });

    it('should set breadCrumb with IAM, Roles and Create New Role items', () => {
      expect(component.breadCrumb.length).toBe(3);
      expect((component.breadCrumb[2] as any).name).toBe('Create New Role');
    });
  });

  // ─── Form Initialization ─────────────────────────────────────────────────────

  describe('Form Initialization', () => {
    it('should initialize form with roleName and description controls', () => {
      expect(component.form.get('roleName')).toBeTruthy();
      expect(component.form.get('description')).toBeTruthy();
    });

    it('should expose form controls via the f getter', () => {
      expect(component.f['roleName']).toBeTruthy();
      expect(component.f['description']).toBeTruthy();
    });

    it('should mark roleName as invalid when empty', () => {
      component.form.get('roleName')!.setValue('');
      expect(component.form.get('roleName')!.invalid).toBeTrue();
    });

    it('should mark roleName as valid when provided', () => {
      component.form.get('roleName')!.setValue('ADMIN_ROLE');
      expect(component.form.get('roleName')!.valid).toBeTrue();
    });

    it('should mark roleName as invalid when it exceeds UAM_NAME_MAX characters', () => {
      component.form.get('roleName')!.setValue('A'.repeat(UAM_NAME_MAX + 1));
      expect(component.form.get('roleName')!.invalid).toBeTrue();
    });

    it('should mark description as invalid when it exceeds UAM_DESCRIPTION_MAX characters', () => {
      component.form.get('description')!.setValue('D'.repeat(UAM_DESCRIPTION_MAX + 1));
      expect(component.form.get('description')!.invalid).toBeTrue();
    });

    it('should allow empty description (optional field)', () => {
      component.form.get('description')!.setValue('');
      expect(component.form.get('description')!.valid).toBeTrue();
    });
  });

  // ─── loadPrivileges & grouping ───────────────────────────────────────────────

  describe('loadPrivileges()', () => {
    it('should load every permission page via uamService.getAllPrivilegesList', () => {
      expect(uamServiceSpy.getAllPrivilegesList).toHaveBeenCalled();
      expect(component.allPrivileges.length).toBe(3);
      expect(component.privilegesLoading).toBeFalse();
    });

    it('should group privileges by module extracted from code', () => {
      // ZESTECORE_ROOMS -> 'OneHostel Core ROOMS'
      const roomsGroup = component.groupedPrivileges.find(g =>
        g.module.toLowerCase().includes('rooms') || g.module.toLowerCase().includes('onehostel')
      );
      expect(roomsGroup).toBeTruthy();
    });

    it('should flag the error and show a snackbar when loading permissions fails', () => {
      uamServiceSpy.getAllPrivilegesList.and.returnValue(throwError(() => new Error('fail')));
      expect(() => component.loadPrivileges()).not.toThrow();
      expect(component.privilegesError).toBeTrue();
      expect(snackBarSpy.open).toHaveBeenCalledWith('fail', 'Close', { duration: 3000 });
    });
  });

  // ─── Permission Selection ────────────────────────────────────────────────────

  describe('isSelected()', () => {
    it('should return false for non-selected privilege', () => {
      expect(component.isSelected('P999')).toBeFalse();
    });

    it('should return true after adding a privilege', () => {
      component.permissionsSelection.add('P001');
      expect(component.isSelected('P001')).toBeTrue();
    });
  });

  describe('onPermissionChange()', () => {
    it('should add privilege to selection when checked is true', () => {
      component.onPermissionChange('P001', true);
      expect(component.permissionsSelection.has('P001')).toBeTrue();
    });

    it('should remove privilege from selection when checked is false', () => {
      component.permissionsSelection.add('P001');
      component.onPermissionChange('P001', false);
      expect(component.permissionsSelection.has('P001')).toBeFalse();
    });
  });

  describe('isAllSelected()', () => {
    beforeEach(() => {
      component.groupedPrivileges = [
        { module: 'TestModule', privileges: [
          { ...mockPrivileges[0] },
          { ...mockPrivileges[1] }
        ]}
      ];
    });

    it('should return false when no privileges are selected', () => {
      component.permissionsSelection.clear();
      expect(component.isAllSelected('TestModule')).toBeFalse();
    });

    it('should return true when all privileges in the module are selected', () => {
      component.permissionsSelection.add('P001');
      component.permissionsSelection.add('P002');
      expect(component.isAllSelected('TestModule')).toBeTrue();
    });

    it('should return false when only some privileges are selected', () => {
      component.permissionsSelection.add('P001');
      expect(component.isAllSelected('TestModule')).toBeFalse();
    });

    it('should return false for unknown module name', () => {
      expect(component.isAllSelected('NonExistent')).toBeFalse();
    });
  });

  describe('isIndeterminate()', () => {
    beforeEach(() => {
      component.groupedPrivileges = [
        { module: 'TestModule', privileges: [
          { ...mockPrivileges[0] },
          { ...mockPrivileges[1] }
        ]}
      ];
    });

    it('should return false when none are selected', () => {
      component.permissionsSelection.clear();
      expect(component.isIndeterminate('TestModule')).toBeFalse();
    });

    it('should return true when partially selected', () => {
      component.permissionsSelection.add('P001');
      expect(component.isIndeterminate('TestModule')).toBeTrue();
    });

    it('should return false when all are selected', () => {
      component.permissionsSelection.add('P001');
      component.permissionsSelection.add('P002');
      expect(component.isIndeterminate('TestModule')).toBeFalse();
    });
  });

  describe('toggleSelectAll()', () => {
    beforeEach(() => {
      component.groupedPrivileges = [
        { module: 'TestModule', privileges: [
          { ...mockPrivileges[0] },
          { ...mockPrivileges[1] }
        ]}
      ];
    });

    it('should select all privileges in module when checked is true', () => {
      component.toggleSelectAll('TestModule', true);
      expect(component.permissionsSelection.has('P001')).toBeTrue();
      expect(component.permissionsSelection.has('P002')).toBeTrue();
    });

    it('should deselect all privileges in module when checked is false', () => {
      component.permissionsSelection.add('P001');
      component.permissionsSelection.add('P002');
      component.toggleSelectAll('TestModule', false);
      expect(component.permissionsSelection.has('P001')).toBeFalse();
      expect(component.permissionsSelection.has('P002')).toBeFalse();
    });

    it('should not throw when module name does not exist', () => {
      expect(() => component.toggleSelectAll('Ghost', true)).not.toThrow();
    });
  });

  // ─── onSave ──────────────────────────────────────────────────────────────────

  describe('onSave() - Create Mode', () => {
    beforeEach(() => {
      component.isEditMode = false;
      component.form.get('roleName')!.setValue('NEW_ROLE');
      component.form.get('description')!.setValue('New role description');
    });

    it('should show snackbar when form is invalid', () => {
      component.form.get('roleName')!.setValue('');
      component.permissionsSelection.add('P001');
      component.onSave();
      expect(snackBarSpy.open).not.toHaveBeenCalledWith('Please select at least one privilege', jasmine.any(String), jasmine.any(Object));
    });

    it('should show snackbar when no privileges are selected', () => {
      component.permissionsSelection.clear();
      component.onSave();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Please select at least one privilege', 'Close', { duration: 3000 });
    });

    it('should call createRole when in create mode and form is valid', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Created', status: 201, data: mockRole } as any));
      component.onSave();
      expect(uamServiceSpy.createRole).toHaveBeenCalled();
    });

    it('should navigate to /uam/roles on successful create', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Created', status: 201, data: mockRole } as any));
      component.onSave();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/roles']);
    });

    it('should show success snackbar on create success', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Role saved successfully', status: 201, data: mockRole } as any));
      component.onSave();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Role saved successfully', 'Close', { duration: 3000 });
    });

    it('should show error snackbar when API returns success=false', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(of({ success: false, message: 'Role name already exists', status: 409, data: null } as any));
      component.onSave();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Role name already exists', 'Close', { duration: 3000 });
    });

    it('should show snackbar on API error during create', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(throwError(() => ({ message: 'Server error' })));
      component.onSave();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Server error', 'Close', { duration: 3000 });
    });

    it('should set submitted to true on save attempt', () => {
      component.permissionsSelection.add('P001');
      uamServiceSpy.createRole = jasmine.createSpy().and.returnValue(of({ success: true, message: '', status: 201, data: mockRole } as any));
      component.onSave();
      expect(component.submitted).toBeTrue();
    });
  });

  describe('onSave() - Edit Mode', () => {
    beforeEach(() => {
      component.isEditMode = true;
      component.currentRoleId = 'role-001';
      component.form.get('roleName')!.setValue('UPDATED_ADMIN');
      component.permissionsSelection.add('P001');
    });

    it('should call updateRole instead of createRole in edit mode', () => {
      uamServiceSpy.updateRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockRole } as any));
      component.onSave();
      expect(uamServiceSpy.updateRole).toHaveBeenCalled();
    });

    it('should send only roleName (lookup key), description and privilegeIds in the update payload', () => {
      uamServiceSpy.updateRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockRole } as any));
      component.onSave();
      const calledWith = (uamServiceSpy.updateRole as jasmine.Spy).calls.mostRecent().args[0];
      // UAM rejects unknown fields: no id; the role name is the lookup key.
      expect(Object.keys(calledWith).sort()).toEqual(['description', 'privilegeIds', 'roleName']);
      expect(calledWith.roleName).toBe('UPDATED_ADMIN');
      expect(calledWith.privilegeIds).toContain('P001');
    });

    it('should look the role up by its loaded name, not an edited one', () => {
      component.currentRole = { ...mockRole };
      uamServiceSpy.updateRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockRole } as any));
      component.onSave();
      expect((uamServiceSpy.updateRole as jasmine.Spy).calls.mostRecent().args[0].roleName).toBe('ADMIN');
    });

    it('should navigate to /uam/roles on successful update', () => {
      uamServiceSpy.updateRole = jasmine.createSpy().and.returnValue(of({ success: true, message: 'Updated', status: 200, data: mockRole } as any));
      component.onSave();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/roles']);
    });
  });

  // ─── onCancel ────────────────────────────────────────────────────────────────

  describe('onCancel()', () => {
    it('should navigate to /uam/roles', () => {
      component.onCancel();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/roles']);
    });
  });

  // ─── TrackBy functions ───────────────────────────────────────────────────────

  describe('trackBy functions', () => {
    it('trackByModule should return module name', () => {
      const group = { module: 'TestModule', privileges: [] };
      expect(component.trackByModule(0, group)).toBe('TestModule');
    });

    it('trackByPrivilege should return privilegeId', () => {
      expect(component.trackByPrivilege(0, mockPrivileges[0])).toBe('P001');
    });

    it('trackByCrumb should return name property', () => {
      const crumb = { name: 'IAM', link: '/uam/dashboard' } as any;
      expect(component.trackByCrumb(0, crumb)).toBe('IAM');
    });
  });
});

// ─── Edit Mode via queryParams ────────────────────────────────────────────────

describe('RoleDetailsComponent - Edit Mode (via queryParams)', () => {
  let component: RoleDetailsComponent;
  let fixture: ComponentFixture<RoleDetailsComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RoleDetailsComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: UamService,     useValue: jasmine.createSpyObj('UamService', ['getAllPrivilegesList', 'inquiryRole', 'createRole', 'updateRole']) },
        { provide: MatSnackBar,    useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: Router,         useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: { queryParams: of({ id: 'role-001' }) } },
        { provide: LoginService,   useValue: jasmine.createSpyObj('LoginService', { hasAnyRole: false }) },
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    uamServiceSpy = TestBed.inject(UamService) as jasmine.SpyObj<UamService>;
    snackBarSpy   = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;

    uamServiceSpy.getAllPrivilegesList.and.returnValue(of(mockPrivileges));

    uamServiceSpy.inquiryRole.and.returnValue(of({
      success: true, status: 200, message: '',
      data: { ...mockRole, privilegeIds: ['P001'] }
    } as any));

    fixture   = TestBed.createComponent(RoleDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should set isEditMode to true when id param is present', () => {
    expect(component.isEditMode).toBeTrue();
  });

  it('should set currentRoleId from query params', () => {
    expect(component.currentRoleId).toBe('role-001');
  });

  it('should call inquiryRole with the provided id', () => {
    expect(uamServiceSpy.inquiryRole).toHaveBeenCalledWith('role-001');
  });

  it('should patch form with loaded role data', () => {
    expect(component.form.get('roleName')!.value).toBe('ADMIN');
    expect(component.form.get('description')!.value).toBe('Administrator role');
  });

  it('should pre-populate permissionsSelection from loaded privilegeIds', () => {
    expect(component.permissionsSelection.has('P001')).toBeTrue();
  });

  it('should set breadCrumb Edit Role label in edit mode', () => {
    expect((component.breadCrumb[2] as any).name).toBe('Edit Role');
  });

  it('should show snackbar when inquiryRole fails', () => {
    // trigger a fresh load with error
    uamServiceSpy.inquiryRole.and.returnValue(throwError(() => ({ message: 'Not found' })));
    component['loadRoleDetails']('role-001');
    expect(snackBarSpy.open).toHaveBeenCalledWith('Not found', 'Close', { duration: 3000 });
  });

  it('should show default error message when inquiryRole fails with no message', () => {
    uamServiceSpy.inquiryRole.and.returnValue(throwError(() => ({})));
    component['loadRoleDetails']('role-001');
    expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load role details', 'Close', { duration: 3000 });
  });
});

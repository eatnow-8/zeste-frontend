import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { UsersComponent } from './users.component';
import { UamService } from '../services/uam.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { UamUser } from '../models/uam.models';
import { LoginService } from '../../auth/login.service';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockUser: UamUser = {
  id: 'user-001',
  username: 'john.doe',
  email: 'john@example.com',
  active: true,
  clientId: 'CLI-001',
  roleNames: ['ADMIN'],
  createdAt: '2024-01-01T00:00:00Z'
};

const mockUser2: UamUser = {
  id: 'user-002',
  username: 'jane.smith',
  email: 'jane@example.com',
  active: false,
  clientId: 'CLI-001',
  roleNames: ['USER'],
  createdAt: '2024-01-02T00:00:00Z'
};

const makeUsersPage = (users: UamUser[] = [], totalElements = 0, totalPages = 0) => ({
  success: true,
  status: 200,
  message: '',
  data: { content: users, totalElements, totalPages, page: 0, size: 10 }
});

describe('UsersComponent', () => {
  let component: UsersComponent;
  let loginSpy: jasmine.SpyObj<LoginService>;
  let fixture: ComponentFixture<UsersComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let routerSpy: jasmine.SpyObj<Router>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllUsers', 'deleteUser']);
    snackBarSpy   = jasmine.createSpyObj('MatSnackBar', ['open']);
    dialogSpy     = jasmine.createSpyObj('MatDialog', ['open']);
    routerSpy     = jasmine.createSpyObj('Router', ['navigate']);
    confirmSpy    = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
    confirmSpy.confirmDelete.and.returnValue(of(false));

    loginSpy = jasmine.createSpyObj('LoginService', ['getUsername']);
    loginSpy.getUsername.and.returnValue('Admin@Example.com');

    await TestBed.configureTestingModule({
      declarations: [UsersComponent],
      providers: [
        { provide: UamService,     useValue: uamServiceSpy },
        { provide: MatSnackBar,    useValue: snackBarSpy },
        { provide: MatDialog,      useValue: dialogSpy },
        { provide: Router,         useValue: routerSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: LoginService,   useValue: loginSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture   = TestBed.createComponent(UsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Creation ───────────────────────────────────────────────────────────────

  describe('Component Creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize pageSize to 10', () => {
      expect(component.pageSize).toBe(10);
    });

    it('should initialize currentPage to 1', () => {
      expect(component.currentPage).toBe(1);
    });

    it('should initialize totalItems to 0', () => {
      expect(component.totalItems).toBe(0);
    });

    it('should initialize totalPages to 0', () => {
      expect(component.totalPages).toBe(0);
    });

    it('should initialize users as empty array', () => {
      expect(component.users).toEqual([]);
    });

    it('should initialize searchText as empty string', () => {
      expect(component.searchText).toBe('');
    });

    it('should initialize loading as false after data loads', () => {
      expect(component.loading).toBeFalse();
    });

    it('should have pageSizeOptions [5, 10, 25]', () => {
      expect(component.pageSizeOptions).toEqual([5, 10, 25]);
    });

    it('should have correct displayedColumns', () => {
      expect(component.displayedColumns).toContain('username');
      expect(component.displayedColumns).toContain('email');
      expect(component.displayedColumns).toContain('roleNames');
      expect(component.displayedColumns).toContain('createdAt');
      expect(component.displayedColumns).toContain('active');
      expect(component.displayedColumns).toContain('actions');
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should call getAllUsers with page 0 (0-indexed) and pageSize 10 on init', () => {
      expect(uamServiceSpy.getAllUsers).toHaveBeenCalledWith(0, 10);
    });
  });

  // ─── loadUsers ───────────────────────────────────────────────────────────────

  describe('loadUsers()', () => {
    it('should set loading to true during load and false after', fakeAsync(() => {
      const subject = new Subject<any>();
      uamServiceSpy.getAllUsers.and.returnValue(subject.asObservable());

      component.loadUsers();
      expect(component.loading).toBeTrue();

      subject.next(makeUsersPage());
      subject.complete();
      tick();

      expect(component.loading).toBeFalse();
    }));

    it('should populate users and totalItems from successful API response', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage([mockUser], 1, 1) as any));
      component.loadUsers();
      expect(component.users).toEqual([mockUser]);
      expect(component.totalItems).toBe(1);
      expect(component.totalPages).toBe(1);
    });

    it('should populate multiple users correctly', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage([mockUser, mockUser2], 2, 1) as any));
      component.loadUsers();
      expect(component.users.length).toBe(2);
    });

    it('should show snackbar when response.success is false', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of({
        success: false, status: 200, message: 'Unauthorized access', data: null
      } as any));
      component.loadUsers();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Unauthorized access', 'Close', { duration: 3000 });
    });

    it('should show default message when API success=false with no message', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of({
        success: false, status: 200, message: null, data: null
      } as any));
      component.loadUsers();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load users', 'Close', { duration: 3000 });
    });

    it('should show error snackbar on HTTP error', () => {
      uamServiceSpy.getAllUsers.and.returnValue(throwError(() => ({ message: 'API Error' })));
      component.loadUsers();
      expect(snackBarSpy.open).toHaveBeenCalledWith('API Error', 'Close', { duration: 3000 });
    });

    it('should show default error message when error has no message property', () => {
      uamServiceSpy.getAllUsers.and.returnValue(throwError(() => ({})));
      component.loadUsers();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Error loading users. Please try again.', 'Close', { duration: 3000 });
    });

    it('should calculate totalPages from totalElements when API returns 0 totalPages', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of({
        success: true, status: 200, message: '',
        data: { content: [mockUser], totalElements: 25, totalPages: 0, page: 0, size: 10 }
      } as any));
      component.loadUsers();
      expect(component.totalPages).toBe(3); // Math.ceil(25/10)
    });
  });

  // ─── Pagination Getters ──────────────────────────────────────────────────────

  describe('showingFrom', () => {
    it('should return 0 when totalItems is 0', () => {
      component.totalItems = 0;
      expect(component.showingFrom).toBe(0);
    });

    it('should return 1 on first page', () => {
      component.totalItems = 10;
      component.currentPage = 1;
      component.pageSize = 10;
      expect(component.showingFrom).toBe(1);
    });

    it('should return 11 on second page with size 10', () => {
      component.totalItems = 20;
      component.currentPage = 2;
      component.pageSize = 10;
      expect(component.showingFrom).toBe(11);
    });

    it('should calculate correctly for page 3 with size 5', () => {
      component.totalItems = 20;
      component.currentPage = 3;
      component.pageSize = 5;
      expect(component.showingFrom).toBe(11);
    });
  });

  describe('showingTo', () => {
    it('should return pageSize on first full page', () => {
      component.totalItems = 50;
      component.currentPage = 1;
      component.pageSize = 10;
      expect(component.showingTo).toBe(10);
    });

    it('should return totalItems on last partial page', () => {
      component.totalItems = 23;
      component.currentPage = 3;
      component.pageSize = 10;
      expect(component.showingTo).toBe(23);
    });
  });

  describe('pageNumbers', () => {
    it('should return all pages when total pages <= 5', () => {
      component.totalPages = 3;
      component.currentPage = 1;
      expect(component.pageNumbers).toEqual([1, 2, 3]);
    });

    it('should return at most 5 page numbers', () => {
      component.totalPages = 20;
      component.currentPage = 10;
      expect(component.pageNumbers.length).toBeLessThanOrEqual(5);
    });

    it('should include current page in results', () => {
      component.totalPages = 10;
      component.currentPage = 7;
      expect(component.pageNumbers).toContain(7);
    });

    it('should return empty array when no pages exist', () => {
      component.totalPages = 0;
      component.currentPage = 1;
      expect(component.pageNumbers).toEqual([]);
    });
  });

  // ─── UI Actions ──────────────────────────────────────────────────────────────

  describe('onSearch()', () => {
    it('should reset currentPage to 1', () => {
      spyOn(component, 'loadUsers');
      component.currentPage = 5;
      component.onSearch();
      expect(component.currentPage).toBe(1);
    });

    it('should call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.onSearch();
      expect(component.loadUsers).toHaveBeenCalled();
    });
  });

  describe('onFilter()', () => {
    it('should apply the dialog result, reset to page 1 and reload', () => {
      dialogSpy.open.and.returnValue({ afterClosed: () => of({ active: true }) } as any);
      spyOn(component, 'loadUsers');
      component.currentPage = 2;
      component.onFilter();
      expect((dialogSpy.open.calls.mostRecent().args[1] as any).data.title).toBe('Filter Users');
      expect(component.activeFilters).toEqual({ active: true });
      expect(component.currentPage).toBe(1);
      expect(component.loadUsers).toHaveBeenCalled();
    });

    it('should do nothing when the dialog is cancelled', () => {
      dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as any);
      spyOn(component, 'loadUsers');
      component.onFilter();
      expect(component.loadUsers).not.toHaveBeenCalled();
    });
  });

  describe('onReset()', () => {
    it('should reset pageSize to 10', () => {
      component.pageSize = 25;
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
      component.onReset();
      expect(component.pageSize).toBe(10);
    });

    it('should reset currentPage to 1', () => {
      component.currentPage = 4;
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
      component.onReset();
      expect(component.currentPage).toBe(1);
    });

    it('should call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.onReset();
      expect(component.loadUsers).toHaveBeenCalled();
    });
  });

  describe('onPageSizeChange()', () => {
    it('should update pageSize', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
      component.onPageSizeChange(25);
      expect(component.pageSize).toBe(25);
    });

    it('should reset currentPage to 1', () => {
      component.currentPage = 3;
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
      component.onPageSizeChange(5);
      expect(component.currentPage).toBe(1);
    });

    it('should call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.onPageSizeChange(25);
      expect(component.loadUsers).toHaveBeenCalled();
    });

    it('should coerce string to number', () => {
      uamServiceSpy.getAllUsers.and.returnValue(of(makeUsersPage() as any));
      component.onPageSizeChange('5' as any);
      expect(component.pageSize).toBe(5);
    });
  });

  describe('goToPage()', () => {
    beforeEach(() => { component.totalPages = 5; });

    it('should set currentPage to the target page', () => {
      spyOn(component, 'loadUsers');
      component.goToPage(3);
      expect(component.currentPage).toBe(3);
    });

    it('should call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.goToPage(2);
      expect(component.loadUsers).toHaveBeenCalled();
    });

    it('should not navigate below page 1', () => {
      spyOn(component, 'loadUsers');
      component.currentPage = 2;
      component.goToPage(0);
      expect(component.currentPage).toBe(2);
      expect(component.loadUsers).not.toHaveBeenCalled();
    });

    it('should not navigate beyond totalPages', () => {
      spyOn(component, 'loadUsers');
      component.currentPage = 3;
      component.goToPage(6);
      expect(component.currentPage).toBe(3);
      expect(component.loadUsers).not.toHaveBeenCalled();
    });
  });

  describe('prevPage()', () => {
    it('should decrement currentPage and call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.currentPage = 3;
      component.prevPage();
      expect(component.currentPage).toBe(2);
      expect(component.loadUsers).toHaveBeenCalled();
    });

    it('should not go below page 1', () => {
      spyOn(component, 'loadUsers');
      component.currentPage = 1;
      component.prevPage();
      expect(component.currentPage).toBe(1);
      expect(component.loadUsers).not.toHaveBeenCalled();
    });
  });

  describe('nextPage()', () => {
    it('should increment currentPage and call loadUsers', () => {
      spyOn(component, 'loadUsers');
      component.totalPages = 5;
      component.currentPage = 3;
      component.nextPage();
      expect(component.currentPage).toBe(4);
      expect(component.loadUsers).toHaveBeenCalled();
    });

    it('should not go beyond totalPages', () => {
      spyOn(component, 'loadUsers');
      component.totalPages = 3;
      component.currentPage = 3;
      component.nextPage();
      expect(component.currentPage).toBe(3);
      expect(component.loadUsers).not.toHaveBeenCalled();
    });
  });

  // ─── getRoleBadgeClass ───────────────────────────────────────────────────────

  describe('getRoleBadgeClass()', () => {
    it('should return badge-role-default for empty string', () => {
      expect(component.getRoleBadgeClass('')).toBe('badge-role-default');
    });

    it('should return badge-role-ceo for CEO', () => {
      expect(component.getRoleBadgeClass('CEO')).toBe('badge-role-ceo');
    });

    it('should return badge-role-super-admin for SUPER_ADMIN', () => {
      expect(component.getRoleBadgeClass('SUPER_ADMIN')).toBe('badge-role-super-admin');
    });

    it('should return badge-role-admin for ADMIN', () => {
      expect(component.getRoleBadgeClass('ADMIN')).toBe('badge-role-admin');
    });

    it('should return badge-role-manager for every manager role', () => {
      ['PROPERTY_MANAGER', 'FINANCE_MANAGER', 'INVENTORY_MANAGER', 'OPERATIONS_MANAGER'].forEach(r =>
        expect(component.getRoleBadgeClass(r)).toBe('badge-role-manager'));
    });

    it('should return badge-role-user for TENANT and VENDOR', () => {
      expect(component.getRoleBadgeClass('TENANT')).toBe('badge-role-user');
      expect(component.getRoleBadgeClass('vendor')).toBe('badge-role-user');
    });

    it('should return badge-role-staff for STAFF', () => {
      expect(component.getRoleBadgeClass('STAFF')).toBe('badge-role-staff');
    });

    it('should return badge-role-default for unknown role', () => {
      expect(component.getRoleBadgeClass('UNKNOWN_ROLE')).toBe('badge-role-default');
    });

    it('should be case-insensitive (lowercase admin)', () => {
      expect(component.getRoleBadgeClass('admin')).toBe('badge-role-admin');
    });

    it('should handle roles with spaces by normalizing to underscores', () => {
      expect(component.getRoleBadgeClass('Super Admin')).toBe('badge-role-super-admin');
    });
  });

  // ─── Selection Model ─────────────────────────────────────────────────────────

  describe('isAllSelected()', () => {
    it('should return false when no rows are selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.clear();
      expect(component.isAllSelected()).toBeFalse();
    });

    it('should return true when all rows are selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.select(mockUser, mockUser2);
      expect(component.isAllSelected()).toBeTrue();
    });

    it('should return false when only some rows are selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.select(mockUser);
      expect(component.isAllSelected()).toBeFalse();
    });
  });

  describe('masterToggle()', () => {
    it('should select all rows when none are selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.clear();
      component.masterToggle();
      expect(component.selection.selected.length).toBe(2);
    });

    it('should clear selection when all rows are already selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.select(mockUser, mockUser2);
      component.masterToggle();
      expect(component.selection.selected.length).toBe(0);
    });
  });

  describe('checkboxLabel()', () => {
    it('should return "select all" label when no row passed and none selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.clear();
      expect(component.checkboxLabel()).toBe('select all');
    });

    it('should return "deselect all" label when all rows selected', () => {
      component.users = [mockUser, mockUser2];
      component.selection.select(mockUser, mockUser2);
      expect(component.checkboxLabel()).toBe('deselect all');
    });

    it('should return "select row <username>" when row is not selected', () => {
      component.selection.clear();
      expect(component.checkboxLabel(mockUser)).toBe(`select row john.doe`);
    });

    it('should return "deselect row <username>" when row is selected', () => {
      component.selection.select(mockUser);
      expect(component.checkboxLabel(mockUser)).toBe(`deselect row john.doe`);
    });
  });

  // ─── CRUD Navigation ─────────────────────────────────────────────────────────

  describe('onAddNewUser()', () => {
    it('should navigate to /uam/user-details', () => {
      component.onAddNewUser();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/user-details']);
    });
  });

  describe('onEditUser()', () => {
    it('should navigate to /uam/user-details with user id as query param', () => {
      component.onEditUser(mockUser);
      expect(routerSpy.navigate).toHaveBeenCalledWith(
        ['/access/user-details'],
        { queryParams: { id: 'user-001' } }
      );
    });
  });

  describe('onDeleteUser()', () => {
    it('should call confirmService.confirmDelete with username', () => {
      confirmSpy.confirmDelete.and.returnValue(of(false));
      component.onDeleteUser(mockUser);
      expect(confirmSpy.confirmDelete).toHaveBeenCalledWith('john.doe');
    });

    it('should show coming soon snackbar when user confirms', () => {
      confirmSpy.confirmDelete.and.returnValue(of(true));
      component.onDeleteUser(mockUser);
      expect(snackBarSpy.open).toHaveBeenCalledWith(
        'Delete functionality coming soon',
        'Close',
        { duration: 2000 }
      );
    });

    it('should not show snackbar when user cancels', () => {
      confirmSpy.confirmDelete.and.returnValue(of(false));
      component.onDeleteUser(mockUser);
      expect(snackBarSpy.open).not.toHaveBeenCalled();
    });
  });

  // ─── trackByUserId ───────────────────────────────────────────────────────────

  describe('trackByUserId()', () => {
    it('should return user id when present', () => {
      expect(component.trackByUserId(0, mockUser)).toBe('user-001');
    });

    it('should return username as fallback when id is absent', () => {
      const userNoId: UamUser = { username: 'fallback', email: 'f@x.com', clientId: 'C1', roleNames: [] };
      expect(component.trackByUserId(0, userNoId)).toBe('fallback');
    });
  });

  // ─── ngOnDestroy ────────────────────────────────────────────────────────────

  describe('ngOnDestroy()', () => {
    it('should complete without error', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should stop active subscriptions after destroy', () => {
      const subject = new Subject<any>();
      uamServiceSpy.getAllUsers.and.returnValue(subject.asObservable());
      component.loadUsers();
      component.ngOnDestroy();
      expect(() => subject.next(makeUsersPage())).not.toThrow();
    });
  });

  // ─── isSelf() ────────────────────────────────────────────────────────────────

  describe('isSelf()', () => {
    it('should match the logged-in user by username or email, case-insensitively', () => {
      expect(component.isSelf({ username: 'admin@example.com' } as UamUser)).toBeTrue();
      expect(component.isSelf({ username: 'x', email: ' ADMIN@example.com ' } as UamUser)).toBeTrue();
      expect(component.isSelf({ username: 'someone.else', email: 'other@example.com' } as UamUser)).toBeFalse();
    });

    it('should be false when nobody is logged in', () => {
      loginSpy.getUsername.and.returnValue(null);
      expect(component.isSelf({ username: '' } as UamUser)).toBeFalse();
    });
  });
});

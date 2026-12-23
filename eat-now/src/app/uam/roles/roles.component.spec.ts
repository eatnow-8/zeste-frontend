import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RolesComponent } from './roles.component';
import { UamService } from '../services/uam.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { UamRole } from '../models/uam.models';

const mockRole: UamRole = {
  id: 'role-001',
  roleName: 'ADMIN',
  description: 'Administrator role',
  privilegeIds: ['P001', 'P002'],
  clientId: 'CLI-001'
};

const mockRolesPage = (roles: UamRole[] = [], totalElements = 0, totalPages = 0) => ({
  success: true,
  status: 200,
  message: '',
  data: {
    content: roles,
    totalElements,
    totalPages,
    page: 0,
    size: 10
  }
});

describe('RolesComponent', () => {
  let component: RolesComponent;
  let fixture: ComponentFixture<RolesComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let routerSpy: jasmine.SpyObj<Router>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllRoles', 'deleteRole']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage() as any));
    confirmSpy.confirmDelete.and.returnValue(of(false));

    await TestBed.configureTestingModule({
      declarations: [RolesComponent],
      providers: [
        { provide: UamService, useValue: uamServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ConfirmService, useValue: confirmSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(RolesComponent);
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

    it('should initialize roles as empty array', () => {
      expect(component.roles).toEqual([]);
    });

    it('should initialize loading as false after data loads', () => {
      expect(component.loading).toBeFalse();
    });

    it('should have correct pageSizeOptions', () => {
      expect(component.pageSizeOptions).toEqual([5, 10, 25]);
    });

    it('should have correct displayedColumns including roleName, description, privilegesCount, and actions', () => {
      expect(component.displayedColumns).toContain('roleName');
      expect(component.displayedColumns).toContain('description');
      expect(component.displayedColumns).toContain('privilegesCount');
      expect(component.displayedColumns).toContain('actions');
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should call loadRoles on init', () => {
      expect(uamServiceSpy.getAllRoles).toHaveBeenCalledWith(0, 10);
    });

    it('should call getAllRoles with page 0 (0-indexed) on first load', () => {
      expect(uamServiceSpy.getAllRoles).toHaveBeenCalledWith(0, 10);
    });
  });

  // ─── loadRoles ───────────────────────────────────────────────────────────────

  describe('loadRoles()', () => {
    it('should set loading to true during load and false after', fakeAsync(() => {
      const subject = new Subject<any>();
      uamServiceSpy.getAllRoles.and.returnValue(subject.asObservable());

      component.loadRoles();
      expect(component.loading).toBeTrue();

      subject.next(mockRolesPage());
      subject.complete();
      tick();

      expect(component.loading).toBeFalse();
    }));

    it('should populate roles from API response', () => {
      uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage([mockRole], 1, 1) as any));
      component.loadRoles();
      expect(component.roles).toEqual([mockRole]);
      expect(component.totalItems).toBe(1);
      expect(component.totalPages).toBe(1);
    });

    it('should open snackbar when response.success is false', () => {
      uamServiceSpy.getAllRoles.and.returnValue(of({
        success: false,
        status: 200,
        message: 'Failed to load roles',
        data: null
      } as any));
      component.loadRoles();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load roles', 'Close', { duration: 3000 });
    });

    it('should show default snackbar message when API returns no message and success is false', () => {
      uamServiceSpy.getAllRoles.and.returnValue(of({
        success: false,
        status: 200,
        message: null,
        data: null
      } as any));
      component.loadRoles();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Failed to load roles', 'Close', { duration: 3000 });
    });

    it('should open snackbar on HTTP error', () => {
      uamServiceSpy.getAllRoles.and.returnValue(throwError(() => ({ message: 'Network error' })));
      component.loadRoles();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Network error', 'Close', { duration: 3000 });
    });

    it('should show default error message when error has no message', () => {
      uamServiceSpy.getAllRoles.and.returnValue(throwError(() => ({})));
      component.loadRoles();
      expect(snackBarSpy.open).toHaveBeenCalledWith('Error loading roles. Please try again.', 'Close', { duration: 3000 });
    });

    it('should calculate totalPages from totalElements if API returns 0', () => {
      uamServiceSpy.getAllRoles.and.returnValue(of({
        success: true,
        status: 200,
        message: '',
        data: { content: [mockRole], totalElements: 25, totalPages: 0, page: 0, size: 10 }
      } as any));
      component.loadRoles();
      // Math.ceil(25/10) = 3
      expect(component.totalPages).toBe(3);
    });
  });

  // ─── Pagination Getters ──────────────────────────────────────────────────────

  describe('Pagination Getters', () => {
    describe('showingFrom', () => {
      it('should return 0 when totalItems is 0', () => {
        component.totalItems = 0;
        expect(component.showingFrom).toBe(0);
      });

      it('should return 1 on first page with items', () => {
        component.totalItems = 10;
        component.currentPage = 1;
        component.pageSize = 10;
        expect(component.showingFrom).toBe(1);
      });

      it('should return correct value on page 2', () => {
        component.totalItems = 20;
        component.currentPage = 2;
        component.pageSize = 5;
        expect(component.showingFrom).toBe(6);
      });
    });

    describe('showingTo', () => {
      it('should return pageSize when on first full page', () => {
        component.totalItems = 30;
        component.currentPage = 1;
        component.pageSize = 10;
        expect(component.showingTo).toBe(10);
      });

      it('should return totalItems when on last partial page', () => {
        component.totalItems = 23;
        component.currentPage = 3;
        component.pageSize = 10;
        expect(component.showingTo).toBe(23);
      });
    });

    describe('pageNumbers', () => {
      it('should return array of page numbers', () => {
        component.totalPages = 3;
        component.currentPage = 1;
        const pages = component.pageNumbers;
        expect(pages).toEqual([1, 2, 3]);
      });

      it('should return at most 5 page numbers when many pages exist', () => {
        component.totalPages = 20;
        component.currentPage = 10;
        const pages = component.pageNumbers;
        expect(pages.length).toBeLessThanOrEqual(5);
      });

      it('should center around current page', () => {
        component.totalPages = 10;
        component.currentPage = 5;
        const pages = component.pageNumbers;
        expect(pages).toContain(5);
        expect(pages[0]).toBeGreaterThanOrEqual(1);
        expect(pages[pages.length - 1]).toBeLessThanOrEqual(10);
      });

      it('should return empty array when no pages', () => {
        component.totalPages = 0;
        component.currentPage = 1;
        expect(component.pageNumbers).toEqual([]);
      });
    });
  });

  // ─── UI Actions ──────────────────────────────────────────────────────────────

  describe('onReset()', () => {
    it('should reset pageSize to default (10)', () => {
      component.pageSize = 25;
      uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage() as any));
      component.onReset();
      expect(component.pageSize).toBe(10);
    });

    it('should reset currentPage to 1', () => {
      component.currentPage = 5;
      uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage() as any));
      component.onReset();
      expect(component.currentPage).toBe(1);
    });

    it('should call loadRoles after reset', () => {
      spyOn(component, 'loadRoles');
      component.onReset();
      expect(component.loadRoles).toHaveBeenCalled();
    });
  });

  describe('onPageSizeChange()', () => {
    it('should update pageSize and reset to page 1', () => {
      component.currentPage = 3;
      uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage() as any));
      component.onPageSizeChange(25);
      expect(component.pageSize).toBe(25);
      expect(component.currentPage).toBe(1);
    });

    it('should call loadRoles after changing page size', () => {
      spyOn(component, 'loadRoles');
      component.onPageSizeChange(25);
      expect(component.loadRoles).toHaveBeenCalled();
    });

    it('should coerce string-like numbers to numbers', () => {
      uamServiceSpy.getAllRoles.and.returnValue(of(mockRolesPage() as any));
      component.onPageSizeChange('5' as any);
      expect(component.pageSize).toBe(5);
    });
  });

  describe('goToPage()', () => {
    beforeEach(() => {
      component.totalPages = 5;
    });

    it('should navigate to the specified page', () => {
      spyOn(component, 'loadRoles');
      component.goToPage(3);
      expect(component.currentPage).toBe(3);
      expect(component.loadRoles).toHaveBeenCalled();
    });

    it('should not navigate below page 1', () => {
      spyOn(component, 'loadRoles');
      component.currentPage = 2;
      component.goToPage(0);
      expect(component.currentPage).toBe(2);
      expect(component.loadRoles).not.toHaveBeenCalled();
    });

    it('should not navigate beyond totalPages', () => {
      spyOn(component, 'loadRoles');
      component.currentPage = 3;
      component.goToPage(6);
      expect(component.currentPage).toBe(3);
      expect(component.loadRoles).not.toHaveBeenCalled();
    });
  });

  describe('prevPage()', () => {
    it('should go to previous page when not on first page', () => {
      spyOn(component, 'loadRoles');
      component.currentPage = 3;
      component.prevPage();
      expect(component.currentPage).toBe(2);
      expect(component.loadRoles).toHaveBeenCalled();
    });

    it('should not go below page 1', () => {
      spyOn(component, 'loadRoles');
      component.currentPage = 1;
      component.prevPage();
      expect(component.currentPage).toBe(1);
      expect(component.loadRoles).not.toHaveBeenCalled();
    });
  });

  describe('nextPage()', () => {
    it('should go to next page when not on last page', () => {
      spyOn(component, 'loadRoles');
      component.totalPages = 5;
      component.currentPage = 2;
      component.nextPage();
      expect(component.currentPage).toBe(3);
      expect(component.loadRoles).toHaveBeenCalled();
    });

    it('should not go beyond totalPages', () => {
      spyOn(component, 'loadRoles');
      component.totalPages = 3;
      component.currentPage = 3;
      component.nextPage();
      expect(component.currentPage).toBe(3);
      expect(component.loadRoles).not.toHaveBeenCalled();
    });
  });

  // ─── CRUD Navigation ─────────────────────────────────────────────────────────

  describe('onAddNewRole()', () => {
    it('should navigate to /uam/role-details', () => {
      component.onAddNewRole();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/access/role-details']);
    });
  });

  describe('onEditRole()', () => {
    it('should navigate to /uam/role-details with role id as query param', () => {
      component.onEditRole(mockRole);
      expect(routerSpy.navigate).toHaveBeenCalledWith(
        ['/access/role-details'],
        { queryParams: { id: 'role-001' } }
      );
    });
  });

  describe('onDeleteRole()', () => {
    it('should call confirmService.confirmDelete with role name', () => {
      confirmSpy.confirmDelete.and.returnValue(of(false));
      component.onDeleteRole(mockRole);
      expect(confirmSpy.confirmDelete).toHaveBeenCalledWith('ADMIN');
    });

    it('should show snackbar with coming soon message when confirmed', () => {
      confirmSpy.confirmDelete.and.returnValue(of(true));
      component.onDeleteRole(mockRole);
      expect(snackBarSpy.open).toHaveBeenCalledWith(
        'Delete functionality coming soon',
        'Close',
        { duration: 2000 }
      );
    });

    it('should not show snackbar when user cancels', () => {
      confirmSpy.confirmDelete.and.returnValue(of(false));
      component.onDeleteRole(mockRole);
      expect(snackBarSpy.open).not.toHaveBeenCalled();
    });
  });

  // ─── trackByRoleId ───────────────────────────────────────────────────────────

  describe('trackByRoleId()', () => {
    it('should return role id when present', () => {
      const result = component.trackByRoleId(0, mockRole);
      expect(result).toBe('role-001');
    });

    it('should return roleName as fallback when id is absent', () => {
      const roleNoId: UamRole = { roleName: 'GUEST', description: '', privilegeIds: [] };
      const result = component.trackByRoleId(0, roleNoId);
      expect(result).toBe('GUEST');
    });
  });

  // ─── onFilter ────────────────────────────────────────────────────────────────

  describe('onFilter()', () => {
    it('should open the filter dialog with the current filters', () => {
      dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as any);
      component.onFilter();
      const config = dialogSpy.open.calls.mostRecent().args[1] as any;
      expect(config.data.title).toBe('Filter Roles');
      expect(config.data.currentFilters).toEqual(component.activeFilters);
    });

    it('should apply the chosen filters, reset to page 1 and reload', () => {
      dialogSpy.open.and.returnValue({ afterClosed: () => of({ roleName: 'ADMIN' }) } as any);
      const loadSpy = spyOn(component, 'loadRoles');
      component.currentPage = 3;
      component.onFilter();
      expect(component.activeFilters).toEqual({ roleName: 'ADMIN' });
      expect(component.currentPage).toBe(1);
      expect(loadSpy).toHaveBeenCalled();
    });

    it('should keep filters when the dialog is cancelled', () => {
      dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as any);
      const loadSpy = spyOn(component, 'loadRoles');
      component.onFilter();
      expect(loadSpy).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnDestroy ────────────────────────────────────────────────────────────

  describe('ngOnDestroy()', () => {
    it('should complete without error', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should stop ongoing requests after destroy', () => {
      const subject = new Subject<any>();
      uamServiceSpy.getAllRoles.and.returnValue(subject.asObservable());
      component.loadRoles();
      component.ngOnDestroy();
      // Emitting after destroy should not cause side effects
      expect(() => subject.next(mockRolesPage())).not.toThrow();
    });
  });
});

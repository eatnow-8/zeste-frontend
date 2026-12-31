import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { LoginService } from '../../../auth/login.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TenantManagementComponent } from './tenant-management.component';
import { TenantService } from '../../../shared/services/tenant.service';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('TenantManagementComponent', () => {
  let component: TenantManagementComponent;
  let fixture: ComponentFixture<TenantManagementComponent>;
  let tenantServiceSpy: jasmine.SpyObj<TenantService>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  beforeEach(async () => {
    tenantServiceSpy = jasmine.createSpyObj('TenantService', ['getTenants', 'searchTenants', 'createTenant', 'updateTenant', 'deleteTenant', 'getSummary']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete', 'confirm']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    tenantServiceSpy.getSummary.and.returnValue(of({
      success: true, data: { total: 14, paid: 9, overdue: 2, checkingOut: 0 }, message: ''
    } as any));
    confirmSpy.confirm.and.returnValue(of(true));
    confirmSpy.confirmDelete.and.returnValue(of(true));
    tenantServiceSpy.deleteTenant.and.returnValue(of({ success: true } as any));
    tenantServiceSpy.updateTenant.and.returnValue(of({ success: true } as any));

    tenantServiceSpy.getTenants.and.returnValue(of({
      success: true,
      data: { records: [], totalCount: 0 },
      message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [TenantManagementComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: TenantService, useValue: tenantServiceSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: LoginService, useValue: { hasPermission: () => true, hasAnyRole: () => false } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize selectedCaseFilter to "All"', () => {
    expect(component.selectedCaseFilter).toBe('All');
  });

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('fullName');
    expect(component.displayedColumns).toContain('email');
    expect(component.displayedColumns).toContain('status');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should load tenants on init', () => {
    expect(tenantServiceSpy.getTenants).toHaveBeenCalledWith(0, 5);
  });

  it('should apply the filter dialog result and sync selectedCaseFilter from its status', () => {
    expect(component.selectedCaseFilter).toBe('All');
    dialogSpy.open.and.returnValue({ afterClosed: () => of({ status: 'ACTIVE' }) } as any);
    tenantServiceSpy.getTenants.calls.reset();
    tenantServiceSpy.searchTenants.and.returnValue(of({ success: true, data: { records: [], totalCount: 0 }, message: '' } as any));

    component.onFilter();

    expect((dialogSpy.open.calls.mostRecent().args[1] as any).data.title).toBe('Filter Tenants');
    expect(component.activeFilters).toEqual({ status: 'ACTIVE' });
    expect(component.selectedCaseFilter).toBe('Active');
    expect(component.currentPage).toBe(1);
  });

  it('should pass the current case filter to the dialog and reset to All when status is cleared', () => {
    component.selectedCaseFilter = 'Pending';
    dialogSpy.open.and.returnValue({ afterClosed: () => of({}) } as any);

    component.onFilter();

    expect((dialogSpy.open.calls.mostRecent().args[1] as any).data.currentFilters.status).toBe('PENDING');
    expect(component.selectedCaseFilter).toBe('All');
  });

  it('should keep filters when the dialog is cancelled', () => {
    component.activeFilters = { status: 'INACTIVE' };
    dialogSpy.open.and.returnValue({ afterClosed: () => of(null) } as any);
    component.onFilter();
    expect(component.activeFilters).toEqual({ status: 'INACTIVE' });
  });

  it('should reset to defaults on onReset()', () => {
    component.selectedCaseFilter = 'Active';
    component.pageSize = 25;
    component.currentPage = 3;
    component.onReset();
    expect(component.selectedCaseFilter).toBe('All');
    expect(component.currentPage).toBe(1);
  });

  it('should return correct totalPages', () => {
    component.totalCount = 10;
    component.pageSize = 5;
    expect(component.totalPages).toBe(2);
  });

  it('should not go below page 1 on prevPage()', () => {
    component.currentPage = 1;
    component.prevPage();
    expect(component.currentPage).toBe(1);
  });

  it('should trackByTenantId using id or fullName', () => {
    const tenant: any = { id: 't1', fullName: 'Alice' };
    expect(component.trackByTenantId(0, tenant)).toBe('t1');
  });

  it('shows the hostel totals from the server, not a count of the page', () => {
    expect(component.summary?.paid).toBe(9);
  });

  it('deletes on the server, and saves the Enable/Disable switch', () => {
    component.onDeleteTenant({ id: 't1', fullName: 'Asha' } as any);
    expect(tenantServiceSpy.deleteTenant).toHaveBeenCalledWith('t1');

    component.onToggleStatus({ id: 't1', fullName: 'Asha', enabled: true } as any);
    expect(tenantServiceSpy.updateTenant).toHaveBeenCalledWith({ id: 't1', status: 'INACTIVE' });
  });

  it('switches Onboard tenant off, with the reason, only when the plan is full', () => {
    const button = () => Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find(b => b.textContent?.includes('Onboard tenant'))!;
    expect(button().disabled).toBeFalse();

    tenantServiceSpy.getSummary.and.returnValue(of({
      success: true, data: { total: 20, paid: 0, overdue: 0, checkingOut: 0, planFull: 'All 20 are used.' }, message: ''
    } as any));
    component.loadTenants();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(button().disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('All 20 are used.');
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

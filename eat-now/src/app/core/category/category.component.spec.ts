import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CategoryComponent } from './category.component';
import { Router } from '@angular/router';
import { ApiService } from '../../common-library/services/api.service';
import { HttpClient } from '@angular/common/http';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('CategoryComponent', () => {
  let component: CategoryComponent;
  let fixture: ComponentFixture<CategoryComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let httpSpy: jasmine.SpyObj<HttpClient>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;

  const mockDialogRef = {
    afterClosed: () => of('result')
  } as MatDialogRef<any>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    apiSpy = jasmine.createSpyObj('ApiService', ['getDynamic', 'postDynamic', 'openSnackBar', 'doPost', 'getAll']);
    httpSpy = jasmine.createSpyObj('HttpClient', ['get', 'post']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    dialogSpy.open.and.returnValue(mockDialogRef as any);

    await TestBed.configureTestingModule({
      imports: [CategoryComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: HttpClient, useValue: httpSpy },
        { provide: MatDialog, useValue: dialogSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('should build breadcrumb with 2 items on init', () => {
    expect(component.breadCrumb.length).toBe(2);
  });

  it('should set first breadcrumb to Home with correct link', () => {
    expect(component.breadCrumb[0].name).toBe('Home');
    expect(component.breadCrumb[0].link).toBe('/access/users');
  });

  it('should set second breadcrumb to Outlet with correct link', () => {
    expect(component.breadCrumb[1].name).toBe('Outlet');
    expect(component.breadCrumb[1].link).toBe('/core/outlet-getAll');
  });

  // ─── Default State ────────────────────────────────────────────────────────────

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('id');
    expect(component.displayedColumns).toContain('categoryName');
    expect(component.displayedColumns).toContain('description');
    expect(component.displayedColumns).toContain('status');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should initialize pageNumber to 0', () => {
    expect(component.pageNumber).toBe(0);
  });

  it('should initialize totalElements to 0', () => {
    expect(component.totalElements).toBe(0);
  });

  // ─── addArea ─────────────────────────────────────────────────────────────────

  it('should open dialog with correct config on addArea()', () => {
    component.addArea();
    expect(dialogSpy.open).toHaveBeenCalledWith(
      jasmine.any(Function),
      jasmine.objectContaining({
        data: { type: 'Category' },
        disableClose: true
      })
    );
  });

  it('should open dialog positioned top-right on addArea()', () => {
    component.addArea();
    const callArgs = dialogSpy.open.calls.mostRecent().args[1];
    expect(callArgs?.position).toEqual({ top: '0px', right: '0px' });
  });

  it('should set minWidth to 600px in dialog config', () => {
    component.addArea();
    const callArgs = dialogSpy.open.calls.mostRecent().args[1];
    expect(callArgs?.minWidth).toBe('600px');
  });

  // ─── addOutlet ────────────────────────────────────────────────────────────────

  it('should navigate to /core/outlet-onboarding on addOutlet()', () => {
    component.addOutlet();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/outlet-onboarding']);
  });

  // ─── getAll ───────────────────────────────────────────────────────────────────

  it('should call getAll without throwing when invoked', () => {
    expect(() => component.getAll(0, 5)).not.toThrow();
  });

  // ─── getPagination ────────────────────────────────────────────────────────────

  it('should call getAll with pageIndex and pageSize on getPagination()', () => {
    spyOn(component, 'getAll');
    component.getPagination({ pageIndex: 1, pageSize: 10 });
    expect(component.getAll).toHaveBeenCalledWith(1, 10);
  });

  // ─── outletInq ────────────────────────────────────────────────────────────────

  it('should not throw when outletInq is called', () => {
    expect(() => component.outletInq({ id: '1', name: 'Test' })).not.toThrow();
  });
});

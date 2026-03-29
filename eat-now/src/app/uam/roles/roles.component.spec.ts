import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RolesComponent } from './roles.component';
import { UamService } from '../services/uam.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

describe('RolesComponent', () => {
  let component: RolesComponent;
  let fixture: ComponentFixture<RolesComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllRoles', 'deleteRole']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    uamServiceSpy.getAllRoles.and.returnValue(of({
      success: true,
      status: 200,
      data: { content: [], totalElements: 0, totalPages: 0, page: 0, size: 10 },
      message: ''
    } as any));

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

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize pageSize to 10', () => {
    expect(component.pageSize).toBe(10);
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage).toBe(1);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('roleName');
    expect(component.displayedColumns).toContain('description');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should load roles on init', () => {
    expect(uamServiceSpy.getAllRoles).toHaveBeenCalledWith(0, 10);
  });

  it('should not be loading after data loads', () => {
    expect(component.loading).toBeFalse();
  });

  it('should return showingFrom as 0 when no items', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should return showingFrom correctly when items exist', () => {
    component.totalItems = 10;
    component.currentPage = 2;
    component.pageSize = 5;
    expect(component.showingFrom).toBe(6);
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

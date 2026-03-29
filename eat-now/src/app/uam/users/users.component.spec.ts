import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UsersComponent } from './users.component';
import { UamService } from '../services/uam.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ConfirmService } from '../../shared/services/confirm.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { UamUser } from '../models/uam.models';

describe('UsersComponent', () => {
  let component: UsersComponent;
  let fixture: ComponentFixture<UsersComponent>;
  let uamServiceSpy: jasmine.SpyObj<UamService>;

  beforeEach(async () => {
    uamServiceSpy = jasmine.createSpyObj('UamService', ['getAllUsers', 'deleteUser']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);

    uamServiceSpy.getAllUsers.and.returnValue(of({
      success: true,
      status: 200,
      data: { content: [], totalElements: 0, totalPages: 0, page: 0, size: 10 },
      message: ''
    } as any));

    await TestBed.configureTestingModule({
      declarations: [UsersComponent],
      providers: [
        { provide: UamService, useValue: uamServiceSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ConfirmService, useValue: confirmSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(UsersComponent);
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

  it('should initialize searchText as empty', () => {
    expect(component.searchText).toBe('');
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('username');
    expect(component.displayedColumns).toContain('email');
    expect(component.displayedColumns).toContain('active');
    expect(component.displayedColumns).toContain('actions');
  });

  it('should load users on init', () => {
    expect(uamServiceSpy.getAllUsers).toHaveBeenCalledWith(0, 10);
  });

  it('should not be loading after data loads', () => {
    expect(component.loading).toBeFalse();
  });

  it('should return showingFrom as 0 when no items', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should return showingFrom correctly when items exist', () => {
    component.totalItems = 20;
    component.currentPage = 2;
    component.pageSize = 10;
    expect(component.showingFrom).toBe(11);
  });

  it('should call loadUsers when goToPage is called', () => {
    spyOn(component, 'loadUsers');
    component.totalPages = 5;
    component.goToPage(2);
    expect(component.currentPage).toBe(2);
    expect(component.loadUsers).toHaveBeenCalled();
  });

  it('should reset to page 1 on search', () => {
    spyOn(component, 'loadUsers');
    component.currentPage = 3;
    component.onSearch();
    expect(component.currentPage).toBe(1);
    expect(component.loadUsers).toHaveBeenCalled();
  });

  it('should update totalItems and users on successful load', () => {
    const mockUsers = [{ username: 'testuser', email: 'test@example.com' } as UamUser];
    uamServiceSpy.getAllUsers.and.returnValue(of({
      success: true,
      data: { content: mockUsers, totalElements: 1, totalPages: 1 }
    } as any));

    component.loadUsers();
    expect(component.users).toEqual(mockUsers);
    expect(component.totalItems).toBe(1);
  });

  it('should show snackbar on load error', () => {
    const snackBar = TestBed.inject(MatSnackBar);
    uamServiceSpy.getAllUsers.and.returnValue(throwError(() => ({ message: 'API Error' })));

    component.loadUsers();
    expect(snackBar.open).toHaveBeenCalledWith('API Error', 'Close', jasmine.any(Object));
  });

  it('should destroy cleanly', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

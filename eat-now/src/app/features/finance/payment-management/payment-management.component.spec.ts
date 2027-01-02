import { MatMenuModule } from '@angular/material/menu';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import { LoginService } from '../../../auth/login.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentManagementComponent } from './payment-management.component';
import { PaymentService } from '../../../shared/services/payment.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ExportService } from '../../../shared/services/export.service';
import { MatDialog } from '@angular/material/dialog';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { Router } from '@angular/router';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

describe('PaymentManagementComponent', () => {
  let component: PaymentManagementComponent;
  let fixture: ComponentFixture<PaymentManagementComponent>;
  let paymentServiceSpy: jasmine.SpyObj<PaymentService>;

  beforeEach(async () => {
    paymentServiceSpy = jasmine.createSpyObj('PaymentService', ['getAllPayments', 'getPaymentInquiry', 'getPaymentSummary', 'searchPayments']);
    const confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    const exportSpy = jasmine.createSpyObj('ExportService', ['exportToExcel', 'exportToPdf']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    paymentServiceSpy.getAllPayments.and.returnValue(of({ success: true, data: { records: [], totalCount: 0 }, message: '' }));

    paymentServiceSpy.getPaymentSummary.and.returnValue(of({ success: true, message: '', data: { collected: 90000, count: 18, pending: 0, pendingTenants: 0 } }));

    await TestBed.configureTestingModule({
      declarations: [PaymentManagementComponent],
      imports: [NoopAnimationsModule, InrPipe, MatMenuModule],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: ExportService, useValue: exportSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: LoginService, useValue: { hasPermission: () => true, hasAnyRole: () => false } },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize selectedStatusFilter to "All"', () => {
    expect(component.selectedStatusFilter()).toBe('All');
  });

  it('should initialize searchText as empty string', () => {
    expect(component.searchText()).toBe('');
  });

  it('should initialize currentPage to 1', () => {
    expect(component.currentPage()).toBe(1);
  });

  it('should have correct displayedColumns', () => {
    expect(component.displayedColumns).toContain('tenantName');
    expect(component.displayedColumns).toContain('amount');
    expect(component.displayedColumns).toContain('status');
  });

  it('should have default pageSize of 10', () => {
    expect(component.pageSize()).toBe(10);
  });

  it('should fetch payments on initialization (via the signal effect)', () => {
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(paymentServiceSpy.getAllPayments).toHaveBeenCalledWith(0, 10, '');
  });

  it('should update pagedPayments and totalCount when fetchPayments is successful', () => {
    const mockPayments = [{ id: '1', tenantName: 'Tenant 1', amount: 100 }] as any;
    paymentServiceSpy.getAllPayments.and.returnValue(of({
      success: true,
      data: { records: mockPayments, totalCount: 1 },
      message: ''
    }));

    component.fetchPayments();
    
    expect(component.pagedPayments()).toEqual(mockPayments);
    expect(component.totalCount()).toBe(1);
  });

  it('should take the totals from the server and send filters to it', () => {
    expect(component.summary()?.collected).toBe(90000);
    paymentServiceSpy.searchPayments.and.returnValue(of({ success: false, message: 'x' } as any));
    component.selectedModeFilter.set('CASH');
    component.fetchPayments();
    expect(paymentServiceSpy.searchPayments).toHaveBeenCalledWith({ paymentChannel: 'CASH' }, 0, 10);
    expect(component.loadFailed()).toBeTrue();
  });
});

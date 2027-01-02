import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history.component';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { MatDialog } from '@angular/material/dialog';
import { InrPipe } from '../../../shared/pipes/inr.pipe';
import {
  ApiAvailablePlan,
  ApiResponse,
  ApiSubscriptionInvoice,
  CurrentSubscriptionResponseData,
  SubscriptionService
} from '../services/subscription.service';

describe('SubscriptionBillingHistoryComponent', () => {
  let component: SubscriptionBillingHistoryComponent;
  let fixture: ComponentFixture<SubscriptionBillingHistoryComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;
  let subscriptionSpy: jasmine.SpyObj<SubscriptionService>;

  const invoices: ApiSubscriptionInvoice[] = [
    { id: 'i1', clientId: 'c1', amount: 1000, status: 'SUCCESS', invoiceNumber: 'INV/001', planPackageId: 'p1', planBillingCycle: 'MONTHLY', changeType: 'NEW', paidAt: '2025-01-01T00:00:00Z' },
    { id: 'i2', clientId: 'c1', amount: 500, status: 'INITIATED', invoiceNumber: 'INV/002', planPackageId: 'p2', planBillingCycle: 'YEARLY', changeType: 'UPGRADE' },
    { id: 'i3', clientId: 'c1', amount: 200, status: 'FAILED', invoiceNumber: 'INV/003', addOnPackageId: 'a1', addOnMessageCount: 100, changeType: 'ADDON' },
    { id: 'i4', clientId: 'c1', amount: 0, status: 'SUCCESS', invoiceNumber: 'INV/004', planPackageId: 'p1', changeType: 'MANUAL' }
  ];

  const plans: ApiAvailablePlan[] = [
    { packageId: 'p1', packageName: 'Starter', billingCycle: 'MONTHLY', termMonths: 1, pricePerBedPerMonth: 10, pricePerBedForTerm: 10, discountPercentage: 0, whatsappMessagesPerBed: null },
    { packageId: 'p2', packageName: 'Growth', billingCycle: 'YEARLY', termMonths: 12, pricePerBedPerMonth: 8, pricePerBedForTerm: 96, discountPercentage: 20, whatsappMessagesPerBed: 20 }
  ];

  const current: ApiResponse<CurrentSubscriptionResponseData> = {
    success: true,
    message: '',
    status: 200,
    data: {
      packageName: 'Growth',
      whatsappQuota: null,
      subscription: {
        id: 's1', clientId: 'c1', packageId: 'p2', billingCycle: 'YEARLY', status: 'ACTIVE',
        billableBedCount: 10, cycleAmount: 960, whatsappMonthlyQuota: 200, billingEndDate: '2026-01-01T00:00:00Z'
      }
    }
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    subscriptionSpy = jasmine.createSpyObj('SubscriptionService', [
      'fetchCurrentSubscriptionFromApi', 'fetchAvailablePlansFromApi', 'fetchInvoicesFromApi', 'downloadInvoicePdf'
    ]);
    subscriptionSpy.fetchCurrentSubscriptionFromApi.and.returnValue(of(current));
    subscriptionSpy.fetchAvailablePlansFromApi.and.returnValue(of({ success: true, message: '', status: 200, data: plans }));
    subscriptionSpy.fetchInvoicesFromApi.and.returnValue(of({ success: true, message: '', status: 200, data: invoices }));

    await TestBed.configureTestingModule({
      declarations: [SubscriptionBillingHistoryComponent],
      imports: [InrPipe],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: BreadcrumbService, useValue: breadcrumbSpy },
        { provide: ApiService, useValue: apiServiceSpy },
        { provide: SubscriptionService, useValue: subscriptionSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionBillingHistoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set breadcrumbs on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
  });

  it('should initialize statusFilter to "all"', () => {
    expect(component.statusFilter).toBe('all');
  });

  it('should initialize searchTerm as empty string', () => {
    expect(component.searchTerm).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should map the 4 invoices to billing records', () => {
    expect(component.isLoading).toBeFalse();
    expect(component.records.length).toBe(4);
    expect(component.records.map(r => r.status)).toEqual(['paid', 'pending', 'failed', 'paid']);
  });

  it('should build plan names from plan list, cycle and change type', () => {
    expect(component.records[0].planName).toBe('Starter · 1 month · new');
    expect(component.records[1].planName).toBe('Growth · 1 year · upgrade');
    expect(component.records[2].planName).toBe('Message pack (+100 messages)');
  });

  it('should derive the payment method', () => {
    expect(component.getPaymentLabel(component.records[0])).toBe('Razorpay');
    expect(component.getPaymentLabel(component.records[3])).toBe('Assigned by Zeste');
  });

  it('should show no records when invoice loading is unsuccessful', () => {
    subscriptionSpy.fetchInvoicesFromApi.and.returnValue(of({ success: false, message: 'err', status: 500, data: [] }));
    component.loadInvoices();
    expect(component.records).toEqual([]);
  });

  it('should return all records when statusFilter is "all"', () => {
    expect(component.filteredRecords.length).toBe(4);
  });

  it('should filter records by status', () => {
    component.statusFilter = 'paid';
    expect(component.filteredRecords.length).toBe(2);
    expect(component.filteredRecords.every(r => r.status === 'paid')).toBeTrue();
  });

  it('should filter records by searchTerm on plan name or invoice number', () => {
    component.searchTerm = 'Growth';
    expect(component.filteredRecords.map(r => r.id)).toEqual(['i2']);
    component.searchTerm = 'inv/003';
    expect(component.filteredRecords.map(r => r.id)).toEqual(['i3']);
  });

  it('should search from the first page and sort by amount', () => {
    component.pageIndex = 2;
    component.onSearchChange('inv');
    expect(component.pageIndex).toBe(0);
    component.sortBy('amount');
    expect(component.filteredRecords.map(r => r.amount)).toEqual([0, 200, 500, 1000]);
  });

  it('should report a failed load instead of "No Plan"', () => {
    subscriptionSpy.fetchInvoicesFromApi.and.returnValue(of({ success: false, message: 'err', status: 500, data: [] }));
    component.retry();
    expect(component.loadFailed).toBeTrue();
  });

  it('should reset to defaults on onReset()', () => {
    component.searchTerm = 'test';
    component.statusFilter = 'failed';
    component.pageIndex = 3;
    component.pageSize = 25;
    component.onReset();
    expect(component.searchTerm).toBe('');
    expect(component.statusFilter).toBe('all');
    expect(component.pageIndex).toBe(0);
    expect(component.pageSize).toBe(5);
  });

  it('should return current plan name from the current subscription', () => {
    expect(component.currentPlanName).toBe('Growth');
  });

  it('should return renewal date from the subscription billing end date', () => {
    expect(component.renewalDate).toEqual(new Date('2026-01-01T00:00:00Z'));
  });

  it('should calculate totalPaidAmount correctly', () => {
    expect(component.totalPaidAmount).toBe(1000);
  });

  it('should count only pending invoices as outstanding', () => {
    expect(component.totalOutstandingAmount).toBe(500);
  });

  it('should return correct status label', () => {
    expect(component.getStatusLabel('paid')).toBe('Paid');
    expect(component.getStatusLabel('pending')).toBe('Pending');
    expect(component.getStatusLabel('failed')).toBe('Failed');
    expect(component.getStatusLabel('refunded')).toBe('Refunded');
  });

  it('should return correct status icon', () => {
    expect(component.getStatusIcon('paid')).toBe('bi-check-circle');
    expect(component.getStatusIcon('pending')).toBe('bi-hourglass-split');
    expect(component.getStatusIcon('failed')).toBe('bi-x-circle');
    expect(component.getStatusIcon('refunded')).toBe('bi-arrow-counterclockwise');
  });

  it('should update pageIndex on onPageChange()', () => {
    component.onPageChange(2);
    expect(component.pageIndex).toBe(2);
  });

  it('should track records by id via trackByRecordId()', () => {
    expect(component.trackByRecordId(0, component.records[0])).toBe(component.records[0].id);
  });

  it('should show an error when the invoice PDF download fails', () => {
    subscriptionSpy.downloadInvoicePdf.and.returnValue(throwError(() => new Error('boom')));
    component.downloadInvoice(component.records[0]);
    expect(subscriptionSpy.downloadInvoicePdf).toHaveBeenCalledWith('i1');
    expect(component.downloadingId).toBeNull();
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Invoice could not be downloaded.', 'ERROR');
  });

  it('should show an error when the download is not a PDF', () => {
    subscriptionSpy.downloadInvoicePdf.and.returnValue(of(new Blob(['{}'], { type: 'application/json' })));
    component.viewInvoice(component.records[0]);
    expect(apiServiceSpy.openSnackBar).toHaveBeenCalledWith('Invoice could not be downloaded.', 'ERROR');
  });
});

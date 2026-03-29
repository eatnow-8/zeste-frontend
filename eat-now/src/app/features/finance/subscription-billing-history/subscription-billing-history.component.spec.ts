import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionBillingHistoryComponent } from './subscription-billing-history.component';
import { Router } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('SubscriptionBillingHistoryComponent', () => {
  let component: SubscriptionBillingHistoryComponent;
  let fixture: ComponentFixture<SubscriptionBillingHistoryComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      declarations: [SubscriptionBillingHistoryComponent],
      providers: [
        { provide: Router, useValue: routerSpy }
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

  it('should initialize statusFilter to "all"', () => {
    expect(component.statusFilter).toBe('all');
  });

  it('should initialize searchTerm as empty string', () => {
    expect(component.searchTerm).toBe('');
  });

  it('should initialize pageSize to 5', () => {
    expect(component.pageSize).toBe(5);
  });

  it('should have 4 billing records', () => {
    expect(component.records.length).toBe(4);
  });

  it('should return all records when statusFilter is "all"', () => {
    expect(component.filteredRecords.length).toBe(4);
  });

  it('should filter records by status', () => {
    component.statusFilter = 'paid';
    expect(component.filteredRecords.every(r => r.status === 'paid')).toBeTrue();
  });

  it('should filter records by searchTerm', () => {
    component.searchTerm = 'Growth';
    const filtered = component.filteredRecords;
    expect(filtered.every(r => r.planName === 'Growth')).toBeTrue();
  });

  it('should cycle statusFilter on onFilter()', () => {
    expect(component.statusFilter).toBe('all');
    component.onFilter();
    expect(component.statusFilter).toBe('paid');
    component.onFilter();
    expect(component.statusFilter).toBe('pending');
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

  it('should return current plan name from first record', () => {
    expect(component.currentPlanName).toBe(component.records[0].planName);
  });

  it('should return renewal date from first record', () => {
    expect(component.renewalDate).toEqual(component.records[0].periodTo);
  });

  it('should calculate totalPaidAmount correctly', () => {
    const expected = component.records.filter(r => r.status === 'paid').reduce((sum, r) => sum + r.amount, 0);
    expect(component.totalPaidAmount).toBe(expected);
  });

  it('should calculate totalOutstandingAmount for pending/failed', () => {
    const expected = component.records.filter(r => r.status === 'pending' || r.status === 'failed').reduce((sum, r) => sum + r.amount, 0);
    expect(component.totalOutstandingAmount).toBe(expected);
  });

  it('should return correct status label', () => {
    expect(component.getStatusLabel('paid')).toBe('Paid');
    expect(component.getStatusLabel('pending')).toBe('Pending');
    expect(component.getStatusLabel('failed')).toBe('Failed');
    expect(component.getStatusLabel('refunded')).toBe('Refunded');
  });

  it('should return correct status icon', () => {
    expect(component.getStatusIcon('paid')).toBe('bi-check-circle-fill');
    expect(component.getStatusIcon('pending')).toBe('bi-hourglass-split');
    expect(component.getStatusIcon('failed')).toBe('bi-x-circle-fill');
    expect(component.getStatusIcon('refunded')).toBe('bi-arrow-counterclockwise');
  });

  it('should update pageIndex on onPageChange()', () => {
    component.onPageChange(2);
    expect(component.pageIndex).toBe(2);
  });

  it('should track records by id via trackByRecordId()', () => {
    expect(component.trackByRecordId(0, component.records[0])).toBe(component.records[0].id);
  });
});

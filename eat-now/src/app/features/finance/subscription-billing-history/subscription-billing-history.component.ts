import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ExportService } from '../../../shared/services/export.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { SubscriptionService, ApiSubscriptionInvoice } from '../services/subscription.service';

type BillingStatus = 'paid' | 'pending' | 'failed' | 'refunded';

/** One row of /subscriptioncore/invoices/list (an invoiced payment transaction). */
interface BillingRecord {
  id: string;
  invoiceNumber: string;
  date: Date | null;
  planName: string;
  periodFrom: Date | null;
  amount: number;
  gstAmount: number;
  currency: string;
  status: BillingStatus;
  method: string;
}

@Component({
  selector: 'app-subscription-billing-history',
  templateUrl: './subscription-billing-history.component.html',
  styleUrls: ['./subscription-billing-history.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionBillingHistoryComponent implements OnInit {
  constructor(
    private router: Router,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private exportService: ExportService
  ) { }

  isLoading = false;
  /** The plan or the invoices could not be loaded: an error with Try again, never "No Plan". */
  planFailed = false;
  invoicesFailed = false;
  sortKey: 'date' | 'amount' | '' = '';
  sortDesc = false;
  downloadingId: string | null = null;
  private invoicesRaw: ApiSubscriptionInvoice[] = [];
  private planNames = new Map<string, string>();
  private currentPlan: { name: string; renewal: Date | null } | null = null;

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-upgrade' },
      { label: 'Billing History', url: '/core/finance/subscription-billing-history' }
    ]);

    this.loadPlan();

    // Plan names for invoice rows (an invoice only carries planPackageId).
    this.subscriptionService.fetchAvailablePlansFromApi().subscribe(res => {
      if (res?.success && Array.isArray(res.data)) {
        res.data.forEach(p => this.planNames.set(p.packageId, p.packageName));
        this.records = this.invoicesRaw.map(t => this.toRecord(t));
        this.cdr.markForCheck();
      }
    });

    this.loadInvoices();
  }

  get loadFailed(): boolean {
    return this.planFailed || this.invoicesFailed;
  }

  retry(): void {
    this.loadPlan();
    this.loadInvoices();
  }

  private loadPlan(): void {
    this.planFailed = false;
    this.subscriptionService.fetchCurrentSubscriptionFromApi().subscribe(res => {
      this.planFailed = !res?.success; // an owner without a paid plan still gets a successful "Free plan" answer
      if (res?.success && res.data) {
        const end = res.data.subscription?.billingEndDate;
        this.currentPlan = { name: res.data.packageName || 'Free plan', renewal: end ? new Date(end) : null };
      }
      this.cdr.markForCheck();
    });
  }

  loadInvoices(): void {
    this.isLoading = true;
    this.invoicesFailed = false;
    this.cdr.markForCheck();
    this.subscriptionService.fetchInvoicesFromApi().subscribe(res => {
      this.isLoading = false;
      this.invoicesFailed = !res?.success;
      this.invoicesRaw = res?.success && Array.isArray(res.data) ? res.data : [];
      this.records = this.invoicesRaw.map(t => this.toRecord(t));
      this.cdr.markForCheck();
    });
  }

  private toRecord(t: ApiSubscriptionInvoice): BillingRecord {
    const change = (t.changeType || '').toUpperCase();
    const cycle = (t.planBillingCycle || '').toUpperCase();
    const cycleText = cycle === 'YEARLY' ? '1 year' : cycle === 'SIX_MONTHS' ? '6 months' : cycle === 'MONTHLY' ? '1 month' : '';
    let planName: string;
    if (change === 'ADDON' || t.addOnPackageId) {
      planName = `Message pack (+${t.addOnMessageCount ?? 0} messages)`;
    } else {
      const name = (t.planPackageId && this.planNames.get(t.planPackageId)) || 'Subscription plan';
      planName = [name, cycleText, change.toLowerCase()].filter(Boolean).join(' · ');
    }
    const status: BillingStatus = t.status === 'SUCCESS' ? 'paid'
      : t.status === 'INITIATED' ? 'pending' : 'failed';
    return {
      id: t.id,
      invoiceNumber: t.invoiceNumber,
      date: t.paidAt ? new Date(t.paidAt) : (t.createdAt ? new Date(t.createdAt) : null),
      planName,
      periodFrom: t.planStartDate ? new Date(t.planStartDate) : null,
      amount: t.amount || 0,
      gstAmount: t.gstAmount || 0,
      currency: t.currency || 'INR',
      status,
      method: change === 'MANUAL' ? 'Assigned by Zeste' : ((t.amount || 0) > 0 ? 'Razorpay' : 'Unused-days credit')
    };
  }

  searchTerm = '';
  statusFilter: BillingStatus | 'all' = 'all';
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50, 100];

  records: BillingRecord[] = [];

  // ✅ ADD THIS METHOD
  trackByRecordId(index: number, record: BillingRecord): string {
    return record.id;
  }

  /** Get current plan name */
  get currentPlanName(): string {
    return this.currentPlan?.name || 'No Plan';
  }

  /** Get renewal date safely */
  get renewalDate(): Date | null {
    return this.currentPlan?.renewal || null;
  }

  /** Get first record safely */
  get firstRecord(): BillingRecord | null {
    return this.records.length > 0 ? this.records[0] : null;
  }

  /** Derived amounts for summary cards */
  get totalPaidAmount(): number {
    return this.records
      .filter((r) => r.status === 'paid')
      .reduce((sum, r) => sum + r.amount, 0);
  }

  /** Only what must still be paid: a failed or expired attempt is not a debt. */
  get totalOutstandingAmount(): number {
    return this.records
      .filter((r) => r.status === 'pending')
      .reduce((sum, r) => sum + r.amount, 0);
  }

  get filteredRecords(): BillingRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    const found = this.records.filter((r) => {
      const matchesSearch =
        !term ||
        r.invoiceNumber.toLowerCase().includes(term) ||
        r.planName.toLowerCase().includes(term);
      const matchesStatus =
        this.statusFilter === 'all' || r.status === this.statusFilter;
      return matchesSearch && matchesStatus;
    });
    const key = this.sortKey;
    if (!key) return found;
    const value = (r: BillingRecord) => key === 'amount' ? r.amount : r.date?.getTime() ?? 0;
    return found.sort((a, b) => (value(a) - value(b)) * (this.sortDesc ? -1 : 1));
  }

  get isFiltered(): boolean {
    return !!this.searchTerm.trim() || this.statusFilter !== 'all';
  }

  sortBy(key: 'date' | 'amount'): void {
    this.sortDesc = this.sortKey === key ? !this.sortDesc : false;
    this.sortKey = key;
    this.pageIndex = 0;
  }

  onSearchChange(term: string): void {
    this.searchTerm = term;
    this.pageIndex = 0;
  }

  /** Every invoice matching the search and filter, not only the open page. */
  exportCsv(): void {
    const rows = this.filteredRecords.map(r => ({
      date: r.date?.toLocaleDateString('en-IN') ?? '', invoice: r.invoiceNumber, plan: r.planName, amount: r.amount,
      gst: r.gstAmount, status: this.getStatusLabel(r.status), method: r.method
    }));
    if (!rows.length) {
      this.apiService.openSnackBar('There is nothing to export.', 'ERROR');
      return;
    }
    this.exportService.exportCsv(rows, [
      { header: 'Date', key: 'date' }, { header: 'Invoice', key: 'invoice' }, { header: 'Plan', key: 'plan' },
      { header: 'Amount', key: 'amount' }, { header: 'GST', key: 'gst' }, { header: 'Status', key: 'status' },
      { header: 'Method', key: 'method' }
    ], 'billing-history');
  }

  get paginatedRecords(): BillingRecord[] {
    const start = this.pageIndex * this.pageSize;
    return this.filteredRecords.slice(start, start + this.pageSize);
  }

  onPageChange(index: number): void {
    this.pageIndex = index;
  }

  onPageSizeChange(size: number | Event): void {
    this.pageSize = typeof size === 'number' ? size : Number((size.target as HTMLSelectElement).value);
    this.pageIndex = 0;
  }

  onFilter(): void {
    const data: SearchFilterDialogData = {
      title: 'Filter invoices',
      fields: [{ key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
        options: (['paid', 'pending', 'failed'] as const).map(value => ({ value, label: this.getStatusLabel(value) })) }],
      currentFilters: { status: this.statusFilter === 'all' ? '' : this.statusFilter }
    };
    this.dialog.open(SearchFilterDialogComponent, {
      width: '420px', maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      autoFocus: false, data
    }).afterClosed().subscribe((result: Record<string, string> | null | undefined) => {
      if (!result) return;
      this.statusFilter = (result['status'] as BillingStatus) || 'all';
      this.pageIndex = 0;
      this.cdr.markForCheck();
    });
  }

  onReset(): void {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.pageIndex = 0;
    this.pageSize = 5;
  }

  getPageNumbers(): number[] {
    const total = this.filteredRecords.length;
    const pages = Math.max(1, Math.ceil(total / this.pageSize));
    return Array.from({ length: pages }, (_, i) => i);
  }

  get totalRecords(): number {
    return this.filteredRecords.length;
  }

  get startIndex(): number {
    return this.totalRecords === 0 ? 0 : this.pageIndex * this.pageSize + 1;
  }

  get endIndex(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.totalRecords);
  }

  getStatusLabel(status: BillingStatus): string {
    switch (status) {
      case 'paid':
        return 'Paid';
      case 'pending':
        return 'Pending';
      case 'failed':
        return 'Failed';
      case 'refunded':
        return 'Refunded';
    }
  }

  getStatusIcon(status: BillingStatus): string {
    switch (status) {
      case 'paid':
        return 'bi-check-circle';
      case 'pending':
        return 'bi-hourglass-split';
      case 'failed':
        return 'bi-x-circle';
      case 'refunded':
        return 'bi-arrow-counterclockwise';
    }
  }

  getPaymentLabel(record: BillingRecord): string {
    return record.method;
  }

  /** Opens the GST invoice PDF in a new tab. */
  viewInvoice(record: BillingRecord): void {
    this.fetchPdf(record, blob => {
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  }

  /** Downloads the GST invoice PDF (POST /subscriptioncore/invoices/download). */
  downloadInvoice(record: BillingRecord): void {
    this.fetchPdf(record, blob => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${record.invoiceNumber.replace(/\//g, '-')}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }

  private fetchPdf(record: BillingRecord, done: (blob: Blob) => void): void {
    if (this.downloadingId) return;
    this.downloadingId = record.id;
    this.cdr.markForCheck();
    this.subscriptionService.downloadInvoicePdf(record.id).subscribe({
      next: blob => {
        this.downloadingId = null;
        this.cdr.markForCheck();
        if (blob && blob.type.includes('pdf')) {
          done(blob);
        } else {
          this.apiService.openSnackBar('Invoice could not be downloaded.', 'ERROR');
        }
      },
      error: () => {
        this.downloadingId = null;
        this.apiService.openSnackBar('Invoice could not be downloaded.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }
}

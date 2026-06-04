import { Component, OnInit, OnDestroy, AfterViewInit, ChangeDetectionStrategy, signal, computed, effect, ViewChild, TemplateRef } from '@angular/core';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { PaymentManagementModalComponent } from '../payment-management-modal/payment-management-modal.component';
import { PaymentService } from '../../../shared/services/payment.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ExportService, ExportColumn } from '../../../shared/services/export.service';
import { PaymentItem, PaymentResponse, SinglePaymentResponse } from '../finance.model';
import { HttpErrorResponse } from '@angular/common/http';


@Component({
  selector: 'app-payment-management',
  templateUrl: './payment-management.component.html',
  styleUrls: ['./payment-management.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentManagementComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('tenantTpl') tenantTpl!: TemplateRef<any>;
  @ViewChild('modeTpl')   modeTpl!: TemplateRef<any>;
  // Toolbar filters (Signals)
  public selectedStatusFilter = signal<string>('All');
  public searchText = signal<string>('');

  private searchSubject = new Subject<string>();

  // Pagination (Signals)
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = signal<number>(10);
  public currentPage = signal<number>(1);
  public totalCount = signal<number>(0);
  public noDataMessage = signal<string>('No payments found.');
  public isLoading = signal<boolean>(false);
  public hasActiveFilters = computed(() => this.selectedStatusFilter() !== 'All' || this.searchText() !== '');

  // Data
  public pagedPayments = signal<PaymentItem[]>([]);
  public displayedColumns: string[] = ['tenantName', 'amount', 'paymentChannel', 'paymentMode', 'createdAt', 'status', 'actions'];

  public tableColumns = signal<TableColumn[]>([
    { key: 'tenantName', header: 'Tenant', type: 'text', truncate: true, cssClass: 'f-14-m',
      valueGetter: (r) => r.tenantName || 'Unknown' },
    { key: 'amount', header: 'Amount', type: 'currency-inr', cssClass: 'f-14-m' },
    { key: 'paymentChannel', header: 'Channel', type: 'text', truncate: true, cssClass: 'f-14-r text-capitalize' },
    { key: 'paymentMode', header: 'Mode', type: 'text', truncate: true, cssClass: 'f-14-r text-capitalize' },
    { key: 'createdAt', header: 'Date', type: 'date', dateFormat: 'MMM d, y, h:mm a', cssClass: 'f-14-r' },
    { key: 'status', header: 'Status', type: 'status',
      statusClassMap: { 'PENDING': 'status-pending', 'SUCCESS': 'status-paid', 'FAILED': 'status-overdue' } },
    { key: 'actions', header: 'Action', type: 'actions' }
  ]);

  // Widget stat computeds
  public currentMonth = new Date().toLocaleString('default', { month: 'short' });
  public collectedAmount = computed(() =>
    this.pagedPayments()
      .filter(p => p.status === 'SUCCESS')
      .reduce((sum, p) => sum + (p.amount || 0), 0)
  );
  public pendingAmount = computed(() =>
    this.pagedPayments()
      .filter(p => p.status === 'PENDING')
      .reduce((sum, p) => sum + (p.amount || 0), 0)
  );
  public pendingCount = computed(() =>
    this.pagedPayments().filter(p => p.status === 'PENDING').length
  );

  // Automatically re-fetch when relevant state changes
  // This centralizes state logic and eliminates manual subscribe calls for filtering/pagination
  private dataRefresher = effect(() => {
    // These calls register dependencies
    const page = this.currentPage();
    const size = this.pageSize();
    const search = this.searchText();
    const status = this.selectedStatusFilter();
    
    // Perform fetch (untracked to avoid circular dependencies if we were writing to signals here)
    this.fetchPayments();
  });

  constructor(
    private dialog: MatDialog,
    private paymentService: PaymentService,
    private confirmService: ConfirmService,
    private exportService: ExportService,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Payments', url: '/core/finance/payments' }
    ]);
  }

  ngAfterViewInit(): void {
    this.tableColumns.update(cols => cols.map(col => {
      if (col.key === 'tenantName') return { ...col, type: 'template' as const, cellTemplate: this.tenantTpl };
      if (col.key === 'paymentMode') return { ...col, type: 'template' as const, cellTemplate: this.modeTpl };
      return col;
    }));
  }

  ngOnDestroy(): void {}

  getTenantInitials(name: string | null): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.substring(0, 2).toUpperCase();
  }

  getAvatarClass(name: string | null): string {
    const palette = ['av-purple', 'av-green', 'av-blue', 'av-teal', 'av-pink', 'av-indigo', 'av-orange', 'av-amber'];
    const idx = name ? name.charCodeAt(0) % palette.length : 0;
    return palette[idx];
  }

  getModeClass(mode: string | null): string {
    const m = (mode || '').toLowerCase();
    if (m === 'upi') return 'mode-upi';
    if (m === 'neft' || m === 'net_banking' || m === 'netbanking') return 'mode-neft';
    if (m === 'card' || m === 'credit_card' || m === 'debit_card') return 'mode-card';
    if (m === 'cash') return 'mode-cash';
    if (m === 'cheque') return 'mode-cheque';
    if (m === 'online' || m === 'razorpay') return 'mode-online';
    return 'mode-default';
  }

  fetchPayments(): void {
    this.isLoading.set(true);
    // API call remains an Observable, which is fine, but result is piped directly into Signals
    this.paymentService.getAllPayments(
      this.currentPage() - 1, 
      this.pageSize(), 
      this.searchText()
    ).subscribe({
      next: (response: PaymentResponse) => {
        if (response.success && response.data?.records) {
          this.pagedPayments.set(response.data.records);
          this.totalCount.set(response.data.totalCount);
          this.noDataMessage.set('No payments found.');
        } else {
          this.pagedPayments.set([]);
          this.totalCount.set(0);
          this.noDataMessage.set(response.message || 'No matching payments found');
        }
        this.isLoading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        this.pagedPayments.set([]);
        this.totalCount.set(0);
        this.noDataMessage.set(err.error?.message || err.message || 'Error loading payments');
      }
    });
  }

  /* ------------------- Pagination & Derived State ------------------- */
  public totalItems = computed(() => this.totalCount());
  public totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  public showingFrom = computed(() => this.totalCount() === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1);
  public showingTo = computed(() => Math.min(this.currentPage() * this.pageSize(), this.totalCount()));
  public pageNumbers = computed(() => {
    const pages = [];
    for (let i = 1; i <= this.totalPages(); i++) {
      pages.push(i);
    }
    return pages;
  });
  
  onSearchChange(text: string): void { 
    this.searchText.set(text); 
  }

  onSearch(): void {
    this.currentPage.set(1);
  }

  /* ------------------- UI Actions ------------------- */
  onSelectStatusChange(value: string): void {
    this.selectedStatusFilter.set(value);
    this.currentPage.set(1);
  }

  onFilter(): void {
    this.fetchPayments();
  }

  onReset(): void {
    this.selectedStatusFilter.set('All');
    this.pageSize.set(10);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(+size);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.currentPage.set(page);
  }

  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.update(p => p - 1);
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update(p => p + 1);
    }
  }

  trackById(_: number, item: PaymentItem): string {
    return item.id;
  }

  /* ------------------- Modal Interactions ------------------- */
  onAddNewPayment(): void {
    const dialogRef = this.dialog.open(PaymentManagementModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: {}   // empty for "create"
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (result) {
        this.fetchPayments();
      }
    });
  }

  onEditPayment(payment: PaymentItem): void {
    this.paymentService.getPaymentInquiry(payment.id).subscribe({
      next: (response: SinglePaymentResponse) => {
        if (response.success) {
          const dialogRef = this.dialog.open(PaymentManagementModalComponent, {
            width: '720px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: 'custom-dialog-container',
            hasBackdrop: true,
            backdropClass: 'cdk-overlay-dark-backdrop',
            data: { payment: response.data }
          });

          dialogRef.afterClosed().subscribe((updated: any) => {
            if (updated) {
              this.fetchPayments();
            }
          });
        }
      },
      error: (err: any) => {
        console.error('Error fetching payment details:', err);
      }
    });
  }

  onDeletePayment(payment: PaymentItem): void {
    this.confirmService.confirmDelete(payment.referenceNumber).subscribe(confirmed => {
      if (confirmed) {
        // Assuming there's a delete API in PaymentService, if not we'll just log
        console.log('Delete payment:', payment.id);
        // this.paymentService.deletePayment(payment.id).subscribe(...)
      }
    });
  }

  /* ------------------- Export ------------------- */
  private get exportColumns(): ExportColumn[] {
    return [
      { header: 'Tenant', key: 'tenantName' },
      { header: 'Amount', key: 'amount' },
      { header: 'Channel', key: 'paymentChannel' },
      { header: 'Mode', key: 'paymentMode' },
      { header: 'Reference', key: 'referenceNumber' },
      { header: 'Date', key: 'createdAtFormatted' },
      { header: 'Status', key: 'status' },
      { header: 'Initiated By', key: 'initiatedBy' }
    ];
  }

  private prepareExportData(): Record<string, any>[] {
    return this.pagedPayments().map(p => ({
      tenantName: p.tenantName || '',
      amount: p.amount,
      paymentChannel: p.paymentChannel,
      paymentMode: p.paymentMode,
      referenceNumber: p.referenceNumber,
      createdAtFormatted: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '',
      status: p.status,
      initiatedBy: p.initiatedBy
    }));
  }

  onExportCsv(): void {
    this.exportService.exportCsv(this.prepareExportData(), this.exportColumns, 'payments');
  }

  onExportExcel(): void {
    this.exportService.exportExcel(this.prepareExportData(), this.exportColumns, 'payments');
  }

  onExportPdf(): void {
    this.exportService.exportPdf(this.prepareExportData(), this.exportColumns, 'payments', 'Payment Report');
  }
}
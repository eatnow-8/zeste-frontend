import { Component, OnInit, OnDestroy, AfterViewInit, ChangeDetectionStrategy, signal, computed, effect, ViewChild, TemplateRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { Observable, Subscription, firstValueFrom } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { PaymentManagementModalComponent } from '../payment-management-modal/payment-management-modal.component';
import { PaymentService, PaymentSummary } from '../../../shared/services/payment.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ExportService, ExportColumn } from '../../../shared/services/export.service';
import { PaymentItem, PaymentResponse, SinglePaymentResponse } from '../finance.model';
import { LoginService } from '../../../auth/login.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { RefundDialogComponent, RefundDialogData, RefundDialogResult } from '../refund-dialog/refund-dialog.component';
import { canDownloadReceipt, canRefundPayment, refundedRupees } from '../refund-dialog/refund.utils';
import { onSearchParam } from '../../../common-library/utils/search-param';
import { ActivatedRoute } from '@angular/router';


@Component({
  selector: 'app-payment-management',
  templateUrl: './payment-management.component.html',
  styleUrls: ['./payment-management.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentManagementComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('tenantTpl') tenantTpl!: TemplateRef<any>;
  @ViewChild('modeTpl')   modeTpl!: TemplateRef<any>;
  @ViewChild('refundTpl') refundTpl!: TemplateRef<any>;
  @ViewChild('actionsTpl') actionsTpl!: TemplateRef<any>;
  private readonly destroyRef = inject(DestroyRef);
  /** Refunds need owner / finance rights (BILLING:APPROVE). */
  public readonly canApproveRefunds: boolean;
  // Toolbar filters (Signals)
  public selectedStatusFilter = signal<string>('All');
  public searchText = signal<string>('');

  // Pagination (Signals)
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = signal<number>(10);
  public currentPage = signal<number>(1);
  public totalCount = signal<number>(0);
  /** The list could not be loaded: an error with Try again stays on the page. */
  public loadFailed = signal<boolean>(false);
  public isLoading = signal<boolean>(false);
  public selectedModeFilter = signal<string>('');
  public hasActiveFilters = computed(() => this.selectedStatusFilter() !== 'All' || this.selectedModeFilter() !== '' || this.searchText() !== '');
  public activeFilterCount = computed(() => (this.selectedStatusFilter() !== 'All' ? 1 : 0) + (this.selectedModeFilter() ? 1 : 0));
  private listSub?: Subscription;
  private readonly snackBar = inject(MatSnackBar);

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
      statusClassMap: { 'PENDING': 'status-pending', 'SUCCESS': 'status-paid', 'FAILED': 'status-overdue', 'REFUNDED': 'status-waived' } },
    { key: 'refundedPaise', header: 'Refunded', type: 'text', cssClass: 'f-14-r',
      valueGetter: (r: PaymentItem) => refundedRupees(r) > 0 ? `₹${refundedRupees(r).toLocaleString('en-IN')}` : '-' },
    { key: 'actions', header: 'Action', type: 'template', cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
  ]);

  // Widget stat computeds
  public currentMonth = new Date().toLocaleString('default', { month: 'short' });
  /** Server totals; null until loaded (or when they could not be). */
  public summary = signal<PaymentSummary | null>(null);

  // Automatically re-fetch when relevant state changes
  // This centralizes state logic and eliminates manual subscribe calls for filtering/pagination
  private dataRefresher = effect(() => {
    // Perform fetch (untracked to avoid circular dependencies if we were writing to signals here)
    // fetchPayments() writes the isLoading signal; without allowSignalWrites Angular throws NG0600
    // and the list never loads.
    this.fetchPayments(); // reads page, size, search and filters, so any change fetches again
  }, { allowSignalWrites: true });

  constructor(
    private dialog: MatDialog,
    private paymentService: PaymentService,
    private confirmService: ConfirmService,
    private exportService: ExportService,
    private breadcrumbService: BreadcrumbService,
    private loginService: LoginService,
    private router: Router
  ) {
    this.canApproveRefunds = this.loginService.hasPermission('BILLING', 'APPROVE');
  }

  private readonly searchRoute = inject(ActivatedRoute);
  private readonly searchDestroy = inject(DestroyRef);

  ngOnInit(): void {
    // The CEO's Transactions are the plan payments hostel owners make to Zeste, not hostel rent.
    if (this.loginService.hasAnyRole(['CEO'])) {
      this.router.navigate(['/core/finance/plan-payments'], { replaceUrl: true });
      return;
    }
    this.loadSummary();
    onSearchParam(this.searchRoute, this.searchDestroy, q => { this.searchText.set(q); this.currentPage.set(1); });
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Transactions', url: '/core/finance/payments' }
    ]);
  }

  ngAfterViewInit(): void {
    this.tableColumns.update(cols => cols.map(col => {
      if (col.key === 'tenantName') return { ...col, type: 'template' as const, cellTemplate: this.tenantTpl };
      if (col.key === 'paymentMode') return { ...col, type: 'template' as const, cellTemplate: this.modeTpl };
      if (col.key === 'refundedPaise') return { ...col, type: 'template' as const, cellTemplate: this.refundTpl };
      if (col.key === 'actions') return { ...col, cellTemplate: this.actionsTpl };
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

  /** Status and payment channel are filtered by the server, over all rows. */
  private query(page: number, size: number): Observable<PaymentResponse> {
    const search = this.searchText();
    const filters: Record<string, string> = {};
    if (this.selectedStatusFilter() !== 'All') filters['status'] = this.selectedStatusFilter();
    if (this.selectedModeFilter()) filters['paymentChannel'] = this.selectedModeFilter();
    if (!Object.keys(filters).length) return this.paymentService.getAllPayments(page, size, search);
    if (search.trim()) filters['tenantName'] = search.trim();
    return this.paymentService.searchPayments(filters, page, size);
  }

  fetchPayments(): void {
    this.isLoading.set(true);
    this.loadFailed.set(false);
    this.listSub?.unsubscribe(); // an older, slower answer must not replace a newer one
    this.listSub = this.query(this.currentPage() - 1, this.pageSize()).subscribe({
      next: (response: PaymentResponse) => {
        const ok = !!response.success && !!response.data?.records;
        this.pagedPayments.set(ok ? response.data!.records : []);
        this.totalCount.set(ok ? response.data!.totalCount : 0);
        this.loadFailed.set(!ok);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.pagedPayments.set([]);
        this.totalCount.set(0);
        this.loadFailed.set(true);
      }
    });
  }

  loadSummary(): void {
    this.paymentService.getPaymentSummary().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => this.summary.set(res?.success && res.data ? res.data : null),
      error: () => this.summary.set(null)
    });
  }

  reload(): void {
    this.fetchPayments();
    this.loadSummary();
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
    this.currentPage.set(1);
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
    const data: SearchFilterDialogData = {
      title: 'Filter transactions',
      fields: [
        { key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
          options: [['PENDING', 'Pending'], ['SUCCESS', 'Success'], ['FAILED', 'Failed'], ['REFUNDED', 'Refunded']]
            .map(([value, label]) => ({ value, label })) },
        { key: 'mode', label: 'Payment mode', type: 'select', icon: 'bi-wallet2',
          options: [['CASH', 'Cash'], ['UPI', 'UPI'], ['BANK_TRANSFER', 'Bank transfer'], ['QR', 'QR'], ['RAZORPAY', 'Online (Razorpay)']]
            .map(([value, label]) => ({ value, label })) }
      ],
      currentFilters: {
        status: this.selectedStatusFilter() === 'All' ? '' : this.selectedStatusFilter(),
        mode: this.selectedModeFilter()
      }
    };
    this.dialog.open(SearchFilterDialogComponent, {
      width: '420px', maxWidth: '100vw', height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true, disableClose: false, autoFocus: false, data
    }).afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: Record<string, string> | null | undefined) => {
        if (!result) return;
        this.selectedStatusFilter.set(result['status'] || 'All');
        this.selectedModeFilter.set(result['mode'] || '');
        this.currentPage.set(1);
      });
  }

  onReset(): void {
    this.searchText.set('');
    this.selectedStatusFilter.set('All');
    this.selectedModeFilter.set('');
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

  /* ------------------- Row helpers ------------------- */
  canRefund(payment: PaymentItem): boolean {
    return this.canApproveRefunds && canRefundPayment(payment);
  }

  canDownloadReceipt(payment: PaymentItem): boolean {
    return canDownloadReceipt(payment);
  }

  refundedAmount(payment: PaymentItem): number {
    return refundedRupees(payment);
  }

  /* ------------------- Modal Interactions ------------------- */
  /**
   * Payments are recorded against a rent / deposit ledger (payments/offline needs the ledgerId),
   * so "Record payment" goes to the fee ledger where the ledger row is picked.
   */
  onAddNewPayment(): void {
    this.router.navigate(['/core/finance/fee-ledger']);
  }

  /** Opens the read-only payment details (fresh from payments/inquiry). */
  onViewPayment(payment: PaymentItem): void {
    this.paymentService.getPaymentInquiry(payment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: SinglePaymentResponse) => {
          if (!response?.success || !response.data) return;
          this.dialog.open(PaymentManagementModalComponent, {
            width: '720px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: 'custom-dialog-container',
            hasBackdrop: true,
            backdropClass: 'cdk-overlay-dark-backdrop',
            disableClose: false,
            autoFocus: false,
            data: { payment: response.data }
          }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((changed?: boolean) => {
            if (changed) this.reload();
          });
        },
        error: () => { /* ApiService already showed the message */ }
      });
  }

  onDownloadReceipt(payment: PaymentItem): void {
    this.paymentService.saveReceipt(payment.id, payment.receiptNumber || `receipt-${payment.id}`);
  }

  onRefund(payment: PaymentItem): void {
    if (!this.canRefund(payment)) return;
    this.dialog.open<RefundDialogComponent, RefundDialogData, RefundDialogResult>(RefundDialogComponent, {
      width: '560px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { payment }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.reload();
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

  /** Every payment matching the search and filter, not just the open page (the server caps a page at 500). */
  private async exportRows(): Promise<Record<string, any>[]> {
    const all: PaymentItem[] = [];
    for (let page = 0; ; page++) {
      const res = await firstValueFrom(this.query(page, 500));
      if (!res?.success || !res.data) throw new Error('Export failed'); // the interceptor already showed why
      all.push(...res.data.records);
      if (!res.data.records.length || all.length >= res.data.totalCount) break;
    }
    return all.map(p => ({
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

  private async export(write: (rows: Record<string, any>[]) => void): Promise<void> {
    try {
      const rows = await this.exportRows();
      if (rows.length) write(rows);
      else this.snackBar.open('There is nothing to export.', 'Close', { duration: 3000 });
    } catch { /* ApiService already showed the message */ }
  }

  onExportCsv(): Promise<void> {
    return this.export(rows => this.exportService.exportCsv(rows, this.exportColumns, 'payments'));
  }

  onExportExcel(): Promise<void> {
    return this.export(rows => this.exportService.exportExcel(rows, this.exportColumns, 'payments'));
  }

  onExportPdf(): Promise<void> {
    return this.export(rows => this.exportService.exportPdf(rows, this.exportColumns, 'payments', 'Payment Report'));
  }
}

import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { PaymentManagementModalComponent } from '../payment-management-modal/payment-management-modal.component';
import { PaymentService } from '../../../shared/services/payment.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ExportService, ExportColumn } from '../../../shared/services/export.service';

export interface PaymentItem {
  id: string;
  amount: number;
  childClientId: string;
  clientId: string;
  createdAt: string | Date;
  gatewayOrderId: any;
  gatewayPaymentId: any;
  initiatedBy: string;
  ledgerId: string;
  paymentChannel: string;
  paymentMode: string;
  referenceNumber: string;
  status: string;
  tenantId: string;
  tenantName: string | null;
}

@Component({
  selector: 'app-payment-management',
  templateUrl: './payment-management.component.html',
  styleUrls: ['./payment-management.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentManagementComponent implements OnInit, OnDestroy {
  // Toolbar filters
  public selectedStatusFilter: string = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalCount = 0;
  public noDataMessage: string = 'No payments found.';
  public isLoading = false;
  public hasActiveFilters = false;

  // Data
  public pagedPayments: PaymentItem[] = [];
  public displayedColumns: string[] = ['tenantName', 'amount', 'paymentChannel', 'paymentMode', 'createdAt', 'status', 'actions'];

  public tableColumns: TableColumn[] = [
    { key: 'tenantName', header: 'Tenant', type: 'text', truncate: true, cssClass: 'f-14-m',
      valueGetter: (r) => r.tenantName || 'Unknown' },
    { key: 'amount', header: 'Amount', type: 'currency-inr', cssClass: 'f-14-m' },
    { key: 'paymentChannel', header: 'Channel', type: 'text', truncate: true, cssClass: 'f-14-r text-capitalize' },
    { key: 'paymentMode', header: 'Mode', type: 'text', truncate: true, cssClass: 'f-14-r text-capitalize' },
    { key: 'createdAt', header: 'Date', type: 'date', dateFormat: 'MMM d, y, h:mm a', cssClass: 'f-14-r' },
    { key: 'status', header: 'Status', type: 'status',
      statusClassMap: { 'PENDING': 'status-pending', 'SUCCESS': 'status-paid', 'FAILED': 'status-overdue' } },
    { key: 'actions', header: 'Action', type: 'actions' }
  ];

  constructor(
    private dialog: MatDialog,
    private paymentService: PaymentService,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private exportService: ExportService
  ) { }

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.cdr.markForCheck();
    });
    this.fetchPayments();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  fetchPayments(): void {
    this.isLoading = true;
    this.paymentService.getAllPayments(this.currentPage - 1, this.pageSize, this.searchText).subscribe({
      next: (response: any) => {
        if (response.success && response.data?.records) {
          this.pagedPayments = response.data.records;
          this.totalCount = response.data.totalCount;
          this.noDataMessage = 'No payments found.';
        } else {
          this.pagedPayments = [];
          this.totalCount = 0;
          this.noDataMessage = response.message || 'No matching payments found';
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.pagedPayments = [];
        this.totalCount = 0;
        this.noDataMessage = err.error?.message || err.message || 'No matching payments found';
        this.cdr.markForCheck();
      }
    });
  }

  /* ------------------- Pagination Getters ------------------- */
  get totalItems(): number { return this.totalCount; }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCount / this.pageSize)); }
  get showingFrom(): number { return this.totalCount === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1; }
  get showingTo(): number { return Math.min(this.currentPage * this.pageSize, this.totalCount); }
  get pageNumbers(): number[] {
    const pages = [];
    for (let i = 1; i <= this.totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }

  get filteredPayments(): PaymentItem[] {
    if (!this.searchText.trim()) return this.pagedPayments;
    const q = this.searchText.trim().toLowerCase();
    return this.pagedPayments.filter(p =>
      (p.tenantName || '').toLowerCase().includes(q) ||
      (p.paymentChannel || '').toLowerCase().includes(q) ||
      (p.paymentMode || '').toLowerCase().includes(q) ||
      (p.referenceNumber || '').toLowerCase().includes(q)
    );
  }

  onSearchChange(text: string): void { this.searchSubject.next(text); }

  onSearch(): void {
    this.currentPage = 1;
    this.fetchPayments();
  }

  /* ------------------- UI Actions ------------------- */
  onSelectStatusChange(value: string): void {
    this.selectedStatusFilter = value;
    this.currentPage = 1;
    this.fetchPayments();
  }

  onFilter(): void {
    this.fetchPayments();
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.pageSize = 10;
    this.currentPage = 1;
    this.fetchPayments();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.fetchPayments();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.fetchPayments();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.fetchPayments();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.fetchPayments();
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
      next: (response: any) => {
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
    return this.pagedPayments.map(p => ({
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
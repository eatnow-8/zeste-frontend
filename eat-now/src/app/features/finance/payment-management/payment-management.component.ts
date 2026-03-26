import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { PaymentManagementModalComponent } from '../payment-management-modal/payment-management-modal.component';
import { PaymentService } from '../../../shared/services/payment.service';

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
  styleUrls: ['./payment-management.component.scss']
})
export class PaymentManagementComponent implements OnInit {
  // Toolbar filters
  public selectedStatusFilter: string = 'All';
  public searchText: string = '';

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 1;
  public totalCount = 0;

  // Data
  public pagedPayments: PaymentItem[] = [];
  public displayedColumns: string[] = ['tenantName', 'amount', 'paymentChannel', 'paymentMode', 'createdAt', 'status', 'actions'];

  constructor(
    private dialog: MatDialog,
    private paymentService: PaymentService
  ) { }

  ngOnInit(): void {
    this.fetchPayments();
  }

  fetchPayments(): void {
    this.paymentService.getAllPayments(this.currentPage - 1, this.pageSize).subscribe({
      next: (response: any) => {
        if (response.success) {
          this.pagedPayments = response.data.records;
          this.totalCount = response.data.totalCount;
        }
      },
      error: (err: any) => {
        console.error('Error fetching payments:', err);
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

  onSearchChange(text: string): void { this.searchText = text; }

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
    if (confirm(`Delete payment with Reference Number: ${payment.referenceNumber}?`)) {
      // Assuming there's a delete API in PaymentService, if not we'll just log
      console.log('Delete payment:', payment.id);
      // this.paymentService.deletePayment(payment.id).subscribe(...)
    }
  }
}
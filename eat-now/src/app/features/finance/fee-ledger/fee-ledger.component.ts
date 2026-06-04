import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { TenantFeeLedger, StatementEntry } from '../../../shared/models/ledger.model';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { FeePaymentDialogComponent, PaymentDialogResult } from './fee-payment-dialog/fee-payment-dialog.component';

@Component({
    selector: 'app-fee-ledger',
    templateUrl: './fee-ledger.component.html',
    styleUrls: ['./fee-ledger.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class FeeLedgerComponent implements OnInit, AfterViewInit {

    ledgers: TenantFeeLedger[] = [];
    dataSource: MatTableDataSource<TenantFeeLedger> = new MatTableDataSource<TenantFeeLedger>([]);
    isLoading: boolean = false;
    isProcessingPayment: boolean = false;
    searchText: string = '';

    // Detail view state
    selectedLedger: TenantFeeLedger | null = null;
    tenantLedgerHistory: TenantFeeLedger[] = [];
    activeTab: string = 'ledger';

    displayedColumns: string[] = ['dueDate', 'totalAmount', 'paidAmount', 'dueAmount', 'status', 'actions'];

    // Pagination
    pageSize = 10;
    pageSizeOptions: number[] = [5, 10, 25, 50];
    totalRecords = 0;
    currentPage = 0;

    @ViewChild(MatPaginator) paginator!: MatPaginator;

    constructor(
        private ledgerService: LedgerService,
        private paymentService: PaymentService,
        private snackBar: MatSnackBar,
        private dialog: MatDialog,
        private cdr: ChangeDetectorRef,
        private breadcrumbService: BreadcrumbService
    ) { }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Finance', url: '/core/finance' },
            { label: 'Fee Ledger', url: '/core/finance/fee-ledger' }
        ]);
        this.loadLedgers(this.currentPage, this.pageSize);
    }

    ngAfterViewInit(): void {
        if (this.dataSource) {
            this.dataSource.paginator = this.paginator;
        }
    }

    loadLedgers(page: number = 0, size: number = 10) {
        this.isLoading = true;
        // Optimization: If searchText is present, we might need a different API or filter locally.
        // For now, I'll filter locally if serverside search isn't available, or just reload.
        this.ledgerService.getLedgerAll(page, size).subscribe({
            next: (res) => {
                if (res.success && res.data) {
                    let records = res.data.records;
                    
                    if (this.searchText.trim()) {
                        const q = this.searchText.trim().toLowerCase();
                        records = records.filter((r: any) => 
                            (r.status || '').toLowerCase().includes(q) ||
                            (r.dueDate || '').toString().toLowerCase().includes(q)
                        );
                    }

                    this.ledgers = records;
                    this.dataSource = new MatTableDataSource(this.ledgers);
                    this.totalRecords = res.data.totalCount;
                    this.currentPage = res.data.page;
                    this.pageSize = res.data.size;

                    if (this.paginator) {
                        this.paginator.length = this.totalRecords;
                        this.paginator.pageIndex = this.currentPage;
                    }
                }
                this.isLoading = false;
                this.cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                this.snackBar.open('Failed to load fee ledger', 'Close', { duration: 3000 });
            }
        });
    }

    onSearchChange(text: string): void {
        this.searchText = text;
        this.currentPage = 0;
        this.loadLedgers(this.currentPage, this.pageSize);
    }

    onReset(): void {
        this.searchText = '';
        this.currentPage = 0;
        this.loadLedgers(this.currentPage, this.pageSize);
    }

    async onPay(ledger: TenantFeeLedger) {
        if (ledger.dueAmount <= 0) {
            this.snackBar.open('No due amount to pay', 'Close', { duration: 3000 });
            return;
        }

        const dialogRef = this.dialog.open(FeePaymentDialogComponent, {
            width: '600px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'custom-dialog-animation'],
            data: { ledger }
        });

        const result: PaymentDialogResult = await firstValueFrom(dialogRef.afterClosed());

        if (!result) return;

        this.isProcessingPayment = true;

        try {
            if (result.paymentMode === 'ONLINE') {
                this.snackBar.open('Initiating online payment...', 'Close', { duration: 2000 });
                // Step 1: Call Initiate Payment API (Online gateway initiation)
                const initiationResponse = await firstValueFrom(this.paymentService.initiatePayment(ledger.id, result.amount));

                if (initiationResponse.status === 'SUCCESS' || initiationResponse.success) {
                    const orderData = initiationResponse.data;

                    // Step 2: Open Razorpay Checkout (Side-panel feels like full screen)
                    // We can pass prefill info if we have it in the ledger or from API
                    const paymentResult = await this.paymentService.openRazorpayCheckout(orderData);

                    if (paymentResult && paymentResult.status === 'SUCCESS') {
                        this.snackBar.open('Payment successful! Verifying records...', 'Done', { duration: 3000 });

                        // Properly verify the payment with the backend
                        await this.verifyAndRefresh(
                            paymentResult.razorpay_order_id,
                            paymentResult.razorpay_payment_id,
                            paymentResult.razorpay_signature
                        );
                    }
                } else {
                    this.snackBar.open(initiationResponse.message || 'Failed to initiate payment', 'Close', { duration: 3000 });
                }
            } else {
                this.snackBar.open('Recording offline payment...', 'Close', { duration: 2000 });
                // Use the new payment offline API
                const updateResponse = await firstValueFrom(this.paymentService.recordOfflinePayment(
                    ledger.id,
                    result.amount,
                    result.offlineMethod || 'CASH',
                    result.transactionId || 'OFFLINE-' + Date.now()
                ));

                if (updateResponse && (updateResponse.success || updateResponse.status === 200)) {
                    this.snackBar.open('Offline payment recorded successfully!', 'Close', { duration: 3000 });
                    this.loadLedgers(this.currentPage, this.pageSize);
                } else {
                    this.snackBar.open(updateResponse?.message || 'Failed to record payment', 'Close', { duration: 3000 });
                }
            }
        } catch (error: any) {
            if (error?.status === 'CANCELLED' || error === 'CANCELLED') {
                this.snackBar.open('Payment cancelled by user', 'Close', { duration: 3000 });
            } else if (error?.status === 'FAILED') {
                this.snackBar.open(`Payment Failed: ${error.error?.description || 'Please try again'}`, 'Close', { duration: 5000 });
            } else if (error?.message?.includes('CONFIG_ERROR')) {
                this.snackBar.open('Payment Configuration Error: Service key is missing. Please contact support.', 'Close', { duration: 5000 });
            } else {
                console.error('Payment error:', error);
                this.snackBar.open('An error occurred during payment processing', 'Close', { duration: 3000 });
            }
        } finally {
            this.isProcessingPayment = false;
        }
    }

    private async verifyAndRefresh(orderId: string, paymentId: string, signature: string) {
        this.isLoading = true;
        try {
            const res = await firstValueFrom(this.paymentService.verifyPayment(orderId, paymentId, signature));
            if (res.success || res.status === 'SUCCESS') {
                this.snackBar.open('Payment Verified Successfully', 'Close', { duration: 3000 });
            } else {
                this.snackBar.open(res.message || 'Payment verification failed. It will be updated soon via webhook.', 'Warning', { duration: 5000 });
            }
        } catch (err) {
            console.error('Verification error:', err);
            this.snackBar.open('Payment verification failed. It will be updated soon via webhook.', 'Warning', { duration: 5000 });
        } finally {
            this.loadLedgers(this.currentPage, this.pageSize);
            this.isLoading = false;
        }
    }

    onViewLedger(ledger: TenantFeeLedger): void {
        this.selectedLedger = ledger;
        this.activeTab = 'ledger';
        this.loadTenantLedgerHistory(ledger.tenantId);
        this.cdr.markForCheck();
    }

    onBackToList(): void {
        this.selectedLedger = null;
        this.tenantLedgerHistory = [];
        this.cdr.markForCheck();
    }

    loadTenantLedgerHistory(tenantId: string): void {
        this.isLoading = true;
        this.ledgerService.searchLedgers(tenantId, undefined, 0, 50).subscribe({
            next: (res) => {
                if (res.success && res.data?.records) {
                    this.tenantLedgerHistory = [...res.data.records].sort((a, b) =>
                        new Date(a.dueDate as string).getTime() - new Date(b.dueDate as string).getTime()
                    );
                } else {
                    this.tenantLedgerHistory = this.selectedLedger ? [this.selectedLedger] : [];
                }
                this.isLoading = false;
                this.cdr.markForCheck();
            },
            error: () => {
                this.tenantLedgerHistory = this.selectedLedger ? [this.selectedLedger] : [];
                this.isLoading = false;
                this.cdr.markForCheck();
            }
        });
    }

    getStatementEntries(): StatementEntry[] {
        const entries: StatementEntry[] = [];
        let runningBalance = 0;
        const records = this.tenantLedgerHistory.length ? this.tenantLedgerHistory
                      : this.selectedLedger ? [this.selectedLedger] : [];

        for (const record of records) {
            const date = new Date(record.dueDate as string);
            const month = date.toLocaleString('default', { month: 'long' });
            const year = date.getFullYear();

            runningBalance += record.totalAmount;
            entries.push({ date: record.dueDate, description: `Rent — ${month} ${year}`, debit: record.totalAmount, credit: null, balance: runningBalance });

            if (record.paidAmount > 0) {
                runningBalance -= record.paidAmount;
                entries.push({ date: record.createdAt || record.dueDate, description: 'Payment received', debit: null, credit: record.paidAmount, balance: runningBalance });
            }
        }
        return entries;
    }

    get detailOutstanding(): number {
        return this.tenantLedgerHistory.length
            ? this.tenantLedgerHistory.reduce((s, r) => s + r.dueAmount, 0)
            : (this.selectedLedger?.dueAmount ?? 0);
    }

    get detailLifetimePaid(): number {
        return this.tenantLedgerHistory.length
            ? this.tenantLedgerHistory.reduce((s, r) => s + r.paidAmount, 0)
            : (this.selectedLedger?.paidAmount ?? 0);
    }

    getStatusClass(status: string): string {
        switch (status) {
            case 'SUCCESS': return 'status-paid';
            case 'PENDING': return 'status-pending';
            case 'PARTIAL': return 'status-partial';
            case 'OVERDUE': return 'status-overdue';
            default: return '';
        }
    }

    // ---------- Paginator helpers ----------
    onMatPageChange(event: PageEvent): void {
        this.pageSize = event.pageSize;
        this.currentPage = event.pageIndex;
        this.loadLedgers(this.currentPage, this.pageSize);
    }

    getPageNumbers(paginator: MatPaginator | null | undefined): number[] {
        if (!paginator) return [];
        const length = paginator.length ?? 0;
        const pageSize = paginator.pageSize || 0;
        if (length === 0 || pageSize === 0) return [];
        const totalPages = Math.ceil(length / pageSize);
        return Array.from({ length: totalPages }, (_, i) => i);
    }

    hasPreviousPage(paginator: MatPaginator | null | undefined): boolean {
        return !!paginator && paginator.pageIndex > 0;
    }

    hasNextPage(paginator: MatPaginator | null | undefined): boolean {
        if (!paginator) return false;
        const length = paginator.length ?? 0;
        const pageSize = paginator.pageSize || 0;
        if (length === 0 || pageSize === 0) return false;
        const totalPages = Math.ceil(length / pageSize);
        return paginator.pageIndex < totalPages - 1;
    }

    goToPreviousPage(paginator: MatPaginator | null | undefined): void {
        if (paginator && this.hasPreviousPage(paginator)) {
            paginator.previousPage();
        }
    }

    goToNextPage(paginator: MatPaginator | null | undefined): void {
        if (paginator && this.hasNextPage(paginator)) {
            paginator.nextPage();
        }
    }

    goToPage(paginator: MatPaginator | null | undefined, pageIndex: number): void {
        if (!paginator) return;
        const length = paginator.length ?? 0;
        const pageSize = paginator.pageSize || 0;
        if (length === 0 || pageSize === 0) return;
        const totalPages = Math.ceil(length / pageSize);
        if (pageIndex < 0 || pageIndex >= totalPages) return;
        paginator.pageIndex = pageIndex;

        // Manually trigger page change
        this.onMatPageChange({
            pageIndex: pageIndex,
            pageSize: paginator.pageSize,
            length: length
        });
    }

    onCustomPageSizeChange(paginator: MatPaginator | null | undefined, value: any): void {
        if (!paginator) return;
        const newSize = Number(value);
        if (!newSize) return;

        // Manually trigger page change
        this.onMatPageChange({
            pageIndex: 0, // Reset to first page
            pageSize: newSize,
            length: paginator.length
        });
    }

    getCustomRangeLabel(paginator: MatPaginator | null | undefined): string {
        if (!paginator || !paginator.length) return 'Showing 0 to 0 of 0 entries';
        const startIndex = paginator.pageIndex * paginator.pageSize;
        const endIndex = Math.min(startIndex + paginator.pageSize, paginator.length);
        return `Showing ${startIndex + 1} to ${endIndex} of ${paginator.length} entries`;
    }
}

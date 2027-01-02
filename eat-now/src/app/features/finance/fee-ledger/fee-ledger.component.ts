import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, DestroyRef, inject } from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ExportService } from '../../../shared/services/export.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ReminderService } from '../../../shared/services/reminder.service';
import { FeatureService } from '../../../shared/services/feature.service';
import { LedgerService } from '../../../shared/services/ledger.service';
import { PaymentService } from '../../../shared/services/payment.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { TenantFeeLedger, StatementEntry, isDepositLedger, isPayableLedger, PaymentOrder, PaymentVerifyResult } from '../../../shared/models/ledger.model';
import { PaymentItem } from '../finance.model';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { FeePaymentDialogComponent, PaymentDialogResult } from './fee-payment-dialog/fee-payment-dialog.component';

import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { trackRow } from '../../../common-library/utils/track-by';
import { LoginService } from '../../../auth/login.service';
import { LateFeeDialogComponent } from '../late-fee-dialog/late-fee-dialog.component';
@Component({
    selector: 'app-fee-ledger',
    templateUrl: './fee-ledger.component.html',
    styleUrls: ['./fee-ledger.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class FeeLedgerComponent implements OnInit {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;


    ledgers: TenantFeeLedger[] = [];
    isLoading: boolean = false;
    isProcessingPayment: boolean = false;
    searchText: string = '';
    /** The list could not be loaded: an error with Try again stays on the page. */
    loadFailed = false;
    private listSub?: Subscription;
    private readonly destroyRef = inject(DestroyRef);
    private readonly exportService = inject(ExportService);
    private readonly confirmService = inject(ConfirmService);
    private readonly reminderService = inject(ReminderService);
    private readonly features = inject(FeatureService);
    isSendingReminder = false;
    /** Start year of the financial year (April to March) shown in the statement. */
    selectedYear = financialYear(new Date());

    // Detail view state
    selectedLedger: TenantFeeLedger | null = null;
    tenantLedgerHistory: TenantFeeLedger[] = [];
    activeTab: string = 'ledger';
    /** Held security deposit of the selected resident (from /deposits/get), null when unknown. */
    depositHeld: number | null = null;
    /** Payments of the selected resident (Receipts tab). */
    tenantPayments: PaymentItem[] = [];

    displayedColumns: string[] = ['tenantName', 'dueDate', 'totalAmount', 'paidAmount', 'dueAmount', 'status', 'actions'];

    // Pagination
    pageSize = 10;
    pageSizeOptions: number[] = [5, 10, 25, 50];
    totalRecords = 0;
    currentPage = 0;

    constructor(
        private ledgerService: LedgerService,
        private paymentService: PaymentService,
        private snackBar: MatSnackBar,
        private dialog: MatDialog,
        private cdr: ChangeDetectorRef,
        private breadcrumbService: BreadcrumbService,
        private loginService: LoginService
    ) { }

    /** Setting the late fee rule is a billing approval (the backend checks BILLING:APPROVE too). */
    get canSetLateFee(): boolean {
        // Owners hold billing as a wildcard (BILLING:*), which hasPermission's exact match does not see.
        const roles = this.loginService.getUserSession()?.roles ?? [];
        return this.loginService.hasPermission('BILLING', 'APPROVE') || this.loginService.hasPermission('BILLING', '*')
            || roles.includes('SUPER_ADMIN') || roles.includes('ADMIN');
    }

    openLateFeeRule(): void {
        this.dialog.open(LateFeeDialogComponent, {
            width: '560px',
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'custom-dialog-animation'],
            autoFocus: false
        });
    }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Finance', url: '/core/finance' },
            { label: 'Fee Ledger', url: '/core/finance/fee-ledger' }
        ]);
        this.loadLedgers();
        this.features.load().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => this.cdr.markForCheck(),
            error: () => undefined
        });
    }

    loadLedgers(): void {
        this.isLoading = true;
        this.loadFailed = false;
        this.listSub?.unsubscribe(); // an older, slower answer must not replace a newer one
        this.listSub = this.ledgerService.searchBills(this.searchText.trim(), this.currentPage, this.pageSize).subscribe({
            next: (res) => {
                this.loadFailed = !res.success || !res.data;
                this.ledgers = res.data?.records ?? [];
                this.totalRecords = res.data?.totalCount ?? 0;
                this.isLoading = false;
                this.cdr.markForCheck();
            },
            error: () => {
                this.loadFailed = true;
                this.ledgers = [];
                this.totalRecords = 0;
                this.isLoading = false;
                this.cdr.markForCheck();
            }
        });
    }

    onSearchChange(text: string): void {
        this.searchText = text;
        this.currentPage = 0;
        this.loadLedgers();
    }

    onReset(): void {
        this.onSearchChange('');
    }

    /** Only open rent ledgers can be paid (backend rejects PAID, CARRY_FORWARD and SETTLED). */
    canPay(ledger: TenantFeeLedger): boolean {
        return isPayableLedger(ledger); // staff can also record a payment against an electricity / water bill
    }

    async onPay(ledger: TenantFeeLedger) {
        if (!this.canPay(ledger)) {
            this.snackBar.open(ledger.status === 'CARRY_FORWARD'
                ? 'This balance was carried forward; collect it on the latest ledger.'
                : 'No due amount to pay', 'Close', { duration: 3000 });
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

                if (initiationResponse?.success && initiationResponse.data) {
                    const orderData: PaymentOrder = initiationResponse.data;

                    // Step 2: Open Razorpay Checkout
                    const paymentResult = await this.paymentService.openRazorpayCheckout(orderData);

                    if (paymentResult && paymentResult.status === 'SUCCESS') {
                        this.snackBar.open('Payment submitted. Verifying...', 'Close', { duration: 3000 });

                        // Properly verify the payment with the backend
                        await this.verifyAndRefresh(
                            paymentResult.razorpay_order_id,
                            paymentResult.razorpay_payment_id,
                            paymentResult.razorpay_signature
                        );
                    }
                }
                // success:false: the backend message is already shown by the global interceptor.
            } else {
                this.snackBar.open('Recording offline payment...', 'Close', { duration: 2000 });
                // Reference is required (and entered by the user) for every channel except CASH.
                const updateResponse = await firstValueFrom(this.paymentService.recordOfflinePayment(
                    ledger.id,
                    result.amount,
                    result.offlineMethod || 'CASH',
                    result.transactionId
                ));

                if (updateResponse?.success) {
                    const txn = updateResponse.data;
                    this.showReceiptSnack(
                        txn?.receiptNumber ? `Payment recorded. Receipt ${txn.receiptNumber}` : 'Offline payment recorded successfully!',
                        txn);
                    this.loadLedgers();
                }
                // success:false: the backend message is already shown by the global interceptor.
            }
        } catch (error: any) {
            if (error?.status === 'CANCELLED' || error === 'CANCELLED') {
                this.snackBar.open('Payment cancelled by user', 'Close', { duration: 3000 });
            } else if (error?.status === 'FAILED') {
                this.snackBar.open(`Payment Failed: ${error.error?.description || 'Please try again'}`, 'Close', { duration: 5000 });
            } else if (error?.message?.includes('CONFIG_ERROR')) {
                this.snackBar.open('Payment Configuration Error: Service key is missing. Please contact support.', 'Close', { duration: 5000 });
            } else {
                // HTTP errors are already toasted with the backend message by ApiService.
                console.error('Payment error:', error);
            }
        } finally {
            this.isProcessingPayment = false;
            this.cdr.markForCheck();
        }
    }

    /** Success toast with a "Download receipt" action when the payment has a receipt. */
    private showReceiptSnack(message: string, txn: { id?: string; receiptNumber?: string | null } | null | undefined): void {
        const txnId = txn?.id;
        if (txnId && txn?.receiptNumber) {
            const receiptNumber = txn.receiptNumber;
            const ref = this.snackBar.open(message, 'Download receipt', { duration: 10000 });
            ref.onAction().subscribe(() => this.downloadReceipt({ id: txnId, receiptNumber }));
        } else {
            this.snackBar.open(message, 'Close', { duration: 4000 });
        }
    }

    downloadReceipt(txn: Pick<PaymentItem, 'id' | 'receiptNumber'>): void {
        this.paymentService.saveReceipt(txn.id, txn.receiptNumber || 'receipt');
    }

    private async verifyAndRefresh(orderId: string, paymentId: string, signature: string) {
        this.isLoading = true;
        try {
            const res = await firstValueFrom(this.paymentService.verifyPayment(orderId, paymentId, signature));
            const result: PaymentVerifyResult | undefined = res?.data;
            if (res?.success && result?.status === 'PENDING') {
                // Authorised but not captured yet: the webhook / reconciler confirms it later.
                this.snackBar.open('Payment authorised; confirmation is pending. The ledger will update once it is captured.', 'Close', { duration: 6000 });
            } else if (res?.success) {
                this.snackBar.open('Payment verified successfully', 'Close', { duration: 3000 });
                if (result?.txnId) {
                    // Fetch the receipt number for the confirmation and receipt download.
                    const txnRes = await firstValueFrom(this.paymentService.getPaymentInquiry(result.txnId));
                    if (txnRes?.success && txnRes.data?.receiptNumber) {
                        this.showReceiptSnack(`Payment verified. Receipt ${txnRes.data.receiptNumber}`, txnRes.data);
                    }
                }
            }
            // success:false: the backend message is already shown by the global interceptor.
        } catch (err) {
            // HTTP errors (e.g. "Payment could not be verified") are toasted by ApiService.
            console.error('Verification error:', err);
        } finally {
            this.loadLedgers();
            this.isLoading = false;
            this.cdr.markForCheck();
        }
    }

    onViewLedger(ledger: TenantFeeLedger): void {
        this.selectedLedger = ledger;
        this.activeTab = 'ledger';
        this.depositHeld = null;
        this.tenantPayments = [];
        this.filters = { type: '', month: '' }; // each ledger starts unfiltered, on the current year
        this.selectedYear = financialYear(new Date());
        this.loadTenantLedgerHistory(ledger.tenantId);
        this.loadTenantDeposit(ledger.tenantId);
        this.loadTenantPayments(ledger.tenantId);
        this.cdr.markForCheck();
    }

    onBackToList(): void {
        this.selectedLedger = null;
        this.tenantLedgerHistory = [];
        this.depositHeld = null;
        this.tenantPayments = [];
        this.cdr.markForCheck();
    }

    loadTenantLedgerHistory(tenantId: string): void {
        this.isLoading = true;
        this.ledgerService.searchLedgers(tenantId, undefined, 0, 500).subscribe({
            next: (res) => {
                if (res.success && res.data?.records) {
                    // An unpaid deposit is money owed too; a settled one is closed and only shown as the held amount.
                    this.tenantLedgerHistory = res.data.records.filter(r => !(isDepositLedger(r) && r.status === 'SETTLED')).sort((a, b) =>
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

    /** Held deposit from /deposits/get (the rent ledger itself has no deposit amount). */
    private loadTenantDeposit(tenantId: string): void {
        this.paymentService.getDeposit(tenantId).subscribe({
            next: (res) => {
                if (res?.success && res.data && this.selectedLedger?.tenantId === tenantId) {
                    this.depositHeld = Number(res.data.heldAmount) || 0;
                    this.cdr.markForCheck();
                }
            },
            error: () => { /* no deposit record for this resident */ }
        });
    }

    /** Resident's payments (newest first) for the Receipts tab. */
    private loadTenantPayments(tenantId: string): void {
        this.paymentService.searchPayments({ tenantId }, 0, 50).subscribe({
            next: (res) => {
                if (this.selectedLedger?.tenantId !== tenantId) return;
                this.tenantPayments = res?.success ? (res.data?.records ?? []) : [];
                this.cdr.markForCheck();
            },
            error: () => { /* toasted by ApiService */ }
        });
    }

    /** Receipt PDFs exist for confirmed (SUCCESS) payments and processed refunds (REFUNDED). */
    hasReceipt(p: PaymentItem): boolean {
        return !!p.receiptNumber && (p.status === 'SUCCESS' || p.status === 'REFUNDED');
    }

    /**
     * Running statement over the rent ledgers (oldest first). totalAmount already includes the
     * balance carried forward from the previous month (oldDueAmount), so only this month's rent
     * (totalAmount - oldDueAmount) is debited; the carried balance is already in the running total.
     */
    private buildStatementEntries(): StatementEntry[] {
        const entries: StatementEntry[] = [];
        let runningBalance = 0;
        const records = this.tenantLedgerHistory.length ? this.tenantLedgerHistory
                      : this.selectedLedger ? [this.selectedLedger] : [];

        const firstRent = records.find(r => !isDepositLedger(r));

        records.forEach(record => {
            const date = new Date(record.dueDate as string);
            const month = date.toLocaleString('default', { month: 'long' });
            const year = date.getFullYear();
            const oldDue = Number(record.oldDueAmount) || 0;

            // Opening balance carried in from a month that is not in this list.
            if (record === firstRent && oldDue > 0) {
                runningBalance += oldDue;
                entries.push({ date: record.dueDate, description: 'Balance brought forward', debit: oldDue, credit: null, balance: runningBalance });
            }

            const lateFee = Number(record.lateFeeAmount) || 0;
            const utility = Number(record.utilityAmount) || 0;
            const rent = Math.max(0, (Number(record.totalAmount) || 0) - oldDue - lateFee - utility);
            runningBalance += rent;
            if (rent > 0 || !utility) { // an electricity / water bill is a ledger of its own: no rent line
                const label = isDepositLedger(record) ? 'Security deposit' : `Rent — ${month} ${year}`;
                entries.push({ date: record.dueDate, description: label, debit: rent, credit: null, balance: runningBalance });
            }

            if (utility > 0) {
                runningBalance += utility;
                entries.push({ date: record.dueDate, description: `Electricity & water — ${month} ${year}`, debit: utility, credit: null, balance: runningBalance });
            }

            if (lateFee > 0) {
                runningBalance += lateFee;
                entries.push({ date: record.dueDate, description: `Late fee — ${month} ${year}`, debit: lateFee, credit: null, balance: runningBalance });
            }

            if (record.paidAmount > 0) {
                runningBalance -= record.paidAmount;
                entries.push({ date: record.updatedAt || record.createdAt || record.dueDate, description: 'Payment received', debit: null, credit: record.paidAmount, balance: runningBalance });
            }
        });
        return entries;
    }

    /** Financial years that have entries, plus the current one, newest first. */
    get financialYears(): number[] {
        const years = this.buildStatementEntries().map(e => financialYear(new Date(e.date)));
        return [...new Set([financialYear(new Date()), ...years])].sort((a, b) => b - a);
    }

    yearLabel(year: number): string {
        return `FY ${year}-${String((year + 1) % 100).padStart(2, '0')}`;
    }

    /** Statement rows of the chosen year after the Filter popup. Balances stay as computed over the full history. */
    getStatementEntries(): StatementEntry[] {
        const all = this.buildStatementEntries();
        return all.filter(e =>
            financialYear(new Date(e.date)) === this.selectedYear &&
            (!this.filters.type || (this.filters.type === 'charges' ? e.debit !== null : e.credit !== null)) &&
            (!this.filters.month || this.monthKey(e.date) === this.filters.month));
    }

    filters: { type: string; month: string } = { type: '', month: '' };

    get activeFilterCount(): number {
        return (this.filters.type ? 1 : 0) + (this.filters.month ? 1 : 0);
    }

    private monthKey(d: string | Date): string {
        const x = new Date(d);
        return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
    }

    onFilter(): void {
        const months = [...new Set(this.buildStatementEntries().filter(e => financialYear(new Date(e.date)) === this.selectedYear)
            .map(e => this.monthKey(e.date)))].sort().reverse();
        const data: SearchFilterDialogData = {
            title: 'Filter ledger',
            fields: [
                { key: 'type', label: 'Entry type', type: 'select', icon: 'bi-arrow-left-right',
                  options: [{ value: 'charges', label: 'Charges (debit)' }, { value: 'payments', label: 'Payments (credit)' }] },
                { key: 'month', label: 'Month', type: 'select', icon: 'bi-calendar-event',
                  options: months.map(m => ({ value: m, label: new Date(m + '-01').toLocaleString('default', { month: 'long', year: 'numeric' }) })) }
            ],
            currentFilters: { ...this.filters }
        };
        this.dialog.open(SearchFilterDialogComponent, {
            width: '420px', maxWidth: '100vw', height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
            backdropClass: 'cdk-overlay-dark-backdrop',
            hasBackdrop: true, disableClose: false, autoFocus: false, data
        }).afterClosed().subscribe((result: Record<string, string> | null | undefined) => {
            if (!result) return;
            this.filters = { type: result['type'] || '', month: result['month'] || '' };
            this.cdr.markForCheck();
        });
    }

    /** Sum of open dues, deposit included. A CARRY_FORWARD ledger's due is already inside the next ledger's total. */
    get detailOutstanding(): number {
        return this.openLedgers().reduce((s, r) => s + (Number(r.dueAmount) || 0), 0);
    }

    get depositDue(): number {
        return this.openLedgers().filter(isDepositLedger).reduce((s, r) => s + (Number(r.dueAmount) || 0), 0);
    }

    private openLedgers(): TenantFeeLedger[] {
        const records = this.tenantLedgerHistory.length ? this.tenantLedgerHistory
            : this.selectedLedger ? [this.selectedLedger] : [];
        return records.filter(r => r.status !== 'CARRY_FORWARD' && r.status !== 'SETTLED');
    }

    /** Rent and bills paid; the deposit has its own card. */
    get detailLifetimePaid(): number {
        return this.tenantLedgerHistory.length
            ? this.tenantLedgerHistory.filter(r => !isDepositLedger(r)).reduce((s, r) => s + (Number(r.paidAmount) || 0), 0)
            : (this.selectedLedger?.paidAmount ?? 0);
    }

    /** Reminders need the module, billing approval and unpaid rent (that is what the server reminds about). */
    get canSendReminder(): boolean {
        return this.canSetLateFee && this.features.isEnabled('REMINDERS')
            && this.openLedgers().some(r => (!r.ledgerType || r.ledgerType === 'RENT') && r.dueAmount > 0);
    }

    sendReminder(): void {
        const ledger = this.selectedLedger;
        if (!ledger || this.isSendingReminder) return;
        this.confirmService.confirm('Send reminder', `Remind ${ledger.tenantName || 'this tenant'} about the unpaid rent?`,
            { confirmText: 'Send' })
            .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
                if (!ok) return;
                this.isSendingReminder = true;
                this.cdr.markForCheck();
                this.reminderService.send({
                    message: 'Hi {name}, your rent of Rs {amount} is due on {dueDate}. Please pay on time.',
                    allTenants: false, tenantIds: [ledger.tenantId]
                }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                    next: res => {
                        this.isSendingReminder = false;
                        if (res.success) this.snackBar.open(res.message || 'Reminder sent', 'Close', { duration: 4000 });
                        this.cdr.markForCheck();
                    },
                    error: () => { this.isSendingReminder = false; this.cdr.markForCheck(); }
                });
            });
    }

    /** The rows on screen as a PDF. */
    downloadStatement(): void {
        const money = (n: number | null) => n == null ? '' : n.toFixed(2);
        const rows = this.getStatementEntries().map(e => ({
            date: new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            description: e.description.replace('—', '-'),
            debit: money(e.debit), credit: money(e.credit), balance: money(e.balance)
        }));
        rows.push({ date: '', description: 'Outstanding balance', debit: '', credit: '', balance: money(this.detailOutstanding) });
        const name = this.selectedLedger?.tenantName || 'tenant';
        this.exportService.exportPdf(rows, [
            { header: 'Date', key: 'date' }, { header: 'Description', key: 'description' },
            { header: 'Debit (Rs)', key: 'debit' }, { header: 'Credit (Rs)', key: 'credit' }, { header: 'Balance (Rs)', key: 'balance' }
        ], `statement-${name.replace(/[^\w-]+/g, '-')}`, `Fee statement ${this.yearLabel(this.selectedYear)} - ${name}`);
    }

    getStatusLabel(status: string): string {
        return status === 'CARRY_FORWARD' ? 'CARRIED FORWARD' : status;
    }

    getStatusClass(status: string): string {
        switch (status) {
            case 'PAID': return 'status-paid';
            case 'SETTLED': return 'status-paid';
            case 'PENDING': return 'status-pending';
            case 'CARRY_FORWARD': return 'status-partial';
            case 'PARTIAL': return 'status-partial';
            case 'OVERDUE': return 'status-overdue';
            default: return '';
        }
    }

    // ---------- Paging ----------
    get pageNumbers(): number[] {
        return Array.from({ length: Math.ceil(this.totalRecords / this.pageSize) }, (_, i) => i);
    }

    get rangeLabel(): string {
        if (!this.totalRecords) return 'Showing 0 to 0 of 0 entries';
        const start = this.currentPage * this.pageSize;
        return `Showing ${start + 1} to ${Math.min(start + this.pageSize, this.totalRecords)} of ${this.totalRecords} entries`;
    }

    goToPage(page: number): void {
        if (page < 0 || page >= this.pageNumbers.length) return;
        this.currentPage = page;
        this.loadLedgers();
    }

    onPageSizeChange(size: number): void {
        this.pageSize = Number(size) || this.pageSize;
        this.currentPage = 0;
        this.loadLedgers();
    }
}

/** April to March: 2027-01-02 belongs to 2026. */
export function financialYear(date: Date): number {
    return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

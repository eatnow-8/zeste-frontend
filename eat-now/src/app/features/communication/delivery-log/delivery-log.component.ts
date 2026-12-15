import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { toIsoDateString } from '../../../common-library/utils/date-input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { IsoDatePipe } from '../../../common-library/utils/iso-date.pipe';
import { PageSizeSelectComponent } from '../../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, merge, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SearchFilterDialogComponent, SearchFilterDialogData } from '../../../shared/search-filter-dialog/search-filter-dialog.component';
import { DeliveryService } from '../services/delivery.service';
import { DELIVERY_CHANNELS, DELIVERY_STATUSES, DeliverySearchRequest, MessageDelivery } from '../services/delivery.models';
import { CommPage } from '../services/webhook.models';

const CHANNEL_LABELS: Record<string, string> = {
    EMAIL: 'Email',
    SMS: 'SMS',
    WHATSAPP: 'WhatsApp',
    IN_APP: 'In-app'
};

const CHANNEL_ICONS: Record<string, string> = {
    EMAIL: 'bi-envelope',
    SMS: 'bi-chat-text',
    WHATSAPP: 'bi-whatsapp',
    IN_APP: 'bi-bell'
};

/** Settings > Delivery log: was an email / SMS / WhatsApp / in-app message sent? */
@Component({
    selector: 'app-delivery-log',
    standalone: true,
    imports: [MatProgressSpinnerModule, PageSizeSelectComponent, CommonModule, FormsModule, MatCardModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, IsoDatePipe],
    templateUrl: './delivery-log.component.html',
    styleUrl: './delivery-log.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeliveryLogComponent implements OnInit {
    private destroyRef = inject(DestroyRef);
    /** Immediate reloads (filters, paging). */
    private reload$ = new Subject<void>();
    /** Recipient text, debounced before it triggers a reload. */
    private recipient$ = new Subject<string>();

    readonly channels = DELIVERY_CHANNELS;
    readonly statuses = DELIVERY_STATUSES;

    // Filters
    /** What the user typed (bound to the input); `recipient` is the debounced value sent to the server. */
    recipientText = '';
    recipient = '';
    channel = '';
    status = '';
    templateCode = '';
    readonly toIsoDateString = toIsoDateString;
    fromDate = '';
    toDate = '';

    // Paging (server max 50 for search)
    pageSizeOptions = [10, 20, 50];
    pageSize = 20;
    currentPage = 0;
    totalCount = 0;

    deliveries: MessageDelivery[] = [];
    isLoading = false;
    loadError = false;
    expandedId: string | null = null;

    constructor(
        private deliveryService: DeliveryService,
        private dialog: MatDialog,
        private breadcrumbService: BreadcrumbService,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Communication', url: '/communication/templates' },
            { label: 'Delivery log', url: '/communication/deliveries' }
        ]);

        const debouncedRecipient$ = this.recipient$.pipe(
            map(v => v.trim()),
            debounceTime(300),
            distinctUntilChanged(),
            tap(v => {
                this.recipient = v;
                this.currentPage = 0;
            }),
            map(() => undefined)
        );

        merge(this.reload$, debouncedRecipient$).pipe(
            tap(() => {
                this.isLoading = true;
                this.loadError = false;
                this.cdr.markForCheck();
            }),
            switchMap(() => this.deliveryService.search(this.buildRequest())
                .pipe(catchError(() => of<CommPage<MessageDelivery> | null>(null)))),
            takeUntilDestroyed(this.destroyRef)
        ).subscribe(res => {
            this.isLoading = false;
            if (res) {
                this.deliveries = res.content;
                this.totalCount = res.totalElements;
            } else {
                this.deliveries = [];
                this.totalCount = 0;
                this.loadError = true;
            }
            this.cdr.markForCheck();
        });

        this.load();
    }

    private buildRequest(): DeliverySearchRequest {
        return {
            channel: this.channel || undefined,
            status: this.status || undefined,
            templateCode: this.templateCode || undefined,
            recipient: this.recipient || undefined,
            from: this.fromDate ? `${this.fromDate}T00:00:00` : undefined,
            to: this.toDate ? `${this.toDate}T23:59:59` : undefined,
            page: this.currentPage,
            size: this.pageSize
        };
    }

    load(): void {
        this.reload$.next();
    }

    // ── Filters ──
    get activeFilterCount(): number {
        return [this.channel, this.status, this.templateCode].filter(Boolean).length;
    }

    get hasAnyFilter(): boolean {
        return this.activeFilterCount > 0 || !!this.recipient || !!this.fromDate || !!this.toDate;
    }

    get dateRangeInvalid(): boolean {
        return !!this.fromDate && !!this.toDate && this.fromDate > this.toDate;
    }

    onRecipientChange(text: string): void {
        this.recipient$.next(text ?? '');
    }

    clearRecipient(): void {
        this.recipientText = '';
        this.recipient$.next('');
    }

    onDateChange(): void {
        if (this.dateRangeInvalid) {
            this.cdr.markForCheck();
            return;
        }
        this.currentPage = 0;
        this.load();
    }

    onChannelChip(channel: string): void {
        this.channel = this.channel === channel ? '' : channel;
        this.currentPage = 0;
        this.load();
    }

    onFilter(): void {
        const data: SearchFilterDialogData = {
            title: 'Filter Deliveries',
            fields: [
                {
                    key: 'channel', label: 'Channel', type: 'select', icon: 'bi-broadcast',
                    options: this.channels.map(c => ({ value: c, label: CHANNEL_LABELS[c] || c }))
                },
                {
                    key: 'status', label: 'Status', type: 'select', icon: 'bi-check-circle',
                    options: this.statuses.map(s => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() }))
                },
                {
                    key: 'templateCode', label: 'Template code', type: 'text', icon: 'bi-file-text',
                    placeholder: 'e.g. RENT_REMINDER_7_DAYS'
                }
            ],
            currentFilters: { channel: this.channel, status: this.status, templateCode: this.templateCode }
        };
        const ref = this.dialog.open(SearchFilterDialogComponent, {
            width: '420px', maxWidth: '100vw', height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
            backdropClass: 'cdk-overlay-dark-backdrop',
            hasBackdrop: true, disableClose: false, autoFocus: false, data
        });
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: Record<string, string> | null | undefined) => {
            if (result === null || result === undefined) return;
            this.channel = result['channel'] || '';
            this.status = result['status'] || '';
            this.templateCode = (result['templateCode'] || '').trim().toUpperCase().slice(0, 64);
            this.currentPage = 0;
            this.load();
        });
    }

    onReset(): void {
        this.channel = '';
        this.status = '';
        this.templateCode = '';
        this.fromDate = '';
        this.toDate = '';
        this.currentPage = 0;
        if (this.recipient) {
            this.recipient$.next(''); // triggers the reload after the debounce
        } else {
            this.load();
        }
        this.recipientText = '';
    }

    // ── Pagination ──
    get showingFrom(): number {
        return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    }

    /** At most 5 page buttons around the current page. */
    get pageNumbers(): number[] {
        const max = 5;
        let start = Math.max(1, this.currentPage + 1 - Math.floor(max / 2));
        const end = Math.min(this.totalPages, start + max - 1);
        start = Math.max(1, end - max + 1);
        const pages: number[] = [];
        for (let i = start; i <= end; i++) pages.push(i);
        return pages;
    }

    get currentPageDisplay(): number {
        return this.currentPage + 1;
    }

    onPageSizeChange(size: number): void {
        this.pageSize = Math.min(+size, DeliveryService.MAX_PAGE_SIZE);
        this.currentPage = 0;
        this.load();
    }

    goToPage(page: number): void {
        const zeroPage = page - 1;
        if (zeroPage < 0 || zeroPage >= this.totalPages || zeroPage === this.currentPage) return;
        this.currentPage = zeroPage;
        this.load();
    }

    prevPage(): void {
        if (this.currentPage > 0) {
            this.currentPage--;
            this.load();
        }
    }

    nextPage(): void {
        if (this.currentPage < this.totalPages - 1) {
            this.currentPage++;
            this.load();
        }
    }

    // ── Display helpers ──
    channelLabel(c: string): string {
        return CHANNEL_LABELS[(c || '').toUpperCase()] || c || '—';
    }

    channelIcon(c: string): string {
        return CHANNEL_ICONS[(c || '').toUpperCase()] || 'bi-broadcast';
    }

    statusClass(d: MessageDelivery): string {
        if (d.mockProvider) return 'status-inactive';
        switch ((d.status || '').toUpperCase()) {
            case 'SENT':
            case 'DELIVERED': return 'status-success';
            case 'PENDING': return 'status-pending';
            case 'FAILED': return 'status-failed';
            default: return 'status-inactive';
        }
    }

    toggleExpand(d: MessageDelivery): void {
        this.expandedId = this.expandedId === d.id ? null : d.id;
    }

    trackById(_: number, d: MessageDelivery): string {
        return d.id;
    }

    trackByValue(_: number, v: string): string {
        return v;
    }
}

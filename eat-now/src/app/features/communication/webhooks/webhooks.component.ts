import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PageSizeSelectComponent } from '../../../shared/page-size-select/page-size-select.component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, filter, switchMap, tap } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogConfig, MatDialogModule } from '@angular/material/dialog';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, ApiError } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ALL_EVENTS, WebhookService } from '../services/webhook.service';
import { CommPage, WEBHOOK_DONE_STATUSES, WEBHOOK_FAILED_STATUSES, WebhookEndpoint } from '../services/webhook.models';
import { WebhookFormSheetComponent, WebhookFormSheetData, WebhookFormSheetResult } from './webhook-form-sheet.component';
import { WebhookDeliveriesSheetComponent, WebhookDeliveriesSheetData } from './webhook-deliveries-sheet.component';
import { WebhookSecretDialogComponent, WebhookSecretDialogData } from './webhook-secret-dialog.component';
import { filterRows } from '../../../common-library/utils/search';

/** Settings > Webhooks: outbound webhook endpoints (paid module WEBHOOKS). */
@Component({
    selector: 'app-webhooks',
    standalone: true,
    imports: [MatProgressSpinnerModule, PageSizeSelectComponent, 
        CommonModule, FormsModule, RouterModule, MatCardModule, MatDialogModule, MatSlideToggleModule,
        MatTableModule, MatTooltipModule
    ],
    templateUrl: './webhooks.component.html',
    styleUrl: './webhooks.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class WebhooksComponent implements OnInit {
    private destroyRef = inject(DestroyRef);
    private reload$ = new Subject<void>();

    webhooks: WebhookEndpoint[] = [];
    isLoading = false;
    /** 'plan' = the server refused because the plan lacks webhooks; 'server' = any other failure. */
    loadError: '' | 'plan' | 'server' = '';
    busy = new Set<string>();

    pageSizeOptions = [10, 20, 50];
    pageSize = 20;
    currentPage = 0;
    totalCount = 0;

    displayedColumns = ['name', 'url', 'events', 'lastDelivery', 'active', 'actions'];

    constructor(
        private webhookService: WebhookService,
        private dialog: MatDialog,
        private confirm: ConfirmService,
        private api: ApiService,
        private breadcrumbService: BreadcrumbService,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Communication', url: '/messaging/templates' },
            { label: 'Webhooks', url: '/messaging/webhooks' }
        ]);

        this.reload$.pipe(
            tap(() => {
                this.isLoading = true;
                this.loadError = '';
                this.cdr.markForCheck();
            }),
            switchMap(() => this.webhookService.list(this.currentPage, this.pageSize)
                .pipe(catchError((err: unknown) => {
                    this.loadError = err instanceof ApiError && err.code === 'PLAN_UPGRADE_REQUIRED' ? 'plan' : 'server';
                    return of<CommPage<WebhookEndpoint> | null>(null);
                }))),
            takeUntilDestroyed(this.destroyRef)
        ).subscribe(res => {
            this.isLoading = false;
            if (res) {
                this.webhooks = res.content;
                this.totalCount = res.totalElements;
            } else {
                this.webhooks = [];
                this.totalCount = 0;
                this.loadError ||= 'server';
            }
            this.cdr.markForCheck();
        });
        this.load();
    }

    search = '';
    // The server sends every endpoint in one list, so searching here covers all of them.
    get shownWebhooks(): WebhookEndpoint[] { return filterRows(this.webhooks, this.search); }

    load(): void {
        this.reload$.next();
    }

    // ── Pagination (same pattern as inventory-warehouse) ──
    get showingFrom(): number {
        return this.totalCount === 0 ? 0 : this.currentPage * this.pageSize + 1;
    }

    get showingTo(): number {
        return Math.min((this.currentPage + 1) * this.pageSize, this.totalCount);
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    }

    get pageNumbers(): number[] {
        return Array.from({ length: this.totalPages }, (_, i) => i + 1);
    }

    get currentPageDisplay(): number {
        return this.currentPage + 1;
    }

    onPageSizeChange(size: number): void {
        this.pageSize = +size;
        this.currentPage = 0;
        this.load();
    }

    goToPage(page: number): void {
        const zeroPage = page - 1;
        if (zeroPage < 0 || zeroPage >= this.totalPages) return;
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
    eventsSummary(w: WebhookEndpoint): string {
        const events = w.events || [];
        if (events.includes(ALL_EVENTS)) return 'All events';
        if (events.length === 0) return '—';
        return events.length <= 2 ? events.join(', ') : `${events.slice(0, 2).join(', ')} +${events.length - 2}`;
    }

    eventsTitle(w: WebhookEndpoint): string {
        return (w.events || []).map(e => e === ALL_EVENTS ? 'All events' : e).join('\n');
    }

    deliveryClass(status?: string): string {
        const s = (status || '').toUpperCase();
        if (s === 'ACTIVE' || WEBHOOK_DONE_STATUSES.includes(s)) return 'status-success';
        if (s === 'PENDING') return 'status-pending';
        if (WEBHOOK_FAILED_STATUSES.includes(s)) return 'status-failed';
        return 'status-inactive';
    }

    trackById(_: number, w: WebhookEndpoint): string {
        return w.id;
    }

    // ── Actions ──
    private sheetConfig<D>(data: D, width = '720px'): MatDialogConfig<D> {
        const isMobile = window.innerWidth < 768;
        return {
            width: isMobile ? '100vw' : width,
            maxWidth: '100vw',
            height: '100vh',
            position: { right: '0', top: '0' },
            panelClass: 'custom-dialog-container',
            hasBackdrop: true,
            backdropClass: 'cdk-overlay-dark-backdrop',
            disableClose: false,
            autoFocus: false,
            data
        };
    }

    onAddNew(): void {
        this.openForm(null);
    }

    onEdit(w: WebhookEndpoint): void {
        this.openForm({ ...w, events: [...(w.events || [])] });
    }

    private openForm(webhook: WebhookEndpoint | null): void {
        const ref = this.dialog.open<WebhookFormSheetComponent, WebhookFormSheetData, WebhookFormSheetResult>(
            WebhookFormSheetComponent, this.sheetConfig<WebhookFormSheetData>({ webhook }, '640px'));
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
            if (!result) return;
            if (result.created) {
                this.currentPage = 0;
                this.showSecret(result.endpoint?.name || 'this webhook', result.secret, false);
            }
            this.load();
        });
    }

    onViewDeliveries(w: WebhookEndpoint): void {
        const ref = this.dialog.open<WebhookDeliveriesSheetComponent, WebhookDeliveriesSheetData>(
            WebhookDeliveriesSheetComponent, this.sheetConfig<WebhookDeliveriesSheetData>({ webhook: w }));
        // Redeliveries change the "last delivery" column.
        ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
    }

    onToggleActive(w: WebhookEndpoint, active: boolean): void {
        if (this.busy.has(w.id)) return;
        this.busy.add(w.id);
        this.webhooks = this.webhooks.map(x => x.id === w.id ? { ...x, active } : x);
        this.cdr.markForCheck();
        this.webhookService.update({ id: w.id, active }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: updated => {
                this.busy.delete(w.id);
                if (updated?.id) {
                    this.webhooks = this.webhooks.map(x => x.id === w.id ? { ...x, ...updated } : x);
                }
                this.api.openSnackBar(active ? 'Webhook turned on' : 'Webhook paused', 'SUCCESS');
                this.cdr.markForCheck();
            },
            error: () => {
                this.busy.delete(w.id);
                this.webhooks = this.webhooks.map(x => x.id === w.id ? { ...x, active: !active } : x);
                this.cdr.markForCheck();
            }
        });
    }

    onSendTest(w: WebhookEndpoint): void {
        if (this.busy.has(w.id)) return;
        this.busy.add(w.id);
        this.cdr.markForCheck();
        this.webhookService.sendTest(w.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: res => {
                this.busy.delete(w.id);
                this.api.openSnackBar(res.message || 'Test event sent. Check Deliveries for the result.', 'SUCCESS');
                this.cdr.markForCheck();
            },
            error: () => {
                this.busy.delete(w.id);
                this.cdr.markForCheck();
            }
        });
    }

    onRotateSecret(w: WebhookEndpoint): void {
        this.confirm.confirm(
            'Rotate signing secret?',
            `A new secret will be created for "${w.name}" and the current one stops working immediately. ` +
            'Update your receiving server with the new secret.',
            { confirmText: 'Rotate', type: 'warning', icon: 'bi-key' }
        ).pipe(
            filter(ok => ok),
            tap(() => { this.busy.add(w.id); this.cdr.markForCheck(); }),
            switchMap(() => this.webhookService.rotateSecret(w.id).pipe(catchError(() => of(null)))),
            takeUntilDestroyed(this.destroyRef)
        ).subscribe(res => {
            this.busy.delete(w.id);
            this.cdr.markForCheck();
            if (res) this.showSecret(w.name, res.secret, true);
        });
    }

    onDelete(w: WebhookEndpoint): void {
        this.confirm.confirmDelete(`the webhook "${w.name}"`).pipe(
            filter(ok => ok),
            tap(() => { this.busy.add(w.id); this.cdr.markForCheck(); }),
            switchMap(() => this.webhookService.delete(w.id).pipe(
                switchMap(() => of(true)),
                catchError(() => of(false))
            )),
            takeUntilDestroyed(this.destroyRef)
        ).subscribe(ok => {
            this.busy.delete(w.id);
            if (ok) {
                this.api.openSnackBar('Webhook deleted', 'SUCCESS');
                if (this.webhooks.length === 1 && this.currentPage > 0) this.currentPage--;
                this.load();
            }
            this.cdr.markForCheck();
        });
    }

    private showSecret(webhookName: string, secret: string | null, rotated: boolean): void {
        this.dialog.open<WebhookSecretDialogComponent, WebhookSecretDialogData>(WebhookSecretDialogComponent, {
            width: '520px',
            maxWidth: '95vw',
            disableClose: true,
            autoFocus: false,
            panelClass: 'confirm-dialog-panel',
            data: { webhookName, secret, rotated }
        });
    }
}

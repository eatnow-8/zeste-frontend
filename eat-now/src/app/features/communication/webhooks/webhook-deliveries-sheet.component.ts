import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ApiService } from '../../../common-library/services/api.service';
import { WebhookService } from '../services/webhook.service';
import {
    CommPage, WEBHOOK_DELIVERY_STATUSES, WEBHOOK_DONE_STATUSES, WEBHOOK_FAILED_STATUSES, WebhookDelivery, WebhookEndpoint
} from '../services/webhook.models';

export interface WebhookDeliveriesSheetData {
    webhook: WebhookEndpoint;
}

/** Side sheet listing deliveries for one webhook endpoint, with Redeliver. */
@Component({
    selector: 'app-webhook-deliveries-sheet',
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
    templateUrl: './webhook-deliveries-sheet.component.html',
    styleUrls: ['./side-sheet.scss', './webhook-deliveries-sheet.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class WebhookDeliveriesSheetComponent implements OnInit {
    private destroyRef = inject(DestroyRef);
    private reload$ = new Subject<void>();

    readonly statuses = WEBHOOK_DELIVERY_STATUSES;
    status = '';
    page = 0;
    readonly size = 20;
    totalCount = 0;
    deliveries: WebhookDelivery[] = [];
    isLoading = false;
    loadError = false;
    expandedId: string | null = null;
    redelivering = new Set<string>();

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: WebhookDeliveriesSheetData,
        private dialogRef: MatDialogRef<WebhookDeliveriesSheetComponent>,
        private webhookService: WebhookService,
        private api: ApiService,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.reload$.pipe(
            tap(() => {
                this.isLoading = true;
                this.loadError = false;
                this.cdr.markForCheck();
            }),
            switchMap(() => this.webhookService.deliveries({
                endpointId: this.data.webhook.id,
                status: this.status || undefined,
                page: this.page,
                size: this.size
            }).pipe(catchError(() => of<CommPage<WebhookDelivery> | null>(null)))),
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
        this.reload$.next();
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.totalCount / this.size));
    }

    onStatusChange(status: string): void {
        this.status = status;
        this.page = 0;
        this.reload$.next();
    }

    refresh(): void {
        this.reload$.next();
    }

    prevPage(): void {
        if (this.page > 0) {
            this.page--;
            this.reload$.next();
        }
    }

    nextPage(): void {
        if (this.page < this.totalPages - 1) {
            this.page++;
            this.reload$.next();
        }
    }

    toggleExpand(d: WebhookDelivery): void {
        this.expandedId = this.expandedId === d.id ? null : d.id;
    }

    isDone(d: WebhookDelivery): boolean {
        return WEBHOOK_DONE_STATUSES.includes((d.status || '').toUpperCase());
    }

    /** Retry is offered only for deliveries that failed (not while pending, not once delivered). */
    canRedeliver(d: WebhookDelivery): boolean {
        const s = (d.status || '').toUpperCase();
        return s !== 'PENDING' && !WEBHOOK_DONE_STATUSES.includes(s);
    }

    redeliver(d: WebhookDelivery): void {
        if (this.redelivering.has(d.id)) return;
        this.redelivering.add(d.id);
        this.cdr.markForCheck();
        this.webhookService.redeliver(d.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: updated => {
                this.redelivering.delete(d.id);
                if (updated && updated.id) {
                    this.deliveries = this.deliveries.map(x => x.id === d.id ? { ...x, ...updated } : x);
                }
                this.api.openSnackBar('Delivery queued again', 'SUCCESS');
                this.cdr.markForCheck();
            },
            error: () => {
                this.redelivering.delete(d.id);
                this.cdr.markForCheck();
            }
        });
    }

    statusClass(status: string): string {
        const s = (status || '').toUpperCase();
        if (WEBHOOK_DONE_STATUSES.includes(s)) return 'status-success';
        if (s === 'PENDING') return 'status-pending';
        if (WEBHOOK_FAILED_STATUSES.includes(s)) return 'status-failed';
        return 'status-inactive';
    }

    responseClass(code: number | null | undefined): string {
        if (!code) return 'text-muted';
        return code >= 200 && code < 300 ? 'text-success' : 'text-danger';
    }

    trackById(_: number, d: WebhookDelivery): string {
        return d.id;
    }

    close(): void {
        this.dialogRef.close();
    }
}

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../../common-library/services/api.service';
import { ALL_EVENTS, WebhookService } from '../services/webhook.service';
import { WebhookEndpoint, WebhookEventType, WebhookUpdateRequest } from '../services/webhook.models';
import { publicHttpsUrlValidator } from './webhook-url.validator';
import { LoginService } from '../../../auth/login.service';
import { SubscriptionService } from '../../finance/services/subscription.service';
import { HostelRef } from '../../finance/services/subscription.models';

export interface WebhookFormSheetData {
    webhook: WebhookEndpoint | null;
}

export interface WebhookFormSheetResult {
    endpoint: WebhookEndpoint | null;
    /** One-time signing secret (create only). */
    secret: string | null;
    created: boolean;
}

/** Add / edit side sheet for a webhook endpoint. */
@Component({
    selector: 'app-webhook-form-sheet',
    standalone: true,
    imports: [MatIconModule, 
        CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
        MatSelectModule, MatSlideToggleModule
    ],
    templateUrl: './webhook-form-sheet.component.html',
    styleUrl: './side-sheet.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class WebhookFormSheetComponent implements OnInit {
    private destroyRef = inject(DestroyRef);

    readonly ALL_EVENTS = ALL_EVENTS;
    form: FormGroup;
    isEditMode: boolean;
    isSaving = false;
    loadingEvents = true;
    eventsError = false;
    eventTypes: WebhookEventType[] = [];
    /** Platform (CEO) users choose the hostel a new endpoint belongs to (spec: create.clientId, platform only). */
    readonly isPlatform: boolean;
    hostels: HostelRef[] = [];
    loadingHostels = false;
    /** Selection before the latest change (the control already holds the new value on selectionChange). */
    private lastEvents: string[];

    constructor(
        private fb: FormBuilder,
        private webhookService: WebhookService,
        private api: ApiService,
        private cdr: ChangeDetectorRef,
        private dialogRef: MatDialogRef<WebhookFormSheetComponent, WebhookFormSheetResult>,
        private loginService: LoginService,
        private subscriptionService: SubscriptionService,
        @Inject(MAT_DIALOG_DATA) public data: WebhookFormSheetData
    ) {
        const w = data?.webhook;
        this.isEditMode = !!w?.id;
        this.isPlatform = this.loginService.hasAnyRole(['CEO']);
        this.form = this.fb.group({
            name: [w?.name ?? '', [Validators.required, Validators.maxLength(100)]],
            url: [w?.url ?? '', [Validators.required, Validators.maxLength(500), publicHttpsUrlValidator()]],
            events: [w?.events?.length ? [...w.events] : [], [Validators.required]],
            clientId: [''],
            active: [w?.active ?? true],
            description: [w?.description ?? '', [Validators.maxLength(5000)]]
        });
        this.lastEvents = this.form.value.events;
    }

    ngOnInit(): void {
        this.loadEventTypes();
        if (this.isPlatform && !this.isEditMode) this.loadHostels();
    }

    private loadHostels(): void {
        this.loadingHostels = true;
        this.cdr.markForCheck();
        this.subscriptionService.getHostelRefs().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(list => {
            // One entry per clientId (the endpoint belongs to the hostel account, not a branch).
            const seen = new Set<string>();
            this.hostels = list
                .filter(h => h.clientId && !seen.has(h.clientId) && seen.add(h.clientId))
                .sort((a, b) => (a.hostelName || '').localeCompare(b.hostelName || ''));
            this.loadingHostels = false;
            this.cdr.markForCheck();
        });
    }

    trackByClient(_: number, h: HostelRef): string {
        return h.clientId;
    }

    loadEventTypes(): void {
        this.loadingEvents = true;
        this.eventsError = false;
        this.cdr.markForCheck();
        this.webhookService.eventTypes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: types => {
                // Keep events already on the record even if the server no longer lists them.
                const known = new Set(types.map(t => t.code));
                const extra = ((this.form.value.events as string[]) || [])
                    .filter(e => e !== ALL_EVENTS && !known.has(e))
                    .map(code => ({ code, label: code }));
                this.eventTypes = [...types, ...extra];
                this.loadingEvents = false;
                this.cdr.markForCheck();
            },
            error: () => {
                this.eventsError = true;
                this.loadingEvents = false;
                this.cdr.markForCheck();
            }
        });
    }

    /** "All events" is exclusive: choosing it clears the others, choosing another clears it. */
    onEventsChange(selected: string[]): void {
        const prev = this.lastEvents;
        let next = selected;
        if (selected.includes(ALL_EVENTS) && selected.length > 1) {
            next = prev.includes(ALL_EVENTS) ? selected.filter(e => e !== ALL_EVENTS) : [ALL_EVENTS];
        }
        this.lastEvents = next;
        if (next !== selected) {
            this.form.get('events')?.setValue(next);
        }
    }

    eventLabel(code: string): string {
        if (code === ALL_EVENTS) return 'All events';
        return this.eventTypes.find(e => e.code === code)?.label || code;
    }

    trackByCode(_: number, e: WebhookEventType): string {
        return e.code;
    }

    get urlErrorText(): string {
        const errors = this.form.get('url')?.errors;
        if (!errors) return '';
        if (errors['required']) return 'URL is required.';
        if (errors['httpsRequired']) return 'The URL must start with https://';
        if (errors['privateHost']) return 'Use a public server. Local and private network addresses are not allowed.';
        if (errors['maxlength']) return 'The URL is too long (max 500 characters).';
        return 'Enter a valid URL.';
    }

    onSave(): void {
        if (this.form.invalid || this.isSaving) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue() as {
            name: string; url: string; events: string[]; clientId: string; active: boolean; description: string;
        };
        const name = v.name.trim();
        const url = v.url.trim();
        const description = v.description?.trim() || undefined;

        this.isSaving = true;
        this.cdr.markForCheck();

        if (this.isEditMode && this.data.webhook) {
            const original = this.data.webhook;
            const body: WebhookUpdateRequest = { id: original.id };
            if (name !== original.name) body.name = name;
            if (url !== original.url) body.url = url;
            if (!this.sameEvents(v.events, original.events)) body.events = v.events;
            if (v.active !== original.active) body.active = v.active;
            if ((description ?? '') !== (original.description ?? '')) body.description = description ?? '';
            if (Object.keys(body).length === 1) {
                this.dialogRef.close();
                return;
            }
            this.webhookService.update(body).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                next: endpoint => {
                    this.api.openSnackBar('Webhook updated', 'SUCCESS');
                    this.dialogRef.close({ endpoint, secret: null, created: false });
                },
                error: () => {
                    this.isSaving = false;
                    this.cdr.markForCheck();
                }
            });
            return;
        }

        const clientId = this.isPlatform && v.clientId ? v.clientId : undefined;
        this.webhookService.create({ name, url, events: v.events, clientId, active: v.active, description })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: res => {
                    this.api.openSnackBar('Webhook created', 'SUCCESS');
                    this.dialogRef.close({ endpoint: res.endpoint, secret: res.secret, created: true });
                },
                error: () => {
                    this.isSaving = false;
                    this.cdr.markForCheck();
                }
            });
    }

    onCancel(): void {
        this.dialogRef.close();
    }

    private sameEvents(a: string[] = [], b: string[] = []): boolean {
        return a.length === b.length && a.every(e => b.includes(e));
    }
}

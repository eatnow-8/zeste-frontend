import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommunicationTemplateService, TemplateByCode, templateChannel } from '../communication-template.service';
import { ApiService } from '../../../common-library/services/api.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { TEMPLATE_SAMPLE_DATA, buildPreviewDocument, renderSubjectText } from '../shared/template-preview.util';

@Component({
    selector: 'app-communication-template-detail',
    templateUrl: './communication-template-detail.component.html',
    styleUrl: './communication-template-detail.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateDetailComponent implements OnInit {
    private destroyRef = inject(DestroyRef);
    templateForm!: FormGroup;
    templateId: string | null = null;
    isEditMode = false;
    sendingTest = false;
    private returnType: string | null = null;

    // Values must match the backend channel enum: EMAIL, SMS, WHATSAPP, PUSH, IN_APP.
    channelTypes = [
        { id: 'EMAIL', label: 'Email' },
        { id: 'SMS', label: 'SMS' },
        { id: 'WHATSAPP', label: 'WhatsApp' },
        { id: 'PUSH', label: 'Push Notification' },
        { id: 'IN_APP', label: 'In-app Notification' }
    ];

    /** Backend rule: templateCode must match ^[A-Z0-9_]{3,64}$. */
    readonly templateCodePattern = /^[A-Z0-9_]{3,64}$/;

    variables = [
        '{{tenant_name}}', '{{amount}}', '{{due_date}}', '{{billing_period}}',
        '{{hostel_name}}', '{{room_no}}', '{{pay_link}}'
    ];

    readonly bodyPlaceholder = `Hello {{tenant_name}},\n\nA friendly reminder that your rent of ₹{{amount}} for {{billing_period}} is due in 7 days, on {{due_date}}.\n\nPay via UPI, card or bank transfer from the OneHostel app — it takes under a minute.\n\nIf you have already paid, please ignore this email.\n\nWarm regards,\n{{hostel_name}} Team`;

    private sampleData: Record<string, string> = TEMPLATE_SAMPLE_DATA;

    /** Subject with sample values, rendered as plain text. */
    previewSubject = '';
    /** srcdoc for the sandboxed preview iframe; recomputed only when the body changes. */
    previewDoc: SafeHtml = '';

    /** Set when a template with the typed code already exists for the chosen channel (new mode). */
    existingTemplate: TemplateByCode | null = null;
    private codeCheck$ = new Subject<{ code: string; channel: string }>();

    constructor(
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private communicationService: CommunicationTemplateService,
        private sanitizer: DomSanitizer,
        private cdr: ChangeDetectorRef,
        private breadcrumbService: BreadcrumbService,
        private apiService: ApiService
    ) {
        this.initForm();
    }

    ngOnInit(): void {
        this.breadcrumbService.setBreadcrumbs([
            { label: 'Home', url: '/core/dashboard' },
            { label: 'Communication', url: '/communication/templates' },
            { label: 'Templates', url: '/communication/templates' },
            { label: 'Template Detail', url: '/communication/templates/detail' }
        ]);
        this.templateId = this.route.snapshot.paramMap.get('id');
        this.returnType = this.route.snapshot.queryParamMap.get('type');
        if (this.templateId && this.templateId !== 'new') {
            this.isEditMode = true;
            this.loadTemplate(this.templateId);
        } else if (this.returnType) {
            this.templateForm.patchValue({ channel: this.returnType });
        }
    }

    initForm(): void {
        this.templateForm = this.fb.group({
            templateCode: ['', [Validators.required, Validators.pattern(this.templateCodePattern)]],
            channel: ['EMAIL', Validators.required],
            subject: ['', Validators.required],
            body: ['', Validators.required],
            active: [true]
        });
        this.templateForm.get('channel')!.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(ch => this.applySubjectRule(ch));
        this.templateForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.refreshPreview();
            this.queueCodeCheck();
            this.cdr.markForCheck();
        });
        this.refreshPreview();

        // Duplicate check by code (new templates only): save is an upsert, so warn before overwriting.
        this.codeCheck$.pipe(
            debounceTime(400),
            distinctUntilChanged((a, b) => a.code === b.code && a.channel === b.channel),
            switchMap(({ code, channel }) => this.templateCodePattern.test(code)
                ? this.communicationService.getByCode(code, channel, true).pipe(catchError(() => of(null)))
                : of(null)),
            takeUntilDestroyed(this.destroyRef)
        ).subscribe(found => {
            this.existingTemplate = found && found.id ? found : null;
            this.cdr.markForCheck();
        });
    }

    private lastPreviewBody: string | null = null;

    /** Rebuild the preview; the iframe document is only replaced when the body text really changed. */
    private refreshPreview(): void {
        const v = this.templateForm.getRawValue();
        this.previewSubject = renderSubjectText(v.subject || '', this.sampleData);
        const body: string = v.body || '';
        if (body !== this.lastPreviewBody) {
            this.lastPreviewBody = body;
            // Safe to trust: the document only runs inside <iframe sandbox> (no scripts, no same-origin) with a strict CSP.
            // security-ok: HTML goes only into a sandboxed iframe (no scripts, no same-origin)
            this.previewDoc = this.sanitizer.bypassSecurityTrustHtml(buildPreviewDocument(body, this.sampleData));
        }
    }

    private queueCodeCheck(): void {
        if (this.isEditMode) return;
        const { templateCode, channel } = this.templateForm.getRawValue();
        this.codeCheck$.next({ code: (templateCode || '').trim(), channel: channel || 'EMAIL' });
    }

    openExisting(): void {
        if (!this.existingTemplate) return;
        const queryParams = this.returnType ? { type: this.returnType } : {};
        this.router.navigate(['/communication/templates', this.existingTemplate.id], { queryParams }).then(() => {
            // Same route, new id: reload in place.
            this.templateId = this.existingTemplate!.id;
            this.isEditMode = true;
            this.existingTemplate = null;
            this.loadTemplate(this.templateId);
        });
    }

    /** Subject is required only for EMAIL (backend rule); other channels use it as an optional title. */
    private applySubjectRule(channel: string): void {
        const subject = this.templateForm.get('subject');
        if (!subject) return;
        subject.setValidators(channel === 'EMAIL' ? [Validators.required] : []);
        subject.updateValueAndValidity({ emitEvent: false });
    }

    loadTemplate(id: string): void {
        this.communicationService.inquiryCommunication(id).subscribe((res: any) => {
            const template = res?.success ? res.data : null;
            if (template) {
                this.templateForm.patchValue({
                    templateCode: template.templateCode,
                    channel: templateChannel(template),
                    subject: template.subject,
                    body: template.body,
                    active: template.active
                });
            }
            this.cdr.markForCheck();
        });
    }

    insertVariable(variable: string): void {
        const bodyControl = this.templateForm.get('body');
        if (bodyControl) {
            bodyControl.setValue((bodyControl.value || '') + variable);
        }
    }

    onSave(): void {
        if (this.templateForm.invalid) return;
        const v = this.templateForm.value;
        const payload = { templateCode: v.templateCode, channel: v.channel, subject: v.subject, body: v.body };
        this.communicationService.saveCommunication(payload).subscribe({
            next: (res: any) => {
                if (!res?.success) { this.cdr.markForCheck(); return; }
                this.apiService.openSnackBar('Template saved', 'SUCCESS');
                const queryParams = this.returnType ? { type: this.returnType } : {};
                this.router.navigate(['/communication/templates'], { queryParams });
                this.cdr.markForCheck();
            },
            error: () => this.cdr.markForCheck()
        });
    }

    onSendTest(): void {
        if (!this.templateId || this.templateId === 'new') return;
        const { templateCode, channel } = this.templateForm.value;
        if (!templateCode) return;
        const recipient = prompt('Test messages can only be sent to your own login email or phone. Enter it:');
        if (!recipient?.trim()) return;
        this.sendingTest = true;
        this.cdr.markForCheck();
        this.communicationService.sendTest(templateCode, channel, recipient.trim()).subscribe({
            next: (res: any) => {
                this.sendingTest = false;
                if (res?.success) {
                    this.apiService.openSnackBar(res.message || 'Test message sent', 'SUCCESS');
                } else if (res?.message) {
                    this.apiService.openSnackBar(res.message, 'ERROR');
                }
                this.cdr.markForCheck();
            },
            error: () => { this.sendingTest = false; this.cdr.markForCheck(); }
        });
    }

    onCancel(): void {
        const queryParams = this.returnType ? { type: this.returnType } : {};
        this.router.navigate(['/communication/templates'], { queryParams });
    }
}

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommunicationTemplateService, templateChannel } from '../communication-template.service';
import { TEMPLATE_SAMPLE_DATA, buildPreviewDocument, renderSubjectText } from '../shared/template-preview.util';

export interface TemplateDialogData {
    template?: any;
    type?: string;
}

@Component({
    selector: 'app-communication-template-dialog',
    templateUrl: './communication-template-dialog.component.html',
    styleUrl: './communication-template-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateDialogComponent implements OnInit {
    templateForm!: FormGroup;
    isEditMode = false;
    saving = false;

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

    readonly bodyPlaceholder = `Hello {{tenant_name}},

A friendly reminder that your rent of ₹{{amount}} for {{billing_period}} is due in 7 days, on {{due_date}}.

Pay via UPI, card or bank transfer from the OneHostel app — it takes under a minute.

If you have already paid, please ignore this email.

Warm regards,
{{hostel_name}} Team`;

    private sampleData: Record<string, string> = TEMPLATE_SAMPLE_DATA;
    private destroyRef = inject(DestroyRef);

    /** Subject with sample values, rendered as plain text. */
    previewSubject = '';
    /** srcdoc for the sandboxed preview iframe; recomputed only when the body changes. */
    previewDoc: SafeHtml = '';
    private lastPreviewBody: string | null = null;

    constructor(
        private fb: FormBuilder,
        private dialogRef: MatDialogRef<CommunicationTemplateDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: TemplateDialogData,
        private communicationService: CommunicationTemplateService,
        private sanitizer: DomSanitizer,
        private cdr: ChangeDetectorRef
    ) {}

    ngOnInit(): void {
        const t = this.data?.template;
        this.isEditMode = !!t?.id;
        this.templateForm = this.fb.group({
            templateCode: [t?.templateCode || '', [Validators.required, Validators.pattern(this.templateCodePattern)]],
            channel: [t ? templateChannel(t) : (this.data?.type || 'EMAIL'), Validators.required],
            subject: [t?.subject || '', Validators.required],
            body: [t?.body || '', Validators.required],
            active: [t?.active ?? true]
        });
        this.applySubjectRule(this.templateForm.get('channel')!.value);
        this.templateForm.get('channel')!.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(ch => this.applySubjectRule(ch));
        this.templateForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.refreshPreview();
            this.cdr.markForCheck();
        });
        this.refreshPreview();
    }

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

    /** Subject is required only for EMAIL (backend rule); other channels use it as an optional title. */
    private applySubjectRule(channel: string): void {
        const subject = this.templateForm.get('subject');
        if (!subject) return;
        subject.setValidators(channel === 'EMAIL' ? [Validators.required] : []);
        subject.updateValueAndValidity({ emitEvent: false });
    }

    get dialogTitle(): string {
        const code = this.templateForm?.get('templateCode')?.value;
        return code || (this.isEditMode ? 'Edit Template' : 'New Template');
    }

    insertVariable(variable: string): void {
        const bodyControl = this.templateForm.get('body');
        if (bodyControl) {
            bodyControl.setValue((bodyControl.value || '') + variable);
        }
    }

    onSave(): void {
        if (this.templateForm.invalid) return;
        this.saving = true;
        this.cdr.markForCheck();
        const v = this.templateForm.value;
        const payload = { templateCode: v.templateCode, channel: v.channel, subject: v.subject, body: v.body };
        this.communicationService.saveCommunication(payload).subscribe({
            next: (res: any) => {
                this.saving = false;
                if (res?.success) {
                    this.dialogRef.close(true);
                }
                this.cdr.markForCheck();
            },
            error: () => {
                this.saving = false;
                this.cdr.markForCheck();
            }
        });
    }

    onCancel(): void {
        this.dialogRef.close();
    }
}

import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommunicationTemplateService } from '../communication-template.service';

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

    channelTypes = [
        { id: 'EMAIL', label: 'Email' },
        { id: 'SMS', label: 'SMS' },
        { id: 'NOTIFICATION', label: 'Push Notification' },
        { id: 'WHATSAPP', label: 'WhatsApp' }
    ];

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

    private sampleData: Record<string, string> = {
        tenant_name: 'Lokesh Kumar',
        amount: '9,500',
        due_date: '30 Apr 2026',
        billing_period: 'April 2026',
        hostel_name: 'Sunrise Boys Hostel',
        room_no: '101',
        pay_link: '#'
    };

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
            templateCode: [t?.templateCode || '', Validators.required],
            type: [t?.type || this.data?.type || 'EMAIL', Validators.required],
            subject: [t?.subject || '', Validators.required],
            body: [t?.body || '', Validators.required],
            active: [t?.active ?? true]
        });
        this.templateForm.valueChanges.subscribe(() => this.cdr.markForCheck());
    }

    get dialogTitle(): string {
        const code = this.templateForm?.get('templateCode')?.value;
        return code || (this.isEditMode ? 'Edit Template' : 'New Template');
    }

    get previewSubjectHtml(): SafeHtml {
        const subject = this.templateForm.get('subject')?.value || '';
        const html = subject.replace(/\{\{(\w+)\}\}/g, (_: string, key: string) =>
            `<strong>${this.sampleData[key] || `{{${key}}}`}</strong>`
        );
        return this.sanitizer.bypassSecurityTrustHtml(html);
    }

    get previewBodyHtml(): SafeHtml {
        const body = this.templateForm.get('body')?.value || '';
        const html = body
            .replace(/\{\{(\w+)\}\}/g, (_: string, key: string) =>
                `<strong>${this.sampleData[key] || `{{${key}}}`}</strong>`
            )
            .replace(/\n/g, '<br>');
        return this.sanitizer.bypassSecurityTrustHtml(html);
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
        const payload = {
            ...this.templateForm.value,
            id: this.isEditMode ? this.data.template.id : undefined
        };
        this.communicationService.saveCommunication(payload).subscribe({
            next: () => {
                this.saving = false;
                this.dialogRef.close(true);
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

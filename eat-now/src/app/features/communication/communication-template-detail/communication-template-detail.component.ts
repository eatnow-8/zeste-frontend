import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommunicationTemplateService } from '../communication-template.service';

@Component({
    selector: 'app-communication-template-detail',
    templateUrl: './communication-template-detail.component.html',
    styleUrl: './communication-template-detail.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunicationTemplateDetailComponent implements OnInit {
    templateForm!: FormGroup;
    templateId: string | null = null;
    isEditMode = false;
    sendingTest = false;
    private returnType: string | null = null;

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

    readonly bodyPlaceholder = `Hello {{tenant_name}},\n\nA friendly reminder that your rent of ₹{{amount}} for {{billing_period}} is due in 7 days, on {{due_date}}.\n\nPay via UPI, card or bank transfer from the OneHostel app — it takes under a minute.\n\nIf you have already paid, please ignore this email.\n\nWarm regards,\n{{hostel_name}} Team`;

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
        private route: ActivatedRoute,
        private router: Router,
        private communicationService: CommunicationTemplateService,
        private sanitizer: DomSanitizer,
        private cdr: ChangeDetectorRef,
        private breadcrumbService: BreadcrumbService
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
            this.templateForm.patchValue({ type: this.returnType });
        }
    }

    initForm(): void {
        this.templateForm = this.fb.group({
            templateCode: ['', Validators.required],
            type: ['EMAIL', Validators.required],
            subject: ['', Validators.required],
            body: ['', Validators.required],
            active: [true]
        });
        this.templateForm.valueChanges.subscribe(() => this.cdr.markForCheck());
    }

    loadTemplate(id: string): void {
        this.communicationService.inquiryCommunication(id).subscribe((data: any) => {
            const template = data?.data || data;
            if (template) {
                this.templateForm.patchValue({
                    templateCode: template.templateCode,
                    type: template.type || 'EMAIL',
                    subject: template.subject,
                    body: template.body,
                    active: template.active
                });
            }
            this.cdr.markForCheck();
        });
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
        const payload = {
            ...this.templateForm.value,
            id: this.isEditMode ? this.templateId : undefined
        };
        this.communicationService.saveCommunication(payload).subscribe({
            next: () => {
                const queryParams = this.returnType ? { type: this.returnType } : {};
                this.router.navigate(['/communication/templates'], { queryParams });
                this.cdr.markForCheck();
            },
            error: () => this.cdr.markForCheck()
        });
    }

    onSendTest(): void {
        if (!this.templateId || this.templateId === 'new') return;
        const recipient = prompt('Enter recipient email / phone to send test:');
        if (!recipient?.trim()) return;
        this.sendingTest = true;
        this.cdr.markForCheck();
        this.communicationService.sendTest(this.templateId, recipient.trim()).subscribe({
            next: () => { this.sendingTest = false; this.cdr.markForCheck(); },
            error: () => { this.sendingTest = false; this.cdr.markForCheck(); }
        });
    }

    onCancel(): void {
        const queryParams = this.returnType ? { type: this.returnType } : {};
        this.router.navigate(['/communication/templates'], { queryParams });
    }
}

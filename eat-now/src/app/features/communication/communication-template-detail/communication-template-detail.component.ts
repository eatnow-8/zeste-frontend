import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
    isEditMode: boolean = false;
    private returnType: string | null = null;

    attributes: string[] = [
        '{{otp}}',
        '{{message}}',
        '{{title}}',
        '{{username}}',
        '{{password}}',
        '{{tempPassword}}',
        '{{expiryTime}}',
        '{{merchantName}}',
        '{{status}}',
        '{{body}}'
    ];

    events: string[] = [
        'Accounting Reports',
        'User Credential Alert',
        'Payment Success',
        'Inventory Low Alert'
    ];

    constructor(
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private communicationService: CommunicationTemplateService,
        private cdr: ChangeDetectorRef
    ) {
        this.initForm();
    }

    ngOnInit(): void {
        this.templateId = this.route.snapshot.paramMap.get('id');
        this.returnType = this.route.snapshot.queryParamMap.get('type');
        if (this.templateId && this.templateId !== 'new') {
            this.isEditMode = true;
            this.loadTemplate(this.templateId);
        }
    }

    initForm(): void {
        this.templateForm = this.fb.group({
            templateCode: ['', Validators.required],
            subject: ['', Validators.required],
            body: ['', Validators.required],
            active: [true],
            attachmentRequired: [false],
            event: ['']
        });
    }

    loadTemplate(id: string): void {
        this.communicationService.inquiryCommunication(id).subscribe((data: any) => {
            const template = data?.data || data; // Handle wrapped or direct response
            if (template) {
                this.templateForm.patchValue({
                    templateCode: template.templateCode,
                    subject: template.subject,
                    body: template.body,
                    active: template.active,
                    event: template.event,
                    attachmentRequired: template.attachmentRequired
                });
            }
            this.cdr.markForCheck();
        });
    }

    insertAttribute(attribute: string): void {
        const bodyControl = this.templateForm.get('body');
        if (bodyControl) {
            const currentValue = bodyControl.value || '';
            bodyControl.setValue(currentValue + attribute);
        }
    }

    onSave(): void {
        if (this.templateForm.invalid) {
            return;
        }

        const payload = {
            ...this.templateForm.value,
            id: this.templateId !== 'new' ? this.templateId : undefined
        };

        this.communicationService.saveCommunication(payload).subscribe({
            next: (res: any) => {
                console.log('Template saved successfully', res);
                const queryParams = this.returnType ? { type: this.returnType } : {};
                this.router.navigate(['/communication/templates'], { queryParams });
                this.cdr.markForCheck();
            },
            error: (err: any) => {
                console.error('Error saving template', err);
                this.cdr.markForCheck();
            }
        });
    }

    sendingTest = false;

    onSendTest(): void {
        if (!this.templateId || this.templateId === 'new') return;
        const recipient = prompt('Enter recipient email / phone to send test:');
        if (!recipient?.trim()) return;
        this.sendingTest = true;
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

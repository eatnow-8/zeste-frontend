import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CommunicationTemplateService } from '../communication-template.service';

@Component({
    selector: 'app-communication-template-detail',
    templateUrl: './communication-template-detail.component.html',
    styleUrl: './communication-template-detail.component.scss'
})
export class CommunicationTemplateDetailComponent implements OnInit {
    templateForm!: FormGroup;
    templateId: string | null = null;
    isEditMode: boolean = false;

    attributes: string[] = [
        '{{serialVersionUID}}',
        '{{body}}',
        '{{execution}}',
        '{{status}}',
        '{{userName}}',
        '{{password}}',
        '{{portalUrl}}',
        '{{isDisputed}}',
        '{{mailType}}',
        '{{merchantName}}',
        '{{arn}}',
        '{{rrn}}'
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
        private communicationService: CommunicationTemplateService
    ) {
        this.initForm();
    }

    ngOnInit(): void {
        this.templateId = this.route.snapshot.paramMap.get('id');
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
        // In a real scenario, we'd fetch by ID. 
        // Since getAll provides everything, we can find it there or fetch specifically if API exists.
        this.communicationService.getAllTemplates().subscribe(templates => {
            const template = templates.find((t: any) => t.id === id);
            if (template) {
                this.templateForm.patchValue({
                    templateCode: template.templateCode,
                    subject: template.subject,
                    body: template.body,
                    active: template.active
                });
            }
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

        this.communicationService.saveTemplate(payload).subscribe({
            next: (res) => {
                console.log('Template saved successfully', res);
                this.router.navigate(['/communication/templates']);
            },
            error: (err) => {
                console.error('Error saving template', err);
            }
        });
    }

    onCancel(): void {
        this.router.navigate(['/communication/templates']);
    }
}

import { ChangeDetectionStrategy, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TenantFeeLedger } from '../../../../shared/models/ledger.model';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

export interface PaymentDialogResult {
    amount: number;
    paymentMode: 'ONLINE' | 'OFFLINE';
    offlineMethod?: 'CASH' | 'UPI' | 'BANK_TRANSFER';
    transactionId?: string;
    referenceNote?: string;
}

@Component({
    selector: 'app-fee-payment-dialog',
    templateUrl: './fee-payment-dialog.component.html',
    styleUrls: ['./fee-payment-dialog.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class FeePaymentDialogComponent implements OnInit {
    paymentForm: FormGroup;
    maxAmount: number;

    constructor(
        public dialogRef: MatDialogRef<FeePaymentDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: { ledger: TenantFeeLedger },
        private fb: FormBuilder
    ) {
        this.maxAmount = data.ledger.dueAmount;
        this.paymentForm = this.fb.group({
            amount: [this.maxAmount, [Validators.required, Validators.min(1), Validators.max(this.maxAmount)]],
            paymentMode: ['ONLINE', Validators.required],
            offlineMethod: ['CASH'],
            transactionId: [''],
            referenceNote: ['']
        });

        // Toggle validation based on payment mode
        this.paymentForm.get('paymentMode')?.valueChanges.subscribe(mode => {
            if (mode === 'OFFLINE') {
                this.paymentForm.get('offlineMethod')?.setValidators([Validators.required]);
            } else {
                this.paymentForm.get('offlineMethod')?.clearValidators();
            }
            this.paymentForm.get('offlineMethod')?.updateValueAndValidity();
        });
    }

    ngOnInit(): void { }

    onSliderChange(event: any): void {
        const val = Number(event.target.value);
        this.paymentForm.get('amount')?.setValue(val, { emitEvent: false });
        this.paymentForm.get('amount')?.markAsTouched();
    }

    onInputChange(): void {
        const val = Number(this.paymentForm.get('amount')?.value);
        if (val > this.maxAmount) {
            this.paymentForm.get('amount')?.setValue(this.maxAmount, { emitEvent: false });
        } else if (val < 0) {
            this.paymentForm.get('amount')?.setValue(0, { emitEvent: false });
        }
    }

    onCancel(): void {
        this.dialogRef.close();
    }

    onConfirm(): void {
        if (this.paymentForm.valid) {
            this.dialogRef.close(this.paymentForm.value);
        }
    }
}

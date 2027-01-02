import { ChangeDetectionStrategy, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TenantFeeLedger } from '../../../../shared/models/ledger.model';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { LoginService } from '../../../../auth/login.service';

/** Offline channels accepted by zestecore /payments/offline. */
export type OfflinePaymentChannel = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'QR';

export interface PaymentDialogResult {
    amount: number;
    paymentMode: 'ONLINE' | 'OFFLINE';
    offlineMethod?: OfflinePaymentChannel;
    /** Reference / UTR: required by the backend for every channel except CASH. */
    transactionId?: string;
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
    /** Recording cash / UPI / bank / QR money received (payments/offline) needs BILLING:APPROVE. */
    readonly canRecordOffline: boolean;

    constructor(
        public dialogRef: MatDialogRef<FeePaymentDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: { ledger: TenantFeeLedger },
        private fb: FormBuilder,
        private loginService: LoginService
    ) {
        this.canRecordOffline = this.loginService.hasPermission('BILLING', 'APPROVE');
        this.maxAmount = data.ledger.dueAmount;
        this.paymentForm = this.fb.group({
            amount: [this.maxAmount, [Validators.required, Validators.min(1), Validators.max(this.maxAmount), Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
            paymentMode: ['ONLINE', Validators.required],
            offlineMethod: ['CASH'],
            transactionId: ['']
        });

        // Toggle validation based on payment mode
        this.paymentForm.get('paymentMode')?.valueChanges.subscribe(mode => {
            if (mode === 'OFFLINE') {
                this.paymentForm.get('offlineMethod')?.setValidators([Validators.required]);
            } else {
                this.paymentForm.get('offlineMethod')?.clearValidators();
            }
            this.paymentForm.get('offlineMethod')?.updateValueAndValidity();
            this.updateReferenceValidator();
        });
        this.paymentForm.get('offlineMethod')?.valueChanges.subscribe(() => this.updateReferenceValidator());
    }

    /** Offline UPI / bank / QR payments need the transaction reference (backend rule). */
    get referenceRequired(): boolean {
        return this.paymentForm.get('paymentMode')?.value === 'OFFLINE'
            && this.paymentForm.get('offlineMethod')?.value !== 'CASH';
    }

    private updateReferenceValidator(): void {
        const ctrl = this.paymentForm.get('transactionId');
        if (this.referenceRequired) {
            ctrl?.setValidators([Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]);
        } else {
            ctrl?.clearValidators();
        }
        ctrl?.updateValueAndValidity();
    }

    ngOnInit(): void { }

    onSliderChange(event: any): void {
        const val = Number(event.target.value);
        this.paymentForm.get('amount')?.setValue(val);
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
            const v = this.paymentForm.value;
            if (v.paymentMode === 'OFFLINE' && !this.canRecordOffline) return;
            const result: PaymentDialogResult = {
                amount: Number(v.amount),
                paymentMode: v.paymentMode,
                offlineMethod: v.paymentMode === 'OFFLINE' ? v.offlineMethod : undefined,
                transactionId: this.referenceRequired ? (v.transactionId || '').trim() : undefined
            };
            this.dialogRef.close(result);
        }
    }
}

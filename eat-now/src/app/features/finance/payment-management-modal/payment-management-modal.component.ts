import { ChangeDetectionStrategy, Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-payment-management-modal',
  templateUrl: './payment-management-modal.component.html',
  styleUrls: ['./payment-management-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentManagementModalComponent {
  payment = {
    referenceNumber: '',
    tenantId: '',
    amount: null,
    paymentMode: 'OFFLINE',
    createdAt: new Date(),
    status: 'PENDING',
    paymentChannel: 'CASH',
    initiatedBy: 'ADMIN_PANEL'
  };

  constructor(
    public dialogRef: MatDialogRef<PaymentManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    if (data?.payment) {
      this.payment = { ...data.payment };
      // Ensure createdAt is a Date object
      if (this.payment.createdAt && !(this.payment.createdAt instanceof Date)) {
        this.payment.createdAt = new Date(this.payment.createdAt);
      }
    }
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    const result = {
      ...this.payment,
      createdAt: this.payment.createdAt ? new Date(this.payment.createdAt).toISOString() : null
    };
    this.dialogRef.close(result);
  }
}
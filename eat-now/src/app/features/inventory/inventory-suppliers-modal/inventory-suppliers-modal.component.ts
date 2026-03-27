// inventory-suppliers-modal.component.ts
import { ChangeDetectionStrategy, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Supplier, InventoryService } from '../../../shared/services/inventory.service';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-inventory-suppliers-modal',
  templateUrl: './inventory-suppliers-modal.component.html',
  styleUrls: ['./inventory-suppliers-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventorySuppliersModalComponent implements OnInit {

  supplier: Partial<Supplier> = {
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gst: '',
    isActive: true
  };

  isEditMode = false;

  constructor(
    public dialogRef: MatDialogRef<InventorySuppliersModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { supplier?: Supplier },
    private inventoryService: InventoryService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService
  ) {
    if (data?.supplier) {
      this.supplier = { ...data.supplier };
      this.isEditMode = true;
    }
  }

  ngOnInit(): void { }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (!this.supplier.name || !this.supplier.phone) {
      this.apiService.openSnackBar('Please fill in the supplier name and phone number', 'WARN');
      return;
    }

    if (this.isEditMode && this.data.supplier?.id) {
      this.inventoryService.updateSupplier(this.data.supplier.id, this.supplier);
    } else {
      this.inventoryService.addSupplier(this.supplier as Omit<Supplier, 'id' | 'createdAt'>);
    }

    this.dialogRef.close(this.supplier);
  }
}

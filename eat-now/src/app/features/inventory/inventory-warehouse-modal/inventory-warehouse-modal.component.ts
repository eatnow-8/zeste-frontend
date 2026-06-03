import { Component, Inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { Warehouse } from '../inventory-warehouse/inventory-warehouse.component';

@Component({
  selector: 'app-inventory-warehouse-modal',
  templateUrl: './inventory-warehouse-modal.component.html',
  styleUrls: ['./inventory-warehouse-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryWarehouseModalComponent {
  isEditMode: boolean;
  isSaving = false;

  form: Partial<Warehouse> = {
    warehouseName: '',
    city: '',
    state: '',
    country: '',
    pinCode: '',
    contactName: '',
    address: '',
    phone: '',
    email: ''
  };

  constructor(
    public dialogRef: MatDialogRef<InventoryWarehouseModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { warehouse: Warehouse | null },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.isEditMode = !!data?.warehouse;
    if (data?.warehouse) {
      this.form = { ...data.warehouse };
    }
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.form.warehouseName?.trim() || !this.form.city?.trim()) return;
    this.isSaving = true;

    const payload = {
      ...(this.isEditMode && this.data.warehouse?.id ? { id: this.data.warehouse.id } : {}),
      warehouseName: this.form.warehouseName?.trim(),
      city: this.form.city?.trim(),
      state: this.form.state?.trim(),
      country: this.form.country?.trim(),
      pinCode: this.form.pinCode?.trim(),
      contactName: this.form.contactName?.trim(),
      address: this.form.address?.trim(),
      phone: this.form.phone?.trim(),
      email: this.form.email?.trim()
    };

    const obs = this.isEditMode
      ? this.inventoryService.updateWarehouse(payload)
      : this.inventoryService.createWarehouse(payload);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Warehouse updated.' : 'Warehouse created.'), 'SUCCESS');
          this.dialogRef.close(true);
        }
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isSaving = false;
        this.cdr.markForCheck();
      }
    });
  }
}

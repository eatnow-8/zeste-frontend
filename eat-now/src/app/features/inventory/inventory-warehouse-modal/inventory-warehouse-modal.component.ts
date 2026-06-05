import { Component, Inject, ChangeDetectionStrategy, ChangeDetectorRef, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { Warehouse } from '../inventory-warehouse/inventory-warehouse.component';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';

@Component({
  selector: 'app-inventory-warehouse-modal',
  templateUrl: './inventory-warehouse-modal.component.html',
  styleUrls: ['./inventory-warehouse-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryWarehouseModalComponent implements OnInit {
  isEditMode: boolean;
  isSaving = false;
  isLoadingDetails = false;

  phonePattern = this.validationPatterns.PHONE.INDIAN_MOBILE;
  emailPattern = this.validationPatterns.EMAIL.STANDARD;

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
    private cdr: ChangeDetectorRef,
    public validationPatterns: ValidationPatternsService
  ) {
    this.isEditMode = !!data?.warehouse;
    if (data?.warehouse) {
      this.form = { ...data.warehouse };
    }
  }

  ngOnInit(): void {
    if (this.isEditMode && this.data.warehouse?.id) {
      this.isLoadingDetails = true;
      this.inventoryService.inquiryWarehouse(this.data.warehouse.id).subscribe({
        next: (res: { success: boolean; responseObject?: unknown; data?: unknown }) => {
          if (res?.success) {
            const fetched = (res.responseObject || res.data || res) as Partial<Warehouse>;
            if (fetched) {
              this.form = { ...this.form, ...fetched };
            }
          }
          this.isLoadingDetails = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingDetails = false;
          this.cdr.markForCheck();
        }
      });
    }
  }

  onlyNumbers(event: KeyboardEvent): boolean {
    const charCode = event.which ? event.which : event.keyCode;
    if (charCode > 31 && (charCode < 48 || charCode > 57)) {
      event.preventDefault();
      return false;
    }
    return true;
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (this.isLoadingDetails) return;
    if (!this.form.warehouseName?.trim() || !this.form.city?.trim()) return;

    const trimmedPhone = this.form.phone?.trim();
    const trimmedEmail = this.form.email?.trim();

    if (trimmedPhone && !this.phonePattern.test(trimmedPhone)) {
      this.apiService.openSnackBar('Please enter a valid 10-digit mobile number.', 'ERROR');
      return;
    }
    if (trimmedEmail && !this.emailPattern.test(trimmedEmail)) {
      this.apiService.openSnackBar('Please enter a valid email address.', 'ERROR');
      return;
    }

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
      phone: trimmedPhone,
      email: trimmedEmail
    };

    const obs = this.isEditMode
      ? this.inventoryService.updateWarehouse(payload)
      : this.inventoryService.createWarehouse(payload);

    obs.subscribe({
      next: (res: { success: boolean; message?: string }) => {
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

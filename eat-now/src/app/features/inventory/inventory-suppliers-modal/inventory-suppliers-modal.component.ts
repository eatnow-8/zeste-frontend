// inventory-suppliers-modal.component.ts
import { ChangeDetectionStrategy, Component, Inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Vendor } from '../../../shared/services/inventory.service';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';

@Component({
  selector: 'app-inventory-suppliers-modal',
  templateUrl: './inventory-suppliers-modal.component.html',
  styleUrls: ['./inventory-suppliers-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventorySuppliersModalComponent implements OnInit {

  vendor: Partial<Vendor> = {
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gst: '',
    isActive: true
  };

  isEditMode = false;
  isSaving = false;
  isLoadingDetails = false;

  constructor(
    public dialogRef: MatDialogRef<InventorySuppliersModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { vendor?: Vendor },
    private inventoryService: InventoryManagementService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.vendor) {
      this.vendor = { ...data.vendor };
      this.isEditMode = true;
    }
  }

  ngOnInit(): void {
    if (this.isEditMode && this.data.vendor?.id) {
      this.isLoadingDetails = true;
      this.inventoryService.inquiryVendor(this.data.vendor.id).subscribe({
        next: (res: { success: boolean; responseObject?: unknown; data?: unknown }) => {
          if (res?.success) {
            const fetched = (res.responseObject || res.data || res) as Partial<Vendor>;
            if (fetched) {
              this.vendor = { ...this.vendor, ...fetched };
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

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.vendor.name || !this.vendor.phone) {
      this.apiService.openSnackBar('Please fill in the vendor name and phone number', 'WARN');
      return;
    }
    this.isSaving = true;

    const payload = {
      ...(this.isEditMode && this.data.vendor?.id ? { id: this.data.vendor.id } : {}),
      name: this.vendor.name.trim(),
      contactPerson: this.vendor.contactPerson?.trim() || '',
      phone: this.vendor.phone.trim(),
      email: this.vendor.email?.trim() || '',
      address: this.vendor.address?.trim() || '',
      gst: this.vendor.gst?.trim() || '',
      isActive: this.vendor.isActive ?? true
    };

    const obs = this.isEditMode
      ? this.inventoryService.updateVendor(payload)
      : this.inventoryService.createVendor(payload);

    obs.subscribe({
      next: (res: { success: boolean; message?: string }) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Vendor updated.' : 'Vendor created.'), 'SUCCESS');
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

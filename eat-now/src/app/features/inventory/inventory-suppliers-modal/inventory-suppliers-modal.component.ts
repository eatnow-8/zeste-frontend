// inventory-suppliers-modal.component.ts
import { ChangeDetectionStrategy, Component, Inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';

import { trackRow } from '../../../common-library/utils/track-by';
@Component({
  selector: 'app-inventory-suppliers-modal',
  templateUrl: './inventory-suppliers-modal.component.html',
  styleUrls: ['./inventory-suppliers-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventorySuppliersModalComponent implements OnInit {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;


  vendor: any = {
    vendorName: '',
    contactName: '',
    phone: '',
    email: '',
    address: '',
    gst: '',
    isActive: true,
    mappings: []
  };

  isEditMode = false;
  isSaving = false;
  isLoadingDetails = false;

  items: { id: string; label: string }[] = [];
  warehouses: { id: string; label: string }[] = [];

  constructor(
    public dialogRef: MatDialogRef<InventorySuppliersModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { vendor?: any },
    private inventoryService: InventoryManagementService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.vendor) {
      const v = data.vendor;
      this.vendor = {
        id: v.id,
        vendorName: v.vendorName || v.name || '',
        contactName: v.contactName || v.contactPerson || '',
        phone: v.phone || '',
        email: v.email || '',
        address: v.address || '',
        gst: v.gst || '',
        isActive: v.isActive ?? true,
        mappings: v.mappings || []
      };
      this.isEditMode = true;
    }
  }

  ngOnInit(): void {
    this.loadDropdowns();

    if (this.isEditMode && this.data.vendor?.id) {
      this.isLoadingDetails = true;
      this.inventoryService.inquiryVendor(this.data.vendor.id).subscribe({
        next: (res: { success: boolean; responseObject?: any; data?: any }) => {
          if (res?.success) {
            const responseObj = res.responseObject;
            const fetchedVendor = responseObj?.vendor || responseObj;
            const fetchedMappings = responseObj?.mappings || [];
            if (fetchedVendor) {
              this.vendor = {
                id: fetchedVendor.id,
                vendorName: fetchedVendor.vendorName || '',
                contactName: fetchedVendor.contactName || '',
                phone: fetchedVendor.phone || '',
                email: fetchedVendor.email || '',
                address: fetchedVendor.address || '',
                gst: fetchedVendor.gst || '',
                isActive: fetchedVendor.active ?? fetchedVendor.isActive ?? true,
                mappings: fetchedMappings.length > 0 ? fetchedMappings : [{ itemId: '', warehouseId: '' }]
              };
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
    } else {
      this.vendor.mappings = [{ itemId: '', warehouseId: '' }];
    }
  }

  loadDropdowns(): void {
    // Load items for selection dropdown
    this.inventoryService.getAllItems(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.items = (res.responseObject || []).map((i: any) => ({
            id: i.id,
            label: i.itemName || i.name
          }));
          this.cdr.markForCheck();
        }
      }
    });

    // Load warehouses for selection dropdown
    this.inventoryService.getAllWarehouses(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.warehouses = (res.responseObject || []).map((w: any) => ({
            id: w.id,
            label: w.warehouseName || w.name
          }));
          this.cdr.markForCheck();
        }
      }
    });
  }

  addMapping(): void {
    if (!this.vendor.mappings) {
      this.vendor.mappings = [];
    }
    this.vendor.mappings.push({ itemId: '', warehouseId: '' });
    this.cdr.markForCheck();
  }

  removeMapping(index: number): void {
    if (this.vendor.mappings) {
      this.vendor.mappings.splice(index, 1);
      this.cdr.markForCheck();
    }
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.vendor.vendorName || !this.vendor.phone || !this.vendor.contactName || !this.vendor.email || !this.vendor.address) {
      this.apiService.openSnackBar('Please fill in all required fields', 'WARN');
      return;
    }
    this.isSaving = true;

    // Filter out empty or incomplete mappings before saving
    const cleanMappings = (this.vendor.mappings || [])
      .filter((m: any) => m.itemId && m.warehouseId)
      .map((m: any) => ({
        itemId: m.itemId,
        warehouseId: m.warehouseId
      }));

    const payload = {
      ...(this.isEditMode && this.data.vendor?.id ? { id: this.data.vendor.id } : {}),
      vendorName: this.vendor.vendorName.trim(),
      contactName: this.vendor.contactName?.trim() || '',
      phone: this.vendor.phone.trim(),
      email: this.vendor.email?.trim() || '',
      address: this.vendor.address?.trim() || '',
      gst: this.vendor.gst?.trim() || '',
      isActive: this.vendor.isActive ?? true,
      mappings: cleanMappings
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

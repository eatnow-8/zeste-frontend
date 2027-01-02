import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService, INVENTORY_UOMS, InventoryUom } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryItem } from '../inventory-items/inventory-items.component';

interface ItemTypeOption {
  id: string;
  itemTypeName: string;
}

@Component({
  selector: 'app-inventory-items-modal',
  templateUrl: './inventory-items-modal.component.html',
  styleUrls: ['./inventory-items-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsModalComponent implements OnInit {
  isEditMode: boolean;
  isSaving = false;
  isLoadingTypes = false;

  form = {
    itemName: '',
    itemTypeId: '',
    uom: '' as InventoryUom | '',
    trackExpiry: false,
    shelfLifeDays: null as number | null,
    active: true
  };

  readonly uomOptions = INVENTORY_UOMS;

  itemTypes: ItemTypeOption[] = [];

  constructor(
    public dialogRef: MatDialogRef<InventoryItemsModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { item: InventoryItem | null },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.isEditMode = !!data?.item?.id;
    if (data?.item) {
      this.form.itemName = data.item.itemName || '';
      this.form.itemTypeId = data.item.itemTypeId || '';
      this.form.uom = data.item.uom || '';
      this.form.trackExpiry = !!data.item.trackExpiry;
      this.form.shelfLifeDays = data.item.shelfLifeDays ?? null;
      this.form.active = data.item.active !== false;
    }
  }

  ngOnInit(): void {
    this.loadItemTypes();
  }

  loadItemTypes(): void {
    this.isLoadingTypes = true;
    this.inventoryService.getAllItemTypes(0, 100).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.itemTypes = (res.responseObject || []).filter((t: any) => t.active !== false);
        }
        this.isLoadingTypes = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingTypes = false;
        this.cdr.markForCheck();
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.form.itemName.trim() || !this.form.itemTypeId || !this.form.uom) {
      this.apiService.openSnackBar('Please fill in all required fields.', 'WARN');
      return;
    }
    // Backend rule (ItemServiceImpl): shelfLifeDays > 0 is required when trackExpiry is on.
    if (this.form.trackExpiry && !(Number(this.form.shelfLifeDays) > 0)) {
      this.apiService.openSnackBar('Enter shelf life (days) greater than 0 when expiry tracking is on.', 'WARN');
      return;
    }
    this.isSaving = true;

    // item/update overwrites uom, so it is always sent.
    const payload: any = {
      itemName: this.form.itemName.trim(),
      itemTypeId: this.form.itemTypeId,
      uom: this.form.uom,
      trackExpiry: this.form.trackExpiry,
      shelfLifeDays: this.form.trackExpiry ? Number(this.form.shelfLifeDays) : null
    };

    if (this.isEditMode && this.data.item?.id) {
      payload.id = this.data.item.id;
      payload.active = this.form.active;
    }

    const obs = this.isEditMode
      ? this.inventoryService.updateItem(payload)
      : this.inventoryService.createItem(payload);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Item updated.' : 'Item created.'), 'SUCCESS');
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

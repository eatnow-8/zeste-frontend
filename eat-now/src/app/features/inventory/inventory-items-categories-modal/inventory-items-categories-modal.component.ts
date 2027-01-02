import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryCategory } from '../inventory-items-categories/inventory-items-categories.component';

@Component({
  selector: 'app-inventory-items-categories-modal',
  templateUrl: './inventory-items-categories-modal.component.html',
  styleUrl: './inventory-items-categories-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsCategoriesModalComponent {
  isEditMode: boolean;
  isSaving = false;

  form = {
    itemTypeName: '',
    description: '',
    active: true
  };

  suggestedTypes = [
    { name: 'Electronics', desc: 'Electronic devices and components', icon: 'bi-cpu' },
    { name: 'Food & Groceries', desc: 'Rice, dal, vegetables, spices, cooking oil', icon: 'bi-basket' },
    { name: 'Cleaning Supplies', desc: 'Brooms, mops, detergents, disinfectants', icon: 'bi-droplet' },
    { name: 'Toiletries', desc: 'Soap, toilet paper, hand wash, air freshener', icon: 'bi-flower1' },
    { name: 'Bedding & Linens', desc: 'Bed sheets, pillows, blankets, towels', icon: 'bi-house' },
    { name: 'Stationery', desc: 'Registers, pens, files, paper', icon: 'bi-pencil' }
  ];

  constructor(
    public dialogRef: MatDialogRef<InventoryItemsCategoriesModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { category?: InventoryCategory | null },
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.isEditMode = !!data?.category?.id;
    if (data?.category) {
      this.form.itemTypeName = data.category.itemTypeName || data.category.name || '';
      this.form.description = data.category.description || '';
      this.form.active = data.category.isActive !== false;
    }
  }

  selectSuggested(suggested: { name: string; desc: string }): void {
    this.form.itemTypeName = suggested.name;
    this.form.description = suggested.desc;
    this.cdr.markForCheck();
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.form.itemTypeName.trim()) {
      this.apiService.openSnackBar('Please enter a type name.', 'WARN');
      return;
    }
    this.isSaving = true;

    const payload: any = {
      itemTypeName: this.form.itemTypeName.trim(),
      description: this.form.description.trim()
    };

    if (this.isEditMode && this.data.category?.id) {
      payload.id = this.data.category.id;
      payload.active = this.form.active;
    }

    const obs = this.isEditMode
      ? this.inventoryService.updateItemType(payload)
      : this.inventoryService.createItemType(payload);

    obs.subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.apiService.openSnackBar(res.message || (this.isEditMode ? 'Item type updated.' : 'Item type created.'), 'SUCCESS');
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

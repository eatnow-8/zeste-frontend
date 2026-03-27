import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { InventoryService } from '../../../shared/services/inventory.service';
import { Category } from '../../../shared/services/inventory.service';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';

export interface RoomDetails {
  roomNumber: string;
  type: string;
  monthlyRent: number | null;
  securityDeposit: number | null;
  floor: string | null;
  beds: number | null;
  status: string;
  description: string;
  amenities: string[];
}

@Component({
  selector: 'app-inventory-items-categories-modal',
  templateUrl: './inventory-items-categories-modal.component.html',
  styleUrl: './inventory-items-categories-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsCategoriesModalComponent implements OnInit {

  category: Partial<Category> = {
    name: '',
    description: '',
    parentId: null,
    isActive: true
  };

  existingCategories: Category[] = [];
  isEditMode = false;

  suggestedCategories = [
    { name: 'Food & Groceries', desc: 'Rice, dal, vegetables, spices, cooking oil', icon: 'bi-basket' },
    { name: 'Cleaning Supplies', desc: 'Brooms, mops, detergents, disinfectants', icon: 'bi-droplet' },
    { name: 'Toiletries', desc: 'Soap, toilet paper, hand wash, air freshener', icon: 'bi-flower1' },
    { name: 'Bedding & Linens', desc: 'Bed sheets, pillows, blankets, towels', icon: 'bi-house' },
    { name: 'Kitchen Items', desc: 'Utensils, plates, glasses, containers', icon: 'bi-cup-hot' },
    { name: 'Maintenance', desc: 'Light bulbs, tools, paint, repair items', icon: 'bi-tools' },
    { name: 'Stationery', desc: 'Registers, pens, files, paper', icon: 'bi-pencil' },
    { name: 'Medical Supplies', desc: 'First aid, medicines, sanitizers', icon: 'bi-plus-circle' }
  ];

  constructor(
    public dialogRef: MatDialogRef<InventoryItemsCategoriesModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { category?: Category },
    private inventoryService: InventoryService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.category) {
      this.category = { ...data.category };
      this.isEditMode = true;
    }
  }

  ngOnInit(): void {
    this.inventoryService.categories$.subscribe(cats => {
      this.existingCategories = cats.filter(c =>
        !this.data?.category || c.id !== this.data.category.id
      );
      this.cdr.markForCheck();
    });
  }

  selectSuggested(suggested: any): void {
    this.category.name = suggested.name;
    this.category.description = suggested.desc;
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (!this.category.name) {
      this.apiService.openSnackBar('Please enter a category name', 'WARN');
      return;
    }

    if (this.isEditMode && this.data.category?.id) {
      this.inventoryService.updateCategory(this.data.category.id, this.category);
    } else {
      this.inventoryService.addCategory(this.category as Omit<Category, 'id' | 'createdAt'>);
    }

    this.dialogRef.close(this.category);
  }
}

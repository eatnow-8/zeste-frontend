import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { FileService } from '../../../shared/services/file.service';
import {
  InventoryItem,
  Category,
  Unit,
  InventoryService
} from '../../../shared/services/inventory.service';
import { ValidationPatternsService } from '../../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../../common-library/services/error-messages.service';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-inventory-items-modal',
  templateUrl: './inventory-items-modal.component.html',
  styleUrls: ['./inventory-items-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryItemsModalComponent implements OnInit {

  item: Partial<InventoryItem> = {
    name: '',
    categoryId: '',
    unitId: '',
    sku: '',
    minStockLevel: 10,
    costPrice: 0,
    description: '',
    imageUrl: '',
    isActive: true
  };

  imageFile?: File;
  imagePreviewUrl: SafeUrl | null = null;
  isUploading = false;

  categories: Category[] = [];
  units: Unit[] = [];
  isEditMode = false;

  constructor(
    public dialogRef: MatDialogRef<InventoryItemsModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { item?: InventoryItem },
    private inventoryService: InventoryService,
    private fileService: FileService,
    private sanitizer: DomSanitizer,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.item) {
      this.item = { ...data.item };
      this.isEditMode = true;
      if (this.item.imageUrl) {
        this.downloadExistingImage(this.item.imageUrl);
      }
    }
  }

  async downloadExistingImage(filename: string) {
    if (!filename || filename.startsWith('data:') || filename.startsWith('blob:') || filename.startsWith('http')) {
      this.imagePreviewUrl = filename;
      this.cdr.markForCheck();
      return;
    }

    try {
      const res = await firstValueFrom(this.fileService.downloadFile(filename));
      if (res && res.success && res.data && res.data.content) {
        this.imagePreviewUrl = `data:image/png;base64,${res.data.content}`;
        this.cdr.markForCheck();
      }
    } catch (error) {
      console.error('Failed to download inventory image:', error);
    }
  }

  ngOnInit(): void {
    this.inventoryService.categories$.subscribe(cats => {
      this.categories = cats.filter(c => c.isActive);
      this.cdr.markForCheck();
    });

    this.inventoryService.units$.subscribe(units => {
      this.units = units.filter(u => u.isActive);
      this.cdr.markForCheck();
    });

    if (!this.isEditMode) {
      this.item.sku = this.generateSKU();
    }
  }

  generateSKU(): string {
    const prefix = 'ITM';
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${random}`;
  }

  regenerateSKU(): void {
    this.item.sku = this.generateSKU();
  }

  getCategoryName(categoryId: string | undefined): string {
    if (!categoryId) return '';
    return this.categories.find(c => c.id === categoryId)?.name ?? '';
  }

  getUnitName(unitId: string | undefined): string {
    if (!unitId) return '';
    return this.units.find(u => u.id === unitId)?.name ?? '';
  }

  getUnitShortName(unitId: string | undefined): string {
    if (!unitId) return '';
    return this.units.find(u => u.id === unitId)?.shortName ?? '';
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file && file.type.startsWith('image/')) {
      this.imageFile = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result) {
          this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(e.target.result as string);
          this.cdr.markForCheck();
        }
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage(): void {
    this.imageFile = undefined;
    this.imagePreviewUrl = null;
    this.item.imageUrl = '';
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  async onSave() {
    if (!this.item.name || !this.item.categoryId || !this.item.unitId) {
      this.apiService.openSnackBar('Please fill in all required fields: Item Name, Category, and Unit', 'WARN');
      return;
    }

    this.isUploading = true;

    if (this.imageFile) {
      try {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.imageFile]));
        if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.length > 0) {
          this.item.imageUrl = uploadRes.data[0];
        }
      } catch (error) {
        console.error('Image upload failed:', error);
      }
    }

    this.item.categoryName = this.getCategoryName(this.item.categoryId);
    this.item.unitName = this.getUnitName(this.item.unitId);

    if (this.isEditMode && this.data.item?.id) {
      this.inventoryService.updateItem(this.data.item.id, this.item);
    } else {
      this.inventoryService.addItem(this.item as Omit<InventoryItem, 'id' | 'createdAt' | 'currentStock'>);
    }

    this.isUploading = false;
    this.dialogRef.close(this.item);
  }
}

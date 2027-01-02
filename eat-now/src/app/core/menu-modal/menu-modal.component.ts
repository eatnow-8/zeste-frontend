import { Component, ElementRef, ViewChild, OnInit, Inject, ChangeDetectionStrategy, ChangeDetectorRef, TemplateRef } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { MealTypeService, MealType } from '../menu/services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';
import { ITEM_IMAGE_TYPES, isItemImage } from '../menu/image-check';
import { firstValueFrom } from 'rxjs';

export type ItemType = 'VEG' | 'NON_VEG' | 'EGG';

export interface MenuItem {
  id?: string;
  itemName: string;
  description: string;
  mealTypeId: string;
  itemType: ItemType | '';
  isAvailable: boolean | null;
  imageFile?: File;
  imageUrl?: string;
}

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-menu-modal',
  templateUrl: './menu-modal.component.html',
  styleUrls: ['./menu-modal.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ]
})
export class MenuModalComponent implements OnInit {
  @ViewChild('itemImageInput') itemImageInput!: ElementRef<HTMLInputElement>;
  @ViewChild('mealConfigTemplate') mealConfigTemplate!: TemplateRef<any>;
  mealConfigDialogRef: any = null;

  // Item type options for template
  readonly itemTypeOptions: { value: ItemType; label: string; icon: string; colorClass: string }[] = [
    { value: 'VEG', label: 'Veg', icon: 'bi-record-circle', colorClass: 'text-success' },
    { value: 'NON_VEG', label: 'Non-Veg', icon: 'bi-caret-up-square', colorClass: 'text-danger' },
    { value: 'EGG', label: 'Egg', icon: 'bi-egg', colorClass: 'text-warning' }
  ];

  newMealType = '';
  newMealDescription = '';
  editingMealId: string | null = null;

  menu: MenuItem = {
    itemName: '',
    description: '',
    mealTypeId: '',
    itemType: '',
    isAvailable: null
  };

  imagePreviewUrl: SafeUrl | null = null;

  // Meal Type Configuration
  availableMealTypes: MealType[] = [];
  showMealConfig = false;
  isLoadingMealTypes = false;

  constructor(
    public dialogRef: MatDialogRef<MenuModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private sanitizer: DomSanitizer,
    private mealTypeService: MealTypeService,
    private apiService: ApiService,
    private fileService: FileService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {
    if (data && data.menu) {
      this.menu = { ...data.menu };
      if (this.menu.imageUrl) {
        this.downloadExistingImage(this.menu.imageUrl);
      }
      // If we are editing, we MUST load meal types immediately so the dropdown patches correctly
      this.loadMealTypes();
    }
  }

  /**
   * Download existing image from server using FileService
   */
  async downloadExistingImage(filename: string) {
    if (!filename || filename.startsWith('data:') || filename.startsWith('blob:') || filename.startsWith('http')) {
      this.imagePreviewUrl = filename;
      return;
    }

    try {
      const res = await firstValueFrom(this.fileService.downloadFile(filename));
      if (res && res.success && res.data && res.data.content) {
        this.imagePreviewUrl = `data:image/png;base64,${res.data.content}`;
      }
    } catch (error) {
      console.error('Failed to download menu image:', error);
    } finally {
      this.cdr.markForCheck();
    }
  }

  ngOnInit(): void {
    // Lazy loading meal types when needed
  }

  /**
   * Fetch all meal types from the API
   */
  loadMealTypes(): void {
    this.isLoadingMealTypes = true;
    this.mealTypeService.listMealType(0, 100).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.availableMealTypes = res.data.records || [];
        }
        this.isLoadingMealTypes = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoadingMealTypes = false;
        this.apiService.openSnackBar('Failed to load meal types', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  trackByMealType(index: number, type: MealType): string {
    return type.id || index.toString();
  }

  openMealTypeConfig(): void {
    this.showMealConfig = true;
    this.loadMealTypes();

    this.mealConfigDialogRef = this.dialog.open(this.mealConfigTemplate, {
      panelClass: 'meal-config-dialog-panel',
      backdropClass: 'meal-config-backdrop',
      disableClose: false,
      autoFocus: false
    });

    this.mealConfigDialogRef.afterClosed().subscribe(() => {
      this.closeConfig();
    });
  }

  onDropdownOpened(opened: boolean): void {
    if (opened && this.availableMealTypes.length === 0) {
      this.loadMealTypes();
    }
  }

  closeConfig(): void {
    this.showMealConfig = false;
    if (this.mealConfigDialogRef) {
      const ref = this.mealConfigDialogRef;
      this.mealConfigDialogRef = null;
      ref.close();
    }
    this.resetMealForm();
    this.cdr.markForCheck();
  }

  closeConfigWithSave(): void {
    if (this.newMealType.trim()) {
      this.addMealType();
    }
    this.closeConfig();
  }

  readonly itemImageTypes = ITEM_IMAGE_TYPES;

  async onImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file && await isItemImage(file)) {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        if (e.target?.result) {
          // security-ok: data: URL of an image the user just picked, shown only in <img>
          this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(e.target.result as string);
        }
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    } else if (file) {
      input.value = '';
      this.apiService.openSnackBar('Please select a JPEG, PNG or WEBP image under 2MB', 'ERROR');
    }
  }

  /**
   * Save or Update a meal type through the API
   */
  addMealType(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    const trimmed = this.newMealType.trim();
    if (!trimmed) return;

    // Check if adding a new meal with a name that already exists (only if not editing)
    if (!this.editingMealId) {
      const exists = this.availableMealTypes.some(t => t.name.toLowerCase() === trimmed.toLowerCase());
      if (exists) {
        this.apiService.openSnackBar('Meal type already exists', 'WARN');
        return;
      }
    }

    const payload: Partial<MealType> = {
      name: trimmed,
      description: this.newMealDescription || `${trimmed} meal`
    };

    if (this.editingMealId) {
      payload.id = this.editingMealId;
      this.mealTypeService.updateMealType(payload).subscribe({
        next: (res) => {
          if (res.success) {
            const index = this.availableMealTypes.findIndex(t => t.id === this.editingMealId);
            if (index !== -1) {
              const updatedList = [...this.availableMealTypes];
              updatedList[index] = res.data;
              this.availableMealTypes = updatedList;
            }
            this.resetMealForm();
            this.apiService.openSnackBar('Meal type updated successfully', 'SUCCESS');
            this.closeConfig();
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.apiService.openSnackBar('Failed to update meal type', 'ERROR');
          this.cdr.markForCheck();
        }
      });
    } else {
      this.mealTypeService.saveMealType(payload).subscribe({
        next: (res) => {
          if (res.success) {
            this.availableMealTypes = [...this.availableMealTypes, res.data];
            this.menu.mealTypeId = res.data.id; // Auto-select the newly created meal type
            this.resetMealForm();
            this.apiService.openSnackBar('Meal type added successfully', 'SUCCESS');
            this.closeConfig();
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.apiService.openSnackBar('Failed to save meal type', 'ERROR');
          this.cdr.markForCheck();
        }
      });
    }
  }

  onEditMealType(type: MealType): void {
    this.editingMealId = type.id || null;
    this.newMealType = type.name;
    this.newMealDescription = type.description;
  }

  resetMealForm(): void {
    this.newMealType = '';
    this.newMealDescription = '';
    this.editingMealId = null;
  }

  removeMealType(type: MealType): void {
    // Soft remove from local list for now if delete API not available
    this.availableMealTypes = this.availableMealTypes.filter(t => t.id !== type.id);
    if (this.menu.mealTypeId === type.id) {
      this.menu.mealTypeId = '';
    }
  }

  removeImage(): void {
    this.menu.imageFile = undefined;
    this.imagePreviewUrl = null;
    if (this.itemImageInput) {
      this.itemImageInput.nativeElement.value = '';
    }
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    // Return the selected meal type object along with menu
    const selectedType = this.availableMealTypes.find(t => t.id === this.menu.mealTypeId);
    const payload = {
      ...this.menu,
      mealTypeName: selectedType?.name || ''
    };
    this.dialogRef.close(payload);
  }

  /** Check if form is valid */
  get isFormValid(): boolean {
    return !!(this.menu.itemName?.trim() && this.menu.mealTypeId && this.menu.itemType && this.menu.isAvailable !== null);
  }
}
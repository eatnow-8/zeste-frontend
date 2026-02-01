import { Component, ElementRef, ViewChild, OnInit, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { MealTypeService, MealType } from '../menu/services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';

export type ItemType = 'VEG' | 'NON_VEG' | 'EGG';

export interface MenuItem {
  id?: string;
  itemName: string;
  description: string;
  mealTypeId: string;
  itemType: ItemType;
  isAvailable: boolean;
  imageFile?: File;
  imageUrl?: string;
}

@Component({
  selector: 'app-menu-modal',
  templateUrl: './menu-modal.component.html',
  styleUrls: ['./menu-modal.component.scss']
})
export class MenuModalComponent implements OnInit {
  @ViewChild('itemImageInput') itemImageInput!: ElementRef<HTMLInputElement>;

  // Item type options for template
  readonly itemTypeOptions: { value: ItemType; label: string; icon: string; colorClass: string }[] = [
    { value: 'VEG', label: 'Veg', icon: 'bi-circle-fill', colorClass: 'text-success' },
    { value: 'NON_VEG', label: 'Non-Veg', icon: 'bi-circle-fill', colorClass: 'text-danger' },
    { value: 'EGG', label: 'Egg', icon: 'bi-egg-fill', colorClass: 'text-warning' }
  ];

  newMealType = '';
  newMealDescription = '';

  menu: MenuItem = {
    itemName: '',
    description: '',
    mealTypeId: '',
    itemType: 'VEG',
    isAvailable: true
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
    private apiService: ApiService
  ) {
    if (data && data.menu) {
      this.menu = { ...data.menu };
      if (this.menu.imageUrl) {
        this.imagePreviewUrl = this.menu.imageUrl;
      }
    }
  }

  ngOnInit(): void {
    this.loadMealTypes();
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
      },
      error: (err) => {
        this.isLoadingMealTypes = false;
        this.apiService.openSnackBar('Failed to load meal types', 'ERROR');
      }
    });
  }

  trackByMealType(index: number, type: MealType): string {
    return type.id || index.toString();
  }

  openMealTypeConfig(): void {
    this.showMealConfig = true;
  }

  closeConfig(): void {
    this.showMealConfig = false;
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file && file.type.startsWith('image/') && file.size <= 2 * 1024 * 1024) {
      this.menu.imageFile = file;
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        if (e.target?.result) {
          this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(e.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    } else if (file) {
      this.apiService.openSnackBar('Please select a valid image under 2MB', 'ERROR');
    }
  }

  /**
   * Save a new meal type through the API
   */
  addMealType(): void {
    const trimmed = this.newMealType.trim();
    if (!trimmed) return;

    const exists = this.availableMealTypes.some(t => t.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      this.apiService.openSnackBar('Meal type already exists', 'WARN');
      return;
    }

    const payload: Partial<MealType> = {
      name: trimmed,
      description: this.newMealDescription || `${trimmed} meal`
    };

    this.mealTypeService.saveMealType(payload).subscribe({
      next: (res) => {
        if (res.success) {
          this.availableMealTypes.push(res.data);
          this.newMealType = '';
          this.newMealDescription = '';
          this.apiService.openSnackBar('Meal type added successfully', 'SUCCESS');
        }
      },
      error: (err) => {
        this.apiService.openSnackBar('Failed to save meal type', 'ERROR');
      }
    });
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
    return !!(this.menu.itemName?.trim() && this.menu.mealTypeId);
  }
}
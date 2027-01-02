import { Subscription } from 'rxjs';
import { PageSizeSelectComponent } from '../../shared/page-size-select/page-size-select.component';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { MenuModalComponent } from '../menu-modal/menu-modal.component';
import { MenuItemService, MenuItemRequest } from './services/menu-item.service';
import { MealTypeService, MealType } from './services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';
import { FileService } from '../../shared/services/file.service';
import { ConfirmService } from '../../shared/services/confirm.service';

export interface MenuItem {
  id: string;
  itemName: string;
  description?: string;
  mealTypeId: string;
  mealTypeName?: string;
  itemType: 'VEG' | 'NON_VEG' | 'EGG';
  isAvailable: boolean;
  imageUrl?: string;
}

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LiveSearchDirective, PageSizeSelectComponent, 
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatTooltipModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule
  ]
})
export class MenuComponent implements OnInit, OnDestroy {
  public allMenuItems: MenuItem[] = [];
  public availableMealTypes: MealType[] = [];

  private searchSubject = new Subject<string>();

  public selectedMealTypeFilter: string = 'All';
  public searchText: string = '';

  public pageSizeOptions = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public totalItems = 0;
  public isLoading = false;
  public noDataMessage: string = 'No menu items found.';

  public pagedMenuItems: MenuItem[] = [];
  public displayedColumns: string[] = ['itemName', 'mealType', 'itemType', 'status', 'actions'];

  constructor(
    private dialog: MatDialog,
    private menuItemService: MenuItemService,
    private mealTypeService: MealTypeService,
    private apiService: ApiService,
    private fileService: FileService,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.cdr.markForCheck();
    });
    this.loadInitialData();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  /**
   * Load Meal Types first, then Menu Items to ensure mapping works
   */
  async loadInitialData() {
    this.isLoading = true;
    try {
      // First fetch meal types
      const mealTypesRes: any = await firstValueFrom(this.mealTypeService.listMealType(0, 100));
      if (mealTypesRes && mealTypesRes.success) {
        this.availableMealTypes = mealTypesRes.data.records || [];
      }

      this.loadMenuItems();
    } catch (error) {
      console.error('Error loading initial data:', error);
      this.apiService.openSnackBar('Failed to load menu data', 'ERROR');
      this.isLoading = false;
    }
  }

  private loadSub?: Subscription;

  loadMenuItems() {
    // Typing searches again: a slow earlier answer must not overwrite the newer one.
    this.loadSub?.unsubscribe();
    this.isLoading = true;
    this.loadSub = this.menuItemService.listMenuItem(this.currentPage - 1, this.pageSize, this.searchText).subscribe({
      next: (res) => {
        if (res.success && res.data?.records) {
          const records = res.data.records || [];
          this.allMenuItems = records.map((rec: any) => ({
            id: rec.id,
            itemName: rec.itemNameEn,
            description: rec.descriptionEn,
            mealTypeId: rec.mealTypeId,
            mealTypeName: this.availableMealTypes.find(t => t.id === rec.mealTypeId)?.name || 'Unknown',
            itemType: rec.itemType,
            isAvailable: rec.available,
            imageUrl: rec.imageUrl
          }));
          this.totalItems = res.data.totalCount || 0;
          this.pagedMenuItems = [...this.allMenuItems];
          this.noDataMessage = 'No menu items found.';
        } else {
          this.allMenuItems = [];
          this.pagedMenuItems = [];
          this.totalItems = 0;
          
          const isNoData = res.message?.toLowerCase().includes('no data') || 
                          res.message?.toLowerCase().includes('not found') ||
                          !res.message;
          
          if (!isNoData) {
            this.apiService.openSnackBar(res.message || 'Failed to load menu items', 'ERROR');
          }
          this.noDataMessage = res.message || 'No matching menu items found';
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.allMenuItems = [];
        this.pagedMenuItems = [];
        this.totalItems = 0;
        this.noDataMessage = err.error?.message || err.message || 'No matching menu items found';
        this.cdr.markForCheck();
      }
    });
  }

  // --- Search ---
  get filteredMenuItems(): MenuItem[] {
    const q = this.searchText.trim().toLowerCase();
    if (!q) return this.pagedMenuItems;
    return this.pagedMenuItems.filter(item =>
      (item.itemName?.toLowerCase().includes(q)) ||
      (item.mealTypeName?.toLowerCase().includes(q))
    );
  }

  onSearchChange(text: string) {
    this.searchSubject.next(text);
  }

  onSearch() {
    this.currentPage = 1;
    this.isLoading = true;

    if (this.searchText.trim()) {
      const filters = {
        name: this.searchText.trim(),
        active: true
      };

      this.mealTypeService.searchMealType(filters, 0, 10).subscribe({
        next: (res) => {
          // Whether meal types are found or not, we then fetch the actual menu items
          this.loadMenuItems();
        },
        error: (err) => {
          console.error('Meal Type Search Error:', err);
          this.loadMenuItems();
        }
      });
    } else {
      this.loadMenuItems();
    }
  }

  // --- Pagination ---
  get totalPages() { return Math.max(1, Math.ceil(this.totalItems / this.pageSize)); }
  get showingFrom() { return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1; }
  get showingTo() { return Math.min(this.currentPage * this.pageSize, this.totalItems); }
  get pageNumbers() {
    const pages = [];
    for (let i = 1; i <= this.totalPages; i++) pages.push(i);
    return pages;
  }

  onPageSizeChange(size: number) {
    this.pageSize = size;
    this.currentPage = 1;
    this.loadMenuItems();
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.loadMenuItems();
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadMenuItems();
    }
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadMenuItems();
    }
  }

  // --- CRUD ---
  onAddNewMenu() {
    const dialogRef = this.dialog.open(MenuModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: {
        menu: null
      },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (result) {
        this.saveMenuItem(result);
      }
    });
  }

  private async saveMenuItem(data: any) {
    this.isLoading = true;
    let imageUrl = data.imageUrl || '';

    // If there's a new image file, upload it first
    if (data.imageFile) {
      try {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([data.imageFile]));
        if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.length > 0) {
          imageUrl = uploadRes.data[0]; // The API returns an array of filenames
        } else {
          this.apiService.openSnackBar('Image upload failed. The item was not saved.', 'ERROR');
          this.isLoading = false;
          this.cdr.markForCheck();
          return;
        }
      } catch (error) {
        console.error('Image upload failed:', error);
        this.apiService.openSnackBar('Image upload failed. The item was not saved.', 'ERROR');
        this.isLoading = false;
        this.cdr.markForCheck();
        return;
      }
    }

    const request: MenuItemRequest = {
      itemNameEn: data.itemName,
      descriptionEn: data.description,
      mealTypeId: data.mealTypeId,
      itemType: data.itemType,
      imageUrl: imageUrl,
      available: data.isAvailable
    };

    this.menuItemService.saveMenuItem(request).subscribe({
      next: (res) => {
        if (res.success) {
          this.apiService.openSnackBar('Menu item saved successfully', 'SUCCESS');
          this.loadMenuItems();
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.isLoading = false; // ApiService already showed the server's reason
      }
    });
  }

  onEditMenu(item: MenuItem) {
    const dialogRef = this.dialog.open(MenuModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: {
        menu: { ...item }
      },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop'
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (result) {
        this.updateMenuItem(result);
      }
    });
  }

  private async updateMenuItem(data: any) {
    this.isLoading = true;
    let imageUrl = data.imageUrl;

    // If there's a new image file, upload it first
    if (data.imageFile) {
      try {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([data.imageFile]));
        if (uploadRes && uploadRes.success && uploadRes.data && uploadRes.data.length > 0) {
          imageUrl = uploadRes.data[0];
        } else {
          this.apiService.openSnackBar('Image upload failed. The item was not saved.', 'ERROR');
          this.isLoading = false;
          this.cdr.markForCheck();
          return;
        }
      } catch (error) {
        console.error('Image upload failed:', error);
        this.apiService.openSnackBar('Image upload failed. The item was not saved.', 'ERROR');
        this.isLoading = false;
        this.cdr.markForCheck();
        return;
      }
    }

    const request: Partial<MenuItemRequest> = {
      id: data.id,
      itemNameEn: data.itemName,
      descriptionEn: data.description,
      mealTypeId: data.mealTypeId,
      itemType: data.itemType,
      imageUrl: imageUrl,
      available: data.isAvailable
    };

    this.menuItemService.updateMenuItem(request).subscribe({
      next: (res) => {
        if (res.success) {
          this.apiService.openSnackBar('Menu item updated successfully', 'SUCCESS');
          this.loadMenuItems();
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.isLoading = false; // ApiService already showed the server's reason
      }
    });
  }

  // No delete: zestecore has no menu-item delete endpoint; "Is Available: No" takes an item off new menus.

  onFilter() {
    // This could be updated to call the API with mealTypeId filter
    this.apiService.openSnackBar('Filter by meal type is coming soon through API', 'INFO');
  }

  onReset() {
    this.selectedMealTypeFilter = 'All';
    this.searchText = '';
    this.currentPage = 1;
    this.loadMenuItems();
  }

  trackById(_: number, item: MenuItem) {
    return item.id;
  }
}
import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MenuModalComponent } from '../menu-modal/menu-modal.component';
import { MenuItemService, MenuItemRequest } from './services/menu-item.service';
import { MealTypeService, MealType } from './services/meal-type.service';
import { ApiService } from '../../common-library/services/api.service';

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

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatTooltipModule
  ]
})
export class MenuComponent implements OnInit {
  public allMenuItems: MenuItem[] = [];
  public availableMealTypes: MealType[] = [];

  public selectedMealTypeFilter: string = 'All';

  public pageSizeOptions = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public totalItems = 0;
  public isLoading = false;

  public pagedMenuItems: MenuItem[] = [];
  public displayedColumns: string[] = ['itemName', 'mealType', 'itemType', 'status', 'actions'];

  constructor(
    private dialog: MatDialog,
    private menuItemService: MenuItemService,
    private mealTypeService: MealTypeService,
    private apiService: ApiService
  ) { }

  ngOnInit(): void {
    this.loadInitialData();
  }

  /**
   * Load Meal Types first, then Menu Items to ensure mapping works
   */
  async loadInitialData() {
    this.isLoading = true;
    try {
      // First fetch meal types
      const mealTypesRes: any = await this.mealTypeService.listMealType(0, 100).toPromise();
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

  loadMenuItems() {
    this.isLoading = true;
    this.menuItemService.listMenuItem(this.currentPage - 1, this.pageSize).subscribe({
      next: (res) => {
        if (res.success && res.data) {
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
          this.pagedMenuItems = [...this.allMenuItems]; // In API mode, paged items are what we get from API
        }
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.apiService.openSnackBar('Failed to fetch menu items', 'ERROR');
      }
    });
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

  private saveMenuItem(data: any) {
    const request: MenuItemRequest = {
      itemNameEn: data.itemName,
      descriptionEn: data.description,
      mealTypeId: data.mealTypeId,
      itemType: data.itemType,
      imageUrl: data.imageUrl || ''
    };

    this.isLoading = true;
    this.menuItemService.saveMenuItem(request).subscribe({
      next: (res) => {
        if (res.success) {
          this.apiService.openSnackBar('Menu item saved successfully', 'SUCCESS');
          this.loadMenuItems();
        } else {
          this.isLoading = false;
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.apiService.openSnackBar('Error saving menu item', 'ERROR');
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

  private updateMenuItem(data: any) {
    const request: Partial<MenuItemRequest> = {
      id: data.id,
      itemNameEn: data.itemName,
      descriptionEn: data.description,
      mealTypeId: data.mealTypeId,
      itemType: data.itemType,
      imageUrl: data.imageUrl,
      available: data.isAvailable
    };

    this.isLoading = true;
    this.menuItemService.updateMenuItem(request).subscribe({
      next: (res) => {
        if (res.success) {
          this.apiService.openSnackBar('Menu item updated successfully', 'SUCCESS');
          this.loadMenuItems();
        } else {
          this.isLoading = false;
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.apiService.openSnackBar('Error updating menu item', 'ERROR');
      }
    });
  }

  onDeleteMenu(id: string) {
    if (confirm('Are you sure you want to disable this menu item?')) {
      // Assuming a soft delete or deactivation via update
      this.isLoading = true;
      this.menuItemService.updateMenuItem({ id, active: false, available: false }).subscribe({
        next: (res) => {
          this.apiService.openSnackBar('Menu item deactivated', 'SUCCESS');
          this.loadMenuItems();
        },
        error: (err) => {
          this.isLoading = false;
          this.apiService.openSnackBar('Error deleting menu item', 'ERROR');
        }
      });
    }
  }

  onFilter() {
    // This could be updated to call the API with mealTypeId filter
    this.apiService.openSnackBar('Filter by meal type is coming soon through API', 'INFO');
  }

  onReset() {
    this.selectedMealTypeFilter = 'All';
    this.currentPage = 1;
    this.loadMenuItems();
  }

  trackById(_: number, item: MenuItem) {
    return item.id;
  }
}
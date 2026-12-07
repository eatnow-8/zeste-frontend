import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { INVENTORY_UOMS } from '../services/inventory-management.service';

export type UnitStatusFilter = 'All' | 'Active' | 'Inactive';

export interface InventoryUnit {
  id: string;
  name: string;
  shortName: string;
  description?: string;
  isActive: boolean;
}

@Component({
  selector: 'app-inventory-units',
  templateUrl: './inventory-units.component.html',
  styleUrl: './inventory-units.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryUnitsComponent implements OnInit {
  // Toolbar filter
  public selectedStatusFilter: UnitStatusFilter = 'All';
  public searchText: string = '';
  
  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;

  // Data
  private allUnits: InventoryUnit[] = [];
  public filteredUnits: InventoryUnit[] = [];
  public pagedUnits: InventoryUnit[] = [];
  public displayedColumns: string[] = ['name', 'shortName', 'description', 'status'];

  public tableColumns: TableColumn[] = [
    { key: 'name', header: 'Full Name', type: 'text', truncate: true, cssClass: 'f-14-m' },
    { key: 'shortName', header: 'Short Name', type: 'text', cssClass: 'f-14-r' },
    { key: 'description', header: 'Description', type: 'text', truncate: true, cssClass: 'f-14-r' },
    { key: 'statusLabel', header: 'Status', type: 'status',
      valueGetter: (row) => row.isActive ? 'Active' : 'Inactive',
      statusClassMap: { 'Active': 'status-active', 'Inactive': 'status-inactive' } }
  ];

  constructor(
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Inventory', url: '/core/inventory/dashboard' },
      { label: 'Units', url: '/core/inventory/units' }
    ]);
    // Units are a fixed backend enum (inventorycore enums/UOM.java); there is no units API,
    // so this screen is a read-only view of that list.
    this.allUnits = INVENTORY_UOMS.map(u => ({
      id: u.code,
      name: u.name,
      shortName: u.code,
      description: u.description,
      isActive: true
    }));

    this.applyAllFilters();
  }

  /* ------------------- Pagination getters ------------------- */
  get totalItems(): number {
    return this.filteredUnits.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalItems === 0
      ? 0
      : (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  /* ------------------- UI Actions ------------------- */
  onSelectStatusChange(value: UnitStatusFilter): void {
    this.selectedStatusFilter = value;
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onFilter(): void {
    const order: UnitStatusFilter[] = ['All', 'Active', 'Inactive'];
    const idx = order.indexOf(this.selectedStatusFilter);
    this.onSelectStatusChange(order[(idx + 1) % order.length]);
  }

  onSearchChange(text: string): void {
    this.searchText = text;
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onReset(): void {
    this.selectedStatusFilter = 'All';
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.updatePagedUnits();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagedUnits();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagedUnits();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagedUnits();
    }
  }

  trackByUnitId(_: number, unit: InventoryUnit): string {
    return unit.id;
  }

  /* ------------------- Core filtering + pagination ------------------- */
  private applyAllFilters(): void {
    let list = this.applyStatusFilter(
      this.allUnits,
      this.selectedStatusFilter
    );

    if (this.searchText.trim()) {
      const q = this.searchText.trim().toLowerCase();
      list = list.filter(u =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.shortName || '').toLowerCase().includes(q)
      );
    }

    this.filteredUnits = list;
    this.updatePagedUnits();
    this.cdr.markForCheck();
  }

  private applyStatusFilter(
    list: InventoryUnit[],
    selected: UnitStatusFilter
  ): InventoryUnit[] {
    if (selected === 'All') return [...list];
    const isActive = selected === 'Active';
    return list.filter(u => u.isActive === isActive);
  }

  private updatePagedUnits(): void {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.pagedUnits = this.filteredUnits.slice(start, end);
  }
}

import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RoomTypeManagementModalComponent } from '../room-type-management-modal/room-type-management-modal.component';
import { SelectionModel } from '@angular/cdk/collections';

export interface RoomType {
  roomType: string;
  beds: string;
  description: string;
}

@Component({
  selector: 'app-room-type-management',
  templateUrl: './room-type-management.component.html',
  styleUrl: './room-type-management.component.scss'
})
export class RoomTypeManagementComponent implements OnInit {

  // Toolbar filters (placeholder)
  public selectedCaseFilter: 'All' | 'Active' | 'Inactive' = 'All';

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;

  // Data
  private allRoomTypes: RoomType[] = [];
  public filteredRoomTypes: RoomType[] = [];
  public pagedRoomTypes: RoomType[] = [];

  // Table Columns
  public displayedColumns: string[] = ['roomType', 'beds', 'description', 'actions'];
  public selection = new SelectionModel<RoomType>(true, []);

  constructor(private dialog: MatDialog) { }

  ngOnInit(): void {
    this.allRoomTypes = [
      { roomType: 'Deluxe Suite', beds: '2', description: 'Spacious suite with king bed and private balcony.' },
      { roomType: 'Standard Single', beds: '1', description: 'Compact room ideal for solo travelers.' },
      { roomType: 'Family Room', beds: '4', description: 'Two double beds, suitable for families.' },
      { roomType: 'Executive Twin', beds: '2', description: 'Twin beds with work desk and city view.' },
      { roomType: 'Premium Suite', beds: '3', description: 'Luxury suite with living area and jacuzzi.' }
    ];

    this.applyAllFilters();
  }

  // Pagination getters
  get totalItems(): number {
    return this.filteredRoomTypes.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  // UI Actions
  onFilter(): void {
    const order: Array<'All' | 'Active' | 'Inactive'> = ['All', 'Active', 'Inactive'];
    const idx = order.indexOf(this.selectedCaseFilter);
    this.selectedCaseFilter = order[(idx + 1) % order.length];
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onReset(): void {
    this.selectedCaseFilter = 'All';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.updatePagedRoomTypes();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagedRoomTypes();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagedRoomTypes();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagedRoomTypes();
    }
  }

  trackByRoomType(_: number, item: RoomType): string {
    return item.roomType;
  }

  /** Whether the number of selected elements matches the total number of rows. */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.pagedRoomTypes.length;
    return numSelected === numRows;
  }

  /** Selects all rows if they are not all selected; otherwise clear selection. */
  masterToggle() {
    this.isAllSelected() ?
      this.selection.clear() :
      this.pagedRoomTypes.forEach(row => this.selection.select(row));
  }

  /** The label for the checkbox on the passed row */
  checkboxLabel(row?: RoomType): string {
    if (!row) {
      return `${this.isAllSelected() ? 'select' : 'deselect'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.roomType}`;
  }

  onAddNewRoom(): void {
    const dialogRef = this.dialog.open(RoomTypeManagementModalComponent, {
      width: '520px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.allRoomTypes.push({ ...result });
        this.applyAllFilters();
      }
    });
  }

  onEdit(room: RoomType): void {
    const dialogRef = this.dialog.open(RoomTypeManagementModalComponent, {
      width: '520px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data: { room: { ...room } }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const index = this.allRoomTypes.findIndex(r => r.roomType === room.roomType);
        if (index !== -1) {
          this.allRoomTypes[index] = { ...result };
          this.applyAllFilters();
        }
      }
    });
  }

  onDelete(room: RoomType): void {
    if (confirm(`Are you sure you want to delete room type "${room.roomType}"?`)) {
      this.allRoomTypes = this.allRoomTypes.filter(r => r.roomType !== room.roomType);
      this.applyAllFilters();
    }
  }

  private applyAllFilters(): void {
    this.filteredRoomTypes = [...this.allRoomTypes];
    this.updatePagedRoomTypes();
  }

  private updatePagedRoomTypes(): void {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.pagedRoomTypes = this.filteredRoomTypes.slice(start, end);
  }
}
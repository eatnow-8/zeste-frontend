import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InventoryItemsComponent, InventoryItem } from './inventory-items.component';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { InventoryItemsModalComponent } from '../inventory-items-modal/inventory-items-modal.component';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('InventoryItemsComponent', () => {
  let component: InventoryItemsComponent;
  let fixture: ComponentFixture<InventoryItemsComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;
  let inventorySpy: jasmine.SpyObj<InventoryManagementService>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let breadcrumbSpy: jasmine.SpyObj<BreadcrumbService>;

  const mockItems: InventoryItem[] = [
    { id: '1', itemName: 'Item A', itemTypeId: '1', uom: 'KG', active: true },
    { id: '2', itemName: 'Item B', itemTypeId: '2', uom: 'NOS', active: false }
  ];

  const pageResponse = (items: InventoryItem[], totalCount = items.length) =>
    of({ success: true, message: '', responseObject: items, totalCount });

  function dialogRefReturning(result: unknown): MatDialogRef<unknown> {
    const ref = jasmine.createSpyObj<MatDialogRef<unknown>>('MatDialogRef', ['afterClosed']);
    ref.afterClosed.and.returnValue(of(result));
    return ref;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    inventorySpy = jasmine.createSpyObj('InventoryManagementService', ['searchItems', 'deleteItem']);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    breadcrumbSpy = jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']);

    // Stands in for the server search: filters on the "active" and name criteria.
    inventorySpy.searchItems.and.callFake((criteria: any[]) => pageResponse(
      mockItems.filter(i => criteria.every(c => c.field === 'active' ? i.active === c.value : i.itemName === c.value))));

    await TestBed.configureTestingModule({
      imports: [MatDialogModule, NoopAnimationsModule, FormsModule],
      declarations: [InventoryItemsComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: InventoryManagementService, useValue: inventorySpy },
        { provide: ApiService, useValue: apiSpy },
        { provide: BreadcrumbService, useValue: breadcrumbSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryItemsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set breadcrumbs and load items on init', () => {
    expect(breadcrumbSpy.setBreadcrumbs).toHaveBeenCalled();
    expect(inventorySpy.searchItems).toHaveBeenCalledWith([], 0, 10);
    expect(component.items.length).toBe(2);
    expect(component.totalCount).toBe(2);
    expect(component.isLoading).toBeFalse();
  });

  it('should search items by name via the API when search text changes', () => {
    component.onSearchChange(' Item A ');
    expect(inventorySpy.searchItems).toHaveBeenCalledWith(
      [{ field: 'itemName', operator: 'LIKE', value: 'Item A' }], 0, 10
    );
    expect(component.items.length).toBe(1);
    expect(component.items[0].itemName).toBe('Item A');
  });

  it('should filter loaded items by Active status from the filter dialog', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning({ status: 'Active' }));
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('Active');
    expect(component.hasActiveFilters).toBeTrue();
    expect(component.items.length).toBe(1);
    expect(component.items[0].active).toBeTrue();
  });

  it('should keep the filter when the filter dialog is dismissed', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(null));
    component.onFilter();
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.items.length).toBe(2);
  });

  it('should handle server-side pagination on onPageSizeChange', () => {
    inventorySpy.searchItems.and.returnValue(pageResponse([mockItems[0]], 2));
    component.onPageSizeChange(1);
    expect(component.pageSize).toBe(1);
    expect(inventorySpy.searchItems).toHaveBeenCalledWith([], 0, 1);
    expect(component.items.length).toBe(1);
    expect(component.totalPages).toBe(2);
    expect(component.pageNumbers).toEqual([1, 2]);

    component.goToPage(2);
    expect(component.currentPage).toBe(1);
    expect(component.showingFrom).toBe(2);
    component.goToPage(3);
    expect(component.currentPage).toBe(1);
  });

  it('should reset all filters and pagination on onReset()', () => {
    component.searchText = 'Search query';
    component.selectedStatusFilter = 'Inactive';
    component.currentPage = 5;

    component.onReset();

    expect(component.selectedStatusFilter).toBe('All');
    expect(component.searchText).toBe('');
    expect(component.currentPage).toBe(0);
    expect(component.items.length).toBe(2);
  });

  it('should delete item after confirmation and reload', () => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    inventorySpy.deleteItem.and.returnValue(of({ success: true, message: 'Deleted' }));
    inventorySpy.searchItems.calls.reset();

    component.onDeleteItem(mockItems[0]);

    expect(confirmSpy.confirmDelete).toHaveBeenCalledWith('Item A');
    expect(inventorySpy.deleteItem).toHaveBeenCalledWith('1');
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Deleted', 'SUCCESS');
    expect(inventorySpy.searchItems).toHaveBeenCalledTimes(1);
  });

  it('should not delete item when confirmation is declined', () => {
    confirmSpy.confirmDelete.and.returnValue(of(false));
    component.onDeleteItem(mockItems[0]);
    expect(inventorySpy.deleteItem).not.toHaveBeenCalled();
  });

  it('should open modal to add new item and reload when saved', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(true));
    inventorySpy.searchItems.calls.reset();

    component.onAddNewItem();

    expect(dialogSpy.open).toHaveBeenCalledWith(InventoryItemsModalComponent, jasmine.objectContaining({
      data: { item: null }
    }));
    expect(inventorySpy.searchItems).toHaveBeenCalledTimes(1);
  });

  it('should open the edit modal with a copy of the item', () => {
    dialogSpy.open.and.returnValue(dialogRefReturning(false));
    inventorySpy.searchItems.calls.reset();
    component.onEditItem(mockItems[1]);
    const config = dialogSpy.open.calls.mostRecent().args[1] as { data: { item: InventoryItem } };
    expect(config.data.item).toEqual(mockItems[1]);
    expect(config.data.item).not.toBe(mockItems[1]);
    expect(inventorySpy.searchItems).not.toHaveBeenCalled();
  });
});

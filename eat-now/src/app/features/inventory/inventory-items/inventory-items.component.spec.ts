import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { InventoryItemsComponent, InventoryItem } from './inventory-items.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ExportService } from '../../../shared/services/export.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ScrollingModule } from '@angular/cdk/scrolling';

describe('InventoryItemsComponent', () => {
  let component: InventoryItemsComponent;
  let fixture: ComponentFixture<InventoryItemsComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;
  let exportSpy: jasmine.SpyObj<ExportService>;

  const mockItems: InventoryItem[] = [
    { id: '1', name: 'Item A', categoryId: '1', unitId: '1', minStockLevel: 10, isActive: true },
    { id: '2', name: 'Item B', categoryId: '2', unitId: '2', minStockLevel: 5, isActive: false }
  ];

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    exportSpy = jasmine.createSpyObj('ExportService', ['exportCsv', 'exportExcel', 'exportPdf']);

    await TestBed.configureTestingModule({
      imports: [
        MatDialogModule,
        NoopAnimationsModule,
        HttpClientTestingModule,
        ScrollingModule
      ],
      declarations: [InventoryItemsComponent],
      providers: [
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ConfirmService, useValue: confirmSpy },
        { provide: ExportService, useValue: exportSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryItemsComponent);
    component = fixture.componentInstance;
    
    // Manual seed
    (component as any).allItems = [...mockItems];
    (component as any).categories = [{ id: '1', name: 'Cat 1' }, { id: '2', name: 'Cat 2' }];
    (component as any).units = [{ id: '1', name: 'Unit 1', shortName: 'u1' }];
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should filter items by search text', fakeAsync(() => {
    component.onSearchChange('Item A');
    tick(301); // Wait for debounce
    fixture.detectChanges();
    
    expect(component.filteredItems.length).toBe(1);
    expect(component.filteredItems[0].name).toBe('Item A');
  }));

  it('should filter items by Active status', () => {
    component.onSelectStatusChange('Active');
    fixture.detectChanges();
    
    expect(component.filteredItems.length).toBe(1);
    expect(component.filteredItems[0].isActive).toBeTrue();
  });

  it('should handle pagination on onPageSizeChange', () => {
    component.onPageSizeChange(1);
    expect(component.pageSize).toBe(1);
    expect(component.pagedItems.length).toBe(1);
    expect(component.totalPages).toBe(2);
  });

  it('should reset all filters and pagination on onReset()', () => {
    component.searchText = 'Search query';
    component.selectedStatusFilter = 'Inactive';
    component.currentPage = 5;
    
    component.onReset();
    
    expect(component.selectedStatusFilter).toBe('All');
    expect(component.currentPage).toBe(1);
    expect(component.filteredItems.length).toBe(2);
  });

  it('should delete item after confirmation', () => {
    confirmSpy.confirmDelete.and.returnValue(of(true));
    
    component.onDeleteItem(mockItems[0]);

    expect(confirmSpy.confirmDelete).toHaveBeenCalledWith('Item A');
    expect((component as any).allItems.length).toBe(1);
  });

  it('should call export service on onExportCsv()', () => {
    component.onExportCsv();
    expect(exportSpy.exportCsv).toHaveBeenCalled();
  });

  it('should open modal to add new item', () => {
    const dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRefSpy.afterClosed.and.returnValue(of({ name: 'New Item', isActive: true }));
    dialogSpy.open.and.returnValue(dialogRefSpy);

    component.onAddNewItem();

    expect(dialogSpy.open).toHaveBeenCalled();
    expect((component as any).allItems.length).toBe(3);
  });
});

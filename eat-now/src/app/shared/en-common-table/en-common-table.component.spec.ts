import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EnCommonTableComponent, TableColumn } from './en-common-table.component';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('EnCommonTableComponent', () => {
  let component: EnCommonTableComponent;
  let fixture: ComponentFixture<EnCommonTableComponent>;

  const mockColumns: TableColumn[] = [
    { key: 'name', header: 'Name', type: 'text' },
    { key: 'status', header: 'Status', type: 'status', statusClassMap: { 'Active': 'status-active' } },
    { key: 'actions', header: 'Actions', type: 'actions' }
  ];

  const mockData = [
    { name: 'Item A', status: 'Active' },
    { name: 'Item B', status: 'Inactive' }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnCommonTableComponent, NoopAnimationsModule]
    }).compileComponents();

    fixture = TestBed.createComponent(EnCommonTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default input values', () => {
    expect(component.columns).toEqual([]);
    expect(component.data).toEqual([]);
    expect(component.totalItems).toBe(0);
    expect(component.pageSize).toBe(10);
    expect(component.currentPage).toBe(1);
    expect(component.loading).toBeFalse();
    expect(component.hasActiveFilters).toBeFalse();
    expect(component.searchText).toBe('');
  });

  it('should initialize pageSizeOptions to [5, 10, 25]', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25]);
  });

  it('should return displayedColumns from columns input', () => {
    component.columns = mockColumns;
    expect(component.displayedColumns).toEqual(['name', 'status', 'actions']);
  });

  it('should detect hasActionsColumn correctly', () => {
    component.columns = mockColumns;
    expect(component.hasActionsColumn).toBeTrue();
    component.columns = [{ key: 'name', header: 'Name', type: 'text' }];
    expect(component.hasActionsColumn).toBeFalse();
  });

  it('should compute totalPages correctly', () => {
    component.totalItems = 25;
    component.pageSize = 10;
    expect(component.totalPages).toBe(3);
  });

  it('should return totalPages of 1 when totalItems is 0', () => {
    component.totalItems = 0;
    component.pageSize = 10;
    expect(component.totalPages).toBe(1);
  });

  it('should compute showingFrom correctly', () => {
    component.totalItems = 25;
    component.pageSize = 10;
    component.currentPage = 2;
    expect(component.showingFrom).toBe(11);
  });

  it('should return showingFrom as 0 when totalItems is 0', () => {
    component.totalItems = 0;
    expect(component.showingFrom).toBe(0);
  });

  it('should compute showingTo correctly', () => {
    component.totalItems = 25;
    component.pageSize = 10;
    component.currentPage = 3;
    expect(component.showingTo).toBe(25);
  });

  it('should compute isFiltered when searchText is set', () => {
    component.searchText = 'test';
    expect(component.isFiltered).toBeTrue();
  });

  it('should compute isFiltered when hasActiveFilters is true', () => {
    component.hasActiveFilters = true;
    expect(component.isFiltered).toBeTrue();
  });

  it('should compute colspanCount from columns length', () => {
    component.columns = mockColumns;
    expect(component.colspanCount).toBe(3);
  });

  it('should return mobileBodyColumns excluding actions and toggle types', () => {
    component.columns = mockColumns;
    const mobileColumns = component.mobileBodyColumns;
    expect(mobileColumns.find(c => c.type === 'actions')).toBeUndefined();
  });

  it('should use effectiveMobileData from mobileData when provided', () => {
    const mobileOnly = [{ name: 'Mobile Item', status: 'Active' }];
    component.data = mockData;
    component.mobileData = mobileOnly;
    expect(component.effectiveMobileData).toBe(mobileOnly);
  });

  it('should fall back to data when mobileData is not provided', () => {
    component.data = mockData;
    component.mobileData = undefined;
    expect(component.effectiveMobileData).toBe(mockData);
  });

  it('should get column value using valueGetter when provided', () => {
    const col: TableColumn = { key: 'name', header: 'Name', valueGetter: (row) => row.name.toUpperCase() };
    const row = { name: 'test' };
    expect(component.getColValue(row, col)).toBe('TEST');
  });

  it('should get column value from row key when no valueGetter', () => {
    const col: TableColumn = { key: 'name', header: 'Name' };
    const row = { name: 'hello' };
    expect(component.getColValue(row, col)).toBe('hello');
  });

  it('should return status CSS class from statusClassMap', () => {
    const col: TableColumn = { key: 'status', header: 'Status', statusClassMap: { 'Active': 'status-active' } };
    const row = { status: 'Active' };
    expect(component.getStatusClass(row, col)).toBe('status-active');
  });

  it('should return empty string when status not in statusClassMap', () => {
    const col: TableColumn = { key: 'status', header: 'Status', statusClassMap: { 'Active': 'status-active' } };
    const row = { status: 'Unknown' };
    expect(component.getStatusClass(row, col)).toBe('');
  });

  it('should emit pageChanged when goToPage is called with valid page', () => {
    component.totalItems = 30;
    component.pageSize = 10;
    spyOn(component.pageChanged, 'emit');
    component.goToPage(2);
    expect(component.pageChanged.emit).toHaveBeenCalledWith(2);
  });

  it('should not emit pageChanged for out-of-range page', () => {
    component.totalItems = 10;
    component.pageSize = 10;
    spyOn(component.pageChanged, 'emit');
    component.goToPage(5);
    expect(component.pageChanged.emit).not.toHaveBeenCalled();
  });

  it('should emit pageChanged on prevPage when currentPage > 1', () => {
    component.currentPage = 3;
    component.totalItems = 30;
    component.pageSize = 10;
    spyOn(component.pageChanged, 'emit');
    component.prevPage();
    expect(component.pageChanged.emit).toHaveBeenCalledWith(2);
  });

  it('should emit pageChanged on nextPage when not on last page', () => {
    component.currentPage = 1;
    component.totalItems = 30;
    component.pageSize = 10;
    spyOn(component.pageChanged, 'emit');
    component.nextPage();
    expect(component.pageChanged.emit).toHaveBeenCalledWith(2);
  });

  it('should emit editRow on onEdit', () => {
    spyOn(component.editRow, 'emit');
    component.onEdit({ name: 'A' });
    expect(component.editRow.emit).toHaveBeenCalledWith({ name: 'A' });
  });

  it('should emit deleteRow on onDelete', () => {
    spyOn(component.deleteRow, 'emit');
    component.onDelete({ name: 'A' });
    expect(component.deleteRow.emit).toHaveBeenCalledWith({ name: 'A' });
  });

  it('should emit reset on onReset', () => {
    spyOn(component.reset, 'emit');
    component.onReset();
    expect(component.reset.emit).toHaveBeenCalled();
  });

  it('should emit toggleChanged on onToggle', () => {
    const col: TableColumn = { key: 'isActive', header: 'Active', type: 'toggle' };
    const row = { isActive: true };
    spyOn(component.toggleChanged, 'emit');
    component.onToggle(row, col);
    expect(component.toggleChanged.emit).toHaveBeenCalledWith({ row, column: col });
  });

  it('should emit pageSizeChanged on onPageSizeChange', () => {
    spyOn(component.pageSizeChanged, 'emit');
    component.onPageSizeChange(25);
    expect(component.pageSizeChanged.emit).toHaveBeenCalledWith(25);
  });
});

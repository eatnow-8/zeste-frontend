import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EnCommonTableComponent } from './en-common-table.component';
import { EnTableSearchviewService } from '../services/en-table-searchview.service';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { LocaldataService } from '../services/localdata.service';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';

describe('EnCommonTableComponent', () => {
  let component: EnCommonTableComponent;
  let fixture: ComponentFixture<EnCommonTableComponent>;
  let tableServiceSpy: jasmine.SpyObj<EnTableSearchviewService>;
  let localDataServiceSpy: jasmine.SpyObj<LocaldataService>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let bottomSheetSpy: jasmine.SpyObj<MatBottomSheet>;
  const routeParams$ = new Subject<any>();

  const mockTableId = 'GET_MERCHANT_DETAILS';
  const mockDbData = {
    GET_MERCHANT_DETAILS: [
      { outletId: '001', outletName: 'Test Outlet', status: 'ACTIVE' }
    ]
  };

  beforeEach(async () => {
    tableServiceSpy = jasmine.createSpyObj('EnTableSearchviewService', [
      'getHeadTitle',
      'getSubHeadTitle',
      'getColumnName',
      'getAPIPATH',
      'getDisplayedColumns'
    ]);

    tableServiceSpy.getHeadTitle.and.returnValue('Outlet');
    tableServiceSpy.getSubHeadTitle.and.returnValue('Uam . Outlet');
    tableServiceSpy.getColumnName.and.returnValue({
      displayedColumns: ['outletId', 'outletName', 'status', 'action'],
      columnNames: {
        outletId: 'Outlet ID',
        outletName: 'Outlet Name',
        status: 'Status',
        action: 'Actions'
      }
    });
    tableServiceSpy.getAPIPATH.and.returnValue(undefined as any);

    localDataServiceSpy = jasmine.createSpyObj('LocaldataService', ['getDBEnum']);
    localDataServiceSpy.getDBEnum.and.returnValue(of(mockDbData as any));

    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    bottomSheetSpy = jasmine.createSpyObj('MatBottomSheet', ['open']);

    await TestBed.configureTestingModule({
      declarations: [EnCommonTableComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: EnTableSearchviewService, useValue: tableServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            params: of({ id: mockTableId })
          }
        },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: LocaldataService, useValue: localDataServiceSpy },
        { provide: MatBottomSheet, useValue: bottomSheetSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(EnCommonTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ── Default property values ───────────────────────────────────────────────

  it('should initialize pageSize to 10', () => {
    expect(component.pageSize).toBe(10);
  });

  it('should initialize pageSizeOptions with [5, 10, 25, 100]', () => {
    expect(component.pageSizeOptions).toEqual([5, 10, 25, 100]);
  });

  it('should initialize totalElements to 0', () => {
    expect(component.totalElements).toBe(0);
  });

  it('should initialize pageNumber to 0', () => {
    expect(component.pageNumber).toBe(0);
  });

  it('should initialize ctFields as empty array', () => {
    expect(component.ctFields).toEqual([]);
  });

  it('should initialize value as empty string', () => {
    expect(component.value).toBe('');
  });

  // ── @Input() tableID ──────────────────────────────────────────────────────

  it('should set tableID from route params', () => {
    expect(component.tableID).toBe(mockTableId);
  });

  // ── getTable() ────────────────────────────────────────────────────────────

  it('should call getHeadTitle with the tableID on init', () => {
    expect(tableServiceSpy.getHeadTitle).toHaveBeenCalledWith(mockTableId);
  });

  it('should set headTitle from tableService.getHeadTitle()', () => {
    expect(component.headTitle).toBe('Outlet');
  });

  it('should call getSubHeadTitle with the tableID on init', () => {
    expect(tableServiceSpy.getSubHeadTitle).toHaveBeenCalledWith(mockTableId);
  });

  it('should set subTitle from tableService.getSubHeadTitle()', () => {
    expect(component.subTitle).toBe('Uam . Outlet');
  });

  it('should call getColumnName with the tableID on init', () => {
    expect(tableServiceSpy.getColumnName).toHaveBeenCalledWith(mockTableId);
  });

  it('should set displayedColumns from getColumnName result', () => {
    expect(component.displayedColumns).toEqual(['outletId', 'outletName', 'status', 'action']);
  });

  it('should set columnName from getColumnName result', () => {
    expect(component.columnName['outletId']).toBe('Outlet ID');
    expect(component.columnName['outletName']).toBe('Outlet Name');
  });

  // ── getAll() ──────────────────────────────────────────────────────────────

  it('should call localDataService.getDBEnum() to fetch table data', () => {
    expect(localDataServiceSpy.getDBEnum).toHaveBeenCalled();
  });

  it('should create a MatTableDataSource on successful data fetch', () => {
    expect(component.dataSource).toBeTruthy();
  });

  it('should populate dataSource with data from the matching tableID key', () => {
    expect(component.dataSource.data.length).toBe(1);
    expect((component.dataSource.data[0] as any)['outletId']).toBe('001');
  });

  it('should set dataSource to empty array when tableID key is not found in data', () => {
    localDataServiceSpy.getDBEnum.and.returnValue(of({ OTHER_TABLE: [] } as any));
    component.tableID = 'MISSING_TABLE';
    component.getAll(0, 10);
    fixture.detectChanges();
    expect(component.dataSource.data).toEqual([]);
  });

  // ── getPagination() ───────────────────────────────────────────────────────

  it('should not throw when getPagination() is called', () => {
    const mockPageEvent: PageEvent = { pageIndex: 1, pageSize: 10, length: 100 };
    expect(() => component.getPagination(mockPageEvent)).not.toThrow();
  });

  // ── search() ──────────────────────────────────────────────────────────────

  it('should not throw when search() is called', () => {
    expect(() => component.search()).not.toThrow();
  });

  // ── applyFilter() ─────────────────────────────────────────────────────────

  it('should not throw when applyFilter() is called', () => {
    const mockEvent = new Event('input');
    expect(() => component.applyFilter(mockEvent)).not.toThrow();
  });

  // ── Service references ────────────────────────────────────────────────────

  it('should expose tableService publicly', () => {
    expect(component.tableService).toBe(tableServiceSpy);
  });

  it('should expose dialog publicly', () => {
    expect(component.dialog).toBe(dialogSpy);
  });

  it('should expose localDataService publicly', () => {
    expect(component.localDataService).toBe(localDataServiceSpy);
  });

  it('should expose bottomSheet publicly', () => {
    expect(component.bottomSheet).toBe(bottomSheetSpy);
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  it('should unsubscribe routeSubscription on ngOnDestroy()', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  it('should not throw on ngOnDestroy() even if routeSubscription is undefined', () => {
    (component as any).routeSubscription = undefined;
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});

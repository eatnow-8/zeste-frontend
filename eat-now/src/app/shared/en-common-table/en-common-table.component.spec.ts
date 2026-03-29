import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EnCommonTableComponent } from './en-common-table.component';
import { EnTableSearchviewService } from '../services/en-table-searchview.service';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { LocaldataService } from '../services/localdata.service';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('EnCommonTableComponent', () => {
  let component: EnCommonTableComponent;
  let fixture: ComponentFixture<EnCommonTableComponent>;
  let tableServiceSpy: jasmine.SpyObj<EnTableSearchviewService>;

  beforeEach(async () => {
    tableServiceSpy = jasmine.createSpyObj('EnTableSearchviewService', [
      'getHeadTitle', 'getSubHeadTitle', 'getColumnName', 'getAPIPath'
    ]);
    tableServiceSpy.getHeadTitle.and.returnValue('Test Title');
    tableServiceSpy.getSubHeadTitle.and.returnValue('Test Subtitle');
    tableServiceSpy.getColumnName.and.returnValue({ displayedColumns: ['name', 'status'], columnNames: { name: 'Name', status: 'Status' } });

    await TestBed.configureTestingModule({
      declarations: [EnCommonTableComponent],
      imports: [NoopAnimationsModule],
      providers: [
        { provide: EnTableSearchviewService, useValue: tableServiceSpy },
        { provide: ActivatedRoute, useValue: { params: of({ id: 'test' }) } },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: LocaldataService, useValue: jasmine.createSpyObj('LocaldataService', ['getLocal']) },
        { provide: MatBottomSheet, useValue: jasmine.createSpyObj('MatBottomSheet', ['open']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(EnCommonTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize pageSize to 10', () => {
    expect(component.pageSize).toBe(10);
  });

  it('should initialize pageSizeOptions', () => {
    expect(component.pageSizeOptions).toContain(5);
    expect(component.pageSizeOptions).toContain(10);
    expect(component.pageSizeOptions).toContain(25);
  });

  it('should initialize totalElements to 0', () => {
    expect(component.totalElements).toBe(0);
  });

  it('should load table configuration from tableService', () => {
    expect(tableServiceSpy.getHeadTitle).toHaveBeenCalled();
    expect(component.headTitle).toBe('Test Title');
  });
});

import { animate, state, style, transition, trigger } from '@angular/animations';
import { ChangeDetectionStrategy, Component, Input, ViewChild } from '@angular/core';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { APIPath } from '../../common-library/api-enum';
import { Subscription } from 'rxjs';
import { MatSort } from '@angular/material/sort';
import { EnTableSearchviewService } from '../services/en-table-searchview.service';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { LocaldataService } from '../services/localdata.service';
import { MatBottomSheet } from '@angular/material/bottom-sheet';

@Component({
  selector: 'app-en-common-table',
  templateUrl: './en-common-table.component.html',
  styleUrl: './en-common-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [
    trigger('searchExpand', [
      state('collapsed', style({ width: '0px', opacity: 0 })),
      state('expanded', style({ width: '*', opacity: 1 })),
      transition('collapsed <=> expanded', [animate('300ms ease-in-out')]),
    ]),
  ],
})
export class EnCommonTableComponent {
  ctFields: Record<string, unknown>[] = [];
  breadCrumb = new Array<OPSMenu>();
  columnName: Record<string, string> = {};
  headTitle = '';
  subTitle = '';
  pageSize: number = 10;
  pageSizeOptions: number[] = [5, 10, 25, 100];
  pageIndex!: number;
  pageEvent!: PageEvent;
  pageNumber = 0;
  totalElements = 0;
  displayedColumns!: string[];
  dataSource!: MatTableDataSource<Record<string, unknown>>;
  modelKey!: string;
  messageId!: APIPath;
  @Input() tableID!: string;
  private routeSubscription!: Subscription;
  isSearch!: boolean;
  searchField!: string;
  value = '';

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild('commonTableSort') commonTableSort!: MatSort;
  @ViewChild('commonTablePaginator') commonTablePaginator!: MatPaginator;

  constructor(
    public tableService: EnTableSearchviewService,
    private route: ActivatedRoute,
    public dialog: MatDialog,
    public localDataService: LocaldataService,
    public bottomSheet: MatBottomSheet,
  ) {
    this.route.params.subscribe(routeParams => {
      this.tableID = routeParams?.['id'];
    });
  }

  ngOnInit() {
    this.routeSubscription = this.route.params.subscribe(routeParams => {
      if (routeParams['id']) {
        this.tableID = routeParams['id'];
      }
      this.getTable();
    });
  }

  getPagination(_event: PageEvent) {}

  getTable() {
    this.headTitle = this.tableService.getHeadTitle(this.tableID);
    this.subTitle = this.tableService.getSubHeadTitle(this.tableID);
    const columnsData = this.tableService.getColumnName(this.tableID);
    this.displayedColumns = columnsData.displayedColumns;
    this.columnName = columnsData.columnNames;
    this.messageId = this.tableService.getAPIPATH(this.tableID);
    this.getAll(this.pageNumber, this.pageSize);
  }

  getAll(_pageNumber: number, _pageSize: number) {
    this.localDataService.getDBEnum().subscribe(rawData => {
      const data = rawData as unknown as Record<string, unknown[]>;
      const tableData = data[this.tableID] || [];
      this.dataSource = new MatTableDataSource(tableData as Record<string, unknown>[]);
      this.dataSource.sort = this.commonTableSort;
      this.dataSource.paginator = this.commonTablePaginator;
    });
  }

  ngOnDestroy() {
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe();
    }
  }

  search() {}

  applyFilter(_event: Event) {}
}

export class OPSMenu {
  name!: string;
  link!: string;
}

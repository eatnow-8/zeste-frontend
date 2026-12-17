import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { AllowedGender, RoomRuleEntry, RoomRuleRow, RoomRuleService } from '../../shared/services/room-rule.service';
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { BulkRuleResult, RoomRulesBulkDialogComponent } from './room-rules-bulk-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';

interface RuleRow extends RoomRuleRow { dirty: boolean; }

/** Which gender each room is meant for. Enforced when a resident is placed or moved (for residents with a gender on file). */
@Component({
  selector: 'app-room-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, EnCommonTableComponent],
  templateUrl: './room-rules.component.html',
  styleUrl: './room-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomRulesComponent implements OnInit {
  private readonly service = inject(RoomRuleService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly dialog = inject(MatDialog);
  private readonly tenantService = inject(TenantService);
  private readonly snack = inject(MatSnackBar);
  readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly genders: { value: AllowedGender; label: string }[] = [
    { value: 'ANY', label: 'Anyone' }, { value: 'MALE', label: 'Male only' }, { value: 'FEMALE', label: 'Female only' }
  ];
  @ViewChild('selectTpl', { static: true }) selectTpl!: TemplateRef<unknown>;
  @ViewChild('roomTpl', { static: true }) roomTpl!: TemplateRef<unknown>;
  @ViewChild('allowedTpl', { static: true }) allowedTpl!: TemplateRef<unknown>;
  @ViewChild('noteTpl', { static: true }) noteTpl!: TemplateRef<unknown>;
  @ViewChild('residentsTpl', { static: true }) residentsTpl!: TemplateRef<unknown>;
  columns: TableColumn[] = [];
  rows: RuleRow[] = [];
  search = '';
  floor = '';
  selected = new Set<string>();
  page = 1;
  pageSize = 10;
  readonly pageSizeOptions = [10, 25, 50];
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.columns = [
      { key: 'select', header: '', type: 'template', cellTemplate: this.selectTpl },
      { key: 'roomNumber', header: 'Room', type: 'template', cellTemplate: this.roomTpl },
      { key: 'roomTypeName', header: 'Room type', type: 'text', valueGetter: (r: RuleRow) => r.roomTypeName || '–' },
      { key: 'allowedGender', header: 'Allowed', type: 'template', cellTemplate: this.allowedTpl },
      { key: 'roomTypeNote', header: 'Note', type: 'template', cellTemplate: this.noteTpl },
      { key: 'occupants', header: 'Tenants', type: 'template', cellTemplate: this.residentsTpl }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Room rules', url: '/core/room-rules' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res.data ?? []).map(r => ({ ...r, dirty: false }));
        this.isLoading = false;
        if (this.rows.length && this.rows.every(r => r.occupants === undefined)) this.countFromTenants();
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** An older backend sends no tenant counts: count the tenants list by room instead. shortcut: first 500 tenants only. */
  private countFromTenants(): void {
    this.tenantService.getTenants(0, 500).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        const live = (res.data?.records ?? []).filter(t => t.active !== false && t.status !== 'Inactive');
        for (const r of this.rows) {
          const here = live.filter(t => t.roomId ? t.roomId === r.roomId : t.roomNumber === r.roomNumber);
          r.occupants = here.length;
          r.conflicts = r.allowedGender && r.allowedGender !== 'ANY'
            ? here.filter(t => t.gender && t.gender !== r.allowedGender).length : 0;
        }
        this.cdr.markForCheck();
      },
      error: () => undefined
    });
  }

  get floors(): string[] { return [...new Set(this.rows.map(r => r.floorName).filter((f): f is string => !!f))]; }
  /** Rooms matching the search and floor; "select all" works on these. */
  get visibleRows(): RuleRow[] {
    const q = this.search.trim().toLowerCase();
    return this.rows.filter(r => (!this.floor || r.floorName === this.floor)
      && (!q || `${r.roomNumber} ${r.roomTypeName ?? ''} ${r.roomTypeNote ?? ''}`.toLowerCase().includes(q)));
  }
  get pagedRows(): RuleRow[] { const i = (this.page - 1) * this.pageSize; return this.visibleRows.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.page = n; }
  onPageSize(n: number): void { this.pageSize = n; this.page = 1; }
  /** Search or floor changed: go back to the first page of the new result. */
  resetPage(): void { this.page = 1; }
  get allVisibleSelected(): boolean { return this.visibleRows.length > 0 && this.visibleRows.every(r => this.selected.has(r.roomId)); }
  toggleAll(): void {
    if (this.allVisibleSelected) this.visibleRows.forEach(r => this.selected.delete(r.roomId));
    else this.visibleRows.forEach(r => this.selected.add(r.roomId));
  }
  toggle(id: string): void { this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
  openBulk(): void {
    this.dialog.open<RoomRulesBulkDialogComponent, { count: number }, BulkRuleResult>(RoomRulesBulkDialogComponent,
      { ...SIDE_PANEL_CONFIG, data: { count: this.selected.size } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => { if (r) this.applyToSelected(r); });
  }

  /** The same rule (and note, if given) for every ticked room, saved at once. */
  private applyToSelected(r: BulkRuleResult): void {
    this.isSaving = true;
    this.service.saveMany([...this.selected], r.gender, r.note, r.applyNote)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.isSaving = false;
          if (res.success) {
            const c = res.data?.conflicts ?? 0;
            this.snack.open(`Saved for ${res.data?.saved ?? this.selected.size} room(s).${c ? ` ${c} tenant(s) already living there do not match the rule; they were not moved.` : ''}`, undefined, { duration: c ? 8000 : 3000 });
            this.selected.clear();
            this.load();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });
  }

  get dirtyRows(): RuleRow[] { return this.rows.filter(r => r.dirty); }

  save(): void {
    const rules: RoomRuleEntry[] = this.dirtyRows.map(r => ({
      roomId: r.roomId, allowedGender: r.allowedGender ?? 'ANY', roomTypeNote: r.roomTypeNote?.trim() || null
    }));
    this.isSaving = true;
    this.service.save(rules).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          const c = res.data?.conflicts ?? 0;
          this.snack.open(c ? `Room rules saved. ${c} resident(s) already living there do not match the rule; they were not moved.` : 'Room rules saved', undefined, { duration: c ? 8000 : 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

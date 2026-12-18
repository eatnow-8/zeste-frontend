import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Meter, UtilityService, UtilityType } from '../../shared/services/utility.service';
import { RoomService } from '../../shared/services/room.service';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface MeterDialogData { type: UtilityType; meter: Meter | null; meters: Meter[]; }
interface RoomOption { id: string; roomNumber: string; floorName?: string; takenBy: string | null; }

/** Add or edit a meter: its name, the rooms it serves and a default rate. A room can be on one active meter. */
@Component({
  selector: 'app-meter-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  templateUrl: './meter-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MeterDialogComponent implements OnInit {
  private readonly service = inject(UtilityService);
  private readonly roomService = inject(RoomService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  name = '';
  meterNumber = '';
  openingReading: number | null = null;
  rate: number | null = null;
  active = true;
  selected = new Set<string>();
  rooms: RoomOption[] = [];
  search = '';
  loading = true;
  saving = false;

  constructor(private ref: MatDialogRef<MeterDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: MeterDialogData) {
    const m = data.meter;
    if (m) { this.name = m.name; this.meterNumber = m.meterNumber ?? ''; this.openingReading = m.openingReading ?? null; this.rate = m.ratePerUnit; this.active = m.active; this.selected = new Set(m.roomIds); }
  }

  ngOnInit(): void {
    // shortcut: first 500 rooms only.
    this.roomService.getRooms(0, 500).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        const takenBy = new Map<string, string>();
        for (const m of this.data.meters) {
          if (m.active && m.id !== this.data.meter?.id) m.roomIds.forEach(id => takenBy.set(id, m.name));
        }
        this.rooms = (res?.data?.records ?? []).map((r: { id: string; roomNumber: string; floorName?: string }) =>
          ({ id: r.id, roomNumber: r.roomNumber, floorName: r.floorName, takenBy: takenBy.get(r.id) ?? null }));
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.loading = false; this.cdr.markForCheck(); }
    });
  }

  get typeLabel(): string { return { ELECTRICITY: 'electricity', WATER: 'water', COMBINED: 'electricity and water' }[this.data.type]; }
  get visible(): RoomOption[] {
    const q = this.search.trim().toLowerCase();
    return this.rooms.filter(r => !q || `${r.roomNumber} ${r.floorName ?? ''}`.toLowerCase().includes(q));
  }
  /** Rooms that can be ticked (not on another meter). */
  private get free(): RoomOption[] { return this.visible.filter(r => !r.takenBy || !this.active); }
  get allFreeSelected(): boolean { return this.free.length > 0 && this.free.every(r => this.selected.has(r.id)); }
  toggleAll(): void { this.allFreeSelected ? this.free.forEach(r => this.selected.delete(r.id)) : this.free.forEach(r => this.selected.add(r.id)); }
  toggle(id: string): void { this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
  get valid(): boolean { return !!this.name.trim() && this.selected.size > 0 && !this.saving && (this.rate === null || Number(this.rate) >= 0)
    && (this.openingReading === null || Number(this.openingReading) >= 0); }

  save(): void {
    if (!this.valid) return;
    this.saving = true;
    this.service.saveMeter({
      id: this.data.meter?.id, type: this.data.type, name: this.name.trim(), meterNumber: this.meterNumber.trim() || null,
      openingReading: this.openingReading === null || this.openingReading === ('' as unknown) ? null : Number(this.openingReading), roomIds: [...this.selected],
      ratePerUnit: this.rate === null || this.rate === ('' as unknown) ? null : Number(this.rate), active: this.active
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) { this.api.openSnackBar(res.message || 'Meter saved', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}

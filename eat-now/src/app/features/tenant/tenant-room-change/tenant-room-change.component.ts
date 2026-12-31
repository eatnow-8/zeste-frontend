import { HumanizePipe } from '../../../shared/pipes/humanize.pipe';
import { tenantBack } from '../tenant-back';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RoomChange, RoomChangeService, RoomOption } from '../../../shared/services/room-change.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: ask to move to another room from a chosen date; once approved the move happens on that date. */
@Component({
  selector: 'app-tenant-room-change',
  standalone: true,
  imports: [HumanizePipe, CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatButtonModule],
  templateUrl: './tenant-room-change.component.html',
  styleUrls: ['../tenant-self.scss', './tenant-room-change.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantRoomChangeComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(RoomChangeService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  options: RoomOption[] = [];
  requests: RoomChange[] = [];
  selected: RoomOption | null = null;
  reason = '';
  /** From today up to 90 days ahead (the server checks the same). */
  moveDate: Date | null = null;
  readonly minDate = TenantRoomChangeComponent.dayFromNow(0);
  readonly maxDate = TenantRoomChangeComponent.dayFromNow(90);
  isLoading = false;
  isSaving = false;

  ngOnInit(): void { this.load(); }

  onBack(): void { tenantBack(this.router, this.location); }

  get latest(): RoomChange | null { return this.requests[0] ?? null; }
  /** The latest request has its own card above. */
  get past(): RoomChange[] { return this.requests.slice(1); }
  get pending(): RoomChange | null { return this.requests.find(r => r.status === 'PENDING' || r.status === 'SCHEDULED') ?? null; }

  get dateOk(): boolean { return !!this.moveDate && this.moveDate >= this.minDate && this.moveDate <= this.maxDate; }

  private static dayFromNow(plusDays: number): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + plusDays);
    return d;
  }

  private static iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.requests = res.data ?? []; this.cdr.markForCheck(); },
      error: () => { this.requests = []; this.cdr.markForCheck(); }
    });
    this.service.myOptions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.options = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.options = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  diffText(o: RoomOption): string {
    const d = o.rentDifference;
    return d === 0 ? 'Same rent' : `${d > 0 ? '+' : '-'}₹${Math.abs(d).toLocaleString('en-IN')}/month`;
  }

  select(o: RoomOption): void { this.selected = this.selected?.roomId === o.roomId ? null : o; }

  submit(): void {
    if (!this.selected || this.isSaving || !this.dateOk) return;
    this.isSaving = true;
    this.service.myRequest(this.selected.roomId, this.reason.trim(), TenantRoomChangeComponent.iso(this.moveDate!)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.selected = null; this.reason = ''; this.moveDate = null;
          this.snack.open('Room change requested', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(r: RoomChange): void {
    this.service.myCancel(r.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { if (res.success) { this.snack.open('Request cancelled', undefined, { duration: 3000 }); this.load(); } }
    });
  }
}

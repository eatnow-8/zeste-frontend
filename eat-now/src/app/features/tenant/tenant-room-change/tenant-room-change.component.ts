import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RoomChange, RoomChangeService, RoomOption } from '../../../shared/services/room-change.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: ask to move to another room; the owner approves and the new rent starts from the next bill. */
@Component({
  selector: 'app-tenant-room-change',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenant-room-change.component.html',
  styleUrls: ['../tenant-self.scss', './tenant-room-change.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantRoomChangeComponent implements OnInit {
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
  isLoading = false;
  isSaving = false;

  ngOnInit(): void { this.load(); }

  onBack(): void { this.router.navigate(['/core/tenant/home']); }

  get latest(): RoomChange | null { return this.requests[0] ?? null; }
  get pending(): RoomChange | null { return this.requests.find(r => r.status === 'PENDING') ?? null; }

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
    if (!this.selected || this.isSaving) return;
    this.isSaving = true;
    this.service.myRequest(this.selected.roomId, this.reason.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.selected = null; this.reason = '';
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

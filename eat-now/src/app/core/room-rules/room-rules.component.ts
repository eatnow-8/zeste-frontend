import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { AllowedGender, RoomRuleEntry, RoomRuleRow, RoomRuleService } from '../../shared/services/room-rule.service';
import { trackRow } from '../../common-library/utils/track-by';

interface RuleRow extends RoomRuleRow { dirty: boolean; }

/** Which gender each room is meant for. Saved only: residents carry no gender yet, so nothing is enforced. */
@Component({
  selector: 'app-room-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './room-rules.component.html',
  styleUrl: './room-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomRulesComponent implements OnInit {
  private readonly service = inject(RoomRuleService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly genders: { value: AllowedGender; label: string }[] = [
    { value: 'ANY', label: 'Anyone' }, { value: 'MALE', label: 'Male only' }, { value: 'FEMALE', label: 'Female only' }
  ];
  rows: RuleRow[] = [];
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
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
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  get dirtyRows(): RuleRow[] { return this.rows.filter(r => r.dirty); }

  save(): void {
    const rules: RoomRuleEntry[] = this.dirtyRows.map(r => ({
      roomId: r.roomId, allowedGender: r.allowedGender, roomTypeNote: r.roomTypeNote?.trim() || null
    }));
    this.isSaving = true;
    this.service.save(rules).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Room rules saved', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

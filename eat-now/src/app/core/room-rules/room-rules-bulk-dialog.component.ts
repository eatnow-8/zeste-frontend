import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AllowedGender } from '../../shared/services/room-rule.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface BulkRuleResult { gender: AllowedGender; note: string; applyNote: boolean; }

/** Right-hand popup: one rule (and optional note) for every ticked room. */
@Component({
  selector: 'app-room-rules-bulk-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  templateUrl: './room-rules-bulk-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomRulesBulkDialogComponent {
  private readonly ref = inject(MatDialogRef<RoomRulesBulkDialogComponent, BulkRuleResult>);
  readonly data = inject<{ count: number }>(MAT_DIALOG_DATA);
  readonly trackRow = trackRow;
  readonly genders: { value: AllowedGender; label: string }[] = [
    { value: 'ANY', label: 'Anyone' }, { value: 'MALE', label: 'Male only' }, { value: 'FEMALE', label: 'Female only' }
  ];
  gender: AllowedGender | null = null;
  note = '';

  cancel(): void { this.ref.close(); }
  save(): void {
    if (!this.gender) return;
    // A note you type replaces every room's note; left empty, each room keeps its own.
    this.ref.close({ gender: this.gender, note: this.note.trim(), applyNote: !!this.note.trim() });
  }
}

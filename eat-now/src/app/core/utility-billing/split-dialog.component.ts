import { ChangeDetectionStrategy, Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MeterMember, SplitMode } from '../../shared/services/utility.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface SplitDialogData { name: string; amount: number | null; mode: SplitMode; members: MeterMember[]; shares: Record<string, number>; }
export interface SplitResult { mode: SplitMode; shares: Record<string, number>; }

/** Same rounding as the server: the leftover paise go to the largest fractions, so the parts add up exactly. */
export function weightedPaise(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const wsum = w.reduce((a, b) => a + b, 0);
  const parts = w.map(x => Math.floor(total * x / wsum));
  const rem = w.map(x => (total * x) % wsum);
  for (let left = total - parts.reduce((a, b) => a + b, 0); left > 0; left--) {
    const best = rem.indexOf(Math.max(...rem));
    parts[best]++; rem[best] = -1;
  }
  return parts;
}

/** Choose how a meter's bill is shared: equally, by days stayed, or amounts typed in for each person. */
@Component({
  selector: 'app-split-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule],
  templateUrl: './split-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SplitDialogComponent {
  readonly trackRow = trackRow;
  mode: SplitMode;
  custom: Record<string, number | null> = {};

  constructor(private ref: MatDialogRef<SplitDialogComponent, SplitResult>, @Inject(MAT_DIALOG_DATA) public data: SplitDialogData) {
    this.mode = data.mode;
    this.data.members.forEach(m => this.custom[m.id] = data.shares[m.id] ?? m.share ?? null);
  }

  /** Who is billed in this mode: by days also counts people who left during the month. */
  get people(): MeterMember[] {
    return this.mode === 'DAYS' ? this.data.members.filter(m => m.days > 0) : this.data.members.filter(m => m.active);
  }

  get totalPaise(): number | null { return this.data.amount === null ? null : Math.round(this.data.amount * 100); }

  /** What each person pays (rupees) for equal / by days; null while the bill amount is not known. */
  share(m: MeterMember): number | null {
    if (this.mode === 'CUSTOM') return this.custom[m.id] === null || this.custom[m.id] === undefined ? null : Number(this.custom[m.id]);
    if (this.totalPaise === null) return null;
    const list = this.people;
    const parts = weightedPaise(this.totalPaise, list.map(p => this.mode === 'DAYS' ? p.days : 1));
    const i = list.findIndex(p => p.id === m.id);
    return i < 0 ? null : parts[i] / 100;
  }

  get customSum(): number { return this.people.reduce((n, m) => n + (Number(this.custom[m.id]) || 0), 0); }
  get matches(): boolean { return this.totalPaise !== null && Math.round(this.customSum * 100) === this.totalPaise; }
  get valid(): boolean {
    return this.people.length > 0 && (this.mode !== 'CUSTOM'
      || (this.matches && this.people.every(m => this.custom[m.id] !== null && this.custom[m.id] !== undefined && Number(this.custom[m.id]) >= 0)));
  }

  apply(): void {
    if (!this.valid) return;
    const shares: Record<string, number> = {};
    if (this.mode === 'CUSTOM') this.people.forEach(m => shares[m.id] = Number(this.custom[m.id]));
    this.ref.close({ mode: this.mode, shares });
  }

  cancel(): void { this.ref.close(); }
}

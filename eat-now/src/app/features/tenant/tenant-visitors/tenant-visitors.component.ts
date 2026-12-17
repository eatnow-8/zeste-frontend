import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Visitor, VisitorService } from '../../../shared/services/visitor.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: pre-approve a guest; the gate staff mark them IN when they arrive. */
@Component({
  selector: 'app-tenant-visitors',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenant-visitors.component.html',
  styleUrl: '../tenant-self.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantVisitorsComponent implements OnInit {
  private readonly service = inject(VisitorService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  rows: Visitor[] = [];
  form: Visitor = { visitorName: '', phone: '', purpose: '', inTime: '' };
  isLoading = false;
  isSaving = false;

  ngOnInit(): void { this.load(); }

  onBack(): void { this.router.navigate(['/core/tenant/home']); }

  /** "yyyy-MM-ddTHH:mm" now, the lower bound of the datetime picker. */
  get minTime(): string {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  get canSave(): boolean { return !!this.form.visitorName.trim() && !!this.form.inTime && !this.isSaving; }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    if (!this.canSave) return;
    this.isSaving = true;
    this.service.mySave(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Guest added', undefined, { duration: 3000 });
          this.form = { visitorName: '', phone: '', purpose: '', inTime: '' };
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(row: Visitor): void {
    this.service.mySave({ id: row.id, status: 'CANCELLED' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { if (res.success) { this.snack.open('Visit cancelled', undefined, { duration: 3000 }); this.load(); } }
    });
  }
}

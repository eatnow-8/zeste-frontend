import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { toDate, toIsoDate } from '../../shared/utils/form-panel';
import { AgreementsService } from '../../shared/services/agreements.service';
import { AgreementTenant } from './agreement-dialog.component';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';

const TEMPLATE = `Rent agreement for {{tenantName}}, room {{roomNumber}}.
1. Monthly rent is ₹{{monthlyRent}}, payable on or before the due date each month.
2. The security deposit of ₹{{deposit}} is refundable at check-out after deducting dues and damages.
3. The stay runs from {{startDate}} to {{endDate}} with a lock-in of {{lockInMonths}} month(s).
4. The tenant follows the hostel rules on visitors, timings, noise and cleanliness.
5. Damage to hostel property caused by the tenant is charged to the tenant.`;

const FIELDS = ['tenantName', 'roomNumber', 'bedNumber', 'monthlyRent', 'deposit', 'startDate', 'endDate', 'lockInMonths'];

/** One agreement template for many tenants: rent, deposit, name and room are filled in for each tenant. */
@Component({
  selector: 'app-bulk-agreements-dialog',
  standalone: true,
  imports: [InrPipe, CommonModule, FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatIconModule, MatRadioModule, MatCheckboxModule, MatChipsModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './bulk-agreements-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BulkAgreementsDialogComponent {
  private readonly service = inject(AgreementsService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly fields = FIELDS;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  who: 'all' | 'some' = 'all';
  selected = new Set<string>();
  startDate = '';
  endDate = '';
  lockInMonths: number | null = null;
  terms = TEMPLATE;
  send = false;
  saving = false;

  constructor(private ref: MatDialogRef<BulkAgreementsDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public tenants: AgreementTenant[]) { }

  toggle(id: string): void { this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
  tag(f: string): string { return `{{${f}}}`; }
  insert(f: string): void { this.terms += this.tag(f); }
  get dateError(): boolean { return !!this.startDate && !!this.endDate && this.endDate <= this.startDate; }
  get valid(): boolean { return !!this.startDate && !!this.endDate && !this.dateError && (this.who === 'all' || this.selected.size > 0) && !this.saving; }

  save(): void {
    if (!this.valid) return;
    this.saving = true;
    this.service.bulkCreate({
      tenantIds: this.who === 'all' ? [] : [...this.selected], startDate: this.startDate, endDate: this.endDate,
      lockInMonths: Number(this.lockInMonths || 0), terms: this.terms, send: this.send
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          const d = res.data;
          this.api.openSnackBar(`Created ${d?.created ?? 0} agreement(s)${d?.skipped ? `, skipped ${d.skipped} who already have one` : ''}${this.send ? ' and sent them' : ''}.`, 'SUCCESS');
          this.ref.close(true);
        }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}

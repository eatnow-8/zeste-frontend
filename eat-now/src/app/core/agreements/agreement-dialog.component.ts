import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { toDate, toIsoDate } from '../../shared/utils/form-panel';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Agreement, AgreementsService } from '../../shared/services/agreements.service';
import { ApiService } from '../../common-library/services/api.service';
import { trackRow } from '../../common-library/utils/track-by';

export interface AgreementTenant { id: string; name: string; rentAmount?: number; securityDeposit?: number; }
export interface AgreementDialogData { agreement: Agreement | null; tenants: AgreementTenant[]; }

const STANDARD_TERMS = `1. The tenant pays the monthly rent on or before the due date each month.
2. The security deposit is refundable at check-out after deducting dues and damages.
3. The tenant gives the notice period agreed with the hostel before leaving.
4. The tenant follows the hostel rules on visitors, timings, noise and cleanliness.
5. Damage to hostel property caused by the tenant is charged to the tenant.`;

/** Create or edit a rent agreement; "Save and send" makes it visible for the tenant to accept. */
@Component({
  selector: 'app-agreement-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatIconModule, MatSelectModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './agreement-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AgreementDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AgreementsService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  saving = false;
  readonly form = this.fb.nonNullable.group({
    tenantId: ['', Validators.required],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    monthlyRent: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    deposit: new FormControl<number | null>(null, Validators.min(0)),
    lockInMonths: new FormControl<number | null>(null, [Validators.min(0), Validators.max(120)]),
    terms: ['', Validators.maxLength(10000)],
    signedBy: [''],
    signedOn: ['']
  });

  constructor(private ref: MatDialogRef<AgreementDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: AgreementDialogData) {
    const a = data.agreement;
    if (a) this.form.patchValue({ ...a, terms: a.terms ?? '', signedBy: a.signedBy ?? '', signedOn: a.signedOn ?? '' });
  }

  get isNew(): boolean { return !this.data.agreement?.id; }
  get dateError(): boolean { const v = this.form.getRawValue(); return !!v.startDate && !!v.endDate && v.endDate <= v.startDate; }
  get valid(): boolean { return this.form.valid && !this.dateError && !(this.form.controls.signedBy.value.trim() && !this.form.controls.signedOn.value); }

  /** Picking a tenant fills the rent and deposit from their record (still editable). */
  onTenant(): void {
    const t = this.data.tenants.find(x => x.id === this.form.controls.tenantId.value);
    if (t && this.isNew) this.form.patchValue({ monthlyRent: t.rentAmount ?? null, deposit: t.securityDeposit ?? null });
  }

  useStandardTerms(): void { this.form.patchValue({ terms: STANDARD_TERMS }); }

  save(send: boolean): void {
    if (!this.valid || this.saving) return;
    const v = this.form.getRawValue();
    const base = this.data.agreement;
    // Changing the terms of a signed agreement, or sending it again, takes the signature away: the tenant signs again.
    const changed = !!base && base.status === 'SIGNED' && (base.startDate !== v.startDate || base.endDate !== v.endDate
      || Number(base.monthlyRent) !== Number(v.monthlyRent) || Number(base.deposit || 0) !== Number(v.deposit || 0)
      || Number(base.lockInMonths || 0) !== Number(v.lockInMonths || 0) || (base.terms ?? '') !== v.terms);
    const signed = v.signedBy.trim() !== '' && !send && !changed;
    const status = signed ? 'SIGNED' : send || changed ? 'SENT' : base?.status ?? 'DRAFT';
    this.saving = true;
    this.service.save({ ...base, hasSignature: undefined, ...v, monthlyRent: Number(v.monthlyRent), deposit: Number(v.deposit || 0),
      lockInMonths: Number(v.lockInMonths || 0), status,
      signedBy: signed ? v.signedBy.trim() : null, signedOn: signed ? v.signedOn : null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) { this.api.openSnackBar(status === 'SENT' ? 'Agreement sent to the tenant.' : 'Agreement saved.', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}

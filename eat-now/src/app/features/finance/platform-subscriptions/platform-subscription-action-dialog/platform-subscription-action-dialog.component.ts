import { toIsoDateString } from '../../../../common-library/utils/date-input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioModule } from '@angular/material/radio';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { EMPTY, Observable, catchError, filter, finalize, switchMap, tap } from 'rxjs';
import { ApiService } from '../../../../common-library/services/api.service';
import { ConfirmService } from '../../../../shared/services/confirm.service';
import { ApiBillingCycle, SubscriptionService } from '../../services/subscription.service';
import { HostelRef, SubscriptionEnvelope, TenantSubscription, toIsoDate } from '../../services/subscription.models';

export type PlatformSubscriptionAction = 'assign' | 'extend' | 'cancel';

export interface PlatformSubscriptionActionData {
  mode: PlatformSubscriptionAction;
  /** The row acted on; absent for "Assign plan" from the page header. */
  subscription?: TenantSubscription | null;
  hostelName?: string;
  hostels: HostelRef[];
  plans: { id: string; name: string }[];
}

const BILLING_CYCLES: ReadonlyArray<{ value: ApiBillingCycle; label: string }> = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'SIX_MONTHS', label: '6 months' },
  { value: 'YEARLY', label: '1 year' }
];

/**
 * Side-sheet for the platform admin row actions:
 * assign (subscriptions/assign), extend (subscriptions/extend), cancel (subscriptions/cancel).
 * Closes with `true` when the server accepted the change.
 */
@Component({
  selector: 'app-platform-subscription-action-dialog',
  standalone: true,
  imports: [MatIconModule, 
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatRadioModule,
    MatDatepickerModule
  ],
  templateUrl: './platform-subscription-action-dialog.component.html',
  styleUrls: ['./platform-subscription-action-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformSubscriptionActionDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly apiService = inject(ApiService);
  private readonly confirmService = inject(ConfirmService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly billingCycles = BILLING_CYCLES;
  readonly today = toIsoDate(new Date());
  isSaving = false;

  readonly assignForm = this.fb.nonNullable.group({
    clientId: ['', Validators.required],
    packageId: ['', Validators.required],
    billingCycle: ['MONTHLY' as ApiBillingCycle, Validators.required],
    billingStartDate: [null as Date | null]
  });

  readonly extendForm = this.fb.nonNullable.group({
    by: ['days' as 'days' | 'endDate'],
    days: [30 as number | null, [Validators.min(1), Validators.max(3650)]],
    endDate: [null as Date | null],
    reason: ['', [Validators.required, Validators.maxLength(500)]]
  }, { validators: [PlatformSubscriptionActionDialogComponent.extendTargetValidator] });

  readonly cancelForm = this.fb.nonNullable.group({
    atPeriodEnd: [true],
    reason: ['', [Validators.required, Validators.maxLength(500)]]
  });

  constructor(
    public dialogRef: MatDialogRef<PlatformSubscriptionActionDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: PlatformSubscriptionActionData
  ) {}

  ngOnInit(): void {
    const sub = this.data.subscription;
    if (sub) {
      this.assignForm.patchValue({
        clientId: sub.clientId,
        packageId: sub.packageId || '',
        billingCycle: (sub.billingCycle as ApiBillingCycle) || 'MONTHLY'
      });
      this.assignForm.controls.clientId.disable();
    }
  }

  /** Extend needs days (1-3650) or an end date, depending on the chosen option. */
  private static extendTargetValidator(group: AbstractControl): ValidationErrors | null {
    const by = group.get('by')?.value;
    if (by === 'days') {
      const days = group.get('days')?.value;
      return days && days >= 1 ? null : { target: true };
    }
    return group.get('endDate')?.value ? null : { target: true };
  }

  get title(): string {
    switch (this.data.mode) {
      case 'assign': return 'Assign plan';
      case 'extend': return 'Extend subscription';
      default: return 'Cancel subscription';
    }
  }

  get subtitle(): string {
    const name = this.data.hostelName || this.data.subscription?.clientId || '';
    switch (this.data.mode) {
      case 'assign': return name ? `Give ${name} a plan without payment.` : 'Give a hostel a plan without payment.';
      case 'extend': return `Extend the current term of ${name} (goodwill, delayed payment).`;
      default: return `Cancel the plan of ${name} now or at the end of the term.`;
    }
  }

  get currentForm() {
    return this.data.mode === 'assign' ? this.assignForm : this.data.mode === 'extend' ? this.extendForm : this.cancelForm;
  }

  trackByValue(_: number, o: { value: string }): string {
    return o.value;
  }

  trackByHostel(_: number, h: HostelRef): string {
    return h.clientId;
  }

  trackByPlan(_: number, p: { id: string }): string {
    return p.id;
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSubmit(): void {
    const form = this.currentForm;
    if (this.isSaving) return;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    if (this.data.mode === 'cancel') {
      const atEnd = this.cancelForm.controls.atPeriodEnd.value;
      this.confirmService.confirm(
        'Cancel subscription',
        atEnd
          ? 'The plan stays active until the end of the current term, then the hostel moves to the Free plan. Continue?'
          : 'The plan ends now and the hostel moves to the Free plan immediately. No data is deleted. Continue?',
        { confirmText: 'Cancel plan', cancelText: 'Keep plan', type: 'danger' }
      ).pipe(
        filter(ok => ok),
        switchMap(() => this.run(this.buildCall())),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe();
      return;
    }
    this.run(this.buildCall()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private buildCall(): Observable<SubscriptionEnvelope<TenantSubscription | null>> {
    const clientId = this.data.subscription?.clientId || this.assignForm.getRawValue().clientId;
    if (this.data.mode === 'assign') {
      const v = this.assignForm.getRawValue();
      return this.subscriptionService.assignSubscription({
        clientId,
        packageId: v.packageId,
        billingCycle: v.billingCycle,
        billingStartDate: toIsoDateString(v.billingStartDate) || undefined
      });
    }
    if (this.data.mode === 'extend') {
      const v = this.extendForm.getRawValue();
      return this.subscriptionService.extendSubscription({
        clientId,
        ...(v.by === 'days' ? { days: Number(v.days) } : { endDate: toIsoDateString(v.endDate) }),
        reason: v.reason.trim()
      });
    }
    const v = this.cancelForm.getRawValue();
    return this.subscriptionService.cancelSubscription({ clientId, atPeriodEnd: v.atPeriodEnd, reason: v.reason.trim() });
  }

  private run(call: Observable<SubscriptionEnvelope<TenantSubscription | null>>): Observable<unknown> {
    this.isSaving = true;
    this.cdr.markForCheck();
    return call.pipe(
      tap(res => {
        if (res && res.success) {
          const done = this.data.mode === 'assign' ? 'Plan assigned.' : this.data.mode === 'extend' ? 'Subscription extended.' : 'Subscription cancelled.';
          this.apiService.openSnackBar(res.message && res.message !== 'Success' ? res.message : done, 'SUCCESS');
          this.dialogRef.close(true);
        } else {
          this.apiService.openSnackBar(res?.message || 'The change could not be saved.', 'ERROR');
        }
      }),
      // ApiService already showed the HTTP error.
      catchError(() => EMPTY),
      finalize(() => {
        this.isSaving = false;
        this.cdr.markForCheck();
      })
    );
  }
}

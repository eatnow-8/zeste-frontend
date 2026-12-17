import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { Agreement, AgreementsService } from '../../../shared/services/agreements.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** The resident's rent agreements: read the terms and accept with one click (not a certified e-signature). */
@Component({
  selector: 'app-tenant-agreements',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tenant-agreements.component.html',
  styleUrl: './tenant-agreements.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantAgreementsComponent implements OnInit {
  private readonly service = inject(AgreementsService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly confirmService = inject(ConfirmService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  rows: Agreement[] = [];
  openId: string | null = null;
  isLoading = false;
  accepting: string | null = null;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/tenant/home' },
      { label: 'My agreements', url: '/core/tenant/agreements' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  toggle(a: Agreement): void {
    this.openId = this.openId === a.id ? null : a.id ?? null;
  }

  accept(a: Agreement): void {
    if (!a.id) return;
    const id = a.id;
    this.confirmService.confirm('Accept agreement',
      'By accepting you agree to the terms shown. The time and your device address are recorded. This is a click-to-accept record, not a legally certified e-signature.',
      { confirmText: 'I agree', type: 'warning' }).subscribe(ok => {
      if (!ok) return;
      this.accepting = id;
      this.service.myAccept(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.accepting = null;
          if (res.success) {
            this.snack.open('Agreement accepted', undefined, { duration: 3000 });
            this.load();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.accepting = null; this.cdr.markForCheck(); }
      });
    });
  }
}

import { tenantBack } from '../tenant-back';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { SignDialogComponent } from './sign-dialog.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { Agreement, AgreementsService } from '../../../shared/services/agreements.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** The resident's rent agreements: read the terms, then sign by drawing a signature (an electronic signature, not a certified one). */
@Component({
  selector: 'app-tenant-agreements',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tenant-agreements.component.html',
  styleUrls: ['../tenant-self.scss', './tenant-agreements.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantAgreementsComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(AgreementsService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  onBack(): void { tenantBack(this.router, this.location); }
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
      next: res => {
        this.rows = res.data ?? [];
        // Open the terms of the first agreement waiting to be signed, so the resident reads before signing.
        this.openId = this.rows.find(a => a.status === 'SENT')?.id ?? null;
        this.isLoading = false; this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  toggle(a: Agreement): void {
    this.openId = this.openId === a.id ? null : a.id ?? null;
  }

  accept(a: Agreement): void {
    if (!a.id) return;
    const id = a.id;
    this.dialog.open<SignDialogComponent, unknown, string>(SignDialogComponent, {
      width: '560px', maxWidth: '95vw', autoFocus: false,
      data: { name: a.tenantName ?? 'you', period: `${a.startDate} to ${a.endDate}` }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(signature => {
      if (!signature) return;
      this.accepting = id;
      this.service.myAccept(id, signature).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.accepting = null;
          if (res.success) {
            this.snack.open('Agreement signed', undefined, { duration: 3000 });
            this.load();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.accepting = null; this.cdr.markForCheck(); }
      });
    });
  }
}

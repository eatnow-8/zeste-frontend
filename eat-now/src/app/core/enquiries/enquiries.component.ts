import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { take } from 'rxjs';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { Enquiry, EnquiryService, EnquiryStatus } from '../../shared/services/enquiry.service';
import { trackRow } from '../../common-library/utils/track-by';

/** Leads and the waitlist: a filtered list with an inline add/edit form. */
@Component({
  selector: 'app-enquiries',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './enquiries.component.html',
  styleUrl: './enquiries.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EnquiriesComponent implements OnInit {
  private readonly service = inject(EnquiryService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  private readonly dialog = inject(MatDialog);
  private ref?: MatDialogRef<unknown>;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly trackRow = trackRow;
  readonly statuses: EnquiryStatus[] = ['NEW', 'SITE_VISIT', 'WAITLIST', 'CONVERTED', 'LOST'];
  filter: EnquiryStatus | '' = '';
  rows: Enquiry[] = [];
  form: Enquiry | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Enquiries & waitlist', url: '/core/enquiries' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.list(this.filter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(): void { this.form = { name: '', phone: '', status: 'NEW' }; this.openForm(); }
  edit(row: Enquiry): void { this.form = { ...row }; this.openForm(); }
  cancel(): void { this.closeForm(); }

  private openForm(): void {
    this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG);
    this.ref.afterClosed().pipe(take(1)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }
  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  get canSave(): boolean {
    return !!this.form && !!this.form.name?.trim() && !!this.form.phone?.trim() && !this.isSaving;
  }

  save(): void {
    if (!this.form || !this.canSave) return;
    this.isSaving = true;
    this.service.save(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Enquiry saved', undefined, { duration: 3000 });
          this.closeForm();
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}

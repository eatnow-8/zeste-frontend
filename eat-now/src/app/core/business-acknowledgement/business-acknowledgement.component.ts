import { CommonModule, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { filter, finalize, switchMap } from 'rxjs/operators';

import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { AcknowledgementDialogComponent } from '../outlet-onboarding/acknowledgement-dialog/acknowledgement-dialog.component';
import { Acknowledgement, AcknowledgementContent, AcknowledgementService } from './acknowledgement.service';

/** Spaces alone are not content. */
const notBlank = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').trim() ? null : { required: true };

/** The CEO edits the declaration hostels accept at onboarding. Publishing adds a version; old ones are kept. */
@Component({
  selector: 'app-business-acknowledgement',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, DatePipe, ReactiveFormsModule,
    MatButtonModule, MatCardModule, MatDividerModule, MatFormFieldModule,
    MatIconModule, MatInputModule, MatListModule, MatProgressBarModule
  ],
  templateUrl: './business-acknowledgement.component.html',
  styleUrls: ['./business-acknowledgement.component.scss']
})
export class BusinessAcknowledgementComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AcknowledgementService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly maxSections = 20;
  versions: Acknowledgement[] = [];
  loading = true;
  failed = false;
  publishing = false;

  readonly form = this.fb.nonNullable.group({
    title: ['', [notBlank, Validators.maxLength(120)]],
    subtitle: ['', Validators.maxLength(160)],
    declaration: ['', Validators.maxLength(500)],
    sections: this.fb.array([] as ReturnType<BusinessAcknowledgementComponent['section']>[])
  });

  get sections(): FormArray<ReturnType<BusinessAcknowledgementComponent['section']>> {
    return this.form.controls.sections;
  }

  get current(): Acknowledgement | undefined {
    return this.versions[0];
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.failed = false;
    this.service.versions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.loading = false;
        if (response?.success && response.data?.length) {
          this.versions = response.data;
          this.edit(response.data[0]);
        } else {
          this.failed = true;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.failed = true;
        this.cdr.markForCheck();
      }
    });
  }

  /** Fills the form from a version, the current one or an older one to start again from. */
  edit(content: AcknowledgementContent): void {
    this.sections.clear();
    content.sections.forEach(s => this.sections.push(this.section(s.heading, s.body)));
    this.form.patchValue({ title: content.title, subtitle: content.subtitle, declaration: content.declaration });
    this.cdr.markForCheck();
  }

  addSection(): void {
    if (this.sections.length < this.maxSections) this.sections.push(this.section());
  }

  removeSection(index: number): void {
    if (this.sections.length > 1) this.sections.removeAt(index);
  }

  moveSection(index: number, by: -1 | 1): void {
    const target = index + by;
    if (target < 0 || target >= this.sections.length) return;
    const moved = this.sections.at(index);
    this.sections.removeAt(index);
    this.sections.insert(target, moved);
  }

  preview(content: AcknowledgementContent = this.form.getRawValue()): void {
    this.dialog.open(AcknowledgementDialogComponent, {
      width: '600px',
      maxWidth: '95vw',
      panelClass: 'acknowledgement-dialog-panel',
      data: { preview: content }
    });
  }

  publish(): void {
    const base = this.current?.version;
    if (this.form.invalid || base === undefined) {
      this.form.markAllAsTouched();
      return;
    }
    this.confirm.confirm('Publish new version',
      `Version ${base + 1} will be shown to every new onboarding. Published versions cannot be edited or deleted.`,
      { confirmText: 'Publish' }
    ).pipe(
      filter(Boolean),
      switchMap(() => {
        this.publishing = true;
        this.cdr.markForCheck();
        return this.service.publish(this.form.getRawValue(), base);
      }),
      finalize(() => {
        this.publishing = false;
        this.cdr.markForCheck();
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {
        // success:false is already announced by the interceptor.
        if (!response?.success) return;
        this.api.openSnackBar(`Version ${response.data.version} published`, 'SUCCESS');
        this.load();
      },
      error: () => this.api.openSnackBar('Could not publish. Please try again.', 'ERROR')
    });
  }

  private section(heading = '', body = '') {
    return this.fb.nonNullable.group({
      heading: [heading, [notBlank, Validators.maxLength(150)]],
      body: [body, [notBlank, Validators.maxLength(5000)]]
    });
  }
}

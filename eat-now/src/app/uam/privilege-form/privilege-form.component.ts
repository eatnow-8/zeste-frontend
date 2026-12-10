import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { ApiService } from '../../common-library/services/api.service';
import {
  PRIVILEGE_CODE_PATTERN,
  UAM_DESCRIPTION_MAX,
  UamPrivilege,
  UamPrivilegeCreateRequest,
} from '../models/uam.models';

export interface PrivilegeFormData {
  privilege: UamPrivilege | null;
}

/** Side sheet to create or correct a permission row (CEO only). Closes with `true` when saved. */
@Component({
  selector: 'app-privilege-form',
  standalone: true,
  imports: [MatIconModule, CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './privilege-form.component.html',
  styleUrls: ['./privilege-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivilegeFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly uamService = inject(UamService);
  private readonly apiService = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  readonly descriptionMax = UAM_DESCRIPTION_MAX;
  readonly isEditMode: boolean;
  isSaving = false;

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(PRIVILEGE_CODE_PATTERN)]],
    api: ['', [Validators.maxLength(200)]],
    method: [''],
    description: ['', [Validators.maxLength(UAM_DESCRIPTION_MAX)]],
  });

  constructor(
    private dialogRef: MatDialogRef<PrivilegeFormComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: PrivilegeFormData,
  ) {
    const p = data?.privilege;
    this.isEditMode = !!p;
    if (p) {
      this.form.patchValue({
        code: p.code || '',
        api: p.api || '',
        method: (p.method || '').toUpperCase(),
        description: p.description || '',
      });
    }
  }

  get f() {
    return this.form.controls;
  }

  /** Upper-cases the code as the user types so MODULE:ACTION stays canonical. */
  onCodeInput(): void {
    const c = this.f.code;
    const upper = c.value.toUpperCase().replace(/\s+/g, '_');
    if (upper !== c.value) c.setValue(upper, { emitEvent: false });
  }

  onSave(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isSaving) return;

    const v = this.form.getRawValue();
    const body: UamPrivilegeCreateRequest = { code: v.code.trim() };
    if (v.api.trim()) body.api = v.api.trim();
    if (v.method) body.method = v.method;
    if (v.description.trim()) body.description = v.description.trim();

    const privilegeId = this.data?.privilege?.privilegeId || this.data?.privilege?.id;
    const request$ = this.isEditMode && privilegeId
      ? this.uamService.updatePrivilege({ privilegeId, ...body })
      : this.uamService.createPrivilege(body);

    this.isSaving = true;
    this.cdr.markForCheck();
    request$
      .pipe(
        finalize(() => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: res => {
          if (res?.success) {
            this.apiService.openSnackBar(res.message || 'Permission saved', 'SUCCESS');
            this.dialogRef.close(true);
          } else {
            this.apiService.openSnackBar(res?.message || 'Could not save the permission', 'ERROR');
          }
        },
        // HTTP errors are already shown by ApiService.
        error: () => undefined,
      });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}

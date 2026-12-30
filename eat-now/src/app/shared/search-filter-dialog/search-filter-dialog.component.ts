import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Component, Inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface FilterField {
  key: string;
  label: string;
  type: 'text' | 'select' | 'number';
  placeholder?: string;
  icon?: string;
  options?: { value: string; label: string }[];
}

export interface SearchFilterDialogData {
  title: string;
  fields: FilterField[];
  currentFilters: Record<string, any>;
}

@Component({
  selector: 'app-search-filter-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  templateUrl: './search-filter-dialog.component.html',
  styleUrls: ['./search-filter-dialog.component.scss'],
  imports: [MatIconModule, 
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
  ]
})
export class SearchFilterDialogComponent implements OnInit {
  filterForm!: FormGroup;

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<SearchFilterDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SearchFilterDialogData
  ) {}

  ngOnInit(): void {
    // Backdrop and Escape would close with `undefined`; callers only expect filters or null (cancel).
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick().subscribe(() => this.onCancel());
    this.dialogRef.keydownEvents().subscribe(e => { if (e.key === 'Escape') this.onCancel(); });

    const controls: Record<string, any> = {};
    this.data.fields.forEach(field => {
      controls[field.key] = [this.data.currentFilters?.[field.key] ?? ''];
    });
    this.filterForm = this.fb.group(controls);
  }

  onApply(): void {
    const raw = this.filterForm.value;
    const filters: Record<string, any> = {};
    Object.keys(raw).forEach(key => {
      if (raw[key] !== '' && raw[key] !== null && raw[key] !== undefined) {
        filters[key] = raw[key];
      }
    });
    this.dialogRef.close(filters);
  }

  onClearAll(): void {
    const reset: Record<string, any> = {};
    this.data.fields.forEach(f => { reset[f.key] = ''; });
    this.filterForm.patchValue(reset);
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
}

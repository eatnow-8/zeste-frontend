import { ChangeDetectionStrategy, Component, Inject, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { Categories } from '../../common-library/model';
import { NgForm } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MenuModalComponent } from '../menu-modal/menu-modal.component';
import { EncryptionService } from '../../shared/services/encryption.service';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { FileService } from '../../shared/services/file.service';
import { firstValueFrom } from 'rxjs';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-category-modal',
  templateUrl: './category-modal.component.html',
  styleUrl: './category-modal.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule
  ]
})
export class CategoryModalComponent {
  dataSource = new MatTableDataSource<Categories>();
  dataObj = new Categories();
  @ViewChild('MenuForm')
  AreaForm!: NgForm;
  @ViewChild('TableForm') TableForm!: NgForm;
  id: string | null = null;

  constructor(
    private dialogRef: MatDialogRef<CategoryModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { type: string; category?: Categories },
    public encryptservice: EncryptionService,
    public postService: ApiService,
    private fileService: FileService
  ) {}

  ngOnInit() {}

  dialogClose() {
    this.dialogRef.removePanelClass('custom-dialog-animation');
    this.dialogRef.addPanelClass('custom-dialog-close-animation');
    setTimeout(() => {
      this.dialogRef.close();
    }, 250);
  }

  uploadedImage: string | ArrayBuffer | null = null;
  private selectedImageFile: File | null = null;
  isSaving = false;

  uploadFile(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target?.files?.[0];
    if (file) {
      this.selectedImageFile = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        this.uploadedImage = e.target?.result || null;
      };
      reader.readAsDataURL(file);
    }
  }

  async createCategory(): Promise<void> {
    if (this.isSaving) return;
    this.isSaving = true;

    try {
      let imagePath = '';
      if (this.selectedImageFile) {
        const uploadRes: any = await firstValueFrom(this.fileService.uploadFiles([this.selectedImageFile]));
        if (uploadRes?.success && uploadRes.data?.length > 0) {
          imagePath = uploadRes.data[0];
        }
      }

      const payload = {
        requestObject: {
          ...this.dataObj,
          image: imagePath
        }
      };

      const response = await firstValueFrom(
        this.postService.doPost<{ success: boolean; message: string }>(APIPath.CREATE_CATEGORY, payload)
      );
      if (response?.success) {
        this.dialogRef.close(payload.requestObject);
      }
    } finally {
      this.isSaving = false;
    }
  }
}

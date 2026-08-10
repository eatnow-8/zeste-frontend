import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component,
  Inject, ViewChild, ElementRef, HostListener, OnInit, OnDestroy
} from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import { FileService } from '../../../shared/services/file.service';
import {
  FinancialTransaction,
  TransactionCategory,
  PaymentMethodType,
  PartyType
} from '../financial-transaction.model';

interface ExpenseForm {
  title: string;
  category: TransactionCategory | '';
  amount: number;
  date: Date | null;
  paymentMethod: PaymentMethodType | '';
  partyType: PartyType | '';
  partyName: string;
  referenceNumber: string;
  description: string;
  notes: string;
  receiptFile?: File;
  receiptFileName?: string;
  receiptUrl?: string;
}

@Component({
  selector: 'app-expenses-management-modal',
  templateUrl: './expenses-management-modal.component.html',
  styleUrls: ['./expenses-management-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExpensesManagementModalComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  isEditMode = false;
  isSaving = false;

  categories: TransactionCategory[] = [
    'INVENTORY_PURCHASE',
    'SALARY_PAYMENT',
    'UTILITY_BILL',
    'MAINTENANCE',
    'SUPPLIES',
    'TRANSPORT',
    'MARKETING',
    'INSURANCE',
    'TAXES',
    'OTHER_EXPENSE',
  ];

  categoryLabels: Record<string, string> = {
    INVENTORY_PURCHASE: 'Inventory Purchase',
    SALARY_PAYMENT: 'Salary Payment',
    UTILITY_BILL: 'Utility Bill',
    MAINTENANCE: 'Maintenance',
    SUPPLIES: 'Supplies',
    TRANSPORT: 'Transport',
    MARKETING: 'Marketing',
    INSURANCE: 'Insurance',
    TAXES: 'Taxes',
    OTHER_EXPENSE: 'Other Expense',
  };

  paymentMethods: PaymentMethodType[] = [
    'CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'ONLINE'
  ];

  paymentMethodLabels: Record<string, string> = {
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank Transfer',
    CHEQUE: 'Cheque',
    UPI: 'UPI',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    ONLINE: 'Online',
  };

  partyTypes: PartyType[] = ['VENDOR', 'STAFF', 'OTHER'];
  partyTypeLabels: Record<string, string> = {
    VENDOR: 'Vendor',
    STAFF: 'Staff',
    TENANT: 'Tenant',
    OTHER: 'Other',
  };

  expense: ExpenseForm = {
    title: '',
    category: '',
    amount: 0,
    date: new Date(),
    paymentMethod: '',
    partyType: '',
    partyName: '',
    referenceNumber: '',
    description: '',
    notes: '',
  };

  private existingId?: string;

  imagePreviewUrl: SafeUrl | null = null;
  isImage = false;
  attachmentName = '';
  attachmentSize: number = 0;
  capturedImageUrl: string | null = null;

  isMobileOrTablet = false;
  private readonly TABLET_BREAKPOINT = 1024;

  showCameraPreview = false;
  videoStream: MediaStream | null = null;

  constructor(
    public dialogRef: MatDialogRef<ExpensesManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private sanitizer: DomSanitizer,
    private apiService: ApiService,
    private financialTxService: FinancialTransactionService,
    private fileService: FileService,
    private cdr: ChangeDetectorRef
  ) {
    const existing: FinancialTransaction | null = data?.expense ?? null;
    if (existing) {
      this.isEditMode = true;
      this.existingId = existing.id;
      this.expense = {
        title: existing.title ?? '',
        category: existing.category ?? '',
        amount: existing.amount ?? 0,
        date: existing.date ? new Date(existing.date) : new Date(),
        paymentMethod: existing.paymentMethod ?? '',
        partyType: existing.partyType ?? '',
        partyName: existing.partyName ?? '',
        referenceNumber: existing.referenceNumber ?? '',
        description: existing.description ?? '',
        notes: existing.notes ?? '',
        receiptUrl: existing.attachmentUrl,
        receiptFileName: existing.attachmentName,
      };
      if (existing.attachmentUrl) {
        this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(existing.attachmentUrl);
        this.isImage = true;
        this.attachmentName = existing.attachmentName ?? 'receipt';
      }
    }

    if (data?.categoryLabels) this.categoryLabels = { ...this.categoryLabels, ...data.categoryLabels };
    if (data?.paymentMethodLabels) this.paymentMethodLabels = { ...this.paymentMethodLabels, ...data.paymentMethodLabels };
  }

  ngOnInit(): void {
    this.checkScreenSize();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    this.isMobileOrTablet = window.innerWidth <= this.TABLET_BREAKPOINT;
  }

  onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        this.apiService.openSnackBar('File size must be under 10MB', 'WARN');
        return;
      }
      this.expense.receiptFile = file;
      this.expense.receiptFileName = file.name;
      this.attachmentName = file.name;
      this.attachmentSize = file.size;
      this.isImage = file.type.startsWith('image/');
      this.capturedImageUrl = null;
      this.updatePreview(file);
    }
    event.target.value = '';
  }

  private updatePreview(file: File): void {
    if (this.isImage) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const url = e.target.result;
        this.capturedImageUrl = url;
        this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(url);
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    } else {
      this.imagePreviewUrl = null;
      this.capturedImageUrl = null;
    }
  }

  removeFile(): void {
    this.expense.receiptFile = undefined;
    this.expense.receiptFileName = undefined;
    this.expense.receiptUrl = undefined;
    this.imagePreviewUrl = null;
    this.isImage = false;
    this.attachmentName = '';
    this.attachmentSize = 0;
    this.capturedImageUrl = null;
    this.stopCamera();
    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  downloadFile(): void {
    if (this.capturedImageUrl && this.isImage) {
      const a = document.createElement('a');
      a.href = this.capturedImageUrl;
      a.download = this.attachmentName || 'receipt.jpg';
      a.click();
    } else if (this.expense.receiptFile) {
      const url = window.URL.createObjectURL(this.expense.receiptFile);
      this.triggerDownload(url, this.expense.receiptFileName!);
    } else if (this.expense.receiptUrl) {
      this.triggerDownload(this.expense.receiptUrl, this.expense.receiptFileName || 'receipt');
    }
  }

  private triggerDownload(url: string, filename: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (this.expense.receiptFile) {
      window.URL.revokeObjectURL(url);
    }
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async openCamera(): Promise<void> {
    try {
      this.showCameraPreview = true;
      this.videoStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      setTimeout(() => {
        const video = document.getElementById('cameraPreview') as HTMLVideoElement;
        if (video && this.videoStream) {
          video.srcObject = this.videoStream;
          video.play();
        }
      }, 100);
    } catch {
      this.apiService.openSnackBar('Unable to access camera. Please check permissions.', 'ERROR');
      this.showCameraPreview = false;
      this.cdr.markForCheck();
    }
  }

  captureImage(): void {
    const video = document.getElementById('cameraPreview') as HTMLVideoElement;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const fileName = `receipt_capture.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      const imageUrl = canvas.toDataURL('image/jpeg', 0.9);
      this.expense.receiptFile = file;
      this.expense.receiptFileName = fileName;
      this.attachmentName = fileName;
      this.attachmentSize = blob.size;
      this.isImage = true;
      this.capturedImageUrl = imageUrl;
      this.imagePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(imageUrl);
      this.stopCamera();
      this.cdr.markForCheck();
    }, 'image/jpeg', 0.9);
  }

  stopCamera(): void {
    if (this.videoStream) {
      this.videoStream.getTracks().forEach(track => track.stop());
      this.videoStream = null;
    }
    this.showCameraPreview = false;
  }

  switchCamera(): void {
    this.stopCamera();
    setTimeout(() => this.openCamera(), 300);
  }

  onNativeCameraCapture(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (file.size <= 10 * 1024 * 1024) {
        this.expense.receiptFile = file;
        this.expense.receiptFileName = file.name;
        this.attachmentName = file.name;
        this.attachmentSize = file.size;
        this.isImage = file.type.startsWith('image/');
        this.updatePreview(file);
      } else {
        this.apiService.openSnackBar('File size must be under 10MB', 'WARN');
      }
    }
    event.target.value = '';
  }

  get isCameraAvailable(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  get hasFile(): boolean {
    return !!(this.expense.receiptFile || this.expense.receiptUrl || this.capturedImageUrl);
  }

  onCancel(): void {
    this.stopCamera();
    this.dialogRef.close(null);
  }

  async onSave(): Promise<void> {
    if (!this.expense.title?.trim()) {
      this.apiService.openSnackBar('Title is required.', 'WARN');
      return;
    }
    if (!this.expense.category) {
      this.apiService.openSnackBar('Category is required.', 'WARN');
      return;
    }
    if (!this.expense.amount || this.expense.amount <= 0) {
      this.apiService.openSnackBar('Amount must be greater than zero.', 'WARN');
      return;
    }
    if (!this.expense.paymentMethod) {
      this.apiService.openSnackBar('Payment method is required.', 'WARN');
      return;
    }

    this.isSaving = true;
    this.cdr.markForCheck();
    this.stopCamera();

    let attachmentUrl = this.expense.receiptUrl;
    let attachmentName = this.expense.receiptFileName;

    if (this.expense.receiptFile) {
      try {
        const uploadRes: any = await firstValueFrom(this.fileService.uploadFiles([this.expense.receiptFile]));
        if (uploadRes?.success && uploadRes.data?.length > 0) {
          attachmentUrl = uploadRes.data[0];
          attachmentName = this.expense.receiptFileName;
        } else {
          this.apiService.openSnackBar('Failed to upload receipt. Saving expense without it.', 'WARN');
          attachmentUrl = undefined;
          attachmentName = undefined;
        }
      } catch {
        this.apiService.openSnackBar('Failed to upload receipt. Saving expense without it.', 'WARN');
        attachmentUrl = undefined;
        attachmentName = undefined;
      }
    }

    const payload: Partial<FinancialTransaction> = {
      transactionType: 'EXPENSE',
      title: this.expense.title.trim(),
      category: this.expense.category as TransactionCategory,
      amount: this.expense.amount,
      date: this.expense.date ? this.expense.date.toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      paymentMethod: this.expense.paymentMethod as PaymentMethodType,
      partyType: this.expense.partyType ? (this.expense.partyType as PartyType) : undefined,
      partyName: this.expense.partyName?.trim() || undefined,
      referenceNumber: this.expense.referenceNumber?.trim() || undefined,
      description: this.expense.description?.trim() || undefined,
      notes: this.expense.notes?.trim() || undefined,
      attachmentUrl,
      attachmentName,
    };

    if (this.isEditMode && this.existingId) {
      this.financialTxService.update({ ...payload, id: this.existingId }).subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res?.success) {
            this.apiService.openSnackBar('Expense updated successfully.', 'SUCCESS');
            this.dialogRef.close(res.data);
          } else {
            this.apiService.openSnackBar(res?.message ?? 'Failed to update expense.', 'ERROR');
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.isSaving = false;
          this.apiService.openSnackBar('Failed to update expense.', 'ERROR');
          this.cdr.markForCheck();
        }
      });
    } else {
      this.financialTxService.create(payload).subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res?.success) {
            this.apiService.openSnackBar('Expense added successfully.', 'SUCCESS');
            this.dialogRef.close(res.data);
          } else {
            this.apiService.openSnackBar(res?.message ?? 'Failed to add expense.', 'ERROR');
            this.cdr.markForCheck();
          }
        },
        error: () => {
          this.isSaving = false;
          this.apiService.openSnackBar('Failed to add expense.', 'ERROR');
          this.cdr.markForCheck();
        }
      });
    }
  }
}

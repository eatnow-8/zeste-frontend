import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Inject, OnInit, OnDestroy, ViewChild, HostListener } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { ComplaintType, ComplaintStatus, COMPLAINT_STATUS_TRANSITIONS } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';

@Component({
  selector: 'app-complaints-management-modal',
  templateUrl: './complaints-management-modal.component.html',
  styleUrls: ['./complaints-management-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ComplaintsManagementModalComponent implements OnInit, OnDestroy {

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  issue: any = {
    complaintTypeId: '',
    priority: '',
    description: '',
    tenantName: '',
    roomNumber: '',
    attachmentNames: [],
    status: '',
    actionTaken: ''
  };

  complaintTypes: ComplaintType[] = [];
  priorities: string[] = ['LOW', 'MEDIUM', 'HIGH'];
  /** Current status plus the transitions the backend allows from it. */
  statuses: ComplaintStatus[] = ['OPEN'];
  isSubmitting = false;

  isMobileOrTablet: boolean = false;
  private readonly TABLET_BREAKPOINT = 1024;

  showCameraPreview: boolean = false;
  videoStream: MediaStream | null = null;
  capturedImageUrl: string | null = null;

  constructor(
    public dialogRef: MatDialogRef<ComplaintsManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private complaintTypeService: ComplaintTypeService,
    private apiService: ApiService,
    private fileService: FileService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.issue) {
      this.issue = { ...data.issue };
      if (data.issue.priority) this.issue.priority = data.issue.priority.toUpperCase();
      if (data.issue.imagePreview) this.capturedImageUrl = data.issue.imagePreview;
      this.issue.status = data.issue.status || 'OPEN';
      this.issue.actionTaken = data.issue.actionTaken || '';
      const current = this.issue.status as ComplaintStatus;
      this.statuses = [current, ...(COMPLAINT_STATUS_TRANSITIONS[current] || [])];
    }
  }

  ngOnInit(): void {
    this.checkScreenSize();
    this.loadComplaintTypes();
    this.loadSavedPhoto();
  }

  /** A saved photo is a file key: fetch it so the preview has something to show. */
  private loadSavedPhoto(): void {
    const key = this.issue.attachmentNames?.[0];
    if (!this.issue.id || !key) return;
    this.fileService.imageSrc(key).subscribe({
      next: src => {
        this.issue.imagePreview = src;
        this.cdr.markForCheck();
      },
      error: () => { /* the download button still works */ }
    });
  }

  loadComplaintTypes() {
    this.complaintTypeService.getAllComplaintTypesForDropdown().subscribe({
      next: (res: any) => {
        if (res.success) {
          this.complaintTypes = res.data.records;
          this.cdr.markForCheck();
        }
      },
      error: (err: any) => console.error('Error fetching complaint types:', err)
    });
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

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file: File = input.files[0];
    if (file && file.type.startsWith('image/') && file.size <= 10 * 1024 * 1024) {
      this.issue.imageFile = file;
      this.issue.imageName = file.name;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.issue.imagePreview = e.target.result;
        this.capturedImageUrl = e.target.result;
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    } else {
      this.apiService.openSnackBar('Please select a valid image file under 10MB.', 'ERROR');
      input.value = '';
    }
    input.value = '';
  }

  removeImage(): void {
    this.issue.imageFile = undefined;
    this.issue.imagePreview = '';
    this.issue.imageName = '';
    this.capturedImageUrl = null;
    this.stopCamera();

    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
  }

  async downloadImage(): Promise<void> {
    if (this.capturedImageUrl && !this.issue.id) {
      const link = document.createElement('a');
      link.href = this.capturedImageUrl;
      link.download = this.issue.imageName || 'complaint-image.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const fileName = this.issue.attachmentNames && this.issue.attachmentNames[0];
    if (fileName) {
      this.isSubmitting = true;
      try {
        const res = await firstValueFrom(this.fileService.downloadFile(fileName));
        if (res.success && res.data && res.data.content) {
          this.fileService.triggerDownloadFromBase64Blob(res.data.content, res.data.fileName || fileName);
        }
      } catch (err) {
        console.error('Download error:', err);
      } finally {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    }
  }

  formatFileSize(bytes?: number): string {
    if (!bytes) return '0 KB';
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
        if (video) {
          video.srcObject = this.videoStream;
          video.play();
        }
      }, 100);
    } catch (error) {
      console.error('Camera access denied:', error);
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
      const fileName = `complaint_capture_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      const imageUrl = canvas.toDataURL('image/jpeg', 0.9);

      this.issue.imageFile = file;
      this.issue.imageName = fileName;
      this.issue.imagePreview = imageUrl;
      this.capturedImageUrl = imageUrl;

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
      if (file.size <= 10 * 1024 * 1024 && file.type.startsWith('image/')) {
        this.issue.imageFile = file;
        this.issue.imageName = file.name;

        const reader = new FileReader();
        reader.onload = (e: any) => {
          this.issue.imagePreview = e.target.result;
          this.capturedImageUrl = e.target.result;
          this.cdr.markForCheck();
        };
        reader.readAsDataURL(file);
      } else {
        this.apiService.openSnackBar('Please select a valid image file under 10MB.', 'ERROR');
      }
    }
    event.target.value = '';
  }

  get isCameraAvailable(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  get hasImage(): boolean {
    return !!(this.issue.imageFile || this.issue.imagePreview || (this.issue.attachmentNames && this.issue.attachmentNames.length > 0));
  }

  /** CLOSED and REJECTED have no next status: the complaint can only be read. */
  get readOnly(): boolean {
    const saved = this.data?.issue?.status as ComplaintStatus | undefined;
    return !!saved && COMPLAINT_STATUS_TRANSITIONS[saved]?.length === 0;
  }

  get isRejecting(): boolean {
    return !!this.data?.issue && this.issue.status === 'REJECTED' && this.data.issue.status !== 'REJECTED';
  }

  onCancel(): void {
    this.stopCamera();
    this.dialogRef.close();
  }

  async onSave(): Promise<void> {
    // Rejection needs a reason; zestecore stores it in actionTaken.
    if (this.isRejecting && !(this.issue.actionTaken || '').trim()) {
      this.apiService.openSnackBar('Please enter the reason for rejecting this complaint.', 'ERROR');
      return;
    }
    this.isSubmitting = true;
    try {
      if (this.issue.imageFile) {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.issue.imageFile]));
        if (uploadRes.success && uploadRes.data) {
          this.issue.attachmentNames = uploadRes.data;
        }
      }
      this.stopCamera();
      this.dialogRef.close(this.issue);
    } catch (err) {
      console.error('Save error:', err);
      this.apiService.openSnackBar('Failed to upload attachment.', 'ERROR');
      this.isSubmitting = false;
      this.cdr.markForCheck();
    }
  }
}

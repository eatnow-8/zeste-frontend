import { Component, ElementRef, Inject, OnInit, OnDestroy, ViewChild, HostListener } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { Complaint, ComplaintType } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';

@Component({
  selector: 'app-complaints-management-modal',
  templateUrl: './complaints-management-modal.component.html',
  styleUrls: ['./complaints-management-modal.component.scss']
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
  statuses: string[] = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'ON_HOLD'];
  isSubmitting = false;

  // ===== Screen Detection =====
  isMobileOrTablet: boolean = false;
  private readonly TABLET_BREAKPOINT = 1024;

  // ===== Camera Related =====
  showCameraPreview: boolean = false;
  videoStream: MediaStream | null = null;
  capturedImageUrl: string | null = null;

  constructor(
    public dialogRef: MatDialogRef<ComplaintsManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private complaintTypeService: ComplaintTypeService,
    private complaintService: ComplaintService,
    private apiService: ApiService,
    private fileService: FileService
  ) {
    if (data?.issue) {
      this.issue = { ...data.issue };
      if (data.issue.priority) this.issue.priority = data.issue.priority.toUpperCase();

      if (data.issue.imagePreview) {
        this.capturedImageUrl = data.issue.imagePreview;
      }
      this.issue.status = data.issue.status || 'OPEN';
      this.issue.actionTaken = data.issue.actionTaken || '';
    }
  }

  ngOnInit(): void {
    this.checkScreenSize();
    this.loadComplaintTypes();
  }

  loadComplaintTypes() {
    this.complaintTypeService.getAllComplaintTypes(0, 100).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.complaintTypes = res.data.records;
        }
      },
      error: (err: any) => console.error('Error fetching complaint types:', err)
    });
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  @HostListener('window:resize', ['$event'])
  onResize(event?: any): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    this.isMobileOrTablet = window.innerWidth <= this.TABLET_BREAKPOINT;
  }

  // ===== File Upload Methods =====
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
    // If it's a locally selected/captured image
    if (this.capturedImageUrl && !this.issue.id) {
       const link = document.createElement('a');
       link.href = this.capturedImageUrl;
       link.download = this.issue.imageName || 'complaint-image.jpg';
       document.body.appendChild(link);
       link.click();
       document.body.removeChild(link);
       return;
    }

    // If it's an existing attachment on server
    const fileName = this.issue.attachmentNames && this.issue.attachmentNames[0];
    if (fileName) {
      this.isSubmitting = true;
      try {
        const res = await this.fileService.downloadFile(fileName).toPromise();
        if (res.success && res.data && res.data.content) {
          this.fileService.triggerDownloadFromBase64Blob(res.data.content, res.data.fileName || fileName);
        }
      } catch (err) {
        console.error('Download error:', err);
      } finally {
        this.isSubmitting = false;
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

  // ===== Camera Capture Methods =====
  async openCamera(): Promise<void> {
    try {
      this.showCameraPreview = true;
      this.videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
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

  onCancel(): void {
    this.stopCamera();
    this.dialogRef.close();
  }

  async onSave(): Promise<void> {
    this.isSubmitting = true;
    try {
      if (this.issue.imageFile) {
        const uploadRes = await this.fileService.uploadFiles([this.issue.imageFile]).toPromise();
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
    }
  }
}

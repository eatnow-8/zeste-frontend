import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { FileService } from '../../../shared/services/file.service';
import { ComplaintService } from '../../../shared/services/complaint.service';
import { ComplaintTypeService } from '../../../shared/services/complaint-type.service';
import { Complaint as GlobalComplaint } from '../../../common-library/model';

interface Complaint extends GlobalComplaint {
    imageFile?: File;
    imagePreview?: string;
    imageName?: string;
    // Local UI mapping fields
    tenantName?: string;
    roomNumber?: string;
    category?: string;
    title?: string;
}

@Component({
  selector: 'app-tenant-complaints',
  templateUrl: './tenant-complaints.component.html',
  styleUrls: ['./tenant-complaints.component.scss']
})
export class TenantComplaintsComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef;
  @ViewChild('cameraPreview') cameraPreview!: ElementRef;

  private destroy$ = new Subject<void>();

  activeView: 'list' | 'create' = 'list';

  myComplaints: Complaint[] = [];
  filteredComplaints: Complaint[] = [];
  selectedComplaint: Complaint | null = null;
  complaintTypes: any[] = [];

  newComplaint: any = this.getEmptyComplaint();

  statusFilter: string = 'all';
  searchTerm: string = '';

  priorities = ['LOW', 'MEDIUM', 'HIGH'];

  stats = {
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  };

  showCameraPreview = false;
  isCameraAvailable = false;
  currentStream: MediaStream | null = null;
  facingMode: 'user' | 'environment' = 'environment';
  isMobileOrTablet = false;

  isLoading = false;
  isSubmitting = false;

  defaultImage = 'assets/images/default-damage.jpg';

  constructor(
    private fileService: FileService,
    private complaintService: ComplaintService,
    private complaintTypeService: ComplaintTypeService,
    private notificationService: NotificationService,
    private breadcrumbService: BreadcrumbService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Tenants', url: '/core/tenant' },
      { label: 'Complaints', url: '/core/tenant/complaints' }
    ]);
    this.checkDeviceType();
    this.checkCameraAvailability();
    this.loadMyComplaints();
    this.loadComplaintTypes();
  }

  loadComplaintTypes(): void {
    this.complaintTypeService.getAllComplaintTypes(0, 50).subscribe({
      next: (res) => {
        if (res.success) {
          this.complaintTypes = res.data.records || [];
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.stopCamera();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadMyComplaints(): void {
    this.isLoading = true;
    this.complaintService.getComplaints(0, 100).subscribe({
      next: (res) => {
        if (res.success) {
          this.myComplaints = res.data.records || [];
          this.applyFilters();
          this.calculateStats();
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  calculateStats(): void {
    this.stats.total = this.myComplaints.length;
    this.stats.pending = this.myComplaints.filter(c => c.status === 'OPEN').length;
    this.stats.inProgress = this.myComplaints.filter(c => c.status === 'IN_PROGRESS').length;
    this.stats.resolved = this.myComplaints.filter(c => c.status === 'CLOSED').length;
  }

  applyFilters(): void {
    let filtered = [...this.myComplaints];

    if (this.statusFilter !== 'all') {
      filtered = filtered.filter(c => c.status === this.statusFilter);
    }

    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(c =>
        (c.complaintNumber?.toLowerCase().includes(search)) ||
        (c.description?.toLowerCase().includes(search)) ||
        (c.complaintTypeName?.toLowerCase().includes(search))
      );
    }

    this.filteredComplaints = filtered;
  }

  onStatusFilterChange(status: string): void {
    this.statusFilter = status;
    this.applyFilters();
  }

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm = target.value;
    this.applyFilters();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.applyFilters();
  }

  showCreateForm(): void {
    this.activeView = 'create';
    this.newComplaint = this.getEmptyComplaint();
  }

  showComplaintsList(): void {
    this.activeView = 'list';
    this.newComplaint = this.getEmptyComplaint();
    this.stopCamera();
  }

  viewComplaintDetail(complaint: Complaint): void {
    this.selectedComplaint = complaint;
  }

  closeComplaintDetail(): void {
    this.selectedComplaint = null;
  }

  getEmptyComplaint(): any {
    return {
      complaintTypeId: '',
      description: '',
      priority: 'MEDIUM'
    };
  }

  async onSubmitComplaint(): Promise<void> {
    if (!this.isFormValid()) {
      return;
    }

    this.isSubmitting = true;

    try {
      // Step 1: Upload Image if exists
      let attachmentNames: string[] = [];
      if (this.newComplaint.imageFile) {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.newComplaint.imageFile]));
        if (uploadRes.success && uploadRes.data) {
          attachmentNames = uploadRes.data;
        }
      }

      // Step 2: Create Complaint via API
      const payload = {
        complaintTypeId: this.newComplaint.complaintTypeId,
        description: this.newComplaint.description,
        priority: this.newComplaint.priority
      };

      this.complaintService.createComplaint(payload).subscribe({
        next: (res) => {
          if (res.success) {
            alert('Complaint submitted successfully!');
            
            // Trigger WebSocket Notifications for Assigned Admins/Owners
            if (res.data && res.data.assignedUsernames) {
              res.data.assignedUsernames.forEach((receiver: string) => {
                this.notificationService.sendManualNotification({
                  clientId: res.data.clientId,
                  receiverId: receiver.toLowerCase(), // Normalize back to lowercase as backend logs show it
                  title: 'New Complaint Raised',
                  message: `New complaint #${res.data.complaintNumber} raised by ${res.data.raisedByUsername} for room ${res.data.roomNumber}`,
                  type: 'info'
                }).subscribe();
              });
            }

            this.loadMyComplaints();
            this.showComplaintsList();
          }
          this.isSubmitting = false;
        },
        error: (err) => {
          console.error('Submission error:', err);
          alert('Failed to submit complaint. Please try again.');
          this.isSubmitting = false;
        }
      });

    } catch (error) {
      console.error('Error during submission:', error);
      alert('An error occurred. Please check your connection.');
      this.isSubmitting = false;
    }
  }

  isFormValid(): boolean {
    return !!(
      this.newComplaint.complaintTypeId &&
      this.newComplaint.priority &&
      this.newComplaint.description
    );
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (file.size > 10 * 1024 * 1024) {
        alert('File size should not exceed 10MB');
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert('Please select a valid image file');
        return;
      }

      this.newComplaint.imageFile = file;
      this.newComplaint.imageName = file.name;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.newComplaint.imagePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage(): void {
    this.newComplaint.imageFile = undefined;
    this.newComplaint.imagePreview = undefined;
    this.newComplaint.imageName = undefined;

    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  async downloadImage(attachmentName?: string): Promise<void> {
    const fileName = attachmentName || (this.selectedComplaint?.attachmentNames && this.selectedComplaint.attachmentNames[0]);
    if (!fileName) return;

    this.isLoading = true;
    try {
      const res = await firstValueFrom(this.fileService.downloadFile(fileName));
      if (res.success && res.data && res.data.content) {
        this.fileService.triggerDownloadFromBase64Blob(res.data.content, res.data.fileName || fileName);
      }
    } catch (err) {
      console.error('Image download error:', err);
    } finally {
      this.isLoading = false;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0 || !bytes) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  checkDeviceType(): void {
    this.isMobileOrTablet = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  }

  async checkCameraAvailability(): Promise<void> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.isCameraAvailable = devices.some(device => device.kind === 'videoinput');
    } catch (error) {
      console.error('Error checking camera availability:', error);
      this.isCameraAvailable = false;
    }
  }

  async openCamera(): Promise<void> {
    try {
      const constraints = {
        video: {
          facingMode: this.facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      };

      this.currentStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.showCameraPreview = true;

      setTimeout(() => {
        const videoElement = document.getElementById('cameraPreview') as HTMLVideoElement;
        if (videoElement && this.currentStream) {
          videoElement.srcObject = this.currentStream;
        }
      }, 100);
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Unable to access camera. Please check permissions.');
    }
  }

  stopCamera(): void {
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => track.stop());
      this.currentStream = null;
    }
    this.showCameraPreview = false;
  }

  async switchCamera(): Promise<void> {
    this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
    this.stopCamera();
    await this.openCamera();
  }

  captureImage(): void {
    const videoElement = document.getElementById('cameraPreview') as HTMLVideoElement;
    if (!videoElement) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;

    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(videoElement, 0, 0);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
          this.newComplaint.imageFile = file;
          this.newComplaint.imageName = file.name;
          this.newComplaint.imagePreview = canvas.toDataURL('image/jpeg');

          this.stopCamera();
        }
      }, 'image/jpeg', 0.9);
    }
  }

  onNativeCameraCapture(event: Event): void {
    this.onFileSelected(event);
  }

  getStatusClass(status: string): string {
    const classes: any = {
      'OPEN': 'status-pending',
      'IN_PROGRESS': 'status-progress',
      'CLOSED': 'status-resolved',
      'ON_HOLD': 'status-rejected'
    };
    return classes[status] || 'status-pending';
  }

  getStatusIcon(status: string): string {
    const icons: any = {
      'OPEN': 'bi-clock-history',
      'IN_PROGRESS': 'bi-arrow-repeat',
      'CLOSED': 'bi-check-circle',
      'ON_HOLD': 'bi-pause-circle'
    };
    return icons[status] || 'bi-circle';
  }

  getPriorityClass(priority: string): string {
    const classes: any = {
      'LOW': 'priority-low',
      'MEDIUM': 'priority-medium',
      'HIGH': 'priority-high'
    };
    return classes[priority] || 'priority-low';
  }

  getCategoryIcon(category: string): string {
    const icons: any = {
      'Electrical': 'bi-lightning-charge',
      'Plumbing': 'bi-droplet',
      'Furniture': 'bi-house-door',
      'Appliances': 'bi-tv',
      'Cleaning': 'bi-stars',
      'Maintenance': 'bi-tools',
      'Security': 'bi-shield-check',
      'Wi-Fi': 'bi-wifi',
      'WiFi': 'bi-wifi',
      'Mess': 'bi-egg-fried',
      'Others': 'bi-three-dots'
    };
    return icons[category] || 'bi-circle';
  }

  formatDate(date: string | Date | undefined): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getDaysSince(date: string | Date | undefined): number {
    if (!date) return 0;
    const diff = new Date().getTime() - new Date(date).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  refreshComplaints(): void {
    this.loadMyComplaints();
  }

  trackById(index: number, item: Complaint): string {
    return item.id || index.toString();
  }

  get hasImage(): boolean {
    return !!(this.newComplaint.imageFile || this.newComplaint.imagePreview);
  }
}
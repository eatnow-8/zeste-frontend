import { Component, Inject, HostListener, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { FileService } from '../../../shared/services/file.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ClientOnboardingService } from '../../../core/outlet-onboarding/services/client-onboarding.service';
import { OtpDialogComponent } from '../../../core/outlet-onboarding/otp-dialog/otp-dialog.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';

@Component({
  selector: 'app-tenant-management-modal',
  templateUrl: './tenant-management-modal.component.html',
  styleUrls: ['./tenant-management-modal.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatNativeDateModule,
    MatDatepickerModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatProgressSpinnerModule
  ]
})
export class TenantManagementModalComponent implements OnInit {
  tenant: any = {
    fullName: '',
    email: '',
    phone: '',
    roomTypeId: '',
    roomNumber: '',
    bedNumber: '',
    roomId: '',
    bedId: '',
    checkInDate: new Date(),
    status: '',
    rentAmount: null,
    securityDeposit: null,
    emergencyContact: '',
    occupation: '',
    idProofType: '',
    idProofFile: null,
    idProofFileName: '', // To store uploaded filename
    address: '',
    stayType: '',
    veg: true,
    paymentMode: '',
    paymentDueDate: null
  };

  roomTypes: any[] = [];
  rooms: any[] = [];
  beds: any[] = [];
  filteredBeds: any[] = [];
  selectedRoom: any = null;

  // Screen detection
  isMobileOrTablet: boolean = false;
  private readonly TABLET_BREAKPOINT = 1024;

  // Camera related
  showCameraPreview: boolean = false;
  videoStream: MediaStream | null = null;
  capturedImageUrl: string | null = null;
  isUploading: boolean = false;
  isEmailVerified: boolean = false;
  verifyingEmail: boolean = false;
  saving = false;

  constructor(
    public dialogRef: MatDialogRef<TenantManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private roomTypeService: RoomTypeService,
    private roomService: RoomService,
    private bedsService: BedsService,
    private apiService: ApiService,
    private fileService: FileService,
    private clientOnboardingService: ClientOnboardingService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {
    if (data?.tenant) {
      this.tenant = { ...data.tenant };
      if (this.tenant.id) {
        this.isEmailVerified = true; // Assume verified if editing
      }
    }
  }

  verifyEmail() {
    const email = this.tenant.email;
    if (!email || !this.validateEmail(email)) {
      this.snackBar.open('Please enter a valid email address first', 'Close', {
        duration: 3000,
        panelClass: ['warning-snackbar']
      });
      return;
    }

    this.verifyingEmail = true;
    this.clientOnboardingService.sendOtp(email, 'EMAIL_VERIFY').subscribe({
      next: (res) => {
        this.verifyingEmail = false;
        if (res.success) {
          const dialogRef = this.dialog.open(OtpDialogComponent, {
            width: '450px',
            disableClose: true,
            data: { email: email, purpose: 'EMAIL_VERIFY' }
          });

          dialogRef.afterClosed().subscribe((verified: any) => {
            if (verified) {
              this.isEmailVerified = true;
              this.snackBar.open('Email verified successfully!', 'Close', {
                duration: 3000,
                panelClass: ['success-snackbar']
              });
            }
          });
        } else {
          this.snackBar.open(res.message || 'Failed to send OTP', 'Close', {
            duration: 3000,
            panelClass: ['error-snackbar']
          });
        }
      },
      error: (err: any) => {
        this.verifyingEmail = false;
        this.snackBar.open(err.message || 'Failed to send OTP', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  private validateEmail(email: string): boolean {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  }

  ngOnInit(): void {
    this.checkScreenSize();
    this.loadInitialData(); // Changed to loadInitialData
  }

  loadInitialData(): void {
    this.loadRoomTypes();
    if (this.data?.tenant) {
      if (this.tenant.roomTypeId) {
        this.fetchRoomsByRoomType(this.tenant.roomTypeId);
      }
      if (this.tenant.roomId) {
        this.fetchBedsByRoom(this.tenant.roomId);
      }
    }
  }

  loadRoomTypes(): void {
    this.roomTypeService.getAllRoomTypes(0, 100).subscribe({
      next: (res) => {
        if (res.success) {
          this.roomTypes = res.data.records || [];
        }
      }
    });
  }

  onRoomTypeChange(roomTypeId: string): void {
    this.tenant.roomNumber = '';
    this.tenant.roomId = '';
    this.tenant.bedNumber = '';
    this.tenant.bedId = '';
    this.rooms = [];
    this.filteredBeds = [];
    this.selectedRoom = null;

    if (roomTypeId) {
      this.fetchRoomsByRoomType(roomTypeId);
    }
  }

  fetchRoomsByRoomType(roomTypeId: string): void {
    this.roomService.searchRooms({ roomTypeName: '', page: 0, size: 100 }).subscribe({
      next: (res) => {
        if (res.success) {
          // Filter rooms by roomTypeId on client side if API doesn't support direct filtering by ID
          // Most searchRooms APIs support filters in requestObject
          // Let's assume it supports it or we filter manually for now
          this.rooms = (res.data.records || []).filter((r: any) => r.roomTypeId === roomTypeId);

          if (this.tenant.roomId) {
            this.selectedRoom = this.rooms.find(r => r.id === this.tenant.roomId);
          }
        }
      }
    });
  }

  onRoomChange(roomId: string): void {
    this.selectedRoom = this.rooms.find(r => r.id === roomId);
    if (this.selectedRoom) {
      this.tenant.roomNumber = this.selectedRoom.roomNumber;
      this.tenant.roomId = this.selectedRoom.id;
      this.calculateRentAndDeposit();
      this.calculateDueDate();

      // Reset bed selection when room changes
      this.tenant.bedNumber = '';
      this.tenant.bedId = '';
      this.filteredBeds = [];

      this.fetchBedsByRoom(roomId);
    }
  }

  fetchBedsByRoom(roomId: string): void {
    this.bedsService.searchBeds({ roomId, page: 0, size: 100 }).subscribe({
      next: (res) => {
        if (res.success) {
          this.beds = res.data.records || [];
          this.filterAvailableBeds();
        }
      }
    });
  }

  filterAvailableBeds(): void {
    this.filteredBeds = this.beds.filter(b => b.status === 'AVAILABLE');

    // If we are editing, current bed might be marked as occupied but should be visible
    if (this.data?.tenant?.bedId) {
      const currentBed = this.beds.find(b => b.id === this.data.tenant.bedId);
      if (currentBed && !this.filteredBeds.find(b => b.id === currentBed.id)) {
        this.filteredBeds.push(currentBed);
      }
    }
  }

  loadRoomsAndBeds(): void {
    // This method is now legacy, using individual fetch methods
  }

  onCheckInDateChange(): void {
    this.calculateDueDate();
  }

  onBedChange(bedId: string): void {
    const selectedBed = this.beds.find(b => b.id === bedId);
    if (selectedBed) {
      this.tenant.bedNumber = selectedBed.bedNumber;
      this.tenant.bedId = selectedBed.id;
    }
  }

  onStayTypeChange(): void {
    this.calculateRentAndDeposit();
    this.calculateDueDate();
  }

  private calculateDueDate(): void {
    if (!this.tenant.checkInDate) return;

    const checkIn = new Date(this.tenant.checkInDate);
    let dueDate = new Date(checkIn);

    if (this.tenant.stayType === 'MONTHLY') {
      // Set to same day next month
      dueDate.setMonth(checkIn.getMonth() + 1);
    } else {
      // For daily, usually pay at check-in or same day
      dueDate = new Date(checkIn);
    }

    this.tenant.paymentDueDate = dueDate;
  }

  private calculateRentAndDeposit(): void {
    if (!this.selectedRoom) return;

    // Patch Security Deposit (usually fixed)
    this.tenant.securityDeposit = this.selectedRoom.securityDeposit;

    // Calculate Rent based on Stay Type
    if (this.tenant.stayType === 'MONTHLY') {
      this.tenant.rentAmount = this.selectedRoom.monthlyRent;
    } else if (this.tenant.stayType === 'DAILY') {
      // Assuming daily rent is monthly / 30 if not specified
      const dailyRent = this.selectedRoom.monthlyRent / 30;
      this.tenant.rentAmount = Math.round(dailyRent);
    }
  }

  private filterBedsByRoom(roomNumber: string): void {
    // legacy method
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    this.isMobileOrTablet = window.innerWidth <= this.TABLET_BREAKPOINT;
  }

  onCancel(): void {
    this.stopCamera();
    this.dialogRef.close();
  }

  async onSave(): Promise<void> {
    this.isUploading = true;

    try {
      // Step 1: Upload File if exists
      if (this.tenant.idProofFile) {
        const uploadRes = await this.fileService.uploadFiles([this.tenant.idProofFile]).toPromise();
        if (uploadRes.success && uploadRes.data && uploadRes.data.length > 0) {
          this.tenant.idProofFileName = uploadRes.data[0];
        }
      }

      const result: any = {
        fullName: this.tenant.fullName,
        email: this.tenant.email,
        phone: this.tenant.phone,
        occupation: this.tenant.occupation,
        emergencyContact: this.tenant.emergencyContact,
        address: this.tenant.address,
        idProofType: this.tenant.idProofType,
        veg: this.tenant.veg,
        stayType: this.tenant.stayType,
        roomTypeId: this.tenant.roomTypeId,
        roomId: this.tenant.roomId,
        bedId: this.tenant.bedId,
        paymentMode: this.tenant.paymentMode,
        paymentDueDate: this.formatDate(this.tenant.paymentDueDate),
        checkInDate: this.formatDate(this.tenant.checkInDate)
      };

      if (this.tenant.id) {
        result.id = this.tenant.id;
      }

      this.stopCamera();
      this.dialogRef.close(result);
    } catch (error) {
      console.error('Save error:', error);
      alert('Failed to save tenant. Please check your connection.');
    } finally {
      this.isUploading = false;
    }
  }

  private formatDate(date: any): string | null {
    if (!date) return null;
    const d = new Date(date);
    const month = '' + (d.getMonth() + 1);
    const day = '' + d.getDate();
    const year = d.getFullYear();

    return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  }

  onIdProofTypeChange(): void {
    this.tenant.idProofFile = null;
    this.capturedImageUrl = null;
    this.stopCamera();
  }

  // ===== File Upload Methods =====
  onIdFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file && file.size <= 5 * 1024 * 1024) {
      this.tenant.idProofFile = file;
      this.capturedImageUrl = null;

      // Create preview for images
      if (file.type.startsWith('image/')) {
        this.createImagePreview(file);
      }
    } else if (file) {
      alert('File size must be under 5MB');
    }
    // Reset input
    event.target.value = '';
  }

  private createImagePreview(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.capturedImageUrl = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  removeIdProof(): void {
    this.tenant.idProofFile = null;
    this.capturedImageUrl = null;
    this.stopCamera();
  }

  async downloadFile(): Promise<void> {
    if (this.tenant.idProofFileName) {
      // Step 2: Server Download (New Flow)
      this.isUploading = true;
      try {
        const res = await this.fileService.downloadFile(this.tenant.idProofFileName).toPromise();
        if (res.success && res.data && res.data.content) {
          this.fileService.triggerDownloadFromBase64Blob(res.data.content, res.data.fileName || this.tenant.idProofFileName);
        }
      } catch (error) {
        console.error('Download error:', error);
      } finally {
        this.isUploading = false;
      }
    } else if (this.capturedImageUrl && !this.tenant.idProofFile) {
      // Local Download for captured images not yet uploaded
      const a = document.createElement('a');
      a.href = this.capturedImageUrl;
      a.download = `${this.tenant.idProofType?.replace(/\s/g, '_')}_capture.jpg`;
      a.click();
    } else if (this.tenant.idProofFile) {
      // Local Download for browse files not yet uploaded
      const url = URL.createObjectURL(this.tenant.idProofFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = this.tenant.idProofFile.name;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // ===== Camera Capture Methods =====
  async openCamera(): Promise<void> {
    try {
      this.showCameraPreview = true;
      this.videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment', // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });

      // Wait for DOM to update
      setTimeout(() => {
        const video = document.getElementById('cameraPreview') as HTMLVideoElement;
        if (video) {
          video.srcObject = this.videoStream;
          video.play();
        }
      }, 100);
    } catch (error) {
      console.error('Camera access denied:', error);
      alert('Unable to access camera. Please check permissions.');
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

      const fileName = `${this.tenant.idProofType?.replace(/\s/g, '_') || 'id'}_capture_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });

      const imageUrl = canvas.toDataURL('image/jpeg', 0.9);

      this.tenant.idProofFile = file;
      this.capturedImageUrl = imageUrl;

      // Hide camera after setting preview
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
    // Toggle between front and back camera
    setTimeout(() => this.openCamera(), 300);
  }

  // Native camera capture (fallback for devices that don't support MediaDevices)
  onNativeCameraCapture(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (file.size <= 5 * 1024 * 1024) {
        this.tenant.idProofFile = file;
        this.createImagePreview(file);
      } else {
        alert('File size must be under 5MB');
      }
    }
    event.target.value = '';
  }

  // Check if camera is available
  get isCameraAvailable(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
}


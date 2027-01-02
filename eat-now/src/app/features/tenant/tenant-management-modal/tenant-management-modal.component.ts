import { toDate, toIsoDate } from '../../../shared/utils/form-panel';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, HostListener, OnInit, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { TenantService } from '../../../shared/services/tenant.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { RoomTypeService } from '../../../shared/services/room-type.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FileService } from '../../../shared/services/file.service';
import { ApiService } from '../../../common-library/services/api.service';
import { ClientOnboardingService } from '../../../core/outlet-onboarding/services/client-onboarding.service';
import { OtpDialogComponent } from '../../../core/outlet-onboarding/otp-dialog/otp-dialog.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';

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

import { trackRow } from '../../../common-library/utils/track-by';
import { dailyRent } from '../../../common-library/utils/rent';
@Component({
  selector: 'app-tenant-management-modal',
  templateUrl: './tenant-management-modal.component.html',
  styleUrls: ['./tenant-management-modal.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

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
    idProofFileName: '',
    address: '',
    stayType: '',
    veg: true,
    gender: '',
    paymentMode: '',
    paymentDueDate: null,
    emergencyContactName: '',
    emergencyContactRelation: '',
    idProofNumber: '',
    workplace: '',
    vehicleNumber: '',
    nationality: '',
    agreementSigned: false,
    noticePeriodDays: 30,
    lockInMonths: 0
  };

  roomTypes: any[] = [];
  rooms: any[] = [];
  beds: any[] = [];
  filteredBeds: any[] = [];
  selectedRoom: any = null;

  isMobileOrTablet: boolean = false;
  private readonly TABLET_BREAKPOINT = 1024;

  showCameraPreview: boolean = false;
  videoStream: MediaStream | null = null;
  capturedImageUrl: string | null = null;
  isUploading: boolean = false;
  isEmailVerified: boolean = false;
  verifyingEmail: boolean = false;
  saving = false;
  readonly earliestCheckIn = new Date(2000, 0, 1);
  /** The saved ID proof shown inside the form (View), before anyone downloads it. */
  savedPreview: { url: SafeResourceUrl; raw: string; pdf: boolean } | null = null;
  /** Remove pressed on the saved ID proof: saving then clears it on the tenant. */
  removedSavedId = false;
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    public dialogRef: MatDialogRef<TenantManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private roomTypeService: RoomTypeService,
    private roomService: RoomService,
    private bedsService: BedsService,
    private apiService: ApiService,
    private fileService: FileService,
    private clientOnboardingService: ClientOnboardingService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    private tenantService: TenantService
  ) {
    if (data?.tenant) {
      this.tenant = { ...this.tenant, ...data.tenant };
      if (this.tenant.id) {
        this.isEmailVerified = true;
      }
    }
  }

  verifyEmail() {
    const email = this.tenant.email;
    if (!email || !this.validateEmail(email)) {
      this.snackBar.open('Please enter a valid email address first', 'Close', { duration: 3000 });
      return;
    }

    this.verifyingEmail = true;
    this.cdr.markForCheck();
    this.clientOnboardingService.sendOtp(email, 'EMAIL_VERIFY').subscribe({
      next: (res) => {
        this.verifyingEmail = false;
        if (res.success) {
          const dialogRef = this.dialog.open(OtpDialogComponent, {
            width: '450px',
            disableClose: true,
            data: { email: email, purpose: 'EMAIL_VERIFY' }
          });

          dialogRef.afterClosed().subscribe((result: any) => {
            if (result?.verified) {
              this.isEmailVerified = true;
              this.snackBar.open(result.message || 'Email verified successfully!', 'Close', { duration: 3000 });
            }
            this.cdr.detectChanges();
          });
        } else {
          this.snackBar.open(res.message || 'Failed to send OTP', 'Close', { duration: 3000 });
        }
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.verifyingEmail = false;
        this.snackBar.open(err.message || 'Failed to send OTP', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  private validateEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  ngOnInit(): void {
    this.checkScreenSize();
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.loadRoomTypes();
    if (this.data?.tenant) {
      if (this.tenant.roomTypeId) this.fetchRoomsByRoomType(this.tenant.roomTypeId);
      if (this.tenant.roomId) this.fetchBedsByRoom(this.tenant.roomId);
    }
  }

  loadRoomTypes(): void {
    this.roomTypeService.getAllRoomTypesForDropdown().subscribe({
      next: (res) => {
        if (res.success) {
          this.roomTypes = res.data.records || [];
          this.cdr.markForCheck();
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
    if (roomTypeId) this.fetchRoomsByRoomType(roomTypeId);
  }

  fetchRoomsByRoomType(roomTypeId: string): void {
    this.roomService.searchRooms({ roomTypeName: '', page: 0, size: 100 }).subscribe({
      next: (res) => {
        if (res.success) {
          // Rooms under maintenance take nobody new (the resident's own room stays listed when editing).
          const closed = ['MAINTENANCE', 'UNDER_MAINTENANCE', 'BLOCKED', 'INACTIVE'];
          this.rooms = (res.data.records || []).filter((r: any) => r.roomTypeId === roomTypeId &&
            (!closed.includes(String(r.status).toUpperCase()) || r.id === this.data?.tenant?.roomId));
          if (this.tenant.roomId) {
            this.selectedRoom = this.rooms.find((r: any) => r.id === this.tenant.roomId);
            if (!this.tenant.id) this.calculateRentAndDeposit(); // opened from a free bed: show the room's rent
          }
          this.cdr.markForCheck();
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
          this.cdr.markForCheck();
        }
      }
    });
  }

  filterAvailableBeds(): void {
    this.filteredBeds = this.beds.filter(b => b.status === 'AVAILABLE');
    if (this.data?.tenant?.bedId) {
      const currentBed = this.beds.find(b => b.id === this.data.tenant.bedId);
      if (currentBed && !this.filteredBeds.find(b => b.id === currentBed.id)) {
        this.filteredBeds.push(currentBed);
      }
    }
  }

  loadRoomsAndBeds(): void {}

  onCheckInDateChange(): void {
    if (this.tenant.stayType === 'DAILY') this.calculateRentAndDeposit(); // daily rent depends on the days of the check-in month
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
      dueDate.setMonth(checkIn.getMonth() + 1);
    }
    this.tenant.paymentDueDate = dueDate;
  }

  private calculateRentAndDeposit(): void {
    if (!this.selectedRoom) return;
    this.tenant.securityDeposit = this.selectedRoom.securityDeposit;
    if (this.tenant.stayType === 'MONTHLY') {
      this.tenant.rentAmount = this.selectedRoom.monthlyRent;
    } else if (this.tenant.stayType === 'DAILY') {
      this.tenant.rentAmount = dailyRent(this.selectedRoom.monthlyRent, this.tenant.checkInDate);
    }
  }

  private filterBedsByRoom(_roomNumber: string): void {}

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

  /** Why the emergency number cannot be used, or '' when it can. */
  get emergencyContactProblem(): string {
    const last10 = (v: string) => (v || '').replace(/\D/g, '').slice(-10);
    const contact = last10(this.tenant.emergencyContact);
    if (contact.length < 10) return '';
    if (/^(\d)\1+$/.test(contact)) return 'Enter a real phone number';
    return contact === last10(this.tenant.phone) ? "Cannot be the tenant's own number" : '';
  }

  async onSave(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    this.isUploading = true;
    this.cdr.markForCheck();

    try {
      // Upload a newly picked / captured ID first, then save its key as idProofPath. With no new file the
      // field is left out, so an ID already on file is kept.
      let idProofPath: string | undefined;
      if (this.tenant.idProofFile) {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.tenant.idProofFile]));
        if (!uploadRes?.success || !uploadRes.data?.length) {
          this.apiService.openSnackBar(uploadRes?.message || 'Could not upload the ID proof. Try again.', 'ERROR');
          return;
        }
        idProofPath = uploadRes.data[0];
      }

      const result: any = {
        nationality: this.tenant.nationality,
        ...(idProofPath ? { idProofPath } : this.removedSavedId ? { idProofPath: '' } : {}),
        fullName: this.tenant.fullName,
        email: this.tenant.email,
        phone: this.tenant.phone,
        occupation: this.tenant.occupation,
        emergencyContact: this.tenant.emergencyContact,
        address: this.tenant.address,
        idProofType: this.tenant.idProofType,
        veg: this.tenant.veg,
        ...(this.tenant.gender ? { gender: this.tenant.gender } : {}),
        stayType: this.tenant.stayType,
        roomTypeId: this.tenant.roomTypeId,
        roomId: this.tenant.roomId,
        bedId: this.tenant.bedId,
        paymentMode: this.tenant.paymentMode,
        paymentDueDate: this.formatDate(this.tenant.paymentDueDate),
        // Fixed once onboarded (the server refuses a change), so an edit does not send it.
        checkInDate: this.tenant.id ? undefined : this.formatDate(this.tenant.checkInDate),
        emergencyContactName: this.tenant.emergencyContactName,
        emergencyContactRelation: this.tenant.emergencyContactRelation,
        idProofNumber: this.tenant.idProofNumber,
        workplace: this.tenant.workplace,
        vehicleNumber: this.tenant.vehicleNumber,
        agreementSigned: !!this.tenant.agreementSigned,
        noticePeriodDays: Number(this.tenant.noticePeriodDays) || 0,
        lockInMonths: Number(this.tenant.lockInMonths) || 0
      };

      if (this.tenant.id) {
        result.id = this.tenant.id;
        result.status = String(this.tenant.status || 'Active').toUpperCase();
      }

      // The form stays open until the server answers, so nothing is lost and nobody saves twice.
      const res = await firstValueFrom(result.id
        ? this.tenantService.updateTenant(result)
        : this.tenantService.createTenant(result));
      if (!res?.success) return; // the server's reason is already on screen
      this.stopCamera();
      this.snackBar.open(result.id ? 'Tenant updated successfully' : 'Tenant onboarded successfully', 'Close', { duration: 3000 });
      this.dialogRef.close(true);
    } catch (error) {
      console.error('Save error:', error); // the reason was already shown by the API layer
    } finally {
      this.saving = false;
      this.isUploading = false;
      this.cdr.markForCheck();
    }
  }

  get isForeignNational(): boolean {
    const nationality = (this.tenant.nationality || '').trim();
    return !!nationality && !/^(india|indian)$/i.test(nationality);
  }

  private formatDate(date: any): string | null {
    if (!date) return null;
    const d = new Date(date);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')
    ].join('-');
  }

  onIdProofTypeChange(): void {
    this.tenant.idProofFile = null;
    this.capturedImageUrl = null;
    this.stopCamera();
  }

  /** Refuse at once what the server would refuse after the click. */
  private acceptIdFile(file: File): boolean {
    const problem = !/\.(pdf|jpe?g|png)$/i.test(file.name) ? 'Only PDF, JPG or PNG files can be used'
      : file.size === 0 ? 'This file is empty'
      : file.size > 5 * 1024 * 1024 ? 'File size must be under 5MB' : '';
    if (problem) this.apiService.openSnackBar(problem, 'WARN');
    return !problem;
  }

  onIdFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file && this.acceptIdFile(file)) {
      this.tenant.idProofFile = file;
      this.capturedImageUrl = null;
      if (file.type.startsWith('image/')) {
        this.createImagePreview(file);
      }
    }
    event.target.value = '';
  }

  private createImagePreview(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.capturedImageUrl = e.target.result;
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
  }

  removeIdProof(): void {
    this.tenant.idProofFile = null;
    this.capturedImageUrl = null;
    this.stopCamera();
  }

  /** A saved ID proof that is still kept (no new file picked, not removed). */
  get hasSavedFile(): boolean {
    return !!this.tenant.idProofPath && !this.removedSavedId && !this.tenant.idProofFile && !this.capturedImageUrl;
  }

  /** "tenants/<client>/<uuid>_aadhar.pdf" → "aadhar.pdf". */
  get savedFileName(): string {
    const name = (this.tenant.idProofPath || '').split('/').pop() || '';
    return name.replace(/^[0-9a-f-]{36}_/i, '') || 'ID proof';
  }

  removeSavedFile(): void {
    this.closePreview();
    this.removedSavedId = true;
  }

  async viewSavedFile(): Promise<void> {
    if (this.savedPreview) { this.closePreview(); return; }
    const stored = this.tenant.idProofPath || this.tenant.idProofFileName;
    if (!stored) return;
    this.isUploading = true;
    try {
      const res = await firstValueFrom(this.fileService.downloadFile(stored));
      const content = res?.success && res.data?.content;
      if (!content) { this.snackBar.open(res?.message || 'Could not open the file', 'Close', { duration: 3000 }); return; }
      const ext = (stored.split('.').pop() || '').toLowerCase();
      const pdf = ext === 'pdf';
      const type = pdf ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext || 'jpeg'}`;
      const raw = URL.createObjectURL(new Blob([Uint8Array.from(atob(content), c => c.charCodeAt(0))], { type }));
      // Blob URL of a file the server accepted only as JPEG/PNG/WebP/PDF; an iframe needs it marked as trusted.
      // security-ok: blob URL of a JPEG/PNG/WebP/PDF the server already validated
      this.savedPreview = { raw, pdf, url: this.sanitizer.bypassSecurityTrustResourceUrl(raw) };
      this.destroyRef.onDestroy(() => this.closePreview());
    } catch {
      this.snackBar.open('Could not open the file', 'Close', { duration: 3000 });
    } finally {
      this.isUploading = false;
      this.cdr.markForCheck();
    }
  }

  closePreview(): void {
    if (this.savedPreview) URL.revokeObjectURL(this.savedPreview.raw);
    this.savedPreview = null;
    this.cdr.markForCheck();
  }

  async downloadFile(): Promise<void> {
    const stored = this.tenant.idProofPath || this.tenant.idProofFileName;
    if (stored && !this.tenant.idProofFile) {
      this.isUploading = true;
      try {
        const res = await firstValueFrom(this.fileService.downloadFile(stored));
        if (res.success && res.data && res.data.content) {
          this.fileService.triggerDownloadFromBase64Blob(res.data.content, this.savedFileName);
        }
      } catch (error) {
        console.error('Download error:', error);
      } finally {
        this.isUploading = false;
        this.cdr.markForCheck();
      }
    } else if (this.capturedImageUrl && !this.tenant.idProofFile) {
      const a = document.createElement('a');
      a.href = this.capturedImageUrl;
      a.download = `${this.tenant.idProofType?.replace(/\s/g, '_')}_capture.jpg`;
      a.click();
    } else if (this.tenant.idProofFile) {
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
      const fileName = `${this.tenant.idProofType?.replace(/\s/g, '_') || 'id'}_capture_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      const imageUrl = canvas.toDataURL('image/jpeg', 0.9);

      this.tenant.idProofFile = file;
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
    if (file && this.acceptIdFile(file)) {
      this.tenant.idProofFile = file;
      this.createImagePreview(file);
    }
    event.target.value = '';
  }

  get isCameraAvailable(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
}

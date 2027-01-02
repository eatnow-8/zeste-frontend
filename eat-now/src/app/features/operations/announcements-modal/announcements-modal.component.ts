import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { FormArray, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  Announcement,
  AnnouncementAudienceType,
  AnnouncementChannel,
  AnnouncementPriority,
  Floor,
  Room,
  ScheduledSend
} from '../../../common-library/model';
import { AnnouncementsService, UpdateAnnouncementRequest } from '../../../shared/services/announcements.service';
import { RoomService } from '../../../shared/services/room.service';
import { FloorService } from '../../../shared/services/floor.service';

export interface DialogData {
  announcement: Announcement;
}

@Component({
  selector: 'app-announcements-modal',
  templateUrl: './announcements-modal.component.html',
  styleUrl: './announcements-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnnouncementsModalComponent implements OnInit {
  announcementForm!: FormGroup;
  readonly today = new Date(new Date().setHours(0, 0, 0, 0));
  announcement!: Announcement;
  isLoading: boolean = false;

  /**
   * Audience/channels/push/scheduled date & time can only change while the announcement is
   * still SCHEDULED and none of its scheduled sends have fired yet.
   */
  get canEditDispatchSettings(): boolean {
    if (this.announcement.status !== 'SCHEDULED') return false;
    return !(this.announcement.scheduledSends || []).some(s => s.status && s.status !== 'PENDING');
  }

  get hasScheduledSends(): boolean {
    return !!this.announcement.scheduledSends?.length;
  }

  get scheduledSendsArray(): FormArray {
    return this.announcementForm.get('scheduledSends') as FormArray;
  }

  rooms: Room[] = [];
  floors: Floor[] = [];

  scheduleHours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  scheduleMinutes = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

  priorities = [
    { value: 'NORMAL' as AnnouncementPriority, label: 'Normal' },
    { value: 'URGENT' as AnnouncementPriority, label: 'Urgent' }
  ];

  audiences = [
    { value: 'ALL_TENANTS' as AnnouncementAudienceType, label: 'All Tenants', icon: 'bi-people' },
    { value: 'SPECIFIC_ROOMS' as AnnouncementAudienceType, label: 'Specific Rooms', icon: 'bi-door-open' },
    { value: 'SPECIFIC_FLOORS' as AnnouncementAudienceType, label: 'Specific Floors', icon: 'bi-building' },
    { value: 'NEW_TENANTS_ONLY' as AnnouncementAudienceType, label: 'New Tenants Only', icon: 'bi-person-plus' }
  ];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AnnouncementsModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DialogData,
    private announcementService: AnnouncementsService,
    private roomService: RoomService,
    private floorService: FloorService,
    private cdr: ChangeDetectorRef,
    private snackBar: MatSnackBar
  ) {
    this.announcement = data.announcement;
  }

  ngOnInit(): void {
    this.initForm();
    this.loadRoomsAndFloors();
    this.populateForm(this.announcement);
  }

  initForm(): void {
    this.announcementForm = this.fb.group({
      title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
      message: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(1000)]],
      priority: ['NORMAL', Validators.required],
      audienceType: ['ALL_TENANTS', Validators.required],
      audienceRoomIds: [[]],
      audienceFloorIds: [[]],
      channelEmail: [false],
      channelSms: [false],
      channelWhatsapp: [false],
      pushEnabled: [true],
      scheduledSends: this.fb.array([])
    });

    this.announcementForm.get('audienceType')?.valueChanges.subscribe(value => {
      this.onAudienceTypeChange(value);
    });
  }

  loadRoomsAndFloors(): void {
    this.roomService.getRooms(0, 500).subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.rooms = res.data.records;
          this.cdr.markForCheck();
        }
      }
    });
    this.floorService.getAllFloorsForDropdown().subscribe({
      next: (res: any) => {
        if (res.success && res.data?.records) {
          this.floors = res.data.records;
          this.cdr.markForCheck();
        }
      }
    });
  }

  populateForm(announcement: Announcement): void {
    this.announcementForm.patchValue({
      title: announcement.title,
      message: announcement.message,
      priority: announcement.priority,
      audienceType: announcement.audienceType,
      audienceRoomIds: announcement.audienceRoomIds || [],
      audienceFloorIds: announcement.audienceFloorIds || [],
      channelEmail: (announcement.channels || []).includes('EMAIL'),
      channelSms: (announcement.channels || []).includes('SMS'),
      channelWhatsapp: (announcement.channels || []).includes('WHATSAPP'),
      // older records carry Push only in the channel list
      pushEnabled: announcement.pushEnabled || (announcement.channels || []).includes('PUSH_NOTIFICATION')
    });

    const sendsArray = this.fb.array((announcement.scheduledSends || []).map(s => this.createScheduleGroup(s)));
    this.announcementForm.setControl('scheduledSends', sendsArray);

    if (!this.canEditDispatchSettings) {
      ['audienceType', 'audienceRoomIds', 'audienceFloorIds', 'channelEmail', 'channelSms', 'channelWhatsapp', 'pushEnabled']
        .forEach(key => this.announcementForm.get(key)?.disable());
      this.scheduledSendsArray.disable();
    }
  }

  private createScheduleGroup(send: ScheduledSend): FormGroup {
    const { date, hour, minute } = this.parseIsoLocal(send.scheduledAt);
    return this.fb.group({
      scheduleId: [send.scheduleId || null],
      status: [send.status || 'PENDING'],
      date: [date, Validators.required],
      hour: [hour, Validators.required],
      minute: [minute, Validators.required]
    });
  }

  private parseIsoLocal(value: string): { date: Date; hour: string; minute: string } {
    const d = new Date(value);
    return {
      date: d,
      hour: String(d.getHours()).padStart(2, '0'),
      minute: String(d.getMinutes()).padStart(2, '0')
    };
  }

  private toIsoLocal(date: Date, hour: string, minute: string): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}T${hour}:${minute}:00`;
  }

  onAudienceTypeChange(value: AnnouncementAudienceType): void {
    if (value !== 'SPECIFIC_ROOMS') {
      this.announcementForm.get('audienceRoomIds')?.setValue([]);
    }
    if (value !== 'SPECIFIC_FLOORS') {
      this.announcementForm.get('audienceFloorIds')?.setValue([]);
    }
  }

  onSubmit(): void {
    if (this.announcementForm.invalid) {
      this.announcementForm.markAllAsTouched();
      this.snackBar.open('Please fix the highlighted fields before updating.', 'Close', {
        duration: 3000,
        horizontalPosition: 'end',
        verticalPosition: 'top',
        panelClass: 'snackbar-error'
      });
      this.cdr.markForCheck();
      return;
    }

    this.isLoading = true;
    const formValue = this.announcementForm.getRawValue();

    const payload: UpdateAnnouncementRequest = {
      id: this.announcement.id,
      title: formValue.title,
      message: formValue.message,
      priority: formValue.priority
    };

    if (this.canEditDispatchSettings) {
      payload.audienceType = formValue.audienceType;
      if (formValue.audienceType === 'SPECIFIC_ROOMS') {
        payload.audienceRoomIds = formValue.audienceRoomIds;
      } else if (formValue.audienceType === 'SPECIFIC_FLOORS') {
        payload.audienceFloorIds = formValue.audienceFloorIds;
      }
      const channels: AnnouncementChannel[] = [];
      if (formValue.channelEmail) channels.push('EMAIL');
      if (formValue.channelSms) channels.push('SMS');
      if (formValue.channelWhatsapp) channels.push('WHATSAPP');
      if (formValue.pushEnabled) channels.push('PUSH_NOTIFICATION');
      if (!channels.length) {
        this.isLoading = false;
        this.snackBar.open('Select at least one channel.', 'Close', {
          duration: 3000, horizontalPosition: 'end', verticalPosition: 'top', panelClass: 'snackbar-error'
        });
        return;
      }
      payload.channels = channels;
      payload.pushEnabled = formValue.pushEnabled;

      if (formValue.scheduledSends?.length) {
        payload.scheduledSends = formValue.scheduledSends.map((s: any) => ({
          scheduleId: s.scheduleId || undefined,
          scheduledAt: this.toIsoLocal(s.date, s.hour, s.minute)
        }));
      }
    }

    this.announcementService.updateAnnouncement(payload).subscribe({
      next: (response) => {
        this.isLoading = false;
        if (response.success) {
          this.dialogRef.close({ success: true, data: response.data });
        } else {
          this.isLoading = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close({ success: false });
  }

  get f() {
    return this.announcementForm.controls;
  }
}

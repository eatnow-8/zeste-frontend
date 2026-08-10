import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import {
  Announcement,
  AnnouncementAudienceType,
  AnnouncementChannel,
  AnnouncementPriority,
  Floor,
  Room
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
  announcement!: Announcement;
  isLoading: boolean = false;

  /** Audience/channels/push/scheduling can only change while the announcement is still SCHEDULED. */
  get canEditDispatchSettings(): boolean {
    return this.announcement.status === 'SCHEDULED';
  }

  rooms: Room[] = [];
  floors: Floor[] = [];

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
    private cdr: ChangeDetectorRef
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
      title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(100)]],
      message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
      priority: ['NORMAL', Validators.required],
      audienceType: ['ALL_TENANTS', Validators.required],
      audienceRoomIds: [[]],
      audienceFloorIds: [[]],
      channelEmail: [false],
      channelSms: [false],
      channelWhatsapp: [false],
      pushEnabled: [true]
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
      pushEnabled: announcement.pushEnabled
    });

    if (!this.canEditDispatchSettings) {
      ['audienceType', 'audienceRoomIds', 'audienceFloorIds', 'channelEmail', 'channelSms', 'channelWhatsapp', 'pushEnabled']
        .forEach(key => this.announcementForm.get(key)?.disable());
    }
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
      this.markFormGroupTouched();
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
      payload.channels = channels;
      payload.pushEnabled = formValue.pushEnabled;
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

  markFormGroupTouched(): void {
    Object.keys(this.announcementForm.controls).forEach(key => {
      this.announcementForm.get(key)?.markAsTouched();
    });
  }

  onCancel(): void {
    this.dialogRef.close({ success: false });
  }

  get f() {
    return this.announcementForm.controls;
  }
}

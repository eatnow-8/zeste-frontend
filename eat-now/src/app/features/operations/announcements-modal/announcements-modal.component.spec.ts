import { Announcement } from '../../../common-library/model';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { OperationsModule } from '../operations.module';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AnnouncementsModalComponent } from './announcements-modal.component';

// The modal is edit-only: AnnouncementsComponent.openEditDialog always passes an announcement.
const sampleAnnouncement = {
  id: 'a1', title: 'Water outage', message: 'No water from 10am to 12pm today.',
  priority: 'HIGH', audienceType: 'ALL', channels: ['EMAIL'], pushEnabled: true
} as unknown as Announcement;

describe('AnnouncementsModalComponent', () => {
  let component: AnnouncementsModalComponent;
  let fixture: ComponentFixture<AnnouncementsModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // Import the declaring feature module so the template gets its real Material/Forms dependencies.
      imports: [OperationsModule, HttpClientTestingModule, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: MatDialogRef, useValue: jasmine.createSpyObj('MatDialogRef', ['close']) },
        { provide: MAT_DIALOG_DATA, useValue: { announcement: sampleAnnouncement } }
      ],
      // Smoke test only: child components / material elements are not under test here.
      schemas: [NO_ERRORS_SCHEMA]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AnnouncementsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and prefill the form from the announcement', () => {
    expect(component).toBeTruthy();
    expect(component.announcementForm.get('title')?.value).toBe('Water outage');
    expect(component.announcementForm.get('channelEmail')?.value).toBeTrue();
    expect(component.announcementForm.get('channelSms')?.value).toBeFalse();
  });
});

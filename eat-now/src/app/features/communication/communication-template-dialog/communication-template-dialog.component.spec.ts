import { MaterialModule } from '../../../material/material.module';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommunicationTemplateService } from '../communication-template.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommunicationTemplateDialogComponent } from './communication-template-dialog.component';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';

describe('CommunicationTemplateDialogComponent', () => {
    let component: CommunicationTemplateDialogComponent;
    let fixture: ComponentFixture<CommunicationTemplateDialogComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [CommunicationTemplateDialogComponent],
            imports: [MatDialogModule, ReactiveFormsModule, MaterialModule, NoopAnimationsModule, TranslateModule.forRoot()],
            schemas: [NO_ERRORS_SCHEMA],
            providers: [
                { provide: CommunicationTemplateService, useValue: jasmine.createSpyObj('CommunicationTemplateService', ['saveCommunication']) },
                { provide: MatDialogRef, useValue: { close: () => {} } },
                { provide: MAT_DIALOG_DATA, useValue: {} }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(CommunicationTemplateDialogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});

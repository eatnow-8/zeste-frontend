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
            imports: [MatDialogModule, TranslateModule.forRoot()],
            providers: [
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

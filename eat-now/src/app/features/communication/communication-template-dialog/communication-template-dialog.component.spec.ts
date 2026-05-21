import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommunicationTemplateDialogComponent } from './communication-template-dialog.component';

describe('CommunicationTemplateDialogComponent', () => {
    let component: CommunicationTemplateDialogComponent;
    let fixture: ComponentFixture<CommunicationTemplateDialogComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [CommunicationTemplateDialogComponent]
        }).compileComponents();

        fixture = TestBed.createComponent(CommunicationTemplateDialogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});

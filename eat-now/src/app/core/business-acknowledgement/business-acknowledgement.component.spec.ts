import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Subject, of } from 'rxjs';

import { ApiService } from '../../common-library/services/api.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { SignupService } from '../../shared/services/signup.service';
import { AcknowledgementDialogComponent } from '../outlet-onboarding/acknowledgement-dialog/acknowledgement-dialog.component';
import { Acknowledgement, AcknowledgementService } from './acknowledgement.service';
import { BusinessAcknowledgementComponent } from './business-acknowledgement.component';

const live: Acknowledgement = {
  version: 2, title: 'Terms', subtitle: '', declaration: '',
  sections: [{ heading: 'One', body: '<b>first</b>' }, { heading: 'Two', body: 'second' }]
};
const ok = <T>(data: T) => ({ success: true, data, message: '', status: 200 });

describe('BusinessAcknowledgementComponent', () => {
  let service: jasmine.SpyObj<AcknowledgementService>;
  let component: BusinessAcknowledgementComponent;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AcknowledgementService>('AcknowledgementService', ['versions', 'publish']);
    service.versions.and.returnValue(of(ok([live])));
    service.publish.and.returnValue(of(ok({ ...live, version: 3 })));
    await TestBed.configureTestingModule({
      imports: [BusinessAcknowledgementComponent, NoopAnimationsModule],
      providers: [
        { provide: AcknowledgementService, useValue: service },
        { provide: ConfirmService, useValue: { confirm: () => of(true) } },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(BusinessAcknowledgementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('publishes the edited sections in their new order, based on the live version', () => {
    component.moveSection(1, -1);
    component.publish();
    const [content, base] = service.publish.calls.mostRecent().args;
    expect(content.sections.map(s => s.heading)).toEqual(['Two', 'One']);
    expect(base).toBe(2);
  });

  it('does not publish a blank section', () => {
    component.addSection();
    component.publish();
    expect(service.publish).not.toHaveBeenCalled();
  });
});

describe('AcknowledgementDialogComponent', () => {
  const open = async (data: unknown, current = new Subject<any>()) => {
    const ref = jasmine.createSpyObj<MatDialogRef<AcknowledgementDialogComponent>>('MatDialogRef', ['close']);
    await TestBed.configureTestingModule({
      imports: [AcknowledgementDialogComponent],
      providers: [
        { provide: AcknowledgementService, useValue: { current: () => current } },
        { provide: SignupService, useValue: {} },
        { provide: MatDialogRef, useValue: ref },
        { provide: MAT_DIALOG_DATA, useValue: data }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(AcknowledgementDialogComponent);
    fixture.detectChanges();
    return { fixture, ref, current, component: fixture.componentInstance };
  };

  it('cannot be agreed to before the text has loaded, then returns that version', async () => {
    const { component, ref, current, fixture } = await open(null);
    component.onAgree();
    expect(ref.close).not.toHaveBeenCalled();

    current.next(ok(live));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('<b>first</b>');
    component.onAgree();
    expect(ref.close).toHaveBeenCalledWith(2);
  });

  it('offers no Agree button on a preview', async () => {
    const { fixture } = await open({ preview: live });
    expect(fixture.nativeElement.textContent).not.toContain('Agree & Proceed');
  });
});

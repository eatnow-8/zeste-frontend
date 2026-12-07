import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { PageSizeSelectComponent } from './page-size-select.component';

describe('PageSizeSelectComponent', () => {
  let fixture: ComponentFixture<PageSizeSelectComponent>;
  let component: PageSizeSelectComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageSizeSelectComponent, NoopAnimationsModule]
    }).compileComponents();
    fixture = TestBed.createComponent(PageSizeSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders a Material select', () => {
    expect(fixture.nativeElement.querySelector('mat-select')).toBeTruthy();
  });

  it('emits the chosen size as a number', () => {
    const spy = jasmine.createSpy('change');
    component.pageSizeChange.subscribe(spy);
    component.onSelect('25');
    expect(spy).toHaveBeenCalledWith(25);
  });

  it('ignores invalid values', () => {
    const spy = jasmine.createSpy('change');
    component.pageSizeChange.subscribe(spy);
    component.onSelect('abc');
    expect(spy).not.toHaveBeenCalled();
  });
});

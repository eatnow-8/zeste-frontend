import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PreferenceDropdownComponent } from './preference-dropdown.component';
import { PreferenceService, PreferenceType } from '../services/preference.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('PreferenceDropdownComponent', () => {
  let component: PreferenceDropdownComponent;
  let fixture: ComponentFixture<PreferenceDropdownComponent>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;

  beforeEach(async () => {
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', [
      'getPreferenceConfig', 'savePreference'
    ]);
    preferenceServiceSpy.getPreferenceConfig.and.returnValue({
      showDropdown: true,
      preferenceValue: PreferenceType.YOURS,
      hasBranches: true,
      isParent: true
    });

    await TestBed.configureTestingModule({
      imports: [PreferenceDropdownComponent, NoopAnimationsModule],
      providers: [
        { provide: PreferenceService, useValue: preferenceServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PreferenceDropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load preference config on init', () => {
    expect(component.showDropdown).toBeTrue();
    expect(component.selectedPreference).toBe(PreferenceType.YOURS);
  });

  it('should have two preference options', () => {
    expect(component.preferenceOptions.map(o => o.value)).toEqual([PreferenceType.ALL, PreferenceType.YOURS]);
  });

  it('should save preference and emit on change', () => {
    spyOn(component.preferenceChange, 'emit');
    component.selectedPreference = PreferenceType.ALL;
    component.onPreferenceChange();
    expect(preferenceServiceSpy.savePreference).toHaveBeenCalledWith(PreferenceType.ALL);
    expect(component.preferenceChange.emit).toHaveBeenCalledWith(PreferenceType.ALL);
  });

  it('should hide dropdown when config says showDropdown is false', async () => {
    preferenceServiceSpy.getPreferenceConfig.and.returnValue({
      showDropdown: false,
      preferenceValue: PreferenceType.YOURS,
      hasBranches: false,
      isParent: false
    });
    fixture = TestBed.createComponent(PreferenceDropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.showDropdown).toBeFalse();
  });
});

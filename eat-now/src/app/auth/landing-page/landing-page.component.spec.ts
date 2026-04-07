import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { LandingPageComponent } from './landing-page.component';

describe('LandingPageComponent', () => {
  let component: LandingPageComponent;
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LandingPageComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── Creation ────────────────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ─── Initial state ────────────────────────────────────────────────────────────

  it('should initialize mobileMenuOpen to false', () => {
    expect(component.mobileMenuOpen).toBeFalse();
  });

  // ─── mobileMenuOpen toggle behaviour ─────────────────────────────────────────

  it('should allow mobileMenuOpen to be set to true', () => {
    component.mobileMenuOpen = true;
    expect(component.mobileMenuOpen).toBeTrue();
  });

  it('should allow mobileMenuOpen to be toggled back to false', () => {
    component.mobileMenuOpen = true;
    component.mobileMenuOpen = false;
    expect(component.mobileMenuOpen).toBeFalse();
  });

  it('should toggle mobileMenuOpen when assigned the negated value', () => {
    component.mobileMenuOpen = !component.mobileMenuOpen;
    expect(component.mobileMenuOpen).toBeTrue();

    component.mobileMenuOpen = !component.mobileMenuOpen;
    expect(component.mobileMenuOpen).toBeFalse();
  });

  // ─── Change detection ─────────────────────────────────────────────────────────

  it('should reflect mobileMenuOpen state change after detectChanges', () => {
    component.mobileMenuOpen = true;
    fixture.detectChanges();
    expect(component.mobileMenuOpen).toBeTrue();
  });
});

import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize with default brand color #002B61', () => {
    const state = service.getState();
    expect(state.color).toBe('#002B61');
  });

  it('should initialize with default mode light', () => {
    const state = service.getState();
    expect(state.mode).toBe('light');
  });

  it('should initialize with default fontFamily Poppins', () => {
    const state = service.getState();
    expect(state.fontFamily).toBe('Poppins');
  });

  it('setMode() should update mode to dark', () => {
    service.setMode('dark');
    expect(service.getState().mode).toBe('dark');
  });

  it('setMode() should update mode back to light', () => {
    service.setMode('dark');
    service.setMode('light');
    expect(service.getState().mode).toBe('light');
  });

  it('setMode() should ignore invalid values', () => {
    const initial = service.getState().mode;
    service.setMode('invalid' as any);
    expect(service.getState().mode).toBe(initial);
  });

  it('setBrandColor() should update the color', () => {
    service.setBrandColor('#FF5733');
    expect(service.getState().color).toBe('#FF5733');
  });

  it('setBrandColor() should not update for empty string', () => {
    const initial = service.getState().color;
    service.setBrandColor('');
    expect(service.getState().color).toBe(initial);
  });

  it('setFontFamily() should update the font', () => {
    service.setFontFamily('Roboto');
    expect(service.getState().fontFamily).toBe('Roboto');
  });

  it('setFontFamily() should not update for empty string', () => {
    const initial = service.getState().fontFamily;
    service.setFontFamily('');
    expect(service.getState().fontFamily).toBe(initial);
  });

  it('getState() should return a copy (not a direct reference)', () => {
    const state1 = service.getState();
    const state2 = service.getState();
    expect(state1).not.toBe(state2);
  });

  it('should persist theme to localStorage on setMode()', () => {
    service.setMode('dark');
    const stored = localStorage.getItem('app-theme');
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!);
    expect(parsed.mode).toBe('dark');
  });

  it('should migrate old purple color to brand navy on init', () => {
    localStorage.setItem('app-theme', JSON.stringify({
      mode: 'light', color: '#8A4A9F', fontFamily: 'Inter'
    }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#002B61');
  });
});

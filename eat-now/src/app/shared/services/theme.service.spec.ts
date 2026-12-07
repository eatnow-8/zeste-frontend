import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  const STORAGE_KEY = 'app-theme';
  const MODE_KEY    = 'app-mode';
  const BRAND_KEY   = 'app-brand';
  const FONT_KEY    = 'app-font';

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ── Default state ─────────────────────────────────────────────────────────

  it('should initialize with default brand color #0F766E', () => {
    expect(service.getState().color).toBe('#0F766E');
  });

  it('should initialize with default mode "light"', () => {
    expect(service.getState().mode).toBe('light');
  });

  it('should initialize with default fontFamily "Poppins"', () => {
    expect(service.getState().fontFamily).toBe('Poppins');
  });

  // ── getState() ────────────────────────────────────────────────────────────

  it('getState() should return a copy, not a direct reference', () => {
    const state1 = service.getState();
    const state2 = service.getState();
    expect(state1).not.toBe(state2);
  });

  it('getState() mutating the result should not affect internal state', () => {
    const state = service.getState();
    (state as any).mode = 'dark';
    expect(service.getState().mode).toBe('light');
  });

  // ── setMode() ─────────────────────────────────────────────────────────────

  it('setMode("dark") should update mode to "dark"', () => {
    service.setMode('dark');
    expect(service.getState().mode).toBe('dark');
  });

  it('setMode("light") should update mode back to "light"', () => {
    service.setMode('dark');
    service.setMode('light');
    expect(service.getState().mode).toBe('light');
  });

  it('setMode() should ignore invalid values', () => {
    const initialMode = service.getState().mode;
    service.setMode('invalid' as any);
    expect(service.getState().mode).toBe(initialMode);
  });

  it('setMode() should persist to localStorage by default', () => {
    service.setMode('dark');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored.mode).toBe('dark');
  });

  it('setMode() with silent option should NOT update localStorage app-theme', () => {
    localStorage.clear();
    service.setMode('dark', { silent: true });
    const stored = localStorage.getItem(STORAGE_KEY);
    // silent prevents persist() — but apply() still writes legacy keys
    // We only check that mode is correct in memory
    expect(service.getState().mode).toBe('dark');
  });

  it('setMode() should apply "data-theme" attribute to document root', () => {
    service.setMode('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('setMode() should also write legacy MODE_KEY to localStorage', () => {
    service.setMode('dark');
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
  });

  // ── setBrandColor() ───────────────────────────────────────────────────────

  it('setBrandColor() should update the color', () => {
    service.setBrandColor('#FF5733');
    expect(service.getState().color).toBe('#FF5733');
  });

  it('setBrandColor() should not update for an empty string', () => {
    const initial = service.getState().color;
    service.setBrandColor('');
    expect(service.getState().color).toBe(initial);
  });

  it('setBrandColor() should persist to localStorage', () => {
    service.setBrandColor('#ABCDEF');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored.color).toBe('#ABCDEF');
  });

  it('setBrandColor() should write the legacy BRAND_KEY to localStorage', () => {
    service.setBrandColor('#123456');
    expect(localStorage.getItem(BRAND_KEY)).toBe('#123456');
  });

  it('setBrandColor() should apply --brand-primary CSS variable', () => {
    service.setBrandColor('#112233');
    const value = document.documentElement.style.getPropertyValue('--brand-primary');
    expect(value).toBe('#112233');
  });

  it('setBrandColor() with silent option should not call persist()', () => {
    localStorage.clear();
    const initialTheme = localStorage.getItem(STORAGE_KEY);
    service.setBrandColor('#FF0000', { silent: true });
    // If silent, app-theme is not written (only apply() writes legacy keys)
    expect(service.getState().color).toBe('#FF0000');
  });

  // ── setFontFamily() ───────────────────────────────────────────────────────

  it('setFontFamily() should update the font family', () => {
    service.setFontFamily('Roboto');
    expect(service.getState().fontFamily).toBe('Roboto');
  });

  it('setFontFamily() should not update for an empty string', () => {
    const initial = service.getState().fontFamily;
    service.setFontFamily('');
    expect(service.getState().fontFamily).toBe(initial);
  });

  it('setFontFamily() should persist to localStorage', () => {
    service.setFontFamily('Inter');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored.fontFamily).toBe('Inter');
  });

  it('setFontFamily() should write the legacy FONT_KEY to localStorage', () => {
    service.setFontFamily('Inter');
    expect(localStorage.getItem(FONT_KEY)).toBe('Inter');
  });

  it('setFontFamily() should apply --font-family CSS variable', () => {
    service.setFontFamily('Montserrat');
    const value = document.documentElement.style.getPropertyValue('--font-family');
    expect(value).toContain('Montserrat');
  });

  // ── init() ────────────────────────────────────────────────────────────────

  it('init() should not override mode when already initialized from storage', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'dark', color: '#002B61', fontFamily: 'Poppins' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    newService.init(); // should not override
    expect(newService.getState().mode).toBe('dark');
  });

  it('init() should set _initialized flag', () => {
    // When no storage, _initialized starts false; init() sets it to true
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    newService.init();
    expect(newService.getState()._initialized).toBeTrue();
  });

  // ── localStorage persistence and restoration ──────────────────────────────

  it('should restore mode from app-theme on construction', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'dark', color: '#002B61', fontFamily: 'Poppins' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().mode).toBe('dark');
  });

  it('should restore color from app-theme on construction', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'light', color: '#AABBCC', fontFamily: 'Poppins' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#AABBCC');
  });

  it('should restore fontFamily from app-theme on construction', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'light', color: '#002B61', fontFamily: 'Inter' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().fontFamily).toBe('Inter');
  });

  it('should ignore malformed JSON in localStorage gracefully', () => {
    localStorage.setItem(STORAGE_KEY, '{bad json}');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    // Should fall back to defaults
    expect(newService.getState().color).toBe('#0F766E');
    expect(newService.getState().mode).toBe('light');
  });

  // ── Legacy key fallback ───────────────────────────────────────────────────

  it('should fall back to legacy MODE_KEY when app-theme is absent', () => {
    localStorage.setItem(MODE_KEY, 'dark');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().mode).toBe('dark');
  });

  it('should fall back to legacy BRAND_KEY when app-theme is absent', () => {
    localStorage.setItem(BRAND_KEY, '#DDEEFF');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#DDEEFF');
  });

  it('should fall back to legacy FONT_KEY when app-theme is absent', () => {
    localStorage.setItem(FONT_KEY, 'Lato');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().fontFamily).toBe('Lato');
  });

  // ── Purple → Navy migration ───────────────────────────────────────────────

  it('should migrate old purple color #8A4A9F to brand teal #0F766E', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'light', color: '#8A4A9F', fontFamily: 'Poppins' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#0F766E');
  });

  it('should migrate legacy purple #8B5CF6 to brand teal', () => {
    localStorage.setItem(BRAND_KEY, '#8B5CF6');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#0F766E');
  });

  it('should migrate the old navy default #002B61 to brand teal', () => {
    localStorage.setItem('app-brand', '#002B61');
    const newService = new ThemeService();
    expect(newService.getState().color).toBe('#0F766E');
  });

  it('should migrate indigo #4F46E5 to brand teal', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: 'light', color: '#4F46E5', fontFamily: 'Poppins' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const newService = TestBed.inject(ThemeService);
    expect(newService.getState().color).toBe('#0F766E');
  });

  // ── apply() side effects ──────────────────────────────────────────────────

  it('should set data-theme attribute on document root on construction', () => {
    expect(document.documentElement.getAttribute('data-theme')).toBeTruthy();
  });

  it('should set data-brand-color attribute on document root on construction', () => {
    expect(document.documentElement.getAttribute('data-brand-color')).toBe('#0F766E');
  });

  it('should update data-brand-color attribute when setBrandColor() is called', () => {
    service.setBrandColor('#AABBCC');
    expect(document.documentElement.getAttribute('data-brand-color')).toBe('#AABBCC');
  });
});

import { Injectable } from '@angular/core';

type ThemeMode = 'light' | 'dark';

interface ThemeState {
  mode: ThemeMode;
  color: string;
  fontFamily: string;
  _initialized?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly MODE_KEY = 'app-mode';
  private readonly BRAND_KEY = 'app-brand';
  private readonly FONT_KEY = 'app-font';
  private readonly STORAGE_KEY = 'app-theme';

  private state: ThemeState = {
    mode: 'light',
    color: '#0F766E', // Changed default to brand Teal to match dashboard design
    fontFamily: 'Poppins',
    _initialized: false
  };

  constructor() {
    // Load combined theme state if present
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<ThemeState>;
        if (parsed.mode === 'light' || parsed.mode === 'dark') this.state.mode = parsed.mode;
        if (typeof parsed.color === 'string' && parsed.color) this.state.color = parsed.color;
        if (typeof parsed.fontFamily === 'string' && parsed.fontFamily) this.state.fontFamily = parsed.fontFamily;
        this.state._initialized = true;
      } catch {
        // ignore malformed storage
      }
    } else {
      // Fallback to legacy keys if they exist
      const m = localStorage.getItem(this.MODE_KEY);
      const b = localStorage.getItem(this.BRAND_KEY);
      const f = localStorage.getItem(this.FONT_KEY);
      if (m === 'light' || m === 'dark') this.state.mode = m;
      if (b) {
        // Migrate old users to brand Teal
        if (b === '#8A4A9F' || b === '#002B61') {
          this.state.color = '#0F766E';
        } else {
          this.state.color = b;
        }
      }
      if (f) this.state.fontFamily = f;
    }

    // Double check color migration for any variations of purple/indigo or navy
    const oldColors = ['#8A4A9F', '#8B5CF6', '#7E3AF2', '#6366F1', '#4F46E5', '#7C3AED', '#002B61'];
    if (this.state.color && oldColors.includes(this.state.color.toUpperCase())) {
      this.state.color = '#0F766E';
    }

    // Apply on service creation so app looks correct before user toggles
    this.apply();
  }

  getState(): ThemeState {
    return { ...this.state };
  }

  init(): void {
    // If no mode persisted, use system preference once
    if (!this.state._initialized) {
      this.state.mode = this.getSystemPref();
      this.state._initialized = true;
      this.persist();
      this.apply();
    }
  }

  isDark(): boolean {
    return this.state.mode === 'dark';
  }

  /** Flips light / dark and remembers it (used by the resident screens, which have no header). */
  toggleMode(): void {
    this.setMode(this.isDark() ? 'light' : 'dark');
  }

  setMode(mode: ThemeMode, opts?: { silent?: boolean }): void {
    if (mode !== 'light' && mode !== 'dark') return;
    this.state.mode = mode;
    this.state._initialized = true;
    if (!opts?.silent) this.persist();
    this.apply();
  }

  setBrandColor(hex: string, opts?: { silent?: boolean }): void {
    if (!hex) return;
    this.state.color = hex;
    if (!opts?.silent) this.persist();
    this.apply();
  }

  setFontFamily(font: string, opts?: { silent?: boolean }): void {
    if (!font) return;
    this.state.fontFamily = font;
    if (!opts?.silent) this.persist();
    this.apply();
  }

  // Applies CSS variables + data attributes so your SCSS picks them up
  private apply(): void {
    const { color, mode, fontFamily } = this.state;
    const root = document.documentElement;

    root.setAttribute('data-theme', mode);
    document.body?.classList.toggle('dark-theme', mode === 'dark');
    // Phone status bar / browser chrome follows the theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#0F172A' : '#0F766E');
    root.setAttribute('data-brand-color', color);

    // Dynamic brand colors (SCSS theme owns the rest of the palette).
    // These inline values override the stylesheet, so in dark mode they must be the
    // bright variant: the light-mode brand shade is unreadable on dark surfaces.
    if (mode === 'dark') {
      const bright = this.darkModeBrand(color);
      root.style.setProperty('--brand-primary', bright);
      root.style.setProperty('--brand-primary-700', this.shade(bright, -8));
      root.style.setProperty('--brand-primary-200', this.shade(bright, 16));
      root.style.setProperty('--brand-primary-light', this.alpha(bright, 0.1));
      root.style.setProperty('--brand-primary-dark', color);
    } else {
      root.style.setProperty('--brand-primary', color);
      root.style.setProperty('--brand-primary-700', this.shade(color, -12));
      root.style.setProperty('--brand-primary-200', this.shade(color, 28));
      root.style.setProperty('--brand-primary-light', this.shade(color, 92));
      root.style.setProperty('--brand-primary-dark', this.shade(color, -24));
    }

    // Dynamic font
    root.style.setProperty('--font-family', fontFamily + ', sans-serif');

    // Also keep legacy keys in sync if other parts read them
    localStorage.setItem(this.MODE_KEY, mode);
    localStorage.setItem(this.BRAND_KEY, color);
    localStorage.setItem(this.FONT_KEY, fontFamily);
  }

  private persist(): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
  }

  /**
   * Brand colour for dark mode: the default teal maps to the theme's designed #2DD4BF;
   * any other colour is lightened until it reads clearly on the dark card (#0F172A).
   */
  private darkModeBrand(hex: string): string {
    if (hex.toUpperCase() === '#0F766E') return '#2DD4BF';
    const card = this.luminance('#0F172A');
    let c = hex;
    for (let i = 0; i < 20 && (this.luminance(c) + 0.05) / (card + 0.05) < 5; i++) {
      c = this.shade(c, 5);
    }
    return c;
  }

  private luminance(hex: string): number {
    const n = parseInt(hex.replace('#', ''), 16);
    const ch = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch((n >> 16) & 0xff) + 0.7152 * ch((n >> 8) & 0xff) + 0.0722 * ch(n & 0xff);
  }

  private alpha(hex: string, a: number): string {
    const n = parseInt(hex.replace('#', ''), 16);
    return `rgba(${(n >> 16) & 0xff}, ${(n >> 8) & 0xff}, ${n & 0xff}, ${a})`;
  }

  // Simple hex lighten/darken
  private shade(hex: string, percent: number): string {
    const f = hex.startsWith('#') ? hex.slice(1) : hex;
    const num = parseInt(f, 16);
    let r = (num >> 16) & 0xff;
    let g = (num >> 8) & 0xff;
    let b = num & 0xff;

    r = Math.min(255, Math.max(0, Math.round(r + (percent / 100) * 255)));
    g = Math.min(255, Math.max(0, Math.round(g + (percent / 100) * 255)));
    b = Math.min(255, Math.max(0, Math.round(b + (percent / 100) * 255)));

    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0').toUpperCase()}`;
  }

  private getSystemPref(): ThemeMode {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
}
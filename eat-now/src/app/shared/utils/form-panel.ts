import { MatDialogConfig } from '@angular/material/dialog';
import { NgxMaterialTimepickerTheme } from 'ngx-material-timepicker';

/** Right-hand slide-in panel used by every create/edit popup (same shell as the finance dialogs). */
export const SIDE_PANEL_CONFIG: MatDialogConfig = {
  width: '560px',
  maxWidth: '100vw',
  height: '100vh',
  position: { right: '0', top: '0' },
  panelClass: ['custom-dialog-container', 'custom-dialog-animation'],
  autoFocus: false
};

const pad = (n: number): string => String(n).padStart(2, '0');

const dateCache = new Map<string, Date>();

/**
 * 'YYYY-MM-DD' (or ISO datetime) to a local Date for matDatepicker; null when empty.
 * Returns the SAME Date object for the same day: templates call this on every change detection, and a new
 * object each time makes [ngModel] re-write the picker forever (the page freezes).
 */
export function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  let date = dateCache.get(day);
  if (!date) {
    const [y, m, d] = day.split('-').map(Number);
    if (!(y && m && d)) return null;
    date = new Date(y, m - 1, d);
    if (dateCache.size > 500) dateCache.clear();
    dateCache.set(day, date);
  }
  return date;
}

/** Date from matDatepicker to 'YYYY-MM-DD' (local day, no timezone shift); '' when empty. */
export function toIsoDate(date: Date | null | undefined): string {
  return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : '';
}

/** The last `count` months, newest first, as {value:'YYYY-MM', label:'December 2026'} for a mat-select. */
export function monthOptions(count = 12): { value: string; label: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return { value: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  });
}

/** Clock picker colours, same as the reports scheduler and the Menu Schedule screen. */
export const TIMEPICKER_THEME: NgxMaterialTimepickerTheme = {
  container: { bodyBackgroundColor: '#fff', buttonColor: '#0F766E' },
  dial: { dialBackgroundColor: '#0F766E' },
  clockFace: { clockFaceBackgroundColor: '#F1F5F9', clockHandColor: '#0F766E', clockFaceTimeInactiveColor: '#64748B' }
};

/**
 * Put the clock next to its field instead of centred behind the popup: to the right if there is room,
 * otherwise (a right-hand side panel) to the left. Call from the picker's (opened) event.
 */
export function placeTimepickerBeside(field: HTMLElement, tries = 0): void {
  const box = document.querySelector<HTMLElement>('ngx-material-timepicker-container .timepicker');
  if (!box || !box.offsetHeight) {
    if (tries < 30) requestAnimationFrame(() => placeTimepickerBeside(field, tries + 1));
    return;
  }
  const r = (field.closest('mat-form-field') ?? field).getBoundingClientRect();
  const fitsRight = r.right + 12 + box.offsetWidth <= window.innerWidth - 8;
  const left = fitsRight ? r.right + 12 : Math.max(8, r.left - box.offsetWidth - 12);
  const top = Math.max(8, Math.min(r.top - 60, window.innerHeight - box.offsetHeight - 8));
  box.style.setProperty('position', 'fixed', 'important');
  box.style.setProperty('left', `${left}px`, 'important');
  box.style.setProperty('top', `${top}px`, 'important');
}

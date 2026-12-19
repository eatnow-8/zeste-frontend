export interface MediaMeta { width: number; height: number; durationSec?: number; }

/** Reads size (and length for video) in the browser, before upload. Rejects when the file cannot be read. */
export function readMediaMeta(file: File): Promise<MediaMeta> {
  const url = URL.createObjectURL(file);
  const done = <T>(fn: (v: T) => void) => (v: T) => { URL.revokeObjectURL(url); fn(v); };
  return new Promise((resolve, reject) => {
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = done(() => resolve({ width: v.videoWidth, height: v.videoHeight, durationSec: Math.round(v.duration) }));
      v.onerror = done(() => reject(new Error('unreadable')));
      v.src = url;
    } else {
      const img = new Image();
      img.onload = done(() => resolve({ width: img.naturalWidth, height: img.naturalHeight }));
      img.onerror = done(() => reject(new Error('unreadable')));
      img.src = url;
    }
  });
}

/** 'a:b' to a number, or 0. */
export function aspectValue(aspect: string): number {
  const [a, b] = aspect.split(':').map(Number);
  return a && b ? a / b : 0;
}

/** Text when the shape is more than 15% off the slot shape, else ''. */
export function ratioWarning(m: MediaMeta, aspect: string): string {
  const want = aspectValue(aspect);
  if (!want || !m.width || !m.height) return '';
  return Math.abs(m.width / m.height - want) / want > 0.15
    ? `This file is not close to the ${aspect} shape of the slot, so it may be cropped.` : '';
}

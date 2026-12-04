// Pixel-accurate clicks on transparent cutouts: a click only "hits" a layer
// where that layer's image is actually opaque, so overlapping cutouts
// (a bag over a skirt) pick the right piece.

const cache = new Map(); // src -> { data, w, h } | 'pending'
const SAMPLE = 160;      // sample resolution (long edge); small and fast

export function primeAlpha(img) {
  const src = img.currentSrc || img.src;
  if (cache.has(src)) return;
  cache.set(src, 'pending');
  const run = () => {
    try {
      const ratio = (img.naturalHeight || 1) / (img.naturalWidth || 1);
      const w = ratio > 1 ? Math.round(SAMPLE / ratio) : SAMPLE;
      const h = ratio > 1 ? SAMPLE : Math.round(SAMPLE * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      cache.set(src, { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height });
    } catch {
      cache.set(src, null); // cross-origin or decode issue: fall back to box hits
    }
  };
  if (img.complete && img.naturalWidth) run();
  else img.addEventListener('load', run, { once: true });
}

// fx, fy are 0..1 within the image box.
export function isOpaqueAt(img, fx, fy, threshold = 24) {
  const entry = cache.get(img.currentSrc || img.src);
  if (!entry || entry === 'pending') return true;
  const x = Math.min(entry.w - 1, Math.max(0, Math.floor(fx * entry.w)));
  const y = Math.min(entry.h - 1, Math.max(0, Math.floor(fy * entry.h)));
  return entry.data[(y * entry.w + x) * 4 + 3] > threshold;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (p, a, b) => clamp((p - a) / (b - a)); // how far p is between a and b, 0 to 1
export const smooth = t => t * t * (3 - 2 * t);
export const out = (t, k = 3) => 1 - Math.pow(1 - t, k);
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;

// Fits a canvas to its box at the screen's sharpness, at most double. Returns true when the size changed.
export function fit(canvas, maxRatio = 2) {
  const r = Math.min(devicePixelRatio || 1, maxRatio), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
  if (canvas.width === w && canvas.height === h) return false;
  canvas.width = w; canvas.height = h; canvas.ratio = r; return true;
}

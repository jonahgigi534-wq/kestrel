// The Kestrel logo bird, built from one clip for each command in the app. The clips can fly off and land on timeline tracks.
import COMMANDS from './commands.js';
import { clamp, lerp, smooth, out, mix, fit } from './util.js';

const HUES = { coral: [240, 89, 63], blue: [61, 127, 208], amber: [240, 124, 12], teal: [13, 143, 134], pink: [216, 31, 99], green: [53, 153, 90], ink: [96, 82, 86] };
const GROUP = {
  Interface: 'ink', Edit: 'coral', Clip: 'coral', Trim: 'coral', Speed: 'coral', Transition: 'coral', Timeline: 'coral', Color: 'amber', Nodes: 'amber', Gallery: 'amber', Versions: 'amber', Groups: 'amber', Tracker: 'amber', 'Magic Mask': 'amber',
  Audio: 'teal', 'Sound Library': 'teal', Compose: 'pink', Code: 'pink', Media: 'blue', Project: 'blue', Import: 'blue', Query: 'blue', File: 'blue', Playback: 'green', Playhead: 'green', Mark: 'green', Marker: 'green', Deliver: 'green', Export: 'green', Subtitle: 'teal',
};
const COUNTS = new Map(); for (const c of COMMANDS) COUNTS.set(c[2], (COUNTS.get(c[2]) ?? 0) + 1);
const SORTED = COMMANDS.map(([name, title, cat, text]) => ({ name, title, cat, text, hue: HUES[GROUP[cat]] ?? HUES.ink })).sort((a, b) => COUNTS.get(b.cat) - COUNTS.get(a.cat) || a.cat.localeCompare(b.cat));
const SHARP = 1.5, N = SORTED.length, TOP = [255, 142, 110], MID = [240, 89, 63], LOW = [166, 32, 22];

// Exactly N points inside the logo, on a staggered grid
const PATH = new Path2D('M40 92C86 84 118 100 138 134C150 104 178 74 220 58C214 86 200 106 182 120C190 122 197 121 205 118C194 142 172 154 150 156L128 206L118 158C84 154 54 132 40 92Z');
const { points: POINTS, step: STEP } = (() => {
  const c = document.createElement('canvas').getContext('2d');
  const grid = s => { const p = []; for (let y = 54, r = 0; y < 210; y += s * .62, r++) for (let x = 36 + (r % 2) * s * .5; x < 226; x += s) if (c.isPointInPath(PATH, x, y)) p.push([x - 134, y - 126]); return p; };
  let s = 9; while (grid(s).length < N) s -= .02;
  const p = grid(s); while (p.length > N) p.splice(Math.floor(p.length * .37 + p.length * .5 * ((p.length * 7) % 11) / 11), 1);
  return { points: p, step: s };
})();
// Each command keeps one place in the bird, scattered so the flock crosses itself as it lands
const ORDER = POINTS.map((_, i) => i).sort((a, b) => ((a * 7919) % N) - ((b * 7919) % N));
const TILES = SORTED.map((c, i) => { const [x, y] = POINTS[ORDER[i]]; return { ...c, x, y, r1: ((i * 137.5) % 360) / 360, r2: ((i * 61.8) % 100) / 100, id: i, lit: 0, seen: 1 }; });
TILES.sort((a, b) => a.y - b.y); // lower feathers lie on top
const LAND = SORTED.map(c => TILES.find(t => t.name === c.name));

export function makeFlock(canvas, { home, area }) {
  const c = canvas.getContext('2d'), spots = new Map(), was = new Float32Array(N * 2), look = { x: 0, y: 0, tx: 0, ty: 0 };
  let labels = [], tile = [18, 26], first = 0, picked = null, drawn = '', peak = 99;
  function layout() {
    fit(canvas, SHARP); drawn = ''; const W = canvas.clientWidth, H = canvas.clientHeight, box = area(W, H);
    c.font = '650 12px Archivo, sans-serif';
    for (let h = 90; h > 6; h -= .5) { // the largest clips that still fit the box
      const w = h * .66, gap = Math.max(1.5, h * .1), row = h + Math.max(6, h * .34); let x = 0, y = 0, cat = ''; labels = []; spots.clear();
      for (const t of LAND) {
        if (t.cat !== cat) { const lw = c.measureText(t.cat).width + 8; if (cat) x += w * .6; if (x + lw + w * 2 > box.w) { x = 0; y += row; } labels.push({ text: t.cat, x: box.x + x, y: box.y + y + h / 2, hue: t.hue }); x += lw; cat = t.cat; }
        if (x + w > box.w) { x = 0; y += row; } spots.set(t, [box.x + x + w / 2, box.y + y + h / 2]); x += w + gap;
      }
      tile = [w, h]; if (y + h <= box.h) break;
    }
  }
  const api = {
    layout, tiles: TILES,
    point(x, y) { look.tx = x; look.ty = y; },
    pick(names) { picked = names ? new Set(names) : null; },
    at(x, y) { let best = null, d = 1e9; for (const [t, [a, b]] of spots) { const q = Math.max(Math.abs(a - x) / tile[0], Math.abs(b - y) / tile[1]); if (q < d) { d = q; best = t; } } return d < .75 ? best : null; },
    spot: t => spots.get(t),
    /** p: 0 is the bird, 1 is the timeline. now: seconds. */
    draw(p, now, { white = false, still = false } = {}) {
      if (fit(canvas, SHARP)) layout(); const rest = p >= 1 && peak < .5 && LAND.every(t => Math.abs((picked?.has(t.name) ? 1 : 0) - t.lit) < .004 && Math.abs((picked && !picked.has(t.name) ? .16 : 1) - t.seen) < .004), key = rest ? 'rest' + (picked?.size ?? 0) + [...(picked ?? [])][0] : ''; if (rest && key === drawn) return; drawn = key; peak = 0; // landed clips stand still, so they are drawn once
      const W = canvas.clientWidth, H = canvas.clientHeight, h = home(W, H); first ||= now;
      look.x += (look.tx - look.x) * .06; look.y += (look.ty - look.y) * .06;
      const born = still ? 9 : now - first, flap = still ? .5 : 1, beatAt = q => Math.sin(now * 3.1 - q) * (.62 + .38 * Math.sin(now * .53)) * flap;
      const bob = still ? 0 : Math.sin(now * 3.1 - 2.2) * 9, sway = still ? 0 : Math.sin(now * .7) * .035, cr = Math.cos(sway - look.x * .09), sr = Math.sin(sway - look.x * .09), U = h.scale;
      c.setTransform(canvas.ratio, 0, 0, canvas.ratio, 0, 0); c.clearRect(0, 0, W, H);
      const fw = STEP * U * .93, fh = STEP * U * .53;
      for (const t of TILES) {
        // in the bird: wings bend up and down around the shoulders, tips a little late
        const d = Math.abs(t.x) / 90, k = Math.pow(d, 1.5), b = beatAt(d * 1.15), lift = b * k, side = Math.sign(t.x);
        const bx = t.x * (1 - .2 * Math.abs(lift)) * U, by = (t.y - lift * 30) * U, depth = 1 + (look.x * side * d * .08) + lift * .05;
        let x = h.x + (bx * cr - by * sr) * depth + look.x * 16, y = h.y + (bx * sr + by * cr) * depth + bob + look.y * 12, a = -side * b * 1.5 * Math.sqrt(d) * .5 + side * d * .28 + sway, w = fw, hh = fh;
        // the first moment: the flock streams in from the right
        const e = out(clamp((born - t.r1 * .55 - (90 - t.x) * .0022) / 1.15), 4); if (e < 1) { x = lerp(W + 120 + t.r2 * 500, x, e); y = lerp(h.y - 260 + t.r1 * 620, y, e) + Math.sin(e * Math.PI) * -90 * (t.r2 - .3); }
        const q = smooth(clamp((p * 1.62 - t.r1 * .34 - (1 - d) * .28))), to = spots.get(t); let color = mix(t.y < -10 ? TOP : MID, t.y < -10 ? MID : LOW, clamp(t.y < -10 ? (t.y + 70) / 60 : (t.y + 10) / 90));
        if (white) color = mix([255, 246, 242], [255, 205, 192], clamp((t.y + 60) / 130 - lift * .3));
        else if (lift) { const s = clamp(.5 + lift * .7); color = q > 0 ? color : mix([150, 28, 20], [255, 138, 106], clamp(.62 - (t.y / 130) * .5 + (s - .5) * .5)); }
        if (q > 0 && to) {
          const turn = Math.sin(q * Math.PI), wide = 190 + 260 * t.r2, ang = t.r1 * 6.28 + q * 3.4;
          x = lerp(x, to[0], q) + Math.cos(ang) * wide * turn * .8; y = lerp(y, to[1], q) + Math.sin(ang) * wide * turn * .55; a = lerp(a, 0, q); w = lerp(fw, tile[0], q); hh = lerp(fh, tile[1], q);
          color = mix(MID, t.hue, smooth(clamp(q * 1.5 - .4)));
        }
        const on = picked?.has(t.name) ? 1 : 0; t.lit += (on - t.lit) * .16; t.seen += ((picked && !on ? .16 : 1) - t.seen) * .16;
        const m = t.id * 2, vx = x - was[m], vy = y - was[m + 1], v = Math.hypot(vx, vy); peak = Math.max(peak, v); was[m] = x; was[m + 1] = y;
        const lit = t.lit * clamp(q * 4 - 3), k0 = canvas.ratio; // only a landed clip can stand out
         c.setTransform(k0, 0, 0, k0, x * k0, (y - lit * 7) * k0); c.globalAlpha = lerp(1, t.seen, q);
        if (v > 6 && v < 400) { c.rotate(Math.atan2(vy, vx)); w += Math.min(v * .8, 70); hh = Math.max(3, hh * (1 - Math.min(v / 90, .55))); } else c.rotate(a); // speed smears the clip, like a shutter
        c.scale(1 + lit * .35, 1 + lit * .35); c.fillStyle = color; if (q < .97) c.fillRect(-w / 2, -hh / 2, w, hh); else { c.beginPath(); c.roundRect(-w / 2, -hh / 2, w, hh, Math.min(w, hh) * .22); c.fill(); }
        if (q > .9 && tile[1] > 15) { c.globalAlpha *= (q - .9) * 2.6; c.fillStyle = '#fff'; c.fillRect(-w / 2 + 3, hh / 2 - hh * .26, w - 6, 1.5); }
      }
      c.setTransform(canvas.ratio, 0, 0, canvas.ratio, 0, 0); c.globalAlpha = 1;
      const l = clamp((p - .86) / .14); if (l > 0 && !white) { c.font = '650 12px Archivo, sans-serif'; c.textBaseline = 'middle'; c.globalAlpha = l; for (const t of labels) { c.fillStyle = mix(t.hue, [26, 19, 21], .35); c.fillText(t.text, t.x, t.y); } c.globalAlpha = 1; }
    },
  };
  layout(); return api;
}

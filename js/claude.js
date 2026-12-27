// The card under the request: Claude at work on the real edit, with the real cut lengths and shots. Scroll decides how far it is; time only moves the pointer and the pulse.
import { $, clamp, lerp, smooth, out, fit } from './util.js';
const CUTS = [0, 46, 69, 92, 115, 150, 173, 184, 207, 230, 253, 276, 314], END = 314, N = 12;
const FIRST = [0, 4, 5, 3, 7]; // the five shots of the first layout, as pictures in the strip
const CORAL = '#f0593f', AMBER = '#c96a06', BLUE = '#3d7fd0';

export function makeWorker(card, steps) {
  const canvas = $('canvas', card), c = canvas.getContext('2d'), say = $('.doing', card), cmd = $('.cmd', card), count = $('.count', card), strip = Object.assign(new Image(), { src: 'media/strip.webp' });
  const jobs = steps.map(s => s.cmds.split(', ').map(t => { const [name, n] = t.split(' × '); return { name, n: +(n ?? 1) }; }));
  const hand = { x: 0, y: 40, hit: 0, at: -1 }, put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const box = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, Math.max(.5, w), h, r); };
  const picture = (i, x, y, w, h, flat, cool, pop = 1) => {
    if (w < 1) return; c.save(); c.globalAlpha = clamp(pop * 1.6); c.translate(0, (1 - out(pop)) * -22); box(x, y, w, h, 4); c.clip(); c.fillStyle = '#8d9698'; c.fillRect(x, y, w, h);
    if (strip.complete && strip.naturalWidth) { const s = Math.max(w / 160, h / 90), sw = w / s, sh = h / s; c.drawImage(strip, i * 160 + (160 - sw) / 2, (90 - sh) / 2, sw, sh, x, y, w, h); }
    if (cool > 0) { c.fillStyle = `rgba(38,84,150,${.3 * cool})`; c.fillRect(x, y, w, h); } if (flat > 0) { c.fillStyle = `rgba(158,166,166,${.66 * flat})`; c.fillRect(x, y, w, h); } c.restore();
  };
  function pointer(x, y, now) {
    hand.x += (x - hand.x) * .2; hand.y += (y - hand.y) * .2; const age = now - hand.hit;
    if (age < .4) { c.strokeStyle = `rgba(240,89,63,${1 - age / .4})`; c.lineWidth = 2; c.beginPath(); c.arc(hand.x, hand.y, 3 + age * 34, 0, 7); c.stroke(); }
    c.save(); c.translate(hand.x, hand.y); c.fillStyle = CORAL; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(4, 14); c.lineTo(7, 8.5); c.lineTo(13, 7); c.closePath(); c.stroke(); c.fill();
    const W = canvas.clientWidth, side = hand.x > W - 70 ? -52 : 10; box(side, 12, 48, 18, 9); c.stroke(); c.fill(); c.fillStyle = '#1a1315'; c.font = '700 11px Archivo, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('Claude', side + 24, 21.5); c.restore();
  }
  /** k: which step, u: how far through it (0 to 1), done: everything is finished */
  return function draw(k, u, now, done) {
    card.classList.toggle('done', done); put(say, done ? 'Done. Have a look.' : steps[k].doing);
    let left = jobs[k].reduce((a, j) => a + j.n, 0) * u, job = jobs[k].at(-1), n = job.n; if (u < 1) for (const j of jobs[k]) { if (left < j.n) { job = j; n = Math.min(j.n, Math.floor(left) + 1); break; } left -= j.n; }
    if (k === 1 && u < 1) { const at = clamp(u * (N + .001), 0, N - .001), m = Math.floor(at); [job, n] = m && at - m > .6 ? [jobs[1][1], m] : [jobs[1][0], m + 1]; } // each cut gets its marker straight away
    put(cmd, done ? 'Twelve shots, graded and titled' : job.name); put(count, done ? '' : `${n} of ${job.n}`);
    fit(canvas); const r = canvas.ratio, W = canvas.clientWidth, H = canvas.clientHeight; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H);
    const X = f => 2 + f / END * (W - 4), top = 30, h = 44, base = 80, wait = u * (N + .001), i = clamp(Math.floor(wait), 0, N - 1), t = wait - i; let px = 0, py = top + h / 2, at = i;
    // the song
    const song = k > 0 ? 1 : smooth(clamp(u * 6)); c.fillStyle = '#1f4632'; box(X(0), base, (W - 4) * song, 16, 4); c.fill(); c.fillStyle = '#6fce94'; for (let x = 8; x < (W - 6) * song; x += 4) { const a = 2 + 9 * Math.abs(Math.sin(x * .31) * Math.sin(x * .073 + 1)); c.fillRect(x, base + 8 - a / 2, 2, a); }
    const layout = (from, m) => { for (let j = 0; j < 5; j++) { const pop = clamp(m * 6 - 1 - j); if (pop > 0) { const a = X(END * j / 5), b = X(END * (j + 1) / 5) - 2; picture(FIRST[j], Math.max(a, from), top, b - Math.max(a, from), h, 1, 1, pop); } } };
    if (k === 0) { layout(0, u); const j = clamp(Math.floor(u * 6) - 1, -1, 4); at = j; px = X(END * (j + .5) / 5); if (j < 0) { px = X(END * smooth(clamp(u * 6))); py = base + 6; } }
    else {
      const made = k > 1 ? N : wait; if (made < N) layout(X(lerp(CUTS[i], CUTS[i + 1], clamp(t * 2))), 1);
      for (let j = 0; j < N; j++) { const pop = clamp((made - j) * 2); if (!pop) continue; const a = X(CUTS[j]), w = X(CUTS[j + 1]) - a - 2;
        const flat = k < 2 ? 1 : k > 2 ? 0 : 1 - smooth(clamp((wait - j) * 1.4)), cool = k < 3 ? 1 : k > 3 ? 0 : 1 - smooth(clamp((wait - j) * 1.4)); picture(j, a, top, w * out(pop), h, flat, cool);
        if (j) { const m = out(pop); c.fillStyle = BLUE; c.beginPath(); c.arc(a - 1, top - 6, 3 * m, 0, 7); c.fill(); }
        if ((k === 2 || k === 3) && j === i && u < 1) { c.strokeStyle = CORAL; c.lineWidth = 2; box(a, top, w, h, 4); c.stroke(); } }
      px = X((CUTS[i] + CUTS[i + 1]) / 2); if (k === 1) px = X(lerp(CUTS[i], CUTS[i + 1], clamp(t * 2)));
      if (k === 4) { const g = done ? 1 : smooth(clamp(u * 1.5)), w = (X(CUTS[2]) - X(0)) * g; c.fillStyle = AMBER; box(X(0), 2, w, 17, 4); c.fill(); c.save(); box(X(0), 2, w, 17, 4); c.clip(); c.fillStyle = '#fff'; c.font = '700 10.5px Archivo, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('T  New York', X(0) + 6, 11); c.restore(); px = X(0) + w; py = 10; at = u > .6 ? 1 : 0; }
    }
    if (done) return; const key = k * 20 + at; if (hand.at !== key) { hand.at = key; hand.hit = now; } pointer(px, py, now);
  };
}

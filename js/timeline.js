// The bar at the bottom: this page as an edit. Every scene is a clip, the scroll position is the playhead.
import { $, clamp, fit } from './util.js';
const PEAKS = [0,0,0,0,0,0,0,9,8,12,13,11,10,10,10,9,7,7,6,5,4,4,4,4,3,3,3,3,3,3,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,40,64,45,35,28,26,17,14,13,14,12,30,78,44,45,38,29,24,75,59,51,40,29,26,25,89,80,44,44,35,21,66,54,49,37,36,26,22,89,93,46,40,31,25,73,44,50,40,30,13,7,99,88,45,47,31,26,66,47,34,29,28,23,6,66,85,50,47,53,60,53,66,61,55,52,68,65,58,97,70,77,70,71,69,86,68,63,54,55,54,48,42,40,34,25,23,22,70,42,33,31,18,15,12,11,12,9,10,8,7,6,5,4,3,3,3,2,2,2,1,1,1,6,8,14,15,16,14,5,5,5,5,5,6,7,6,7,55,17,7,3,2,2,40,70,45,47,31,28,21,68,76,51,37,35,30,14,96,71,49,34,31,23,57,56,49,39,32,13,4,78,58,40,42,26,23,60,50,44,35,27,9,2,72,81,53,52,40,35,36,57,39,38,41,37,21,69,91,53,52,38,35,28,68,44,43,29,17,8,45,99,58,42,32,29,18,59,32,29,26,20,16,2,93,71,47,41,32,19,55,28,25,21,24,21,19,77,57,43,37,32,32,39,40,31,30,31,21,12,8,7,7,5,5,4,4,3,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
const HUE = { coral: '#d9432b', blue: '#3674c2', amber: '#b85c04', ink: '#5c5156', teal: '#0c7a72' };
export function makeBar() {
  const bar = $('#bar'), lanes = $('.lanes', bar), v1 = $('.v1', bar), head = $('.playhead', bar), tc = $('.tc', bar), wave = $('.a1', bar); let clips = [], total = 1, held = false;
  const sections = [...document.querySelectorAll('section')].reduce((a, s) => { if (s.dataset.clip) a.push({ s, name: s.dataset.clip, hue: HUE[s.dataset.color], more: [] }); else a.at(-1)?.more.push(s); return a; }, []);
  for (const c of sections) { c.a = Object.assign(document.createElement('a'), { href: '#' + c.s.id, textContent: c.name, draggable: false }); c.a.setAttribute('aria-label', c.name); c.a.style.background = c.hue; v1.append(c.a); }
  function layout() {
    total = Math.max(1, document.documentElement.scrollHeight - innerHeight); clips = sections.map(c => c.s.offsetTop);
    sections.forEach((c, i) => { const a = clamp(clips[i] / total), b = i + 1 < clips.length ? clamp(clips[i + 1] / total) : 1; c.a.style.left = a * 100 + '%'; c.a.style.width = `calc(${(b - a) * 100}% - 2px)`; });
    fit(wave); const c = wave.getContext('2d'), W = wave.width, H = wave.height; c.clearRect(0, 0, W, H); c.fillStyle = '#7fc79c'; const n = Math.floor(W / (3 * wave.ratio)); for (let i = 0; i < n; i++) { const h = Math.max(1, PEAKS[Math.floor(i / n * PEAKS.length)] / 99 * H * .86); c.fillRect(i * 3 * wave.ratio, (H - h) / 2, 1.6 * wave.ratio, h); }
  }
  const seek = (e, soft) => { const r = lanes.getBoundingClientRect(); scrollTo({ top: clamp((e.clientX - r.left) / r.width) * total, behavior: soft ? 'smooth' : 'instant' }); };
  let from = 0, moved = false;
  lanes.addEventListener('pointerdown', e => { if (e.button) return; held = true; moved = false; from = e.clientX; lanes.setPointerCapture(e.pointerId); });
  lanes.addEventListener('pointermove', e => { if (held && (moved ||= Math.abs(e.clientX - from) > 3)) seek(e); });
  lanes.addEventListener('pointerup', e => { if (held && !moved) seek(e, true); held = false; });
  lanes.addEventListener('pointercancel', () => { held = false; });
  lanes.addEventListener('click', e => { if (e.detail) e.preventDefault(); }); // a pointer seeks to the exact spot; Enter on a clip still follows its link
  return { layout, draw(y) { const p = clamp(y / total), f = Math.round(p * 24 * 60), two = n => String(n).padStart(2, '0'); head.style.transform = `translateX(${p * lanes.clientWidth}px)`; const s = `00:${two(Math.floor(f / 1440))}:${two(Math.floor(f / 24) % 60)}:${two(f % 24)}`; if (tc.textContent !== s) tc.textContent = s; } };
}

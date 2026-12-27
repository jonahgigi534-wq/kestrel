// The bar at the bottom: this page as an edit. Every scene is a clip, the scroll position is the playhead.
import { $, clamp, fit } from './util.js';
const PEAKS = [13,9,9,14,17,34,29,21,24,24,38,30,31,30,34,27,27,24,27,23,24,26,21,18,24,21,28,38,42,41,30,26,19,19,18,16,10,11,13,15,10,11,13,20,30,38,33,40,53,51,62,62,59,48,58,82,92,82,76,92,80,80,73,71,69,69,73,81,55,65,44,51,41,77,73,58,66,52,36,71,61,68,53,45,45,43,80,73,62,58,42,47,70,68,63,57,49,55,57,73,87,73,74,60,88,89,84,83,83,94,60,78,78,85,82,72,59,57,76,80,69,64,60,58,59,58,85,93,93,79,76,83,81,78,71,66,53,47,65,80,81,80,73,69,58,82,73,93,67,54,52,54,76,91,83,89,72,79,88,92,86,80,69,69,69,80,58,46,42,39,25,58,78,67,70,75,72,54,68,56,38,85,77,48,82,80,80,71,59,61,82,74,80,60,47,50,33,65,72,64,60,56,48,52,67,52,50,53,48,40,38,82,73,66,69,72,58,93,74,75,58,69,74,66,82,85,92,91,76,88,71,59,53,53,52,42,33,93,95,74,88,75,63,52,75,78,82,85,88,84,84,87,79,76,83,67,61,55,66,84,77,75,71,68,85,84,66,63,45,37,55,67,59,78,72,80,59,97,91,91,84,74,67,84,79,69,68,66,61,43,93,81,95,76,75,68,70,93,69,48,44,34,31,72,73,70,70,89,83,70,71,61,99,72,92,90,89,88,78,79,78,72,65,51,46,41,60,60,63,58,56,55,49,44,40,28,32,27,24,29,23,15,19,16,15,14,10,10,8,7,6,5,4,3,3,2,1,1,0,0];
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

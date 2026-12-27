import { $, $$, clamp, lerp, span, smooth, out } from './util.js';
import { makeFlock } from './flock.js';
import { makeVersus } from './versus.js';
import { makeBar } from './timeline.js';
import { makeWorker } from './claude.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement, motion = !calm.matches;
root.classList.toggle('motion', motion);
calm.addEventListener('change', () => location.reload());

/* ---------- content that belongs to the scenes ---------- */
const STEPS = [
  { name: 'Lay the shots out', doing: 'Laying the shots out', cmds: 'edit.overwrite × 6' },
  { name: 'Cut to the beat', doing: 'Cutting to the beat', cmds: 'edit.overwrite × 12, marker.add × 11' },
  { name: 'Fix the flat colour', doing: 'Fixing the flat colour', cmds: 'color.convert × 12, node.add × 12, color.set × 12, color.wheels' },
  { name: 'Warm it up', doing: 'Warming up the shots', cmds: 'color.wheels × 12' },
  { name: 'Add the title', doing: 'Adding the title', cmds: 'clip.addTitle' },
];
// The camera over the app window: [picture, step, x, y, zoom, label of the picture]
const SHOTS = [
  ['00-empty', -1, .2, .3, 1.25], ['01-assembly', 0, .56, .7, 1.55], ['02-beat', 1, .6, .72, 1.7], ['03-log', 2, .36, .2, 2.05], ['04-convert', 2, .36, .22, 2.15],
  ['05-balance', 2, .5, .22, 1.55, .335], ['06-look', 3, .37, .45, 1.2], ['07-title', 4, .63, .3, 2], ['08-done', 4, .63, .3, 1.9],
];
const VIEWER = { x: 959 / 1920, y: 145 / 975, w: 502 / 1920 }; // the picture inside 08-done
const PAGES = [
  ['p-media', 'Media', 'Bring in footage, sort it into bins, tag it.'], ['p-cut', 'Cut', 'Rough out an edit fast, with the whole film in view.'], ['02-beat', 'Edit', 'Trim, retime, title and keyframe on as many tracks as you like.'],
  ['p-compose', 'Compose', 'Build effects from nodes, masks and trackers.'], ['06-look', 'Color', 'Wheels, curves, windows, scopes and a node graph.'], ['p-audio', 'Audio', 'Mix, EQ and level the sound.'], ['p-deliver', 'Deliver', 'Queue renders for every place the film goes.'],
];
const ASKS = [
  ['Cut this to the music', ['media.import', 'edit.overwrite', 'edit.splitAtPlayhead', 'edit.rippleDelete', 'marker.add', 'trim.roll', 'timeline.create']],
  ['Make the night shots warmer', ['color.convert', 'node.add', 'color.set', 'color.wheels', 'color.match', 'grade.copy', 'grade.paste', 'color.measure']],
  ['Blur that number plate as it moves', ['node.add', 'color.addWindow', 'color.track', 'color.addEffect', 'color.setWindow']],
  ['Slow down the jump', ['clip.speedRamp', 'clip.setSpeedCurve', 'clip.addSpeedPoint', 'clip.freezeSegment']],
];
$('.steps').append(...STEPS.map(s => { const li = document.createElement('li'); li.innerHTML = '<b></b><span></span>'; $('b', li).textContent = s.name; $('span', li).textContent = s.cmds; return li; }));
$('.reel').append(...PAGES.map(([img, name, text]) => { const f = document.createElement('figure'); f.className = 'page'; f.innerHTML = `<img src="shots/${img}.webp?v=2" width="1920" height="975" loading="lazy" alt="The ${name} page in Kestrel"><figcaption><b>${name}</b><span>${text}</span></figcaption>`; return f; }));
const typed = $('.typed'), LETTERS = [...typed.textContent];
if (motion) { typed.parentElement.setAttribute('aria-label', typed.textContent); typed.setAttribute('aria-hidden', 'true'); typed.innerHTML = LETTERS.map(l => `<i>${l}</i>`).join(''); }
const typeEls = $$('.typed i');

/* ---------- sizes, measured only when they change ---------- */
let vh = 1, vw = 1; const places = new Map(), sections = Object.fromEntries($$('section').map(s => [s.id, s]));
const progress = (id, y) => { const b = places.get(id); return clamp((y - b.top) / Math.max(1, b.h - vh)); };
const near = (id, y) => { const b = places.get(id); return y > b.top - vh * 1.1 && y < b.top + b.h + vh * .1; };
const boxIn = (el, parent) => { const a = el.getBoundingClientRect(), b = parent.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

const bar = makeBar();
const flock = makeFlock($('#flock'), {
  home: (W, H) => W <= 820 ? { x: W * .54, y: H * .27, scale: W / 215 } : { x: W * .71, y: H * .47, scale: Math.min(W / 335, H / 222) },
  area: (W, H) => { const s = $('#open .stage'), a = boxIn($('.cmd-head'), s), b = boxIn($('.asks'), s); return { x: a.x, y: a.y + a.h + 26, w: a.w, h: Math.max(140, b.y - a.y - a.h - 48) }; },
});
const flockEnd = makeFlock($('#flock2'), {
  home: (W, H) => W <= 820 ? { x: W * .52, y: H * .27, scale: W / 225 } : { x: W * .7, y: H * .47, scale: Math.min(W / 335, H / 222) },
  area: (W, H) => ({ x: W * .05, y: H * .06, w: W * .9, h: H * .8 }),
});
const glCanvas = $('#gl'), film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', src: 'media/compare.mp4' });
const versus = makeVersus(glCanvas, film);

let win = {}, slot = null; const work = $('.work'), worker = motion ? makeWorker(work, STEPS) : null, frame = $('.window'), cam = $('.cam'), sweep = $('.sweep'), cut = $('.cut'), cutLine = $('.cut-line'), dim = $('.dim');
function measure() {
  vh = $('.stage').clientHeight || innerHeight; vw = innerWidth;
  for (const [id, s] of Object.entries(sections)) places.set(id, { top: s.offsetTop, h: s.offsetHeight });
  frame.style.transform = 'none'; win = { ...boxIn(frame, $('#edit .stage')), cw: cam.clientWidth, ch: cam.clientHeight };
  if (motion) { win.sw = $('#edit .stage').clientWidth; win.sh = vh; const w = vw <= 820 ? Math.min(win.sw * 1.9, win.sh * 16 / 9) : Math.max(win.sw, win.sh * 16 / 9); win.vw = w; win.vh = w * 9 / 16; cut.style.width = w + 'px'; cut.style.height = win.vh + 'px'; }
  slot = motion ? boxIn($('.human .shot'), $('#versus .stage')) : null; for (const r of rows) r.w = 0; flock.layout(); flockEnd.layout(); bar.layout();
}

/* ---------- small helpers for the scenes ---------- */
const pics = [$('.cam .a')]; let shown = 0;
function preload() { // every step stays loaded and decoded, so a wipe never waits for a picture
  if (pics.length > 1) return;
  for (const [n] of SHOTS.slice(1)) { const i = Object.assign(new Image(), { src: `shots/${n}.webp?v=2`, width: 1920, height: 975, alt: '' }); i.decode().catch(() => 0); pics.push(i); cam.append(i); }
  pics[1].className = 'b';
}
function show(i) { if (i === shown) return; for (const k of [shown, shown + 1]) { pics[k].className = ''; pics[k].style.clipPath = ''; } pics[i].className = 'a'; pics[i + 1].className = 'b'; shown = i; }
const fade = (el, v) => { const s = v.toFixed(3); if (el.dataset.o !== s) { el.dataset.o = s; el.style.opacity = s; el.style.visibility = v < .004 ? 'hidden' : 'visible'; } };
const window01 = (p, a, b, c, d) => smooth(span(p, a, b)) * (1 - smooth(span(p, c, d)));
const play = (v, on) => { if (on && v.paused) { v.preload = 'auto'; v.play().catch(() => 0); } else if (!on && !v.paused) v.pause(); };

/* ---------- the scenes ---------- */
const hero = $('.hero'), commands = $('.commands'), tip = $('.tip');
function opening(p, now) {
  const land = span(p, .1, .62), gone = smooth(span(p, .05, .2));
  hero.style.transform = `translateY(${-gone * 90}px)`; fade(hero, 1 - gone);
  const c = smooth(span(p, .56, .68)); fade(commands, c); commands.classList.toggle('on', c > .6); if (c < .6 && tip.style.opacity !== '0') tip.style.opacity = '0';
  flock.draw(land, now);
}

const T0 = .1, T1 = .8, SLOT = (T1 - T0) / (SHOTS.length - 1), stepEls = $$('.steps li');
const WORK = [[0, .95], [1, 1.95], [2, 4.9], [5, 5.9], [6, 7.2]]; // when Claude works on each step, counted in pictures
function request(p, now) {
  const n = Math.round(span(p, .005, .085) * LETTERS.length); if (typed.n !== n) { typed.n = n; typeEls.forEach((el, i) => { el.style.opacity = i < n ? 1 : 0; }); }
  const f = clamp((p - T0) / SLOT, 0, SHOTS.length - 1), i = Math.min(Math.floor(f), SHOTS.length - 2), t = f - i, wipe = smooth(span(t, .3, .62)), move = smooth(span(t, .12, .8));
  show(i);
  const A = SHOTS[i], B = SHOTS[i + 1], small = vw <= 820 ? 1.05 : .9, at0 = s => (vw <= 820 && s[5]) || s[2], x = lerp(at0(A), at0(B), move), y = lerp(A[3], B[3], move) + Math.sin(p * 60) * .004, z = lerp(A[4], B[4], move) * small * (1 - .06 * Math.sin(move * Math.PI));
  const tx = clamp(win.w / 2 - x * win.cw * z, win.w - win.cw * z, 0), ty = clamp(win.h / 2 - y * win.ch * z, win.h - win.ch * z, 0);
  cam.style.transform = `translate(${tx}px,${ty}px) scale(${z})`;
  const left = clamp(-tx / (win.cw * z)), right = clamp((win.w - tx) / (win.cw * z)), at = lerp(left, right, wipe); // the new state follows a playhead across the visible part
  pics[i + 1].style.clipPath = `inset(0 ${(1 - at) * 100}% 0 0)`; sweep.style.transform = `translateX(${wipe * win.w}px)`; sweep.style.opacity = wipe > 0 && wipe < 1 ? 1 : 0;
  const done = f >= WORK.at(-1)[1], step = WORK.findLastIndex(w => f >= w[0]), [a0, b0] = WORK[step], open = smooth(span(p, .083, .1));
  fade(work, open); work.style.transform = `translateY(${(1 - open) * -26}px)`; if (open) worker(step, span(f, a0, b0), now, done);
  stepEls.forEach((el, k) => { el.classList.toggle('on', p > .09 && k <= step); el.classList.toggle('ok', p > .09 && (done || k < step)); });
  // the finished cut leaves the viewer and fills the screen
  const g = smooth(span(p, .82, .93)), on = p > .805; if (on !== cut.on) { cut.on = on; cut.style.opacity = on ? 1 : 0; }
  if (on) { const s0 = VIEWER.w * win.cw * z / win.vw, x0 = win.x + tx + VIEWER.x * win.cw * z, y0 = win.y + ty + VIEWER.y * win.ch * z; const s = lerp(s0, 1, g); cut.style.transform = `translate(${lerp(x0, (win.sw - win.vw) / 2, g)}px,${lerp(y0, (win.sh - win.vh) / 2, g)}px) scale(${s})`; }
  fade(dim, g); fade(cutLine, smooth(span(p, .92, .955))); cutLine.style.transform = `translateY(${(1 - out(span(p, .915, .97))) * 40}px)`;
}

const pageEls = $$('.page'), pagesTitle = $('#pages h2');
function pages(p) {
  const n = pageEls.length, f = -1.2 + p * (n + .1), phone = vw <= 820, rise = 1 - out(span(p, .05, .19), 3);
  pagesTitle.style.transform = `translateY(${-span(p, 0, .2) * vh * .22}px)`; fade(pagesTitle, 1 - smooth(span(p, .13, .19)));
  pageEls.forEach((el, i) => { // the front window tips over the lens; the rest wait in line behind it
    const d = i - f, seen = d > -1.05 && d < 4.2; el.style.visibility = seen ? 'visible' : 'hidden'; if (!seen) return;
    const go = d < 0 ? smooth(clamp(-d)) : 0, back = Math.max(0, d), sx = phone ? 22 : 118, sy = phone ? -40 : -58;
    el.style.zIndex = 20 - i; el.style.transform = `translate(-50%,-50%) translate3d(${back * sx - go * vw * (i % 2 ? -.95 : .95)}px,${back * sy + go * vh * .35 + rise * vh * (1.05 + i * .16)}px,${-back * 210 + go * 260}px) rotateX(${back ? 5 : 0}deg) rotateY(${-6 + go * (i % 2 ? 26 : -26)}deg) rotateZ(${go * (i % 2 ? 12 : -12)}deg)`;
    el.lastElementChild.style.opacity = clamp(1 - back * 2.4);
  });
}

const says = $$('.vs-copy > *'), tagL = $('.tag-l'), tagR = $('.tag-r'), hint = $('.hint'), race = $('.race'), seamEl = $('.seam'), claudeCut = $('.claude .shot'), clocks = $$('.clock'), tracks = $$('.track i'), lanes = $$('.lane'), sync = $('.sync');
// The real cut positions, found in both renders. Both strips are driven by the one playing video.
const FRAMES = 285, CUTS = [0, 6, 11, 60, 64, 153, 175, 199, 219, 242, FRAMES], rows = $$('.sync span').map(s => {
  const clips = CUTS.slice(0, -1).map((a, i) => { const c = document.createElement('i'); c.style.left = a / FRAMES * 100 + '%'; c.style.width = `calc(${(CUTS[i + 1] - a) / FRAMES * 100}% - 2px)`; return c; }), head = document.createElement('u');
  s.append(...clips, head); return { s, clips, head, w: 0 };
});
function comparison(p, now) {
  if (!versus) { says.forEach((el, i) => fade(el, i === 3 ? 1 : 0)); fade(race, 1); return; }
  if (!motion) { p = .15; now = 0; } // without motion: both renders, side by side, on one frame
  const s = versus.draw(p, now, slot);
  const at = [[-.1, -.05, .17, .2], [.2, .23, .33, .36], [.36, .39, .55, .58], [.63, .67, 2, 3]]; says.forEach((el, i) => { const v = window01(p, ...at[i]); fade(el, v); el.style.transform = `translateY(${(1 - v) * (p > (at[i][2] + at[i][1]) / 2 ? -22 : 22)}px)`; });
  const tags = Math.max(window01(p, .08, .12, .2, .24), window01(p, .47, .5, .57, .6)); fade(tagL, tags); fade(tagR, tags);
  if (tags > 0) { const top = y => y - s.h / 2 + 14; if (s.meet < .5) { tagL.style.transform = `translate(${s.L.x - s.w / 2 + 14}px,${top(s.L.y)}px)`; tagR.style.transform = `translate(${s.R.x - s.w / 2 + 14}px,${top(s.R.y)}px)`; } else if (vw <= 820) { tagL.style.transform = `translate(${s.x0 + 10}px,${top(s.cy)}px)`; tagR.style.transform = `translate(${s.x0 + s.whole - 10}px,${top(s.cy)}px) translateX(-100%)`; } else { tagL.style.transform = `translate(${s.seamX - 12}px,${top(s.cy)}px) translateX(-100%)`; tagR.style.transform = `translate(${s.seamX + 12}px,${top(s.cy)}px)`; } }
  const lineOn = window01(p, .33, .37, .61, .63); fade(seamEl, lineOn);
  if (lineOn) { seamEl.style.height = s.h + 'px'; seamEl.style.transform = `translate(${s.seamX - 1}px,${s.cy - s.h / 2}px)`; }
  const strip = window01(p, .06, .12, .2, .26); fade(sync, strip);
  if (strip) { const f = film.currentTime * 24, k = CUTS.findLastIndex(c => c <= f + .5); for (const r of rows) { r.w ||= r.s.clientWidth; r.head.style.transform = `translateX(${f / FRAMES * r.w}px)`; if (r.k !== k) { r.clips[r.k]?.classList.remove('on'); r.clips[k]?.classList.add('on'); r.k = k; } } }
  fade(hint, window01(p, .37, .41, .54, .58)); if (motion) racing(p);
}
// Both clocks run at the same speed. Claude's stops at its real time, the other keeps going.
const HUMAN = 600, CLAUDE = 26, clockText = m => m < 60 ? `${Math.floor(m)} min` : `${Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, '0')} min`;
function racing(p) {
  const show = smooth(span(p, .655, .7)); fade(race, show); if (!show) return;
  const t = HUMAN * Math.pow(span(p, .7, .92), 2.3), ends = [HUMAN, CLAUDE], final = ['10+ hours', 'Under 30 min'];
  lanes[1].style.transform = `translateX(${(1 - out(span(p, .655, .71))) * vw * .3}px)`;
  ends.forEach((end, i) => { const over = t >= end, text = over ? final[i] : clockText(t); if (clocks[i].textContent !== text) clocks[i].textContent = text; lanes[i].classList.toggle('over', over); tracks[i].style.transform = `scaleX(${Math.min(t, end) / HUMAN})`; });
}

const door = $('.door'), filmBox = $('.film-box'), demo = $('#demo'), sound = $('.sound');
function launch(p) { const e = out(span(p, 0, .24), 3); filmBox.style.transform = `perspective(1400px) translateY(${(1 - e) * vh * .3}px) scale(${lerp(.62, 1, e)}) rotateY(${(1 - e) * -28}deg) rotateZ(${(1 - e) * 7}deg)`; }

/* ---------- pointer and buttons ---------- */
for (const [text, names] of ASKS) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text }); b.setAttribute('aria-pressed', 'false'); $('.asks').append(b);
  b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; $$('.asks button').forEach(x => x.setAttribute('aria-pressed', String(x === b && on))); flock.pick(on ? names : null); const u = $('.used'); u.textContent = ''; if (on) { const s = document.createElement('b'); s.textContent = names.map(n => flock.tiles.find(t => t.name === n)?.title).filter(Boolean).join(', '); u.append(s); } dirty = 90; });
}
$('#open .stage').addEventListener('pointermove', e => {
  const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (e.pointerType === 'mouse') flock.point(x / r.width * 2 - 1, y / r.height * 2 - 1);
  const t = commands.classList.contains('on') || !motion ? flock.at(x, y - (motion ? 0 : $('#flock').offsetTop)) : null; tip.style.opacity = t ? '1' : '0'; if (!t) return;
  $('b', tip).textContent = t.title; $('span', tip).textContent = t.text; tip.style.transform = `translate(${clamp(x + 16, 8, r.width - 260)}px,${y > r.height * .6 ? y - 104 : y + 20}px)`;
});
$('#open .stage').addEventListener('pointerleave', () => { tip.style.opacity = '0'; flock.point(0, 0); });
$('#end .stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse') flockEnd.point(e.clientX / vw * 2 - 1, e.clientY / vh * 2 - 1); });
if (versus) {
  const grab = e => { const w = glCanvas.clientWidth, h = glCanvas.clientHeight, whole = Math.min(w * (w <= 820 ? .94 : .8), h * (w <= 820 ? .5 : .66) * 16 / 9); versus.grab(clamp((e.clientX - (w - whole) / 2) / whole)); };
  glCanvas.addEventListener('pointermove', grab); glCanvas.addEventListener('pointerdown', grab); for (const k of ['pointerleave', 'pointerup', 'pointercancel']) glCanvas.addEventListener(k, e => { if (k === 'pointerleave' || e.pointerType !== 'mouse') versus.grab(null); });
}
sound.addEventListener('click', () => { const on = demo.muted; if (on) demo.currentTime = 0; demo.muted = !on; demo.play().catch(() => 0); sound.textContent = on ? 'Mute' : 'Play with sound'; sound.setAttribute('aria-pressed', String(on)); });

/* ---------- one loop for everything ---------- */
let y = scrollY, dirty = 60, last = 0;
function tick(ms) {
  requestAnimationFrame(tick); const now = ms / 1000, dt = Math.min(.05, now - last); last = now;
  const goal = scrollY; y = Math.abs(goal - y) < .4 || !motion ? goal : y + (goal - y) * (1 - Math.exp(-dt * 11)); bar.draw(goal); // scenes trail the scroll a touch, which rounds off wheel steps
  const on = id => near(id, y);
  if (motion) {
    if (on('open')) opening(progress('open', y), now); if (on('edit')) { preload(); request(progress('edit', y), now); } if (on('pages')) pages(progress('pages', y)); if (on('film')) launch(progress('film', y)); if (on('end')) { const e = smooth(span(progress('end', y), .42, .72)); fade(door, e); door.style.transform = `translateY(${(1 - e) * 60}px)`; } if (on('end')) flockEnd.draw(1 - smooth(span(progress('end', y), 0, .85)), now, { white: true });
    play(cut, on('edit') && progress('edit', y) > .7);
  } else if (dirty-- > 0) { flock.draw(0, 0, { still: true }); flockEnd.draw(0, 0, { still: true, white: true }); }
  if (on('versus')) { if (motion) { play(film, true); play(claudeCut, progress('versus', y) > .6); } comparison(progress('versus', y), now); } else { play(film, false); play(claudeCut, false); }
  if (!motion) return; play(demo, on('film')); if (!on('film') && !demo.muted) sound.click();
}
document.fonts.ready.then(() => { measure(); dirty = 60; }); measure(); addEventListener('load', measure);
let timer; new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { measure(); dirty = 60; }, 120); }).observe(document.body);
if (!motion) { cut.controls = demo.controls = true; film.preload = 'auto'; film.addEventListener('loadedmetadata', () => { film.currentTime = 1.5; }); }
requestAnimationFrame(tick); requestAnimationFrame(() => $$('.trim').forEach(t => t.classList.add('in')));

/* comparison rows slide in from both sides and meet */
if (motion) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const k = [...e.target.children], o = { duration: 700, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }; k[0].animate([{ transform: 'translateX(-14vw)', opacity: 0 }, {}], o); k[2]?.animate([{ transform: 'translateX(14vw)', opacity: 0 }, {}], o); k[1]?.animate([{ opacity: 0 }, {}], { ...o, delay: 180 }); }), { rootMargin: '0px 0px -12% 0px' });
  $$('.duel .row').forEach(r => io.observe(r));
}

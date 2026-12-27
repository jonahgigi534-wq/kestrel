// The header, and everything that depends on whether Kestrel is in the Store yet.
// When the Store page is live, put its link here. The download buttons on every page follow.
const STORE_URL = '';

const HOME = 'https://jonahgigi534-wq.github.io/kestrel/';
const get = document.querySelector('.get'), button = get.querySelector('button');
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));

function link(href, className = '') { const a = document.createElement('a'); a.href = href; a.className = className; return a; }

if (STORE_URL) {
  const row = get.querySelector('.win'), a = link(STORE_URL); a.innerHTML = '<b>Windows</b><small>From the Microsoft Store</small>'; row.replaceChildren(a);
  const door = document.querySelector('.door-get');
  if (door) { door.href = STORE_URL; door.textContent = 'Download for Windows'; document.querySelector('.soon').textContent = 'Kestrel is in the Microsoft Store, for Windows 10 and 11.'; }
}

// Kestrel runs on a PC, so a phone gets a way to pass the page on instead of a download.
async function send() {
  const page = { title: 'Kestrel', text: 'Kestrel, a video editor for Windows', url: HOME };
  if (navigator.share) { try { await navigator.share(page); } catch { /* closed without sending */ } return; }
  try { await navigator.clipboard.writeText(HOME); button.textContent = 'Link copied'; } catch { prompt('Copy this link', HOME); return; }
  setTimeout(() => { button.textContent = 'Send to my PC'; }, 2000);
}

function open(on) { get.classList.toggle('open', on); button.setAttribute('aria-expanded', String(on)); }

if (phone) {
  button.textContent = 'Send to my PC'; button.removeAttribute('aria-expanded'); button.removeAttribute('aria-controls'); get.querySelector('ul').remove(); button.addEventListener('click', send);
  const door = document.querySelector('.door-get'); if (door && STORE_URL) { door.textContent = 'Send to my PC'; door.addEventListener('click', e => { e.preventDefault(); void send(); }); }
} else {
  button.addEventListener('click', () => open(!get.classList.contains('open')));
  get.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); button.focus(); } });
  get.addEventListener('focusout', e => { if (!get.contains(e.relatedTarget)) open(false); });
  document.addEventListener('pointerdown', e => { if (!get.contains(e.target)) open(false); });
}

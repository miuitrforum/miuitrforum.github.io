// Üye adının / avatarının üzerine gelince açılan kart (referans forumdaki "member tooltip")
import { api } from './api.js';
import { esc, num, avatar, toast, errMsg, TICK } from './util.js';
import { barsHtml, pointsOf, ageOf, longDate } from './profilecard.js';

const OPEN_DELAY = 450;
const CLOSE_DELAY = 250;
const cache = new Map();
let tip = null; let openT = 0; let closeT = 0; let anchor = null;

const nameFrom = (a) => decodeURIComponent((a.getAttribute('href') || '').replace(/^#\/u\//, '').split('?')[0]);

async function load(name) {
  if (!cache.has(name)) cache.set(name, api.profile(name).catch(() => null));
  return cache.get(name);
}

function html(u, following) {
  const me = api.me();
  const age = u.show_birth_year === false ? null : (u.profile_age ?? ageOf(u.birth_date));
  const line2 = [u.title && esc(u.title), age && `${age}`, u.location && `<span class="k">Konum</span> ${esc(u.location)}`].filter(Boolean).join(' · ');
  const href = `#/u/${encodeURIComponent(u.username)}`;
  return `<div class="mt-top"><a class="glow" href="${href}">${avatar(u, 96)}</a><div style="min-width:0">
      <div class="mt-name"><a class="role-${esc(u.role)}" href="${href}">${esc(u.username)}</a>${u.verified ? TICK : ''}</div>
      <div class="mt-bars">${barsHtml(u)}</div>
      ${line2 ? `<div class="mt-line">${line2}</div>` : ''}
      <div class="mt-line"><span class="k">Katılım:</span> ${longDate(u.created_at)}</div>
      ${u.devices?.length ? `<div class="mt-line"><span class="k">Cihaz:</span> ${esc(u.devices[0])}</div>` : ''}
    </div></div>
    <div class="mt-stats"><div><span>Mesajlar</span><b>${num(u.post_count)}</b></div><div><span>Beğeni puanı</span><b>${num(u.like_count)}</b></div><div><span>Puanlar</span><b>${num(pointsOf(u))}</b></div></div>
    <div class="mt-act">${me && me.id !== u.id ? `<button class="btn sm" data-follow>${following ? '✓ Takip ediliyor' : 'Takip et'}</button>` : ''}<a class="btn sm" href="${href}">Profili gör</a>${me && me.id !== u.id ? `<a class="btn sm" href="#/chat">Sohbete git</a>` : ''}</div>`;
}

function place(a) {
  const r = a.getBoundingClientRect();
  const w = tip.offsetWidth; const h = tip.offsetHeight;
  let left = Math.min(Math.max(8, r.left + scrollX - 20), scrollX + innerWidth - w - 8);
  const up = r.bottom + h + 12 > innerHeight && r.top > h + 12;
  tip.classList.toggle('up', up);
  tip.style.left = `${left}px`;
  tip.style.top = `${up ? r.top + scrollY - h - 10 : r.bottom + scrollY + 10}px`;
  tip.style.setProperty('--ax', `${Math.min(w - 24, Math.max(12, r.left + scrollX - left + Math.min(r.width, 60) / 2 - 6))}px`);
}

function close() { tip?.remove(); tip = null; anchor = null; }

async function open(a) {
  const name = nameFrom(a);
  if (!name) return;
  const u = await load(name);
  if (!u || anchor !== a) return;
  const me = api.me();
  const following = me && me.id !== u.id ? await api.isFollowing(u.id).catch(() => false) : false;
  if (anchor !== a) return;
  close(); anchor = a;
  tip = document.createElement('div');
  tip.className = 'mtip';
  tip.innerHTML = html(u, following);
  document.body.append(tip);
  place(a);
  tip.addEventListener('mouseenter', () => clearTimeout(closeT));
  tip.addEventListener('mouseleave', () => { closeT = setTimeout(close, CLOSE_DELAY); });
  tip.querySelector('[data-follow]')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await api.follow(u.id, !following); cache.delete(name); toast(following ? 'Takip bırakıldı' : 'Takip ediliyor'); close(); } catch (err) { toast(errMsg(err), 'err'); e.target.disabled = false; }
  });
}

export function initHoverCards() {
  if (matchMedia('(hover: none)').matches) return;
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest('a[href^="#/u/"]');
    if (!a || a.closest('.mtip') || a.closest('.prof-side')) return;
    if (a === anchor) { clearTimeout(closeT); return; }
    clearTimeout(openT);
    anchor = a;
    openT = setTimeout(() => open(a), OPEN_DELAY);
  });
  document.addEventListener('mouseout', (e) => {
    const a = e.target.closest('a[href^="#/u/"]');
    if (!a || a.contains(e.relatedTarget)) return;
    clearTimeout(openT);
    if (!tip) { anchor = null; return; }
    closeT = setTimeout(close, CLOSE_DELAY);
  });
  window.addEventListener('hashchange', () => { clearTimeout(openT); close(); });
}

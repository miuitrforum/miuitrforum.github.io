// Uygulama: yönlendirme, üst bar, kenar çubuğu, bildirimler, tema
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, ago, num, avatar, userLink, toast, errMsg, $, $$ } from './util.js';
import * as V from './views.js';
import * as F from './forms.js';
import { profile } from './profile.js';
import { account } from './account.js';
import { initHoverCards } from './hovercard.js';
import { whatsNew, onlinePage, setOnline } from './pages.js';
import { adSlot, fillAds, onPageView, initAds } from './ads.js';

const ROUTES = [
  [/^\/?$/, V.home, 'home'],
  [/^\/f\/([\w-]+)$/, V.forum, 'home', ['slug']],
  [/^\/t\/(\d+)$/, V.topic, 'home', ['id']],
  [/^\/roms$/, V.roms, 'roms'],
  [/^\/new-posts$/, V.newPosts, 'new-posts'],
  [/^\/whats-new$/, whatsNew, 'whats-new'],
  [/^\/online$/, onlinePage, 'members'],
  [/^\/search$/, V.search, ''],
  [/^\/members$/, V.members, 'members'],
  [/^\/u\/([^/]+)$/, profile, 'members', ['name'], true],
  [/^\/account(?:\/(\w+))?$/, account, '', ['sec'], true],
  [/^\/new$/, F.compose, '', [], true],
  [/^\/chat$/, F.chat, 'chat', [], true],
  [/^\/login$/, F.login, '', [], true],
  [/^\/register$/, F.register, '', [], true],
  [/^\/rules$/, V.rules, ''],
  [/^\/privacy$/, V.privacy, ''],
];

const view = $('#view');
let cleanup = null;
let renderId = 0;
let lastPath = null;

function parse(hash) {
  let raw = hash.replace(/^#/, '') || '/';
  if (!raw.startsWith('/')) raw = '/'; // ör. şifre sıfırlama dönüşündeki #access_token=… adresi
  const [path, qs = ''] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs)) };
}

/** Sayfaya git; force=true aynı adresi yeniden çizer */
function go(hash, force = false) {
  if (location.hash === hash || (!location.hash && hash === '#/')) { if (force) render(); }
  else location.hash = hash;
}

async function render() {
  const id = ++renderId;
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const { path, query } = parse(location.hash);
  const match = ROUTES.find(([re]) => re.test(path));
  $('#nav').classList.remove('open'); $('#searchForm').classList.remove('open');
  document.title = `${SITE.name} — ${SITE.tagline}`;
  if (!match) { view.innerHTML = '<div class="card"><div class="empty"><h2>Sayfa bulunamadı</h2><a class="btn" href="#/">Ana sayfa</a></div></div>'; return; }
  const [re, fn, nav, keys = [], full = false] = match;
  const m = path.match(re);
  const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const params = Object.fromEntries(keys.map((k, i) => [k, m[i + 1] === undefined ? undefined : dec(m[i + 1])]));
  if (query.p !== undefined) query.p = String(Math.max(1, Math.floor(+query.p) || 1));
  $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === nav));
  $('.layout').classList.toggle('full', full);
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  if (!query.post) window.scrollTo(0, 0);
  // Her çizim kendi kabına yazar: yavaş gelen eski sayfa, yenisinin üstüne yazamaz
  const host = document.createElement('div');
  host.style.display = 'contents';
  view.replaceChildren(host);
  try {
    const c = await fn(host, { params, query, go });
    if (id === renderId) cleanup = c; else if (typeof c === 'function') c();
  } catch (err) {
    if (id !== renderId) return;
    host.innerHTML = `<div class="card"><div class="empty"><h2>Bir sorun oluştu</h2><p>${esc(errMsg(err))}</p><button class="btn" onclick="location.reload()">Yeniden dene</button></div></div>`;
  }
  if (id !== renderId) return;
  if (!full) await sidebar();
  if (id !== renderId) return;
  const top = $('#adTop'); if (top) top.innerHTML = adSlot('top');
  const bot = $('#adBottom'); if (bot) bot.innerHTML = adSlot('bottom');
  for (const id of ['railLeft', 'railRight']) { const r = $(`#${id}`); if (r && !r.dataset.done) { r.innerHTML = adSlot(id, 'rail-ad'); r.dataset.done = r.innerHTML ? '1' : ''; } }
  fillAds();
  if (path !== lastPath) { lastPath = path; onPageView(); } // yeniden çizim sayfa görüntülemesi sayılmaz
  api.setPage({ path: location.hash || '#/', title: (document.title.startsWith(SITE.name) ? 'Forumlar' : document.title.replace(` — ${SITE.name}`, '')).slice(0, 80) });
}

// ---------- Üst bar ----------
function header() {
  const me = api.me();
  const area = $('#userArea');
  if (!me) {
    area.innerHTML = '<a class="btn sm ghost" href="#/login">Giriş</a><a class="btn sm pri" href="#/register">Kayıt ol</a>';
    return;
  }
  area.innerHTML = `
    <a class="btn sm pri" href="#/new" title="Yeni konu">＋ Konu</a>
    <div class="dd" id="notifDd"><button class="icon-btn" id="notifBtn" aria-label="Bildirimler">🔔<span class="badge" id="notifBadge" hidden></span></button>
      <div class="dd-menu" id="notifMenu"><div class="empty sm">Yükleniyor…</div></div></div>
    <div class="dd" id="userDd"><button class="icon-btn" style="padding:0;overflow:hidden" aria-label="Hesabım">${avatar(me, 36)}</button>
      <div class="dd-menu">
        <div style="padding:8px 12px"><b>${esc(me.username)}</b><div class="hint">${num(me.post_count)} mesaj</div></div>
        <a href="#/u/${encodeURIComponent(me.username)}">👤 Profilim</a>
        <a href="#/account/detaylar">🪪 Kişisel detaylar</a>
        <a href="#/account/guvenlik">🛡️ Şifre ve güvenlik</a>
        <a href="#/account/tercihler">⚙️ Tercihler</a>
        <button id="logoutBtn">🚪 Çıkış yap</button>
      </div></div>`;
  $('#logoutBtn').addEventListener('click', async () => { await api.signOut(); toast('Çıkış yapıldı'); go('#/'); });
  $('#notifBtn').addEventListener('click', openNotifs);
  refreshNotifs();
}

let notifCache = [];
async function refreshNotifs() {
  if (!api.me()) return;
  try {
    notifCache = await api.notifications();
    const unread = notifCache.filter((n) => !n.read).length;
    const b = $('#notifBadge');
    if (b) { b.hidden = !unread; b.textContent = unread > 9 ? '9+' : unread; }
  } catch { /* bildirimler kritik değil */ }
}
async function openNotifs() {
  const menu = $('#notifMenu');
  menu.innerHTML = notifCache.length
    ? notifCache.map((n) => `<a class="${n.read ? '' : 'unread'}" href="${n.topic ? `#/t/${n.topic.id}` : `#/u/${encodeURIComponent(n.actor?.username || '')}`}">
        <b>${esc(n.actor?.username || 'Biri')}</b> ${n.kind === 'like' ? 'mesajını beğendi 👍' : n.kind === 'follow' ? 'seni takip etmeye başladı 👣' : 'konuna cevap yazdı 💬'}
        <div class="hint">${esc(n.topic?.title || '')} · ${ago(n.created_at)}</div></a>`).join('')
    : '<div class="empty sm" style="padding:20px">Bildirim yok</div>';
  if (notifCache.some((n) => !n.read)) { await api.markRead(); notifCache = notifCache.map((n) => ({ ...n, read: true })); $('#notifBadge').hidden = true; }
}

// ---------- Kenar çubuğu ----------
let online = { users: [], guests: 0 };
let sideCache = { at: 0, stats: null, latest: [] };
async function sidebar() {
  const side = $('#side');
  if (Date.now() - sideCache.at > 60_000) {
    try {
      const [stats, latest] = await Promise.all([api.stats(), api.topics({ sort: 'new', page: 1 })]);
      sideCache = { at: Date.now(), stats, latest: latest.items.slice(0, 6) };
    } catch { /* kenar çubuğu boş kalabilir */ }
  }
  const s = sideCache.stats || {};
  side.innerHTML = `
    <div class="card"><div class="card-h"><h3>📊 İstatistikler</h3></div><div class="card-b">
      <div class="stat-grid"><div class="stat"><b>${num(s.topics)}</b><span>Konu</span></div><div class="stat"><b>${num(s.posts)}</b><span>Mesaj</span></div>
      <div class="stat"><b>${num(s.users)}</b><span>Üye</span></div><div class="stat"><b id="onlineCount">${num(online.users.length + online.guests)}</b><span>Çevrimiçi</span></div></div>
      ${s.newest ? `<p class="sm" style="margin:12px 0 0">En yeni üye: ${userLink({ username: s.newest })}</p>` : ''}
    </div></div>
    <div class="card"><div class="card-h"><h3><span class="dot"></span>Şu an çevrimiçi</h3></div><div class="card-b" id="onlineBox">${onlineHtml()}</div></div>
    <div class="card"><div class="card-h"><h3>🆕 Son konular</h3></div><div class="card-b">
      ${sideCache.latest.map((t) => `<div class="mini-topic">${avatar(t.author, 30)}<div style="min-width:0"><a class="t" href="#/t/${t.id}">${V.prefixTag(t.prefix)}${esc(t.title)}</a><span class="hint">${esc(t.author?.username || '')} · ${ago(t.created_at)}</span></div></div>`).join('') || '<span class="muted">Henüz konu yok</span>'}
    </div></div>
    ${adSlot('side')}
    ${api.me() ? '' : '<div class="card"><div class="card-b" style="text-align:center"><b>Aramıza katıl!</b><p class="sm muted">Soru sor, ROM paylaş, sohbete katıl.</p><a class="btn pri" style="width:100%" href="#/register">Ücretsiz kayıt ol</a></div></div>'}`;
}
const onlineHtml = () => `<div class="online">${online.users.map((u) => userLink(u)).join('') || '<span class="muted">Kimse yok</span>'}</div>
  <p class="hint" style="margin:10px 0 0"><a href="#/online" style="color:var(--acc)">Tümünü gör →</a> · Toplam ${online.users.length + online.guests} (Üye: ${online.users.length}, ziyaretçi: ${online.guests})</p>`;

let stopPresence = null;
function startPresence() {
  stopPresence?.();
  stopPresence = api.presence((o) => {
    online = o;
    setOnline(o);
    const box = $('#onlineBox'); if (box) box.innerHTML = onlineHtml();
    const c = $('#onlineCount'); if (c) c.textContent = num(o.users.length + o.guests);
  });
}

// ---------- Başlatma ----------
function bindChrome() {
  $('#year').textContent = new Date().getFullYear();
  $('#themeBtn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch { /* yok say */ }
  });
  $('#menuBtn').addEventListener('click', () => { $('#nav').classList.toggle('open'); $('#searchForm').classList.toggle('open'); });
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (q) go(`#/search?q=${encodeURIComponent(q)}`);
  });
  document.addEventListener('click', (e) => {
    const dd = e.target.closest('.dd');
    $$('.dd.open').forEach((d) => { if (d !== dd) d.classList.remove('open'); });
    if (dd && e.target.closest('.icon-btn')) dd.classList.toggle('open');
    else if (dd && e.target.closest('a,button')) dd.classList.remove('open');
  });
  window.addEventListener('hashchange', render);
  // Zaten bulunulan sayfanın linkine tıklanınca hashchange tetiklenmez; yine de sayfayı yenile
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); render(); }
  });
  setInterval(refreshNotifs, 60_000);
}

// Yeni yayın çıktıysa sayfayı bir kez kendiliğinden yeniler (tarayıcı önbelleği eski sürümü göstermesin)
const BUILD = document.querySelector('meta[name="build"]')?.content || '';
const UPDATE_CHECK_MS = 5 * 60 * 1000;
async function checkUpdate() {
  try {
    const html = await (await fetch(`./index.html?b=${Date.now()}`, { cache: 'no-store' })).text();
    const live = html.match(/<meta name="build" content="(\w+)">/)?.[1];
    if (!live || !BUILD || live === BUILD) return;
    if (sessionStorage.getItem('reloadedFor') === live) return; // aynı sürüm için tek sefer
    // Yazı yazılırken veya pencere açıkken yenileme yapma; sonraki kontrolde tekrar dene
    const busy = [...document.querySelectorAll('textarea, input[type=text], input:not([type])')].some((e) => e.value.trim())
      || document.querySelector('.modal-bg, .ipop, .lbox');
    if (busy) return;
    sessionStorage.setItem('reloadedFor', live);
    location.reload();
  } catch { /* çevrimdışıyken sessizce geç */ }
}

async function main() {
  checkUpdate();
  setInterval(checkUpdate, UPDATE_CHECK_MS);
  bindChrome();
  initHoverCards();
  initAds();
  $('#demoBar').hidden = api.mode !== 'demo';
  await api.init();
  header();
  startPresence();
  api.onAuth(() => { header(); startPresence(); sideCache.at = 0; render(); });
  render();
}

main();

// Konu içindeki küçük resme tıklanınca tam boyutu gösterir
document.addEventListener('click', (e) => {
  const img = e.target.closest?.('.p-body .p-img');
  if (!img) return;
  const box = document.createElement('div');
  box.className = 'lbox';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Görsel');
  box.innerHTML = '<button class="btn sm lbox-x" aria-label="Kapat">✕</button><img alt=""><a class="btn sm lbox-o" target="_blank" rel="noopener">Orijinalini aç ↗</a>';
  box.querySelector('img').src = img.src;
  box.querySelector('.lbox-o').href = img.src;
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (ev) => { if (ev.key === 'Escape') close(); };
  box.addEventListener('click', (ev) => { if (!ev.target.closest('.lbox-o')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
});

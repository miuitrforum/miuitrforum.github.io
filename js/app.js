// Uygulama: yönlendirme, üst bar, kenar çubuğu, bildirimler, tema
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, ago, num, avatar, userLink, toast, errMsg, $, $$ } from './util.js';
import * as V from './views.js';
import * as F from './forms.js';
import * as L from './forumlist.js';
import { icon } from './icons.js';
import { profile } from './profile.js';
import { account } from './account.js';
import { messages } from './messages.js';
import { initHoverCards } from './hovercard.js';
import { whatsNew, onlinePage, setOnline } from './pages.js';
import * as C from './catalog.js';
import { countVisit } from './sayac.js';
import { visits } from './ziyaret.js';
import { adSlot, fillAds, onPageView, initAds } from './ads.js';
import { initAtmosfer } from './atmosfer.js';

const ROUTES = [
  [/^\/?$/, L.home, 'home'],
  [/^\/forums$/, L.forums, 'forums'],
  [/^\/c\/(\d+)$/, L.category, 'forums', ['id']],
  [/^\/f\/([\w-]+)$/, L.forum, 'forums', ['slug']],
  [/^\/t\/(\d+)$/, V.topic, 'forums', ['id']],
  [/^\/roms$/, V.roms, 'roms'],
  [/^\/phones$/, C.phones, 'phones'],
  [/^\/chips$/, C.chips, 'chips'],
  [/^\/tools$/, C.tools, 'tools'],
  [/^\/streaks$/, C.streaks, 'streaks'],
  [/^\/waves$/, C.waves, 'waves'],
  [/^\/new-posts$/, V.newPosts, 'forums'],
  [/^\/whats-new$/, whatsNew, 'whats-new'],
  [/^\/online$/, onlinePage, 'members'],
  [/^\/search$/, V.search, ''],
  [/^\/members$/, V.members, 'members'],
  [/^\/u\/([^/]+)$/, profile, 'members', ['name'], true],
  [/^\/account(?:\/(\w+))?$/, account, '', ['sec'], true],
  [/^\/new$/, F.compose, '', [], true],
  [/^\/chat$/, F.chat, 'members', [], true],
  [/^\/messages(?:\/([^/]+))?$/, messages, '', ['name'], true],
  [/^\/login$/, F.login, '', [], true],
  [/^\/reset$/, F.resetPassword, '', [], true],
  [/^\/register$/, F.register, '', [], true],
  [/^\/ziyaret$/, visits, ''],
  [/^\/rules$/, V.rules, ''],
  [/^\/privacy$/, V.privacy, ''],
  [/^\/contact$/, V.contact, ''],
  [/^\/help$/, V.help, ''],
  [/^\/disclaimer$/, V.disclaimer, ''],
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

/** Açık alt menüleri kapatır (keep verilirse o açık kalır) */
function closeNavMenus(keep) {
  $$('#nav .nv.open').forEach((n) => { if (n === keep) return; n.classList.remove('open'); $('.nv-t', n).setAttribute('aria-expanded', 'false'); });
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
  // Menüde kendi bağlantısı olan bölümler (FMKOS Prime, APK) doğrudan işaretlenir
  const direct = $$('#nav a').find((a) => a.getAttribute('href') === `#${path}`);
  const current = direct && (direct.closest('.nv')?.querySelector('a') || direct); // alt menüdeyse üst başlığı işaretle
  $$('#nav a[data-nav]').forEach((a) => a.classList.toggle('on', current ? a === current : a.dataset.nav === nav));
  closeNavMenus();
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
  if (path !== lastPath) { lastPath = path; onPageView(); countVisit(path, api.me()?.role === 'admin'); } // yeniden çizim sayfa görüntülemesi sayılmaz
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
    <a class="btn sm pri" href="#/new" title="Konu aç">${icon('edit', 14)}<span>Konu aç</span></a>
    <a class="icon-btn" href="#/messages" title="Özel mesajlar" aria-label="Özel mesajlar">${icon('mail', 17)}<span class="badge" id="dmBadge" hidden></span></a>
    <a class="icon-btn" href="#/whats-new?tab=profil" title="Profil mesajları" aria-label="Profil mesajları">${icon('chat', 17)}</a>
    <div class="dd" id="notifDd"><button class="icon-btn" id="notifBtn" aria-label="Bildirimler">${icon('bell', 17)}<span class="badge" id="notifBadge" hidden></span></button>
      <div class="dd-menu" id="notifMenu"><div class="empty sm">Yükleniyor…</div></div></div>
    <div class="dd" id="userDd"><button class="icon-btn" style="padding:0;overflow:hidden" aria-label="Hesabım">${avatar(me, 36)}</button>
      <div class="dd-menu">
        <div style="padding:8px 12px"><b>${esc(me.username)}</b><div class="hint">${num(me.post_count)} mesaj</div></div>
        <a href="#/u/${encodeURIComponent(me.username)}">Profilim</a>
        ${me.role === 'admin' ? '<a href="#/ziyaret">Ziyaretçiler</a>' : ''}
        <a href="#/messages">Mesajlarım</a>
        <a href="#/account/detaylar">Kişisel detaylar</a>
        <a href="#/account/guvenlik">Şifre ve güvenlik</a>
        <a href="#/account/tercihler">Tercihler</a>
        <button id="logoutBtn">Çıkış yap</button>
      </div></div>`;
  $('#logoutBtn').addEventListener('click', async () => { await api.signOut(); toast('Çıkış yapıldı'); go('#/'); });
  $('#notifBtn').addEventListener('click', openNotifs);
  refreshNotifs();
  startDm();
  countStreak(me);
}

/** Günlük seri: üye günde bir kez sayılır */
function countStreak(me) {
  const mark = `${me.id}:${new Date().toLocaleDateString('sv', { timeZone: 'Europe/Istanbul' })}`;
  try { if (localStorage.getItem('seriGunu') === mark) return; } catch { /* gizli mod: her açılışta sorulur */ }
  api.touchStreak().then(() => { try { localStorage.setItem('seriGunu', mark); } catch { /* yok say */ } }).catch(() => { /* kritik değil */ });
}

// ---------- Özel mesaj sayacı ve anlık bildirim ----------
let dmUnsub = null;
async function refreshDm() {
  const b = $('#dmBadge');
  if (!b || !api.me()) return;
  try { const n = await api.dmUnread(); b.hidden = !n; b.textContent = n > 9 ? '9+' : n; } catch { /* kritik değil */ }
}
function startDm() {
  if (dmUnsub) { dmUnsub(); dmUnsub = null; }
  if (!api.me()) return;
  refreshDm();
  dmUnsub = api.dmSubscribe(async (m) => {
    if (m.recipient_id !== api.me()?.id) return;
    const inThread = location.hash.startsWith('#/messages/');
    if (!inThread) {
      const u = await api.userById(m.sender_id).catch(() => null);
      toast(`✉️ ${u?.username || 'Bir üye'}: ${m.body.slice(0, 60)}`);
    }
    setTimeout(refreshDm, 400);
  });
}
window.addEventListener('dm:read', refreshDm);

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
let sideCache = { at: 0, stats: null, wall: [] };
const STAFF_ROLES = new Set(['admin', 'mod']);
const ROLE_NAME = { admin: 'Yönetici', mod: 'Moderatör' };
const SIDE_TTL_MS = 60_000;

async function sidebar() {
  const side = $('#side');
  if (Date.now() - sideCache.at > SIDE_TTL_MS) {
    const [stats, wall] = await Promise.all([api.stats().catch(() => null), api.profilePosts({ limit: 5 }).catch(() => [])]);
    sideCache = { at: Date.now(), stats, wall };
  }
  const s = sideCache.stats || {};
  side.innerHTML = `
    <div class="card side-blk"><div class="card-h"><h3><a href="#/online">Çevrimiçi yöneticiler</a></h3></div><div class="card-b" id="staffBox">${staffHtml()}</div></div>
    <div class="card side-blk"><div class="card-h"><h3><a href="#/online">Çevrimiçi üyeler</a></h3></div><div class="card-b side-online" id="onlineBox">${onlineHtml()}</div></div>
    ${adSlot('sideMid', 'side-tall')}
    <div class="card side-blk"><div class="card-h"><h3><a href="#/whats-new?tab=profil">Profil mesajları</a></h3></div><div class="card-b">${wallHtml(sideCache.wall)}</div></div>
    <div class="card side-blk"><div class="card-h"><h3>İstatistikler</h3></div><div class="card-b"><dl class="side-dl">
      <div><dt>Konular</dt><dd>${num(s.topics)}</dd></div><div><dt>Mesajlar</dt><dd>${num(s.posts)}</dd></div>
      <div><dt>Üyeler</dt><dd>${num(s.users)}</dd></div>${s.newest ? `<div><dt>Son üye</dt><dd>${userLink({ username: s.newest })}</dd></div>` : ''}</dl></div></div>
    ${adSlot('sideTall', 'side-tall')}
    <div class="card side-blk"><div class="card-h"><h3>Paylaş</h3></div><div class="card-b">${shareHtml()}</div></div>
    ${adSlot('side', 'side-small')}
    ${adSlot('sideBottom', 'side-tall')}`;
  bindShare(side);
}

const staffHtml = () => {
  const staff = online.users.filter((u) => STAFF_ROLES.has(u.role));
  return staff.length
    ? staff.map((u) => `<div class="side-staff">${avatar(u, 32)}<div>${userLink(u)}<div class="hint">${ROLE_NAME[u.role]}</div></div></div>`).join('')
    : '<span class="muted sm">Şu an çevrimiçi yönetici yok.</span>';
};
const onlineHtml = () => `<div class="online">${online.users.map((u) => userLink(u)).join(', ') || '<span class="muted">Kimse yok</span>'}</div>
  <p class="hint" style="margin:10px 0 0">Toplam: ${online.users.length + online.guests} (üye: ${online.users.length}, ziyaretçi: ${online.guests})</p>`;
const wallHtml = (list) => list.length
  ? list.map((p) => `<div class="side-pp">${avatar(p.author, 32)}<div style="min-width:0">
      <div class="sm">${userLink(p.author || {})} <span class="muted">›</span> <a href="#/u/${encodeURIComponent(p.profile?.username || '')}?tab=mesajlar">${esc(p.profile?.username || '')}</a></div>
      <div class="side-pp-b">${esc(p.body)}</div><span class="hint">${ago(p.created_at)}</span></div></div>`).join('')
  : '<span class="muted sm">Henüz profil mesajı yok.</span>';

const SHARE_TARGETS = [
  ['Facebook', '#1877f2', 'f', (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`],
  ['X', '#000', '𝕏', (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
  ['WhatsApp', '#25d366', 'W', (u, t) => `https://wa.me/?text=${t}%20${u}`],
  ['Telegram', '#229ed9', 'T', (u, t) => `https://t.me/share/url?url=${u}&text=${t}`],
  ['Reddit', '#ff4500', 'R', (u, t) => `https://www.reddit.com/submit?url=${u}&title=${t}`],
];
const shareHtml = () => `<div class="side-share">${SHARE_TARGETS.map(([n, c, ic]) => `<button type="button" data-share="${n}" style="background:${c}" title="${n}" aria-label="${n} ile paylaş">${ic}</button>`).join('')}<button type="button" data-share="link" style="background:#6b7280" title="Bağlantıyı kopyala" aria-label="Bağlantıyı kopyala">🔗</button></div>`;
function bindShare(root) {
  root.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', async () => {
    const url = location.origin + location.pathname + location.hash;
    if (b.dataset.share === 'link') {
      try { await navigator.clipboard.writeText(url); toast('Bağlantı kopyalandı'); } catch { toast('Kopyalanamadı', 'err'); }
      return;
    }
    const target = SHARE_TARGETS.find(([n]) => n === b.dataset.share);
    window.open(target[3](encodeURIComponent(url), encodeURIComponent(document.title)), '_blank', 'noopener');
  }));
}

let stopPresence = null;
function startPresence() {
  stopPresence?.();
  stopPresence = api.presence((o) => {
    online = o;
    setOnline(o);
    const box = $('#onlineBox'); if (box) box.innerHTML = onlineHtml();
    const st = $('#staffBox'); if (st) st.innerHTML = staffHtml();
  });
}

// ---------- Başlatma ----------
function bindChrome() {
  $('#year').textContent = new Date().getFullYear();
  const paintTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('#themeBtn').innerHTML = icon(dark ? 'sun' : 'moon', 17);
    $('#themeBtn').title = dark ? 'Açık temaya geç' : 'Koyu temaya geç';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#12304a' : '#185886';
  };
  paintTheme();
  $('#menuBtn').innerHTML = icon('menu', 18);
  $('#themeBtn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    paintTheme();
    try { localStorage.setItem('theme', t); } catch { /* yok say */ }
  });
  $('#menuBtn').addEventListener('click', () => { $('#nav').classList.toggle('open'); $('#searchForm').classList.toggle('open'); });
  $$('#nav .nv-t').forEach((b) => {
    b.innerHTML = icon('chevron', 13);
    b.addEventListener('click', () => {
      const box = b.closest('.nv');
      closeNavMenus(box);
      b.setAttribute('aria-expanded', String(box.classList.toggle('open')));
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#nav .nv')) closeNavMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNavMenus(); });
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
  try { initAtmosfer(); } catch (e) { console.warn('atmosfer', e); }
  $('#demoBar').hidden = api.mode !== 'demo';
  await api.init();
  header();
  startPresence();
  api.onAuth(() => { if (!api.me() && dmUnsub) { dmUnsub(); dmUnsub = null; } header(); startPresence(); sideCache.at = 0; render(); });
  render();
}

main();

// Konu içindeki küçük resme tıklanınca tam boyutu gösterir
document.addEventListener('click', (e) => {
  const img = e.target.closest?.('.p-body .p-img');
  if (img?.closest('.ed-area')) return; // editörde yazarken büyütme açılmasın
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

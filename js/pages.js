// Referans forumdan alınan ek sayfalar: Neler yeni, Çevrimiçi ziyaretçiler, paylaş butonları
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, ago, num, avatar, userLink, toast, ROLE_LABEL, pager, $, $$ } from './util.js';
import { topicRow, topicHead } from './views.js';

// ---------- Çevrimiçi durum deposu (app.js günceller) ----------
let online = { users: [], guests: 0, all: [] };
const watchers = new Set();
export function setOnline(o) { online = { all: [], ...o }; watchers.forEach((f) => f()); }

// ---------- Neler yeni ----------
const TABS = [
  ['mesajlar', '💬 Yeni mesajlar'], ['konular', '🆕 Yeni konular'], ['romlar', '📦 Yeni ROM\'lar'],
  ['populer', '🔥 Popüler'], ['uyeler', '👋 Yeni üyeler'], ['profil', '🗨️ Profil mesajları'],
];

/** Profil mesajı satırı (profil duvarı ve Neler yeni sekmesi ortak kullanır) */
export function profilePostRow(p, { showTarget = false } = {}) {
  const me = api.me();
  const canDel = me && (me.id === p.author_id || me.id === p.profile_id || ['admin', 'mod'].includes(me.role));
  return `<div class="topic-row pp-row" data-pp="${p.id}">${avatar(p.author, 40)}
    <div style="min-width:0"><div>${userLink(p.author || {})}${showTarget && p.profile ? ` <span class="muted">›</span> <a href="#/u/${encodeURIComponent(p.profile.username)}?tab=mesajlar">${esc(p.profile.username)}</a>` : ''}</div>
    <div class="pp-body">${esc(p.body)}</div><div class="t-meta">${ago(p.created_at)}${canDel ? ` · <button class="linkbtn" data-ppdel="${p.id}">Sil</button>` : ''}</div></div></div>`;
}

/** Bir kapsayıcıdaki profil mesajı silme düğmelerini bağlar */
export function bindProfilePostDelete(box, onDone) {
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ppdel]');
    if (!b || !confirm('Bu profil mesajı silinsin mi?')) return;
    b.disabled = true;
    try { await api.deleteProfilePost(+b.dataset.ppdel); toast('Silindi'); onDone(); } catch (err) { toast(err.message || 'Silinemedi', 'err'); b.disabled = false; }
  });
}

export async function whatsNew(el, { query }) {
  const tab = TABS.some(([k]) => k === query.tab) ? query.tab : 'mesajlar';
  const page = +query.p || 1;
  el.innerHTML = `<div class="page-h"><div><h1>✨ Neler yeni</h1><p>Forumda son olan her şey tek yerde</p></div></div>
    <div class="card"><div class="tabs">${TABS.map(([k, l]) => `<a class="${k === tab ? 'on' : ''}" href="#/whats-new?tab=${k}">${l}</a>`).join('')}</div>
    <div id="wn"><div class="skel"></div></div></div><div id="wnPager"></div>`;
  const box = $('#wn', el);
  const base = `#/whats-new?tab=${tab}`;
  if (tab === 'uyeler') {
    const { items, total } = await api.members(page, 'new');
    box.innerHTML = items.map((u) => `<div class="topic-row">${avatar(u, 40)}
      <div>${userLink(u)} <span class="role-pill ${esc(u.role)}">${ROLE_LABEL[u.role]}</span><div class="t-meta">Katıldı ${ago(u.created_at)}${u.location ? ` · 📍 ${esc(u.location)}` : ''}</div></div>
      <div class="t-nums">Mesaj <b>${num(u.post_count)}</b></div><div class="t-nums">Beğeni <b>${num(u.like_count)}</b></div></div>`).join('') || '<div class="empty">Henüz üye yok.</div>';
    $('#wnPager', el).innerHTML = pager(page, total, SITE.pageSize, base);
    return;
  }
  if (tab === 'profil') {
    const list = await api.profilePosts({ limit: 50 });
    box.innerHTML = list.map((p) => profilePostRow(p, { showTarget: true })).join('') || '<div class="empty">Henüz profil mesajı yok.</div>';
    bindProfilePostDelete(box, () => whatsNew(el, { query }));
    return;
  }
  const opts = { mesajlar: {}, konular: { sort: 'new' }, romlar: { rom: true, sort: 'new' }, populer: { sort: 'views' } }[tab];
  const { items, total } = await api.topics({ ...opts, page });
  box.innerHTML = items.length ? topicHead() + items.map((t) => topicRow(t)).join('') : '<div class="empty">Henüz bir şey yok. İlk konuyu sen aç!</div>';
  $('#wnPager', el).innerHTML = pager(page, total, SITE.pageSize, base);
}

// ---------- Çevrimiçi ziyaretçiler ----------
const where = (v) => (v.path ? `<a href="${esc(v.path.startsWith('#/') ? v.path : '#/')}">${esc(v.title || 'Bir sayfa')}</a>` : '<span class="muted">Forumlar</span>');

export function onlinePage(el) {
  const draw = () => {
    const { users, guests, all } = online;
    const rows = [...users, ...all.filter((v) => !v.username)];
    el.innerHTML = `<div class="page-h"><div><h1><span class="dot"></span> Şu an çevrimiçi</h1>
      <p>Toplam <b>${users.length + guests}</b> kişi · Üye: <b>${users.length}</b> · Ziyaretçi: <b>${guests}</b></p></div></div>
      <div class="card">${rows.map((v) => `<div class="topic-row">
        ${v.username ? avatar(v, 40) : '<span class="av" style="--s:40px;background:#4b5563">👤</span>'}
        <div>${v.username ? `${userLink(v)} <span class="role-pill ${esc(v.role)}">${ROLE_LABEL[v.role] || 'Üye'}</span>` : '<b class="muted">Ziyaretçi</b>'}
          <div class="t-meta">Görüntülüyor: ${where(v)}</div></div>
        <div class="t-nums">${v.at ? ago(new Date(v.at).toISOString()) : ''}</div></div>`).join('') || '<div class="empty">Şu an kimse yok.</div>'}</div>`;
  };
  draw();
  watchers.add(draw);
  return () => watchers.delete(draw);
}

// ---------- Paylaş butonları ----------
export function shareBar(title) {
  return `<div class="share" data-title="${esc(title)}"><span class="hint">Paylaş:</span>
    <button class="sh wa" data-sh="wa">WhatsApp</button><button class="sh tg" data-sh="tg">Telegram</button>
    <button class="sh x" data-sh="x">X</button><button class="sh fb" data-sh="fb">Facebook</button>
    <button class="sh cp" data-sh="copy">🔗 Kopyala</button>
    ${navigator.share ? '<button class="sh" data-sh="native" title="Diğer">⋯</button>' : ''}</div>`;
}

export function bindShare(root) {
  $$('.share [data-sh]', root).forEach((b) => b.addEventListener('click', async () => {
    const title = b.closest('.share').dataset.title;
    const url = location.href;
    const u = encodeURIComponent(url); const t = encodeURIComponent(title);
    const links = {
      wa: `https://wa.me/?text=${t}%20${u}`,
      tg: `https://t.me/share/url?url=${u}&text=${t}`,
      x: `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
      fb: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    };
    const k = b.dataset.sh;
    if (links[k]) { window.open(links[k], '_blank', 'noopener,width=620,height=560'); return; }
    if (k === 'native') { try { await navigator.share({ title, url }); } catch { /* vazgeçildi */ } return; }
    try { await navigator.clipboard.writeText(url); toast('Bağlantı kopyalandı'); } catch { toast('Kopyalanamadı', 'err'); }
  }));
}

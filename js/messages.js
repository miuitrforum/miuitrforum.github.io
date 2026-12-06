// Özel mesajlar: sohbet listesi + anlık konuşma ekranı
import { api } from './api.js';
import { esc, ago, avatar, userLink, toast, errMsg } from './util.js';

const MAX_LEN = 2000;

function convItem(c, activeId) {
  const mine = c.last.sender_id === api.me().id;
  return `<a class="dm-conv${c.user.id === activeId ? ' on' : ''}${c.unread ? ' unread' : ''}" href="#/messages/${encodeURIComponent(c.user.username)}">
    ${avatar(c.user, 40)}
    <span class="dm-conv-txt"><b>${esc(c.user.username)}</b><small>${mine ? 'Sen: ' : ''}${esc(c.last.body.slice(0, 60))}</small></span>
    <span class="dm-conv-meta"><small>${ago(c.last.created_at)}</small>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</span></a>`;
}

function bubble(m) {
  const mine = m.sender_id === api.me().id;
  return `<div class="dm-msg${mine ? ' mine' : ''}" data-id="${m.id}"><div class="dm-bub">${esc(m.body)}</div><small>${ago(m.created_at)}${mine && m.read_at ? ' · Görüldü' : ''}</small></div>`;
}

export async function messages(host, { params, go }) {
  const me = api.me();
  if (!me) { go('#/login'); return; }
  document.title = 'Mesajlar — MIUITR Forum';
  let other = null;
  if (params.name) {
    const p = await api.profile(params.name).catch(() => null);
    other = p?.id ? p : null;
    if (!other) { toast('Üye bulunamadı', 'err'); go('#/messages'); return; }
    if (other.id === me.id) { go('#/messages'); return; }
  }
  host.innerHTML = `<div class="card dm${other ? ' has-thread' : ''}">
    <aside class="dm-side">
      <div class="dm-side-h"><h2>Mesajlar</h2>
        <form id="dmNew" class="dm-new"><input name="u" placeholder="Üye adı yazın…" autocomplete="off" required><button class="btn sm pri">Yeni</button></form></div>
      <div id="dmList" class="dm-list"><div class="empty sm">Yükleniyor…</div></div>
    </aside>
    <section class="dm-main">${other ? `
      <header class="dm-head"><a class="dm-back" href="#/messages" aria-label="Geri">←</a>${avatar(other, 36)}<span>${userLink(other)}</span></header>
      <div id="dmThread" class="dm-thread"><div class="empty sm">Yükleniyor…</div></div>
      <form id="dmForm" class="dm-form"><textarea name="b" rows="1" maxlength="${MAX_LEN}" placeholder="Mesaj yazın…" required></textarea><button class="btn pri">Gönder</button></form>`
      : '<div class="empty dm-empty"><h3>Bir sohbet seçin</h3><p class="hint">Soldaki listeden bir sohbet açın ya da üye adı yazarak yeni sohbet başlatın.</p></div>'}
    </section></div>`;

  const listEl = host.querySelector('#dmList');
  async function loadList() {
    try {
      const convs = await api.dmConversations();
      listEl.innerHTML = convs.length ? convs.map((c) => convItem(c, other?.id)).join('') : '<div class="empty sm">Henüz mesajın yok</div>';
    } catch (e) { listEl.innerHTML = `<div class="empty sm">${esc(errMsg(e))}</div>`; }
  }

  host.querySelector('#dmNew').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = e.target.u.value.trim();
    if (u) go(`#/messages/${encodeURIComponent(u)}`);
  });

  const threadEl = host.querySelector('#dmThread');
  const scrollDown = () => { if (threadEl) threadEl.scrollTop = threadEl.scrollHeight; };
  function addMsg(m) {
    if (!threadEl || threadEl.querySelector(`[data-id="${m.id}"]`)) return;
    threadEl.querySelector('.empty')?.remove();
    threadEl.insertAdjacentHTML('beforeend', bubble(m));
    scrollDown();
  }

  if (other) {
    try {
      const rows = await api.dmThread(other.id);
      threadEl.innerHTML = rows.length ? rows.map(bubble).join('') : '<div class="empty sm">İlk mesajı sen yaz 👋</div>';
      scrollDown();
      await api.dmMarkRead(other.id);
      window.dispatchEvent(new Event('dm:read'));
    } catch (e) { threadEl.innerHTML = `<div class="empty sm">${esc(errMsg(e))}</div>`; }

    const form = host.querySelector('#dmForm');
    const ta = form.b;
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = ta.value.trim();
      if (!body) return;
      const btn = form.querySelector('button');
      btn.disabled = true;
      try {
        addMsg(await api.dmSend(other.id, body));
        ta.value = '';
      } catch (err) { toast(errMsg(err), 'err'); }
      btn.disabled = false;
      ta.focus();
    });
  }

  await loadList();
  return api.dmSubscribe(async (m) => {
    if (other && (m.sender_id === other.id || m.recipient_id === other.id)) {
      addMsg(m);
      if (m.sender_id === other.id) { await api.dmMarkRead(other.id); window.dispatchEvent(new Event('dm:read')); }
    }
    loadList();
  });
}

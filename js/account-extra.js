// Hesap sayfasının ek sekmeleri: Bildirimler, Alınan beğeniler, Yer işaretleri,
// Gizlilik, İmza, Bağlı hesaplar, Takip ettiklerim, Yok sayılanlar
import { api } from './api.js';
import { esc, format, ago, avatar, userLink, toast, errMsg, $, $$ } from './util.js';
import { editorHtml, bindEditor, editorValue } from './editor.js';
import { topicRow } from './views.js';

const row = (label, html, sub = '') => `<div class="acc-row"><label class="acc-l">${label}${sub ? `<small>${sub}</small>` : ''}</label><div class="acc-v">${html}</div></div>`;
const empty = (t) => `<div class="empty">${t}</div>`;

const NOTIF_TEXT = { like: 'mesajını beğendi 👍', follow: 'seni takip etmeye başladı 👣', reply: 'konuna cevap yazdı 💬' };
const notifHref = (n) => (n.topic ? `#/t/${n.topic.id}` : `#/u/${encodeURIComponent(n.actor?.username || '')}`);
const notifRow = (n) => `<div class="topic-row ${n.read ? '' : 'unread'}">${avatar(n.actor || {}, 40)}<div>
  <a href="${notifHref(n)}"><b>${esc(n.actor?.username || 'Biri')}</b> ${NOTIF_TEXT[n.kind] || 'bir işlem yaptı'}${n.topic ? ` — ${esc(n.topic.title)}` : ''}</a>
  <div class="t-meta">${ago(n.created_at)}</div></div></div>`;

// ---------- Bildirimler ----------
export async function notificationsTab(box) {
  const list = await api.notificationsAll();
  const unread = list.some((n) => !n.read);
  box.innerHTML = `${unread ? '<div class="acc-top"><button class="btn sm" id="nRead">✓ Tümünü okundu işaretle</button></div>' : ''}
    ${list.length ? list.map(notifRow).join('') : empty('Henüz bildirimin yok.')}`;
  $('#nRead', box)?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await api.markRead(); $$('.unread', box).forEach((r) => r.classList.remove('unread')); e.target.remove(); toast('Bildirimler okundu'); } catch (err) { toast(errMsg(err), 'err'); e.target.disabled = false; }
  });
}

// ---------- Alınan beğeniler ----------
export async function likesTab(box) {
  const list = await api.notificationsAll('like');
  box.innerHTML = `<p class="hint acc-top">Mesajlarına gelen son beğeniler (${list.length}).</p>
    ${list.length ? list.map(notifRow).join('') : empty('Henüz mesajlarına beğeni gelmedi.')}`;
}

// ---------- Yer işaretleri ----------
export async function bookmarksTab(box) {
  const list = await api.bookmarks();
  box.innerHTML = list.length
    ? `<div class="topics">${list.map((t) => `<div class="bm-row">${topicRow(t)}<button class="btn sm ghost" data-unbm="${t.id}" title="Yer işaretini kaldır">✕</button></div>`).join('')}</div>`
    : empty('Yer işaretin yok. Konu sayfasındaki <b>🔖 Yer işareti</b> düğmesiyle konuları buraya kaydedebilirsin.');
  $$('[data-unbm]', box).forEach((b) => b.addEventListener('click', async () => {
    try { await api.setBookmark(+b.dataset.unbm, false); b.closest('.bm-row').remove(); toast('Yer işareti kaldırıldı'); } catch (err) { toast(errMsg(err), 'err'); }
  }));
}

// ---------- Gizlilik ----------
export function privacyTab(box, me, go) {
  const wp = me.wall_policy || 'all';
  box.innerHTML = `<form id="pv">
    ${row('Çevrimiçi durumu:', `<label class="chk"><input type="checkbox" id="vOn" ${me.show_online !== false ? 'checked' : ''}> Çevrimiçi olduğumu göster</label>
      <p class="hint">Kapatırsan “Çevrimiçi üyeler” listesinde adın görünmez, misafir olarak sayılırsın.</p>`)}
    ${row('Doğum günü:', `<label class="chk"><input type="checkbox" id="vB" ${me.show_birthday !== false ? 'checked' : ''}> Doğum günümü ve ayımı göster</label>
      <label class="chk sub"><input type="checkbox" id="vY" ${me.show_birth_year !== false ? 'checked' : ''}> Doğum yılımı (yaşımı) göster</label>`)}
    ${row('Takip listesi:', `<label class="chk"><input type="checkbox" id="vF" ${me.show_follows !== false ? 'checked' : ''}> Takip ettiklerimi ve takipçilerimi profilimde göster</label>`)}
    ${row('Profil mesajları:', `<select id="vW">${[['all', 'Herkes yazabilir'], ['followers', 'Yalnızca takip ettiklerim'], ['none', 'Kimse yazamaz']]
      .map(([k, l]) => `<option value="${k}" ${wp === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <p class="hint">Profil duvarına kimlerin mesaj bırakabileceğini seç. Yok saydığın üyeler hiçbir zaman yazamaz.</p>`)}
    <div class="acc-save"><button class="btn pri">💾 Kaydet</button></div></form>`;
  $('#pv', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      await api.updateProfile({
        show_online: $('#vOn', box).checked, show_birthday: $('#vB', box).checked, show_birth_year: $('#vY', box).checked,
        show_follows: $('#vF', box).checked, wall_policy: $('#vW', box).value,
      });
      toast('Gizlilik ayarları kaydedildi');
      go('#/account/gizlilik', true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- İmza ----------
export function signatureTab(box, me, go) {
  box.innerHTML = `<form id="sg">
    <p class="hint" style="margin:0 0 12px">İmzan, forumdaki her mesajının altında görünür. En fazla 1000 karakter. BBCode ([CENTER], [SIZE=5], [B], [COLOR=#F0A52B], [URL=https://…]) desteklenir; “https://” ile başlayan güvenli bağlantılar verilebilir.</p>
    ${editorHtml('pSig', me.signature || '', 'İmzanı yaz…', { attach: false, max: 1000, rows: 5 })}
    <h3 class="acc-sec">Önizleme</h3><div class="p-sig" id="sgPrev">${me.signature ? format(me.signature) : '<span class="hint">İmza yok</span>'}</div>
    <div class="acc-save"><button class="btn pri">💾 Kaydet</button></div></form>`;
  bindEditor(box, format);
  const ta = $('#pSig', box);
  const refresh = () => { const v = editorValue(ta); $('#sgPrev', box).innerHTML = v ? format(v) : '<span class="hint">İmza yok</span>'; };
  box.addEventListener('input', refresh);
  box.addEventListener('click', () => setTimeout(refresh, 0));
  $('#sg', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try { await api.updateProfile({ signature: editorValue(ta) || null }); toast('İmza kaydedildi'); go('#/account/imza', true); } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- Bağlı hesaplar ----------
const SOCIAL = [['telegram', 'Telegram', 'Telegram kullanıcı adınız'], ['facebook', 'Facebook', ''], ['twitter', 'X (Twitter)', ''],
  ['instagram', 'Instagram', ''], ['youtube', 'YouTube', 'Kanal adınız'], ['google', 'Google', 'Google Haberler adınız']];

export function connectedTab(box, me, go) {
  const social = me.social || {};
  box.innerHTML = `<form id="sc">
    <p class="hint" style="margin:0 0 12px">Sosyal medya kullanıcı adların profilinde görünür. Yalnızca kullanıcı adını yaz (bağlantı değil).</p>
    ${SOCIAL.map(([k, l, h]) => row(`${l}:`, `<input data-soc="${k}" maxlength="60" value="${esc(social[k] || '')}">${h ? `<p class="hint">${h}</p>` : ''}`)).join('')}
    <div class="acc-save"><button class="btn pri">💾 Kaydet</button></div></form>`;
  $('#sc', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const soc = Object.fromEntries($$('[data-soc]', box).map((i) => [i.dataset.soc, i.value.trim().replace(/^@/, '')]).filter(([, x]) => x));
      await api.updateProfile({ social: soc });
      toast('Bağlı hesaplar kaydedildi');
      go('#/account/bagli', true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- Takip ettiklerim ----------
export async function followingTab(box) {
  const list = await api.following();
  box.innerHTML = list.length
    ? list.map((u) => `<div class="topic-row">${avatar(u, 40)}<div>${userLink(u)}<div class="t-meta">Takip: ${ago(u.since)}</div></div></div>`).join('')
    : empty('Henüz kimseyi takip etmiyorsun.');
}

// ---------- Yok sayılanlar ----------
export async function ignoredTab(box) {
  const list = await api.ignores();
  box.innerHTML = `<p class="hint acc-top">Yok saydığın üyelerin mesajları konularda gizlenir ve profiline mesaj yazamazlar.
    Bir üyeyi yok saymak için profilindeki <b>🚫 Yok say</b> düğmesini kullan.</p>
    ${list.length ? list.map((u) => `<div class="topic-row">${avatar(u, 40)}<div>${userLink(u)}<div class="t-meta">Yok sayıldı: ${ago(u.since)}</div></div>
      <button class="btn sm" data-unig="${esc(u.id)}" style="margin-left:auto">Yok saymayı kaldır</button></div>`).join('') : empty('Yok saydığın üye yok.')}`;
  $$('[data-unig]', box).forEach((b) => b.addEventListener('click', async () => {
    try { await api.setIgnore(b.dataset.unig, false); b.closest('.topic-row').remove(); toast('Yok sayma kaldırıldı'); } catch (err) { toast(errMsg(err), 'err'); }
  }));
}

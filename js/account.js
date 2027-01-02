// Hesap sayfası (referans forumdaki "Hesabınız / Ayarlar" düzeni):
// Kişisel detaylar, Şifre ve güvenlik, Tercihler, Takip ettiklerim
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, format, ago, avatar, userLink, toast, errMsg, safeUrl, compressImage, $, $$ } from './util.js';
import { DEVICE_GROUPS, MAX_DEVICES } from './devices.js';
import { editorHtml, bindEditor, editorValue } from './editor.js';
import * as X from './account-extra.js';

const MENU = [
  ['Hesabınız', [['profil', '👤', 'Profiliniz'], ['bildirimler', '🔔', 'Bildirimler'], ['begeniler', '👍', 'Alınan beğeniler'], ['yerimleri', '🔖', 'Yer işaretleri']]],
  ['Ayarlar', [['detaylar', '🪪', 'Kişisel detaylar'], ['guvenlik', '🛡️', 'Şifre ve güvenlik'], ['gizlilik', '🔒', 'Gizlilik'], ['tercihler', '⚙️', 'Tercihler'],
    ['imza', '✍️', 'İmza'], ['bagli', '🔗', 'Bağlı hesaplar'], ['takip', '👥', 'Takip ettiklerim'], ['yoksay', '🚫', 'Yok sayılanlar']]],
];
const TITLES = { bildirimler: 'Bildirimler', begeniler: 'Alınan beğeniler', yerimleri: 'Yer işaretleri', detaylar: 'Kişisel detaylar',
  guvenlik: 'Şifre ve güvenlik', gizlilik: 'Gizlilik', tercihler: 'Tercihler', imza: 'İmza', bagli: 'Bağlı hesaplar',
  takip: 'Takip ettiklerim', yoksay: 'Yok sayılanlar' };
const TEAMS = [['', 'Seçilmedi'],
  ['Türkiye', [['galatasaray', 'Galatasaray'], ['fenerbahce', 'Fenerbahçe'], ['besiktas', 'Beşiktaş'], ['trabzonspor', 'Trabzonspor'],
    ['basaksehir', 'Başakşehir'], ['kasimpasa', 'Kasımpaşa'], ['antalyaspor', 'Antalyaspor'], ['kayserispor', 'Kayserispor'],
    ['sivasspor', 'Sivasspor'], ['kocaelispor', 'Kocaelispor'], ['erzurumspor', 'Erzurumspor'], ['amedspor', 'Amedspor'],
    ['alanyaspor', 'Alanyaspor'], ['bursaspor', 'Bursaspor'], ['goztepe', 'Göztepe'], ['konyaspor', 'Konyaspor'],
    ['rizespor', 'Çaykur Rizespor'], ['samsunspor', 'Samsunspor'], ['eyupspor', 'Eyüpspor'], ['gaziantep', 'Gaziantep FK'],
    ['genclerbirligi', 'Gençlerbirliği'], ['corumspor', 'Çorumspor']]],
  ['Avrupa', [['real-madrid', 'Real Madrid'], ['barcelona', 'Barcelona'], ['psg', 'Paris Saint-Germain'], ['bayern', 'Bayern Münih'],
    ['inter', 'Inter'], ['milan', 'AC Milan'], ['arsenal', 'Arsenal'], ['chelsea', 'Chelsea'], ['liverpool', 'Liverpool'],
    ['man-united', 'Manchester United'], ['man-city', 'Manchester City']]],
  ['diger', 'Diğer']];
const teamOpt = (k, l, cur) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${l}</option>`;
const teamOptions = (cur) => TEAMS.map(([k, v]) => (Array.isArray(v)
  ? `<optgroup label="${k}">${v.map(([a, b]) => teamOpt(a, b, cur)).join('')}</optgroup>` : teamOpt(k, v, cur))).join('');

const longDate = (d) => new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const row = (label, html, sub = '') => `<div class="acc-row"><label class="acc-l">${label}${sub ? `<small>${sub}</small>` : ''}</label><div class="acc-v">${html}</div></div>`;

export async function account(el, { params, go }) {
  const me = api.me();
  if (!me) { go('#/login'); return; }
  const sec = params.sec || 'detaylar';
  if (sec === 'profil') { go(`#/u/${encodeURIComponent(me.username)}`); return; }
  if (sec === 'rozetler') { go(`#/u/${encodeURIComponent(me.username)}?tab=rozetler`); return; }
  document.title = `${TITLES[sec] || 'Hesap'} — ${SITE.name}`;
  el.innerHTML = `<h1 class="acc-h">${esc(TITLES[sec] || 'Hesap')}</h1><div class="acc">
    <nav class="acc-nav">${MENU.map(([h, items]) => `<h3>${h}</h3><div class="acc-grp">${items.map(([k, i, l]) => `<a class="${k === sec ? 'on' : ''}" href="#/account/${k}"><i>${i}</i>${l}</a>`).join('')}</div>`).join('')}
      <div class="acc-grp" style="margin-top:14px"><button id="accOut"><i>🚪</i>Çıkış yap</button></div></nav>
    <section class="acc-main card" id="accBox"><div class="skel"></div></section></div>`;
  $('#accOut', el).addEventListener('click', async () => { await api.signOut(); toast('Çıkış yapıldı'); go('#/'); });
  const box = $('#accBox', el);
  if (sec === 'guvenlik') return security(box);
  if (sec === 'tercihler') return prefs(box, me);
  if (sec === 'takip') return X.followingTab(box);
  if (sec === 'bildirimler') return X.notificationsTab(box);
  if (sec === 'begeniler') return X.likesTab(box);
  if (sec === 'yerimleri') return X.bookmarksTab(box);
  if (sec === 'gizlilik') return X.privacyTab(box, me, go);
  if (sec === 'imza') return X.signatureTab(box, me, go);
  if (sec === 'bagli') return X.connectedTab(box, me, go);
  if (sec === 'yoksay') return X.ignoredTab(box);
  return details(box, me, go);
}

// ---------- Kişisel detaylar ----------
function devicePicker(selected) {
  const sel = new Set(selected || []);
  return `<div class="dev-pick">${DEVICE_GROUPS.map(([g, list]) => `<details><summary>${g}${list.some((d) => sel.has(d)) ? ` <small class="dev-n">(${list.filter((d) => sel.has(d)).length} seçili)</small>` : ''}</summary>
    <div class="dev-grid">${list.map((d) => `<label><input type="checkbox" value="${esc(d)}" ${sel.has(d) ? 'checked' : ''}>${esc(d)}</label>`).join('')}</div></details>`).join('')}
    <p class="hint">Destek almak istediğiniz telefonu seçiniz (${MAX_DEVICES} adet seçilebilirsiniz) · <b id="devCount">${sel.size}</b>/${MAX_DEVICES}</p></div>`;
}


async function details(box, me, go) {
  const email = await api.authEmail().catch(() => '');
  const birthLocked = Boolean(me.birth_date);
  box.innerHTML = `<form id="dt">
    ${row('E-posta:', `<div class="row" style="gap:10px"><span>${esc(email)}</span><a class="btn sm" href="#/account/guvenlik">Değiştir</a></div>`)}
    <div id="fkAd"></div>
    ${row('Avatar:', `<label class="acc-av glow" title="Değiştirmek için tıkla"><span id="avPrev">${avatar(me, 96)}</span><input id="avFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>
      <p class="hint">Avatarınızı değiştirmek için resme tıklayın. Kare kırpılır, 256×256 boyutuna sıkıştırılır.</p>${me.avatar_url ? '<button type="button" class="btn sm ghost" id="avDel">Resmi kaldır</button>' : ''}`)}
    <hr>
    ${row('Kişisel yazı:', `<input id="pTitle" maxlength="60" value="${esc(me.title || '')}" placeholder="ör. çαlışαn hαtα чαpαr"><p class="hint">Adının altında görünür.</p>`)}
    ${row('Doğum tarihi:', birthLocked
      ? `<b>${longDate(me.birth_date)}</b><p class="hint">Doğum gününüz girildikten sonra değiştirilemez. Lütfen yanlış bir yönetici ile görüşün.</p>`
      : `<input id="pBirth" type="date" max="${new Date().toISOString().slice(0, 10)}"><p class="hint">Bir kez kaydedilir, sonra yalnızca yönetici değiştirebilir.</p>`)}
    ${row('', `<label class="chk"><input type="checkbox" id="pShowB" ${me.show_birthday !== false ? 'checked' : ''}> Doğum gününü ve ayını göster</label>
      <label class="chk sub"><input type="checkbox" id="pShowY" ${me.show_birth_year !== false ? 'checked' : ''}> Doğum yılını göster<small>Seçim yapılır ise, diğer kullanıcıların yaşınızı görmesini sağlayacaktır.</small></label>`)}
    <hr>
    ${row('Konum:', `<input id="pLoc" maxlength="40" value="${esc(me.location || '')}">`)}
    ${row('İnternet sitesi:', `<input id="pWeb" maxlength="120" value="${esc(me.website || '')}" placeholder="https://">`)}
    ${row('Cihazlar:', devicePicker(me.devices), 'Gerekli alan')}
    ${row('Hakkınızda:', editorHtml('pBio', me.bio || '', 'Kendini tanıt…', { attach: false, max: 3000, rows: 7 }))}
    <div class="acc-save"><button class="btn pri">💾 Kaydet</button></div></form>`;

  fmkosAd($('#fkAd', box), me, go);

  // Avatar
  let blob = null; let remove = false;
  $('#avFile', box).addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      blob = await compressImage(f); remove = false;
      $('#avPrev', box).innerHTML = `<img class="av" style="--s:96px" src="${URL.createObjectURL(blob)}" alt="">`;
      toast(`Resim hazır (${Math.max(1, Math.round(blob.size / 1024))} KB). Kaydet'e bas.`);
    } catch (err) { toast(errMsg(err), 'err'); }
  });
  $('#avDel', box)?.addEventListener('click', () => { remove = true; blob = null; $('#avPrev', box).innerHTML = avatar({ username: me.username }, 96); });

  // Cihaz sınırı
  const boxes = $$('.dev-pick input', box);
  const sync = () => {
    const n = boxes.filter((i) => i.checked).length;
    $('#devCount', box).textContent = n;
    boxes.forEach((i) => { i.disabled = !i.checked && n >= MAX_DEVICES; });
  };
  boxes.forEach((i) => i.addEventListener('change', sync)); sync();

  bindEditor(box, format);

  $('#dt', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const v = (id) => $(id, box)?.value.trim() || '';
      const web = v('#pWeb');
      if (web && !safeUrl(/^https?:/i.test(web) ? web : `https://${web}`)) throw new Error('İnternet sitesi geçersiz.');
      const devices = boxes.filter((i) => i.checked).map((i) => i.value);
      if (!devices.length) throw new Error('En az bir cihaz seçmelisin (gerekli alan).');
      const patch = {
        title: v('#pTitle') || null, location: v('#pLoc') || null, website: web || null, bio: editorValue($('#pBio', box)) || null,
        devices, show_birthday: $('#pShowB', box).checked, show_birth_year: $('#pShowY', box).checked,
      };
      if (!birthLocked && v('#pBirth')) patch.birth_date = v('#pBirth');
      if (blob) patch.avatar_url = await api.uploadAvatar(blob);
      else if (remove) patch.avatar_url = null;
      await api.updateProfile(patch);
      toast('Kişisel detaylar kaydedildi');
      go('#/account/detaylar', true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

// ---------- Şifre ve güvenlik ----------
/** FMKOS panelinden taşınan hesaplar: otomatik verilen kullanıcı adı bir kez değiştirilebilir. */
async function fmkosAd(yer, me, go) {
  const u = api.fmkosUye ? await api.fmkosUye().catch(() => null) : null;
  if (!yer || !u || !u.bizden || u.ad_degisti) return;
  yer.innerHTML = row('Kullanıcı adı:', `<div class="row" style="gap:10px;flex-wrap:wrap"><input id="fkYeni" maxlength="24" value="${esc(me.username)}" autocomplete="off" style="max-width:240px">
    <button type="button" class="btn sm" id="fkKaydet">Değiştir</button></div>
    <p class="hint">Adınız FMKOS kaydınızdan otomatik verildi. Yalnızca bir kez değiştirebilirsiniz: 3-24 karakter; harf, rakam, nokta, tire, alt çizgi.</p>`);
  $('#fkKaydet', yer).addEventListener('click', async (e) => {
    const yeni = $('#fkYeni', yer).value.trim();
    if (yeni === me.username) { toast('Aynı ad yazıldı.'); return; }
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(yeni)) { toast('3-24 karakter; harf, rakam, nokta, tire ve alt çizgi kullanın.', 'err'); return; }
    if (!confirm(`Kullanıcı adınız "${yeni}" olacak. Bu değişiklik yalnızca bir kez yapılabilir. Onaylıyor musunuz?`)) return;
    e.target.disabled = true;
    try { await api.fmkosAdDegistir(yeni); toast('Kullanıcı adınız değişti.'); go('#/account/detaylar'); }
    catch (err) { toast(errMsg(err), 'err'); e.target.disabled = false; }
  });
}

function security(box) {
  box.innerHTML = `<form id="pw">
    <h3 class="acc-sec">Şifre değiştir</h3>
    ${row('Yeni şifre:', '<input id="np" type="password" minlength="8" autocomplete="new-password" required>')}
    ${row('Yeni şifre (tekrar):', '<input id="np2" type="password" minlength="8" autocomplete="new-password" required>')}
    <div class="acc-save"><button class="btn pri">🔒 Şifreyi güncelle</button></div></form>
    <form id="em"><h3 class="acc-sec">E-posta değiştir</h3>
    ${row('Yeni e-posta:', '<input id="ne" type="email" autocomplete="email" required><p class="hint">Yeni adrese onay bağlantısı gönderilir; onaylayınca değişir.</p>')}
    <div class="acc-save"><button class="btn">✉️ Onay bağlantısı gönder</button></div></form>`;
  $('#pw', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#np', box).value; const b = $('#np2', box).value;
    if (a !== b) { toast('Şifreler aynı değil', 'err'); return; }
    try { await api.updateAuth({ password: a }); toast('Şifre güncellendi'); e.target.reset(); } catch (err) { toast(errMsg(err), 'err'); }
  });
  $('#em', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api.updateAuth({ email: $('#ne', box).value.trim() }); toast('Onay bağlantısı gönderildi'); e.target.reset(); } catch (err) { toast(errMsg(err), 'err'); }
  });
}

// ---------- Tercihler ----------
function prefs(box, me) {
  const theme = document.documentElement.dataset.theme;
  box.innerHTML = `<form id="pf">
    ${row('Tema:', `<select id="th"><option value="dark" ${theme === 'dark' ? 'selected' : ''}>Koyu</option><option value="light" ${theme === 'light' ? 'selected' : ''}>Açık</option></select>`)}
    ${row('Takımın:', `<select id="tm">${teamOptions(me.team || '')}</select><p class="hint">Seçtiğin takımın rozetini kazanırsın; takımını değiştirirsen rozet de değişir.</p>`)}
    ${row('E-posta seçenekleri:', `<label class="chk"><input type="checkbox" id="em2" ${me.email_news ? 'checked' : ''}> Haberler ve güncelleme e-postaları al</label>`)}
    <div class="acc-save"><button class="btn pri">💾 Kaydet</button></div></form>`;
  $('#pf', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = $('#th', box).value;
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch { /* yok say */ }
    try { await api.updateProfile({ team: $('#tm', box).value || null, email_news: $('#em2', box).checked }); toast('Tercihler kaydedildi'); } catch (err) { toast(errMsg(err), 'err'); }
  });
}

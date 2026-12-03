// Etkileşim sayfaları: konu açma, giriş/kayıt, profil, canlı sohbet
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, format, ago, num, avatar, userLink, ROLE_LABEL, toast, errMsg, safeUrl, modal, compressImage, $ } from './util.js';
import { editorHtml, bindEditor, topicRow, RULES_HTML, PRIVACY_HTML } from './views.js';

const needLogin = (el) => {
  el.innerHTML = `<div class="card auth-box"><div class="card-b empty">Bu sayfa için giriş yapmalısın.<br><br>
    <a class="btn pri" href="#/login">Giriş yap</a> <a class="btn" href="#/register">Kayıt ol</a></div></div>`;
};
const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } finally { btn.disabled = false; } };

// ---------- Yeni konu ----------
export async function compose(el, { query, go }) {
  if (!api.me()) return needLogin(el);
  const forums = await api.forumList();
  const sel = forums.find((f) => f.slug === query.f) || forums.find((f) => f.slug === 'sohbet') || forums[0];
  el.innerHTML = `<div class="page-h"><div><h1>✍️ Yeni konu</h1><p>Bilgini paylaş, soru sor ya da ROM yayınla.</p></div></div>
  <form class="card" id="cf"><div class="card-b">
    <div class="grid2">
      <div class="field"><label>Bölüm</label><select id="cfForum">${forums.map((f) => `<option value="${f.id}" data-rom="${f.is_rom}" ${f.id === sel.id ? 'selected' : ''}>${esc(f.icon)} ${esc(f.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Önek</label><select id="cfPrefix"><option value="">— yok —</option>${SITE.prefixes.map((p) => `<option>${esc(p)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>Başlık</label><input id="cfTitle" required minlength="5" maxlength="140" placeholder="Açıklayıcı bir başlık yaz (ör. Poco F6 HyperOS 2 Mod ROM — Türkçe)"></div>
    <div class="field"><label>Etiketler <span class="hint">(virgülle ayır, en fazla 6: poco-f6, hyperos2)</span></label><input id="cfTags" maxlength="120"></div>
    <label class="row sm" style="margin-bottom:14px;gap:8px;cursor:pointer"><input type="checkbox" id="cfIsRom"> Bu konu bir ROM / dosya paylaşımı</label>
    <fieldset class="rom-fields" id="romFields" hidden><legend>📦 ROM bilgileri</legend>
      <div class="grid2">
        <div class="field"><label>Cihaz (kod adıyla)</label><input id="rDevice" maxlength="80" placeholder="Poco F6 (peridot)"></div>
        <div class="field"><label>Sürüm</label><input id="rVersion" maxlength="60" placeholder="OS2.0.6.0.VNPMIXM"></div>
        <div class="field"><label>Android</label><input id="rAndroid" maxlength="10" placeholder="15"></div>
        <div class="field"><label>Boyut</label><input id="rSize" maxlength="20" placeholder="6.2 GB"></div>
        <div class="field"><label>İndirme linki</label><input id="rUrl" type="url" placeholder="https://…"></div>
        <div class="field"><label>Yedek link (opsiyonel)</label><input id="rMirror" type="url" placeholder="https://…"></div>
      </div>
      <p class="hint">Dosyaları GitHub Releases, SourceForge, Google Drive veya MEGA'ya yükleyip linkini ekle. Yalnızca ücretsiz ve paylaşımı serbest dosyalar.</p>
    </fieldset>
    <div class="field"><label>Mesaj</label>${editorHtml('cfBody', '', 'Detayları yaz: özellikler, kurulum adımları, değişiklik listesi…')}</div>
    <div id="cfPrev" class="preview p-body" hidden></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="cfPrevBtn">Önizle</button><button class="btn pri" type="submit">Konuyu yayınla</button></div>
  </div></form>`;
  bindEditor(el);
  const romBox = $('#romFields', el); const isRom = $('#cfIsRom', el);
  const syncRom = () => { romBox.hidden = !isRom.checked; };
  $('#cfForum', el).addEventListener('change', (e) => { isRom.checked = e.target.selectedOptions[0].dataset.rom === 'true'; syncRom(); });
  isRom.checked = sel.is_rom; syncRom();
  isRom.addEventListener('change', syncRom);
  $('#cfPrevBtn', el).addEventListener('click', () => { const p = $('#cfPrev', el); p.hidden = false; p.innerHTML = format($('#cfBody', el).value) || '<span class="muted">Boş</span>'; });

  $('#cf', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (id) => $(id, el).value.trim();
    const title = v('#cfTitle'); const body = v('#cfBody');
    if (title.length < 5) return toast('Başlık en az 5 karakter olmalı.', 'err');
    if (!body) return toast('Mesaj boş olamaz.', 'err');
    const tags = [...new Set(v('#cfTags').toLocaleLowerCase('tr').split(',').map((s) => s.trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '')).filter(Boolean))].slice(0, 6);
    let rom = null;
    if (isRom.checked) {
      rom = { device: v('#rDevice'), version: v('#rVersion'), android: v('#rAndroid'), size: v('#rSize'), url: safeUrl(v('#rUrl')), mirror: safeUrl(v('#rMirror')) };
      if (!rom.device || !rom.url) return toast('ROM için cihaz ve geçerli bir indirme linki (https://) gerekli.', 'err');
    }
    busy(e.submitter, async () => {
      try {
        const id = await api.createTopic({ forumId: +$('#cfForum', el).value, title, prefix: $('#cfPrefix', el).value, tags, rom, body });
        toast('Konun yayınlandı 🎉'); go(`#/t/${id}`);
      } catch (err) { toast(errMsg(err), 'err'); }
    });
  });
}

// ---------- Giriş / kayıt ----------
export function login(el, { go }) {
  if (api.me()) return go('#/');
  el.innerHTML = `<form class="card auth-box" id="lf"><div class="card-h"><h2>Giriş yap</h2></div><div class="card-b">
    <div class="field"><label>E-posta</label><input id="lEmail" type="email" required autocomplete="email"></div>
    <div class="field"><label>Şifre</label><input id="lPass" type="password" required autocomplete="current-password"></div>
    <button class="btn pri" style="width:100%" type="submit">Giriş yap</button>
    <div class="row sm" style="justify-content:space-between;margin-top:14px"><a href="#/register">Hesabın yok mu? <b>Kayıt ol</b></a><a href="#" id="forgot">Şifremi unuttum</a></div>
  </div></form>`;
  $('#lf', el).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => {
      try { await api.signIn({ email: $('#lEmail', el).value.trim(), password: $('#lPass', el).value }); toast('Hoş geldin!'); go('#/'); } catch (err) { toast(errMsg(err), 'err'); }
    });
  });
  $('#forgot', el).addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('#lEmail', el).value.trim();
    if (!email) return toast('Önce e-posta adresini yaz.', 'err');
    try { await api.resetPassword(email); toast('Şifre sıfırlama bağlantısı gönderildi.'); } catch (err) { toast(errMsg(err), 'err'); }
  });
}

export function register(el, { go }) {
  if (api.me()) return go('#/');
  el.innerHTML = `<form class="card auth-box" id="rf"><div class="card-h"><h2>Topluluğa katıl</h2></div><div class="card-b">
    <div class="field"><label>Kullanıcı adı</label><input id="rUser" required pattern="[A-Za-z0-9_.\\-]{3,24}" title="3-24 karakter: harf, rakam, _ . -" autocomplete="username"><span class="hint">3-24 karakter; harf, rakam, _ . -</span></div>
    <div class="field"><label>E-posta</label><input id="rEmail" type="email" required autocomplete="email"></div>
    <div class="field"><label>Şifre</label><input id="rPass" type="password" required minlength="8" autocomplete="new-password"><span class="hint">En az 8 karakter</span></div>
    <label class="row sm consent"><input type="checkbox" required> <span><button type="button" class="linkish" data-doc="rules">Forum Kuralları</button>'nı ve <button type="button" class="linkish" data-doc="privacy">Gizlilik Politikası</button>'nı okudum, kabul ediyorum.</span></label>
    <button class="btn pri" style="width:100%" type="submit">Kayıt ol</button>
    <p class="sm" style="text-align:center;margin:14px 0 0"><a href="#/login">Zaten üye misin? <b>Giriş yap</b></a></p>
  </div></form>`;
  el.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    if (b.dataset.doc === 'rules') modal('Forum Kuralları', RULES_HTML);
    else modal('Gizlilik Politikası', PRIVACY_HTML);
  }));
  $('#rf', el).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => {
      try {
        const r = await api.signUp({ username: $('#rUser', el).value.trim(), email: $('#rEmail', el).value.trim(), password: $('#rPass', el).value });
        if (r.needsConfirm) {
          el.innerHTML = '<div class="card auth-box"><div class="card-b empty">📧 Onay e-postası gönderildi. Gelen kutundaki bağlantıya tıkla, sonra giriş yap.</div></div>';
        } else { toast('Kaydın tamamlandı, hoş geldin!'); go('#/'); }
      } catch (err) { toast(errMsg(err), 'err'); }
    });
  });
}

// ---------- Profil ----------
export async function profile(el, { params, go }) {
  const u = await api.profile(decodeURIComponent(params.name));
  if (!u) { el.innerHTML = '<div class="card"><div class="empty">Üye bulunamadı.</div></div>'; return; }
  document.title = `${u.username} — ${SITE.name}`;
  const mine = api.me()?.id === u.id;
  el.innerHTML = `<div class="card"><div class="prof-head">${avatar(u, 92)}<div style="flex:1;min-width:200px">
      <h1>${esc(u.username)} <span class="role-pill ${esc(u.role)}">${ROLE_LABEL[u.role]}</span></h1>
      ${u.device ? `<div class="muted">📱 ${esc(u.device)}</div>` : ''}
      ${u.bio ? `<p style="margin:8px 0 0">${esc(u.bio)}</p>` : ''}
      <div class="prof-stats"><span><b>${num(u.post_count)}</b>Mesaj</span><span><b>${num(u.like_count)}</b>Beğeni</span><span><b>${ago(u.created_at)}</b>Katıldı</span></div>
    </div>${mine ? '<button class="btn" id="editProf">Profili düzenle</button>' : ''}</div></div>
    <div id="editBox"></div>
    <div class="card"><div class="card-h"><h3>Açtığı konular</h3></div><div id="ut"><div class="skel"></div></div></div>`;
  const { items } = await api.topics({ authorId: u.id, sort: 'new' });
  $('#ut', el).innerHTML = items.length ? items.map((t) => topicRow(t)).join('') : '<div class="empty">Henüz konu açmamış.</div>';
  $('#editProf', el)?.addEventListener('click', () => {
    $('#editBox', el).innerHTML = `<form class="card" id="pf"><div class="card-b">
      <div class="av-edit"><span id="avPrev">${avatar(u, 88)}</span><div>
        <label class="btn" for="avFile">📷 Profil resmi seç</label>
        <input id="avFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
        ${u.avatar_url ? '<button type="button" class="btn ghost" id="avDel">Resmi kaldır</button>' : ''}
        <p class="hint">JPG, PNG veya WebP. Otomatik olarak kare kırpılır ve 256×256 boyutuna sıkıştırılır.</p></div></div>
      <div class="field"><label>Cihazın</label><input id="pDev" maxlength="60" value="${esc(u.device || '')}" placeholder="Redmi Note 13 Pro"></div>
      <div class="field"><label>Hakkında</label><textarea id="pBio" maxlength="300" style="min-height:80px">${esc(u.bio || '')}</textarea></div>
      <div class="row" style="justify-content:flex-end"><button class="btn pri">Kaydet</button></div></div></form>`;
    let avatarBlob = null; let removeAvatar = false;
    $('#avFile', el).addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        avatarBlob = await compressImage(file); removeAvatar = false;
        $('#avPrev', el).innerHTML = `<img class="av" style="--s:88px" src="${URL.createObjectURL(avatarBlob)}" alt="">`;
        toast(`Resim hazır (${Math.max(1, Math.round(avatarBlob.size / 1024))} KB). Kaydet'e bas.`);
      } catch (err) { toast(errMsg(err), 'err'); }
    });
    $('#avDel', el)?.addEventListener('click', () => { removeAvatar = true; avatarBlob = null; $('#avPrev', el).innerHTML = avatar({ username: u.username }, 88); });
    $('#pf', el).addEventListener('submit', (e) => {
      e.preventDefault();
      busy(e.submitter, async () => {
        try {
          const patch = { device: $('#pDev', el).value.trim(), bio: $('#pBio', el).value.trim() };
          if (avatarBlob) patch.avatar_url = await api.uploadAvatar(avatarBlob);
          else if (removeAvatar) patch.avatar_url = null;
          await api.updateProfile(patch);
          toast('Profil güncellendi'); go(location.hash, true);
        } catch (err) { toast(errMsg(err), 'err'); }
      });
    });
  });
}

// ---------- Canlı sohbet ----------
const linkify = (s) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener nofollow ugc">$1</a>');

export async function chat(el) {
  const me = api.me();
  const canMod = ['mod', 'admin'].includes(me?.role);
  el.innerHTML = `<div class="page-h"><div><h1>💬 Canlı Sohbet</h1><p>Herkese açık sohbet odası — kurallar burada da geçerli.</p></div></div>
    <div class="card chat"><div class="chat-log" id="log"><div class="skel"></div></div>
    ${me ? '<form class="chat-form" id="chatForm"><input class="input" id="chatIn" maxlength="500" placeholder="Mesaj yaz…" autocomplete="off"><button class="btn pri">Gönder</button></form>'
    : '<div class="chat-form" style="justify-content:center"><a class="btn pri" href="#/login">Sohbete katılmak için giriş yap</a></div>'}</div>`;
  const log = $('#log', el);
  const msgHtml = (m) => `<div class="msg ${me && m.author_id === me.id ? 'me' : ''}" data-id="${m.id}">${avatar(m.author, 32)}
    <div class="msg-b"><div class="msg-h">${userLink(m.author)}<span>${ago(m.created_at)}</span>${canMod || (me && m.author_id === me.id) ? '<button class="msg-del" title="Sil">✕</button>' : ''}</div>${linkify(m.body)}</div></div>`;
  const add = (m) => {
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
    log.insertAdjacentHTML('beforeend', msgHtml(m));
    if (near) log.scrollTop = log.scrollHeight;
  };
  const hist = await api.chatHistory();
  log.innerHTML = hist.length ? '' : '<div class="empty">İlk mesajı sen yaz 👋</div>';
  hist.forEach(add); log.scrollTop = log.scrollHeight;

  const unsub = api.chatSubscribe((m) => { $('.empty', log)?.remove(); if (!log.querySelector(`[data-id="${m.id}"]`)) add(m); }, (id) => log.querySelector(`[data-id="${id}"]`)?.remove());
  log.addEventListener('click', async (e) => {
    const b = e.target.closest('.msg-del'); if (!b) return;
    try { await api.chatDelete(+b.closest('.msg').dataset.id); } catch (err) { toast(errMsg(err), 'err'); }
  });
  let last = 0;
  $('#chatForm', el)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = $('#chatIn', el); const body = inp.value.trim();
    if (!body) return;
    if (Date.now() - last < 1500) return toast('Biraz yavaş 🙂', 'err');
    last = Date.now(); inp.value = '';
    try { await api.chatSend(body); } catch (err) { toast(errMsg(err), 'err'); inp.value = body; }
  });
  return unsub;
}

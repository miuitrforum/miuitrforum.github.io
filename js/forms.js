// Etkileşim sayfaları: konu açma, giriş/kayıt, profil, canlı sohbet
import { canShareRom, romNotice } from './featured.js';
import { api } from './api.js';
import { forumTree, forumGroups, crumbs, fmkosMemberForum, isFmkos, FMKOS_SLUG } from './forumtree.js';
import { SITE } from './config.js';
import { esc, format, ago, num, avatar, userLink, ROLE_LABEL, toast, errMsg, safeUrl, modal, compressImage, $, $$ } from './util.js';
import { editorHtml, bindEditor, isUploading, editorValue, prefixTag, RULES_HTML, PRIVACY_HTML } from './views.js';

const needLogin = (el) => {
  el.innerHTML = `<div class="card auth-box"><div class="card-b empty">Bu sayfa için giriş yapmalısın.<br><br>
    <a class="btn pri" href="#/login">Giriş yap</a> <a class="btn" href="#/register">Kayıt ol</a></div></div>`;
};
const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } finally { btn.disabled = false; } };

// ---------- Yeni konu ----------
export async function compose(el, { query, go }) {
  if (!api.me()) return needLogin(el);
  const tree = await forumTree();
  const groups = forumGroups(tree).map((g) => ({ ...g, forums: g.forums.filter((f) => !f.staff_only || canShareRom()) })).filter((g) => g.forums.length);
  const forums = groups.flatMap((g) => g.forums);
  const bySlug = (slug) => forums.find((f) => f.slug === slug);
  const sel = bySlug(query.f) || (query.f === FMKOS_SLUG ? fmkosMemberForum(tree) : null) || bySlug('sohbet') || forums[0];
  if (!sel) { el.innerHTML = '<div class="card"><div class="empty">Konu açabileceğin bir bölüm bulunamadı.</div></div>'; return; }
  el.innerHTML = `<div id="cfCrumbs">${crumbs(tree, sel.slug, { withForum: true })}</div><div class="page-h"><h1>Konu aç</h1></div>
  <form class="card" id="cf"><div class="card-b">
    <div class="field"><label for="cfForum">Bölüm</label><select id="cfForum">${groups.map(({ cat, forums: list }) => `<optgroup label="${esc(cat.name)}">${list.map((f) => `<option value="${f.id}" data-slug="${esc(f.slug)}" data-rom="${f.is_rom}" ${f.id === sel.id ? 'selected' : ''}>${f.parent_id ? '&nbsp;&nbsp;&nbsp;└ ' : ''}${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <p class="fk-rule" id="fkRule" hidden>Bu bölümde yalnızca FMKOS Prime ile ilgili konu açabilirsin. Cihazını ve kurulu sürümü yazarsan daha hızlı cevap alırsın.</p>
    <div id="romNotice" hidden>${romNotice()}</div>
    <input type="hidden" id="cfPrefix" value="">
    <div class="cf-title"><div class="dd pfx-dd"><button type="button" class="icon-btn pfx-btn" id="cfPfxBtn" aria-label="Önek seç">(Önek yok) ▾</button>
      <div class="dd-menu pfx-menu"><button type="button" class="pfx-opt on" data-p="">(Önek yok)</button>${[...new Set(SITE.prefixes.map((x) => x[3]))].map((g) => `<div class="pfx-gh">${esc(g)}</div>${SITE.prefixes.filter((x) => x[3] === g).map(([p]) => `<button type="button" class="pfx-opt" data-p="${esc(p)}">${prefixTag(p)}</button>`).join('')}`).join('')}</div></div>
      <input id="cfTitle" required minlength="5" maxlength="140" placeholder="Konu başlığı"></div>
    <label class="row sm" style="margin-bottom:14px;gap:8px;cursor:pointer" ${canShareRom() ? '' : 'hidden'}><input type="checkbox" id="cfIsRom"> Bu konu bir ROM / dosya paylaşımı</label>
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
    ${editorHtml('cfBody', '', 'Detayları yaz: özellikler, kurulum adımları, değişiklik listesi…', { rows: 12 })}
    <div class="cf-row"><label for="cfTags">Etiketler:</label><div><input id="cfTags" class="input" maxlength="120" placeholder="ör. poco-f6, hyperos3"><p class="hint">Birden fazla etiket virgülle ayrılmalıdır.</p></div></div>
    <div id="cfBodyPrev" class="cf-full-prev" hidden></div>
    <div class="cf-actions"><button class="btn pri" type="submit">Konuyu paylaş</button><button type="button" class="btn" id="cfPrevBtn">Önizleme</button></div>
  </div></form>`;
  bindEditor(el);
  const romBox = $('#romFields', el); const isRom = $('#cfIsRom', el);
  const admin = canShareRom();
  const syncRom = () => {
    if (!admin) isRom.checked = false;
    romBox.hidden = !isRom.checked;
    const slug = $('#cfForum', el).selectedOptions[0]?.dataset.slug;
    $('#cfCrumbs', el).innerHTML = crumbs(tree, slug, { withForum: true });
    $('#fkRule', el).hidden = !isFmkos(tree, slug);
    $('#romNotice', el).hidden = admin || $('#cfForum', el).selectedOptions[0]?.dataset.rom !== 'true';
  };
  const prev = () => { const p = $('#cfPrefix', el).value; $('#cfPfxBtn', el).innerHTML = `${p ? prefixTag(p) : '(Önek yok)'} ▾`; };
  $$('.pfx-opt', el).forEach((b) => b.addEventListener('click', () => {
    $$('.pfx-opt', el).forEach((x) => x.classList.toggle('on', x === b));
    $('#cfPrefix', el).value = b.dataset.p; prev();
  }));
  $('#cfTitle', el).addEventListener('input', prev);
  $('#cfForum', el).addEventListener('change', (e) => { isRom.checked = e.target.selectedOptions[0].dataset.rom === 'true'; syncRom(); });
  isRom.checked = sel.is_rom; syncRom();
  isRom.addEventListener('change', syncRom);
  $('#cfPrevBtn', el).addEventListener('click', () => {
    const box = $('#cfBodyPrev', el);
    const tags = $('#cfTags', el).value.split(',').map((t) => t.trim()).filter(Boolean);
    box.hidden = false;
    box.innerHTML = `<div class="hint">Önizleme — paylaşınca konun böyle görünecek</div>
      <h2 class="cf-prev-t">${prefixTag($('#cfPrefix', el).value)}${esc($('#cfTitle', el).value.trim() || 'Konu başlığı')}</h2>
      <div class="p-body">${format(editorValue($('#cfBody', el))) || '<span class="muted">Mesaj boş</span>'}</div>
      ${tags.length ? `<div class="cf-prev-tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#cf', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (id) => $(id, el).value.trim();
    const title = v('#cfTitle'); const body = editorValue($('#cfBody', el));
    if (title.length < 5) return toast('Başlık en az 5 karakter olmalı.', 'err');
    if (!body) return toast('Mesaj boş olamaz.', 'err');
    if (isUploading(body)) return toast('Görsel yükleniyor, biraz bekle.', 'err');
    const tags = [...new Set(v('#cfTags').toLocaleLowerCase('tr').split(',').map((s) => s.trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '')).filter(Boolean))].slice(0, 6);
    let rom = null;
    if (isRom.checked && admin) {
      rom = { device: v('#rDevice'), version: v('#rVersion'), android: v('#rAndroid'), size: v('#rSize'), url: safeUrl(v('#rUrl')), mirror: safeUrl(v('#rMirror')) };
      if (!rom.device || !rom.url) return toast('ROM için cihaz ve geçerli bir indirme linki (https://) gerekli.', 'err');
    }
    busy(e.submitter, async () => {
      try {
        const id = await api.createTopic({ forumId: +$('#cfForum', el).value, title, prefix: $('#cfPrefix', el).value, tags, rom, body });
        toast('Konun yayınlandı'); go(`#/t/${id}`);
      } catch (err) { toast(errMsg(err), 'err'); }
    });
  });
}

// ---------- Giriş / kayıt ----------
/** Şifre sıfırlama bağlantısından sonra yeni şifre belirleme ekranı */
export function resetPassword(el, { go }) {
  document.title = `Yeni şifre belirle — ${SITE.name}`;
  if (!api.me()) {
    el.innerHTML = `<div class="card auth-box"><div class="card-h"><h2>Şifre sıfırlama</h2></div><div class="card-b">
      <p>Bu sıfırlama bağlantısının süresi dolmuş ya da daha önce kullanılmış.</p>
      <p class="hint">Giriş sayfasında e-posta adresini yazıp <b>Şifremi unuttum</b>'a basarak yeni bir bağlantı isteyebilirsin.</p>
      <a class="btn pri" style="width:100%" href="#/login">Giriş sayfasına git</a></div></div>`;
    return;
  }
  el.innerHTML = `<form class="card auth-box" id="rp"><div class="card-h"><h2>🔑 Yeni şifreni belirle</h2></div><div class="card-b">
    <p class="hint">Hesabın: <b>${esc(api.me().username)}</b>. Yeni şifreni iki kez yaz; kaydettikten sonra bu şifreyle giriş yapacaksın.</p>
    <div class="field"><label>Yeni şifre</label><input id="rp1" type="password" minlength="8" required autocomplete="new-password"><span class="hint">En az 8 karakter</span></div>
    <div class="field"><label>Yeni şifre (tekrar)</label><input id="rp2" type="password" minlength="8" required autocomplete="new-password"></div>
    <button class="btn pri" style="width:100%" type="submit">Şifremi kaydet</button>
  </div></form>`;
  $('#rp', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const a = $('#rp1', el).value; const b = $('#rp2', el).value;
    if (a !== b) { toast('İki şifre aynı değil.', 'err'); return; }
    busy(e.submitter, async () => {
      try { await api.updateAuth({ password: a }); toast('Şifren güncellendi. Artık yeni şifrenle giriş yapabilirsin.'); go('#/'); } catch (err) { toast(errMsg(err), 'err'); }
    });
  });
}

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
    <div class="field"><label for="rName">Ad soyad</label><input id="rName" required minlength="2" maxlength="80" pattern=".*\\S.*\\S.*" title="Adını ve soyadını yaz" autocomplete="name"><span class="hint">Diğer üyelere gösterilmez</span></div>
    <div class="field"><label>Kullanıcı adı</label><input id="rUser" required pattern="[A-Za-z0-9_.\\-]{3,24}" title="3-24 karakter: harf, rakam, _ . -" autocomplete="username"><span class="hint">3-24 karakter; harf, rakam, _ . -</span></div>
    <div class="field"><label>E-posta</label><input id="rEmail" type="email" required autocomplete="email"><span class="hint">Doğrulama gerekmez. Şifreni unutursan bağlantı bu adrese gelir, doğru yaz</span></div>
    <div class="field"><label>Şifre</label><input id="rPass" type="password" required minlength="8" autocomplete="new-password"><span class="hint">En az 8 karakter</span></div>
    <label class="row sm consent"><input type="checkbox" required> <span><button type="button" class="linkish" data-doc="rules">Kullanım Şartları ve Kuralları</button> (sorumluluk reddi dahil) ve <button type="button" class="linkish" data-doc="privacy">Gizlilik Politikası</button>'nı okudum, kabul ediyorum. MIUITR Forum'un Xiaomi ile resmi bir bağı olmadığını biliyorum.</span></label>
    <button class="btn pri" style="width:100%" type="submit">Kayıt ol</button>
    <p class="sm" style="text-align:center;margin:14px 0 0"><a href="#/login">Zaten üye misin? <b>Giriş yap</b></a></p>
  </div></form>`;
  el.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    if (b.dataset.doc === 'rules') modal('Şartlar ve Kurallar', RULES_HTML);
    else modal('Gizlilik Politikası', PRIVACY_HTML);
  }));
  $('#rf', el).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => {
      try {
        const r = await api.signUp({ fullName: $('#rName', el).value.trim(), username: $('#rUser', el).value.trim(), email: $('#rEmail', el).value.trim(), password: $('#rPass', el).value });
        if (r.needsConfirm) {
          el.innerHTML = '<div class="card auth-box"><div class="card-b empty">📧 Onay e-postası gönderildi. Gelen kutundaki bağlantıya tıkla, sonra giriş yap.</div></div>';
        } else { toast('Kaydın tamamlandı, hoş geldin!'); go('#/'); }
      } catch (err) { toast(errMsg(err), 'err'); }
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

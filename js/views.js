// Okuma sayfaları: ana sayfa, forum, konu, ROM'lar, yeni mesajlar, arama, üyeler, sabit sayfalar
import { canShareRom } from './featured.js';
import { api } from './api.js';
import { SITE, ADS } from './config.js';
import { adSlot } from './ads.js';
import { icon } from './icons.js';
import { shareBar, bindShare } from './pages.js';
import { userCard } from './profilecard.js';
import { esc, format, ago, num, avatar, userLink, ROLE_LABEL, toast, errMsg, pager, safeUrl, $, $$ } from './util.js';

const PS = SITE.pageSize;
const skeleton = (n = 5) => `<div class="card">${'<div class="skel"></div>'.repeat(n)}</div>`;
const isMod = () => ['mod', 'admin'].includes(api.me()?.role);
const PFX = new Map(SITE.prefixes.map(([n, c, i]) => [n, { c, i }]));
/** Konu öneki: renkli mini kart, solda yuvarlak kesik ikon yuvası */
export const prefixTag = (p) => {
  if (!p) return '';
  const x = PFX.get(p) || { c: '#5d6167', i: 'flag' };
  return `<span class="prefix" style="--c:${x.c}"><i>${icon(x.i, 11)}</i>${esc(p)}</span>`;
};
const notFound = (el, what = 'Sayfa') => { el.innerHTML = `<div class="card"><div class="empty"><h2>${what} bulunamadı</h2><a class="btn" href="#/">Ana sayfaya dön</a></div></div>`; };

// ---------- Ortak parçalar ----------
export function topicRow(t, showForum = true) {
  const pages = Math.ceil((t.reply_count + 1) / PS);
  const dev = t.rom?.device ? `<span class="t-dev">${esc(t.rom.device)}</span>` : '';
  return `<div class="trow ${t.pinned ? 'pinned' : ''}">
    ${t.pinned ? `<span class="t-pin">${icon('pin', 11)} Sabit İçerik</span>` : ''}
    <a class="t-av" href="#/u/${encodeURIComponent(t.author?.username || '')}">${avatar(t.author, 34)}</a>
    <div class="t-main">
      <a class="t-title" href="#/t/${t.id}">${t.locked ? '🔒 ' : ''}${prefixTag(t.prefix)}<span class="t-tx">${esc(t.title)}</span></a>${dev}
      <div class="t-sub">${userLink(t.author)} · ${ago(t.created_at)}${pages > 1 ? ` · <a href="#/t/${t.id}?p=${pages}">${pages}. sayfa</a>` : ''}</div>
    </div>
    <div class="t-forum">${showForum && t.forum ? `<a href="#/f/${esc(t.forum.slug)}">${esc(t.forum.name)}</a>` : ''}</div>
    <div class="t-n">${num(t.reply_count)}</div>
    <div class="t-n">${num(t.views)}</div>
    <div class="t-date">${ago(t.last_post_at)}</div>
    <div class="t-lastu">${userLink(t.last)}</div>
  </div>`;
}
export const topicHead = (showForum = true) => `<div class="trow thead"><span></span><span>Konu</span><span>${showForum ? 'Bölüm' : ''}</span><span>Cevap</span><span>Görüntüleme</span><span>Son mesaj</span><span></span></div>`;

const SORTS = [['latest', 'Son aktivite'], ['new', 'Yeni konular'], ['replies', 'En çok cevap'], ['likes', 'En çok beğeni'], ['views', 'En çok görüntülenen']];
function sortTabs(base, cur) {
  const sep = base.includes('?') ? '&' : '?';
  return `<div class="tabs">${SORTS.map(([k, l]) => `<a class="${k === cur ? 'on' : ''}" href="${base}${sep}sort=${k}">${l}</a>`).join('')}</div>`;
}

async function topicList(el, opts, base) {
  const sort = opts.sort || 'latest';
  const page = opts.page || 1;
  const { items, total } = await api.topics({ ...opts, sort, page });
  el.innerHTML = `<div class="card">${sortTabs(base, sort)}
    ${items.length ? topicHead(!opts.forumId) + items.map((t) => topicRow(t, !opts.forumId)).join('') : '<div class="empty">Henüz konu yok. İlk konuyu sen aç! ✨</div>'}
  </div>${pager(page, total, PS, `${base}${base.includes('?') ? '&' : '?'}sort=${sort}`)}`;
}

// ---------- Ana sayfa ----------
const subLinks = (subs) => (subs?.length
  ? `<div class="f-subs">${subs.map((x) => `<a href="#/f/${esc(x.slug)}"><i>${esc(x.icon)}</i>${esc(x.name)}</a>`).join('')}</div>` : '');
const forumRow = (f) => `<div class="forum-row${f.slug === 'fmkos-prime' ? ' fk-row' : ''}">
    <div class="f-ico">${esc(f.icon)}</div>
    <div style="min-width:0"><a class="f-name" href="#/f/${esc(f.slug)}">${esc(f.name)}</a>${f.is_rom ? '<span class="tag-rom">ROM</span>' : ''}
      <div class="f-desc">${esc(f.description || '')}</div></div>
    <div class="f-stats"><b>${num(f.topic_count)}</b> konu<br><b>${num(f.post_count)}</b> mesaj</div>
    <div class="f-last"><span class="muted">${f.topic_count ? `${num(f.topic_count)} konu` : 'Henüz konu yok'}</span></div>
  </div>`;

export async function home(el) {
  el.innerHTML = `<section class="hero">
      <h1>Xiaomi, HyperOS ve Custom ROM topluluğu</h1>
      <p>FMKOS Prime başta olmak üzere doğrulanmış ROM'lar, adım adım rehberler, sorun çözümleri ve sıcak bir sohbet ortamı. Bilgini paylaş, birlikte öğrenelim.</p>
      <div class="row"><a class="btn pri" href="#/new">✍️ Konu aç</a><a class="btn" href="#/roms">📦 ROM arşivi</a><a class="btn" href="#/chat">💬 Canlı sohbet</a></div>
    </section><section class="card" id="homeLatest"><div class="card-h"><h2>🆕 Son konular</h2><a class="hint" href="#/whats-new?tab=konular">Tümü →</a></div><div>${skeleton(4)}</div></section><div id="cats">${skeleton(8)}</div>`;
  const [cats, latest] = await Promise.all([api.categories(), api.topics({ sort: 'latest', page: 1 }).catch(() => ({ items: [] }))]);
  const lb = $('#homeLatest > div:last-child', el);
  if (latest.items.length) lb.innerHTML = topicHead() + latest.items.slice(0, 8).map((t) => topicRow(t)).join('');
  else $('#homeLatest', el).remove();
  $('#cats', el).innerHTML = cats.map((c) => `<section class="card">
      <div class="card-h"><h2>${esc(c.name)}</h2></div>
      ${c.forums.map((f) => `<div class="forum-row${f.slug === 'fmkos-prime' ? ' fk-row' : ''}">
        <div class="f-ico">${esc(f.icon)}</div>
        <div style="min-width:0"><a class="f-name" href="#/f/${esc(f.slug)}">${esc(f.name)}</a>${f.is_rom ? '<span class="tag-rom">ROM</span>' : ''}
          <div class="f-desc">${esc(f.description || '')}</div>${subLinks(f.subs)}</div>
        <div class="f-stats"><b>${num(f.topic_count)}</b> konu<br><b>${num(f.post_count)}</b> mesaj</div>
        <div class="f-last">${f.last ? `<a class="t" href="#/t/${f.last.id}">${prefixTag(f.last.prefix)}<span class="t-tx">${esc(f.last.title)}</span></a><span class="muted">${ago(f.last.last_post_at)} · </span>${userLink(f.last.last)}` : '<span class="muted">Henüz konu yok</span>'}</div>
      </div>`).join('')}
    </section>`).join('');
}

// ---------- Forum ----------
export async function forum(el, { params, query }) {
  el.innerHTML = skeleton();
  const f = await api.forum(params.slug);
  if (!f) return notFound(el, 'Bölüm');
  document.title = `${f.name} — ${SITE.name}`;
  el.innerHTML = `<div class="crumbs"><a href="#/">Forumlar</a><span>›</span>${f.parent ? `<a href="#/f/${esc(f.parent.slug)}">${esc(f.parent.name)}</a><span>›</span>` : ''}${esc(f.name)}</div>
    <div class="page-h"><div><h1>${esc(f.icon)} ${esc(f.name)}</h1><p>${esc(f.description || '')}</p></div>
      ${f.staff_only && !canShareRom() ? '<span class="pill-lock">🔒 Yalnızca yönetim konu açabilir</span>' : `<a class="btn pri" href="#/new?f=${esc(f.slug)}">✍️ Yeni konu</a>`}</div>
    ${f.subs?.length ? `<section class="card"><div class="card-h"><h2>📂 Alt forumlar</h2></div>${f.subs.map(forumRow).join('')}</section>` : ''}<div id="list">${skeleton()}</div>`;
  await topicList($('#list', el), { forumId: f.id, sort: query.sort, page: +query.p || 1 }, `#/f/${f.slug}`);
}

// ---------- Konu ----------
function romCard(rom) {
  const url = safeUrl(rom.url); const mirror = safeUrl(rom.mirror || '');
  return `<div class="rom-card"><div>
      <div class="rom-dev">📦 ${esc(rom.device)}</div>
      <div class="rom-spec">${rom.version ? `<span>Sürüm: <b>${esc(rom.version)}</b></span>` : ''}${rom.android ? `<span>Android: <b>${esc(rom.android)}</b></span>` : ''}${rom.size ? `<span>Boyut: <b>${esc(rom.size)}</b></span>` : ''}</div>
      <div class="hint" style="margin-top:8px">⚠️ Yüklemeden önce yedek alın. Dosyalar üçüncü taraf bağlantılardadır; sorumluluk paylaşana aittir.</div>
    </div><div class="rom-actions">
      ${url ? `<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener nofollow">⬇ İndir</a>` : ''}
      ${mirror ? `<a class="btn" href="${esc(mirror)}" target="_blank" rel="noopener nofollow">Yedek link</a>` : ''}
    </div></div>`;
}

function postHtml(p, t, idx, me) {
  const mine = me && p.author?.id === me.id;
  const canEdit = mine || isMod();
  return `<article class="post" id="p${p.id}" data-id="${p.id}">
    <div class="p-user">${userCard(p.author, { compact: true })}</div>
    <div class="p-main">
      <div class="p-head"><span>${ago(p.created_at)}${p.edited_at ? ' · düzenlendi' : ''}</span><a href="#/t/${t.id}?p=${Math.ceil(idx / PS)}&post=${p.id}">#${idx}</a></div>
      <div class="p-body">${format(p.body)}</div>
      <div class="p-foot">
        <div class="row" style="gap:6px">
          <button class="btn sm like-btn ${p.liked ? 'on' : ''}" data-act="like" ${me && !mine ? '' : 'disabled'}>👍 <span>${p.like_count}</span></button>
          ${me && (!t.locked || isMod()) ? '<button class="btn sm ghost" data-act="quote">💬 Alıntıla</button>' : ''}
        </div>
        <div class="row" style="gap:6px">
          ${canEdit ? '<button class="btn sm ghost" data-act="edit">Düzenle</button>' : ''}
          ${canEdit && idx > 1 ? '<button class="btn sm ghost danger" data-act="del">Sil</button>' : ''}
        </div>
      </div>
    </div></article>`;
}

let lastViewed = null;
export async function topic(el, { params, query, go }) {
  el.innerHTML = skeleton(3);
  const id = +params.id;
  const page = +query.p || 1;
  const [t, posts] = await Promise.all([api.topic(id), api.posts(id, page)]);
  if (!t) return notFound(el, 'Konu');
  // Son sayfadan sonrası istendiyse (ör. son mesaj silindi) son sayfaya git
  const lastPage = Math.max(1, Math.ceil(((t.reply_count || 0) + 1) / PS));
  if (page > lastPage && !posts.items.length) return go(`#/t/${id}?p=${lastPage}`);
  if (page === 1 && lastViewed !== id) { lastViewed = id; api.addView(id); } // yeniden çizimler görüntülenme sayılmaz
  document.title = `${t.title} — ${SITE.name}`;
  const me = api.me();
  const firstIdx = (page - 1) * PS;
  el.innerHTML = `<div class="crumbs"><a href="#/">Forumlar</a><span>›</span><a href="#/f/${esc(t.forum.slug)}">${esc(t.forum.name)}</a></div>
    <div class="page-h"><div><h1>${t.locked ? '🔒 ' : ''}${prefixTag(t.prefix)}${esc(t.title)}</h1>
      <p class="sm">${userLink(t.author)} başlattı · ${ago(t.created_at)} · ${num(t.views)} görüntüleme · ${num(t.reply_count)} cevap</p>
      ${shareBar(t.title)}
      <div class="row" style="gap:6px;margin-top:6px">${t.tags.map((g) => `<a class="chip" href="#/search?tag=${encodeURIComponent(g)}">#${esc(g)}</a>`).join('')}</div></div>
      ${isMod() ? `<div class="row" style="gap:6px">
        <button class="btn sm" data-mod="pin">${t.pinned ? 'Sabitlemeyi kaldır' : '📌 Sabitle'}</button>
        <button class="btn sm" data-mod="lock">${t.locked ? 'Kilidi aç' : '🔒 Kilitle'}</button>
        <button class="btn sm danger" data-mod="delete">Konuyu sil</button></div>` : ''}
    </div>
    ${t.rom && page === 1 ? romCard(t.rom) : ''}
    <div id="posts">${posts.items.map((p, i) => postHtml(p, t, firstIdx + i + 1, me) + ((i + 1) % ADS.inPostEvery === 1 && i < posts.items.length - 1 ? adSlot('inPost', 'post-ad') : '')).join('')}</div>
    ${pager(page, posts.total, PS, `#/t/${id}`)}
    <div class="card" id="replyBox"><div class="card-b">${replyForm(t, me)}</div></div>`;
  bindShare(el);

  const target = query.post && $(`#p${CSS.escape(query.post)}`, el);
  if (target) { target.classList.add('hl'); target.scrollIntoView(); }
  bindTopic(el, t, posts.items, go);
}

function replyForm(t, me) {
  if (!me) return '<div class="empty" style="padding:16px">Cevap yazmak için <a class="btn sm pri" href="#/login">giriş yap</a> veya <a class="btn sm" href="#/register">kayıt ol</a></div>';
  if (t.locked && !isMod()) return '<div class="empty" style="padding:16px">🔒 Bu konu cevaplara kapatıldı.</div>';
  return `<form id="replyForm">${editorHtml('replyBody', '', 'Cevabını yaz… (**kalın**, *italik*, `kod`, > alıntı, link)')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" type="submit">Cevap gönder</button></div></form>`;
}

export function editorHtml(id, value, ph) {
  return `<div class="toolbar">
      <button type="button" data-wrap="**|**" title="Kalın">B</button><button type="button" data-wrap="*|*" title="İtalik"><i>I</i></button>
      <button type="button" data-wrap="~~|~~" title="Üstü çizili"><s>S</s></button><button type="button" data-wrap="\`|\`" title="Kod">&lt;/&gt;</button>
      <button type="button" data-wrap="\`\`\`\\n|\\n\`\`\`" title="Kod bloğu">{ }</button><button type="button" data-wrap="> |" title="Alıntı">❝</button>
      <button type="button" data-wrap="[|](https://)" title="Bağlantı">🔗</button><button type="button" data-wrap="- |" title="Liste">•</button>
      <button type="button" data-img title="Fotoğraf ekle (otomatik küçültülür ve filigranlanır)">📷 Fotoğraf</button>
      <input type="file" accept="image/*" multiple hidden data-imgfile>
    </div><textarea id="${id}" class="input" placeholder="${esc(ph)}" maxlength="20000">${esc(value)}</textarea>`;
}

/** Metinde henüz yüklenmesi bitmemiş görsel yer tutucusu var mı */
export const isUploading = (text) => text.includes('![yükleniyor: ');

/** İmlecin olduğu yere metin ekler */
function insertAt(ta, text) {
  const { selectionStart: s, selectionEnd: e, value } = ta;
  ta.value = value.slice(0, s) + text + value.slice(e);
  ta.selectionStart = ta.selectionEnd = s + text.length;
}

/** Seçilen fotoğrafları sırayla yükler; her biri için yer tutucuyu gerçek adresle değiştirir */
async function uploadImages(ta, btn, files) {
  btn.disabled = true;
  for (const f of files) {
    const mark = `![yükleniyor: ${f.name.replace(/[\]\n]/g, '')}…]()`;
    insertAt(ta, `${mark}\n`);
    btn.textContent = '⏳ Yükleniyor…';
    try {
      const url = await api.uploadPostImage(f);
      ta.value = ta.value.replace(mark, `![](${url})`);
    } catch (e) {
      ta.value = ta.value.replace(`${mark}\n`, '');
      toast(errMsg(e), 'err');
    }
  }
  btn.disabled = false; btn.textContent = '📷 Fotoğraf';
  ta.focus();
}

export function bindEditor(root) {
  $$('.toolbar [data-img]', root).forEach((b) => {
    const input = b.parentElement.querySelector('[data-imgfile]');
    b.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const files = [...input.files].slice(0, 10);
      input.value = '';
      if (files.length) uploadImages(b.closest('.toolbar').nextElementSibling, b, files);
    });
  });
  $$('.toolbar button[data-wrap]', root).forEach((b) => b.addEventListener('click', () => {
    const ta = b.closest('.toolbar').nextElementSibling;
    const [pre, post] = b.dataset.wrap.replace(/\\n/g, '\n').split('|');
    const { selectionStart: s, selectionEnd: e, value } = ta;
    ta.value = value.slice(0, s) + pre + value.slice(s, e) + post + value.slice(e);
    ta.focus(); ta.selectionStart = s + pre.length; ta.selectionEnd = e + pre.length;
  }));
}

function bindTopic(el, t, posts, go) {
  bindEditor(el);
  const reload = () => go(location.hash, true);
  $('#replyForm', el)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = $('#replyBody', el).value.trim();
    if (!body) return toast('Boş mesaj gönderilemez.', 'err');
    if (isUploading(body)) return toast('Görsel yükleniyor, biraz bekle.', 'err');
    const btn = e.submitter; btn.disabled = true;
    try {
      const lastPage = await api.reply(t.id, body);
      toast('Cevabın gönderildi');
      go(`#/t/${t.id}?p=${lastPage}`, true);
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });

  $('#posts', el).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const art = b.closest('.post'); const p = posts.find((x) => x.id === +art.dataset.id);
    try {
      if (b.dataset.act === 'like') {
        b.disabled = true;
        await api.toggleLike(p.id, p.liked);
        p.liked = !p.liked; p.like_count += p.liked ? 1 : -1;
        b.classList.toggle('on', p.liked); $('span', b).textContent = p.like_count; b.disabled = false;
      } else if (b.dataset.act === 'quote') {
        const ta = $('#replyBody', el);
        ta.value += `> **${p.author?.username || ''}:** ${p.body.split('\n').slice(0, 4).join(' ')}\n\n`;
        ta.focus(); ta.scrollIntoView({ block: 'center' });
      } else if (b.dataset.act === 'edit') {
        const body = $('.p-body', art);
        if (body.querySelector('textarea')) return; // zaten düzenleniyor
        body.innerHTML = `${editorHtml(`ed${p.id}`, p.body, '')}<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn sm" data-x="cancel">Vazgeç</button><button class="btn sm pri" data-x="save">Kaydet</button></div>`;
        bindEditor(body);
        body.onclick = async (ev) => {
          const btnX = ev.target.closest('[data-x]'); const x = btnX?.dataset.x; if (!x) return;
          if (x === 'cancel') return reload();
          const v = $(`#ed${p.id}`, body).value.trim(); if (!v) return;
          if (isUploading(v)) return toast('Görsel yükleniyor, biraz bekle.', 'err');
          btnX.disabled = true;
          try { await api.editPost(p.id, v); toast('Düzenlendi'); reload(); } catch (err) { toast(errMsg(err), 'err'); btnX.disabled = false; }
        };
      } else if (b.dataset.act === 'del') {
        if (!confirm('Bu mesaj kalıcı olarak silinsin mi?')) return;
        await api.deletePost(p.id); toast('Mesaj silindi'); reload();
      }
    } catch (err) { toast(errMsg(err), 'err'); b.disabled = false; }
  });

  $$('[data-mod]', el).forEach((b) => b.addEventListener('click', async () => {
    try {
      const m = b.dataset.mod;
      if (m === 'pin') await api.updateTopic(t.id, { pinned: !t.pinned });
      if (m === 'lock') await api.updateTopic(t.id, { locked: !t.locked });
      if (m === 'delete') {
        if (!confirm('Konu ve tüm mesajları kalıcı olarak silinsin mi?')) return;
        await api.deleteTopic(t.id); toast('Konu silindi'); return go(`#/f/${t.forum.slug}`);
      }
      toast('Güncellendi'); reload();
    } catch (err) { toast(errMsg(err), 'err'); }
  }));
}

// ---------- ROM arşivi ----------
export async function roms(el, { query, go }) {
  const page = +query.p || 1;
  el.innerHTML = `<div class="page-h"><div><h1>📦 ROM Arşivi</h1><p>Yönetim tarafından yayınlanan, doğrulanmış ROM'lar.</p></div>
      ${canShareRom() ? '<a class="btn pri" href="#/new?f=fmkos-prime">ROM yayınla</a>' : ''}</div>
    <form id="devForm" class="row" style="margin-bottom:16px"><input class="input" id="dev" style="max-width:340px" placeholder="Cihaz ara: Poco F6, Redmi Note 13…" value="${esc(query.device || '')}"><button class="btn">Filtrele</button></form>
    <div id="grid">${skeleton(3)}</div>`;
  $('#devForm', el).addEventListener('submit', (e) => { e.preventDefault(); go(`#/roms?device=${encodeURIComponent($('#dev', el).value.trim())}`); });
  const { items, total } = await api.topics({ rom: true, device: query.device, sort: 'new', page });
  $('#grid', el).innerHTML = items.length ? `<div class="rom-grid">${items.map((t) => `<a class="rom-tile" href="#/t/${t.id}">
      <div class="rom-dev">${esc(t.rom.device)}</div><h3>${prefixTag(t.prefix)}${esc(t.title)}</h3>
      <div class="rom-spec">${t.rom.version ? `<span><b>${esc(t.rom.version)}</b></span>` : ''}${t.rom.android ? `<span>Android <b>${esc(t.rom.android)}</b></span>` : ''}${t.rom.size ? `<span>${esc(t.rom.size)}</span>` : ''}</div>
      <div class="t-meta">${esc(t.author?.username || '')} · ${ago(t.created_at)} · 👍 ${t.like_count} · 💬 ${t.reply_count}</div></a>`).join('')}</div>
      ${pager(page, total, PS, `#/roms?device=${encodeURIComponent(query.device || '')}`)}`
    : '<div class="card"><div class="empty">Bu filtreye uygun ROM bulunamadı.</div></div>';
}

// ---------- Yeni mesajlar / arama ----------
export async function newPosts(el, { query }) {
  el.innerHTML = '<div class="page-h"><div><h1>Yeni Mesajlar</h1><p>Forumdaki en güncel aktiviteler</p></div></div><div id="list"></div>';
  await topicList($('#list', el), { sort: query.sort, page: +query.p || 1 }, '#/new-posts');
}

export async function search(el, { query }) {
  const q = (query.q || '').trim(); const tag = query.tag || '';
  el.innerHTML = `<div class="page-h"><div><h1>${tag ? `#${esc(tag)}` : `“${esc(q)}” için sonuçlar`}</h1></div></div><div id="list">${skeleton()}</div>`;
  if (!q && !tag) { $('#list', el).innerHTML = '<div class="card"><div class="empty">Aramak için yukarıya bir şeyler yaz.</div></div>'; return; }
  const base = tag ? `#/search?tag=${encodeURIComponent(tag)}` : `#/search?q=${encodeURIComponent(q)}`;
  await topicList($('#list', el), { q, tag, sort: query.sort, page: +query.p || 1 }, base);
}

// ---------- Üyeler ----------
export async function members(el, { query }) {
  const page = +query.p || 1;
  const head = '<div class="page-h"><div><h1>Üyeler</h1><p>En aktif topluluk üyeleri</p></div></div>';
  el.innerHTML = head + skeleton();
  const { items, total } = await api.members(page);
  el.innerHTML = `${head}<div class="card">${items.map((u) => `<div class="topic-row">${avatar(u, 36)}
      <div>${userLink(u)} <span class="role-pill ${esc(u.role)}">${ROLE_LABEL[u.role]}</span><div class="t-meta">${u.device ? `📱 ${esc(u.device)} · ` : ''}Katılım ${ago(u.created_at)}</div></div>
      <div class="t-nums">Mesaj <b>${num(u.post_count)}</b></div><div class="t-nums">Beğeni <b>${num(u.like_count)}</b></div></div>`).join('')}</div>
    ${pager(page, total, PS, '#/members')}`;
}

// ---------- Sabit sayfalar ----------
export const RULES_HTML = `
  <h3>1. Saygı</h3><p>Hakaret, ayrımcılık, kışkırtma ve kişisel saldırı yasaktır. Tartışmalarda konuya odaklanın.</p>
  <h3>2. Paylaşımlar</h3><p>Yalnızca ücretsiz ve yasal olarak dağıtılabilen içerikler paylaşılabilir. Ücretli ROM, lisans kırma, korsan yazılım veya başkalarına ait kişisel veri paylaşımı yasaktır. ROM paylaşırken cihaz, sürüm, değişiklik listesi ve kaynak belirtin.</p>
  <h3>3. Doğru bölüm</h3><p>Konunu uygun bölümde aç; açmadan önce arama yap. Başlıklar açıklayıcı olmalı.</p>
  <h3>4. Reklam ve spam</h3><p>İzinsiz reklam, tekrar eden mesajlar, kısaltılmış veya zararlı bağlantılar silinir; tekrarında hesap kapatılır.</p>
  <h3>5. Sorumluluk</h3><p>Cihazına yaptığın işlemlerin sorumluluğu sana aittir. Flash öncesi mutlaka yedek al. Paylaşılan dosyaların sorumluluğu paylaşana aittir.</p>
  <h3>6. Moderasyon</h3><p>Yöneticiler kurallara aykırı içerikleri uyarı vermeden düzenleyebilir, taşıyabilir veya silebilir.</p>`;

export const PRIVACY_HTML = `
  <p>Kayıt için yalnızca <b>e-posta adresin</b> ve seçtiğin <b>kullanıcı adı</b> saklanır. E-posta adresin diğer üyelere hiçbir zaman gösterilmez.</p>
  <p>Mesajların, profil bilgilerin, profil resmin ve sohbet mesajların herkese açıktır.</p>
  <p>Şifren şifrelenmiş olarak saklanır; biz dahil kimse göremez.</p>
  <p><b>Reklamlar:</b> Site, Google AdSense reklamları gösterir. Google ve iş ortakları, ilgili reklamlar sunmak için çerez ve benzeri teknolojiler kullanabilir. Kişiselleştirilmiş reklamları <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google Reklam Ayarları</a> üzerinden kapatabilirsin. Ayrıntılar: <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">Google reklam politikası</a>.</p>
  <p><b>Tarayıcı depolaması:</b> Oturumun, tema tercihin ve reklam gösterim sıklığı gibi site ayarları tarayıcında saklanır.</p>
  <p><b>Çevrimiçi durumu:</b> Giriş yaptığında kullanıcı adın ve o an baktığın sayfa "Şu an çevrimiçi" listesinde görünür.</p>
  <p><b>Doğum tarihi:</b> Diğer üyelere gösterilmez; yalnızca izin verirsen yaşın görünür.</p>
  <p><b>Görseller:</b> Konulara yüklediğin fotoğraflar küçültülür, site filigranı eklenir ve herkese açık olarak saklanır.</p>
  <p>Hesabının ve verilerinin silinmesini istersen yöneticilere ulaşman yeterli.</p>`;

export function rules(el) {
  el.innerHTML = `<div class="card"><div class="card-b prose"><h1>Forum Kuralları</h1>${RULES_HTML}</div></div>`;
}
export function privacy(el) {
  el.innerHTML = `<div class="card"><div class="card-b prose"><h1>Gizlilik Politikası</h1>${PRIVACY_HTML}</div></div>`;
}

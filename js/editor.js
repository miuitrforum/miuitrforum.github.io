// Görsel (WYSIWYG) mesaj editörü: renkli araç çubuğu, emoji şeridi, dosya ekleri (küçük/tam resim), taslak.
// Yazı alanı contenteditable'dır; görseller ve biçimler yazarken görünür. Kaydederken içerik
// editor-serialize.js ile forum biçimine çevrilir ve gizli textarea'ya yazılır (util.format güvenli gösterir).
import { api } from './api.js';
import { esc, format, toast, errMsg, $, $$ } from './util.js';
import { serialize } from './editor-serialize.js';

const COLORS = ['#000000', '#434343', '#999999', '#ffffff', '#e03131', '#ff6900', '#f59f00', '#fcc419',
  '#2f9e44', '#12b886', '#1098ad', '#1971c2', '#4263eb', '#7048e8', '#ae3ec9', '#d6336c'];
const FONTS = ['Arial', 'Georgia', 'Tahoma', 'Verdana', 'Courier New', 'Times New Roman', 'Comic Sans MS'];
const SIZES = [[1, 'Çok küçük'], [2, 'Küçük'], [3, 'Normal'], [4, 'Orta'], [5, 'Büyük'], [6, 'Çok büyük'], [7, 'Dev']];
const EMOJI_MAIN = ['👍', '🙂', '✌️', '😉', '😕', '😡', '😐', '😎', '😛', '😀', '😱', '😳', '🙄', '😵', '😒', '😶', '😞', '😍', '😆', '🤣', '🤢', '😴', '😏', '👎', '🤔', '🤫', '☕', '😊', '👽', '😈', '🤓', '💩'];
const EMOJI_MORE = ['😂', '😅', '😇', '🥰', '😘', '😜', '🤪', '🤩', '🥳', '😤', '😭', '😢', '😬', '🙏', '👏', '💪', '🔥', '⭐', '✅', '❌', '⚠️', '💯', '🎉', '❤️', '💔', '📱', '💻', '🔧', '⚙️', '📦', '🚀', '🛠️'];
const MAX_FILES = 10;
const IMG_RE = /^image\/(png|jpeg|webp|gif)$/;

let pending = 0; // yüklenmekte olan dosya sayısı (tüm editörler)

/** Bitmemiş yükleme var mı (metin parametresi eski çağrılarla uyum için) */
export const isUploading = (text = '') => pending > 0 || text.includes('![yükleniyor: ');

const btn = (attrs, html, title) => `<button type="button" ${attrs} title="${title}" aria-label="${title}">${html}</button>`;
const menu = (trigger, title, items) => `<div class="dd ed-dd">${btn('class="icon-btn ed-ddb"', trigger, title)}<div class="dd-menu">${items}</div></div>`;
const SEP = '<span class="ed-sep"></span>';
const cmd = (c, arg = '') => `data-cmd="${c}"${arg ? ` data-arg="${esc(arg)}"` : ''}`;

function toolbarHtml(attach) {
  return `<div class="ed-tb">
    ${btn(`${cmd('removeFormat')} class="c-sky"`, '⌫', 'Biçimi temizle')}${SEP}
    ${btn(`${cmd('bold')} class="c-pur"`, '<b>B</b>', 'Kalın')}${btn(`${cmd('italic')} class="c-teal"`, '<i>I</i>', 'İtalik')}
    ${btn(`${cmd('underline')} class="c-red"`, '<u>U</u>', 'Altı çizili')}${btn(`${cmd('strikeThrough')} class="c-pink"`, '<s>S</s>', 'Üstü çizili')}${SEP}
    ${menu('<span class="c-cyan">💧</span>', 'Yazı rengi', `<div class="ed-pal">${COLORS.map((c) => `<button type="button" ${cmd('foreColor', c)} style="background:${c}" title="${c}"></button>`).join('')}</div>`)}
    ${menu('<span class="c-org">A▾</span>', 'Yazı tipi', FONTS.map((f) => `<button type="button" ${cmd('fontName', f)} style="font-family:'${f}'">${f}</button>`).join(''))}
    ${menu('<span class="c-yel">Tт▾</span>', 'Yazı boyutu', SIZES.map(([n, l]) => `<button type="button" ${cmd('fontSize', String(n))} class="fs-${n}">${l}</button>`).join(''))}${SEP}
    ${btn('data-act="link" class="c-grn"', '🔗', 'Bağlantı ekle')}
    ${menu('🖼️', 'Resim ekle', `${attach ? '<button type="button" data-act="imgup">💻 Bilgisayardan yükle</button>' : ''}<button type="button" data-act="imgurl">🌐 Adresten (URL) ekle</button>`)}
    ${btn('data-act="emo"', '🙂', 'Emojiler')}${SEP}
    ${btn('data-act="pre" class="c-sky"', '&lt;/&gt;', 'Kod bloğu')}${btn('data-act="code"', '&gt;_', 'Satır içi kod')}${SEP}
    ${menu('<span class="c-org">≡▾</span>', 'Hizalama', [['justifyLeft', '⬅ Sola'], ['justifyCenter', '↔ Ortala'], ['justifyRight', '➡ Sağa'], ['justifyFull', '☰ İki yana']].map(([c, l]) => `<button type="button" ${cmd(c)}>${l}</button>`).join(''))}
    ${menu('<span class="c-sky">☰▾</span>', 'Liste', `<button type="button" ${cmd('insertUnorderedList')}>• Madde işaretli liste</button><button type="button" ${cmd('insertOrderedList')}>1. Numaralı liste</button>`)}
    ${btn('data-act="table"', '⊞', 'Tablo ekle')}${SEP}
    ${btn(`${cmd('undo')} class="c-grn"`, '↶', 'Geri al')}${btn(`${cmd('redo')} class="c-grn"`, '↷', 'Yinele')}${SEP}
    ${menu('<span class="c-red">💾▾</span>', 'Taslaklar', '<button type="button" data-act="dsave">💾 Taslağı kaydet</button><button type="button" data-act="dload">📂 Taslağı geri yükle</button><button type="button" data-act="ddel">🗑️ Taslağı sil</button>')}
    ${btn('data-act="spoiler"', '🏁', 'Spoiler (gizli içerik)')}${btn(`${cmd('formatBlock', 'blockquote')}`, '🏳️', 'Alıntı')}
    ${btn('data-act="prev" class="c-red"', '⚙️', 'Önizlemeyi aç/kapat')}
    ${attach ? '<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden data-files>' : ''}
  </div>`;
}

/**
 * Editör HTML'i. Gizli textarea (id) her zaman güncel forum biçimini tutar.
 * @param {{attach?: boolean, max?: number, rows?: number}} opts
 */
export function editorHtml(id, value = '', ph = '', { attach = true, max = 20000, rows = 10 } = {}) {
  return `<div class="xed" data-attach="${attach ? 1 : 0}" data-max="${max}">${toolbarHtml(attach)}
    <div class="ed-area p-body" contenteditable="true" role="textbox" aria-multiline="true" data-ph="${esc(ph)}" style="min-height:${Math.max(4, rows) * 24}px">${value ? format(value) : ''}</div>
    <textarea id="${id}" hidden maxlength="${max}">${esc(value)}</textarea>
    <div class="ed-prev p-body" hidden></div>
    <div class="ed-emo"><div class="ed-emo-row">${EMOJI_MAIN.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
      <div class="ed-emo-row ed-emo-more" hidden>${EMOJI_MORE.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
      <button type="button" class="ed-emo-tg" title="Daha fazla emoji" aria-label="Daha fazla emoji">⌄</button></div>
    ${attach ? `<div class="ed-att"><div class="att-list"></div>
      <div class="row" style="gap:8px"><button type="button" class="btn sm" data-act="files">📎 Dosya ekle</button><button type="button" class="btn sm" data-act="prev">👁 Önizleme yap</button></div></div>` : ''}
  </div>`;
}

// ---------- İmleç ve ekleme ----------
const ranges = new WeakMap(); // editör -> son imleç konumu (dosya penceresi açılınca kaybolmasın)
function saveRange(ed) {
  const sel = getSelection();
  const area = $('.ed-area', ed);
  if (sel.rangeCount && area.contains(sel.anchorNode)) ranges.set(ed, sel.getRangeAt(0).cloneRange());
}
function focusArea(ed) {
  const area = $('.ed-area', ed);
  area.focus();
  const r = ranges.get(ed);
  const sel = getSelection();
  if (r && area.contains(r.startContainer)) { sel.removeAllRanges(); sel.addRange(r); return; }
  if (!sel.rangeCount || !area.contains(sel.anchorNode)) {
    const end = document.createRange(); end.selectNodeContents(area); end.collapse(false);
    sel.removeAllRanges(); sel.addRange(end);
  }
}
function exec(ed, command, arg = null) {
  focusArea(ed);
  document.execCommand('styleWithCSS', false, false);
  document.execCommand(command, false, arg);
  sync(ed);
}
const insertHtml = (ed, html) => exec(ed, 'insertHTML', html);
const selText = () => esc(getSelection().toString());

/** Görsel editör içeriğini gizli textarea'ya yazar */
function sync(ed) {
  const ta = $('textarea', ed);
  const area = $('.ed-area', ed);
  ta.value = serialize(area);
  area.classList.toggle('empty', !area.textContent.trim() && !area.querySelector('img,hr,table'));
  saveRange(ed);
  const p = $('.ed-prev', ed);
  if (!p.hidden) p.innerHTML = format(editorValue(ta));
}

const imgTag = (url, full, pendingName) => `<img class="p-img${full ? ' full' : ''}" src="${esc(url)}" alt=""${pendingName ? ` data-pending="1" title="${esc(pendingName)}"` : ''}>`;

// ---------- Taslak ----------
const draftKey = (ta) => `taslak:${location.hash.split('?')[0]}:${ta.id}`;
function draft(ed, act) {
  const ta = $('textarea', ed);
  try {
    if (act === 'dsave') { sync(ed); localStorage.setItem(draftKey(ta), ta.value); toast('Taslak kaydedildi'); }
    if (act === 'dload') {
      const v = localStorage.getItem(draftKey(ta));
      if (v == null) return toast('Kayıtlı taslak yok', 'err');
      $('.ed-area', ed).innerHTML = format(v); sync(ed); toast('Taslak geri yüklendi');
    }
    if (act === 'ddel') { localStorage.removeItem(draftKey(ta)); toast('Taslak silindi'); }
  } catch { toast('Taslak bu tarayıcıda saklanamıyor', 'err'); }
}

// ---------- Dosya ekleri ----------
function attRow(a) {
  return `<div class="att" data-url="${esc(a.url || '')}"><img src="${esc(a.preview)}" alt="">
    <div class="att-i"><b>${esc(a.name)}</b>${a.url
      ? '<div class="att-ins"><span class="hint">Ekle:</span><button type="button" data-ins="thumb">Küçük resim</button><button type="button" data-ins="full">Tam resim</button></div>'
      : '<div class="hint">⏳ Yükleniyor…</div>'}</div>
    ${a.url ? '<button type="button" class="btn sm att-del">Sil</button>' : ''}</div>`;
}
async function addFiles(ed, files, insertDirect) {
  const list = $('.att-list', ed);
  for (const f of files.filter((x) => IMG_RE.test(x.type)).slice(0, MAX_FILES)) {
    const a = { name: f.name || 'resim', preview: URL.createObjectURL(f), url: '' };
    const holder = document.createElement('div');
    holder.innerHTML = attRow(a);
    let row = holder.firstElementChild;
    list?.append(row);
    const mark = `up${Math.random().toString(36).slice(2)}`;
    if (insertDirect) insertHtml(ed, imgTag(a.preview, false, a.name).replace('<img ', `<img data-mark="${mark}" `));
    pending += 1;
    try {
      a.url = await api.uploadPostImage(f);
      holder.innerHTML = attRow(a);
      const done = holder.firstElementChild;
      row.replaceWith(done); row = done;
      const img = $(`img[data-mark="${mark}"]`, ed);
      if (img) { img.src = a.url; img.removeAttribute('data-pending'); img.removeAttribute('data-mark'); img.removeAttribute('title'); }
    } catch (e) {
      row.remove(); $(`img[data-mark="${mark}"]`, ed)?.remove();
      toast(errMsg(e), 'err');
    } finally { pending -= 1; sync(ed); }
  }
}

/** Forum biçimindeki metin + metne eklenmemiş dosya ekleri (sonuna küçük resim olarak) */
export function editorValue(ta) {
  const ed = ta.closest('.xed');
  if (ed) ta.value = serialize($('.ed-area', ed));
  const text = ta.value.trim();
  const extra = ed ? $$('.att', ed).map((a) => a.dataset.url).filter((u) => u && !text.includes(u)) : [];
  return extra.length ? `${text}\n\n${extra.map((u) => `![](${u})`).join(' ')}` : text;
}

/** Editörün sonuna forum biçiminde içerik ekler (ör. alıntı) */
export function editorAppend(ta, markup) {
  const ed = ta.closest('.xed');
  if (!ed) { ta.value += markup; return; }
  const area = $('.ed-area', ed);
  area.insertAdjacentHTML('beforeend', `<div>${format(markup)}</div><div><br></div>`);
  const end = document.createRange(); end.selectNodeContents(area); end.collapse(false);
  area.focus(); getSelection().removeAllRanges(); getSelection().addRange(end);
  sync(ed); area.scrollIntoView({ block: 'center' });
}

function onAction(ed, act, fileIn, setDirect) {
  if (act === 'link') {
    const url = prompt('Bağlantı adresi (https://…)', 'https://');
    if (!url || !/^https?:\/\/\S+$/i.test(url.trim())) return;
    const label = selText() || esc(url.trim());
    return insertHtml(ed, `<a href="${esc(url.trim())}">${label}</a>`);
  }
  if (act === 'imgurl') {
    const url = prompt('Resim adresi (https://…)', 'https://');
    if (url && /^https:\/\/\S+$/i.test(url.trim())) insertHtml(ed, imgTag(url.trim(), false));
    return;
  }
  if (act === 'imgup' || act === 'files') {
    if (!fileIn) return toast('Bu alanda dosya eklenemez', 'err');
    saveRange(ed); setDirect(act === 'imgup'); fileIn.click(); return;
  }
  if (act === 'emo') { $('.ed-emo-more', ed).hidden = false; $('.ed-emo-tg', ed).classList.add('on'); return; }
  if (act === 'pre') return insertHtml(ed, `<pre><code>${selText() || 'kod'}</code></pre><div><br></div>`);
  if (act === 'code') return insertHtml(ed, `<code>${selText() || 'kod'}</code>&#8203;`);
  if (act === 'spoiler') return insertHtml(ed, `<details class="spoiler" open><summary>Spoiler</summary><div>${selText() || 'Gizli içerik'}</div></details><div><br></div>`);
  if (act === 'table') return insertHtml(ed, '<div class="p-table"><table><thead><tr><th>Başlık 1</th><th>Başlık 2</th></tr></thead><tbody><tr><td>Hücre</td><td>Hücre</td></tr></tbody></table></div><div><br></div>');
  if (['dsave', 'dload', 'ddel'].includes(act)) return draft(ed, act);
  if (act === 'prev') {
    const p = $('.ed-prev', ed);
    p.hidden = !p.hidden;
    if (!p.hidden) p.innerHTML = format(editorValue($('textarea', ed))) || '<span class="muted">Önizlenecek bir şey yok.</span>';
  }
}

function onClick(ed, b, fileIn, setDirect) {
  if (b.dataset.cmd) return exec(ed, b.dataset.cmd, b.dataset.arg || null);
  if (b.dataset.emo) return exec(ed, 'insertText', b.dataset.emo);
  if (b.dataset.ins) return insertHtml(ed, imgTag(b.closest('.att').dataset.url, b.dataset.ins === 'full'));
  if (b.classList.contains('att-del')) {
    const att = b.closest('.att');
    $$('.ed-area img', ed).filter((i) => i.getAttribute('src') === att.dataset.url).forEach((i) => i.remove());
    att.remove(); sync(ed); return;
  }
  if (b.classList.contains('ed-emo-tg')) { const m = $('.ed-emo-more', ed); m.hidden = !m.hidden; b.classList.toggle('on', !m.hidden); return; }
  if (b.dataset.act) onAction(ed, b.dataset.act, fileIn, setDirect);
}

function bindArea(ed, fileIn, setDirect) {
  const area = $('.ed-area', ed);
  area.addEventListener('input', () => sync(ed));
  ['keyup', 'mouseup', 'focus'].forEach((ev) => area.addEventListener(ev, () => saveRange(ed)));
  // Yapıştırma: dışarıdan gelen HTML alınmaz (güvenlik); resim varsa yüklenir, yoksa düz metin
  area.addEventListener('paste', (e) => {
    e.preventDefault();
    const files = [...(e.clipboardData?.files || [])];
    if (files.length && fileIn) { setDirect(true); addFiles(ed, files, true); return; }
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') || '');
  });
  area.addEventListener('drop', (e) => {
    const files = [...(e.dataTransfer?.files || [])];
    e.preventDefault();
    if (files.length && fileIn) addFiles(ed, files, true);
  });
  area.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });
  sync(ed);
}

/** Bir kapsayıcıdaki tüm editörleri bağlar (format parametresi eski çağrılarla uyum için) */
export function bindEditor(root) {
  $$('.xed', root).forEach((ed) => {
    if (ed.dataset.bound) return;
    ed.dataset.bound = '1';
    const fileIn = $('[data-files]', ed);
    let direct = false;
    const setDirect = (v) => { direct = v; };
    fileIn?.addEventListener('change', () => {
      const files = [...fileIn.files]; fileIn.value = '';
      if (files.length) addFiles(ed, files, direct);
    });
    // Düğmeye basınca yazı alanındaki seçim kaybolmasın
    ed.addEventListener('mousedown', (e) => { if (e.target.closest('.ed-tb button, .ed-emo button, .att-ins button')) e.preventDefault(); });
    ed.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && ed.contains(b) && !b.classList.contains('ed-ddb')) onClick(ed, b, fileIn, setDirect);
    });
    bindArea(ed, fileIn, setDirect);
  });
}

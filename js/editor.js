// Zengin mesaj editörü: renkli araç çubuğu, emoji şeridi, dosya ekleri (küçük/tam resim), taslak
// Biçim, util.format() ile güvenli olarak HTML'e çevrilir (yalnızca beyaz listedeki etiketler).
import { api } from './api.js';
import { esc, toast, errMsg, $, $$ } from './util.js';

const COLORS = ['#000000', '#434343', '#999999', '#ffffff', '#e03131', '#ff6900', '#f59f00', '#fcc419',
  '#2f9e44', '#12b886', '#1098ad', '#1971c2', '#4263eb', '#7048e8', '#ae3ec9', '#d6336c'];
const FONTS = ['Arial', 'Georgia', 'Tahoma', 'Verdana', 'Courier New', 'Times New Roman', 'Comic Sans MS'];
const SIZES = [[1, 'Çok küçük'], [2, 'Küçük'], [3, 'Normal'], [4, 'Orta'], [5, 'Büyük'], [6, 'Çok büyük'], [7, 'Dev']];
const EMOJI_MAIN = ['👍', '🙂', '✌️', '😉', '😕', '😡', '😐', '😎', '😛', '😀', '😱', '😳', '🙄', '😵', '😒', '😶', '😞', '😍', '😆', '🤣', '🤢', '😴', '😏', '👎', '🤔', '🤫', '☕', '😊', '👽', '😈', '🤓', '💩'];
const EMOJI_MORE = ['😂', '😅', '😇', '🥰', '😘', '😜', '🤪', '🤩', '🥳', '😤', '😭', '😢', '😬', '🙏', '👏', '💪', '🔥', '⭐', '✅', '❌', '⚠️', '💯', '🎉', '❤️', '💔', '📱', '💻', '🔧', '⚙️', '📦', '🚀', '🛠️'];
const MAX_FILES = 10;

let pending = 0; // yüklenmekte olan dosya sayısı (tüm editörler)

/** Metin veya editörlerde bitmemiş yükleme var mı */
export const isUploading = (text = '') => pending > 0 || text.includes('![yükleniyor: ');

const btn = (attrs, html, title) => `<button type="button" ${attrs} title="${title}" aria-label="${title}">${html}</button>`;
const menu = (trigger, title, items) => `<div class="dd ed-dd">${btn('class="icon-btn ed-ddb"', trigger, title)}<div class="dd-menu">${items}</div></div>`;
const SEP = '<span class="ed-sep"></span>';

function toolbarHtml(attach) {
  return `<div class="ed-tb">
    ${btn('data-act="clear" class="c-sky"', '⌫', 'Biçimi temizle')}${SEP}
    ${btn('data-wrap="**|**" class="c-pur"', '<b>B</b>', 'Kalın')}${btn('data-wrap="*|*" class="c-teal"', '<i>I</i>', 'İtalik')}
    ${btn('data-wrap="[u]|[/u]" class="c-red"', '<u>U</u>', 'Altı çizili')}${btn('data-wrap="~~|~~" class="c-pink"', '<s>S</s>', 'Üstü çizili')}${SEP}
    ${menu('<span class="c-cyan">💧</span>', 'Yazı rengi', `<div class="ed-pal">${COLORS.map((c) => `<button type="button" data-wrap="[color=${c}]|[/color]" style="background:${c}" title="${c}"></button>`).join('')}</div>`)}
    ${menu('<span class="c-org">A▾</span>', 'Yazı tipi', FONTS.map((f) => `<button type="button" data-wrap="[font=${f}]|[/font]" style="font-family:'${f}'">${f}</button>`).join(''))}
    ${menu('<span class="c-yel">Tт▾</span>', 'Yazı boyutu', SIZES.map(([n, l]) => `<button type="button" data-wrap="[size=${n}]|[/size]" class="fs-${n}">${l}</button>`).join(''))}${SEP}
    ${btn('data-act="link" class="c-grn"', '🔗', 'Bağlantı ekle')}
    ${menu('🖼️', 'Resim ekle', `<button type="button" data-act="imgup">💻 Bilgisayardan yükle</button><button type="button" data-act="imgurl">🌐 Adresten (URL) ekle</button>`)}
    ${btn('data-act="emo"', '🙂', 'Emojiler')}${SEP}
    ${btn('data-wrap="```\n|\n```" class="c-sky"', '&lt;/&gt;', 'Kod bloğu')}${btn('data-wrap="`|`"', '&gt;_', 'Satır içi kod')}${SEP}
    ${menu('<span class="c-org">≡▾</span>', 'Hizalama', [['left', '⬅ Sola'], ['center', '↔ Ortala'], ['right', '➡ Sağa'], ['justify', '☰ İki yana']].map(([a, l]) => `<button type="button" data-wrap="[${a}]|[/${a}]">${l}</button>`).join(''))}
    ${menu('<span class="c-sky">☰▾</span>', 'Liste', '<button type="button" data-act="ul">• Madde işaretli liste</button><button type="button" data-act="ol">1. Numaralı liste</button>')}
    ${btn('data-act="table"', '⊞', 'Tablo ekle')}${SEP}
    ${btn('data-act="undo" class="c-grn"', '↶', 'Geri al')}${btn('data-act="redo" class="c-grn"', '↷', 'Yinele')}${SEP}
    ${menu('<span class="c-red">💾▾</span>', 'Taslaklar', '<button type="button" data-act="dsave">💾 Taslağı kaydet</button><button type="button" data-act="dload">📂 Taslağı geri yükle</button><button type="button" data-act="ddel">🗑️ Taslağı sil</button>')}
    ${btn('data-wrap="[spoiler]|[/spoiler]"', '🏁', 'Spoiler (gizli içerik)')}${btn('data-act="quote"', '🏳️', 'Alıntı')}
    ${btn('data-act="prev" class="c-red"', '⚙️', 'Önizlemeyi aç/kapat')}
    ${attach ? '<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden data-files>' : ''}
  </div>`;
}

/**
 * Editör HTML'i
 * @param {string} id textarea kimliği
 * @param {{attach?: boolean, max?: number, rows?: number}} opts
 */
export function editorHtml(id, value = '', ph = '', { attach = true, max = 20000, rows = 10 } = {}) {
  return `<div class="xed" data-attach="${attach ? 1 : 0}">${toolbarHtml(attach)}
    <textarea id="${id}" class="input" rows="${rows}" placeholder="${esc(ph)}" maxlength="${max}">${esc(value)}</textarea>
    <div class="ed-prev p-body" hidden></div>
    <div class="ed-emo"><div class="ed-emo-row">${EMOJI_MAIN.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
      <div class="ed-emo-row ed-emo-more" hidden>${EMOJI_MORE.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
      <button type="button" class="ed-emo-tg" title="Daha fazla emoji" aria-label="Daha fazla emoji">⌄</button></div>
    ${attach ? `<div class="ed-att"><div class="att-list"></div>
      <div class="row" style="gap:8px"><button type="button" class="btn sm" data-act="files">📎 Dosya ekle</button><button type="button" class="btn sm" data-act="prev">👁 Önizleme yap</button></div></div>` : ''}
  </div>`;
}

/** Seçimi verilen metinle değiştirir; tarayıcının geri al geçmişi korunur */
function put(ta, text, selectInner) {
  ta.focus();
  const s = ta.selectionStart;
  if (!document.execCommand('insertText', false, text)) ta.setRangeText(text, s, ta.selectionEnd, 'end');
  if (selectInner) { ta.selectionStart = s + selectInner[0]; ta.selectionEnd = s + selectInner[1]; }
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}
const selected = (ta) => ta.value.slice(ta.selectionStart, ta.selectionEnd);
function wrap(ta, pre, post) {
  const mid = selected(ta);
  put(ta, pre + mid + post, [pre.length, pre.length + mid.length]);
}
function prefixLines(ta, fn) {
  const lines = (selected(ta) || '').split('\n');
  put(ta, lines.map((l, i) => fn(l, i)).join('\n'));
}
const CLEAR_RE = /\[\/?(?:u|color|size|font|left|center|right|justify|spoiler)(?:=[^\]]*)?\]|\*\*|~~|(?<!\*)\*(?!\*)|`/g;

const draftKey = (ta) => `taslak:${location.hash.split('?')[0]}:${ta.id}`;
function draft(ta, act) {
  try {
    if (act === 'dsave') { localStorage.setItem(draftKey(ta), ta.value); toast('Taslak kaydedildi'); }
    if (act === 'dload') {
      const v = localStorage.getItem(draftKey(ta));
      if (v == null) return toast('Kayıtlı taslak yok', 'err');
      ta.select(); put(ta, v); toast('Taslak geri yüklendi');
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
  const ta = $('textarea', ed);
  const list = $('.att-list', ed);
  for (const f of files.slice(0, MAX_FILES)) {
    const a = { name: f.name, preview: URL.createObjectURL(f), url: '' };
    const holder = document.createElement('div');
    holder.innerHTML = attRow(a);
    let el = holder.firstElementChild;
    list?.append(el);
    pending += 1;
    try {
      a.url = await api.uploadPostImage(f);
      holder.innerHTML = attRow(a);
      const done = holder.firstElementChild;
      el.replaceWith(done); el = done;
      if (insertDirect || !list) put(ta, `![](${a.url})\n`);
    } catch (e) {
      el.remove();
      toast(errMsg(e), 'err');
    } finally { pending -= 1; }
  }
}

/** Metin + metne eklenmemiş dosya ekleri (sonuna küçük resim olarak) */
export function editorValue(ta) {
  const text = ta.value.trim();
  const ed = ta.closest('.xed');
  const extra = ed ? $$('.att', ed).map((a) => a.dataset.url).filter((u) => u && !text.includes(u)) : [];
  return extra.length ? `${text}\n\n${extra.map((u) => `![](${u})`).join(' ')}` : text;
}

function togglePreview(ed, format) {
  const p = $('.ed-prev', ed);
  p.hidden = !p.hidden;
  if (!p.hidden) p.innerHTML = format(editorValue($('textarea', ed))) || '<span class="muted">Önizlenecek bir şey yok.</span>';
}

function onAction(ed, ta, act, fileIn, setDirect, format) {
  if (act === 'clear') return put(ta, selected(ta).replace(CLEAR_RE, ''));
  if (act === 'link') {
    const url = prompt('Bağlantı adresi (https://…)', 'https://');
    if (url && /^https?:\/\/\S+$/i.test(url.trim())) put(ta, `[${selected(ta) || 'bağlantı'}](${url.trim()})`);
    return;
  }
  if (act === 'imgurl') {
    const url = prompt('Resim adresi (https://…)', 'https://');
    if (url && /^https:\/\/\S+$/i.test(url.trim())) put(ta, `![](${url.trim()})\n`);
    return;
  }
  if (act === 'imgup' || act === 'files') {
    if (!fileIn) return toast('Bu alanda dosya eklenemez', 'err');
    setDirect(act === 'imgup'); fileIn.click(); return;
  }
  if (act === 'emo') { $('.ed-emo-more', ed).hidden = false; $('.ed-emo-tg', ed).classList.add('on'); return; }
  if (act === 'ul') return prefixLines(ta, (l) => `- ${l}`);
  if (act === 'ol') return prefixLines(ta, (l, i) => `${i + 1}. ${l}`);
  if (act === 'table') return put(ta, '\n| Başlık 1 | Başlık 2 |\n|---|---|\n| Hücre | Hücre |\n');
  if (act === 'quote') return prefixLines(ta, (l) => `> ${l}`);
  if (act === 'undo' || act === 'redo') { ta.focus(); document.execCommand(act); return; }
  if (['dsave', 'dload', 'ddel'].includes(act)) return draft(ta, act);
  if (act === 'prev') togglePreview(ed, format);
}

/** Bir kapsayıcıdaki tüm editörleri bağlar */
export function bindEditor(root, format) {
  $$('.xed', root).forEach((ed) => {
    if (ed.dataset.bound) return;
    ed.dataset.bound = '1';
    const ta = $('textarea', ed);
    const fileIn = $('[data-files]', ed);
    let direct = false;
    fileIn?.addEventListener('change', () => {
      const files = [...fileIn.files]; fileIn.value = '';
      if (files.length) addFiles(ed, files, direct);
    });
    ed.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !ed.contains(b)) return;
      if (b.dataset.wrap) { const [p, q] = b.dataset.wrap.split('|'); wrap(ta, p, q ?? ''); return; }
      if (b.dataset.emo) { put(ta, b.dataset.emo); return; }
      if (b.dataset.ins) { put(ta, `![](${b.closest('.att').dataset.url})${b.dataset.ins === 'full' ? '{tam}' : ''}\n`); return; }
      if (b.classList.contains('att-del')) {
        const att = b.closest('.att'); const url = att.dataset.url;
        ta.value = ta.value.split('\n').filter((l) => !l.includes(url)).join('\n');
        att.remove(); return;
      }
      if (b.classList.contains('ed-emo-tg')) { const m = $('.ed-emo-more', ed); m.hidden = !m.hidden; b.classList.toggle('on', !m.hidden); return; }
      if (b.dataset.act) onAction(ed, ta, b.dataset.act, fileIn, (v) => { direct = v; }, format);
    });
    ta.addEventListener('input', () => {
      const p = $('.ed-prev', ed);
      if (!p.hidden) p.innerHTML = format(editorValue(ta));
    });
  });
}

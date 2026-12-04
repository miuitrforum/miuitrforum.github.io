// Görsel editörün (contenteditable) içeriğini forum biçimine çevirir.
// Çıktı her zaman util.format() ile yeniden güvenli HTML'e dönüştürülür; buradan ham HTML kaydedilmez.

const FONT_OK = new Set(['Arial', 'Georgia', 'Tahoma', 'Verdana', 'Courier New', 'Times New Roman', 'Comic Sans MS']);
const ALIGNS = new Set(['left', 'center', 'right', 'justify']);
const BTN_COLORS = /\bc-(turuncu|mavi|yesil|mor|kirmizi|telegram|gri)\b/;
const BLOCK_TAGS = new Set(['DIV', 'P', 'LI']);

function toHex(c) {
  if (!c) return '';
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) return c.toLowerCase();
  const m = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  return m ? `#${m.slice(1, 4).map((n) => (+n).toString(16).padStart(2, '0')).join('')}` : '';
}

/** Satır satır sarar: ** ~~ * ` işaretleri satır atlayamaz */
const wrapLines = (s, pre, post) => s.split('\n').map((l) => (l.trim() ? pre + l + post : l)).join('\n');
const wrapAll = (s, pre, post) => (s.trim() ? pre + s + post : s);
const kids = (n) => [...n.childNodes].map(node).join('');

function styled(el, inner) {
  let out = inner;
  const st = el.style || {};
  const size = el.getAttribute('size') || (el.className.match?.(/\bfs-([1-7])\b/) || [])[1];
  if (size && /^[1-7]$/.test(size)) out = wrapAll(out, `[size=${size}]`, '[/size]');
  const face = (el.getAttribute('face') || st.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
  if (FONT_OK.has(face)) out = wrapAll(out, `[font=${face}]`, '[/font]');
  const color = toHex(el.getAttribute('color') || st.color);
  if (color) out = wrapAll(out, `[color=${color}]`, '[/color]');
  if (st.fontWeight === 'bold' || +st.fontWeight >= 600) out = wrapLines(out, '**', '**');
  if (st.fontStyle === 'italic') out = wrapLines(out, '*', '*');
  const deco = `${st.textDecoration || ''} ${st.textDecorationLine || ''}`;
  if (/underline/.test(deco)) out = wrapAll(out, '[u]', '[/u]');
  if (/line-through/.test(deco)) out = wrapLines(out, '~~', '~~');
  return out;
}

function block(el) {
  const only = el.childNodes.length === 1 && el.firstChild.nodeName === 'BR';
  let inner = only ? '' : kids(el).replace(/\n$/, '');
  const align = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase();
  if (ALIGNS.has(align) && align !== 'left' && inner.trim()) inner = `[${align}]${inner}[/${align}]`;
  return `\n${styled(el, inner)}`;
}

function list(el, ordered) {
  const items = [...el.children].filter((li) => li.nodeName === 'LI');
  return `\n${items.map((li, i) => `${ordered ? `${i + 1}.` : '-'} ${kids(li).replace(/\n+/g, ' ').trim()}`).join('\n')}\n`;
}

function table(el) {
  const trs = [...el.querySelectorAll('tr')];
  if (!trs.length) return '';
  const rows = trs.map((tr) => `| ${[...tr.children].map((c) => kids(c).replace(/[\n|]+/g, ' ').trim()).join(' | ')} |`);
  rows.splice(1, 0, `|${'---|'.repeat(trs[0].children.length)}`);
  return `\n${rows.join('\n')}\n`;
}

function image(el) {
  const src = el.getAttribute('src') || '';
  if (el.dataset.pending || !/^https:\/\/\S+$/.test(src)) return '';
  return `![](${src})${el.classList.contains('full') ? '{tam}' : ''}`;
}

function link(el) {
  const href = el.getAttribute('href') || '';
  const label = kids(el).replace(/\n+/g, ' ').trim() || href;
  if (!/^(https?:\/\/\S+|#\/\S*)$/.test(href)) return label;
  const c = (el.className.match?.(BTN_COLORS) || [])[1];
  return `[${label}](${href})${c ? `{${c}}` : ''}`;
}

function element(el) {
  switch (el.nodeName) {
    case 'BR': return '\n';
    case 'B': case 'STRONG': return wrapLines(kids(el), '**', '**');
    case 'I': case 'EM': return wrapLines(kids(el), '*', '*');
    case 'U': return wrapAll(kids(el), '[u]', '[/u]');
    case 'S': case 'STRIKE': case 'DEL': return wrapLines(kids(el), '~~', '~~');
    case 'CODE': return el.parentNode?.nodeName === 'PRE' ? el.textContent : wrapLines(el.textContent, '`', '`');
    case 'PRE': return `\n\`\`\`\n${el.textContent.replace(/\n$/, '')}\n\`\`\`\n`;
    case 'A': return link(el);
    case 'IMG': return image(el);
    case 'FONT': case 'SPAN': return styled(el, kids(el));
    case 'BLOCKQUOTE': return `\n${kids(el).trim().split('\n').map((l) => `> ${l}`).join('\n')}\n`;
    case 'H1': case 'H2': case 'H3': case 'H4': return `\n### ${kids(el).trim()}\n`;
    case 'HR': return '\n---\n';
    case 'UL': return list(el, false);
    case 'OL': return list(el, true);
    case 'TABLE': return table(el);
    case 'DETAILS': return `\n[spoiler]${[...el.childNodes].filter((c) => c.nodeName !== 'SUMMARY').map(node).join('').trim()}[/spoiler]\n`;
    case 'SUMMARY': case 'SCRIPT': case 'STYLE': return '';
    default: return BLOCK_TAGS.has(el.nodeName) ? block(el) : kids(el);
  }
}

function node(n) {
  if (n.nodeType === 3) return n.nodeValue.replace(/ /g, ' ').replace(/​/g, '');
  if (n.nodeType !== 1) return '';
  return element(n);
}

/** contenteditable kökünü forum biçimine çevirir */
export function serialize(root) {
  return kids(root).replace(/^\n+/, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trimEnd();
}

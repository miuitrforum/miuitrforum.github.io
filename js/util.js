// Ortak yardımcılar: güvenli HTML, biçimlendirme, zaman, bildirim

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Güvenli URL: yalnızca http(s) */
export function safeUrl(u) {
  try {
    const url = new URL(String(u).trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

/** "| a | b |" satırlarını tabloya çevirir; ilk satır başlık, "|---|" satırı atlanır */
function tables(s) {
  return s.replace(/(?:^\|.*\|[ \t]*(?:\n|$))+/gm, (block) => {
    const rows = block.trim().split('\n').filter((r) => !/^\|[\s:|-]+\|$/.test(r.trim()));
    const cells = (r) => r.trim().slice(1, -1).split('|').map((c) => c.trim());
    const [head, ...body] = rows;
    if (!head) return block; // yalnız "|---|" satırları: tablo değil, yazıyı olduğu gibi bırak
    return `<div class="p-table"><table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join('')}</tr></thead>`
      + `<tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>\n`;
  });
}

const FONT_OK = new Set(['Arial', 'Georgia', 'Tahoma', 'Verdana', 'Courier New', 'Times New Roman', 'Comic Sans MS']);
const RICH_PASSES = 4; // iç içe etiketler için tur sayısı
/** Editörün [u] [color] [size] [font] [hizalama] [spoiler] etiketleri (yalnızca beyaz liste değerleri) */
const COLOR_NAMES = new Set(['red', 'blue', 'green', 'orange', 'yellow', 'purple', 'gray', 'grey', 'white', 'black', 'gold', 'silver', 'pink', 'cyan']);
function richTags(s) {
  // XenForo/vBulletin BBCode: [URL=…]…[/URL], [URL]…[/URL], [IMG]…[/IMG] → forum işaretlerine (sonraki kurallar güvenle bağlar)
  s = s
    .replace(/\[url\](https:\/\/[^\s[]+)\[\/url\]/gi, '$1')
    .replace(/\[img\](https:\/\/[^\s[]+)\[\/img\]/gi, '![]($1)');
  for (let n = 0; n < RICH_PASSES; n++) {
    s = s
      .replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>')
      .replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>')
      .replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>')
      .replace(/\[s\]([\s\S]*?)\[\/s\]/gi, '<del>$1</del>')
      .replace(/\[color=(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]{3,10})\]([\s\S]*?)\[\/color\]/gi,
        (m, c, t) => (c.startsWith('#') || COLOR_NAMES.has(c.toLowerCase()) ? `<span style="color:${c}">${t}</span>` : t))
      .replace(/\[size=([1-7])\]([\s\S]*?)\[\/size\]/gi, '<span class="fs-$1">$2</span>')
      .replace(/\[font=([^\]\n]{1,30})\]([\s\S]*?)\[\/font\]/gi, (m, f, t) => (FONT_OK.has(f) ? `<span style="font-family:'${f}'">${t}</span>` : t))
      .replace(/\[(left|center|right|justify)\]\n?([\s\S]*?)\n?\[\/\1\]/gi, (m, a, t) => `<div style="text-align:${a.toLowerCase()}">${t}</div>`)
      .replace(/\[quote\]\n?([\s\S]*?)\n?\[\/quote\]/gi, '<blockquote>$1</blockquote>')
      .replace(/\[spoiler\]\n?([\s\S]*?)\n?\[\/spoiler\]/gi, '<details class="spoiler"><summary>Spoiler — görmek için tıkla</summary><div>$1</div></details>');
  }
  // [URL=https://…]…[/URL]: etiket içi biçimler ([B] vb.) yukarıda işlendi. Adres boşluk/tırnak içeremez
  // (metin önceden kaçışlandı), bu yüzden öznitelikten taşamaz; önündeki " düz-URL bağlayıcının eşleşmesini engeller.
  s = s.replace(/\[url=(https:\/\/[^\]\s"<>]+)\]([\s\S]*?)\[\/url\]/gi,
    (_, u, t) => `<a href="${u}" target="_blank" rel="noopener nofollow ugc">${t}</a>`);
  // Kapatılmamış hizalama etiketi ([CENTER] … metin sonu) metnin sonuna kadar uygulanır
  return s.replace(/\[(left|center|right|justify)\]\n?([\s\S]*)$/i, (m, a, t) => `<div style="text-align:${a.toLowerCase()}">${t}</div>`);
}

/** Basit ve güvenli biçimlendirme: önce kaçış, sonra sınırlı işaretler */
export function format(text) {
  const blocks = [];
  // Üretilen her etiket yer tutucuya saklanır: sonraki kurallar (özellikle düz URL bağlayıcı)
  // etiketlerin içine dokunamaz, öznitelikten taşma (XSS) olmaz.
  const stash = (html) => { blocks.push(html); return `\u0000${blocks.length - 1}\u0000`; };
  let s = esc(String(text ?? '').replace(/\u0000/g, ''))
    .replace(/```([\s\S]*?)```/g, (_, code) => stash(`<pre><code>${code.replace(/^\n/, '')}</code></pre>`));
  s = s
    .replace(/^&gt; ?(.*)$/gm, '<blockquote>$1</blockquote>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  s = richTags(s)
    // Görsel: ![açıklama](https://…) — sonunda {tam} varsa tam boy gösterilir
    .replace(/!\[([^\]\n]*)\]\((https:\/\/[^\s)]+)\)(\{tam\})?/g, (_, alt, url, full) => stash(`<img class="p-img${full ? ' full' : ''}" src="${url}" alt="${alt}" loading="lazy">`))
    // Renkli buton: [Yazı](https://… veya #/…){turuncu}
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|#\/[^\s)]*)\)\{(turuncu|mavi|yesil|mor|kirmizi|telegram|gri)\}/g,
      (_, label, url, c) => stash(`<a class="p-btn c-${c}" href="${url}"${url.startsWith('#') ? '' : ' target="_blank" rel="noopener nofollow ugc"'}>${label}</a>`))
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => stash(`<a href="${url}" target="_blank" rel="noopener nofollow ugc">${label}</a>`))
    // Site içi bağlantı: [Yazı](#/t/12)
    .replace(/\[([^\]\n]+)\]\((#\/[^\s)]*)\)/g, (_, label, url) => stash(`<a href="${url}">${label}</a>`))
    .replace(/(^|[\s(]|<br>)(https?:\/\/[^\s<\u0000]+)/g, (_, pre, raw) => {
      const tail = raw.match(/[).,!?;:]+$/)?.[0] || ''; // cümle sonu noktalaması bağlantıya dahil değil
      const url = raw.slice(0, raw.length - tail.length);
      return pre + stash(`<a href="${url}" target="_blank" rel="noopener nofollow ugc">${url}</a>`) + tail;
    })
    .replace(/^---$/gm, '<hr>')
    .replace(/^#{1,3} (.+)$/gm, '<h4>$1</h4>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/^\d{1,3}\. (.+)$/gm, '<li class="ol">$1</li>');
  s = tables(s).replace(/\n/g, '<br>');
  s = s.replace(/(<li( class="ol")?>.*?<\/li>)(<br>)?/g, '$1')
    .replace(/(<li>.*?<\/li>)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/(<li class="ol">.*?<\/li>)+/g, (m) => `<ol>${m.replace(/ class="ol"/g, '')}</ol>`);
  s = s.replace(/(<\/(?:h4|blockquote|table|details)>|<\/div>|<hr>)<br>/g, '$1');
  // İç içe saklananlar (ör. bağlantı içindeki görsel) için birkaç tur geri koy
  for (let n = 0; n < 4 && s.includes('\u0000'); n++) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i] ?? '');
  return s;
}

const RTF = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
export function ago(date) {
  const d = new Date(date);
  const sec = (d - Date.now()) / 1000;
  const abs = Math.abs(sec);
  if (abs < 45) return 'az önce';
  if (abs < 3600) return RTF.format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return RTF.format(Math.round(sec / 3600), 'hour');
  if (abs < 86400 * 7) return RTF.format(Math.round(sec / 86400), 'day');
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const num = (n) => new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);

const DEFAULT_AVATAR = '/img/logo.webp?v=2';
export function avatar(user, size = 40) {
  const name = user?.username || '?';
  const raw = user?.avatar_url || '';
  const url = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(raw) ? raw : safeUrl(raw);
  if (url) return `<img class="av" style="--s:${size}px" src="${esc(url)}" alt="" loading="lazy">`;
  // Profil fotoğrafı olmayan herkes (eski ve yeni üyeler) varsayılan olarak forum logosunu görür
  return `<img class="av av-def" style="--s:${size}px" src="${DEFAULT_AVATAR}" alt="${esc(name)}" loading="lazy">`;
}

export const TICK = '<svg class="tick" viewBox="0 0 24 24" role="img" aria-label="Onaylı hesap"><title>Onaylı hesap</title><path fill="#1d9bf0" d="M22.5 12.5c0-1.58-.88-2.95-2.18-3.65.15-.44.23-.91.23-1.4 0-2.21-1.71-4-3.82-4-.47 0-.92.08-1.34.25C14.79 2.38 13.48 1.5 12 1.5s-2.79.88-3.38 2.2a3.6 3.6 0 0 0-1.35-.25c-2.11 0-3.82 1.79-3.82 4 0 .49.08.96.23 1.4C2.38 9.55 1.5 10.92 1.5 12.5c0 1.5.8 2.8 1.98 3.52-.02.16-.03.33-.03.5 0 2.21 1.71 4 3.82 4 .47 0 .92-.09 1.34-.25.59 1.31 1.9 2.23 3.39 2.23s2.8-.92 3.39-2.23c.42.16.87.25 1.34.25 2.11 0 3.82-1.79 3.82-4 0-.17-.01-.34-.03-.5 1.18-.72 1.98-2.02 1.98-3.52z"/><path fill="#fff" d="m10.1 16.3-3.7-3.7 1.4-1.4 2.3 2.3 5.3-5.3 1.4 1.4z"/></svg>';

export const userLink = (u) => (u ? `<a class="ulink role-${esc(u.role || 'member')}" href="#/u/${encodeURIComponent(u.username)}">${esc(u.username)}</a>${u.verified ? TICK : ''}` : '<span class="muted">silinmiş</span>');

export const ROLE_LABEL = { admin: 'Yönetici', mod: 'Moderatör', member: 'Üye' };

export function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2800);
  setTimeout(() => el.remove(), 3200);
}

export function errMsg(e) {
  const m = e?.message || String(e);
  if (/Invalid login/i.test(m)) return 'E-posta veya şifre hatalı.';
  if (/already registered|already exists/i.test(m)) return 'Bu e-posta zaten kayıtlı.';
  if (/username|profiles_username_key/i.test(m)) return 'Bu kullanıcı adı alınmış ya da geçersiz.';
  if (/Email not confirmed/i.test(m)) return 'E-postanı onaylamalısın (gelen kutunu kontrol et).';
  if (/kilitli/i.test(m)) return 'Bu konu kilitli.';
  if (/sending recovery/i.test(m)) return 'Şifre sıfırlama e-postası şu an gönderilemedi. Lütfen birkaç dakika sonra tekrar dene; sorun sürerse yöneticiye bildir.';
  if (/sending (email change|change email)/i.test(m)) return 'E-posta değişikliği onay e-postası şu an gönderilemedi. Lütfen daha sonra tekrar dene.';
  if (/sending (magic link|invite)/i.test(m)) return 'Giriş / davet e-postası şu an gönderilemedi. Lütfen daha sonra tekrar dene.';
  if (/should be different from the old password|same password/i.test(m)) return 'Yeni şifren eski şifrenden farklı olmalı.';
  if (/weak password|password is too weak|pwned/i.test(m)) return 'Bu şifre çok zayıf. Harf, rakam ve sembol içeren daha güçlü bir şifre seç.';
  if (/signups? not allowed|signup is disabled/i.test(m)) return 'Şu an yeni kayıt alınmıyor.';
  if (/otp.*expired|token.*expired|link.*(invalid|expired)/i.test(m)) return 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı iste.';
  if (/user not found/i.test(m)) return 'Bu e-posta ile kayıtlı bir üye bulunamadı.';
  if (/session.*missing|auth session missing/i.test(m)) return 'Oturumun bulunamadı. Lütfen tekrar giriş yap.';
  if (/sending.*(confirmation|email)|smtp|unexpected_failure/i.test(m)) return 'Onay e-postası şu an gönderilemedi. Lütfen birkaç dakika sonra tekrar dene; sorun sürerse yöneticiye bildir.';
  if (/rate limit|too many/i.test(m)) return 'Çok hızlı işlem yaptın, biraz bekle.';
  if (/row-level security|permission denied|not authorized|JWT/i.test(m)) return 'Bu işlem için yetkin yok. Oturumun kapanmış olabilir; sayfayı yenileyip tekrar giriş yap.';
  if (/check constraint|violates check/i.test(m)) return 'Girdiğin bilgi kurallara uymuyor (çok uzun ya da geçersiz olabilir). Lütfen kontrol et.';
  if (/duplicate key|unique constraint/i.test(m)) return 'Bu kayıt zaten var.';
  if (/foreign key/i.test(m)) return 'İlgili kayıt bulunamadı; silinmiş olabilir.';
  if (/value too long/i.test(m)) return 'Yazdığın metin izin verilenden uzun.';
  if (/Password should be|password.*characters/i.test(m)) return 'Şifre en az 8 karakter olmalı.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Geçerli bir e-posta adresi yaz.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.';
  if (/timeout/i.test(m)) return 'İşlem zaman aşımına uğradı, tekrar dene.';
  if (/payload too large|file size|exceeded/i.test(m)) return 'Dosya çok büyük.';
  // Türkçe karşılığı olmayan İngilizce hata metni kullanıcıya gösterilmez
  if (!/[çğıöşüÇĞİÖŞÜ]/.test(m) && /\b(the|is|not|for|with|error|failed|invalid|cannot|unable|unexpected|undefined|null)\b/i.test(m)) {
    return 'Bir hata oluştu, lütfen tekrar dene.';
  }
  return m;
}

/** Sayfa içi pencere (sözleşme vb.) */
export function modal(title, html) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-bg';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="card-h"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Kapat">✕</button></div>
    <div class="modal-b prose">${html}</div>
    <div class="modal-f"><button class="btn pri" data-close>Anladım</button></div></div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  wrap.querySelector('[data-close]').focus();
}

/** Resmi kare kırpıp küçültür ve WebP olarak sıkıştırır (≈ 15-40 KB) */
export async function compressImage(file, size = 256, quality = 0.82) {
  if (!/^image\//.test(file.type)) throw new Error('Lütfen bir resim dosyası seç.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Resim 10 MB\'tan küçük olmalı.');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', quality));
  if (blob && blob.type === 'image/webp') return blob;
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function pager(page, total, size, base) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return '';
  const sep = base.includes('?') ? '&' : '?';
  const link = (p, label = p, cls = '') => `<a class="pg ${cls}" href="${base}${sep}p=${p}">${label}</a>`;
  const out = [];
  if (page > 1) out.push(link(page - 1, '‹'));
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 2) out.push(link(p, p, p === page ? 'on' : ''));
    else if (out[out.length - 1] !== '…') out.push('…');
  }
  if (page < pages) out.push(link(page + 1, '›'));
  return `<nav class="pager">${out.map((x) => (x === '…' ? '<span class="pg dots">…</span>' : x)).join('')}</nav>`;
}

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

/** Basit ve güvenli biçimlendirme: önce kaçış, sonra sınırlı işaretler */
export function format(text) {
  const blocks = [];
  let s = esc(text).replace(/```([\s\S]*?)```/g, (_, code) => {
    blocks.push(`<pre><code>${code.replace(/^\n/, '')}</code></pre>`);
    return `\u0000${blocks.length - 1}\u0000`;
  });
  s = s
    .replace(/^&gt; ?(.*)$/gm, '<blockquote>$1</blockquote>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener nofollow ugc">$1</a>')
    .replace(/(^|[\s(]|<br>)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener nofollow ugc">$2</a>')
    .replace(/^#{1,3} (.+)$/gm, '<h4>$1</h4>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/\n/g, '<br>');
  s = s.replace(/(<li>.*?<\/li>)(<br>)?/g, '$1').replace(/(<li>.*?<\/li>)+/g, (m) => `<ul>${m}</ul>`);
  s = s.replace(/(<\/(?:h4|blockquote)>)<br>/g, '$1');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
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

const COLORS = ['#ff6900', '#3b82f6', '#10b981', '#a855f7', '#ef4444', '#f59e0b', '#06b6d4', '#ec4899'];
export function avatar(user, size = 40) {
  const name = user?.username || '?';
  const url = safeUrl(user?.avatar_url || '');
  if (url) return `<img class="av" style="--s:${size}px" src="${esc(url)}" alt="" loading="lazy">`;
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="av" style="--s:${size}px;background:${COLORS[h % COLORS.length]}">${esc(name[0].toUpperCase())}</span>`;
}

export const userLink = (u) => (u ? `<a class="ulink role-${esc(u.role || 'member')}" href="#/u/${encodeURIComponent(u.username)}">${esc(u.username)}</a>` : '<span class="muted">silinmiş</span>');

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
  if (/rate limit/i.test(m)) return 'Çok hızlı işlem yaptın, biraz bekle.';
  return m;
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

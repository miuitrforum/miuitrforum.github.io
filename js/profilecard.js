// Üye kartı: avatar, onay tiki, kişisel yazı, yetki şeritleri, rozetler, katlanan Ekstra Bilgiler
import { esc, num, avatar, safeUrl, TICK } from './util.js';

const ROLE_BAR = {
  admin: { name: 'Yönetici', icon: '👥', cls: 'gold' },
  mod: { name: 'Moderatör', icon: '🛡️', cls: 'green' },
};

/** Üyenin kazandığı rozetler, katalog sırasına göre */
export const badgesOf = (u) => (u?.user_badges || []).map((x) => x.badge).filter(Boolean).sort((a, b) => a.sort - b.sort);

/** Puan: mesaj + 3×konu + 2×beğeni */
export const pointsOf = (u) => (u?.post_count || 0) + 3 * (u?.topic_count || 0) + 2 * (u?.like_count || 0);

export function ageOf(birth) {
  if (!birth) return null;
  const b = new Date(birth); const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a > 0 && a < 120 ? a : null;
}

export const longDate = (d) => new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

export function badgeIcon(b, size = 'md') {
  const tip = esc(b.name);
  if (b.image && /^img\/badges\/[\w.-]+$/.test(b.image)) return `<img class="bimg ${size}" src="${esc(b.image)}" alt="${tip}" title="${tip}" loading="lazy" decoding="async">`;
  return `<span class="bdg ${size}" style="--c:${esc(b.color)}" title="${tip}">${esc(b.icon)}</span>`;
}

export function barsHtml(u, badges = badgesOf(u)) {
  const out = [];
  const rb = ROLE_BAR[u.role];
  if (rb) out.push(`<div class="ubar ${rb.cls}"><span>${rb.icon}</span><b>${rb.name}</b></div>`);
  badges.filter((b) => b.style === 'bar').forEach((b) => out.push(`<div class="ubar" style="--c:${esc(b.color)}" title="${esc(b.description || '')}"><span>${esc(b.icon)}</span><b>${esc(b.name)}</b></div>`));
  return out.join('');
}

function extraHtml(u) {
  const age = u.show_birth_year === false ? null : ageOf(u.birth_date);
  const site = safeUrl(u.website && !/^https?:/i.test(u.website) ? `https://${u.website}` : u.website || '');
  const row = (k, v) => `<div class="xr"><span>${k}:</span><b>${v}</b></div>`;
  return `${row('Katılım', longDate(u.created_at))}
    ${row('Mesajlar', num(u.post_count))}
    ${row('Beğeni puanı', num(u.like_count))}
    ${row('Puanlar', num(pointsOf(u)))}
    ${u.follower_count ? row('Takipçi', num(u.follower_count)) : ''}
    ${age ? row('Yaş', age) : ''}
    ${u.location ? row('Konum', esc(u.location)) : ''}
    ${site ? row('İnternet sitesi', `<a href="${esc(site)}" target="_blank" rel="noopener nofollow">${esc(new URL(site).host)}</a>`) : ''}
    ${u.devices?.length ? `<div class="xr col"><span>Cihazlar:</span><div>${u.devices.map((d) => `<span class="dev">📱 ${esc(d)}</span>`).join('')}</div></div>` : ''}`;
}

/**
 * @param {object} u profil (user_badges dahil)
 * @param {{open?: boolean, compact?: boolean}} o
 */
export function userCard(u, o = {}) {
  if (!u) return '<div class="ucard"><span class="muted">silinmiş üye</span></div>';
  const badges = badgesOf(u);
  const icons = badges.filter((b) => b.style !== 'bar');
  return `<div class="ucard ${o.compact ? 'compact' : ''}">
    <a class="uc-av glow" href="#/u/${encodeURIComponent(u.username)}">${avatar(u, o.compact ? 110 : 128)}</a>
    <div class="uc-name"><a class="ulink role-${esc(u.role)}" href="#/u/${encodeURIComponent(u.username)}">${esc(u.username)}</a>${u.verified ? TICK : ''}</div>
    ${u.title ? `<div class="uc-title">${esc(u.title)}</div>` : ''}
    <div class="uc-bars">${barsHtml(u, badges)}</div>
    ${icons.length ? `<div class="uc-badges">${icons.map((b) => badgeIcon(b)).join('')}</div>` : ''}
    <details class="uc-extra" ${o.open ? 'open' : ''}><summary><span class="arr"></span> Ekstra Bilgiler</summary><div class="uc-x">${extraHtml(u)}</div></details>
  </div>`;
}

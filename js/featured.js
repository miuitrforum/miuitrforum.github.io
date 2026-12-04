// Forumun öne çıkan (birinci) ROM'u: FMKOS Prime vitrini.
// Sitede ROM dosyası paylaşımı yalnızca yöneticilere açıktır; üyeler ROM aradığında burayı görür.
import { api } from './api.js';

const SITE_URL = 'https://fmkos.github.io';

export const FMKOS = {
  name: 'FMKOS Prime',
  slogan: 'Geliştirme • Performans • Kararlılık • Özel Deneyim',
  site: SITE_URL,
  devices: [
    { name: 'Xiaomi 17 Pro', code: 'pandora', os: 'HyperOS 4', topic: 16, img: `${SITE_URL}/img/pro.webp` },
    { name: 'Xiaomi 17 Pro Max', code: 'popsicle', os: 'HyperOS 3', topic: 17, img: `${SITE_URL}/img/promax.webp` },
    { name: 'Xiaomi 17 Ultra', code: 'nezha', os: 'HyperOS 4', topic: 18, img: `${SITE_URL}/img/ultra_black.webp` },
  ],
};

/** Yalnızca yöneticiler ROM (dosya/indirme) konusu yayınlayabilir */
export const canShareRom = () => api.me()?.role === 'admin';

const deviceCard = (d) => `<a class="fk-dev" href="#/t/${d.topic}">
  <img src="${d.img}" alt="${d.name}" loading="lazy"><span class="fk-dn">${d.name}</span><span class="fk-dc">${d.code} · ${d.os}</span></a>`;

/**
 * FMKOS Prime vitrini.
 * @param {'hero'|'compact'|'side'} variant
 * @returns {string}
 */
export function fmkosBanner(variant = 'hero') {
  if (variant === 'side') {
    return `<div class="card fk-side"><div class="card-h"><h3>⭐ Öne çıkan ROM</h3></div><div class="card-b">
      <div class="fk-brand">FMKOS <b>Prime</b></div><p class="hint">${FMKOS.slogan}</p>
      ${FMKOS.devices.map((d) => `<a class="fk-line" href="#/t/${d.topic}"><span>${d.name}</span><small>${d.os}</small></a>`).join('')}
      <a class="btn pri sm fk-cta" href="${FMKOS.site}" target="_blank" rel="noopener">Resmî site</a></div></div>`;
  }
  const compact = variant === 'compact';
  return `<section class="fk-banner ${compact ? 'compact' : ''}">
    <div class="fk-txt"><span class="fk-badge">🏆 Forumun 1 numaralı ROM'u</span>
      <div class="fk-brand">FMKOS <b>Prime</b></div>
      <p>${FMKOS.slogan}. Xiaomi 17 serisi için lisanslı, Türkçe, kararlı global ROM.</p>
      <div class="fk-act"><a class="btn pri" href="#/t/${FMKOS.devices[0].topic}">Konuları incele</a><a class="btn" href="${FMKOS.site}" target="_blank" rel="noopener">🌐 Resmî site</a></div></div>
    <div class="fk-devs">${FMKOS.devices.map(deviceCard).join('')}</div></section>`;
}

/** Üyeler ROM paylaşmaya çalıştığında gösterilen bilgilendirme */
export const romNotice = () => `<div class="fk-notice"><b>📦 ROM paylaşımı hakkında</b>
  <p>Sitede ROM dosyası ve indirme bağlantısı paylaşımı kapalıdır; ROM'lar yalnızca yönetim tarafından yayınlanır.
  Diğer ROM'lar hakkında soru, deneyim ve tartışma konuları açabilirsin.</p>
  <p>Xiaomi 17 serisi için önerimiz: <b>FMKOS Prime</b></p>${fmkosBanner('compact')}</div>`;

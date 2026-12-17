// Forumun öne çıkan (birinci) ROM'u: FMKOS Prime vitrini.
// Sitede ROM dosyası paylaşımı yalnızca yöneticilere açıktır; üyeler ROM aradığında burayı görür.
import { api } from './api.js';

const SITE_URL = 'https://fmkos.github.io';

export const FMKOS = {
  name: 'FMKOS Prime',
  slogan: 'Geliştirme • Performans • Kararlılık • Özel Deneyim',
  site: SITE_URL,
  promo: 'https://fmkos.github.io', // reklamların gittiği asıl site
  devices: [
    { name: 'Xiaomi 18 Pro Max', code: 'madrid', os: 'HyperOS 4 · Hazırlanıyor', topic: 82, img: `${SITE_URL}/img/p18promax.webp`, banner: '/img/reklam/p18promax.webp', soon: true },
    { name: 'Xiaomi 18 Pro', code: 'hongkong', os: 'HyperOS 4 · Hazırlanıyor', topic: 81, img: `${SITE_URL}/img/p18pro.webp`, banner: '/img/reklam/p18pro.webp', soon: true },
    { name: 'Xiaomi 17 Pro Max', code: 'popsicle', os: 'HyperOS 4', topic: 79, img: `${SITE_URL}/img/promax.webp`, banner: '/img/reklam/promax.webp' },
    { name: 'Xiaomi 17 Pro', code: 'pandora', os: 'HyperOS 4', topic: 86, img: `${SITE_URL}/img/pro.webp`, banner: '/img/reklam/pro.webp' },
    { name: 'Xiaomi 17 Ultra', code: 'nezha', os: 'HyperOS 4', topic: 18, img: `${SITE_URL}/img/ultra_black.webp`, banner: '/img/reklam/ultra_black.webp' },
    { name: 'Xiaomi 15 Ultra', code: 'xuanyuan', os: 'HyperOS 4', topic: 80, img: `${SITE_URL}/img/p15ultra.webp`, banner: '/img/reklam/p15ultra.webp' },
  ],
};

/** Yalnızca yöneticiler ROM (dosya/indirme) konusu yayınlayabilir */
export const canShareRom = () => api.me()?.role === 'admin';

/** Üyeler ROM paylaşmaya çalıştığında gösterilen bilgilendirme */
export const romNotice = () => `<div class="fk-notice"><b>📦 ROM paylaşımı hakkında</b>
  <p>Sitede ROM dosyası ve indirme bağlantısı paylaşımı kapalıdır; ROM'lar yalnızca yönetim tarafından yayınlanır.
  Diğer ROM'lar hakkında soru, deneyim ve tartışma konuları açabilirsin.</p>
  <p>Xiaomi 17 serisi için önerimiz: <a href="#/f/fmkos-prime"><b>FMKOS Prime</b></a></p></div>`;

// Forumun öne çıkan (birinci) ROM'u: FMKOS Prime vitrini.
// Sitede ROM dosyası paylaşımı yalnızca yöneticilere açıktır; üyeler ROM aradığında burayı görür.
import { api } from './api.js';

const SITE_URL = 'https://fmkos.github.io';

export const FMKOS = {
  name: 'FMKOS Prime',
  slogan: 'Geliştirme • Performans • Kararlılık • Özel Deneyim',
  site: SITE_URL,
  promo: 'https://fmkosprime.github.io', // reklamların gittiği asıl site
  devices: [
    { name: 'Xiaomi 17 Pro', code: 'pandora', os: 'HyperOS 4', topic: 16, img: `${SITE_URL}/img/pro.webp` },
    { name: 'Xiaomi 17 Pro Max', code: 'popsicle', os: 'HyperOS 3', topic: 17, img: `${SITE_URL}/img/promax.webp` },
    { name: 'Xiaomi 17 Ultra', code: 'nezha', os: 'HyperOS 4', topic: 18, img: `${SITE_URL}/img/ultra_black.webp` },
  ],
};

/** Yalnızca yöneticiler ROM (dosya/indirme) konusu yayınlayabilir */
export const canShareRom = () => api.me()?.role === 'admin';

/** Üyeler ROM paylaşmaya çalıştığında gösterilen bilgilendirme */
export const romNotice = () => `<div class="fk-notice"><b>📦 ROM paylaşımı hakkında</b>
  <p>Sitede ROM dosyası ve indirme bağlantısı paylaşımı kapalıdır; ROM'lar yalnızca yönetim tarafından yayınlanır.
  Diğer ROM'lar hakkında soru, deneyim ve tartışma konuları açabilirsin.</p>
  <p>Xiaomi 17 serisi için önerimiz: <a href="#/f/fmkos-prime"><b>FMKOS Prime</b></a></p></div>`;

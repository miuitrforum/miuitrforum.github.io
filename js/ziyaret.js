// Yönetici sayfası: ziyaretçi sayıları, kaynakları ve en çok açılan sayfalar
import { api } from './api.js';
import { SITE } from './config.js';
import { esc, num } from './util.js';

const SOURCE_NAME = { google: 'Google', arama: 'Diğer arama motorları', telegram: 'Telegram', whatsapp: 'WhatsApp', facebook: 'Facebook',
  instagram: 'Instagram', x: 'X (Twitter)', youtube: 'YouTube', dogrudan: 'Doğrudan veya bilinmiyor', diger: 'Diğer siteler' };
const PAGE_NAME = { anasayfa: 'Ana sayfa', forums: 'Forumlar', c: 'Kategori sayfaları', f: 'Bölüm sayfaları', roms: 'HyperOS Romlar', phones: 'Telefonlar',
  chips: 'İşlemciler', tools: 'Araçlar', streaks: 'Günlük Seri', waves: 'En çok el sallananlar', 'new-posts': 'Yeni mesajlar', 'whats-new': 'Neler yeni',
  online: 'Çevrimiçi', search: 'Arama', members: 'Üyeler', u: 'Profiller', login: 'Giriş', register: 'Kayıt ol', chat: 'Sohbet', diger: 'Diğer' };
const RANGES = [[1, 'Bugün'], [7, '7 gün'], [30, '30 gün'], [365, '1 yıl']];

const table = (title, heads, rows) => `<section class="card"><div class="card-h"><h2>${title}</h2></div><div class="cg-scroll"><table class="cg-table">
  <thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.join('') || `<tr><td colspan="${heads.length}">Henüz kayıt yok.</td></tr>`}</tbody></table></div></section>`;
const pageCell = (p) => (p.key.startsWith('t:') ? `<a href="#/t/${esc(p.key.slice(2))}">${esc(p.title || 'Silinmiş konu')}</a>` : esc(PAGE_NAME[p.key] || p.key));

export async function visits(el, { query }) {
  document.title = `Ziyaretçiler — ${SITE.name}`;
  if (api.me()?.role !== 'admin') { el.innerHTML = '<div class="card"><div class="empty">Bu sayfayı yalnızca yönetici görebilir.</div></div>'; return; }
  const days = RANGES.some(([d]) => d === +query.gun) ? +query.gun : 7;
  const r = await api.visitReport(days);
  const sum = (key) => r.gunler.reduce((t, g) => t + Number(g[key]), 0);
  const date = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' });
  el.innerHTML = `<div class="page-h"><div><h1>Ziyaretçiler</h1><p>${num(sum('ziyaretci'))} ziyaretçi, ${num(sum('sayfa'))} sayfa görüntüleme. Senin açtıkların ve botlar sayılmaz.</p></div>
      <div class="row">${RANGES.map(([d, l]) => `<a class="btn sm ${d === days ? 'pri' : ''}" href="#/ziyaret?gun=${d}">${l}</a>`).join('')}</div></div>
    ${table('Nereden geldiler', ['Kaynak', 'Ziyaretçi'], r.kaynaklar.map((k) => `<tr><td>${SOURCE_NAME[k.key] || esc(k.key)}</td><td>${num(k.n)}</td></tr>`))}
    ${table('Günlere göre', ['Gün', 'Ziyaretçi', 'Sayfa'], r.gunler.map((g) => `<tr><td>${date(g.day)}</td><td>${num(g.ziyaretci)}</td><td>${num(g.sayfa)}</td></tr>`))}
    ${table('En çok açılan sayfalar', ['Sayfa', 'Açılış'], r.sayfalar.map((p) => `<tr><td>${pageCell(p)}</td><td>${num(p.n)}</td></tr>`))}
    <p class="hint">Aynı kişi farklı telefon veya tarayıcı kullanırsa ayrı sayılır. Telegram çoğu zaman kaynağını bildirmez; grupta şu bağlantıyı paylaşırsan Telegram olarak görünür: <code>https://miuiforum.tr/?utm_source=telegram</code></p>`;
}

// Menü sayfaları: Telefonlar, İşlemciler, Araçlar, Günlük Seri, En çok el sallananlar
import { api } from './api.js';
import { SITE } from './config.js';
import { icon } from './icons.js';
import { PHONES } from './phones.js';
import { FMKOS } from './featured.js';
import { esc, num, avatar, userLink, toast, errMsg, $, $$ } from './util.js';

const head = (title, text) => `<div class="page-h"><div><h1>${title}</h1><p>${text}</p></div></div>`;
const setTitle = (t) => { document.title = `${t} — ${SITE.name}`; };
const ext = (url, label) => `<a href="${url}" target="_blank" rel="noopener nofollow">${label}</a>`;
const topicLink = (id, label) => `<a href="#/t/${id}">${label}</a>`;

/** Arama kutusu: yazdıkça satırları süzer, boş kalan grupları gizler */
function bindFilter(el) {
  const input = $('.cg-q', el);
  input.addEventListener('input', () => {
    const q = input.value.trim().toLocaleLowerCase('tr');
    let shown = 0;
    $$('.cg', el).forEach((group) => {
      const rows = $$('[data-k]', group);
      rows.forEach((r) => { r.hidden = !r.dataset.k.includes(q); });
      const hits = rows.filter((r) => !r.hidden).length;
      group.hidden = !hits;
      shown += hits;
    });
    $('.cg-none', el).hidden = shown > 0;
  });
}
const filterBox = (placeholder) => `<input class="input cg-q" type="search" placeholder="${placeholder}" aria-label="${placeholder}">
  <div class="card cg-none" hidden><div class="empty">Aramana uyan sonuç yok.</div></div>`;

// ---------- Telefonlar ----------
const fmkosCodes = new Map(FMKOS.devices.map((d) => [String(d.code).toLowerCase(), d.topic]));
const phoneRow = (topic) => ([name, code]) => {
  const fmkos = fmkosCodes.get(code);
  return `<li data-k="${esc(`${name} ${code}`.toLocaleLowerCase('tr'))}"><b>${esc(name)}</b><code>${esc(code)}</code>
    <span>${topicLink(topic, "Stok ROM'lar")}${fmkos ? ` ${topicLink(fmkos, 'FMKOS Prime')}` : ''}</span></li>`;
};

export function phones(el) {
  setTitle('Telefonlar');
  el.innerHTML = `${head('Telefonlar', 'Xiaomi, Redmi ve POCO modelleri, kod adları ve ROM konuları')}${filterBox('Model veya kod adı ara')}
    ${Object.entries(PHONES).map(([brand, series]) => `<section class="card cg"><div class="card-h"><h2>${esc(brand)}</h2></div>
      <ul class="cg-list">${series.map(([, topic, devs]) => devs.map(phoneRow(topic)).join('')).join('')}</ul></section>`).join('')}`;
  bindFilter(el);
}

// ---------- İşlemciler ----------
const CHIPS = [
  ['Snapdragon', [
    ['Snapdragon 8 Elite Extreme Gen 6', '2 nm', 'Xiaomi 18 Pro Max'],
    ['Snapdragon 8 Elite Gen 6', '2 nm', 'Xiaomi 18 Pro'],
    ['Snapdragon 8 Elite Gen 5', '3 nm', 'Xiaomi 17, 17 Pro, 17 Pro Max, 17 Ultra, POCO F8 Ultra'],
    ['Snapdragon 8 Elite', '3 nm', 'Xiaomi 15, 15 Pro, 15 Ultra, Redmi K80 Pro, POCO F7 Ultra, POCO F8 Pro'],
    ['Snapdragon 8 Gen 3', '4 nm', 'Xiaomi 14, 14 Pro, 14 Ultra, Redmi K80, POCO F7 Pro'],
    ['Snapdragon 8s Gen 4', '4 nm', 'Redmi Turbo 4 Pro, POCO F7'],
    ['Snapdragon 8s Gen 3', '4 nm', 'Redmi Turbo 3, POCO F6, Xiaomi CIVI 4 Pro'],
    ['Snapdragon 8 Gen 2', '4 nm', 'Xiaomi 13, 13 Pro, 13 Ultra, Redmi K70, POCO F6 Pro'],
    ['Snapdragon 8+ Gen 1', '4 nm', 'Xiaomi 12S serisi, 12T Pro, POCO F5 Pro'],
    ['Snapdragon 8 Gen 1', '4 nm', 'Xiaomi 12, 12 Pro'],
    ['Snapdragon 888', '5 nm', 'Mi 11, Mi 11 Pro, Mi 11 Ultra, Xiaomi 11T Pro'],
    ['Snapdragon 7+ Gen 2', '4 nm', 'Redmi Note 12 Turbo, POCO F5'],
    ['Snapdragon 7s Gen 2', '4 nm', 'Redmi Note 13 Pro 5G, POCO X6 5G'],
  ]],
  ['MediaTek', [
    ['Dimensity 9400+', '3 nm', 'Xiaomi 15T Pro'],
    ['Dimensity 9300+', '4 nm', 'Xiaomi 14T Pro'],
    ['Dimensity 9200+', '4 nm', 'Xiaomi 13T Pro'],
    ['Dimensity 8400 Ultra', '4 nm', 'Xiaomi 15T, Redmi Turbo 4, POCO X7 Pro'],
    ['Dimensity 8300 Ultra', '4 nm', 'Xiaomi 14T, POCO X6 Pro 5G'],
    ['Dimensity 8200 Ultra', '4 nm', 'Xiaomi 13T'],
    ['Dimensity 7200 Ultra', '4 nm', 'Redmi Note 13 Pro+'],
    ['Helio G99 Ultra', '6 nm', 'Redmi Note 13 Pro 4G, POCO M6 Pro'],
  ]],
  ['Xiaomi XRING', [['XRING O1', '3 nm', 'Xiaomi 15S Pro, Xiaomi Pad 7 Ultra']]],
];

export function chips(el) {
  setTitle('İşlemciler');
  el.innerHTML = `${head('İşlemciler', 'Xiaomi, Redmi ve POCO telefonlarda kullanılan yonga setleri')}${filterBox('İşlemci veya telefon ara')}
    ${CHIPS.map(([brand, list]) => `<section class="card cg"><div class="card-h"><h2>${brand}</h2></div>
      <div class="cg-scroll"><table class="cg-table"><thead><tr><th>İşlemci</th><th>Üretim</th><th>Kullanan cihazlar</th></tr></thead>
      <tbody>${list.map(([n, nm, d]) => `<tr data-k="${esc(`${n} ${d}`.toLocaleLowerCase('tr'))}"><td><b>${n}</b></td><td>${nm}</td><td>${d}</td></tr>`).join('')}</tbody></table></div></section>`).join('')}
    <p class="hint">Liste öne çıkan modelleri içerir. Eksik veya hatalı bilgi görürsen <a href="#/contact">bize yaz</a>.</p>`;
  bindFilter(el);
}

// ---------- Araçlar ----------
const TOOLS = [
  ['Bilgisayar araçları', [
    ['key', 'Mi Unlock', 'Bootloader kilidini açan resmî Xiaomi aracı.', `${ext('https://en.miui.com/unlock/', 'Resmî sayfa')} ${topicLink(3, 'Anlatım')}`],
    ['code', 'ADB ve Fastboot', "Google'ın platform-tools paketi.", `${ext('https://developer.android.com/tools/releases/platform-tools', 'Resmî sayfa')} ${topicLink(9, 'Anlatım')}`],
    ['monitor', 'Mi Flash Tool', 'Fastboot ROM yüklemek için.', topicLink(8, 'Anlatım')],
  ]],
  ['ROM ve sistem', [
    ['download', "Stok ROM'lar", 'Global, Avrupa, Türkiye ve Çin paketleri.', `<a href="#/phones">Telefonunu seç</a> ${topicLink(19, 'Kaynaklar')}`],
    ['search', 'Sürüm kodu okuma', 'HyperOS sürüm kodundan model ve bölge bul.', `${topicLink(4, 'Anlatım')} ${topicLink(94, 'Kod adları')}`],
    ['wrench', 'Recovery', 'TWRP ve OrangeFox cihaz listeleri.', topicLink(30, 'Listeler')],
    ['lock', 'Root', 'Magisk, KernelSU ve APatch karşılaştırması.', topicLink(6, 'Karşılaştır')],
    ['folder', 'APK dosyaları', 'Üyelerin paylaştığı uygulamalar.', '<a href="#/f/apk-dosyalari">Bölüme git</a>'],
  ]],
  ['Sorun çözme', [
    ['sos', 'Telefon açılmıyor', 'Bootloop kurtarma kontrol listesi.', topicLink(12, 'Adımlar')],
    ['signal', 'Şebeke sorunu', 'Çekmeme, kopma ve arama sorunları.', `${topicLink(97, 'Adımlar')} ${topicLink(99, 'Ses kesilmesi')}`],
    ['phone', 'IMEI sorgulama', 'Kayıt durumunu e-Devlet üzerinden kontrol et.', `${ext('https://www.turkiye.gov.tr/imei-sorgulama', 'e-Devlet')} ${topicLink(85, 'Kayıt rehberi')}`],
    ['globe', 'APN ayarları', 'İnternet gelmiyorsa operatör ayarları.', `${topicLink(36, 'Turkcell')} ${topicLink(37, 'Vodafone')} ${topicLink(38, 'Türk Telekom')}`],
  ]],
];

export function tools(el) {
  setTitle('Araçlar');
  el.innerHTML = `${head('Araçlar', 'ROM kurulumu, bakım ve sorun çözme için gerekenler')}
    ${TOOLS.map(([title, list]) => `<section class="card"><div class="card-h"><h2>${title}</h2></div><ul class="tl">${list.map(([ic, name, text, links]) => `
      <li>${icon(ic, 20)}<div><b>${name}</b><p>${text}</p><span>${links}</span></div></li>`).join('')}</ul></section>`).join('')}`;
}

// ---------- Sıralama listesi (günlük seri ve el sallama ortak) ----------
const rankRow = (value) => (u, i) => `<li><span class="rk-n">${i + 1}</span>${avatar(u, 38)}<div>${userLink(u)}</div><div class="rk-v">${value(u)}</div></li>`;
const board = (rows, value, empty) => (rows.length ? `<section class="card"><ol class="rk">${rows.map(rankRow(value)).join('')}</ol></section>`
  : `<div class="card"><div class="empty">${empty}</div></div>`);

export async function streaks(el) {
  setTitle('Günlük Seri');
  const me = api.me();
  const mine = me ? await api.touchStreak() : null;
  const rows = await api.streakBoard();
  el.innerHTML = `${head('Günlük Seri', 'Foruma art arda kaç gün giriş yaptın? Bir gün atlarsan seri baştan başlar.')}
    <div class="card"><div class="card-b rk-me">${icon('bolt', 26)}${mine ? `<div><b>${num(mine.current_days)} gün</b><p>En uzun serin: ${num(mine.best_days)} gün</p></div>`
    : '<div><b>Serin başlamadı</b><p><a href="#/login">Giriş yap</a>, ilk günün sayılsın.</p></div>'}</div></div>
    ${board(rows, (u) => `<b>${num(u.current_days)}</b> gün <small>en uzun ${num(u.best_days)}</small>`, 'Henüz kimsenin serisi yok.')}`;
}

export async function waves(el) {
  setTitle('En çok el sallananlar');
  const rows = await api.waveBoard();
  el.innerHTML = `${head('En çok el sallananlar', 'Bir üyenin profilindeki 👋 düğmesiyle günde bir kez el sallayabilirsin.')}
    ${board(rows, (u) => `<b>${num(u.waves)}</b> 👋 <small>${num(u.people)} kişiden</small>`, 'Henüz kimseye el sallanmadı. <a href="#/members">Üyelere göz at</a> ve ilk sen salla.')}`;
}

/** Profildeki "El salla" düğmesi */
export function bindWave(btn, user) {
  btn?.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const isNew = await api.wave(user.id);
      btn.textContent = '👋 Bugün el salladın';
      toast(isNew ? `${user.username} adlı üyeye el salladın 👋` : 'Bugün zaten el salladın');
    } catch (err) { toast(errMsg(err), 'err'); btn.disabled = false; }
  });
}

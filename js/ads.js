// Reklam altyapısı: Google AdSense birimleri, otomatik reklamlar ve sitenin kendi tam ekran geçiş reklamı
import { ADS } from './config.js';
import { api } from './api.js';
import { esc, safeUrl } from './util.js';
import { FMKOS } from './featured.js';

const hasAdsense = () => /^ca-pub-\d{10,20}$/.test(ADS.client);
const isAdmin = () => api.me()?.role === 'admin';
let scriptAdded = false;

function loadAdsense() {
  if (scriptAdded || !hasAdsense()) return;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) { scriptAdded = true; return; } // index.html'de zaten var
  scriptAdded = true;
  const s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`;
  document.head.append(s);
}

/**
 * Bir reklam alanının HTML'i. AdSense yoksa yalnızca yöneticiye yer tutucu gösterir.
 * @param {'top'|'inPost'|'side'|'bottom'} name
 */
export function adSlot(name, cls = '') {
  if (name === 'top') return topHouseAd(); // üst alan her zaman FMKOS Prime'a ayrılmıştır
  const slot = ADS.slots[name];
  if (hasAdsense() && slot) {
    // Raylar ve dikey kenar alanları dar/uzun: yatay reklam seçilmesin diye dikey biçim zorunlu.
    const vertical = /rail-ad|side-tall/.test(cls);
    // Kucuk kenar kutusu kare/dikdortgen; mesaj arasi ve sayfa alti genis yatay alan.
    const fmt = vertical ? 'data-ad-format="vertical"'
      : /side-small/.test(cls) ? 'data-ad-format="rectangle"'
      : 'data-ad-format="auto" data-full-width-responsive="true"';
    return `<div class="ad ${cls}" data-ad="${esc(name)}"><span class="ad-lbl">Reklam</span><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADS.client)}" data-ad-slot="${esc(slot)}" ${fmt}></ins></div>`;
  }
  return isAdmin() ? `<div class="ad ${cls}"><div class="ad-ph">REKLAM ALANI · ${esc(name)} · config.js &gt; ADS</div></div>` : '';
}

/** Üst alanda gösterilen sitenin kendi reklamı: FMKOS Prime ve desteklediği telefonlar */
function topHouseAd() {
  const phones = FMKOS.devices.map((d) => `<a class="lb-ph" href="#/t/${d.topic}" title="${esc(`${d.name} FMKOS Prime`)}">
      <span class="lb-pic"><img src="${esc(d.banner)}" alt="" width="200" height="300">${d.soon ? '<i>Yakında</i>' : ''}</span>
      <span class="lb-name">${esc(d.name.replace('Xiaomi ', ''))}</span></a>`).join('');
  return `<div class="ad ad-house"><span class="ad-lbl">Reklam</span>
    <div class="lb"><span class="lb-glow"></span>
      <a class="lb-txt" href="${esc(FMKOS.promo)}" target="_blank" rel="noopener sponsored">
        <span class="lb-badge">🏆 Forumun 1 numaralı ROM'u</span>
        <span class="lb-brand">FMKOS <b>Prime</b></span>
        <span class="lb-sub">HyperOS 4.1 tabanlı, lisanslı, Türkçe, kararlı global ROM</span>
        <span class="lb-cta">Hemen incele →</span></a>
      <div class="lb-devs">${phones}</div></div></div>`;
}

/** Sayfaya yeni eklenen AdSense birimlerini doldurur */
export function fillAds(root = document) {
  if (!hasAdsense()) return;
  loadAdsense();
  root.querySelectorAll('ins.adsbygoogle:not([data-adsbygoogle-status])').forEach(() => {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* reklam engelleyici */ }
  });
}

// ---------- Tam ekran geçiş reklamı ----------
const KEY = 'ipop';
function state() { try { return JSON.parse(sessionStorage.getItem(KEY)) || { views: 0, last: 0 }; } catch { return { views: 0, last: 0 }; } }
function save(s) { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* yok say */ } }

function houseHtml() {
  const list = ADS.house || [];
  if (!list.length) return '';
  const h = list[Math.floor(Math.random() * list.length)];
  const url = h.url?.startsWith('#/') ? h.url : safeUrl(h.url || '');
  return `<div class="house">${h.img ? `<img src="${esc(safeUrl(h.img))}" alt="" style="max-height:180px;border-radius:12px">` : `<div class="ic">${esc(h.icon || '📣')}</div>`}
    <h3>${esc(h.title)}</h3><p>${esc(h.text || '')}</p>
    ${url ? `<a class="btn pri" data-close href="${esc(url)}" ${url.startsWith('#') ? '' : 'target="_blank" rel="noopener sponsored"'}>${esc(h.cta || 'Git')}</a>` : ''}</div>`;
}

function showInterstitial() {
  const cfg = ADS.interstitial;
  const useGoogle = hasAdsense() && ADS.slots.interstitial;
  const body = useGoogle
    ? `<ins class="adsbygoogle" style="display:block;width:100%;min-height:250px" data-ad-client="${esc(ADS.client)}" data-ad-slot="${esc(ADS.slots.interstitial)}" data-ad-format="auto"></ins>`
    : houseHtml();
  if (!body) return;
  const wrap = document.createElement('div');
  wrap.className = 'ipop';
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Reklam');
  wrap.innerHTML = `<div class="ipop-box"><div class="ipop-h"><span>Reklam</span><button class="btn sm ipop-skip" disabled>Geç (${cfg.closeAfterSec})</button></div>
    <div class="ipop-bar" style="animation-duration:${cfg.closeAfterSec}s"></div><div class="ipop-b">${body}</div></div>`;
  document.body.append(wrap);
  if (useGoogle) fillAds(wrap);
  const btn = wrap.querySelector('.ipop-skip');
  let left = cfg.closeAfterSec;
  const done = () => { clearInterval(t); wrap.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = (e) => { if (e.key === 'Escape' && !btn.disabled) done(); };
  const t = setInterval(() => {
    left -= 1;
    if (left > 0) { btn.textContent = `Geç (${left})`; return; }
    clearInterval(t); btn.disabled = false; btn.textContent = 'Reklamı geç ✕';
  }, 1000);
  btn.addEventListener('click', done);
  wrap.querySelector('[data-close]')?.addEventListener('click', done);
  document.addEventListener('keydown', esc_);
}

let timer = 0;
/** Süreye bağlı gösterim: gezinirken ilk kez firstAfterSec sonra, sonra her everyMin dakikada bir */
function scheduleTimed() {
  const cfg = ADS.interstitial;
  clearTimeout(timer);
  const wait = Math.max(cfg.firstAfterSec * 1000, cfg.everyMin * 60_000 - (Date.now() - state().last));
  timer = setTimeout(() => {
    if (!isAdmin() && !document.hidden && !document.querySelector('.ipop, .modal-bg')) {
      const s = state(); s.views = 0; s.last = Date.now(); save(s); showInterstitial();
    }
    scheduleTimed();
  }, state().last ? wait : cfg.firstAfterSec * 1000);
}

/** Her sayfa geçişinde çağrılır; sıklık sınırlarına uyarak geçiş reklamını açar */
export function onPageView() {
  const cfg = ADS.interstitial;
  if (!cfg?.enabled || isAdmin() || document.querySelector('.ipop, .modal-bg, .lbox')) return;
  const s = state();
  s.views += 1;
  const gapOk = Date.now() - s.last > cfg.minGapMin * 60_000;
  if (s.views >= cfg.everyPages && gapOk) {
    s.views = 0; s.last = Date.now();
    setTimeout(showInterstitial, 600);
  }
  save(s);
}

/** AdSense otomatik reklamları (Google'ın kendi tam ekran "vignette" reklamları dahil) */
export function initAds() {
  if (hasAdsense() && ADS.autoAds) loadAdsense();
  if (ADS.interstitial?.enabled) scheduleTimed();
}

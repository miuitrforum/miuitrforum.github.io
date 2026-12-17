// Ziyaretçi sayacı: günlük toplam tutar, kişisel bilgi göndermez.
// Forumda app.js çağırır; arama motoru sayfalarında (/konu/…) kendiliğinden çalışır.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const LIVE_HOST = 'miuiforum.tr';
const DAY_KEY = 'ziyaretGunu';
const SKIP_KEY = 'sayacDisi';
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\//i;
const SOURCES = [
  [/(^|\.)google\./, 'google'], [/(^|\.)(bing|yandex|duckduckgo|yahoo|ecosia)\./, 'arama'],
  [/(^|\.)(t\.me|telegram\.org|org\.telegram\.messenger)$/, 'telegram'], [/(^|\.)(whatsapp\.com|wa\.me|com\.whatsapp)$/, 'whatsapp'],
  [/(^|\.)(facebook\.com|fb\.com)$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
];

/** Ziyaretçiyi gönderen yer; Telegram gibi adres bildirmeyen uygulamalar için ?utm_source=telegram kullanılabilir */
export function visitSource(referrer, search) {
  const utm = new URLSearchParams(search).get('utm_source')?.toLowerCase();
  if (utm) return SOURCES.find(([, name]) => name === utm)?.[1] || 'diger';
  if (!referrer) return 'dogrudan';
  let host;
  try { host = new URL(referrer).hostname; } catch { return 'diger'; }
  if (host === LIVE_HOST) return 'dogrudan';
  return SOURCES.find(([re]) => re.test(host))?.[1] || 'diger';
}

const isSkipped = () => {
  try { if (localStorage.getItem(SKIP_KEY)) return true; } catch { /* gizli mod */ }
  return location.hostname !== LIVE_HOST || navigator.webdriver || BOT.test(navigator.userAgent);
};

/** Bu tarayıcının bugünkü ilk açılışı mı? */
function isFirstToday() {
  const today = new Date().toLocaleDateString('sv', { timeZone: 'Europe/Istanbul' });
  try {
    if (localStorage.getItem(DAY_KEY) === today) return false;
    localStorage.setItem(DAY_KEY, today);
    return true;
  } catch { return false; }
}

/** Sayfa açılışını sayar. Yöneticinin tarayıcısı kalıcı olarak sayım dışı kalır. */
export function countVisit(path, isAdmin = false) {
  if (isAdmin) { try { localStorage.setItem(SKIP_KEY, '1'); } catch { /* yok say */ } }
  if (isAdmin || isSkipped()) return;
  const topic = path.match(/^\/(?:t|konu)\/(\d+)/);
  const page = topic ? `t:${topic[1]}` : (path.split('/')[1] || 'anasayfa').replace(/^forum$/, 'f');
  fetch(`${SUPABASE_URL}/rest/v1/rpc/log_visit`, {
    method: 'POST', keepalive: true,
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: visitSource(document.referrer, location.search), page, is_new: isFirstToday() }),
  }).catch(() => { /* sayaç kritik değil */ });
}

if (/^\/(konu|forum|konular)\//.test(location.pathname)) countVisit(location.pathname);

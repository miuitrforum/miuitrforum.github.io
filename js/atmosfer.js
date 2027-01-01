// Mevsim ve özel gün atmosferi: ekrana hafif efekt, başlığa şerit ve rozet, üstte kutlama yazısı.
// Deneme için adrese ?atm=cumhuriyet, ?atm=kis ya da ?atm=2027-10-29 eklenebilir.
import { bugun, OLAYLAR } from './takvim.js';

const KAPALI_ANAHTAR = 'atm-efekt';
const MAX_DT = 3; // sekme geri gelince tek karede uçup gitmesinler
const OLCEK_MOBIL = 0.55;

// Efekt başına tane sayısı (masaüstü)
const SAYI = { kar: 70, cicek: 24, yaprak: 18, atesbocegi: 26, gelincik: 22, bayrak: 9, konfeti: 70, balon: 12, kalp: 16, kandil: 26, yarasa: 6, balkabagi: 5 };
const MEVSIM_TARIH = { kis: '01-15', ilkbahar: '04-10', yaz: '07-05', sonbahar: '10-15' };

const rnd = (a, b) => a + Math.random() * (b - a);
const sec = (arr) => arr[(Math.random() * arr.length) | 0];
const karanlik = () => document.documentElement.dataset.theme !== 'light';

function efektAcik() {
  try { return localStorage.getItem(KAPALI_ANAHTAR) !== 'kapali'; } catch { return true; }
}

function tarihBul(secim) {
  if (!secim) return new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(secim)) { const [y, m, g] = secim.split('-').map(Number); return new Date(y, m - 1, g); }
  const y = new Date().getFullYear();
  if (MEVSIM_TARIH[secim]) { const [m, g] = MEVSIM_TARIH[secim].split('-').map(Number); return new Date(y, m - 1, g); }
  const olay = OLAYLAR.find((o) => o.id === secim);
  if (!olay) return new Date();
  const d = new Date();
  for (let i = 0; i < 400; i++) { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i); if (olay.test(t)) return t; }
  return d;
}

// Windows bayrak emojisini 'TR' yazısı olarak gösterdiği için bayrak SVG ile çizilir
const BAYRAK_SVG = '<svg class="atm-bayrak" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#e30a17"/><circle cx="10" cy="10" r="5" fill="#fff"/><circle cx="11.25" cy="10" r="4" fill="#e30a17"/><polygon fill="#fff" points="17.50,10.00 22.02,8.53 19.23,12.38 19.23,7.62 22.02,11.47"/></svg>';
const rozetHtml = (r) => (r === 'bayrak' ? BAYRAK_SVG : r);

// ---- Çizimler ----
function bayrakCiz(c, w) {
  const g = w / 1.5;
  c.fillStyle = '#e30a17'; c.fillRect(0, 0, w, g);
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(g * 0.5, g / 2, g * 0.25, 0, 7); c.fill();
  c.fillStyle = '#e30a17';
  c.beginPath(); c.arc(g * 0.5625, g / 2, g * 0.2, 0, 7); c.fill();
  c.fillStyle = '#fff';
  const sx = g * 1.0, sy = g / 2, ro = g * 0.125, ri = ro * 0.382;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? ri : ro, a = Math.PI + (i * Math.PI) / 5;
    c.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a));
  }
  c.closePath(); c.fill();
}

function kalpCiz(c, s) {
  c.beginPath();
  c.moveTo(0, s * 0.3);
  c.bezierCurveTo(-s, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45);
  c.bezierCurveTo(s * 0.45, -s * 1.05, s, -s * 0.35, 0, s * 0.3);
  c.fill();
}

function yaprakCiz(c, s) {
  c.beginPath();
  c.moveTo(0, -s);
  c.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s);
  c.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s);
  c.fill();
  c.strokeStyle = 'rgba(80,30,0,.35)'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s * 1.25); c.stroke();
}

function balonCiz(c, s, renk) {
  c.strokeStyle = karanlik() ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.25)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, s * 1.2); c.quadraticCurveTo(s * 0.3, s * 2.2, 0, s * 3.2); c.stroke();
  c.fillStyle = renk;
  c.beginPath(); c.ellipse(0, 0, s * 0.85, s * 1.1, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(-s * 0.15, s * 1.2); c.lineTo(s * 0.15, s * 1.2); c.lineTo(0, s * 1.05); c.fill();
  c.fillStyle = 'rgba(255,255,255,.45)';
  c.beginPath(); c.ellipse(-s * 0.3, -s * 0.4, s * 0.18, s * 0.32, -0.5, 0, 7); c.fill();
}

// ---- Tanecikler: her tür kendi doğuşunu, hareketini ve çizimini bilir ----
const TURLER = {
  kar: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -10, r: rnd(1, 3.6), vy: rnd(0.35, 1.1), ph: rnd(0, 7), a: rnd(0.5, 0.95) }),
    ilerle: (p, dt) => { p.ph += 0.012 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 0.45 * dt; },
    ciz: (c, p) => { c.globalAlpha = p.a; c.fillStyle = karanlik() ? '#fff' : '#9fb6d3'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); },
  },
  cicek: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -12, s: rnd(4, 7), vy: rnd(0.5, 1.1), vx: rnd(0.2, 0.8), rot: rnd(0, 7), vr: rnd(-0.03, 0.03), ph: rnd(0, 7), renk: sec(['#ffb7c9', '#ffc9d8', '#ff9fb9', '#fff0f4']) }),
    ilerle: (p, dt) => { p.ph += 0.03 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.6) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.ph)) * 0.7 + 0.3); c.globalAlpha = 0.85; c.fillStyle = p.renk; c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, 7); c.fill(); },
  },
  gelincik: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -14, s: rnd(5, 9), vy: rnd(0.45, 0.9), vx: rnd(-0.3, 0.3), rot: rnd(0, 7), vr: rnd(-0.025, 0.025), ph: rnd(0, 7), renk: sec(['#d7141a', '#e3262d', '#b80d12']) }),
    ilerle: (p, dt) => { p.ph += 0.025 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.5) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.ph)) * 0.6 + 0.4); c.globalAlpha = 0.9; c.fillStyle = p.renk;
      c.beginPath(); c.arc(0, 0, p.s, 0, 7); c.fill();
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(0, 0, p.s * 0.28, 0, 7); c.fill();
    },
  },
  yaprak: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -16, s: rnd(6, 11), vy: rnd(0.5, 1.2), vx: rnd(-0.4, 0.6), rot: rnd(0, 7), vr: rnd(-0.04, 0.04), ph: rnd(0, 7), renk: sec(['#e0661b', '#c2410c', '#f59e0b', '#a3361a', '#d97706', '#b45309']) }),
    ilerle: (p, dt) => { p.ph += 0.02 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.9) * dt; p.rot += (p.vr + Math.cos(p.ph) * 0.01) * dt; },
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(p.rot); c.scale(Math.cos(p.ph * 1.3) * 0.5 + 0.6, 1); c.globalAlpha = 0.85; c.fillStyle = p.renk; yaprakCiz(c, p.s); },
  },
  atesbocegi: {
    dogur: (p, w, h) => Object.assign(p, { x: rnd(0, w), y: rnd(h * 0.2, h), r: rnd(1.5, 3), vx: rnd(-0.3, 0.3), vy: rnd(-0.35, -0.05), ph: rnd(0, 7), omur: rnd(400, 900) }),
    ilerle: (p, dt) => { p.ph += 0.04 * dt; p.x += (p.vx + Math.sin(p.ph * 0.5) * 0.25) * dt; p.y += p.vy * dt; p.omur -= dt; },
    bitti: (p) => p.omur <= 0 || p.y < -10,
    ciz: (c, p) => {
      const a = (Math.sin(p.ph) * 0.5 + 0.5) * (karanlik() ? 0.9 : 0.55);
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
      const renk = karanlik() ? '220,255,120' : '255,170,20';
      g.addColorStop(0, `rgba(${renk},${a})`); g.addColorStop(1, `rgba(${renk},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 5, 0, 7); c.fill();
    },
  },
  kandil: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 10, r: rnd(1.5, 3.5), vy: rnd(-0.5, -0.15), ph: rnd(0, 7), renk: sec(['255,206,84', '255,180,60', '255,235,160']) }),
    ilerle: (p, dt) => { p.ph += 0.03 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph * 0.6) * 0.2 * dt; },
    bitti: (p) => p.y < -20,
    ciz: (c, p) => {
      const a = (Math.sin(p.ph) * 0.3 + 0.7) * (karanlik() ? 0.85 : 0.6);
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      g.addColorStop(0, `rgba(${p.renk},${a})`); g.addColorStop(0.3, `rgba(${p.renk},${a * 0.5})`); g.addColorStop(1, `rgba(${p.renk},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 6, 0, 7); c.fill();
    },
  },
  bayrak: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -30, s: rnd(20, 30), vy: rnd(0.4, 0.8), rot: rnd(-0.3, 0.3), ph: rnd(0, 7) }),
    ilerle: (p, dt) => { p.ph += 0.05 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph * 0.4) * 0.4 * dt; },
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(p.rot + Math.sin(p.ph * 0.4) * 0.15); c.scale(Math.cos(p.ph) * 0.25 + 0.75, 1); c.globalAlpha = 0.9; c.translate(-p.s / 2, -p.s / 3); bayrakCiz(c, p.s); },
  },
  konfeti: {
    dogur: (p, w, h, ilk, renk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(-h, h) : -10, w: rnd(5, 9), h: rnd(3, 5), vy: rnd(1, 2.2), vx: rnd(-0.5, 0.5), rot: rnd(0, 7), vr: rnd(-0.12, 0.12), ph: rnd(0, 7), renk: sec(renk || ['#ff5a5a', '#ffd54a', '#5ad1ff', '#7dff9a', '#b07cff']) }),
    ilerle: (p, dt) => { p.ph += 0.08 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.5) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.ph)); c.globalAlpha = 0.9;
      c.fillStyle = p.renk === '#ffffff' && !karanlik() ? '#d9dde5' : p.renk; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    },
  },
  balon: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 40, s: rnd(12, 20), vy: rnd(-1, -0.5), ph: rnd(0, 7), renk: sec(['#e30a17', '#ff8a00', '#ffd400', '#22c55e', '#3b82f6', '#a855f7', '#ec4899']) }),
    ilerle: (p, dt) => { p.ph += 0.02 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 0.4 * dt; },
    bitti: (p) => p.y < -80,
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(Math.sin(p.ph) * 0.08); c.globalAlpha = 0.85; balonCiz(c, p.s, p.renk); },
  },
  kalp: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 20, s: rnd(7, 13), vy: rnd(-0.8, -0.35), ph: rnd(0, 7), renk: sec(['#ff4d6d', '#ff758f', '#c9184a', '#ff8fab']) }),
    ilerle: (p, dt) => { p.ph += 0.03 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 0.5 * dt; },
    bitti: (p) => p.y < -30,
    ciz: (c, p) => { c.translate(p.x, p.y); c.scale(1 + Math.sin(p.ph * 3) * 0.06, 1 + Math.sin(p.ph * 3) * 0.06); c.globalAlpha = 0.75; c.fillStyle = p.renk; kalpCiz(c, p.s); },
  },
  yarasa: {
    dogur: (p, w, h, ilk) => { const sol = Math.random() < 0.5; return Object.assign(p, { x: ilk ? rnd(0, w) : (sol ? -40 : w + 40), y: rnd(h * 0.08, h * 0.6), s: rnd(18, 30), vx: (sol ? 1 : -1) * rnd(1, 2.2), ph: rnd(0, 7), w }); },
    ilerle: (p, dt) => { p.ph += 0.05 * dt; p.x += p.vx * dt; p.y += Math.sin(p.ph) * 0.8 * dt; },
    bitti: (p) => p.x < -60 || p.x > p.w + 60,
    ciz: (c, p) => { c.globalAlpha = 0.9; c.font = `${p.s}px serif`; c.textAlign = 'center'; c.translate(p.x, p.y); c.scale(p.vx > 0 ? -1 : 1, 0.75 + Math.abs(Math.sin(p.ph * 3)) * 0.35); c.fillText('🦇', 0, 0); },
  },
  balkabagi: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -30, s: rnd(18, 26), vy: rnd(0.35, 0.7), rot: rnd(0, 7), vr: rnd(-0.015, 0.015) }),
    ilerle: (p, dt) => { p.y += p.vy * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => { c.globalAlpha = 0.9; c.font = `${p.s}px serif`; c.textAlign = 'center'; c.translate(p.x, p.y); c.rotate(p.rot); c.fillText('🎃', 0, p.s / 3); },
  },
};

// Havai fişek ayrı çalışır: roket yükselir, tepede patlar, kıvılcımlar yerçekimiyle düşer.
function havaiFisek(renkler) {
  const roketler = [], kiv = [];
  let bekle = 30;
  const renk = renkler || ['#ff5a5a', '#ffd54a', '#5ad1ff', '#b07cff', '#7dff9a', '#ffffff'];
  return {
    ilerle(dt, w, h) {
      bekle -= dt;
      if (bekle <= 0 && roketler.length < 3) {
        roketler.push({ x: rnd(w * 0.15, w * 0.85), y: h, vy: -rnd(7, 10), hedef: rnd(h * 0.12, h * 0.42), renk: sec(renk) });
        bekle = rnd(70, 150);
      }
      for (let i = roketler.length - 1; i >= 0; i--) {
        const r = roketler[i];
        r.y += r.vy * dt; r.vy *= 0.985;
        if (r.y <= r.hedef || r.vy > -1.5) {
          const n = 46 + ((Math.random() * 20) | 0), hiz = rnd(2, 3.6), ikinci = sec(renk);
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2, v = hiz * rnd(0.6, 1);
            kiv.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, omur: rnd(50, 80), top: 80, renk: k % 3 ? r.renk : ikinci });
          }
          roketler.splice(i, 1);
        }
      }
      for (let i = kiv.length - 1; i >= 0; i--) {
        const k = kiv[i];
        k.vx *= 0.975; k.vy = k.vy * 0.975 + 0.045 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.omur -= dt;
        if (k.omur <= 0) kiv.splice(i, 1);
      }
    },
    ciz(c) {
      c.globalCompositeOperation = karanlik() ? 'lighter' : 'source-over';
      for (const r of roketler) { c.globalAlpha = 0.9; c.fillStyle = r.renk; c.fillRect(r.x - 1, r.y, 2, 8); }
      for (const k of kiv) {
        c.globalAlpha = Math.max(0, k.omur / k.top);
        c.fillStyle = k.renk === '#ffffff' && !karanlik() ? '#f5c542' : k.renk;
        c.beginPath(); c.arc(k.x, k.y, 1.8, 0, 7); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },
  };
}

function sahne(fx, renk) {
  const cv = document.createElement('canvas');
  cv.className = 'atm-cv'; cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const c = cv.getContext('2d');
  let w = 0, h = 0, oran = 1, son = 0, kare = 0;
  const olcu = () => {
    oran = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    cv.width = w * oran; cv.height = h * oran;
  };
  olcu();
  const olcek = w < 700 ? OLCEK_MOBIL : 1;
  const katman = fx.filter((t) => TURLER[t]).map((tur) => {
    const T = TURLER[tur];
    const n = Math.max(2, Math.round(SAYI[tur] * olcek / (fx.length > 1 ? 1.4 : 1)));
    return { T, ler: Array.from({ length: n }, () => T.dogur({}, w, h, true, renk)) };
  });
  const fisek = fx.includes('havaifisek') ? havaiFisek(renk) : null;

  const dongu = (t) => {
    const dt = Math.min(MAX_DT, son ? (t - son) / 16.67 : 1); son = t;
    c.setTransform(oran, 0, 0, oran, 0, 0);
    c.clearRect(0, 0, w, h);
    for (const { T, ler } of katman) {
      for (const p of ler) {
        T.ilerle(p, dt);
        const disarda = T.bitti ? T.bitti(p) : p.y > h + 30;
        if (disarda) T.dogur(p, w, h, false, renk);
        c.save(); T.ciz(c, p); c.restore();
      }
    }
    if (fisek) { fisek.ilerle(dt, w, h); fisek.ciz(c); }
    kare = requestAnimationFrame(dongu);
  };
  const basla = () => { if (!kare) { son = 0; kare = requestAnimationFrame(dongu); } };
  const dur = () => { cancelAnimationFrame(kare); kare = 0; };
  window.addEventListener('resize', olcu);
  document.addEventListener('visibilitychange', () => (document.hidden ? dur() : basla()));
  basla();
  return { kaldir: () => { dur(); window.removeEventListener('resize', olcu); cv.remove(); } };
}

function seritKur(durum, gunAnahtar) {
  if (!durum.olaylar.length) return;
  const kapaAnahtar = `atm-serit-${gunAnahtar}`;
  try { if (localStorage.getItem(kapaAnahtar)) return; } catch { /* yok say */ }
  const bar = document.createElement('div');
  bar.className = 'atm-bar';
  bar.dataset.tema = durum.olaylar[0].tema;
  bar.setAttribute('role', 'note');
  const satirlar = durum.olaylar.slice(0, 2).map((o) => `<span class="atm-satir"><span class="atm-em" aria-hidden="true">${rozetHtml(o.rozet)}</span>${o.metin}</span>`).join('');
  bar.innerHTML = `<div class="wrap atm-in"><div class="atm-yazi">${satirlar}</div><button type="button" class="atm-x" aria-label="Kapat" title="Bugün için gizle">✕</button></div>`;
  bar.querySelector('.atm-x').addEventListener('click', () => {
    bar.remove();
    try { localStorage.setItem(kapaAnahtar, '1'); } catch { /* yok say */ }
  });
  document.querySelector('header.top')?.after(bar);
}

function rozetKur(durum) {
  const logo = document.querySelector('.top .logo');
  if (!logo || !durum.olaylar.length) return;
  const r = document.createElement('span');
  r.className = 'atm-rozet'; r.setAttribute('aria-hidden', 'true');
  r.innerHTML = rozetHtml(durum.olaylar[0].rozet);
  logo.append(r);
}

// Alt bilgiye efekt aç/kapat bağlantısı
function anahtarKur(yenile) {
  const yer = document.querySelector('.foot-links');
  if (!yer) return;
  const a = document.createElement('a');
  a.href = '#'; a.className = 'atm-anahtar';
  const yaz = () => { a.textContent = efektAcik() ? '❄️ Mevsim efektleri: açık' : '❄️ Mevsim efektleri: kapalı'; };
  yaz();
  a.addEventListener('click', (e) => {
    e.preventDefault();
    try { localStorage.setItem(KAPALI_ANAHTAR, efektAcik() ? 'kapali' : 'acik'); } catch { /* yok say */ }
    yaz(); yenile();
  });
  yer.append(a);
}

export function initAtmosfer() {
  const secim = new URLSearchParams(location.search).get('atm');
  const d = tarihBul(secim);
  const durum = bugun(d);
  const gunAnahtar = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  document.documentElement.dataset.atm = durum.tema;
  document.documentElement.dataset.mevsim = durum.mevsim;
  rozetKur(durum);
  seritKur(durum, gunAnahtar);

  const hareketAz = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let aktif = null;
  const yenile = () => {
    aktif?.kaldir(); aktif = null;
    if (efektAcik() && !hareketAz && durum.fx.length) aktif = sahne(durum.fx, durum.renk);
  };
  anahtarKur(yenile);
  yenile();
}

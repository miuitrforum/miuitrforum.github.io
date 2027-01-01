// Mevsim ve özel gün atmosferi: ekrana hafif efekt, başlığa ince şerit, üstte iOS tarzı duyuru kartı.
// Deneme için adrese ?atm=cumhuriyet, ?atm=kis ya da ?atm=2027-10-29 eklenebilir.
import { bugun, OLAYLAR } from './takvim.js';
import { bayrakDalgalandir } from './dalga.js';

const KAPALI_ANAHTAR = 'atm-efekt';
const MAX_DT = 3; // sekme geri gelince tek karede uçup gitmesinler
const OLCEK_MOBIL = 0.55;
const TAM_TUR = Math.PI * 2;

// Efekt başına tane sayısı (masaüstü). Az ve seçkin: içerik her zaman önde.
const SAYI = { kar: 95, kristal: 12, cicek: 18, yaprak: 14, atesbocegi: 22, gelincik: 16, konfeti: 46, balon: 9, kalp: 12, kandil: 22, yarasa: 5, kor: 18 };
const MEVSIM_TARIH = { kis: '01-15', ilkbahar: '04-10', yaz: '07-05', sonbahar: '10-15' };

const rnd = (a, b) => a + Math.random() * (b - a);
const sec = (arr) => arr[(Math.random() * arr.length) | 0];
const karanlik = () => document.documentElement.dataset.theme !== 'light';

// Rüzgâr: yavaşça yön değiştirir, arada kısa sert esintiler gelir (kar ve kristaller savrulur)
let ruzgar = 0;
const ruzgarHesapla = (t) => { ruzgar = Math.sin(t * 0.00023) * 0.55 + Math.max(0, Math.sin(t * 0.0009)) ** 8 * 1.8; };
// Yana savrulan tane ekranın öbür kenarından geri girer
const yanSar = (p) => { if (p.x > p.w + 12) p.x = -12; else if (p.x < -12) p.x = p.w + 12; };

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

// ---- Çizimler ----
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
  c.strokeStyle = 'rgba(60,20,0,.3)'; c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s * 1.2); c.stroke();
}

function balonCiz(c, s, renk) {
  c.strokeStyle = karanlik() ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.2)'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(0, s * 1.2); c.quadraticCurveTo(s * 0.3, s * 2.2, 0, s * 3.2); c.stroke();
  const g = c.createRadialGradient(-s * 0.3, -s * 0.4, s * 0.1, 0, 0, s * 1.2);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.25, renk); g.addColorStop(1, renk);
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, 0, s * 0.85, s * 1.1, 0, 0, TAM_TUR); c.fill();
  c.fillStyle = renk;
  c.beginPath(); c.moveTo(-s * 0.13, s * 1.2); c.lineTo(s * 0.13, s * 1.2); c.lineTo(0, s * 1.06); c.fill();
}

// Yarasa silüeti: kanat çırpışı k (0..1) ile kanatlar yukarı aşağı iner
function yarasaCiz(c, s, k) {
  const kanat = (k - 0.5) * s * 0.9;
  c.beginPath();
  c.moveTo(0, -s * 0.12);
  c.quadraticCurveTo(s * 0.35, -s * 0.2 - kanat, s, -kanat * 1.2);
  c.quadraticCurveTo(s * 0.82, s * 0.12 - kanat * 0.6, s * 0.66, s * 0.06 - kanat * 0.5);
  c.quadraticCurveTo(s * 0.55, s * 0.22 - kanat * 0.4, s * 0.38, s * 0.12 - kanat * 0.3);
  c.quadraticCurveTo(s * 0.22, s * 0.26, 0, s * 0.2);
  c.quadraticCurveTo(-s * 0.22, s * 0.26, -s * 0.38, s * 0.12 - kanat * 0.3);
  c.quadraticCurveTo(-s * 0.55, s * 0.22 - kanat * 0.4, -s * 0.66, s * 0.06 - kanat * 0.5);
  c.quadraticCurveTo(-s * 0.82, s * 0.12 - kanat * 0.6, -s, -kanat * 1.2);
  c.quadraticCurveTo(-s * 0.35, -s * 0.2 - kanat, 0, -s * 0.12);
  c.fill();
  c.beginPath(); c.moveTo(-s * 0.1, -s * 0.1); c.lineTo(-s * 0.06, -s * 0.24); c.lineTo(0, -s * 0.12); c.lineTo(s * 0.06, -s * 0.24); c.lineTo(s * 0.1, -s * 0.1); c.fill();
}

function parilti(c, x, y, r, renk, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${renk},${a})`); g.addColorStop(0.35, `rgba(${renk},${a * 0.45})`); g.addColorStop(1, `rgba(${renk},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAM_TUR); c.fill();
}

// ---- Tanecikler: her tür kendi doğuşunu, hareketini ve çizimini bilir ----
const TURLER = {
  kar: {
    // z derinlik: uzaktakiler küçük, soluk ve yavaş; yakındakiler büyük ve yumuşak kenarlı
    dogur: (p, w, h, ilk) => { const z = Math.random() ** 1.6; return Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -10, w, z, r: 0.8 + z * 3.2, vy: 0.3 + z * 0.9, ph: rnd(0, 7), a: 0.35 + z * 0.55 }); },
    ilerle: (p, dt) => { p.ph += 0.01 * dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * (0.2 + p.z * 0.4) + ruzgar * (0.3 + p.z)) * dt; yanSar(p); },
    ciz: (c, p) => {
      const renk = karanlik() ? '255,255,255' : '118,150,192';
      if (p.r > 2.4) parilti(c, p.x, p.y, p.r * 1.6, renk, p.a);
      else { c.globalAlpha = p.a; c.fillStyle = `rgb(${renk})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAM_TUR); c.fill(); }
    },
  },
  // Yakından geçen, yavaşça dönen altı kollu kar kristali
  kristal: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -16, w, s: rnd(4.5, 8.5), vy: rnd(0.55, 1.05), rot: rnd(0, 7), vr: rnd(-0.012, 0.012), ph: rnd(0, 7), a: rnd(0.55, 0.85) }),
    ilerle: (p, dt) => { p.ph += 0.012 * dt; p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 0.5 + ruzgar * 1.2) * dt; p.rot += p.vr * dt; yanSar(p); },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = p.a;
      c.strokeStyle = karanlik() ? '#ffffff' : '#7a9dc8'; c.lineWidth = 1.1; c.lineCap = 'round';
      const s = p.s;
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3, ca = Math.cos(a), sa = Math.sin(a);
        c.moveTo(0, 0); c.lineTo(ca * s, sa * s);
        for (const k of [0.45, 0.72]) {
          const bx = ca * s * k, by = sa * s * k, l = s * (k === 0.45 ? 0.32 : 0.22);
          c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + 0.7) * l, by + Math.sin(a + 0.7) * l);
          c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - 0.7) * l, by + Math.sin(a - 0.7) * l);
        }
      }
      c.stroke();
    },
  },
  cicek: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -12, s: rnd(4, 6.5), vy: rnd(0.45, 0.9), vx: rnd(0.2, 0.7), rot: rnd(0, 7), vr: rnd(-0.025, 0.025), ph: rnd(0, 7), renk: sec(['#ffc2d1', '#ffd3de', '#ffb0c4', '#fff1f5']) }),
    ilerle: (p, dt) => { p.ph += 0.025 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.5) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.ph)) * 0.7 + 0.3); c.globalAlpha = 0.8; c.fillStyle = p.renk;
      c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * 0.9, p.s, 0); c.quadraticCurveTo(0, p.s * 0.6, -p.s, 0); c.fill();
    },
  },
  gelincik: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -14, s: rnd(5, 8), vy: rnd(0.4, 0.8), vx: rnd(-0.25, 0.25), rot: rnd(0, 7), vr: rnd(-0.02, 0.02), ph: rnd(0, 7), renk: sec(['#d7141a', '#e3262d', '#b80d12']) }),
    ilerle: (p, dt) => { p.ph += 0.022 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.45) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.ph)) * 0.6 + 0.4); c.globalAlpha = 0.88;
      for (let i = 0; i < 4; i++) { c.fillStyle = p.renk; c.beginPath(); c.ellipse(Math.cos(i * 1.57) * p.s * 0.45, Math.sin(i * 1.57) * p.s * 0.45, p.s * 0.62, p.s * 0.5, i * 1.57, 0, TAM_TUR); c.fill(); }
      c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 0, p.s * 0.24, 0, TAM_TUR); c.fill();
    },
  },
  yaprak: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : -16, s: rnd(6, 10), vy: rnd(0.45, 1), vx: rnd(-0.3, 0.5), rot: rnd(0, 7), vr: rnd(-0.03, 0.03), ph: rnd(0, 7), renk: sec(['#e0661b', '#c2410c', '#f59e0b', '#a3361a', '#d97706', '#b45309']) }),
    ilerle: (p, dt) => { p.ph += 0.018 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.8) * dt; p.rot += (p.vr + Math.cos(p.ph) * 0.008) * dt; },
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(p.rot); c.scale(Math.cos(p.ph * 1.3) * 0.5 + 0.6, 1); c.globalAlpha = 0.82; c.fillStyle = p.renk; yaprakCiz(c, p.s); },
  },
  atesbocegi: {
    dogur: (p, w, h) => Object.assign(p, { x: rnd(0, w), y: rnd(h * 0.2, h), r: rnd(1.5, 2.8), vx: rnd(-0.25, 0.25), vy: rnd(-0.3, -0.05), ph: rnd(0, 7), omur: rnd(400, 900) }),
    ilerle: (p, dt) => { p.ph += 0.035 * dt; p.x += (p.vx + Math.sin(p.ph * 0.5) * 0.2) * dt; p.y += p.vy * dt; p.omur -= dt; },
    bitti: (p) => p.omur <= 0 || p.y < -10,
    ciz: (c, p) => parilti(c, p.x, p.y, p.r * 5, karanlik() ? '220,255,130' : '255,175,30', (Math.sin(p.ph) * 0.5 + 0.5) * (karanlik() ? 0.85 : 0.5)),
  },
  kandil: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 10, r: rnd(1.5, 3.2), vy: rnd(-0.45, -0.12), ph: rnd(0, 7), renk: sec(['255,206,84', '255,184,70', '255,236,170']) }),
    ilerle: (p, dt) => { p.ph += 0.025 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph * 0.6) * 0.18 * dt; },
    bitti: (p) => p.y < -20,
    ciz: (c, p) => parilti(c, p.x, p.y, p.r * 6, p.renk, (Math.sin(p.ph) * 0.3 + 0.7) * (karanlik() ? 0.8 : 0.55)),
  },
  kor: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 10, r: rnd(1.2, 2.6), vy: rnd(-0.5, -0.15), ph: rnd(0, 7), renk: sec(['255,122,0', '255,160,40', '170,90,255']) }),
    ilerle: (p, dt) => { p.ph += 0.03 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph * 0.7) * 0.22 * dt; },
    bitti: (p) => p.y < -20,
    ciz: (c, p) => parilti(c, p.x, p.y, p.r * 5, p.renk, (Math.sin(p.ph) * 0.3 + 0.6) * (karanlik() ? 0.8 : 0.5)),
  },
  konfeti: {
    dogur: (p, w, h, ilk, renk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(-h, h) : -10, w: rnd(5, 8), h: rnd(2.5, 4), vy: rnd(0.9, 1.9), vx: rnd(-0.4, 0.4), rot: rnd(0, 7), vr: rnd(-0.1, 0.1), ph: rnd(0, 7), renk: sec(renk || ['#ff6b6b', '#ffd166', '#7ad7ff', '#8ef0b0', '#c3a6ff']) }),
    ilerle: (p, dt) => { p.ph += 0.07 * dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 0.45) * dt; p.rot += p.vr * dt; },
    ciz: (c, p) => {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.ph)); c.globalAlpha = 0.88;
      c.fillStyle = p.renk === '#ffffff' && !karanlik() ? '#d9dde5' : p.renk;
      c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    },
  },
  balon: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 40, s: rnd(12, 18), vy: rnd(-0.9, -0.45), ph: rnd(0, 7), renk: sec(['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#007aff', '#af52de', '#ff2d55']) }),
    ilerle: (p, dt) => { p.ph += 0.018 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 0.35 * dt; },
    bitti: (p) => p.y < -80,
    ciz: (c, p) => { c.translate(p.x, p.y); c.rotate(Math.sin(p.ph) * 0.07); c.globalAlpha = 0.85; balonCiz(c, p.s, p.renk); },
  },
  kalp: {
    dogur: (p, w, h, ilk) => Object.assign(p, { x: rnd(0, w), y: ilk ? rnd(0, h) : h + 20, s: rnd(6, 11), vy: rnd(-0.7, -0.3), ph: rnd(0, 7), renk: sec(['#ff375f', '#ff6482', '#ff2d55', '#ff8fa6']) }),
    ilerle: (p, dt) => { p.ph += 0.025 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 0.45 * dt; },
    bitti: (p) => p.y < -30,
    ciz: (c, p) => { c.translate(p.x, p.y); c.globalAlpha = 0.7; c.fillStyle = p.renk; kalpCiz(c, p.s); },
  },
  yarasa: {
    dogur: (p, w, h, ilk) => { const sol = Math.random() < 0.5; return Object.assign(p, { x: ilk ? rnd(0, w) : (sol ? -40 : w + 40), y: rnd(h * 0.1, h * 0.55), s: rnd(12, 20), vx: (sol ? 1 : -1) * rnd(1, 1.9), ph: rnd(0, 7), w }); },
    ilerle: (p, dt) => { p.ph += 0.045 * dt; p.x += p.vx * dt; p.y += Math.sin(p.ph) * 0.6 * dt; },
    bitti: (p) => p.x < -60 || p.x > p.w + 60,
    ciz: (c, p) => { c.translate(p.x, p.y); c.globalAlpha = 0.85; c.fillStyle = karanlik() ? '#0b0712' : '#2a1840'; yarasaCiz(c, p.s, Math.sin(p.ph * 5) * 0.5 + 0.5); },
  },
};

// Havai fişek ayrı çalışır: roket yükselir, tepede patlar, kıvılcımlar yerçekimiyle süzülür.
function havaiFisek(renkler) {
  const roketler = [], kiv = [];
  let bekle = 30;
  const renk = renkler || ['#ff6b6b', '#ffd166', '#7ad7ff', '#c3a6ff', '#8ef0b0', '#ffffff'];
  return {
    ilerle(dt, w, h) {
      bekle -= dt;
      if (bekle <= 0 && roketler.length < 2) {
        roketler.push({ x: rnd(w * 0.15, w * 0.85), y: h, vy: -rnd(7, 9.5), hedef: rnd(h * 0.12, h * 0.4), renk: sec(renk), iz: [] });
        bekle = rnd(90, 170);
      }
      for (let i = roketler.length - 1; i >= 0; i--) {
        const r = roketler[i];
        r.iz.push([r.x, r.y]); if (r.iz.length > 8) r.iz.shift();
        r.y += r.vy * dt; r.vy *= 0.985;
        if (r.y <= r.hedef || r.vy > -1.5) {
          const n = 56, hiz = rnd(2, 3.2), ikinci = sec(renk);
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAM_TUR, v = hiz * rnd(0.75, 1);
            kiv.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, omur: rnd(55, 85), top: 85, renk: k % 3 ? r.renk : ikinci });
          }
          roketler.splice(i, 1);
        }
      }
      for (let i = kiv.length - 1; i >= 0; i--) {
        const k = kiv[i];
        k.px = k.x; k.py = k.y;
        k.vx *= 0.972; k.vy = k.vy * 0.972 + 0.04 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.omur -= dt;
        if (k.omur <= 0) kiv.splice(i, 1);
      }
    },
    ciz(c) {
      c.globalCompositeOperation = karanlik() ? 'lighter' : 'source-over';
      c.lineCap = 'round';
      for (const r of roketler) {
        for (let i = 1; i < r.iz.length; i++) {
          c.globalAlpha = i / r.iz.length; c.strokeStyle = r.renk; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(r.iz[i - 1][0], r.iz[i - 1][1]); c.lineTo(r.iz[i][0], r.iz[i][1]); c.stroke();
        }
      }
      for (const k of kiv) {
        c.globalAlpha = Math.max(0, k.omur / k.top) ** 1.3;
        c.strokeStyle = k.renk === '#ffffff' && !karanlik() ? '#f5c542' : k.renk;
        c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(k.px, k.py); c.lineTo(k.x, k.y); c.stroke();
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
    const n = Math.max(2, Math.round(SAYI[tur] * olcek / (fx.length > 2 ? 1.3 : 1)));
    return { T, ler: Array.from({ length: n }, () => T.dogur({}, w, h, true, renk)) };
  });
  const fisek = fx.includes('havaifisek') ? havaiFisek(renk) : null;

  const dongu = (t) => {
    const dt = Math.min(MAX_DT, son ? (t - son) / 16.67 : 1); son = t;
    ruzgarHesapla(t);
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
    if (fisek) { c.save(); fisek.ilerle(dt, w, h); fisek.ciz(c); c.restore(); }
    kare = requestAnimationFrame(dongu);
  };
  const basla = () => { if (!kare) { son = 0; kare = requestAnimationFrame(dongu); } };
  const dur = () => { cancelAnimationFrame(kare); kare = 0; };
  const gorunurluk = () => (document.hidden ? dur() : basla());
  window.addEventListener('resize', olcu);
  document.addEventListener('visibilitychange', gorunurluk);
  basla();
  return { kaldir: () => { dur(); window.removeEventListener('resize', olcu); document.removeEventListener('visibilitychange', gorunurluk); cv.remove(); } };
}

// iOS tarzı duyuru kartı. Bayraklı günlerde iki yanda direğinde dalgalanan bayrak, ortada yazı.
function kartKur(durum, gunAnahtar, hareket) {
  if (!durum.olaylar.length) return;
  const kapaAnahtar = `atm-serit-${gunAnahtar}`;
  try { if (localStorage.getItem(kapaAnahtar)) return; } catch { /* yok say */ }
  const o = durum.olaylar[0];
  const ek = durum.olaylar[1];
  const bar = document.createElement('div');
  bar.className = 'atm-bar';
  bar.dataset.tema = o.tema;
  bar.setAttribute('role', 'note');
  const bayrak = '<canvas class="atm-dalga" aria-hidden="true"></canvas>';
  const sol = o.bayrak ? bayrak : `<span class="atm-ikon" aria-hidden="true">${o.ikon || ''}</span>`;
  bar.innerHTML = `<div class="wrap"><div class="atm-kart${o.bayrak ? ' bayrakli' : ''}">
    ${sol}
    <div class="atm-yazi"><strong>${o.baslikMetin}</strong><span>${o.metin}</span>${ek ? `<em>${ek.baslikMetin}</em>` : ''}</div>
    ${o.bayrak ? bayrak : ''}
    <button type="button" class="atm-x" aria-label="Kapat" title="Bugün için gizle"><svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button>
  </div></div>`;
  bar.querySelector('.atm-x').addEventListener('click', () => {
    bar.classList.add('gidiyor');
    setTimeout(() => bar.remove(), 260);
    try { localStorage.setItem(kapaAnahtar, '1'); } catch { /* yok say */ }
  });
  document.querySelector('header.top')?.after(bar);
  bar.querySelectorAll('.atm-dalga').forEach((cv, i) => bayrakDalgalandir(cv, { ayna: i === 1, yarim: o.bayrak === 'yarim', hareket }));
}

// Logo köşesinde küçük rozet: yalnız eğlence ve dini günlerde, bayraklı günlerde yok
function rozetKur(durum) {
  const o = durum.olaylar[0];
  const logo = document.querySelector('.top .logo');
  if (!logo || !o?.ikon || o.bayrak) return;
  const r = document.createElement('span');
  r.className = 'atm-rozet'; r.setAttribute('aria-hidden', 'true');
  r.textContent = o.ikon;
  logo.append(r);
}

// Kışın başlığın alt kenarında çatıdaki gibi birikmiş kar ve küçük buz sarkıtları (sabit, hareketsiz)
function karCatisi(durum) {
  const bas = document.querySelector('header.top');
  if (!bas || durum.mevsim !== 'kis' || durum.tema === 'anma') return;
  const G = 1000;
  let yol = `M0 0 H${G} V6`;
  for (let x = G; x > 0;) {
    const adim = rnd(18, 42), y = rnd(5, 10);
    yol += ` Q${(x - adim / 2).toFixed(1)} ${(y + rnd(2, 5)).toFixed(1)} ${Math.max(0, x - adim).toFixed(1)} ${rnd(4, 7).toFixed(1)}`;
    x -= adim;
  }
  yol += ' Z';
  let sarkit = '';
  for (let i = 0; i < 18; i++) {
    const x = rnd(10, G - 10), u = rnd(6, 15), g = rnd(2.2, 3.6);
    sarkit += `<path d="M${(x - g).toFixed(1)} 6 L${x.toFixed(1)} ${(6 + u).toFixed(1)} L${(x + g).toFixed(1)} 6 Z"/>`;
  }
  const el = document.createElement('div');
  el.className = 'atm-kar-cati'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 ${G} 22" preserveAspectRatio="none"><defs>
    <linearGradient id="atmKar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e4eef9"/></linearGradient>
    <linearGradient id="atmBuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4faff" stop-opacity=".95"/><stop offset="1" stop-color="#bfe0ff" stop-opacity=".35"/></linearGradient></defs>
    <g fill="url(#atmBuz)">${sarkit}</g><path fill="url(#atmKar)" d="${yol}"/></svg>`;
  bas.append(el);
}

// Alt bilgiye efekt aç/kapat bağlantısı
function anahtarKur(yenile) {
  const yer = document.querySelector('.foot-links');
  if (!yer) return;
  const a = document.createElement('a');
  a.href = '#'; a.className = 'atm-anahtar';
  const yaz = () => { a.textContent = efektAcik() ? 'Mevsim efektleri: açık' : 'Mevsim efektleri: kapalı'; };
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
  const hareketAz = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.dataset.atm = durum.tema;
  document.documentElement.dataset.mevsim = durum.mevsim;
  rozetKur(durum);
  karCatisi(durum);
  kartKur(durum, gunAnahtar, !hareketAz);

  let aktif = null;
  const yenile = () => {
    aktif?.kaldir(); aktif = null;
    if (efektAcik() && !hareketAz && durum.fx.length) aktif = sahne(durum.fx, durum.renk);
  };
  anahtarKur(yenile);
  yenile();
}

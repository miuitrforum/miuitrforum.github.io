// Direğinde dalgalanan Türk bayrağı. Bayrak hiçbir zaman düşmez, uçmaz; yalnız direğinde dalgalanır.
// Sağdaki bayrak aynalanır: ay-yıldız her iki tarafta da direğe (gönder tarafına) yakın kalır.

const CSS_W = 72, CSS_H = 66;
const POLE_X = 4, POLE_W = 3;
const FW = 56, FH = FW / 1.5; // resmi oran 3:2
const TOP_TAM = 8, TOP_YARIM = 24; // yarıya indirilmiş bayrak (10 Kasım)
const GENLIK = 2.4, DALGA = 0.1, HIZ = 0.0035;

// Bayrak Kanunu ölçüleri (G = yükseklik): ay dış merkezi 1/2 G, dış çap 1/2 G, iç merkez 1/16 G ileride,
// iç çap 0,4 G, yıldızın gönder ucu iç merkezden 1/6 G ötede, yıldız çevre çapı 1/4 G.
function bayrakResmi(oran) {
  const c = document.createElement('canvas');
  c.width = Math.round(FW * oran); c.height = Math.round(FH * oran);
  const x = c.getContext('2d');
  const g = c.height;
  x.fillStyle = '#e30a17'; x.fillRect(0, 0, c.width, g);
  x.fillStyle = '#fff';
  x.beginPath(); x.arc(g * 0.5, g / 2, g * 0.25, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#e30a17';
  x.beginPath(); x.arc(g * 0.5625, g / 2, g * 0.2, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff';
  const sx = g * (0.5625 + 1 / 6 + 0.125), sy = g / 2, ro = g * 0.125, ri = ro * 0.382;
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? ri : ro, a = Math.PI + (i * Math.PI) / 5;
    x.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a));
  }
  x.closePath(); x.fill();
  return c;
}

function direk(c, ust) {
  const g = c.createLinearGradient(POLE_X, 0, POLE_X + POLE_W, 0);
  g.addColorStop(0, '#8a9099'); g.addColorStop(0.5, '#f2f4f6'); g.addColorStop(1, '#6f757d');
  c.fillStyle = g;
  c.fillRect(POLE_X, ust, POLE_W, CSS_H - ust);
  const t = c.createRadialGradient(POLE_X + 0.8, ust - 1.5, 0.3, POLE_X + 1.5, ust - 0.5, 3.2);
  t.addColorStop(0, '#fff6c8'); t.addColorStop(0.5, '#e0b03c'); t.addColorStop(1, '#9a6c12');
  c.fillStyle = t;
  c.beginPath(); c.arc(POLE_X + POLE_W / 2, ust - 0.5, 3, 0, Math.PI * 2); c.fill();
}

function kare(c, resim, oran, t, ayna, yarim) {
  c.setTransform(oran, 0, 0, oran, 0, 0);
  c.clearRect(0, 0, CSS_W, CSS_H);
  if (ayna) { c.translate(CSS_W, 0); c.scale(-1, 1); }
  direk(c, 3);
  const ust = yarim ? TOP_YARIM : TOP_TAM;
  const bas = POLE_X + POLE_W;
  const s = resim.width / FW;
  for (let x = 0; x < FW; x++) {
    const oranX = x / FW;
    const ph = t * HIZ - x * DALGA;
    const dy = Math.sin(ph) * GENLIK * (0.15 + oranX);
    c.drawImage(resim, x * s, 0, s, resim.height, bas + x, ust + dy, 1.5, FH);
  }
  // Kumaş kıvrımında ışık ve gölge: ikinci geçişte tam 1 piksellik dilimlerle (üst üste binip çizgi yapmasın)
  c.globalCompositeOperation = 'source-atop';
  for (let x = 0; x < FW; x++) {
    const oranX = x / FW;
    const ph = t * HIZ - x * DALGA;
    const isik = Math.cos(ph) * Math.min(1, oranX * 4);
    c.fillStyle = isik > 0 ? `rgba(255,255,255,${isik * 0.14})` : `rgba(0,0,0,${-isik * 0.2})`;
    c.fillRect(bas + x, 0, 1, CSS_H);
  }
  c.globalCompositeOperation = 'source-over';
}

// Bir tuvale dalgalanan bayrak bağlar; hareket kapalıysa tek kare çizer.
export function bayrakDalgalandir(cv, { ayna = false, yarim = false, hareket = true } = {}) {
  const oran = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = CSS_W * oran; cv.height = CSS_H * oran;
  const c = cv.getContext('2d');
  const resim = bayrakResmi(oran);
  const faz = ayna ? 900 : 0; // iki bayrak aynı anda aynı kıvrımı yapmasın
  if (!hareket) { kare(c, resim, oran, 1200 + faz, ayna, yarim); return; }
  const yavas = yarim ? 0.55 : 1; // yarıya inmiş bayrak daha ağır dalgalanır
  const dongu = (t) => {
    if (!cv.isConnected) return;
    if (!document.hidden) kare(c, resim, oran, t * yavas + faz, ayna, yarim);
    requestAnimationFrame(dongu);
  };
  requestAnimationFrame(dongu);
}

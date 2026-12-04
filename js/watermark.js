// Siteye yüklenen her fotoğrafa MIUITR Forum filigranı basar (tarayıcıda, canvas ile).
const WM_TEXT = 'MIUITR Forum';
const WM_MIN_SIDE = 48; // bundan küçük görsellere filigran basılmaz

/** Blob'u görüntüye çevirir */
function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Görsel okunamadı')); };
    img.src = url;
  });
}

const MASCOT_URL = new URL('../img/wm-mascot.png', import.meta.url).href;
let mascot = null;
/** Maskot görselini bir kez yükler; yüklenemezse null döner (filigran yine yazıyla basılır) */
async function getMascot() {
  if (mascot !== null) return mascot || null;
  try {
    const blob = await (await fetch(MASCOT_URL)).blob();
    mascot = await loadImage(blob);
  } catch { mascot = false; }
  return mascot || null;
}

/** Sağ alt köşeye yarı saydam kapsül içinde maskot + kırmızı-turuncu "MIUITR Forum" yazısı çizer */
function drawMark(ctx, w, h, logo) {
  const fs = Math.max(10, Math.round(Math.min(w, h) * 0.045));
  const font = `800 ${fs}px "Segoe UI", Arial, sans-serif`;
  ctx.font = font;
  const tw = ctx.measureText(WM_TEXT).width;
  const pillH = Math.round(fs * 1.9);
  const icon = logo ? pillH - Math.round(fs * 0.4) : 0;
  const gap = Math.round(fs * 0.45);
  const padX = Math.round(fs * 0.55);
  const pillW = Math.round((logo ? icon + gap : 0) + tw + padX * 2);
  const margin = Math.round(fs * 0.8);
  const px = w - margin - pillW;
  const py = h - margin - pillH;

  ctx.save();
  // Kapsül
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = 'rgba(12,12,16,.62)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pillW, pillH, pillH / 2); else ctx.rect(px, py, pillW, pillH);
  ctx.fill();
  ctx.lineWidth = Math.max(1, fs * 0.07);
  ctx.strokeStyle = 'rgba(255,105,0,.75)';
  ctx.stroke();
  ctx.globalAlpha = 0.95;

  // Maskot
  let tx = px + padX;
  if (logo) {
    const iy = py + (pillH - icon) / 2;
    ctx.drawImage(logo, px + Math.round(fs * 0.2), iy, icon, icon);
    tx = px + Math.round(fs * 0.2) + icon + gap;
  }

  // Yazı: kırmızıdan turuncuya
  ctx.font = font;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  tg.addColorStop(0, '#ff2a2a'); tg.addColorStop(1, '#ff8a00');
  ctx.fillStyle = tg;
  ctx.fillText(WM_TEXT, tx, py + pillH / 2 + 1);
  ctx.restore();
}

/**
 * Görsele filigran ekler, yeni bir Blob döndürür.
 * GIF (animasyon bozulmasın) ve okunamayan dosyalar olduğu gibi geri döner.
 * @param {Blob} blob
 * @returns {Promise<Blob>}
 */
export async function watermark(blob) {
  if (!blob?.type?.startsWith('image/') || blob.type === 'image/gif') return blob;
  try {
    const img = await loadImage(blob);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (Math.min(w, h) < WM_MIN_SIDE) return blob;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    drawMark(ctx, w, h, await getMascot());
    const type = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg';
    const out = await new Promise((r) => c.toBlob(r, type, 0.9));
    return out || blob;
  } catch (e) {
    console.warn('Filigran eklenemedi:', e);
    return blob;
  }
}

// ---------- Konu görselleri: küçült + sıkıştır + filigran ----------
const POST_MAX_SIDE = 1600;          // en uzun kenar (px); konu içinde net, dosya küçük
const POST_QUALITY = [0.8, 0.7, 0.6]; // hedef boyuta inene kadar sırayla denenir
const POST_TARGET_BYTES = 450 * 1024;
const RAW_MAX_BYTES = 20 * 1024 * 1024;
export const GIF_MAX_BYTES = 2 * 1024 * 1024;

const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

/**
 * Konuya eklenecek görseli hazırlar: en uzun kenarı 1600px'e indirir, filigran basar,
 * WebP (desteklenmezse JPEG) olarak hedef boyutun altına sıkıştırır.
 * GIF'ler animasyon bozulmasın diye olduğu gibi (en fazla 2 MB) kabul edilir.
 * @param {File} file
 * @returns {Promise<Blob>}
 */
export async function preparePostImage(file) {
  if (!/^image\//.test(file?.type || '')) throw new Error('Yalnızca resim dosyası yüklenebilir.');
  if (file.type === 'image/gif') {
    if (file.size > GIF_MAX_BYTES) throw new Error('GIF en fazla 2 MB olabilir.');
    return file;
  }
  if (file.size > RAW_MAX_BYTES) throw new Error('Resim 20 MB\'tan küçük olmalı.');
  const img = await loadImage(file);
  const scale = Math.min(1, POST_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  if (Math.min(w, h) >= WM_MIN_SIDE) drawMark(ctx, w, h, await getMascot());
  let out = null;
  for (const q of POST_QUALITY) {
    out = await toBlob(c, 'image/webp', q);
    if (!out || out.type !== 'image/webp') out = await toBlob(c, 'image/jpeg', q);
    if (out && out.size <= POST_TARGET_BYTES) break;
  }
  if (!out) throw new Error('Resim işlenemedi.');
  return out;
}

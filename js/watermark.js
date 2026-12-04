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

/** Sağ alt köşeye MF kutusu + kırmızı-turuncu "MIUITR Forum" yazısı çizer */
function drawMark(ctx, w, h) {
  const fs = Math.max(10, Math.round(Math.min(w, h) * 0.055));
  const pad = Math.round(fs * 0.7);
  ctx.font = `800 ${fs}px "Segoe UI", Arial, sans-serif`;
  const tw = ctx.measureText(WM_TEXT).width;
  const box = Math.round(fs * 1.35);
  const x = w - pad - tw;
  const y = h - pad - Math.round((box - fs) / 2);

  // MF kutusu
  const bx = x - box - Math.round(fs * 0.35);
  const by = h - pad - box;
  const g = ctx.createLinearGradient(bx, by, bx + box, by + box);
  g.addColorStop(0, '#ff6900'); g.addColorStop(1, '#e8141c');
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, box, box, box * 0.25); else ctx.rect(bx, by, box, box);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.round(box * 0.5)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('MF', bx + box / 2, by + box / 2 + 1);

  // Yazı: kırmızıdan turuncuya
  ctx.font = `800 ${fs}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const tg = ctx.createLinearGradient(x, 0, x + tw, 0);
  tg.addColorStop(0, '#e8141c'); tg.addColorStop(1, '#ff8a00');
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = Math.max(2, fs * 0.25);
  ctx.lineWidth = Math.max(1, fs * 0.08); ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.strokeText(WM_TEXT, x, y);
  ctx.fillStyle = tg;
  ctx.fillText(WM_TEXT, x, y);
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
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
    drawMark(ctx, w, h);
    const type = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg';
    const out = await new Promise((r) => c.toBlob(r, type, 0.9));
    return out || blob;
  } catch (e) {
    console.warn('Filigran eklenemedi:', e);
    return blob;
  }
}

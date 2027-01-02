// Bir yılın dini günlerini sitenin takviminden listeler (Diyanet ile karşılaştırmak için).
// Kullanım: node tools/dini_gunler.mjs 2028
import { OLAYLAR } from '../js/takvim.js';

const DINI = ['ramazan', 'regaip', 'mirac', 'berat', 'kadir', 'ramazanbayrami', 'kurbanbayrami', 'mevlid'];
const yil = Number(process.argv[2]) || new Date().getFullYear();
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const gunler = {};
for (let d = new Date(yil, 0, 1, 12); d.getFullYear() === yil; d.setDate(d.getDate() + 1)) {
  for (const o of OLAYLAR) {
    if (DINI.includes(o.id) && o.test(d)) (gunler[o.id] ||= []).push(iso(d));
  }
}
for (const id of DINI) {
  const g = gunler[id] || [];
  const ozet = g.length > 3 ? `${g[0]} … ${g[g.length - 1]} (${g.length} gün)` : g.join(', ') || '(bu yıl yok)';
  console.log(`${id.padEnd(15)} ${ozet}`);
}

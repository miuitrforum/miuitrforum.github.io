// Mevsim ve özel gün takvimi: bugün hangi atmosferin geleceğine karar verir.
// Dini günler tarayıcının Hicri takviminden (Ümmü'l-Kura) hesaplanır, her yıl kendiliğinden kayar.

const HICRI = (() => {
  try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }); } catch { return null; }
})();

// Diyanet düzeltmeleri: Ümmü'l-Kura bir Hicri ayı Diyanet'ten farklı başlatırsa buraya yazılır.
// bas/son: o Hicri ayın Diyanet'e göre ilk ve son günü (YYYY-AA-GG). gun: +1 = Diyanet ayı bir gün
// erken başlatıyor (hesap bir gün ileriden yapılır), -1 = bir gün geç başlatıyor.
// Farklı başlayan her ay ayrı satır ister; yoksa sınırda bir gün iki kez sayılır.
// Sonucu görmek için: node tools/dini_gunler.mjs <yıl>
// Her yıl Ocak'ta o yılın Diyanet dini günleriyle karşılaştırılır. Örnek:
// { bas: '2028-01-27', son: '2028-02-25', gun: 1 }
export const DIYANET_DUZELTME = [];

const yerel = (s) => { const [y, a, g] = s.split('-').map(Number); return new Date(y, a - 1, g); };
const DUZELTME = DIYANET_DUZELTME.map((k) => ({ bas: yerel(k.bas), son: yerel(k.son), gun: k.gun }));

function hicri(d) {
  if (!HICRI) return null;
  const gun = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const k = DUZELTME.find((x) => gun >= x.bas && gun <= x.son);
  const hesap = k ? new Date(gun.getFullYear(), gun.getMonth(), gun.getDate() + k.gun, 12) : d;
  const p = Object.fromEntries(HICRI.formatToParts(hesap).map((x) => [x.type, x.value]));
  return { ay: Number(p.month), gun: Number(p.day) };
}

const ekle = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ayGun = (d, ay, gun) => d.getMonth() + 1 === ay && d.getDate() === gun;
// Ayın n. pazarı (Anneler / Babalar Günü)
const nPazar = (d, ay, n) => d.getMonth() + 1 === ay && d.getDay() === 0 && Math.ceil(d.getDate() / 7) === n;
const h = (d, ay, gun) => { const x = hicri(d); return !!x && x.ay === ay && x.gun === gun; };
const hAralik = (d, ay, bas, son) => { const x = hicri(d); return !!x && x.ay === ay && x.gun >= bas && x.gun <= son; };

const KIRMIZI_BEYAZ = ['#e30a17', '#ffffff', '#e30a17', '#ffd6d9'];
const ALTIN = ['#f5c542', '#ffe08a', '#ffffff', '#2fbf71'];

// Sıra önemlidir: üstteki olay, aynı güne düşen alttakinden önce gelir.
// bayrak: 'tam' = iki yanda dalgalanan bayrak, 'yarim' = yarıya indirilmiş bayrak (yalnız 10 Kasım).
// fx boşsa o günün mevsim efekti sürer. Bayrak hiçbir zaman efekt olarak uçmaz, düşmez.
export const OLAYLAR = [
  { id: 'ataturk', tema: 'anma', bayrak: 'yarim', fx: [], test: (d) => ayGun(d, 11, 10),
    baslik: () => '10 Kasım', yazi: (y) => `Gazi Mustafa Kemal Atatürk'ü aramızdan ayrılışının ${y - 1938}. yılında saygı, minnet ve özlemle anıyoruz.` },
  { id: 'canakkale', tema: 'anma', bayrak: 'tam', fx: ['gelincik'], test: (d) => ayGun(d, 3, 18),
    baslik: (y) => `18 Mart Çanakkale Zaferi · ${y - 1915}. yıl`, yazi: () => 'Şehitlerimizi rahmet ve minnetle anıyoruz. Çanakkale geçilmez.' },
  { id: '15temmuz', tema: 'bayrak', bayrak: 'tam', fx: [], test: (d) => ayGun(d, 7, 15),
    baslik: () => '15 Temmuz Demokrasi ve Milli Birlik Günü', yazi: () => 'Aziz şehitlerimizi rahmetle, gazilerimizi minnetle anıyoruz.' },
  { id: 'cumhuriyet', tema: 'bayrak', bayrak: 'tam', fx: ['havaifisek'], renk: KIRMIZI_BEYAZ,
    test: (d) => ayGun(d, 10, 28) || ayGun(d, 10, 29),
    baslik: () => 'Cumhuriyet Bayramımız kutlu olsun', yazi: (y) => `Cumhuriyetimiz ${y - 1923} yaşında. Nice yıllara.` },
  { id: 'zafer', tema: 'bayrak', bayrak: 'tam', fx: ['konfeti'], renk: KIRMIZI_BEYAZ, test: (d) => ayGun(d, 8, 30),
    baslik: () => '30 Ağustos Zafer Bayramı kutlu olsun', yazi: (y) => `Büyük Zafer'in ${y - 1922}. yılında tüm kahramanlarımızı saygıyla anıyoruz.` },
  { id: 'taarruz', tema: 'bayrak', bayrak: 'tam', fx: [], test: (d) => ayGun(d, 8, 26),
    baslik: (y) => `Büyük Taarruz · ${y - 1922}. yıl`, yazi: () => 'Kurtuluşun ilk adımını atan kahramanlarımızı saygıyla anıyoruz.' },
  { id: '23nisan', tema: 'cocuk', bayrak: 'tam', fx: ['balon'], test: (d) => ayGun(d, 4, 23),
    baslik: () => '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı', yazi: (y) => `Türkiye Büyük Millet Meclisi ${y - 1920} yaşında. Bayramımız kutlu olsun.` },
  { id: '19mayis', tema: 'bayrak', bayrak: 'tam', fx: ['konfeti'], renk: KIRMIZI_BEYAZ, test: (d) => ayGun(d, 5, 19),
    baslik: () => '19 Mayıs Atatürk\'ü Anma, Gençlik ve Spor Bayramı', yazi: (y) => `Kurtuluş mücadelesinin ${y - 1919}. yılı kutlu olsun.` },
  { id: 'istiklal', tema: 'bayrak', bayrak: 'tam', fx: [], test: (d) => ayGun(d, 3, 12),
    baslik: (y) => `İstiklal Marşı'nın kabulü · ${y - 1921}. yıl`, yazi: () => 'Milli şairimiz Mehmet Akif Ersoy\'u rahmetle anıyoruz.' },
  { id: 'izmir', tema: 'bayrak', bayrak: 'tam', fx: [], test: (d) => ayGun(d, 9, 9),
    baslik: () => '9 Eylül İzmir\'in Kurtuluşu', yazi: (y) => `İzmir'in kurtuluşunun ${y - 1922}. yılı kutlu olsun.` },

  { id: 'ramazanbayrami', tema: 'bayram', ikon: '🌙', fx: ['kandil'], renk: ALTIN,
    test: (d) => hAralik(d, 10, 1, 3) || h(ekle(d, 1), 10, 1),
    baslik: (y, d) => (h(ekle(d, 1), 10, 1) ? 'Hayırlı arifeler' : 'Ramazan Bayramınız mübarek olsun'),
    yazi: (y, d) => (h(ekle(d, 1), 10, 1) ? 'Yarın Ramazan Bayramı.' : 'Sevdiklerinizle nice güzel bayramlara.') },
  { id: 'kurbanbayrami', tema: 'bayram', ikon: '🌙', fx: ['kandil'], renk: ALTIN,
    test: (d) => hAralik(d, 12, 9, 13),
    baslik: (y, d) => (h(d, 12, 9) ? 'Hayırlı arifeler' : 'Kurban Bayramınız mübarek olsun'),
    yazi: (y, d) => (h(d, 12, 9) ? 'Yarın Kurban Bayramı.' : 'Birlik ve beraberlik içinde nice bayramlara.') },
  { id: 'kadir', tema: 'kandil', ikon: '✨', fx: ['kandil'], test: (d) => h(d, 9, 26),
    baslik: () => 'Kadir Geceniz mübarek olsun', yazi: () => 'Bin aydan hayırlı gecenin bereketi üzerinize olsun.' },
  { id: 'mevlid', tema: 'kandil', ikon: '🕯️', fx: ['kandil'], test: (d) => h(d, 3, 11),
    baslik: () => 'Mevlid Kandiliniz mübarek olsun', yazi: () => 'Hayırlı ve huzurlu bir gece dileriz.' },
  { id: 'regaip', tema: 'kandil', ikon: '🕯️', fx: ['kandil'],
    test: (d) => { const x = hicri(ekle(d, 1)); return d.getDay() === 4 && !!x && x.ay === 7 && x.gun <= 7; },
    baslik: () => 'Regaip Kandiliniz mübarek olsun', yazi: () => 'Üç ayların ilk kandili hayırlara vesile olsun.' },
  { id: 'mirac', tema: 'kandil', ikon: '🕯️', fx: ['kandil'], test: (d) => h(d, 7, 26),
    baslik: () => 'Miraç Kandiliniz mübarek olsun', yazi: () => 'Hayırlı ve huzurlu bir gece dileriz.' },
  { id: 'berat', tema: 'kandil', ikon: '🕯️', fx: ['kandil'], test: (d) => h(d, 8, 14),
    baslik: () => 'Berat Kandiliniz mübarek olsun', yazi: () => 'Hayırlı ve huzurlu bir gece dileriz.' },
  { id: 'ramazan', tema: 'kandil', ikon: '🌙', fx: ['kandil'], test: (d) => hAralik(d, 9, 1, 30),
    baslik: () => 'Hayırlı Ramazanlar', yazi: () => 'Orucunuz ve ibadetleriniz kabul olsun.' },

  { id: 'yilbasi', tema: 'yilbasi', ikon: '🎄', fx: ['kar', 'kristal', 'havaifisek'], renk: ['#ff6b6b', '#ffd166', '#7ad7ff', '#c3a6ff', '#8ef0b0', '#ffffff'],
    test: (d) => (d.getMonth() === 11 && d.getDate() >= 25) || (d.getMonth() === 0 && d.getDate() <= 2),
    baslik: (y, d) => `Mutlu yıllar · ${d.getMonth() === 11 ? y + 1 : y}`, yazi: () => 'Yeni yıl herkese sağlık, huzur ve sorunsuz güncellemeler getirsin.' },
  { id: 'cadilar', tema: 'cadilar', ikon: '🎃', fx: ['yarasa', 'kor'], test: (d) => ayGun(d, 10, 30) || ayGun(d, 10, 31),
    baslik: () => 'Cadılar Bayramı', yazi: () => 'Bu gece forumda yarasalar dolaşıyor.' },
  { id: 'sevgililer', tema: 'kalp', ikon: '💕', fx: ['kalp'], test: (d) => ayGun(d, 2, 14),
    baslik: () => 'Sevgililer Günü kutlu olsun', yazi: () => 'Sevdiklerinizle güzel bir gün geçirmeniz dileğiyle.' },
  { id: 'kadinlar', tema: 'kalp', ikon: '💜', fx: [], test: (d) => ayGun(d, 3, 8),
    baslik: () => '8 Mart Dünya Kadınlar Günü', yazi: () => 'Tüm kadınların günü kutlu olsun.' },
  { id: 'anneler', tema: 'kalp', ikon: '💐', fx: ['kalp', 'cicek'], test: (d) => nPazar(d, 5, 2),
    baslik: () => 'Anneler Günü kutlu olsun', yazi: () => 'Tüm annelerimizin ellerinden öperiz.' },
  { id: 'babalar', tema: 'bayram', ikon: '👔', fx: [], test: (d) => nPazar(d, 6, 3),
    baslik: () => 'Babalar Günü kutlu olsun', yazi: () => 'Tüm babalarımızın ellerinden öperiz.' },
  { id: 'ogretmenler', tema: 'bayram', ikon: '📚', fx: [], test: (d) => ayGun(d, 11, 24),
    baslik: () => '24 Kasım Öğretmenler Günü', yazi: () => 'Bize bir harf öğreten herkese teşekkürler.' },
];

// Kış: Aralık-Şubat, İlkbahar: Mart-Mayıs, Yaz: Haziran-Ağustos, Sonbahar: Eylül-Kasım
export const MEVSIMLER = {
  kis: { ad: 'Kış', fx: ['kar', 'kristal'] },
  ilkbahar: { ad: 'İlkbahar', fx: ['cicek'] },
  yaz: { ad: 'Yaz', fx: ['atesbocegi'] },
  sonbahar: { ad: 'Sonbahar', fx: ['yaprak'] },
};

export function mevsim(d) {
  const ay = d.getMonth();
  if (ay === 11 || ay <= 1) return 'kis';
  if (ay <= 4) return 'ilkbahar';
  if (ay <= 7) return 'yaz';
  return 'sonbahar';
}

// Bugünün atmosferi: mevsim + o güne düşen özel günler (en önemlisi başta)
export function bugun(d = new Date()) {
  const y = d.getFullYear();
  const olaylar = OLAYLAR.filter((o) => o.test(d)).map((o) => ({ ...o, baslikMetin: o.baslik(y, d), metin: o.yazi(y, d) }));
  const ms = mevsim(d);
  const bas = olaylar.find((o) => o.fx.length);
  // 10 Kasım'da hiçbir hareketli efekt oynatılmaz
  const sessiz = olaylar.some((o) => o.id === 'ataturk');
  return {
    mevsim: ms,
    olaylar,
    tema: olaylar[0]?.tema || ms,
    fx: sessiz ? [] : (bas ? bas.fx : MEVSIMLER[ms].fx),
    renk: bas?.renk || null,
  };
}

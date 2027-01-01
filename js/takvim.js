// Mevsim ve özel gün takvimi: bugün hangi atmosferin geleceğine karar verir.
// Dini günler tarayıcının Hicri takviminden (Ümmü'l-Kura) hesaplanır, her yıl kendiliğinden kayar.

const HICRI = (() => {
  try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' }); } catch { return null; }
})();

function hicri(d) {
  if (!HICRI) return null;
  const p = Object.fromEntries(HICRI.formatToParts(d).map((x) => [x.type, x.value]));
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
// fx boşsa o günün mevsim efekti sürer; tema arayüzdeki şerit ve rozeti seçer.
export const OLAYLAR = [
  { id: 'ataturk', tema: 'anma', fx: [], rozet: '🖤', test: (d) => ayGun(d, 11, 10),
    yazi: () => 'Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk\'ü ve silah arkadaşlarını saygı, minnet ve özlemle anıyoruz.' },
  { id: 'canakkale', tema: 'anma', fx: ['gelincik'], rozet: '🌺', test: (d) => ayGun(d, 3, 18),
    yazi: (y) => `18 Mart Çanakkale Zaferi'nin ${y - 1915}. yılı. Şehitlerimizi rahmet ve minnetle anıyoruz. Çanakkale geçilmez!` },
  { id: '15temmuz', tema: 'bayrak', fx: ['bayrak'], rozet: 'bayrak', test: (d) => ayGun(d, 7, 15),
    yazi: () => '15 Temmuz Demokrasi ve Milli Birlik Günü. Aziz şehitlerimizi rahmetle, gazilerimizi minnetle anıyoruz.' },
  { id: 'cumhuriyet', tema: 'bayrak', fx: ['havaifisek', 'bayrak'], rozet: 'bayrak', renk: KIRMIZI_BEYAZ,
    test: (d) => ayGun(d, 10, 28) || ayGun(d, 10, 29),
    yazi: (y) => `29 Ekim Cumhuriyet Bayramımız kutlu olsun! Cumhuriyetimiz ${y - 1923} yaşında. 🎉` },
  { id: 'zafer', tema: 'bayrak', fx: ['konfeti', 'bayrak'], rozet: 'bayrak', renk: KIRMIZI_BEYAZ, test: (d) => ayGun(d, 8, 30),
    yazi: (y) => `30 Ağustos Zafer Bayramımız kutlu olsun! Büyük Zafer'in ${y - 1922}. yılı.` },
  { id: 'taarruz', tema: 'bayrak', fx: ['bayrak'], rozet: 'bayrak', test: (d) => ayGun(d, 8, 26),
    yazi: (y) => `Büyük Taarruz'un ${y - 1922}. yılı. Kurtuluşun ilk adımını atan kahramanlarımızı saygıyla anıyoruz.` },
  { id: '23nisan', tema: 'cocuk', fx: ['balon', 'bayrak'], rozet: '🎈', test: (d) => ayGun(d, 4, 23),
    yazi: (y) => `23 Nisan Ulusal Egemenlik ve Çocuk Bayramı kutlu olsun! TBMM ${y - 1920} yaşında. 🎈` },
  { id: '19mayis', tema: 'bayrak', fx: ['konfeti', 'bayrak'], rozet: 'bayrak', renk: KIRMIZI_BEYAZ, test: (d) => ayGun(d, 5, 19),
    yazi: (y) => `19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı kutlu olsun! Kurtuluş mücadelesinin ${y - 1919}. yılı.` },
  { id: 'istiklal', tema: 'bayrak', fx: ['bayrak'], rozet: 'bayrak', test: (d) => ayGun(d, 3, 12),
    yazi: (y) => `İstiklal Marşı'nın kabulünün ${y - 1921}. yılı. Milli şairimiz Mehmet Akif Ersoy'u rahmetle anıyoruz.` },
  { id: 'izmir', tema: 'bayrak', fx: ['bayrak'], rozet: 'bayrak', test: (d) => ayGun(d, 9, 9),
    yazi: (y) => `9 Eylül İzmir'in kurtuluşunun ${y - 1922}. yılı kutlu olsun!` },

  { id: 'ramazanbayrami', tema: 'bayram', fx: ['kandil', 'konfeti'], rozet: '🌙', renk: ALTIN,
    test: (d) => hAralik(d, 10, 1, 3) || h(ekle(d, 1), 10, 1),
    yazi: (y, d) => (h(ekle(d, 1), 10, 1) ? 'Yarın Ramazan Bayramı. Hayırlı arifeler! 🌙' : 'Ramazan Bayramınız mübarek olsun! Sevdiklerinizle nice güzel bayramlara. 🌙') },
  { id: 'kurbanbayrami', tema: 'bayram', fx: ['kandil', 'konfeti'], rozet: '🌙', renk: ALTIN,
    test: (d) => hAralik(d, 12, 9, 13),
    yazi: (y, d) => (h(d, 12, 9) ? 'Yarın Kurban Bayramı. Hayırlı arifeler! 🌙' : 'Kurban Bayramınız mübarek olsun! Birlik ve beraberlik içinde nice bayramlara. 🌙') },
  { id: 'kadir', tema: 'kandil', fx: ['kandil'], rozet: '✨', test: (d) => h(d, 9, 26),
    yazi: () => 'Kadir Geceniz mübarek olsun. ✨' },
  { id: 'mevlid', tema: 'kandil', fx: ['kandil'], rozet: '🕯️', test: (d) => h(d, 3, 11),
    yazi: () => 'Mevlid Kandiliniz mübarek olsun. 🕯️' },
  { id: 'regaip', tema: 'kandil', fx: ['kandil'], rozet: '🕯️',
    test: (d) => { const c = ekle(d, 1); const x = hicri(c); return d.getDay() === 4 && !!x && x.ay === 7 && x.gun <= 7; },
    yazi: () => 'Regaip Kandiliniz mübarek olsun. 🕯️' },
  { id: 'mirac', tema: 'kandil', fx: ['kandil'], rozet: '🕯️', test: (d) => h(d, 7, 26),
    yazi: () => 'Miraç Kandiliniz mübarek olsun. 🕯️' },
  { id: 'berat', tema: 'kandil', fx: ['kandil'], rozet: '🕯️', test: (d) => h(d, 8, 14),
    yazi: () => 'Berat Kandiliniz mübarek olsun. 🕯️' },
  { id: 'ramazan', tema: 'kandil', fx: ['kandil'], rozet: '🌙', test: (d) => hAralik(d, 9, 1, 30),
    yazi: () => 'Hayırlı Ramazanlar! Orucunuz, ibadetleriniz kabul olsun. 🌙' },

  { id: 'yilbasi', tema: 'yilbasi', fx: ['kar', 'havaifisek'], rozet: '🎄', renk: ['#ff5a5a', '#ffd54a', '#5ad1ff', '#b07cff', '#7dff9a', '#ffffff'],
    test: (d) => (d.getMonth() === 11 && d.getDate() >= 25) || (d.getMonth() === 0 && d.getDate() <= 2),
    yazi: (y, d) => `Mutlu yıllar! ${d.getMonth() === 11 ? y + 1 : y} herkese sağlık, huzur ve sorunsuz güncellemeler getirsin. 🎆` },
  { id: 'cadilar', tema: 'cadilar', fx: ['yarasa', 'balkabagi'], rozet: '🎃', test: (d) => ayGun(d, 10, 30) || ayGun(d, 10, 31),
    yazi: () => 'Cadılar Bayramı geldi! Dikkat, forumda yarasalar dolaşıyor. 🎃🦇' },
  { id: 'sevgililer', tema: 'kalp', fx: ['kalp'], rozet: '💕', test: (d) => ayGun(d, 2, 14),
    yazi: () => 'Sevgililer Günü kutlu olsun! 💕' },
  { id: 'kadinlar', tema: 'kalp', fx: [], rozet: '💜', test: (d) => ayGun(d, 3, 8),
    yazi: () => '8 Mart Dünya Kadınlar Günü kutlu olsun! 💜' },
  { id: 'anneler', tema: 'kalp', fx: ['kalp', 'cicek'], rozet: '💐', test: (d) => nPazar(d, 5, 2),
    yazi: () => 'Anneler Günü kutlu olsun! Tüm annelerimizin ellerinden öperiz. 💐' },
  { id: 'babalar', tema: 'bayram', fx: [], rozet: '👔', test: (d) => nPazar(d, 6, 3),
    yazi: () => 'Babalar Günü kutlu olsun! Tüm babalarımızın ellerinden öperiz.' },
  { id: 'ogretmenler', tema: 'bayram', fx: [], rozet: '📚', test: (d) => ayGun(d, 11, 24),
    yazi: () => '24 Kasım Öğretmenler Günü kutlu olsun! Bize bir harf öğreten herkese teşekkürler. 📚' },
];

// Kış: Aralık-Şubat, İlkbahar: Mart-Mayıs, Yaz: Haziran-Ağustos, Sonbahar: Eylül-Kasım
export const MEVSIMLER = {
  kis: { ad: 'Kış', fx: ['kar'] },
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
  const olaylar = OLAYLAR.filter((o) => o.test(d)).map((o) => ({ ...o, metin: o.yazi(y, d) }));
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

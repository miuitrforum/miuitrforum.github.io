// Supabase panelinde: Project Settings > API
// Bu iki değer herkese açık olacak şekilde tasarlanmıştır (anon key gizli değildir; güvenliği RLS sağlar).
// Boş bırakılırsa site DEMO modda (tarayıcıda yerel verilerle) çalışır.
export const SUPABASE_URL = 'https://zhqihvzixdkvnhpcfgtb.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpocWlodnppeGRrdm5ocGNmZ3RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzM2NTUsImV4cCI6MjExMTkwOTY1NX0.S3PLlU4h_5QHlBbpe-CmzyqdEnx3ul35QnpCnW5NSLE';

/** Site kurucusu: Yönetim paneli ve tüm yetkiler yalnızca bu hesapta (veritabanında is_founder() ile de korunur) */
export const FOUNDER_ID = '8aff2c79-6ce3-41b7-9977-3b7530ea930c';

export const SITE = {
  name: 'MIUITR Forum',
  tagline: 'Xiaomi • HyperOS • Custom ROM topluluğu',
  pageSize: 20,
  // Konu önekleri (referans forumla aynı ad ve renkler): [ad, renk, ikon, grup]
  prefixes: [
    ['HyperOS4', '#7f32a8', 'flag', 'Sürüm'], ['HyperOS3', '#9b1010', 'flag', 'Sürüm'], ['HyperOS2', '#9b1010', 'flag', 'Sürüm'], ['HyperOS1', '#9b1010', 'flag', 'Sürüm'],
    ['MIUI14', '#7f32a8', 'flag', 'Sürüm'], ['MIUI13', '#9b1010', 'flag', 'Sürüm'], ['MIUI12.5', '#9b1010', 'flag', 'Sürüm'], ['MIUI12', '#9b1010', 'flag', 'Sürüm'], ['MIUI11', '#9b1010', 'flag', 'Sürüm'],
    ['Rom', '#4fb3f0', 'rom', 'Yazılım'], ['Güncelleme', '#04b5de', 'upload', 'Yazılım'], ['Kernel', '#730aa3', 'cpu', 'Yazılım'], ['Recovery', '#d63fd6', 'download', 'Yazılım'],
    ['Mod', '#7c7c7c', 'phone', 'Yazılım'], ['Modül', '#a99d12', 'bolt', 'Yazılım'], ['Uygulama', '#3a9fdc', 'send', 'Yazılım'], ['Gcam', '#1a73e8', 'camera', 'Yazılım'], ['Araçlar', '#2337b0', 'wrench', 'Yazılım'],
    ['Tema', '#b33c00', 'brush', 'Kişiselleştirme'], ['Duvar Kağıdı', '#3a9fdc', 'image', 'Kişiselleştirme'], ['Açılış Animasyonu', '#e0245e', 'hourglass', 'Kişiselleştirme'],
    ['Rehber', '#c9119c', 'book', 'İçerik'], ['İpucu', '#0b8a86', 'bulb', 'İçerik'], ['İnceleme', '#22b14c', 'search', 'İçerik'], ['Bilgi', '#13b9c9', 'info', 'İçerik'],
    ['Haber', '#2a9d8f', 'news', 'İçerik'], ['Duyuru', '#a85961', 'megaphone', 'İçerik'], ['Video', '#a100d6', 'video', 'İçerik'], ['Anket', '#d39b14', 'chart', 'İçerik'],
    ['Soru', '#0b9a0b', 'help', 'Destek'], ['Yardım', '#e01a1a', 'sos', 'Destek'], ['Çözüldü', '#d81b7a', 'check', 'Destek'], ['Sohbet', '#900c3f', 'chat', 'Destek'], ['Diğer', '#0a5f8a', 'list', 'Destek'],
  ],
};

// Reklam altyapısı. Google AdSense onaylanınca client ve slot kimliklerini yazman yeterli.
// client boşken reklam alanları yalnızca yöneticilere "Reklam alanı" olarak görünür, ziyaretçiler hiçbir şey görmez.
export const ADS = {
  client: 'ca-pub-4466305699687991', // AdSense yayıncı kimliği
  autoAds: true,            // AdSense otomatik reklamları (tam ekran "vignette" geçiş reklamları dahil)
  slots: {                  // AdSense panelinde oluşturulan reklam biriminin data-ad-slot numarası
    top: '', inPost: '8118043914', side: '8072590699', sideTall: '7106993385', sideMid: '3321333601', sideBottom: '9172426086', // sideMid: profil mesajları üstü dikey 300x600, sideTall: paylaş üstü dikey 300x600, side: küçük yatay, sideBottom: en alt dikey 300x600
    bottom: '6541238364', interstitial: '',
    railLeft: '', railRight: '', // bos: yan raylar AdSense otomatik reklamlarindan (Google yan ray bicimi) // sağ ve sol sabit dikey reklamlar (200px genişlik, ekran boyu; AdSense'te 'dikey/duyarlı' birim seç)
  },
  inPostEvery: 4,           // konularda her N mesajdan sonra bir reklam
  interstitial: {           // sitenin kendi tam ekran reklamı (popup)
    enabled: false,         // şimdilik kapalı; Google reklamları onaylanınca true yap
    everyPages: 4,          // her 4 sayfa geçişinde bir
    minGapMin: 5,           // iki popup arasında en az 5 dakika
    closeAfterSec: 5,       // "Geç" butonu kaç saniye sonra açılsın
    firstAfterSec: 60,      // sitede gezinirken ilk popup 60 sn sonra
    everyMin: 5,            // sonra en fazla 5 dakikada bir
  },
  // AdSense yokken popup'ta gösterilecek kendi reklamların (sponsor, Telegram kanalı vb.)
  house: [
    { title: 'FMKOS Prime', text: "Xiaomi 17 Pro Max, 17 Pro, 17 Ultra ve 15 Ultra için lisanslı, Türkçe, kararlı global ROM. 18 Pro Max ve 18 Pro yakında.", url: 'https://fmkos.github.io', cta: 'Siteye git', img: 'https://fmkos.github.io/img/promax.webp' },
  ],
};

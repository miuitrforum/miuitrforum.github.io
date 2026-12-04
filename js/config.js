// Supabase panelinde: Project Settings > API
// Bu iki değer herkese açık olacak şekilde tasarlanmıştır (anon key gizli değildir; güvenliği RLS sağlar).
// Boş bırakılırsa site DEMO modda (tarayıcıda yerel verilerle) çalışır.
export const SUPABASE_URL = 'https://zhqihvzixdkvnhpcfgtb.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpocWlodnppeGRrdm5ocGNmZ3RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzM2NTUsImV4cCI6MjExMTkwOTY1NX0.S3PLlU4h_5QHlBbpe-CmzyqdEnx3ul35QnpCnW5NSLE';

export const SITE = {
  name: 'MIUITR Forum',
  tagline: 'Xiaomi • HyperOS • Custom ROM topluluğu',
  pageSize: 20,
  // Konu önekleri (bayraklar): ad, renk, simge — referans forumdaki renklerle
  prefixes: [
    ['ROM', '#3fa9f5', '📦'], ['Global', '#02bee8', '🌍'], ['Çin', '#c0392b', '🇨🇳'], ['Beta', '#e67e22', '🧪'],
    ['Güncelleme', '#029fc4', '🔄'], ['Kernel', '#730aa3', '⚙️'], ['Recovery', '#c13fc1', '🛟'], ['Modül', '#9c9015', '🧩'],
    ['Uygulama', '#7f32a8', '📱'], ['GCam', '#007cff', '📷'], ['Tema', '#b33c00', '🎨'], ['Animasyon', '#ff3d7f', '✨'],
    ['Rehber', '#b0129f', '📘'], ['İpucu', '#088a85', '💡'], ['İnceleme', '#1e9e3a', '🔍'], ['Bilgi', '#0ab3bd', 'ℹ️'],
    ['Soru', '#008f00', '❓'], ['Yardım', '#e01a1a', '🆘'], ['Çözüldü', '#d61a78', '✔️'], ['Haber', '#29a3a3', '📰'],
    ['Duyuru', '#a85961', '📢'], ['Anket', '#d99a1c', '📊'], ['Video', '#ac00e6', '🎬'], ['Yapay Zeka', '#e05a5a', '🤖'],
    ['Sohbet', '#900c3f', '💬'], ['Diğer', '#006699', '📁'],
  ],
};

// Reklam altyapısı. Google AdSense onaylanınca client ve slot kimliklerini yazman yeterli.
// client boşken reklam alanları yalnızca yöneticilere "Reklam alanı" olarak görünür, ziyaretçiler hiçbir şey görmez.
export const ADS = {
  client: '',               // ör. 'ca-pub-1234567890123456'
  autoAds: true,            // AdSense otomatik reklamları (tam ekran "vignette" geçiş reklamları dahil)
  slots: {                  // AdSense panelinde oluşturulan reklam biriminin data-ad-slot numarası
    top: '', inPost: '', side: '', bottom: '', interstitial: '',
    railLeft: '', railRight: '', // sağ ve sol sabit dikey reklamlar (200px genişlik, ekran boyu; AdSense'te 'dikey/duyarlı' birim seç)
  },
  inPostEvery: 4,           // konularda her N mesajdan sonra bir reklam
  interstitial: {           // sitenin kendi tam ekran reklamı (popup)
    enabled: true,
    everyPages: 5,          // her 5 sayfa geçişinde en fazla bir kez
    minGapMin: 3,           // iki popup arasında en az 3 dakika
    closeAfterSec: 5,       // "Geç" butonu kaç saniye sonra açılsın
  },
  // AdSense yokken popup'ta gösterilecek kendi reklamların (sponsor, Telegram kanalı vb.)
  house: [
    { title: "En yeni ROM'lar burada", text: "HyperOS, Global ve custom ROM'ların hepsi tek sayfada.", url: '#/roms', cta: 'Göz at', icon: '📦' },
  ],
};

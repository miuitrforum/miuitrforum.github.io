# MIUITR Forum

Xiaomi / HyperOS / Custom ROM topluluğu için hızlı, sunucusuz forum.
**Arayüz:** GitHub Pages (ücretsiz) · **Veritabanı + üyelik + canlı sohbet:** Supabase (ücretsiz katman)

Derleme adımı yok: saf HTML + CSS + JavaScript modülleri. Dosyaları yüklemek yeterli.

## Özellikler
- Kategoriler ve bölümler (Genel, Özel ROM'lar, Global/Çin ROM'lar, cihaz serileri, Kernel/Recovery/Root, Uygulamalar/Temalar)
- Konu açma, cevap, alıntı, düzenleme, beğeni; önekler (ROM, Soru, Çözüldü…) ve etiketler
- **ROM kartları**: cihaz, sürüm, Android, boyut, indirme + yedek link; ROM arşivi ve cihaz filtresi
- Canlı sohbet odası (Realtime), çevrimiçi üyeler (Presence)
- Bildirimler (cevap / beğeni), profiller, üye listesi, istatistikler, arama
- Moderasyon: sabitle, kilitle, sil (mod/admin)
- Açık / koyu tema, mobil uyumlu
- Güvenlik veritabanında (RLS): kimse başkasının mesajını değiştiremez, rolünü yükseltemez, sayaçlarla oynayamaz

## Kurulum (yaklaşık 15 dakika)

### 1) Supabase
1. https://supabase.com → ücretsiz hesap → **New project** (bölge: Frankfurt / `eu-central-1`).
2. **SQL Editor → New query** → `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**.
3. **Authentication → URL Configuration**:
   - *Site URL*: `https://KULLANICI.github.io/` (sitenin adresi)
   - *Redirect URLs*: aynı adres
4. **Project Settings → API**: `Project URL` ve `anon public` anahtarını kopyala.
5. `js/config.js` içine yapıştır:
   ```js
   export const SUPABASE_URL = 'https://xxxx.supabase.co';
   export const SUPABASE_ANON_KEY = 'eyJ...';
   ```
   > `anon` anahtarı gizli değildir, tarayıcıda görünmek üzere tasarlanmıştır. **`service_role` anahtarını asla buraya koyma.**

### 2) GitHub Pages
1. GitHub'da depo oluştur:
   - Adres `KULLANICI.github.io` olsun istiyorsan depo adı tam olarak **`KULLANICI.github.io`** olmalı (ör. `miuitr` hesabı → `miuitr.github.io`).
   - Başka bir ad verirsen adres `KULLANICI.github.io/DEPO-ADI` olur.
2. Bu klasörün içeriğini depoya yükle (`index.html` kökte olacak).
3. **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`** → Save.
4. 1-2 dakika sonra site yayında.

### 3) İlk yönetici
Sitede kendi hesabınla kayıt ol, sonra Supabase SQL Editor'da:
```sql
update public.profiles set role = 'admin' where username = 'KULLANICI_ADIN';
```
Moderatör yapmak için `role = 'mod'`.

## Demo mod
`config.js` boşken site **demo modda** çalışır (veriler tarayıcıda saklanır). Deneme hesabı: `yonetici@demo` / `demo1234`.
Yerelde denemek için:
```
python -m http.server 8080
```
Sonra tarayıcıda `http://localhost:8080` adresini aç. (ES modülleri `file://` ile açılmaz.)

## Bölüm ekleme / düzenleme
Supabase → **Table Editor → forums** tablosundan satır ekle. Alanlar: `category_id`, `slug`, `name`, `description`, `icon` (emoji), `sort`, `is_rom`.

## Limitler ve dikkat edilecekler
| Konu | Durum |
|---|---|
| ROM dosyaları | Siteye yüklenmez, **link** olarak paylaşılır (GitHub Releases ≤2 GB/dosya, SourceForge, Drive, MEGA). GitHub deposunda 100 MB/dosya sınırı var, bu yüzden depo şişmez. |
| Supabase ücretsiz | 500 MB veritabanı (yüz binlerce mesaj), 50.000 aylık aktif kullanıcı, 200 eşzamanlı realtime bağlantı. |
| Uyku modu | Ücretsiz proje **7 gün hiç istek almazsa** duraklatılır; panelden tek tıkla açılır. Aktif forumda olmaz. |
| E-posta | Supabase'in yerleşik e-postası saatte birkaç onay mailiyle sınırlı. Büyüyünce **Authentication → SMTP** kısmına ücretsiz bir SMTP (Brevo, Resend) bağla. |
| Spam | Gerekirse **Authentication → Attack Protection** kısmında CAPTCHA (hCaptcha/Turnstile) açılabilir. |

## Dosya yapısı
```
index.html            iskelet
css/style.css         tema (açık/koyu, mobil)
js/config.js          Supabase ayarları
js/app.js             yönlendirme, üst bar, kenar çubuğu, bildirimler
js/views.js           ana sayfa, bölüm, konu, ROM arşivi, arama, üyeler
js/forms.js           konu açma, giriş/kayıt, profil, sohbet
js/api.js             veri katmanı seçici
js/api-supabase.js    Supabase veri katmanı
js/api-demo.js        demo veri katmanı
js/util.js            güvenli HTML, biçimlendirme, yardımcılar
supabase/schema.sql   tablolar, tetikleyiciler, güvenlik kuralları, başlangıç bölümleri
```

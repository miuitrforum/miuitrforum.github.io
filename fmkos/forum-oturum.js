/* FMKOS paneli <-> miuiforum.tr tek hesap (2027-01-02)
 * Forumla aynı adres (miuiforum.tr) ve aynı oturum kaydı kullanılır: forumda açık oturum panelde de açıktır.
 * Dış kütüphane yüklenmez (sayfa güvenlik kuralı); yalnız forumun giriş sunucusuna (Supabase Auth) doğrudan istek atılır.
 * Oturum, forumun kullandığı biçimde ve aynı anahtarla saklanır. */
(function () {
  'use strict';
  var URL = 'https://zhqihvzixdkvnhpcfgtb.supabase.co';
  // Herkese açık (anon) anahtar: forum sitesinde de açıktır, gizli değildir.
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpocWlodnppeGRrdm5ocGNmZ3RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzM2NTUsImV4cCI6MjExMTkwOTY1NX0.S3PLlU4h_5QHlBbpe-CmzyqdEnx3ul35QnpCnW5NSLE';
  var KEY = 'sb-zhqihvzixdkvnhpcfgtb-auth-token';
  var PAY = 60; // süresi bu kadar saniye içinde dolacak jeton yenilenir

  function oku() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      return s && s.access_token && s.refresh_token ? s : null;
    } catch (e) { return null; }
  }

  function yaz(s) {
    try {
      if (!s.expires_at && s.expires_in) s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in);
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) { /* depolama kapalı: oturum yalnız bu sayfada */ }
    return s;
  }

  function sil() {
    try { localStorage.removeItem(KEY); } catch (e) { /* depolama kapalı */ }
  }

  function istek(yol, govde, jeton) {
    return fetch(URL + yol, {
      method: 'POST',
      credentials: 'omit',
      headers: { apikey: ANON, Authorization: 'Bearer ' + (jeton || ANON), 'Content-Type': 'application/json' },
      body: JSON.stringify(govde || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        return { ok: r.ok, kod: r.status, veri: j };
      });
    });
  }

  /** Geçerli erişim jetonu; yoksa null. Süresi dolmak üzereyse yenilenir. */
  function jeton() {
    var s = oku();
    if (!s) return Promise.resolve(null);
    var simdi = Math.floor(Date.now() / 1000);
    if (s.expires_at && s.expires_at - simdi > PAY) return Promise.resolve(s.access_token);
    return istek('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token }).then(function (r) {
      if (r.ok && r.veri && r.veri.access_token) return yaz(r.veri).access_token;
      if (r.kod >= 400 && r.kod < 500) sil(); // geçersiz/iptal edilmiş oturum
      return null;
    }).catch(function () { return null; });
  }

  /** Forum e-posta + şifre ile giriş. Başarısızsa {hata} döner (yanlış şifre, onaysız e-posta...). */
  function giris(eposta, sifre) {
    return istek('/auth/v1/token?grant_type=password', { email: eposta, password: sifre }).then(function (r) {
      if (r.ok && r.veri && r.veri.access_token) { yaz(r.veri); return { jeton: r.veri.access_token }; }
      var kod = r.veri && (r.veri.error_code || r.veri.code || r.veri.error);
      return { hata: kod === 'email_not_confirmed' ? 'onaysiz' : 'gecersiz' };
    }).catch(function () { return { hata: 'baglanti' }; });
  }

  function cikis() {
    var s = oku();
    sil();
    if (s) istek('/auth/v1/logout', {}, s.access_token).catch(function () { /* yine de yerelde kapandı */ });
  }

  function eposta() {
    var s = oku();
    return s && s.user && s.user.email ? String(s.user.email).toLowerCase() : '';
  }

  window.FmkForum = { jeton: jeton, giris: giris, cikis: cikis, eposta: eposta,
    kayitAdresi: 'https://miuiforum.tr/#/register', forumAdresi: 'https://miuiforum.tr/' };
})();

(function () {
  'use strict';

  var TOKEN_KEY = 'fmkos_token';
  var RESEND_SECONDS = 60;
  var CODE_LENGTH = 6;
  var TOAST_MS = 2600;
  /** Sunucuya ulaşılamazsa kullanılan Telegram kanalı. Asıl değer Ayarlar sayfasındaki "telegram" satırıdır. */
  var DEFAULT_TELEGRAM = 'https://t.me/xioami17promax';

  var $ = function (id) { return document.getElementById(id); };
  /** Kayıtta sürüm sorulan telefonlar; sunucu yanıtı gelene kadar bu liste görünür. */
  var ILK_SURUM = [{ kod: 'OS4', surum: 'HyperOS 4' }];
  var SECENEK_ILK = { popsicle: ILK_SURUM, pandora: ILK_SURUM };
  var TUM_KODLAR = ['OS4']; // OS3 satisi bitti: hicbir yerde (soluk da olsa) gosterilmez
  var state = { email: '', resendTimer: null, toastTimer: null, secenek: SECENEK_ILK, regPaket: '' };

  /* ---------- sunucu ---------- */
  var API_URL = 'https://script.google.com/macros/s/AKfycbyrPUryT7Eqfaoy2mWepxwlgvKQu3VgIyscYbmznQgAsmzFvq0yP3VbfWXexIkYBB5U/exec';
  var isGas = typeof google !== 'undefined' && google.script && google.script.run;
  var isDemo = /[?&]demo=1/.test(location.search);

  /** Sunucu fonksiyonunu çağırır; {ok,data,error} zarfını çözer. */
  function call(name, args) {
    return new Promise(function (resolve, reject) {
      var done = function (res) {
        if (res && res.ok) resolve(res.data);
        else reject(new Error((res && res.error) || 'Sunucudan yanıt alınamadı.'));
      };
      var netFail = function () { reject(new Error('Bağlantı hatası. Lütfen tekrar deneyin.')); };
      if (isDemo) { demoServer(name, args || []).then(done); return; }
      if (isGas) {
        var runner = google.script.run.withSuccessHandler(done).withFailureHandler(netFail);
        runner[name].apply(runner, args || []);
        return;
      }
      /* text/plain: CORS ön kontrolü olmadan gider; çerez gönderilmez, Google hesabı karışmaz. */
      fetch(API_URL, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn: name, args: args || [] })
      }).then(function (r) { return r.json(); }).then(done, netFail);
    });
  }

  /** Yerel önizleme için sahte sunucu (Google dışında açıldığında). Kod: 123456 */
  function demoServer(name, args) {
    var demoPrice = function (usd) { return { usd: usd, tryText: (Math.ceil(usd * 50.84)).toLocaleString('tr-TR') + ' ₺', rate: 50.84 }; };
    var pub = { version: 'OS4.1.5.7.TR', secenek: { popsicle: [{ kod: 'OS4', surum: 'OS4.1.5.7.TR' }], pandora: [{ kod: 'OS4', surum: 'OS4.1.5.7.TR' }] }, telegram: DEFAULT_TELEGRAM, announcement: '',
      versions: { pandora: 'OS4.1.5.7.TR', popsicle: 'OS4.1.5.7.TR', nezha: 'OS4.1.5.7.TR', xuanyuan: 'OS4.1.5.7.TR', hongkong: 'OS4.1.5.7.TR', madrid: 'OS4.1.5.7.TR' },
      price: demoPrice(38), prices: {} };
    var answers = {
      apiPublic: function () { return { ok: true, data: pub }; },
      apiRequestCode: function () { return { ok: true, data: { ttl: 600 } }; },
      apiVerifyCode: function () {
        return args[1] === '123456' ? { ok: true, data: { token: 'demo' } }
          : { ok: false, error: 'Kod hatalı veya süresi dolmuş.' };
      },
      apiRegister: function () { return { ok: true, data: { status: 'Beklemede' } }; },
      apiPasswordLogin: function () {
        return args[1] === 'demo1234' ? { ok: true, data: { token: 'demo' } } : { ok: false, error: 'E-posta veya şifre hatalı.' };
      },
      apiSetPassword: function () { return { ok: true, data: { saved: true } }; },
      apiForumLogin: function () { return { ok: true, data: { kayitli: true, token: 'demo' } }; },
      apiForumRegister: function () { return { ok: true, data: { status: 'Beklemede', token: 'demo' } }; },
      apiSetSerial: function () { return answers.apiPanel(); },
      apiImeiReport: function () { return { ok: true, data: { durum: 'TEMIZ', aciklama: 'IMEI fabrika kaydıyla eşit. Cihaz orijinal / server kayıtlı IMEI ile çalışıyor. ROM KURULABİLİR.', kota: { lisansli: true, donem: 'hafta', aylik: 2, ayKalan: 1, ek: 0, kalan: 1 } } }; },
      apiImeiQuota: function () { return { ok: true, data: { lisansli: true, donem: 'hafta', aylik: 2, ayKalan: 2, ek: 0, kalan: 2 } }; },
      apiSelectPackage: function () { state.demoPaket = args[1]; return answers.apiPanel(); },
      apiReportPayment: function () { return /[?&]demoHata=1/.test(location.search) ? { ok: false, error: 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.' } : { ok: true, data: { sent: true } }; },
      apiPanel: function () {
        if (!/[?&]demoPay=1/.test(location.search)) return { ok: true, data: {
          name: 'Demo Müşteri', email: state.email || 'demo@ornek.com', device: 'popsicle',
          deviceName: 'Xiaomi 17 Pro Max', serial: 'ABC123XYZ', status: 'Aktif', active: true,
          license: 'FMK1-DEMO-4F7A-92KD-XXXX', note: '', version: pub.version,
          romUrl: 'https://example.com/rom', toolUrl: 'https://example.com/arac',
          latestVersion: decodeURIComponent((location.search.match(/[?&]demoLatest=([^&]+)/) || [])[1] || ''),
          versionProp: 'ro.mi.os.version.incremental', updateUrl: 'https://example.com/guncelleme',
          telegram: pub.telegram, announcement: '' } };
        var payDemo = /[?&]demoPay=1/.test(location.search);
        return { ok: true, data: { name: 'Demo Müşteri', email: state.email || 'demo@ornek.com', device: 'popsicle',
          deviceName: 'Xiaomi 17 Pro Max', serial: payDemo ? '' : 'ABC123XYZ', needSerial: payDemo,
          status: payDemo ? 'Beklemede' : 'Aktif', active: !payDemo,
          license: payDemo ? '' : 'FMK1-DEMO-4F7A-92KD-XXXX', note: '', version: pub.version,
          romUrl: payDemo ? '' : 'https://example.com/rom', toolUrl: payDemo ? '' : 'https://example.com/arac',
          latestVersion: '', versionProp: 'ro.mi.os.version.incremental', updateUrl: '',
          telegram: pub.telegram, announcement: '',
          payment: /[?&]demoPay=1/.test(location.search) ? { secili: state.demoPaket || '', paketler: /[?&]demoOs4=1/.test(location.search) ?
            [{ kod: 'OS4', surum: 'OS4.1.5.7.TR', fiyat: '38 $ · 1.932 ₺' }] : null, iban: 'TR000000000000000000000000',
            holder: 'Ad Soyad', bank: 'Örnek Bank', amount: '1.932 ₺ (38 $)', amountTry: state.demoPaket === 'OS4' ? '1.932 ₺' : '', amountUsd: state.demoPaket === 'OS4' ? '38 $' : '', rateNote: '1 $ = 50,84 ₺ (TCMB kuru)', description: 'FMKOS FMK-AB12CD',
            code: 'FMK-AB12CD', note: 'Ödemenizi yaptıktan sonra dekontu Telegram üzerinden iletin.' } : null } };
      }
    };
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(answers[name]()); }, 450);
    });
  }

  /* ---------- yardımcılar ---------- */
  function store(action, value) {
    try {
      if (action === 'get') return localStorage.getItem(TOKEN_KEY);
      if (action === 'set') localStorage.setItem(TOKEN_KEY, value);
      if (action === 'del') localStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* depolama kapalı olabilir; oturum yalnızca bu sekmede yaşar */ }
    return null;
  }

  function busy(on) { $('loader').hidden = !on; }

  function toast(text) {
    var el = $('toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.hidden = true; }, TOAST_MS);
  }

  function showMsg(text, isOk) {
    var el = $('authMsg');
    el.hidden = !text;
    el.textContent = text || '';
    el.className = 'msg' + (isOk ? ' ok' : '');
  }

  // Yalnız sahibin test hesabına sunucu tumSurumler gönderir; diğer hesaplarda null -> kutu gizli kalır.
  function renderTum(list) {
    var box = $('pTum'), wrap = $('pTumListe');
    wrap.textContent = '';
    box.hidden = !(list && list.length);
    if (box.hidden) return;
    list.forEach(function (x) {
      [[x.rom, 'Tam kurulum'], [x.guncelleme, 'Güncelleme']].forEach(function (k) {
        if (!k[0]) return;
        var a = document.createElement('a');
        a.className = 'dl prime'; a.target = '_blank'; a.rel = 'noopener';
        var t = document.createElement('span'), b = document.createElement('b'), s = document.createElement('small'), e = document.createElement('em');
        b.textContent = x.ad; s.textContent = x.surum || ''; e.className = 'dl-full'; e.textContent = k[1];
        t.appendChild(b); t.appendChild(s); a.appendChild(t); a.appendChild(e);
        setLink(a, k[0]);
        wrap.appendChild(a);
      });
    });
  }

  function setLink(el, url) {
    if (url) { el.href = url; el.setAttribute('aria-disabled', 'false'); }
    else { el.removeAttribute('href'); el.setAttribute('aria-disabled', 'true'); }
  }

  function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value); }

  function goTo(id) {
    var el = $(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- giriş kartı ---------- */
  var PANES = ['formEmail', 'formCode', 'formRegister', 'paneDone'];

  function showPane(id) {
    PANES.forEach(function (p) { $(p).hidden = p !== id; });
    var isRegister = id === 'formRegister' || id === 'paneDone';
    $('tabLogin').setAttribute('aria-pressed', String(!isRegister));
    $('tabRegister').setAttribute('aria-pressed', String(isRegister));
    showMsg('');
  }

  /** Giriş/kayıt penceresi: arkadaki sayfa yerinde kalır, kapatınca müşteri kaldığı yere döner. */
  function openAuth(mode, device) {
    var isRegister = mode === 'register';
    if ($('authWrap').hidden) state.authOpener = document.activeElement;
    // Kod istenmiş ve pencere kapanmışsa kod adımından devam edilir.
    showPane(isRegister ? 'formRegister' : state.email ? 'formCode' : 'formEmail');
    if (device) {
      var radio = document.querySelector('input[name=regDevice][value=' + device + ']');
      if (radio && !radio.disabled) radio.checked = true;
    }
    renderRegPackages();
    forumKayitFormu();
    closeMenu();
    $('authWrap').hidden = false;
    document.body.classList.add('kilit');
    $('authWrap').scrollTop = 0;
    // Dokunmatikte klavye kendiliğinden açılıp formu örtmesin.
    if (IS_MOBILE) $('auth').focus({ preventScroll: true });
    else if (isRegister) $('regName').focus({ preventScroll: true });
    else if (state.email) otpInputs()[0].focus({ preventScroll: true });
    else $('loginEmail').focus({ preventScroll: true });
  }

  function closeAuth() {
    if ($('authWrap').hidden) return;
    $('authWrap').hidden = true;
    document.body.classList.remove('kilit');
    var opener = state.authOpener;
    state.authOpener = null;
    if (opener && opener.focus && opener.offsetParent) opener.focus({ preventScroll: true });
  }

  /** Sekme tuşu pencerenin dışına çıkmasın; Esc kapatsın. */
  function authKeys(e) {
    if (e.key === 'Escape') { closeAuth(); closeMenu(); return; }
    if (e.key !== 'Tab' || $('authWrap').hidden) return;
    var list = Array.prototype.filter.call($('auth').querySelectorAll('button,input,summary,a[href]'), function (el) {
      return !el.disabled && el.tabIndex >= 0 && el.offsetParent;
    });
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1], now = document.activeElement;
    if (e.shiftKey && (now === first || now === $('auth'))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
  }

  function setMenu(open) {
    $('navLinks').classList.toggle('acik', open);
    $('menuBtn').setAttribute('aria-expanded', String(open));
  }
  function closeMenu() { setMenu(false); }

  function otpInputs() { return Array.prototype.slice.call($('otp').querySelectorAll('input')); }

  function otpValue() { return otpInputs().map(function (i) { return i.value; }).join(''); }

  function fillOtp(digits) {
    var inputs = otpInputs();
    inputs.forEach(function (input, i) { input.value = digits[i] || ''; });
    inputs[Math.min(digits.length, CODE_LENGTH - 1)].focus();
    if (digits.length === CODE_LENGTH) submitCode();
  }

  function startResendTimer() {
    var left = RESEND_SECONDS;
    var btn = $('resend');
    clearInterval(state.resendTimer);
    btn.disabled = true;
    btn.textContent = 'Tekrar gönder (' + left + ')';
    state.resendTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(state.resendTimer);
        btn.disabled = false;
        btn.textContent = 'Tekrar gönder';
        return;
      }
      btn.textContent = 'Tekrar gönder (' + left + ')';
    }, 1000);
  }

  /* Tek hesap (miuiforum.tr): önce forum hesabıyla girilir. Forum şifresi tutmazsa eski panel şifresi denenir;
   * tutarsa sunucu aynı şifreyi (panel taşımasıyla açılmış) forum hesabına yazar ve forum oturumu da açılır. */
  function passLogin(email, pass) {
    busy(true);
    var forum = window.FmkForum;
    var eski = function () {
      return call('apiPasswordLogin', [email, pass]).then(function (data) {
        if (forum) forum.giris(email, pass); // taşınan şifreyle forum oturumu (olmazsa panel yine açılır)
        return data.token;
      });
    };
    var p = forum ? forum.giris(email, pass).then(function (r) {
      if (r.jeton) return forumPanel(r.jeton);
      return eski();
    }) : eski();
    p.then(function (token) {
      $('loginPass').value = '';
      if (!token) { busy(false); return; }
      store('set', token);
      return loadPanel(token);
    }).catch(function (err) { busy(false); showMsg(err.message); });
  }

  /** Forum oturumuyla panel: FMKOS kaydı varsa panel jetonu döner; yoksa kayıt penceresi açılır (Prime değil). */
  function forumPanel(jeton) {
    return call('apiForumLogin', [jeton]).then(function (d) {
      if (d.kayitli) return d.token;
      state.forumUye = { email: d.email, ad: d.ad || '' };
      busy(false);
      showView('landing');
      openAuth('register');
      showMsg('Forum hesabınızla giriş yaptınız. FMKOS Prime için cihazınızı seçip kaydınızı tamamlayın.', true);
      return null;
    });
  }

  /** Forum üyesinin kayıt formu: e-posta forum hesabından gelir, değiştirilemez. */
  function forumKayitFormu() {
    var u = state.forumUye;
    var e = $('regEmail');
    if (!e) return;
    if (u && u.email) {
      e.value = u.email; e.readOnly = true;
      if (u.ad && !$('regName').value) $('regName').value = u.ad;
    } else { e.readOnly = false; }
  }

  function requestCode(kodIste) {
    var email = $('loginEmail').value.trim().toLowerCase();
    if (!validEmail(email)) { showMsg('Geçerli bir e-posta adresi girin.'); $('loginEmail').focus(); return; }
    var pass = $('loginPass').value;
    if (pass && kodIste !== true) { passLogin(email, pass); return; }

    call('apiRequestCode', [email]).then(function () {
      state.email = email;
      $('codeEmail').textContent = email;
      showPane('formCode');
      fillOtp('');
      startResendTimer();
    }).catch(function (err) { showMsg(err.message); }).then(function () { busy(false); });
  }

  function submitCode() {
    var code = otpValue();
    if (code.length !== CODE_LENGTH) { showMsg('6 haneli kodu eksiksiz girin.'); return; }
    busy(true);
    call('apiVerifyCode', [state.email, code]).then(function (data) {
      store('set', data.token);
      return loadPanel(data.token);
    }).catch(function (err) {
      busy(false);
      fillOtp('');
      showMsg(err.message);
    });
  }

  /** Satışta tek sürüm varsa kendiliğinden seçilir; satışı kapanan sürüm seçili kalmaz. */
  function regPackage(code) {
    var list = state.secenek[code];
    if (!list) return '';
    if (list.length === 1) return list[0].kod;
    return list.some(function (o) { return o.kod === state.regPaket; }) ? state.regPaket : '';
  }

  /** Listede olmayan sürüm soluk ve tıklanamaz görünür. */
  function closedPackages(list) {
    return TUM_KODLAR.filter(function (k) { return !list.some(function (o) { return o.kod === k; }); }).map(function (k) {
      return '<button type="button" disabled><b>' + k + '</b><small>Geçici olarak satışta değil</small></button>';
    }).join('');
  }

  function submitRegister() {
    var device = document.querySelector('input[name=regDevice]:checked');
    var form = {
      name: $('regName').value.trim(),
      email: $('regEmail').value.trim().toLowerCase(),
      device: device ? device.value : '',
      serial: IS_MOBILE ? '' : $('regSerial').value.replace(/\s+/g, ''),
      // Seri boşsa kayıt engellenmez; müşteri panelde sonradan ekler.
      serialLater: IS_MOBILE || !$('regSerial').value.trim(),
      contact: $('regContact').value.trim(),
      website: $('regWebsite').value,
      paket: regPackage(device ? device.value : ''),
      model: $('regModel').value.trim()
    };
    if (form.name.length < 3) { showMsg('Lütfen adınızı ve soyadınızı girin.'); $('regName').focus(); return; }
    if (!validEmail(form.email)) { showMsg('Geçerli bir e-posta adresi girin.'); $('regEmail').focus(); return; }
    if (!form.device) { showMsg('Lütfen cihazınızı seçin.'); return; }
    if (form.device === 'diger' && form.model.length < 2) { showMsg('Lütfen telefonunuzun modelini yazın (ör. Xiaomi 14 Ultra).'); $('regModel').focus(); return; }
    if (state.secenek[form.device] && !form.paket) { showMsg('Lütfen istediğiniz sürümü seçin.'); $('regSurum').scrollIntoView({ block: 'center' }); return; }
    if (!IS_MOBILE && form.serial && !SERIAL_RE.test(form.serial)) {
      showMsg('Seri numarası geçersiz; yalnızca harf ve rakam olmalı.');
      $('readSerial').focus();
      return;
    }
    busy(true);
    if (state.forumUye && window.FmkForum) {
      window.FmkForum.jeton().then(function (jeton) {
        if (!jeton) throw new Error('Forum oturumunuz kapanmış. Lütfen tekrar giriş yapın.');
        return call('apiForumRegister', [jeton, form]);
      }).then(function (d) {
        $('formRegister').reset();
        state.regPaket = '';
        state.forumUye = null;
        store('set', d.token);
        return loadPanel(d.token);
      }).catch(function (err) { busy(false); showMsg(err.message); });
      return;
    }
    call('apiRegister', [form]).then(function () {
      $('formRegister').reset();
      state.regPaket = '';
      renderRegPackages();
      $('loginEmail').value = form.email;
      showPane('paneDone');
    }).catch(function (err) { showMsg(err.message); }).then(function () { busy(false); });
  }

  /* ---------- panel ---------- */
  /** Giriş yapılmışken ana sayfa gezilebilir; üstte "Giriş Yap" yerine "Panelim" ve "Çıkış" görünür. */
  function showView(view) {
    var isPanel = view === 'panel';
    $('landing').hidden = isPanel;
    $('panel').hidden = !isPanel;
    $('navLinks').hidden = isPanel;
    // Vitrin tek kopyadır; hangi görünüm açıksa oraya taşınır.
    $(isPanel ? 'vitrinPanel' : 'vitrinSite').appendChild($('vitrin'));
    $('navLogin').hidden = isPanel;
    $('navLogin').textContent = state.loggedIn ? 'Panelim' : 'Giriş Yap';
    $('navLogout').hidden = !state.loggedIn;
    Array.prototype.forEach.call(document.querySelectorAll('[data-guest]'), function (el) { el.hidden = state.loggedIn; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-auth-label]'), function (el) {
      if (!el.dataset.guestText) el.dataset.guestText = el.textContent;
      el.textContent = state.loggedIn ? 'Panelime git' : el.dataset.guestText;
    });
    closeMenu();
    if (state.loggedIn) closeAuth();
  }

  function openPanel() {
    showView('panel');
    window.scrollTo(0, 0);
  }

  function savePassword() {
    var pw = $('pPassInput').value;
    if (pw.length < 8 || !/\d/.test(pw) || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(pw)) { toast('Şifre en az 8 karakter olmalı, harf ve rakam içermeli.'); return; }
    $('pPassBtn').disabled = true;
    call('apiSetPassword', [store('get'), pw]).then(function () {
      $('pPassInput').value = '';
      $('pPassDurum').textContent = 'Şifreniz kayıtlı. Sonraki girişlerde e-posta ve şifrenizle girebilirsiniz; miuiforum.tr forumunda da aynı şifre geçerli.';
      toast('Şifreniz kaydedildi.');
      // Tek hesap: sunucu şifreyi forum hesabına da yazdı; forum oturumu da açılır (olmazsa panel etkilenmez)
      if (window.FmkForum && state.panelEposta) window.FmkForum.giris(state.panelEposta, pw);
    }).catch(function (err) { toast(err.message); }).then(function () { $('pPassBtn').disabled = false; });
  }

  function renderPanel(p) {
    if (p && p.hasPassword) $('pPassDurum').textContent = 'Şifreniz kayıtlı. İsterseniz yenisini yazıp değiştirebilirsiniz.';
    var firstName = String(p.name || '').split(' ')[0];
    $('pHello').textContent = firstName ? 'Hoş geldiniz, ' + firstName : 'Hoş geldiniz';
    $('pEmail').textContent = p.email;
    state.panelAd = p.name || ''; state.panelEposta = p.email || '';
    renderDevicePhoto(p.device);
    renderSteps(p);
    renderNext(p);
    $('pStatus').textContent = p.status;
    $('pStatus').className = 'status' + (p.active ? ' on' : '');
    $('pPending').hidden = p.active;
    $('pNote').hidden = !p.note;
    $('pNoteText').textContent = p.note || '';
    $('pDevice').textContent = p.deviceName || '—';
    $('pCodename').textContent = p.device || '—';
    $('pSerial').textContent = p.serial || '—';
    $('pVersion').textContent = p.version;
    $('pLicense').textContent = p.license || (p.active ? 'Lisans kodunuz hazırlanıyor' : '—');
    $('pCopy').disabled = !p.license;
    $('pCopy').dataset.code = p.license || '';
    $('pRomSub').textContent = (p.deviceName || '') + ' · ' + p.version + (isLicensed(p) && !p.romUrl ? ' · bağlantınız hazırlanıyor' : '');
    setLink($('pRom'), p.romUrl);
    $('pRomOs4').hidden = !p.romUrlOs4; // yalnız OS4 ROM'u da yayımlanan telefonlarda (17 Pro / Pro Max)
    $('pRomOs4Sub').textContent = (p.deviceName || '') + ' · ' + (p.versionOs4 || 'OS4');
    setLink($('pRomOs4'), p.romUrlOs4);
    setLink($('pTool'), p.toolUrl);
    renderTum(p.tumSurumler);
    setLink($('pTelegram'), p.telegram);
    $('pPrimeTag').hidden = !p.primeLink;
    if (p.primeLink) $('pPrimeTag').href = p.primeLink;
    renderPayment(p);
    $('pSerialNeed').hidden = !p.needSerial;
    $('pSerialRow').hidden = !HAS_USB;
    $('pSerialMobile').hidden = HAS_USB;

    renderLite(p);
    scheduleRefresh(p);
    $('pPrimeTitle').textContent = isLicensed(p) ? 'Prime ailesine hoş geldiniz' : 'FMKOS Prime İndirmeler';
    $('pPrimeText').textContent = isLicensed(p)
      ? 'Artık lisanslı bir FMKOS Prime kullanıcısısınız. Tüm FMK özellikleri, güncellemeler ve kurulum desteği hesabınıza tanımlı. Dosyalarınız aşağıda.'
      : 'Lisansınız onaylandığında FMKOS Prime ROM ve kurulum aracı burada açılır.';

    // Güncelleme denetimi yalnızca lisanslı (indirmeye hakkı olan) müşteriye görünür.
    renderUpdate(p);
    renderImei();
  }

  var DEVICE_PHOTO = { pandora: 'pro', popsicle: 'promax', nezha: 'ultra_black', xuanyuan: 'p15ultra', hongkong: 'p18pro', madrid: 'p18promax' };
  function renderDevicePhoto(code) {
    var file = Object.prototype.hasOwnProperty.call(DEVICE_PHOTO, code) ? DEVICE_PHOTO[code] : '';
    $('pFoto').hidden = !file;
    if (file) $('pFoto').src = 'img/' + file + '.webp';
  }

  /** Müşteri sürecin neresinde: ilk tamamlanmayan adım "şimdi" olarak işaretlenir. */
  function renderSteps(p) {
    var done = { kayit: true, seri: !p.needSerial, odeme: !!p.active, kurulum: false };
    var found = false;
    Array.prototype.forEach.call($('pAdimlar').children, function (li) {
      var isDone = done[li.dataset.adim];
      var isNow = !isDone && !found;
      if (isNow) found = true;
      li.className = isDone ? 'bitti' : isNow ? 'simdi' : '';
      if (isNow) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
  }

  /** Karşılamadaki tek büyük düğme: müşterinin şimdi yapması gereken iş. */
  function nextStep(p) {
    if (isLicensed(p)) return { text: 'Dosyalarınızı indirin, kurulum saatinizi alın.', label: 'İndirmelere git', target: 'pIndir' };
    if (p.needSerial && HAS_USB) return { text: 'Seri numaranızı ekleyin, lisansınız ona bağlansın.', label: 'Seri numarası ekle', target: 'pSerialNeed' };
    if (p.payment && p.needSerial) return { text: "Ödemenizi buradan yapın, seri numaranızı sonra bilgisayardan ekleyin.", label: "Ödeme bilgilerini gör", target: "pPay" };
    if (p.payment) return { text: 'Ödemenizi yapın, gerisini biz halledelim.', label: 'Ödeme bilgilerini gör', target: 'pPay' };
    return { text: 'Kaydınızı inceliyoruz. Bu sırada FMKOS\'u keşfedin.', label: 'Özelliklere bak', target: 'ozellikler' };
  }
  function renderNext(p) {
    var next = nextStep(p);
    $('pSiradaki').textContent = next.text;
    $('pSiradakiBtn').firstElementChild.textContent = next.label;
    $('pSiradakiBtn').onclick = function () { goTo(next.target); };
  }

  /** Ücretsiz Lite: kayıtlı her üye kendi cihazının ROM'unu ve kurulum aracını görür. */
  var LITE = {
    tool: 'https://drive.google.com/file/d/15yqXaie0Xgpqfm1FXRYSFslWW9eHFKeq/view',
    pandora: { name: 'Xiaomi 17 Pro', url: 'https://drive.google.com/file/d/1JIgWYJ1qdcs8hKi9vkq4GtPwzqHT2V5J/view' },
    popsicle: { name: 'Xiaomi 17 Pro Max', url: 'https://drive.google.com/file/d/1TY7yfIZCjaidPq0lToDQaUeUdgtukQhv/view' }
  };
  /** Lisanslı = hesap aktif ve lisans kodu tanımlı (sunucudaki isLicensed_ ile aynı kural). */
  function isLicensed(p) { return !!(p && p.active); }

  function renderLite(p) {
    var rom = LITE[p.device];
    // Lite yalnızca lisansı olmayan üyeye; lisanslı müşteri Prime bölümünü kullanır.
    $('pLite').hidden = !rom || isLicensed(p);
    if (!rom) return;
    $('pLiteRomSub').textContent = rom.name + ' · 7z';
    $('pLiteRom').href = rom.url;
    $('pLiteTool').href = LITE.tool;
    // Lisanslı müşteri zaten Prime; ödeme bekleyen ise IBAN kutusuna götürülür.
    $('pLiteUp').hidden = isLicensed(p);
    $('pLiteUp').onclick = function (e) {
      e.preventDefault();
      var target = !$('pPay').hidden ? $('pPay') : $('pSerialNeed').hidden ? $('panel') : $('pSerialNeed');
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  /** IBAN'ı 4'lü gruplar hâlinde gösterir (kopyalarken boşluksuz verilir). */
  function groupIban(iban) { return String(iban).replace(/(.{4})/g, '$1 ').trim(); }

  function renderPayment(p) {
    var pay = p.payment;
    $('pPay').hidden = !pay;
    $('pIcinde').hidden = !pay;
    if (!pay) return;
    // Ödeme kutusu görünürken genel "onay bekliyor" uyarısı tekrar olmasın.
    $('pPending').hidden = true;
    $('payRom').textContent = p.deviceName || '';
    var sec = pay.paketler || null;
    var chosen = sec && sec.filter(function (o) { return o.kod === pay.secili; })[0];
    renderPackages(sec, pay.secili);
    $('payDetay').hidden = !!sec && !chosen; // paket seçilmeden IBAN gösterilmez: yanlış tutar ödenmesin
    $('payRomVer').textContent = (chosen ? chosen.surum : p.version) || '';
    $('payAmountWrap').hidden = !pay.amount || (!!sec && !chosen);
    // Büyük TL tutar; altında dolar fiyatı ve kullanılan güncel kur.
    $('payAmount').textContent = pay.amountTry || pay.amount || '';
    $('payRate').textContent = [pay.amountUsd, pay.rateNote].filter(Boolean).join(' · ');
    $('payHolder').textContent = pay.holder || '—';
    $('payBankRow').hidden = !pay.bank;
    $('payBank').textContent = pay.bank || '';
    $('payIban').textContent = groupIban(pay.iban);
    $('payIban').dataset.raw = pay.iban;
    $('payDesc').textContent = pay.description;
    $('payNote').hidden = !pay.note;
    $('payNote').textContent = pay.note || '';
    setLink($('payTelegram'), DEKONT_URL);
    state.payCode = pay.code || '';
    showPayReported();
  }

  /** OS3 ve OS4'ü ayrı satılan telefonlarda paket seçimi; fiyatlar sunucudan gelir. */
  function renderPackages(list, chosen) {
    $('payPaket').hidden = !list || !list.length;
    $('payKapali').hidden = !list || !!list.length;
    $('paySecimMsg').hidden = true;
    $('paySecenek').innerHTML = (list || []).map(function (o) {
      return '<button type="button" data-paket="' + escHtml(o.kod) + '" aria-pressed="' + (o.kod === chosen) + '"><b>' +
        escHtml(o.kod) + '</b><small>' + escHtml(o.surum) + '</small><small>' + escHtml(o.fiyat) + '</small></button>';
    }).join('') + (list && list.length ? closedPackages(list) : '');
    Array.prototype.forEach.call($('paySecenek').querySelectorAll('[data-paket]'), function (b) {
      b.addEventListener('click', function () { choosePackage(b.dataset.paket); });
    });
  }
  function choosePackage(code) {
    busy(true);
    call('apiSelectPackage', [store('get'), code]).then(renderPanel).catch(function (err) {
      $('paySecimMsg').textContent = err.message;
      $('paySecimMsg').hidden = false;
    }).then(function () { busy(false); });
  }

  /** "Ödemeyi yaptım": size bildirim gider. Aynı bildirim bir saat içinde tekrar gönderilmez. */
  var PAY_KEY = 'fmkos_odeme_bildirimi';
  var PAY_REPEAT_MS = 3600000;
  /** Dekont doğrudan sahibin Telegram hesabına gider; ona basılmadan "Ödemeyi yaptım" açılmaz. */
  var DEKONT_URL = 'https://t.me/fmkosprime?text=' + encodeURIComponent('Merhaba, FMKOS ödememi yaptım. Dekontu ekte gönderiyorum.\nKayıtlı e-postam: ');
  var DEKONT_KEY = 'fmkos_dekont';
  function dekontOpened() {
    if (!state.payCode) return false;
    if (state.dekont === state.payCode) return true;
    try { return localStorage.getItem(DEKONT_KEY) === state.payCode; } catch (e) { return false; }
  }
  function openDekont() {
    state.dekont = state.payCode;
    try { localStorage.setItem(DEKONT_KEY, state.payCode); } catch (e) { /* depolama kapalı */ }
    showPayReported();
  }
  function payReported() {
    if (state.paySent && state.paySent.code === state.payCode && Date.now() - state.paySent.time < PAY_REPEAT_MS) return true;
    try {
      var r = JSON.parse(localStorage.getItem(PAY_KEY) || 'null');
      return !!r && r.code === state.payCode && Date.now() - r.time < PAY_REPEAT_MS;
    } catch (e) { return false; }
  }
  function showPayReported() {
    var sent = payReported();
    var ready = dekontOpened();
    $('payReport').disabled = sent || !ready || !!state.paySending;
    $('payReport').classList.toggle('primary', ready && !sent);
    $('payReport').classList.toggle('ghost', !ready || sent);
    $('payTelegram').classList.toggle('primary', !ready);
    $('payTelegram').classList.toggle('ghost', ready);
    $('payReportText').textContent = sent ? 'Bildiriminiz iletildi' : '2. Ödemeyi yaptım';
    $('payAdim').hidden = sent;
    $('payAdim').textContent = ready ? 'Dekontu gönderdiyseniz şimdi “Ödemeyi yaptım” düğmesine basın.'
      : 'Önce dekontu Telegram’dan gönderin. “Ödemeyi yaptım” düğmesi ondan sonra açılır.';
    if (sent) payMessage('Teşekkürler. Dekontunuzu kontrol edip ödemenizi onayladığımızda bu sayfa kendiliğinden güncellenir.', true);
    else if ($('payReportMsg').classList.contains('ok')) payMessage('');
  }
  function payMessage(text, isOk) {
    $('payReportMsg').hidden = !text;
    $('payReportMsg').textContent = text;
    $('payReportMsg').className = 'pay-durum' + (isOk ? ' ok' : '');
  }
  function reportPayment() {
    if (state.paySending || payReported() || !dekontOpened()) return;
    var code = state.payCode;
    state.paySending = true;
    $('payReport').disabled = true;
    payMessage('');
    busy(true);
    call('apiReportPayment', [store('get')]).then(function () {
      state.paySent = { code: code, time: Date.now() };
      try { localStorage.setItem(PAY_KEY, JSON.stringify(state.paySent)); } catch (e) { /* depolama kapalı */ }
    }).catch(function (err) { payMessage(err.message); }).then(function () {
      state.paySending = false;
      busy(false);
      showPayReported();
    });
  }

  function copyField(id) {
    var el = $(id);
    var text = el.dataset.raw || el.textContent;
    var fallback = function () {
      var t = document.createElement('textarea');
      t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); toast('Kopyalandı'); } catch (e) { toast('Kopyalanamadı'); }
      document.body.removeChild(t);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Kopyalandı'); }, fallback);
    else fallback();
  }

  /** Lisans henüz tanımlanmadıysa paneli arka planda tazeler; aktif olunca butonlar kendiliğinden açılır. */
  var refreshTimer = null;
  function scheduleRefresh(p) {
    clearTimeout(refreshTimer);
    if (isLicensed(p)) return;
    refreshTimer = setTimeout(function () {
      var token = store('get');
      if (!token || !state.loggedIn) return;
      call('apiPanel', [token]).then(function (np) { renderPanel(np); }).catch(function () { scheduleRefresh(p); });
    }, p.active ? 15000 : 45000);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !state.loggedIn || !store('get')) return;
    call('apiPanel', [store('get')]).then(function (np) { renderPanel(np); }).catch(function () {});
  });

  function loadPanel(token) {
    busy(true);
    return call('apiPanel', [token]).then(function (p) {
      state.loggedIn = true;
      renderPanel(p);
      showView('panel');
      window.scrollTo(0, 0);
    }).catch(function (err) {
      state.loggedIn = false;
      // Oturum yalnızca sunucu "süresi doldu" dediğinde silinir; geçici ağ/sunucu hatasında korunur.
      if (/Oturumunuz sona erdi/.test(err.message)) store('del');
      state.email = '';
      showView('landing');
      openAuth('login');
      showMsg(err.message);
    }).then(function () { busy(false); });
  }

  function logout() {
    state.loggedIn = false;
    store('del');
    state.forumUye = null;
    if (window.FmkForum) window.FmkForum.cikis();
    state.email = '';
    clearTimeout(refreshTimer);
    state.phone = null;
    showView('landing');
    showPane('formEmail');
    window.scrollTo(0, 0);
    toast('Çıkış yapıldı');
  }

  function copyLicense() {
    var code = $('pCopy').dataset.code;
    if (!code) return;
    var fallback = function () {
      var range = document.createRange();
      range.selectNodeContents($('pLicense'));
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast(document.execCommand('copy') ? 'Lisans kodu kopyalandı' : 'Kod seçildi, Ctrl+C ile kopyalayın');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () { toast('Lisans kodu kopyalandı'); }, fallback);
    } else { fallback(); }
  }

  /* ---------- herkese açık bilgiler ---------- */
  /** OS3 ve OS4'ü ayrı satılan telefon seçilince kayıt formunda sürüm sorulur. */
  function renderRegPackages() {
    var device = document.querySelector('input[name=regDevice]:checked');
    var list = device && state.secenek[device.value];
    $('regSurum').hidden = !list || list.length < 2; // tek surum kendiliginden secilir, sorulmaz
    $('regDigerKutu').hidden = !device || device.value !== 'diger';
    var chosen = device ? regPackage(device.value) : '';
    $('regSecenek').innerHTML = list ? list.map(function (o) {
      return '<button type="button" data-paket="' + escHtml(o.kod) + '" aria-pressed="' + (o.kod === chosen) + '"><b>' +
        escHtml(o.kod) + '</b><small>' + escHtml(o.surum) + '</small></button>';
    }).join('') + closedPackages(list) : '';
  }

  var ANNOUNCE_KEY = 'fmkos_duyuru_kapali';
  function closedAnnouncement() {
    try { return localStorage.getItem(ANNOUNCE_KEY); } catch (e) { return null; }
  }
  function closeAnnouncement() {
    $('announce').hidden = true;
    try { localStorage.setItem(ANNOUNCE_KEY, $('announceText').textContent); } catch (e) { /* depolama kapalı */ }
  }

  /** Satışı durdurulan cihaz sunucunun sürüm listesinde yer almaz; kartı ve kayıt seçeneği kapanır. */
  function applySales(versions) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-device-card]'), function (card) {
      var isOpen = !!versions[card.dataset.deviceCard], button = card.querySelector('[data-auth]');
      card.classList.toggle('kapali', !isOpen);
      button.disabled = !isOpen;
      button.textContent = isOpen ? 'Bu cihazla başla' : 'Satış durduruldu';
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name=regDevice]'), function (radio) {
      if (radio.value === 'diger') return; // listede olmayan telefon her zaman seçilebilir
      radio.disabled = !versions[radio.value];
      if (radio.disabled) radio.checked = false;
    });
  }

  function applyPublic(info) {
    if (info.version) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-version]'), function (el) {
        // data-version="nezha" gibi cihaza özel sürüm; boşsa genel sürüm.
        var own = el.dataset.version && info.versions ? info.versions[el.dataset.version] : '';
        // İki sürümü de satılan telefonun kartında ikisi birden görünür.
        var iki = el.dataset.version && info.secenek && info.secenek[el.dataset.version];
        el.textContent = !iki ? own || info.version : iki.length === 1 ? iki[0].surum : iki.map(function (o) { return o.kod; }).join(' ve ') + ' seçeneği';
      });
    }
    if (info.secenek) state.secenek = info.secenek;
    if (info.versions) applySales(info.versions);
    renderRegPackages();
    var telegram = info.telegram || DEFAULT_TELEGRAM;
    Array.prototype.forEach.call(document.querySelectorAll('[data-telegram]'), function (el) {
      el.href = telegram;
    });
    // Duyuru: baştaki/sondaki ünlemler ayıklanır. Kapatılan duyuru, metni değişene kadar tekrar çıkmaz.
    var text = String(info.announcement || '').replace(/^[!\s]+|[!\s]+$/g, '');
    var link = text.match(/^(.*\S)\s*\[([^\[\]>]+)>\s*([a-z]+)\s*\]$/);
    $('announceText').textContent = link ? link[1] : text;
    $('announceGo').hidden = !link;
    $('announceGo').textContent = link ? link[2].trim() : '';
    $('announceGo').dataset.in = link ? link[3] : '';
    $('announce').hidden = !text || closedAnnouncement() === text;
  }

  /* ---------- olaylar ---------- */
  function bindRegPackages() {
    Array.prototype.forEach.call(document.querySelectorAll('input[name=regDevice]'), function (r) { r.addEventListener('change', renderRegPackages); });
    $('regSecenek').addEventListener('click', function (e) {
      var b = e.target.closest('[data-paket]');
      if (!b) return;
      state.regPaket = b.dataset.paket;
      renderRegPackages();
      $('regSecenek').querySelector('[aria-pressed=true]').focus();
    });
  }
  function bindOtp() {
    var otp = $('otp');
    otp.addEventListener('input', function (e) {
      var inputs = otpInputs();
      var index = inputs.indexOf(e.target);
      var digits = e.target.value.replace(/\D/g, '');
      e.target.value = digits.slice(0, 1);
      if (digits && index < CODE_LENGTH - 1) inputs[index + 1].focus();
      if (otpValue().length === CODE_LENGTH) submitCode();
    });
    otp.addEventListener('keydown', function (e) {
      var inputs = otpInputs();
      var index = inputs.indexOf(e.target);
      if (e.key === 'Backspace' && !e.target.value && index > 0) inputs[index - 1].focus();
    });
    otp.addEventListener('paste', function (e) {
      e.preventDefault();
      var text = (e.clipboardData || window.clipboardData).getData('text');
      fillOtp(text.replace(/\D/g, '').slice(0, CODE_LENGTH));
    });
  }

  function bind() {
    document.addEventListener('keydown', authKeys);
    $('menuBtn').addEventListener('click', function () { setMenu(!$('navLinks').classList.contains('acik')); });
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-kapat]')) { closeAuth(); return; }
      if (!e.target.closest('#ustMenu')) closeMenu();
      var go = e.target.closest('[data-go]');
      if (go) { showView('landing'); goTo(go.dataset.go); return; }
      var auth = e.target.closest('[data-auth]');
      if (auth) {
        // Oturum açıkken giriş/kayıt butonları tekrar giriş istemez, panele götürür.
        if (state.loggedIn) { openPanel(); return; }
        openAuth(auth.dataset.auth, auth.dataset.device);
        return;
      }
      var copy = e.target.closest('[data-copy]');
      if (copy) { copyField(copy.dataset.copy); return; }
      var tab = e.target.closest('[data-tab]');
      if (tab) showPane(tab.dataset.tab === 'register' ? 'formRegister' : 'formEmail');
    });

    $('formEmail').addEventListener('submit', function (e) { e.preventDefault(); requestCode(); });
    $('loginPass').addEventListener('input', function () { $('loginBtn').textContent = this.value ? 'Giriş yap' : 'Kod gönder'; });
    $('pPassBtn').addEventListener('click', savePassword);
    $('temaBtn').addEventListener('click', function () {
      var acik = document.documentElement.getAttribute('data-tema') !== 'acik';
      if (acik) document.documentElement.setAttribute('data-tema', 'acik'); else document.documentElement.removeAttribute('data-tema');
      try { localStorage.setItem('fmkos_tema', acik ? 'acik' : 'koyu'); } catch (e) { /* depolama kapalı */ }
    });
    $('formCode').addEventListener('submit', function (e) { e.preventDefault(); submitCode(); });
    $('formRegister').addEventListener('submit', function (e) { e.preventDefault(); submitRegister(); });
    $('changeEmail').addEventListener('click', function () { state.email = ''; showPane('formEmail'); $('loginEmail').focus(); });
    $('resend').addEventListener('click', function () { $('loginEmail').value = state.email || $('loginEmail').value; requestCode(true); });
    $('navLogout').addEventListener('click', logout);
    $('announceClose').addEventListener('click', closeAnnouncement);
    $('pCopy').addEventListener('click', copyLicense);
    $('payReport').addEventListener('click', reportPayment);
    $('payTelegram').addEventListener('click', openDekont);
    bindOtp();
    bindRegPackages();
    bindSerialReader();
  }

  /* ---------- seri no oku (WebUSB) ---------- */
  // Telefonun ADB arayuzu USB tanimlayicisindaki seri numarasini verir; bu, kurulum aracinin
  // "adb devices" ile okudugu seriyle ayni oldugundan uretilen lisans aktivasyonda birebir eslesir.
  var ADB_IF = { classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 };

  var SERIAL_RE = /^[A-Za-z0-9]{6,24}$/;
  /** Telefon/tablet tarayıcısı: WebUSB ile kendi serisini okuyamaz; seri panelden bilgisayarla eklenir. */
  var IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  var HAS_USB = !!(navigator.usb && navigator.usb.requestDevice) && !IS_MOBILE;

  function escHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  function serialStatus(hintEl, msg, kind) {
    if (!hintEl) return;
    hintEl.innerHTML = msg;
    hintEl.className = 'serial-hint' + (kind ? ' ' + kind : '');
  }

  function hasSerial(dev) { return dev && SERIAL_RE.test(String(dev.serialNumber || '').trim()); }

  /**
   * ADB arayüzündeki seri numarasını okur. Bu sitenin daha önce izin aldığı telefon takılıysa
   * seçim penceresi hiç açılmadan doğrudan okunur; ilk seferde tarayıcının kendi penceresi çıkar
   * (güvenlik gereği konumu ve görünümü site tarafından değiştirilemez).
   */
  function readAdbSerial(onPicker) {
    return navigator.usb.getDevices().then(function (list) {
      var known = list.filter(hasSerial);
      if (known.length === 1) return known[0];
      onPicker();
      return navigator.usb.requestDevice({ filters: [ADB_IF] });
    }).then(function (dev) {
      var sn = String((dev && dev.serialNumber) || '').trim();
      if (!SERIAL_RE.test(sn)) {
        var e = new Error('noserial'); e.name = 'NoSerial'; throw e;
      }
      return sn;
    });
  }

  function serialError(err) {
    if (err && err.name === 'NotFoundError') {
      return 'Telefon seçilmedi ya da listede görünmedi. <b>USB hata ayıklama</b> açık mı ve telefondaki izin sorusunu onayladınız mı? Aşağıdaki adımlara göz atın.';
    }
    if (err && err.name === 'NoSerial') {
      return 'Telefon bulundu ama seri okunamadı. Telefonda <b>USB hata ayıklama</b> açık olmalı.';
    }
    if (err && (err.name === 'SecurityError' || err.name === 'NetworkError')) {
      return 'Telefon başka bir program tarafından kullanılıyor olabilir. ADB/Mi Flash/Kurulum Aracı\'nı kapatıp tekrar deneyin.';
    }
    return 'Telefon okunamadı. Kabloyu kontrol edip tekrar deneyin.';
  }

  /** data-serial-btn düğmelerini bağlar; okunan seri hedef alana yazılır, onRead varsa çağrılır. */
  function bindSerialButton(btn, onRead) {
    var input = $(btn.dataset.serialBtn);
    var box = btn.closest('#serialDesktop, .serial-need');
    var hint = box && box.querySelector('[data-serial-hint]');
    btn.title = 'Telefonu USB ile bağlayın (USB hata ayıklama açık). Seri numarası otomatik okunur.';
    if (!HAS_USB) {
      btn.disabled = true;
      serialStatus(hint, 'Bu tarayıcı USB ile telefon okuyamıyor. Bilgisayarda <b>Chrome</b> veya <b>Edge</b> kullanın.', 'warn');
      return;
    }
    btn.addEventListener('click', function () {
      btn.disabled = true;
      serialStatus(hint, 'Telefon aranıyor…');
      readAdbSerial(function () {
        serialStatus(hint, 'Tarayıcının açtığı küçük pencereden telefonunuzu seçip <b>Bağlan</b>\'a basın.');
      }).then(function (sn) {
        input.value = sn;
        input.closest('.serial-row').classList.add('done');
        serialStatus(hint, '✓ Seri numarası okundu: <b>' + escHtml(sn) + '</b>', 'ok');
        if (onRead) onRead(sn, hint);
      }).catch(function (err) {
        serialStatus(hint, serialError(err), 'warn');
        var help = box && box.querySelector('.usb-help');
        if (help && err && err.name !== 'SecurityError') help.open = true;
      }).then(function () { btn.disabled = false; });
    });
  }

  function bindSerialReader() {
    $('serialDesktop').hidden = IS_MOBILE;
    $('serialMobile').hidden = !IS_MOBILE;
    $('serialManual').addEventListener('click', function () {
      var input = $('regSerial');
      input.readOnly = false;
      input.placeholder = 'ör. 1a2b3c4d';
      input.focus();
    });
    bindSerialButton($('readSerial'));
    bindSerialButton(document.querySelector('[data-serial-btn="pSerialInput"]'), function (sn, hint) {
      busy(true);
      call('apiSetSerial', [store('get'), sn]).then(function (p) {
        renderPanel(p);
        toast('Seri numarası kaydedildi');
      }).catch(function (err) {
        serialStatus(hint, escHtml(err.message), 'warn');
      }).then(function () { busy(false); });
    });
  }

  /* ---------- güncelleme (lisanslı cihaza ait paket, Ayarlar sayfasındaki sürüm) ---------- */
  function updEsc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }

  /** Lisans sahibi kendi cihazının güncel sürümünü ve paketini otomatik görür; bağlantı/denetim yok. */
  /* ---------- Güncelleme denetimi: telefondaki sürüm ADB ile okunur, sitedeki son sürümle kıyaslanır ---------- */
  var ADB_BUNDLE = 'adb.js?v=3'; // dosya değişince artır: tarayıcı eskisini saklamasın
  /* Tek bağlantıda okunanlar: R numaralı satır | sürüm | OS hattı | model | parmak izi | R56'yı tanıtan dosya */
  var VERSION_QUERY = 'ro.fmkos.surum; echo "|"; getprop ro.mi.os.version.incremental; echo "|"; getprop ro.mi.os.version.name; ' +
    'echo "|"; getprop ro.product.device; echo "|"; getprop ro.product.build.fingerprint; ' +
    'echo "|"; md5sum /system_ext/app/ModemTestBox/ModemTestBox.apk 2>/dev/null';
  var R56_FILE = '2a5b9a22d8005cfd5a5f5c210e91e962';
  var UPD_DEVICES = { pandora: 'Xiaomi 17 Pro', popsicle: 'Xiaomi 17 Pro Max', nezha: 'Xiaomi 17 Ultra', xuanyuan: 'Xiaomi 15 Ultra', hongkong: 'Xiaomi 18 Pro', madrid: 'Xiaomi 18 Pro Max' };

  /** Sürümün sonundaki derleme numarası: "OS3.0.570.0.FMK-R56" / "... R56" -> 56. Yoksa 0. */
  function buildNo(v) {
    var m = String(v || '').match(/r\s*(\d+)\s*$/i);
    return m ? Number(m[1]) : 0;
  }
  function baseVer(v) { return String(v || '').replace(/[\s-]*r\s*\d+\s*$/i, '').trim().toUpperCase(); }
  function verName(v, no) { return updEsc(v) + (no ? ' R' + no : ''); }

  /** FMKOS sürüm adı mı? "...FMK", "OS4.1.5.7.TR" ya da soneksiz "OS3.95.27.23". Stok Xiaomi adı bölge koduyla biter (.WBLCNXM). */
  function isFmkos(v) { return /^OS\d+(\.\d+)+(\.(FMK|TR))?$/i.test(String(v || '').trim()); }

  /** "OS4.0.57.0.FMK" -> "OS4". */
  function osLine(v) {
    var m = String(v || '').match(/OS\s*(\d+)/i);
    return m ? 'OS' + m[1] : '';
  }

  /** Telefondan okunan ham metin -> { ver, no, line, dev }. Eski paketlerde R satırı yoktur; dosyadan/parmak izinden tanınır. */
  function parsePhone(raw) {
    var x = String(raw || '').split('|').map(function (t) { return t.trim(); });
    // Numara satırı "...-R7", Ultra ve 18 paketlerinde "...-G11" / "...-P9" biçimindedir.
    var ver = x[1] || String(x[0] || '').replace(/-[RGP]\d+$/, ''), line = osLine(x[2] || ver), no = buildNo(x[0]) || Number((String(x[0] || '').match(/-[GP](\d{1,6})$/) || [])[1] || 0);
    if (!no && line === 'OS4') no = Number((String(x[4] || '').match(/\.FMK[GP](\d+):/) || [])[1] || 0);
    if (!no && line === 'OS3' && String(x[5] || '').indexOf(R56_FILE) === 0) no = 56;
    return { ver: ver, no: no, line: line, dev: x[3] || '' };
  }

  /** Telefonun OS hattındaki son sürüm ve bağlantı; farklı hattın paketi asla önerilmez. list = surumler.json */
  function pickTarget(u, ph, list) {
    // Sunucu paketi bağlantıdan tanıdıysa tek doğru kaynak odur; tanıyamadıysa (eksik) eski yönteme dönülür.
    var auto = u.paketler && u.paketler.hat && u.paketler.hat[ph.line];
    if (auto) return { ver: auto.surum, no: auto.no, url: auto.url, full: !!auto.tamPaket };
    if (u.paketler && !u.paketler.eksik) return null;
    var own = osLine(u.latest) === ph.line, dual = list[u.code + '-OS3'] && list[u.code + '-OS4'];
    var sheet = own ? u.latest : (ph.line === 'OS4' ? u.latestOs4 : '');
    var url = own ? u.url : (ph.line === 'OS4' ? u.urlOs4 : '');
    var l = list[u.code + '-' + ph.line];
    if (!sheet && !l) return null;
    var useList = l && (!sheet || l.no >= buildNo(sheet));
    var t = { ver: useList ? l.surum : baseVer(sheet), no: useList ? l.no : buildNo(sheet), url: url, full: false };
    // yalnız tam paketi olan telefon: tek OS hattı varsa ROM bağlantısı doğru pakettir
    if (!url && l && !l.guncelleme && !dual && u.romUrl) { t.url = u.romUrl; t.full = true; }
    return t;
  }

  function isOutdated(ph, t) {
    if (t.no) return ph.no < t.no;
    return !ph.no && baseVer(ph.ver) !== baseVer(t.ver);
  }

  /** Kurulum aracı paneli "#surum=OS3.0.570.0.FMK&no=45&cihaz=popsicle" ile açar; telefon yeniden okunmaz. */
  var TOOL_KEY = 'fmk_arac_surum';
  function readToolVersion() {
    try {
      var m = location.hash.match(/^#surum=(OS\d+(?:\.\d+)+(?:\.(?:FMK|TR))?)&no=(\d{1,6})&cihaz=([a-z]{3,20})$/);
      if (m) {
        sessionStorage.setItem(TOOL_KEY, JSON.stringify({ ver: m[1], no: Number(m[2]), line: osLine(m[1]), dev: m[3] }));
        history.replaceState(null, '', location.pathname + location.search);
      }
      return JSON.parse(sessionStorage.getItem(TOOL_KEY) || 'null');
    } catch (e) { return null; }
  }
  readToolVersion();

  function loadVersionList() {
    return fetch('https://fmkos.github.io/surumler.json?t=' + Date.now(), { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  }

  function updShow(msg, kind) {
    $('updBox').className = 'upd-status upd-bar' + (kind ? ' ' + kind : '');
    $('updStatus').innerHTML = msg;
  }

  function renderUpdate(p) {
    var card = $('pUpdateCard');
    card.hidden = !p.active;
    if (!p.active) return;
    state.update = {
      code: p.device || '',
      romUrl: p.romUrl || '',
      paketler: p.paketler || null,
      hatlar: p.hatlar || null,
      latest: p.latestVersion || p.version || '',
      url: p.updateUrl || '',
      latestOs4: p.latestVersionOs4 || '',
      urlOs4: p.updateUrlOs4 || '',
      device: p.deviceName || ''
    };
    $('btnUpdateDownload').hidden = true;
    $('btnCheckUpdate').hidden = false;
    bindUpdate();
    updShow((state.update.device ? updEsc(state.update.device) + ' · ' : '') + 'Telefonunuzu bağlayıp denetleyin. Yüklü sürümünüz okunur, size uygun güncelleme gösterilir.', '');
    var tool = readToolVersion();
    if (tool) {
      try { sessionStorage.removeItem(TOOL_KEY); } catch (e) { /* depolama kapalı */ }
      handleVersion(tool).then(function () { card.scrollIntoView({ block: 'center' }); });
    } else if (state.phone) {
      handleVersion(state.phone); // panel arka planda yenilenince sonuç kaybolmasın
    }
  }

  function handleVersion(ph) {
    state.phone = ph;
    return loadVersionList().then(function (list) { showVersion(ph, list || {}); });
  }

  function showVersion(ph, list) {
    var u = state.update || {};
    var phone = 'Telefonunuzdaki sürüm: <b>' + (ph.ver ? verName(ph.ver, ph.no) : 'okunamadı') + '</b>';
    if (!ph.ver) return updShow(phone + '<br>Kabloyu çıkarıp takın ve tekrar deneyin; olmazsa destek ile iletişime geçin.', 'warn');
    if (!isFmkos(ph.ver)) return updShow(phone + '<br>Bu telefonda FMKOS yüklü değil. Kurulum için tam ROM paketini kullanın.', 'warn');
    if (/^OS3\.0\.55\./.test(ph.ver)) return updShow(phone + '<br>Telefonda FMKOS Lite yüklü. Güncelleme denetimi Prime sürümler içindir.', 'warn');
    if (UPD_DEVICES[ph.dev] && u.code && ph.dev !== u.code) {
      return updShow('Bağlı telefon <b>' + UPD_DEVICES[ph.dev] + '</b>, hesabınız ise <b>' + updEsc(u.device || u.code) + '</b> için kayıtlı. Yanlış paket inmemesi için güncelleme gösterilmedi.', 'warn');
    }
    if (u.hatlar && ph.line && u.hatlar.indexOf(ph.line) < 0) {
      return updShow(phone + '<br>Satın aldığınız paket <b>' + updEsc(u.hatlar.join(' + ')) + '</b>. ' + updEsc(ph.line) + ' için destek ile iletişime geçin.', 'warn');
    }
    var t = pickTarget(u, ph, list);
    if (!t) return updShow(phone + '<br>' + updEsc(ph.line || 'Bu') + ' sürümünüz için henüz yayımlanmış bir güncelleme yok.', 'ok');
    if (!isOutdated(ph, t)) return updShow(phone + '<br><b>Sisteminiz güncel.</b> Yeni bir sürüm yok.', 'ok');
    var msg = phone + '<br>Yeni bir sürüm var: <b>' + verName(t.ver, t.no) + '</b>';
    if (!t.url) return updShow(msg + '<br>İndirme bağlantısı henüz hazır değil; lütfen destek ile iletişime geçin.', 'new');
    var a = $('btnUpdateDownload');
    a.href = t.url;
    a.hidden = false;
    updShow(msg + (t.full ? ' (tam paket; kurulum aracında "Sistemi yeniden yükle" ile verileriniz korunur)' : '') + ' — indirmek için tıklayın.', 'new');
  }

  function bindUpdate() { var b = $('btnCheckUpdate'); if (b && !b.dataset.bound) { b.dataset.bound = '1'; b.addEventListener('click', checkUpdate); } }

  /* Telefonu kurulum aracı tutuyorsa sürüm araçtan sorulur (yalnız bu bilgisayar; seri numarası gelmez). */
  var TOOL_URL = 'http://127.0.0.1:47615/surum';
  var TOOL_RETRY_MS = 2000;

  function askTool(stopped) {
    return fetch(TOOL_URL, { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .catch(function () { return null; }) // araç kapalı ya da eski sürüm
      .then(function (d) {
        if (d && d.ok && /^OS\d+(\.\d+)+(\.[A-Z]+)?$/.test(d.surum) && /^[a-z]{3,20}$/.test(d.cihaz)) {
          return { ver: d.surum, no: Number(d.no) || 0, line: osLine(d.surum), dev: d.cihaz };
        }
        if (stopped()) return null;
        return new Promise(function (ok) { setTimeout(ok, TOOL_RETRY_MS); }).then(function () { return stopped() ? null : askTool(stopped); });
      });
  }

  /* ---------- IMEI denetimi: fabrika IMEI (ro.ril.oem) ile kullanılan IMEI (ro.ril.miui + telefon servisi) ADB ile okunur ---------- */
  var IMEI_QUERY = 'ro.ril.oem.imei1; echo "|"; getprop ro.ril.oem.imei2; echo "|"; getprop persist.radio.imei1; echo "|"; ' +
    'getprop persist.radio.imei2; echo "|"; getprop ro.ril.miui.imei0; echo "|"; getprop ro.ril.miui.imei1; echo "|"; ' +
    'getprop ro.product.model; echo "|"; getprop ro.product.device; echo "|"; service call iphonesubinfo 1 s16 com.android.shell 2>/dev/null';
  var IMEI_RE = /^\d{15}$/;

  function imeiOf(v) { v = String(v || '').trim(); return IMEI_RE.test(v) ? v : ''; }

  /** "Result: Parcel(... '3.5.6.7...' )" -> 15 haneli IMEI */
  function apiImeiOf(raw) {
    var d = (String(raw || '').match(/'([^']*)'/g) || []).join('').replace(/[^0-9]/g, '');
    var m = d.match(/\d{15}/);
    return m ? m[0] : '';
  }

  /** Telefondan okunan ham metin -> sunucuya giden okuma (karar sunucuda verilir). */
  function parseImei(raw) {
    var x = String(raw || '').split('|');
    return {
      fab1: imeiOf(x[0]) || imeiOf(x[2]), fab2: imeiOf(x[1]) || imeiOf(x[3]),
      kul1: imeiOf(x[4]), kul2: imeiOf(x[5]), api: apiImeiOf(x.slice(8).join('|')),
      model: String(x[6] || '').trim().slice(0, 40), kod: String(x[7] || '').trim().slice(0, 20)
    };
  }

  function imeiShow(msg, kind) {
    $('imeiBox').className = 'upd-status upd-bar' + (kind ? ' ' + kind : '');
    $('imeiStatus').innerHTML = msg;
  }

  function imeiRow(ad, f, k) {
    var s = !(f && k) ? '<td>?</td>' : f === k ? '<td class="esit">EŞİT</td>' : '<td class="farkli">FARKLI</td>';
    return '<tr><td>' + ad + '</td><td class="mono">' + escHtml(f || '-') + '</td><td class="mono">' + escHtml(k || '-') + '</td>' + s + '</tr>';
  }

  function imeiTable(o) {
    $('imeiSonuc').innerHTML = '<table><thead><tr><th></th><th>Fabrika kaydı</th><th>Şu an kullanılan</th><th>Sonuç</th></tr></thead><tbody>' +
      imeiRow('IMEI 1', o.fab1, o.kul1 || o.api) + imeiRow('IMEI 2', o.fab2, o.kul2) + '</tbody></table>' +
      '<p class="bilgi">' + escHtml(o.model || '-') + (o.kod ? ' (' + escHtml(o.kod) + ')' : '') +
      ' · Telefonun bildirdiği IMEI 1: <span class="mono">' + escHtml(o.api || '-') + '</span></p>';
    $('imeiSonuc').hidden = false;
  }

  var IMEI_KIND = { TEMIZ: 'ok', DEGISTIRILMIS: 'bad', BELIRSIZ: 'warn' };
  var IMEI_TITLE = { TEMIZ: '✓ Cihaz orijinal — ROM kurulabilir', DEGISTIRILMIS: '⛔ IMEI değiştirilmiş — ROM kurulamaz', BELIRSIZ: '⚠ Sonuç belirsiz' };

  function imeiKotaGoster(k) {
    state.imeiKota = k;
    var biten = k.kalan <= 0;
    $('imeiKota').innerHTML = biten
      ? '<b>Sorgu hakkınız kalmadı.</b> Daha fazla sorgu için destekten ek hak satın alın.'
      : 'Kalan sorgu hakkınız: <b>' + k.kalan + '</b> (bu ' + (k.donem || 'ay') + ' ' + k.ayKalan + '/' + k.aylik + (k.ek ? ' + ' + k.ek + ' ek hak' : '') + ')';
    $('imeiSatin').hidden = !biten && k.kalan > 1;
    $('btnImei').disabled = biten;
  }

  function imeiKotaOku() {
    call('apiImeiQuota', [store('get')]).then(imeiKotaGoster, function () { $('imeiKota').textContent = 'Sorgu hakkı okunamadı.'; });
  }

  function checkImei() {
    var btn = $('btnImei');
    $('imeiSonuc').hidden = true;
    $('btnImeiPdf').hidden = true;
    state.imeiSon = null;
    if (state.imeiKota && state.imeiKota.kalan <= 0) return imeiShow('Sorgu hakkınız kalmadı. Daha fazla sorgu için destekten <b>ek sorgu hakkı satın alın</b>.', 'warn');
    if (!HAS_USB) return imeiShow('Bu cihaz veya tarayıcı telefona bağlanamıyor. Denetimi <b>bilgisayarda Chrome ya da Edge</b> ile yapın.', 'warn');
    btn.disabled = true;
    imeiShow('Telefon bağlanıyor… Açılan listeden telefonunuzu seçip <b>Bağlan</b>a basın. Telefonda <b>"USB hata ayıklamaya izin verilsin mi?"</b> çıkarsa <b>İzin ver</b>e dokunun.', 'busy');
    var okunan = null;
    import(new URL(ADB_BUNDLE, location.href).href)
      .then(function (lib) {
        return lib.readProp(IMEI_QUERY, { bekliyor: function () { imeiShow('Telefon hazırlanıyor, kabloyu çıkarmayın…', 'busy'); } });
      })
      .then(function (r) {
        okunan = parseImei(r && r.value);
        imeiTable(okunan);
        imeiShow('Okundu, değerlendiriliyor…', 'busy');
        okunan.seri = (r && r.serial) || '';
        return call('apiImeiReport', [store('get'), okunan, (r && r.serial) || '']);
      })
      .then(function (s) {
        imeiShow('<b>' + escHtml(IMEI_TITLE[s.durum] || s.durum) + '</b><br>' + escHtml(s.aciklama || '') + (s.hakDusmedi ? '<br>Bu denemeden hak düşmedi.' : ''), IMEI_KIND[s.durum] || 'warn');
        if (s.kota) imeiKotaGoster(s.kota);
        if (!s.hakDusmedi) {
          var zaman = new Date();
          state.imeiSon = { okuma: okunan, durum: s.durum, zaman: zaman, ad: state.panelAd || '', eposta: state.panelEposta || '',
            no: imeiRaporNo(okunan, zaman) };
          $('btnImeiPdf').hidden = false;
        }
      })
      .catch(function (err) {
        var t = (err && err.message) || '';
        if (okunan) { $('imeiSonuc').hidden = true; imeiKotaOku(); return imeiShow(escHtml(t), 'warn'); }
        if (t === 'mesgul') return imeiShow('Telefona bağlanılamadı. Kabloyu çıkarıp takın; adb, Mi Flash, kurulum aracı veya panelin açık olduğu diğer sekmeleri kapatıp tekrar deneyin.', 'warn');
        if (t === 'izin-bekliyor') return imeiShow('Telefonda izin verilmedi. Ekranı açın, tekrar <b>IMEI denetle</b>ye basın ve <b>İzin ver</b>e dokunun.', 'warn');
        if ((err && err.name) === 'NotFoundError' || t === 'secilmedi') return imeiShow('Telefon seçilmedi ya da listede görünmedi. Kabloyu takıp <b>USB hata ayıklama</b>yı açın, sonra tekrar deneyin.', 'warn');
        imeiShow('Telefon okunamadı. Telefondaki izin penceresini onaylayın; açık bir adb ya da kurulum aracı varsa kapatıp tekrar deneyin.', 'warn');
      })
      .then(function () { btn.disabled = !!(state.imeiKota && state.imeiKota.kalan <= 0); });
  }

  /* ---------- IMEI denetim raporu: yazdırma penceresinden PDF olarak kaydedilir ---------- */
  var IMEI_RAPOR_SONUC = {
    TEMIZ: { renk: '#0a7a4f', zemin: '#e6f6ef', baslik: 'IMEI FABRİKA KAYDIYLA EŞLEŞİYOR', alt: 'IMEI değişikliği izine rastlanmadı. Cihaza FMKOS ROM kurulabilir.' },
    DEGISTIRILMIS: { renk: '#b3261e', zemin: '#fdecea', baslik: 'IMEI FABRİKA KAYDINDAN FARKLI', alt: 'Cihazın kullandığı IMEI, üretimde yazılan IMEI ile aynı değil. Cihaza FMKOS ROM kurulamaz.' },
    BELIRSIZ: { renk: '#8a5a00', zemin: '#fff4dc', baslik: 'SONUÇ BELİRSİZ', alt: 'Kayıtlar kesin bir sonuç vermedi. ROM kurmadan önce destekle iletişime geçin.' }
  };

  function imeiRaporNo(o, t) {
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var iz = String(o.seri || o.fab1 || '').replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase() || '0000';
    return 'FMK-IMEI-' + t.getFullYear() + pad(t.getMonth() + 1) + pad(t.getDate()) + '-' + pad(t.getHours()) + pad(t.getMinutes()) + pad(t.getSeconds()) + '-' + iz;
  }

  function imeiRaporHtml(r) {
    var o = r.okuma, s = IMEI_RAPOR_SONUC[r.durum] || IMEI_RAPOR_SONUC.BELIRSIZ, t = r.zaman;
    var tarih = t.toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }) + ' ' + t.toLocaleTimeString('tr-TR');
    var e = escHtml, d = function (v) { return e(v || '—'); };
    var es = function (a, b) { return !(a && b) ? '<span class="g">—</span>' : a === b ? '<span class="ok">Eşit</span>' : '<span class="no">Farklı</span>'; };
    return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>' + e(r.no) + '</title><style>' +
      '@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:11pt/1.45 "Segoe UI",Arial,sans-serif;color:#1d2433;margin:0}' +
      '.ust{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #ff5a1f;padding-bottom:10px}' +
      '.marka{font-size:22pt;font-weight:800;letter-spacing:.02em}.marka b{color:#ff5a1f}.ust small{display:block;color:#667;font-size:9pt}' +
      '.no{text-align:right;font-size:9pt;color:#445}.no b{display:block;font:700 11pt Consolas,monospace;color:#1d2433}' +
      'h1{font-size:15pt;margin:18px 0 4px;text-transform:uppercase;letter-spacing:.04em}.lead{color:#556;margin:0 0 14px;font-size:9.5pt}' +
      '.sonuc{border:2px solid ' + s.renk + ';background:' + s.zemin + ';border-radius:8px;padding:12px 16px;margin:12px 0 16px}' +
      '.sonuc b{display:block;color:' + s.renk + ';font-size:14pt;letter-spacing:.03em}.sonuc span{color:#333}' +
      'h2{font-size:10.5pt;text-transform:uppercase;letter-spacing:.06em;color:#ff5a1f;margin:16px 0 6px;border-bottom:1px solid #e3e6ee;padding-bottom:3px}' +
      'table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border:1px solid #dfe3ec;text-align:left;font-size:10pt}th{background:#f3f5f9;font-weight:600;width:34%}' +
      '.k td,.k th{width:auto}.k thead th{background:#1d2433;color:#fff}.m{font-family:Consolas,monospace;letter-spacing:.03em}' +
      '.ok{color:#0a7a4f;font-weight:700}.no-{}.no{}span.no{color:#b3261e;font-weight:700}.g{color:#999}' +
      '.not{font-size:8.5pt;color:#556;border-top:1px solid #e3e6ee;margin-top:18px;padding-top:8px}.not p{margin:3px 0}' +
      '.imza{display:flex;justify-content:space-between;margin-top:22px;font-size:9pt;color:#445}.imza div{width:45%;border-top:1px solid #99a;padding-top:4px}' +
      '</style></head><body>' +
      '<div class="ust"><div><div class="marka">FMK<b>OS</b> Prime</div><small>Cihaz Denetim Hizmeti · miuiforum.tr/fmkos</small></div>' +
      '<div class="no">Rapor No<b>' + e(r.no) + '</b>' + e(tarih) + '</div></div>' +
      '<h1>IMEI Denetim Raporu</h1><p class="lead">Bu rapor, cihazın USB bağlantısıyla doğrudan kendi sistem kayıtlarından okunan bilgilerle otomatik olarak düzenlenmiştir. Cihazda hiçbir değişiklik yapılmamıştır.</p>' +
      '<div class="sonuc"><b>' + s.baslik + '</b><span>' + e(s.alt) + '</span></div>' +
      '<h2>Cihaz Bilgileri</h2><table>' +
      '<tr><th>Model</th><td>' + d(o.model) + '</td></tr><tr><th>Cihaz kod adı</th><td>' + d(o.kod) + '</td></tr>' +
      '<tr><th>Seri numarası</th><td class="m">' + d(o.seri) + '</td></tr>' +
      '<tr><th>Denetim tarihi</th><td>' + e(tarih) + '</td></tr></table>' +
      '<h2>IMEI Karşılaştırması</h2><table class="k"><thead><tr><th></th><th>Fabrika kaydı</th><th>Şu an kullanılan</th><th>Sonuç</th></tr></thead><tbody>' +
      '<tr><th>IMEI 1</th><td class="m">' + d(o.fab1) + '</td><td class="m">' + d(o.kul1 || o.api) + '</td><td>' + es(o.fab1, o.kul1 || o.api) + '</td></tr>' +
      '<tr><th>IMEI 2</th><td class="m">' + d(o.fab2) + '</td><td class="m">' + d(o.kul2) + '</td><td>' + es(o.fab2, o.kul2) + '</td></tr></tbody></table>' +
      '<table style="margin-top:6px"><tr><th>Telefonun bildirdiği IMEI</th><td class="m">' + d(o.api) + '</td></tr></table>' +
      '<h2>Talep Eden</h2><table><tr><th>Ad Soyad</th><td>' + d(r.ad) + '</td></tr><tr><th>Hesap</th><td>' + d(r.eposta) + '</td></tr></table>' +
      '<div class="imza"><div>Düzenleyen: FMKOS Prime otomatik denetim sistemi</div><div>Gizlilik: Bu rapor yalnızca talep edenin bilgisayarında oluşturulmuştur; IMEI bilgileri FMKOS sunucularında saklanmaz</div></div>' +
      '<div class="not"><p><b>Yöntem:</b> Fabrika kaydı, cihaz üretiminde yazılan IMEI alanlarından; kullanılan IMEI, cihazın şebekeye bildirdiği alanlardan okunur ve karşılaştırılır.</p>' +
      '<p><b>Önemli:</b> Bu belge FMKOS tarafından düzenlenen teknik bir denetim raporudur; resmi kurum belgesi değildir. Cihazın BTK kaydını veya yasal durumunu belgelemez. IMEI kayıt durumu için e-Devlet "IMEI Sorgulama" hizmetini kullanın.</p>' +
      '<p>Rapor, belirtilen tarih ve saatte okunan değerleri yansıtır. IMEI bilgileri saklanmadığından FMKOS bu raporun içeriğini sonradan doğrulayamaz; raporun kullanımı ve paylaşımı talep edenin sorumluluğundadır.</p></div>' +
      '</body></html>';
  }

  function imeiPdf() {
    var r = state.imeiSon;
    if (!r) return;
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    var doc = f.contentWindow.document;
    doc.open(); doc.write(imeiRaporHtml(r)); doc.close();
    setTimeout(function () {
      f.contentWindow.focus();
      f.contentWindow.print(); // "Hedef: PDF olarak kaydet" ile bilgisayara iner
      setTimeout(function () { f.remove(); }, 1000);
    }, 300);
  }

  function renderImei() {
    var b = $('btnImei');
    if (b && !b.dataset.bound) {
      b.dataset.bound = '1';
      b.addEventListener('click', checkImei);
      $('btnImeiPdf').addEventListener('click', imeiPdf);
      // Kart kapalı gelir; "IMEI denetimi" düğmesi açar/kapatır, hak ilk açılışta okunur.
      $('btnImeiAc').addEventListener('click', function () {
        var kart = $('pImei'), ac = kart.hidden;
        kart.hidden = !ac;
        this.setAttribute('aria-expanded', String(ac));
        this.classList.toggle('acik', ac);
        if (ac) { if (!state.imeiKota) imeiKotaOku(); kart.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }
  }

  /** Telefonu USB'den okur; telefon meşgulse beklerken araca da sorar. Hangisi önce yanıt verirse o kullanılır. */
  function readPhone() {
    return new Promise(function (resolve, reject) {
      var done = false, asked = false;
      var stopped = function () { return done; };
      var finish = function (fn) { return function (v) { if (!done) { done = true; fn(v); } }; };
      var waiting = function () {
        if (asked || done) return;
        asked = true;
        updShow('Telefon hazırlanıyor, kabloyu çıkarmayın… İlk kez takılan telefonda bu yarım dakika sürebilir. Tarayıcı <b>yerel ağ</b> izni isterse <b>İzin ver</b>e basın.', 'busy');
        askTool(stopped).then(function (ph) { if (ph) finish(resolve)(ph); });
      };
      import(new URL(ADB_BUNDLE, location.href).href)
        .then(function (lib) { return lib.readProp(VERSION_QUERY, { bekliyor: waiting, dur: stopped }); })
        .then(function (r) { finish(resolve)(parsePhone(r && r.value)); })
        .catch(finish(reject));
    });
  }

  function checkUpdate() {
    var btn = $('btnCheckUpdate');
    $('btnUpdateDownload').hidden = true;
    state.phone = null;
    if (!HAS_USB) {
      return updShow('Bu cihaz veya tarayıcı telefona bağlanamıyor. Denetimi <b>bilgisayarda Chrome ya da Edge</b> ile yapın.', 'warn');
    }
    btn.disabled = true;
    updShow('Telefon bağlanıyor… Açılan listeden telefonunuzu seçip <b>Bağlan</b>a basın. Telefonda ' +
      '<b>"USB hata ayıklamaya izin verilsin mi?"</b> çıkarsa <b>İzin ver</b>e dokunun.', 'busy');
    readPhone()
      .then(handleVersion)
      .catch(function (err) {
        var text = (err && err.message) || '';
        if (text === 'mesgul') {
          updShow('Telefona bağlanılamadı. Sırayla deneyin:<br>• Kabloyu çıkarıp takın, 10 saniye bekleyin ve yeniden <b>Denetle</b>ye basın.<br>• FMKOS Kurulum Aracı açıksa araçtaki <b>Güncelleme denetle</b> düğmesine basın; sonuç orada çıkar. Açık değilse telefonla ilgili diğer programları ve panelin açık olduğu diğer sekmeleri kapatın.<br>• Yine olmazsa FMKOS Kurulum Aracını açın, <b>Sürücüleri kur</b> düğmesine basıp denetimi araçtan yapın.', 'warn');
        } else if (text === 'izin-bekliyor') {
          updShow('Telefonda izin verilmedi. Telefonun ekranını açın, tekrar <b>Güncelleştirmeleri Denetle</b>ye basın ve çıkan pencerede <b>İzin ver</b>e dokunun.', 'warn');
        } else if ((err && err.name) === 'NotFoundError' || text === 'secilmedi') {
          updShow('Telefon seçilmedi ya da listede görünmedi. Kabloyu takıp <b>USB hata ayıklama</b>yı açın, sonra tekrar deneyin.', 'warn');
        } else {
          updShow('Telefon okunamadı. Telefondaki izin penceresini onaylayın; açık bir adb ya da kurulum aracı varsa kapatın (Windows\'ta Google USB sürücüsü gerekebilir) ve tekrar deneyin.', 'warn');
        }
      })
      .then(function () { btn.disabled = false; });
  }

  /* Arka ekran tanitimi (tam ekran):
     17 Pro     -> gercekci savas oyunu sahnesi -> tam ekran video
     17 Pro Max -> FMKOS mavi adim temasi -> gelen arama -> cevapla -> hoparlor + sure */
  var PRO_GAME_MS = 11000;
  var PRO_VIDEO_MS = 9000;
  var DPR_MAX = 2;

  function fitCanvas(cv) {
    var dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
    var w = cv.offsetWidth, h = cv.offsetHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  function ridge(x, seed, amp) {
    return Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.027 + seed * 2.1) * amp * 0.45 + Math.sin(x * 0.063 + seed * 3.7) * amp * 0.18;
  }
  function rnd(i) { var s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  function drawGame(c, t) {
    var x = c.ctx, W = c.w, H = c.h;
    var safeL = H * 0.5;
    var cx = (safeL + W) / 2;
    var swayX = Math.sin(t * 0.0011) * W * 0.012, swayY = Math.cos(t * 0.0017) * H * 0.008;
    var hz = H * 0.47 + swayY;
    var g = x.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#6f9cc9'); g.addColorStop(0.7, '#b9cfdf'); g.addColorStop(1, '#e4e9e4');
    x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
    var sg = x.createRadialGradient(W * 0.82 + swayX, H * 0.12, 0, W * 0.82 + swayX, H * 0.12, H * 0.5);
    sg.addColorStop(0, 'rgba(255,250,225,.95)'); sg.addColorStop(0.08, 'rgba(255,240,200,.55)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = sg; x.fillRect(0, 0, W, hz);
    [[0.06, '#8fa3b2', 1.3, 0.25], [0.035, '#6f8475', 4.2, 0.55]].forEach(function (L) {
      x.fillStyle = L[1]; x.beginPath(); x.moveTo(0, hz);
      for (var px = 0; px <= W; px += 4) x.lineTo(px, hz - H * L[0] - ridge(px - swayX * L[3] * 10, L[2], H * L[0] * 0.8));
      x.lineTo(W, hz); x.closePath(); x.fill();
    });
    x.fillStyle = '#3d4d33';
    for (var k = 0; k < 60; k++) {
      var tx = (rnd(k) * W * 1.2 - W * 0.1) + swayX * 0.6, tr = H * (0.012 + rnd(k + 9) * 0.02);
      x.beginPath(); x.ellipse(tx, hz - tr * 0.6, tr * 0.8, tr * 1.3, 0, 0, Math.PI * 2); x.fill();
    }
    var bx = W * 0.64 + swayX, bw = H * 0.16, bh = H * 0.09;
    x.fillStyle = '#7a4a38'; x.fillRect(bx, hz - bh, bw, bh);
    x.fillStyle = '#4b2e25'; x.beginPath(); x.moveTo(bx - bw * 0.06, hz - bh); x.lineTo(bx + bw * 0.5, hz - bh * 1.55); x.lineTo(bx + bw * 1.06, hz - bh); x.fill();
    x.fillStyle = '#1d1a18'; x.fillRect(bx + bw * 0.15, hz - bh * 0.7, bw * 0.14, bh * 0.28); x.fillRect(bx + bw * 0.62, hz - bh * 0.7, bw * 0.14, bh * 0.28);
    var gg = x.createLinearGradient(0, hz, 0, H);
    gg.addColorStop(0, '#8d9561'); gg.addColorStop(0.35, '#6f7d45'); gg.addColorStop(1, '#3f4d27');
    x.fillStyle = gg; x.fillRect(0, hz, W, H - hz);
    var fg = x.createLinearGradient(0, hz - H * 0.05, 0, hz + H * 0.06);
    fg.addColorStop(0, 'rgba(220,228,225,0)'); fg.addColorStop(0.5, 'rgba(220,228,225,.45)'); fg.addColorStop(1, 'rgba(220,228,225,0)');
    x.fillStyle = fg; x.fillRect(0, hz - H * 0.05, W, H * 0.11);
    for (var r = 0; r < 140; r++) {
      var z = 0.08 + rnd(r + 40) * 0.92;
      var gy = hz + (H - hz) * z * z;
      var gx = rnd(r + 80) * W * 1.1 - W * 0.05 + swayX * (1 + z * 2);
      var gh = H * (0.01 + z * 0.05), wind = Math.sin(t * 0.002 + r) * gh * 0.35;
      x.strokeStyle = z > 0.6 ? 'rgba(50,64,28,.9)' : 'rgba(92,104,58,.8)'; x.lineWidth = 0.6 + z * 1.4;
      x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + wind * 0.4, gy - gh * 0.6, gx + wind, gy - gh); x.stroke();
    }
    var cyc = t % PRO_GAME_MS;
    var killAt = 6200;
    var ex = safeL + (W - safeL) * (0.05 + Math.min(cyc, killAt) / killAt * 0.42) + swayX * 1.4;
    var eh = H * 0.11, ey = hz + H * 0.035;
    var down = cyc > killAt ? Math.min(1, (cyc - killAt) / 450) : 0;
    if (cyc < killAt + 3500) {
      x.save(); x.translate(ex, ey); x.rotate(down * 1.45); x.globalAlpha = 1 - Math.max(0, (cyc - killAt - 2500) / 1000);
      var run = Math.sin(cyc * 0.018) * (1 - down);
      x.strokeStyle = '#2a2c22'; x.lineCap = 'round';
      x.lineWidth = eh * 0.13; x.beginPath(); x.moveTo(0, -eh * 0.42); x.lineTo(run * eh * 0.18, 0); x.moveTo(0, -eh * 0.42); x.lineTo(-run * eh * 0.18, 0); x.stroke();
      x.fillStyle = '#3b3f2c'; x.fillRect(-eh * 0.1, -eh * 0.82, eh * 0.2, eh * 0.42);
      x.fillStyle = '#2d3022'; x.beginPath(); x.arc(0, -eh * 0.9, eh * 0.09, 0, Math.PI * 2); x.fill();
      x.lineWidth = eh * 0.05; x.beginPath(); x.moveTo(-eh * 0.05, -eh * 0.66); x.lineTo(eh * 0.3, -eh * 0.72); x.stroke();
      x.restore();
    }
    var aimX = cx + (ex - cx) * 0.9, aimY = ey - eh * 0.6;
    var firing = (cyc > 2200 && cyc < 2900) || (cyc > 4300 && cyc < 4900) || (cyc > 5600 && cyc < killAt);
    var shot = firing && Math.floor(cyc / 90) % 2 === 0;
    if (shot) {
      x.strokeStyle = 'rgba(255,220,140,.8)'; x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(W * 0.78, H * 0.78); x.lineTo(aimX + (rnd(cyc) - 0.5) * 10, aimY + (rnd(cyc + 1) - 0.5) * 10); x.stroke();
    }
    drawRifle(x, W, H, shot, swayX, swayY);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1;
    x.beginPath(); x.arc(aimX, aimY, H * 0.035, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#ff2a2a'; x.beginPath(); x.arc(aimX, aimY, 1.8, 0, Math.PI * 2); x.fill();
    var hitWin = (cyc > 2400 && cyc < 2700) || (cyc > 4500 && cyc < 4800) || (cyc > killAt - 300 && cyc < killAt + 250);
    if (hitWin) {
      x.strokeStyle = cyc > killAt - 300 ? '#ff4040' : '#fff'; x.lineWidth = 1.6; var s = H * 0.03;
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) { x.beginPath(); x.moveTo(aimX + d[0] * s * 0.45, aimY + d[1] * s * 0.45); x.lineTo(aimX + d[0] * s, aimY + d[1] * s); x.stroke(); });
    }
    drawHud(x, W, H, safeL, cyc, killAt);
  }

  function drawRifle(x, W, H, shot, swayX, swayY) {
    var k = H / 100, kick = shot ? 2.2 : 0;
    x.save();
    x.translate(W * 0.83 + swayX * 1.6 + kick * k * 0.6, H * 0.9 + swayY * 1.6 + kick * k);
    x.rotate(-0.42);
    if (shot) {
      var mf = x.createRadialGradient(-92 * k, 0, 0, -92 * k, 0, 16 * k);
      mf.addColorStop(0, 'rgba(255,250,210,1)'); mf.addColorStop(0.3, 'rgba(255,190,80,.85)'); mf.addColorStop(1, 'rgba(255,150,40,0)');
      x.fillStyle = mf; x.beginPath(); x.arc(-92 * k, 0, 16 * k, 0, Math.PI * 2); x.fill();
    }
    function part(px, py, pw, ph, c1, c2, rr) {
      var gr = x.createLinearGradient(0, py * k, 0, (py + ph) * k); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      x.fillStyle = gr; x.beginPath();
      if (x.roundRect) x.roundRect(px * k, py * k, pw * k, ph * k, (rr || 1) * k); else x.rect(px * k, py * k, pw * k, ph * k);
      x.fill();
    }
    part(-90, -1.6, 26, 3.2, '#55595c', '#1c1e20', 1);
    part(-70, -2.6, 8, 5.2, '#3a3d40', '#141516', 1);
    part(-64, -5, 36, 10, '#4a4f45', '#23261f', 2);
    for (var i = 0; i < 6; i++) part(-61 + i * 5.6, -5.4, 3, 1.4, '#6a7060', '#3a3e33', 0.5);
    part(-30, -7, 46, 15, '#3b3e41', '#151618', 2.5);
    part(-22, -15, 26, 7, '#232527', '#0b0c0d', 2);
    part(-24, -13.5, 3, 4.5, '#0d1a2a', '#0a3a6a', 1);
    part(-8, 7, 11, 22, '#2c2e30', '#101112', 2);
    part(14, -5, 34, 14, '#2a2c2e', '#0e0f10', 3);
    x.fillStyle = '#5b5446'; x.beginPath(); x.ellipse(-46 * k, 6 * k, 9 * k, 6 * k, -0.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#463f33'; x.beginPath(); x.ellipse(-46 * k, 12 * k, 10 * k, 9 * k, 0.4, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(-30 * k, -7 * k, 46 * k, 2 * k);
    x.restore();
  }

  function drawHud(x, W, H, safeL, cyc, killAt) {
    var f = Math.max(9, H * 0.055);
    x.font = '700 ' + f + 'px Manrope,system-ui,sans-serif'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 3;
    var ccx = (safeL + W) / 2, cy = H * 0.07, heading = 172 + Math.sin(cyc * 0.0009) * 6;
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(ccx - W * 0.17, cy - f * 0.7, W * 0.34, f * 1.4);
    x.fillStyle = '#fff'; x.textAlign = 'center';
    for (var d = -30; d <= 30; d += 15) {
      var deg = Math.round((heading + d) / 15) * 15, px = ccx + (deg - heading) * (W * 0.0055);
      if (Math.abs(px - ccx) > W * 0.16) continue;
      x.globalAlpha = 1 - Math.abs(px - ccx) / (W * 0.18);
      x.fillText(deg % 360 === 180 ? 'G' : String((deg + 360) % 360), px, cy);
    }
    x.globalAlpha = 1;
    x.beginPath(); x.moveTo(ccx, cy + f * 0.75); x.lineTo(ccx - 3, cy + f * 1.1); x.lineTo(ccx + 3, cy + f * 1.1); x.fill();
    x.textAlign = 'left';
    var kills = cyc > killAt ? 4 : 3;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(safeL + 4, cy - f * 0.7, f * 5.6, f * 1.4);
    x.fillStyle = '#fff'; x.fillText('Hayatta 23', safeL + 4 + f * 0.4, cy);
    x.fillStyle = '#ffd34d'; x.fillText(kills + ' ☠', safeL + 4 + f * 4.3, cy);
    if (cyc > killAt && cyc < killAt + 3200) {
      x.globalAlpha = Math.min(1, (killAt + 3200 - cyc) / 500);
      x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(safeL + 4, cy + f * 1.1, f * 9.2, f * 1.3);
      x.fillStyle = '#7ab8ff'; x.fillText('FMKOS', safeL + 4 + f * 0.4, cy + f * 1.75);
      x.fillStyle = '#fff'; x.fillText('▸ M416 ▸ Düşman', safeL + 4 + f * 3.4, cy + f * 1.75);
      x.globalAlpha = 1;
    }
    var mr = H * 0.13, mx = W - mr - H * 0.06, my = H * 0.22;
    x.save(); x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.clip();
    x.fillStyle = 'rgba(78,96,58,.85)'; x.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    x.strokeStyle = 'rgba(255,255,255,.15)'; x.lineWidth = 1;
    for (var gx = -mr; gx < mr; gx += mr / 3) { x.beginPath(); x.moveTo(mx + gx, my - mr); x.lineTo(mx + gx, my + mr); x.stroke(); x.beginPath(); x.moveTo(mx - mr, my + gx); x.lineTo(mx + mr, my + gx); x.stroke(); }
    x.fillStyle = 'rgba(160,140,90,.8)'; x.fillRect(mx - mr * 0.7, my + mr * 0.2, mr * 1.4, mr * 0.12);
    x.strokeStyle = 'rgba(80,160,255,.9)'; x.lineWidth = 1.4; x.beginPath(); x.arc(mx + mr * 0.5, my - mr * 0.3, mr * 0.9, 0, Math.PI * 2); x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.2; x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#ffd34d'; x.beginPath(); x.moveTo(mx, my - 5); x.lineTo(mx - 3.5, my + 4); x.lineTo(mx + 3.5, my + 4); x.fill();
    var hpW = W * 0.3, hpX = (safeL + W) / 2 - hpW / 2, hpY = H * 0.93;
    x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(hpX, hpY, hpW, H * 0.025);
    x.fillStyle = '#f4f4f4'; x.fillRect(hpX, hpY, hpW * 0.86, H * 0.025);
    var ammo = 30 - Math.min(29, Math.floor(Math.max(0, cyc - 2200) / 260));
    x.textAlign = 'center'; x.fillStyle = '#fff';
    x.fillText(ammo + ' | 120', (safeL + W) / 2, hpY - f * 0.8);
    x.shadowBlur = 0;
  }

  function drawVideo(c, t) {
    var x = c.ctx, W = c.w, H = c.h, safeL = H * 0.5;
    var hz = H * 0.56;
    var g = x.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#1a2350'); g.addColorStop(0.45, '#7b4a7a'); g.addColorStop(0.8, '#f0875a'); g.addColorStop(1, '#ffcf88');
    x.fillStyle = g; x.fillRect(0, 0, W, hz + 1);
    var sunX = W * 0.66, sunY = hz - H * 0.02 + Math.min(1, t / 9000) * H * 0.04;
    var sg = x.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.6);
    sg.addColorStop(0, 'rgba(255,245,200,1)'); sg.addColorStop(0.07, 'rgba(255,220,150,.9)'); sg.addColorStop(0.3, 'rgba(255,160,90,.25)'); sg.addColorStop(1, 'rgba(255,140,80,0)');
    x.fillStyle = sg; x.fillRect(0, 0, W, hz);
    for (var i = 0; i < 7; i++) {
      var cxp = ((rnd(i) * W * 1.4 + t * 0.006 * (0.5 + rnd(i + 3))) % (W * 1.4)) - W * 0.2, cyp = H * (0.08 + rnd(i + 7) * 0.32);
      var cg = x.createRadialGradient(cxp, cyp, 0, cxp, cyp, H * 0.4);
      cg.addColorStop(0, 'rgba(255,190,170,.35)'); cg.addColorStop(1, 'rgba(255,190,170,0)');
      x.fillStyle = cg; x.beginPath(); x.ellipse(cxp, cyp, H * 0.4, H * 0.06, 0, 0, Math.PI * 2); x.fill();
    }
    var sg2 = x.createLinearGradient(0, hz, 0, H);
    sg2.addColorStop(0, '#5a4a6a'); sg2.addColorStop(0.3, '#2a3557'); sg2.addColorStop(1, '#0b1428');
    x.fillStyle = sg2; x.fillRect(0, hz, W, H - hz);
    for (var r = 0; r < 70; r++) {
      var z = r / 70, y = hz + (H - hz) * z * z + 1, amp = 1 + z * 6;
      var spread = W * (0.04 + z * 0.22), off = Math.sin(t * 0.003 + r * 1.7) * amp * 2;
      x.strokeStyle = 'rgba(255,200,130,' + (0.75 - z * 0.45) + ')'; x.lineWidth = 0.6 + z * 2.2;
      x.beginPath(); x.moveTo(sunX - spread * (0.3 + rnd(r) * 0.7) + off, y); x.lineTo(sunX + spread * (0.3 + rnd(r + 5) * 0.7) + off, y); x.stroke();
      x.strokeStyle = 'rgba(10,18,40,' + (0.25 + z * 0.3) + ')'; x.lineWidth = 0.5 + z;
      x.beginPath(); for (var px = 0; px <= W; px += 6) x.lineTo(px, y + Math.sin(px * 0.05 + t * 0.002 + r) * amp * 0.4); x.stroke();
    }
    var bxp = W * 0.2 + (t * 0.012) % (W * 0.8), byp = hz + H * 0.03;
    x.fillStyle = '#0d0f1a'; x.beginPath(); x.moveTo(bxp - H * 0.05, byp); x.lineTo(bxp + H * 0.05, byp); x.lineTo(bxp + H * 0.035, byp + H * 0.015); x.lineTo(bxp - H * 0.035, byp + H * 0.015); x.fill();
    x.beginPath(); x.moveTo(bxp, byp - H * 0.13); x.lineTo(bxp, byp); x.lineTo(bxp + H * 0.045, byp - 2); x.fill();
    x.beginPath(); x.moveTo(bxp - 2, byp - H * 0.11); x.lineTo(bxp - 2, byp - 2); x.lineTo(bxp - H * 0.04, byp - 2); x.fill();
    x.strokeStyle = '#1a1420'; x.lineWidth = 1.2;
    for (var b = 0; b < 3; b++) {
      var bx = (W * (0.3 + b * 0.12) + t * 0.02 * (1 + b * 0.2)) % W, by = H * (0.2 + b * 0.06), fl = Math.sin(t * 0.008 + b) * 3;
      x.beginPath(); x.moveTo(bx - 6, by - fl); x.quadraticCurveTo(bx - 3, by - 3, bx, by); x.quadraticCurveTo(bx + 3, by - 3, bx + 6, by - fl); x.stroke();
    }
    var uiA = t < 3200 ? 1 : Math.max(0, 1 - (t - 3200) / 600);
    var f = Math.max(9, H * 0.055);
    x.font = '700 ' + f + 'px Manrope,system-ui,sans-serif'; x.textBaseline = 'middle';
    if (uiA > 0) {
      x.globalAlpha = uiA;
      var tg = x.createLinearGradient(0, 0, 0, H * 0.25); tg.addColorStop(0, 'rgba(0,0,0,.55)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = tg; x.fillRect(0, 0, W, H * 0.25);
      var bgr = x.createLinearGradient(0, H * 0.7, 0, H); bgr.addColorStop(0, 'rgba(0,0,0,0)'); bgr.addColorStop(1, 'rgba(0,0,0,.6)');
      x.fillStyle = bgr; x.fillRect(0, H * 0.7, W, H * 0.3);
      x.fillStyle = '#fff'; x.textAlign = 'left';
      x.fillText('Gün batımında okyanus · 4K', safeL + 6, H * 0.1);
      var pa = Math.max(0, 1 - Math.abs(t - 900) / 900);
      if (pa > 0) {
        x.globalAlpha = uiA * pa; x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc((safeL + W) / 2, H * 0.48, H * 0.11, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); var pcx = (safeL + W) / 2 - H * 0.03;
        x.moveTo(pcx, H * 0.42); x.lineTo(pcx + H * 0.08, H * 0.48); x.lineTo(pcx, H * 0.54); x.fill();
        x.globalAlpha = uiA;
      }
      var secs = 64 + Math.floor(t / 1000);
      x.fillStyle = '#fff'; x.fillText(Math.floor(secs / 60) + ':' + ('0' + secs % 60).slice(-2) + ' / 4:12', safeL + 6, H * 0.8);
      x.textAlign = 'right'; x.fillText('4K  ⛶', W - H * 0.08, H * 0.8);
      x.globalAlpha = 1;
    }
    var pX = safeL + 6, pW = W - pX - H * 0.08, pY = H * 0.9, prog = (64 + t / 1000) / 252;
    x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(pX, pY, pW, 2.5);
    x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(pX, pY, pW * Math.min(1, prog + 0.12), 2.5);
    x.fillStyle = '#ff0033'; x.fillRect(pX, pY, pW * prog, 2.5);
    if (uiA > 0) { x.globalAlpha = uiA; x.beginPath(); x.arc(pX + pW * prog, pY + 1.2, 5, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
  }

  function sceneMs(el, def) { return parseInt(el.getAttribute('data-ms'), 10) || def; }
  function proDemo(root) {
    var scenes = Array.prototype.map.call(root.querySelectorAll(':scope > .sc'), function (el) {
      var cv = el.getAttribute('data-cv');
      return { el: el, ms: sceneMs(el, 6000), draw: cv === 'game' ? drawGame : cv === 'video' ? drawVideo : null };
    });
    var idx = 0, start = performance.now();
    scenes[0].el.classList.add('on');
    function frame(now) {
      var t = now - start, sc = scenes[idx];
      if (t > sc.ms) {
        sc.el.classList.remove('on');
        idx = (idx + 1) % scenes.length; sc = scenes[idx]; start = now; t = 0;
        sc.el.classList.add('on');
      }
      if (sc.draw && root.offsetWidth) sc.draw(fitCanvas(sc.el), t);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  var STEP_BARS = [8, 6, 5, 70, 42, 78, 100, 40, 84, 0, 0, 0];
  var DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function maxDemo(root) {
    var scenes = Array.prototype.slice.call(root.querySelectorAll(':scope > .sc'));
    var step = root.querySelector('.sc-step'), call = root.querySelector('.sc-call');
    var bars = root.querySelectorAll('.s-bars b'), num = root.querySelector('[data-steps]');
    var day = root.querySelector('[data-day]');
    var cstate = root.querySelector('[data-cstate]'), tap = root.querySelector('.tap');
    var timers = [], idx = -1;
    function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clearAll() { timers.forEach(function (x) { clearTimeout(x); clearInterval(x); }); timers = []; }
    function tapAt(el) {
      tap.style.left = el.offsetLeft + 'px'; tap.style.top = el.offsetTop + 'px';
      tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go');
    }
    function enterStep() {
      var now = new Date(), steps = 6250;
      day.innerHTML = DAYS[now.getDay()] + '<small>' + now.getDate() + ' ' + MONTHS[now.getMonth()] + '</small>';
      Array.prototype.forEach.call(bars, function (b) { b.style.height = '0'; });
      later(function () { Array.prototype.forEach.call(bars, function (b, i) { b.style.height = STEP_BARS[i] ? Math.max(25, STEP_BARS[i]) + '%' : '0'; }); }, 250);
      num.textContent = fmt(steps);
      timers.push(setInterval(function () { steps += 1 + Math.floor(Math.random() * 2); num.textContent = fmt(steps); }, 650));
    }
    function enterCall() {
      call.classList.add('ringing'); cstate.textContent = 'Gelen arama…';
      later(function () { tapAt(root.querySelector('.c-ans')); }, 3200);
      later(function () {
        var sec = 0;
        call.classList.remove('ringing'); call.classList.add('live');
        cstate.textContent = '00:00';
        timers.push(setInterval(function () { sec++; cstate.textContent = '00:' + ('0' + sec).slice(-2); }, 1000));
      }, 3600);
      later(function () { tapAt(root.querySelector('.c-spk')); }, 5100);
      later(function () { call.classList.add('spk'); }, 5400);
    }
    function next() {
      clearAll();
      if (idx >= 0) scenes[idx].classList.remove('on');
      idx = (idx + 1) % scenes.length;
      var el = scenes[idx];
      call.className = 'sc sc-call';
      el.classList.add('on');
      if (el === step) enterStep();
      if (el === call) enterCall();
      later(next, sceneMs(el, 6000));
    }
    next();
  }

  function rearDemos() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Hareket istemeyen kullanıcıya sabit görüntü.
      var still = document.querySelector('[data-cv=game]');
      still.classList.add('on');
      drawGame(fitCanvas(still), 1000);
      document.querySelector('.sc-step').classList.add('on');
      return;
    }
    // Ağır sahne görselleri sayfa açıldıktan sonra yüklenir.
    var loadScenes = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.stage img[data-src]'), function (img) { img.src = img.dataset.src; img.removeAttribute('data-src'); });
    };
    if (document.readyState === 'complete') loadScenes(); else window.addEventListener('load', loadScenes);
    var pro = document.querySelector('[data-demo="pro"]'), max = document.querySelector('[data-demo="max"]');
    if (pro && pro.querySelector('canvas').getContext) proDemo(pro);
    if (max) maxDemo(max);
  }

  bind();
  rearDemos();
  /* Son bilinen sürüm ve duyuru hemen yazılır; sunucu yanıtı gelince sayfa yerinden oynamaz. */
  var PUBLIC_KEY = 'fmkos_genel';
  function cachedPublic() {
    try { return JSON.parse(localStorage.getItem(PUBLIC_KEY) || 'null'); } catch (e) { return null; }
  }
  var cached = isDemo ? null : cachedPublic();
  if (cached) applyPublic(cached);
  call('apiPublic').then(function (info) {
    applyPublic(info);
    if (!isDemo) { try { localStorage.setItem(PUBLIC_KEY, JSON.stringify(info)); } catch (e) { /* depolama kapalı */ } }
  }).catch(function () { if (!cached) applyPublic({}); /* varsayılan metinler kalır */ });
  var saved = store('get');
  if (saved) {
    // Kayıtlı oturum: panel gelene kadar giriş formunu gösterme (yalnızca yükleniyor göstergesi).
    $('landing').hidden = true;
    loadPanel(saved);
  } else if (window.FmkForum && window.FmkForum.eposta() && !isDemo) {
    // Forumda açık oturum: aynı hesapla panele girilir
    $('landing').hidden = true;
    busy(true);
    window.FmkForum.jeton().then(function (jeton) {
      if (!jeton) { busy(false); $('landing').hidden = false; return; }
      return forumPanel(jeton).then(function (token) {
        if (!token) { $('landing').hidden = false; return; }
        store('set', token);
        return loadPanel(token);
      });
    }).catch(function () { busy(false); $('landing').hidden = false; });
  } else if (readToolVersion()) {
    // Kurulum aracından gelen, oturumu kapalı müşteri: doğrudan giriş kutusu
    openAuth('login');
    toast('Güncellemeyi indirmek için giriş yapın');
  }
})();

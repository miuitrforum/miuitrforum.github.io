/* Gezilebilir telefon — Ayarlar ve denetim merkezi. Metinler FMKOS'un kendi menülerinden alınmıştır. */
(function () {
  'use strict';
  var T = window.FMKTel;
  if (!T) return;
  var h = T.h, icon = T.icon, button = T.button, row = T.row, card = T.card, S = T.state, on = S.on;
  var STYLES = ['Yalnız Ada', 'Yalnız klasik bildirim', 'Ada + klasik bildirim'], TIMES = [3, 5, 8], TAPS_NEEDED = 5;
  var values = {}, light = 0.85, volume = 0.5;

  /* Açılıp kapanan her şeyin tek kaynağı S.on'dur; durum çubuğu, denetim merkezi ve Ayarlar buradan boyanır. */
  var SWITCHES = { wifi: ['Wi-Fi', 'wifi'], veri: ['Mobil veri', 'veri'], bt: ['Bluetooth', 'bt'], ucak: ['Uçak modu', 'ucak'], sessiz: ['Sessiz', 'sessiz'], fener: ['El feneri', 'fener'], gece: ['Koyu mod', 'ay'], yon: ['Yön kilidi', 'yon'], nfc: ['NFC', 'nfc'], konum: ['Konum', 'konum'], nokta: ['Paylaşım', 'nokta'], tasarruf: ['Pil tasarrufu', 'pilyap'], okuma: ['Göz koruma', 'goz'], rahatsiz: ['Rahatsız etme', 'rahatsiz'] };
  var RADIOS = ['wifi', 'veri', 'bt', 'nokta'], beforeFlight = {}, live = [];
  /** el sayfadayken paint her durum değişiminde yeniden çalışır. */
  T.live = function (el, paint) { live = live.concat({ el: el, paint: paint }); paint(); };
  T.sync = function () { live = live.filter(function (x) { return x.el.isConnected; }); live.forEach(function (x) { x.paint(); }); };
  function say(name, ic, isOn) { T.island({ icon: function () { return icon(ic); }, left: name, right: isOn ? 'Açıldı' : 'Kapatıldı', ms: 2000 }); }
  function apply() {
    var g = T.glass.classList;
    g.toggle('wifi-yok', !on.wifi); g.toggle('sinyal-yok', !!on.ucak); g.toggle('gece', !!on.gece); g.toggle('okuma', !!on.okuma); g.toggle('tasarruf', !!on.tasarruf);
    T.box.classList.toggle('fenerli', !!on.fener);
    T.statusEl.replaceChildren.apply(T.statusEl, ['nokta', 'rahatsiz', 'sessiz', 'bt', 'ucak'].filter(function (k) { return on[k]; }).map(function (k) { return icon(SWITCHES[k][1]); }).concat(on.veri && !on.wifi ? h('small', '', '5G') : []));
    T.tint(); T.sync();
  }
  function put(key, v) {
    if (v && on.ucak && (key === 'veri' || key === 'nokta')) { T.toast('Uçak modu açıkken mobil veri kullanılamaz'); T.sync(); return; }
    if (v && key === 'nokta' && !on.veri) { T.toast('Paylaşım için mobil veriyi açın'); T.sync(); return; }
    on[key] = v;
    if (key === 'ucak') {
      if (v) { RADIOS.forEach(function (k) { beforeFlight[k] = !!on[k]; on[k] = false; }); T.endCall(); } else RADIOS.forEach(function (k) { on[k] = on[k] || beforeFlight[k]; });
    }
    if (key === 'veri' && !v) on.nokta = false;
    apply(); say(SWITCHES[key][0], SWITCHES[key][1], v);
  }
  /** Ayarlar'daki anahtar; denetim merkezindeki eşiyle aynı durumu gösterir. */
  function onSwitch(key, title, sub) { return sw(title || SWITCHES[key][0], sub || '', function () { return on[key]; }, function (v) { put(key, v); }); }

  function sw(title, sub, get, set) {
    var b = row({ title: title, sub: sub, end: h('i', 'dugme') });
    b.setAttribute('role', 'switch');
    function paint() { b.setAttribute('aria-checked', String(!!get())); }
    T.live(b, paint);
    b.addEventListener('click', function () { set(!get()); paint(); });
    return b;
  }
  /** Yalnız görünümü değişen anahtar; durumu telefon açık kaldıkça hatırlanır. */
  function plain(title, sub, first, fn) {
    if (values[title] === undefined) values[title] = !!first;
    return sw(title, sub, function () { return values[title]; }, function (v) { values[title] = v; if (fn) fn(v); });
  }
  /** Dokundukça sıradaki seçeneğe geçen satır. */
  function choice(title, list, get, set) {
    var b = row({ title: title, sub: list[get()], end: icon('ileri'), go: function () { set((get() + 1) % list.length); b.querySelector('small').textContent = list[get()]; } });
    return b;
  }
  function pick(title, list, first, fn) { if (values[title] === undefined) values[title] = first || 0; return choice(title, list, function () { return values[title]; }, function (v) { values[title] = v; if (fn) fn(v); }); }
  function label(t) { return h('p', 'baslik-k', t); }
  function link(title, id, color, ic, key) {
    var b = row({ icon: h('i', 'rozet k' + color, icon(ic)), title: title, value: key ? ' ' : '', end: icon('ileri'), go: function () { T.push(PAGES[id]()); } });
    if (key) T.live(b, function () { b.querySelector('em').textContent = on[key] ? 'Açık' : 'Kapalı'; });
    return b;
  }
  function slider(name, get, set) {
    var fill = h('i'), s = h('div', 'kaydirgec yatay', fill);
    bindSlider(s, fill, name, get, set, false);
    return s;
  }
  function bindSlider(el, fill, name, get, set, isUp) {
    el.setAttribute('role', 'slider'); el.tabIndex = 0; el.setAttribute('aria-label', name); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '100');
    function paint() { fill.style[isUp ? 'height' : 'width'] = get() * 100 + '%'; el.setAttribute('aria-valuenow', String(Math.round(get() * 100))); }
    function move(v) { set(Math.max(0, Math.min(1, v))); paint(); }
    function at(e) { var r = el.getBoundingClientRect(); move(isUp ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width); }
    el.addEventListener('pointerdown', function (e) { el.classList.add('tutuldu'); el.setPointerCapture(e.pointerId); at(e); });
    el.addEventListener('pointermove', function (e) { if (el.classList.contains('tutuldu')) at(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { setTimeout(function () { el.classList.remove('tutuldu'); }, 0); }); });
    el.addEventListener('keydown', function (e) { var d = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key]; if (d) { e.preventDefault(); move(get() + d); } });
    paint();
  }
  function setLight(v) { light = v; T.dim.style.opacity = String((1 - v) * 0.7); }

  T.testIsland = function () {
    T.notify({ app: 'ayarlar', title: 'FMK', text: 'Hoş geldiniz', icon: function () { return T.picture('../logo', 'kapak yuvar'); }, open: function () { T.openApp('ayarlar', null, 'hakkinda'); } });
  };
  function version() { var v = document.querySelector('.chip [data-version]'); return v ? v.textContent : ''; }

  var PAGES = {
    hakkinda: function () {
      var taps = 0, os = row({ title: 'OS sürümü', value: version(), go: function () {
        taps++;
        if (taps === TAPS_NEEDED) { taps = 0; T.island({ icon: function () { return T.picture('../logo', 'kapak yuvar'); }, left: 'FMKOS', right: 'Geliştirici oldunuz', ms: 3500 }); }
      } });
      return T.page('Telefon hakkında', { isDark: true }, h('div', 'hak-afis', T.picture('hakkinda')), card(row({ title: 'Cihaz adı', value: 'Xiaomi 17 Pro' }), row({ title: 'Depolama', value: '43,8 GB / 264 GB' })), card(os), card(row({ title: 'Android sürümü', value: '16' })),
        card(link('Detaylı bilgi ve özellikler', 'detay', 1, 'arka'), link('Yedekle ve geri yükle', 'yedek', 2, 'yenile'), link('Onarım modu', 'onarim', 6, 'kilit')));
    },
    detay: function () { return T.page('Detaylı bilgi', { isDark: true }, card(row({ title: 'ROM', value: 'FMKOS Prime' }), row({ title: 'Dil', value: 'Türkçe' }), row({ title: 'Ekran', value: '120 Hz' }))); },
    yedek: function () { return T.page('Yedekle ve geri yükle', {}, card(row({ title: 'Google yedeği', value: 'Açık' }), row({ title: 'Bu telefonda yedekle', sub: 'Uygulamalar, ayarlar ve mesajlar' }))); },
    onarim: function () { return T.page('Onarım modu', {}, card(plain('Onarım modu', 'Telefon servisteyken kişisel verileriniz gizlenir'))); },
    arka: function () {
      return T.page('Arka ekran', { isDark: true }, card(link('Kişiselleştirme', 'arkaKisisel', 5, 'makas')), label('Ayarlar'), card(link('Arka ekranı yönet', 'arkaYonet', 1, 'arka'), link('Bildirimler', 'arkaBildirim', 4, 'zil'), link('Her zaman açık ekran', 'arkaAod', 7, 'ay')),
        label('Parlaklık'), card(slider('Arka ekran parlaklığı', function () { return values.arkaIsik === undefined ? 0.7 : values.arkaIsik; }, function (v) { values.arkaIsik = v; T.rearBox.style.filter = 'brightness(' + (0.35 + v * 0.93) + ')'; })), button('arka-buyuk', '', T.toggleRearVideo, icon('arka'), h('span', '', 'Arka ekranda video dene')));
    },
    arkaKisisel: function () {
      function shelf(name, list) {
        var s = h('div', 'raf kay-x');
        list.forEach(function (x) { s.append(button('', x[1], function () { S.rear === 'video' && T.closeRear(); T.setRear('resim', T.picture(x[0])); }, T.picture(x[0]), h('span', '', x[1]))); });
        return card(h('b', 'raf-ad', name), s);
      }
      return T.page('Arka ekran kişiselleştirme', {}, shelf('Duvar kağıtları ve imzalar', [['arka-prime', 'FMKOS Prime'], ['kedi', 'Kedi'], ['pencere', 'Pencere kenarı']]), h('p', 'aciklama', 'Birine dokunun, sağdaki telefonun arka ekranında görünsün.'));
    },
    arkaYonet: function () { return T.page('Arka ekranı yönet', { isDark: true }, card(plain('Çift dokunuşla uyandır', '', true), plain('Kamera açılınca önizleme göster', '', true))); },
    arkaBildirim: function () { return T.page('Bildirimler', { isDark: true }, card(plain('Aramaları arka ekranda göster', 'Ekran aşağı dönükken de yanıtlayın', true), plain('Bildirimleri göster', '', true)), button('arka-buyuk', '', function () { T.setRear('arama'); }, icon('tel'), h('span', '', 'Arama ekranını göster'))); },
    arkaAod: function () { return T.page('Her zaman açık ekran', { isDark: true }, card(plain('Her zaman açık ekran', '', true), pick('Gösterim süresi', ['10 saniye', 'Her zaman', 'Zamanlanmış'], 1))); },
    wifi: function () {
      return T.page('Wi-Fi', {}, card(onSwitch('wifi')), label('Ağlar'), card(row({ title: 'Ev', sub: 'Bağlı', end: icon('wifi') }), row({ title: 'Ofis', sub: 'Kayıtlı', end: icon('wifi') }), row({ title: 'Misafir', sub: 'Şifreli', end: icon('kilit') })));
    },
    bt: function () { return T.page('Bluetooth', {}, card(onSwitch('bt')), label('Eşlenmiş cihazlar'), card(row({ title: 'Kulaklık', sub: 'Kayıtlı' }), row({ title: 'Araç', sub: 'Kayıtlı' }))); },
    ag: function () { return T.page('Mobil ağlar', {}, card(onSwitch('ucak'), onSwitch('veri'), onSwitch('nokta', 'Paylaşım', 'İnterneti başka cihazlarla paylaşın'), pick('Tercih edilen ağ', ['5G', '4G', '3G']), plain('VoLTE', 'Arama sırasında internet kesilmez', true), plain('Veri dolaşımı', ''))); },
    kilitE: function () { return T.page('Kilit ekranı', {}, card(button('satir', '', T.lock, h('span', 'satir-y', h('b', '', 'Ekranı şimdi kilitle')), icon('kilit')), pick('Uyku', ['30 saniye', '1 dakika', '5 dakika'], 1), plain('Uyandırmak için kaldır', '', true), plain('Çift dokunuşla uyandır', '', true))); },
    bildirim: function () { return T.page('Bildirimler & durum çubuğu', {}, card(link('Dinamik Ada', 'ada', 7, 'arka'), plain('Pil yüzdesini göster', '', true, function (v) { T.batteryEl.textContent = v ? '84' : '\u2003'; }), onSwitch('rahatsiz', 'Rahatsız etme', 'Bildirimler sessizce panele düşer')), card(row({ title: 'Bildirim çubuğunu aç', end: icon('ileri'), go: function () { T.openShade(0); } }))); },
    ada: function () {
      var set = S.set;
      return T.page('Dinamik Ada', {},
        card(h('div', 'dene-ada', button('arka-buyuk', '', T.testIsland, h('span', '', 'Dinamik Ada\'yı test et')), h('div', 'eylem', button('', '', function () { T.notify({ app: 'mesaj', title: 'Babam', text: 'Neredesin?', open: function () { T.openApp('mesaj', null, 'Babam'); } }); }, icon('mesaj'), 'Mesaj'), button('', '', T.incoming, icon('tel'), 'Arama'), button('', '', T.music.toggle, icon('cal'), 'Müzik')))),
        label('Gösterim'), card(choice('Bildirim biçimi', STYLES, function () { return set.bicim; }, function (v) { set.bicim = v; }), choice('Geniş Ada süresi', TIMES.map(function (t) { return t + ' saniye'; }), function () { return TIMES.indexOf(set.sure); }, function (i) { set.sure = TIMES[i]; }), sw('Yeni mesajda titreşim', 'Ada açılırken kısa titreşim', function () { return set.titresim; }, function (v) { set.titresim = v; })),
        label('Gizlilik'), card(sw('Kilit açıkken içeriği göster', 'Kapalıysa adada yalnız uygulama adı ve logo', function () { return set.icerik; }, function (v) { set.icerik = v; })),
        label('Yanıt'), card(plain('Klavye kendiliğinden açılsın', 'Karta dokununca yazmaya hazır'), plain('Yanıttan sonra bildirim kalsın', 'Kapalıysa panelden kalkar')), label('Durum'), card(row({ title: 'Ada servisi', sub: 'Çalışıyor' })));
    },
    anaekran: function () {
      return T.page('Ana ekran', {}, label('Gelişmiş ayarlar'), card(pick('Kilit açma animasyonu', ['Stil 1', 'Stil 2', 'Stil 3'], 1), plain('Sonsuz kaydırma', ''), plain('Duvar kağıdı yakınlaştırma', ''), sw('Alt uygulama isimleri', '', function () { return T.glass.classList.contains('dok-ad'); }, function (v) { T.glass.classList.toggle('dok-ad', v); }), pick('Klasör düzeni', ['3 sıra', '4 sıra']), plain('Klasörleri otomatik kapat', '')),
        card(link('Görsel stil', 'gorsel', 3, 'gunes'), row({ title: 'Temalar', end: icon('ileri'), go: function () { T.openApp('temalar'); } })));
    },
    gorsel: function () {
      var a, b;
      function set(v) { T.glass.classList.toggle('buzlu', v); a.setAttribute('aria-pressed', String(!v)); b.setAttribute('aria-pressed', String(v)); }
      a = button('stil-s', 'Yumuşak cam', function () { set(false); }, h('i'), h('span', '', 'Yumuşak cam')); b = button('stil-s buz', 'Buzlu cam', function () { set(true); }, h('i'), h('span', '', 'Buzlu cam'));
      set(T.glass.classList.contains('buzlu'));
      return T.page('Görsel stil', {}, h('div', 'stiller', a, b), h('p', 'aciklama', 'Bildirim, denetim merkezi ve ana ekranda uygulanır.'));
    },
    ekran: function () {
      return T.page('Ekran & parlaklık', {}, card(onSwitch('gece'), slider('Parlaklık', function () { return light; }, setLight)), label('Ekran'), card(pick('Renk şeması', ['Canlı', 'Doygun', 'Orijinal renk'], 0, function (i) { T.wall.style.filter = ['', 'saturate(1.45)', 'saturate(.75)'][i]; }), pick('Titreşim önleme', ['Kapalı', 'Açık']),
        onSwitch('okuma', 'Okuma modu', 'Renkleri ısıtır, gözü yormaz'), pick('Yenileme hızı', ['120 Hz', '60 Hz'])), label('Sistem yazı tipi'), card(pick('Yazı tipi ve metin boyutu', ['Orta', 'Büyük', 'Küçük'], 0, function (i) { T.glass.dataset.yazi = i; })), label('Animasyon efektleri'), card(plain('Animasyonları azalt', 'Sistem genelindeki animasyonlar azalır'), pick('Kaydırma animasyonu', ['Dalga (Sol)', 'Dalga (Sağ)', 'Kapalı'])));
    },
    ses: function () { return T.page('Ses ve titreşim', {}, card(slider('Ses', function () { return volume; }, function (v) { volume = v; })), card(onSwitch('sessiz'), plain('Dokunma titreşimi', '', true), pick('Zil sesi', ['Xiaomi', 'Akustik', 'Klasik']))); },
    pil: function () { return T.page('Pil', {}, h('div', 'puan', h('b', '', '%84')), card(row({ title: 'Pil sağlığı', value: '%100' }), row({ title: 'Sıcaklık', value: '31 °C' }), row({ title: 'Şarj sayısı', value: '42' })), card(plain('Pil koruması', 'Pil yaşlanmasını azaltır', true), onSwitch('tasarruf')), h('p', 'aciklama', 'Örnek değerler')); },
    uyg: function () { var c = card(); ['telefon', 'mesaj', 'tarayici', 'kamera', 'galeri', 'muzik'].forEach(function (id) { c.append(row({ icon: T.appIcon(id), title: T.NAMES[id], end: icon('ileri'), go: function () { T.openApp(id); } })); }); return T.page('Uygulamalar', {}, c); }
  };

  T.apps.ayarlar = function (app, id) {
    if (id && id !== 'ana' && PAGES[id]) return PAGES[id]();
    var search = h('input', 'ara-k'), list = h('div', 'ayar-liste');
    search.type = 'search'; search.placeholder = 'Arama ayarları'; search.setAttribute('aria-label', 'Ayarlarda ara');
    list.append(card(link('Telefon hakkında', 'hakkinda', 7, 'arka'), link('Arka ekran', 'arka', 5, 'arka')),
      card(onSwitch('ucak'), link('Wi-Fi', 'wifi', 1, 'wifi', 'wifi'), link('Bluetooth', 'bt', 1, 'bt', 'bt'), link('Mobil ağlar', 'ag', 2, 'veri')),
      card(link('Kilit ekranı', 'kilitE', 2, 'kilit'), link('Bildirimler & durum çubuğu', 'bildirim', 4, 'zil'), link('Dinamik Ada', 'ada', 0, 'arka'), link('Ana ekran', 'anaekran', 1, 'arti'), link('Ekran & parlaklık', 'ekran', 3, 'gunes'), link('Ses ve titreşim', 'ses', 2, 'ses')),
      card(link('Pil', 'pil', 2, 'gunes'), link('Uygulamalar', 'uyg', 5, 'tus')));
    search.addEventListener('input', function () {
      var q = search.value.toLocaleLowerCase('tr');
      Array.prototype.forEach.call(list.children, function (c) {
        var isAny = false;
        Array.prototype.forEach.call(c.children, function (r) { r.hidden = r.textContent.toLocaleLowerCase('tr').indexOf(q) < 0; isAny = isAny || !r.hidden; });
        c.hidden = !isAny;
      });
    });
    return T.page('Ayarlar', { noBack: true }, search, list);
  };

  /* ---------- denetim merkezi ---------- */
  var HOLD_MS = 500;
  /** Dokununca fn çalışır, basılı tutunca ilgili ayar sayfası açılır. */
  function holdable(b, pageId, fn) {
    var timer = null, isHeld = false;
    b.addEventListener('pointerdown', function () { isHeld = false; if (pageId) timer = setTimeout(function () { isHeld = true; T.openApp('ayarlar', null, pageId); }, HOLD_MS); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { clearTimeout(timer); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () { clearTimeout(timer); if (!isHeld) fn(); });
    return b;
  }
  function tile(name, ic, fn, get, pageId, cls) {
    var b = holdable(button('kare-k', name, function () {}, h('i', 'kare' + (cls ? ' ' + cls : ''), icon(ic)), h('span', '', name)), pageId, fn);
    if (get) T.live(b, function () { b.setAttribute('aria-pressed', String(!!get())); });
    return b;
  }
  function flip(key, pageId) { return tile(SWITCHES[key][0], SWITCHES[key][1], function () { put(key, !on[key]); }, function () { return on[key]; }, pageId); }
  function wide(key, pageId, connected) {
    var name = SWITCHES[key][0], sub = h('small'), b = holdable(button('genis-k', name, function () {}, icon(SWITCHES[key][1]), h('span', '', h('b', '', name), sub)), pageId, function () { put(key, !on[key]); });
    T.live(b, function () { b.setAttribute('aria-pressed', String(!!on[key])); sub.textContent = on[key] ? connected : 'Kapalı'; });
    return b;
  }
  function flipRear() {
    var isOn = !S.rear;
    if (isOn) T.toggleRearVideo(); else T.closeRear(true);
    say('Arka ekran', 'arka', isOn);
  }
  function shoot() {
    T.closeShade();
    setTimeout(function () { T.anim(T.glass, [{ opacity: 0.2 }, { opacity: 1 }], 350); T.island({ icon: function () { return icon('makas'); }, left: 'Ekran', right: 'Görüntü alındı', ms: 2200 }); }, 430);
  }
  function upright(name, ic, get, set) { var fill = h('i'), s = h('div', 'kaydirgec', fill, icon(ic)); bindSlider(s, fill, name, get, set, true); return s; }
  T.paintControl = function (el) {
    var play = button('', 'Oynat veya duraklat', function () { T.music.toggle(); paintMusic(); }), title = h('b'), box = h('div', 'cal-kutu', title, h('div', '', button('', 'Önceki', function () { T.music.step(-1); paintMusic(); }, icon('once')), play, button('', 'Sonraki', function () { T.music.step(1); paintMusic(); }, icon('sonra'))));
    function paintMusic() { title.textContent = T.music.isOn ? T.music.title() : 'Oynatılmıyor'; play.replaceChildren(icon(T.music.isOn ? 'dur' : 'cal')); }
    paintMusic();
    el.replaceChildren(h('div', 'd-ust', wide('wifi', 'wifi', 'Ev'), wide('veri', 'ag', '5G'), box, h('div', 'd-kay', upright('Parlaklık', 'gunes', function () { return light; }, setLight), upright('Ses', 'ses', function () { return volume; }, function (v) { volume = v; }))),
      h('div', 'd-kareler', tile('Arka ekran', 'arka', flipRear, function () { return S.rear; }, 'arka', 'mor-k'), flip('bt', 'bt'), flip('ucak', 'ag'), flip('sessiz', 'ses'),
        flip('fener'), tile('Ekran al', 'makas', shoot), flip('gece', 'ekran'), flip('yon'),
        tile('Ekran kaydı', 'kayit', function () { T.toggleRecord('ekrankaydi'); }, function () { return T.isRecording('ekrankaydi'); }), flip('nfc'), flip('konum'), flip('nokta', 'ag'),
        flip('tasarruf', 'pil'), flip('okuma', 'ekran'), flip('rahatsiz', 'bildirim'), tile('Kilitle', 'guc', T.lock)));
  };
  apply();
  setLight(light);
  T.start();
})();

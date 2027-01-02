/* Gezilebilir telefon — gövde: açılış, kilit, ana ekran, bildirim ve denetim paneli, Dinamik Ada, arka ekran.
   Uygulamalar telefon-uyg.js, Ayarlar telefon-ayar.js içindedir. Tamamı gösterimdir; sunucuya istek atmaz. */
(function () {
  'use strict';
  var box = document.querySelector('[data-telefon]');
  if (!box) return;

  var IMG = 'img/ekran/', BOOT_MS = 2300, MOVE_PX = 7, SWIPE_PX = 40, BANNER_MS = 4200;
  var EASE = 'cubic-bezier(.2,.85,.25,1)';
  var THEMES = [{ id: 'palmiye', name: 'Gün batımı' }, { id: 'okuyan', name: 'Kır bahçesi' }, { id: 'cam', name: 'Cam' }, { id: 'agac', name: 'Ulu ağaç' }];
  var ORDER = ['hava', 'galeri', 'muzik', 'temalar', 'ayarlar', 'guvenlik', 'takvim', 'saat', 'telefon', 'mesaj', 'tarayici', 'kamera', 'dosya', 'hesap', 'notlar', 'rehber', 'kaydedici', 'pusula', 'video', 'ekrankaydi'];
  var NAMES = { hava: 'Hava Durumu', galeri: 'Galeri', muzik: 'Müzik', temalar: 'Temalar', ayarlar: 'Ayarlar', guvenlik: 'Güvenlik', takvim: 'Takvim', saat: 'Saat', telefon: 'Telefon', mesaj: 'Mesajlar', tarayici: 'Tarayıcı', kamera: 'Kamera', dosya: 'Dosyalar', hesap: 'Hesap Makinesi', notlar: 'Notlar', rehber: 'Rehber', kaydedici: 'Ses Kaydı', pusula: 'Pusula', video: 'Video', ekrankaydi: 'Ekran Kaydı' };
  var ICONS = {
    geri: 'M15 5l-7 7 7 7', ileri: 'M9 5l7 7-7 7', kapat: 'M6 6l12 12M18 6L6 18', arti: 'M12 5v14M5 12h14', ara: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l4 4', tik: 'M5 12l5 5 9-10',
    wifi: 'M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9.5 16.5a4 4 0 0 1 5 0M12 20h.01', bt: 'M7 7l10 10-5 4V3l5 4L7 17', veri: 'M8 20V5L5 8M16 4v15l3-3', ucak: 'M12 3v18M12 9l9 5M12 9l-9 5M12 18l4 3M12 18l-4 3',
    sessiz: 'M6 16V11a6 6 0 0 1 9-5.200M18 11v5l2 2H7M10 21h4M4 4l16 16', yon: 'M4 12a8 8 0 0 1 13.500-5.800M18 3v4h-4M20 12a8 8 0 0 1-13.500 5.800M6 21v-4h4M10 11h4v3h-4z', konum: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z', nokta: 'M12 11a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zM8 16.500a5.500 5.500 0 1 1 8 0M5 19.500a9.500 9.500 0 1 1 14 0',
    pilyap: 'M4 8h14v9H4zM18 11h2v3h-2M12 9.500l-3 3.500h4l-3 3', goz: 'M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', rahatsiz: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 12h8', guc: 'M12 3v9M7 6.500a8 8 0 1 0 10 0',
    zil: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', fener: 'M8 3h8v4l-2 3v11h-4V10L8 7zM12 13v2', makas: 'M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M9 12h6', ay: 'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z', kilit: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
    kayit: 'M3 7h12v10H3zM15 11l6-4v10l-6-4', arka: 'M6 2h12v20H6zM6 10h12M9 6h.01M13 6h2', nfc: 'M6 5v14M10 7c2 3 2 7 0 10M14 5c3 4 3 10 0 14', gunes: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
    ses: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6', cal: 'M8 5l11 7-11 7z', dur: 'M9 5v14M15 5v14', once: 'M18 5L9 12l9 7zM6 5v14', sonra: 'M6 5l9 7-9 7zM18 5v14', tel: 'M6 3l4 1 1 5-3 2a12 12 0 0 0 5 5l2-3 5 1 1 4c-1 3-4 3-6 2A21 21 0 0 1 4 9C3 7 4 4 6 3z',
    mesaj: 'M4 5h16v11H10l-5 4v-4H4z', mik: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', tus: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01', yolla: 'M4 12l16-8-6 16-3-7z', sil: 'M9 6H21v12H9l-6-6zM12 10l5 5M17 10l-5 5', yenile: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', cop: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'
  };

  function h(tag, cls) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (tag === 'button') el.type = 'button';
    for (var i = 2; i < arguments.length; i++) if (arguments[i] !== null && arguments[i] !== undefined) el.append(arguments[i]);
    return el;
  }
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ti'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', ICONS[name]); s.append(p);
    return s;
  }
  function button(cls, label, fn) {
    var b = h('button', cls);
    if (label) b.setAttribute('aria-label', label);
    for (var i = 3; i < arguments.length; i++) if (arguments[i]) b.append(arguments[i]);
    b.addEventListener('click', fn);
    return b;
  }
  function picture(name, cls) { var i = h('img', cls); i.src = IMG + name + '.webp'; i.alt = ''; i.draggable = false; return i; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function duration(sec) { return pad(Math.floor(sec / 60)) + ':' + pad(Math.floor(sec % 60)); }
  function clock() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function appIcon(id) {
    var n = ORDER.indexOf(id), i = h('i', 'simge');
    i.style.backgroundPosition = (n % 5 * 25) + '% ' + (Math.floor(n / 5) * 100 / 3) + '%';
    return i;
  }

  var glass = box.querySelector('.cam'), stage = box.querySelector('.dene-sahne'), rear = box.querySelector('.arka-sahne');
  var tabs = Array.prototype.slice.call(box.querySelectorAll('[data-sec]'));
  var isStill = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var state = { theme: THEMES[0].id, isLocked: true, isBooted: false, app: null, notes: [], live: [], rear: '',
    set: { bicim: 0, sure: 5, titresim: true, icerik: true }, on: { wifi: true, veri: true, bt: false, nfc: true, yon: true, konum: true } };

  /* ---------- katmanlar ---------- */
  var L = {
    duvar: h('div', 'duvar'), ev: h('div', 'ev-kat'), kap: h('div', 'uyg-kat'), kilit: h('div', 'kilit-kat'), son: h('div', 'son-kat'), golge: h('div', 'golge'),
    durum: h('div', 'ustbar'), ada: h('button', 'ada'), bant: h('div', 'bant-kat'), kis: h('div', 'kis'), jest: h('button', 'jest'), tepe: h('div', 'tepe'), kenar: h('div', 'kenar'), kenar2: h('div', 'kenar sag-k'), ok: h('div', 'geri-ok', icon('geri'))
  };
  Object.keys(L).forEach(function (k) { glass.append(L[k]); });
  L.ada.type = L.jest.type = 'button';
  L.jest.setAttribute('aria-label', 'Ana ekrana dön');
  L.ada.setAttribute('aria-label', 'Dinamik Ada');

  function anim(el, frames, ms, done) {
    if (isStill || !el.animate) { if (done) done(); return; }
    var a = el.animate(frames, { duration: ms, easing: EASE, fill: 'backwards' });
    if (done) a.onfinish = done;
  }

  /* ---------- durum çubuğu ---------- */
  var timeEl = h('b', '', clock()), pilEl = h('span', 'pil', '84');
  var signalEl = h('span', 'sinyal', icon('wifi'), h('i'), h('i'), h('i'), h('i')), statusEl = h('span', 'durum-ic');
  L.durum.append(timeEl, h('span', 'sag', statusEl, signalEl, pilEl));
  var clockEls = [timeEl];
  setInterval(function () { clockEls.forEach(function (e) { e.textContent = clock(); }); }, 5000);
  /** Durum çubuğu yazısı: koyu zeminde beyaz, açık sayfada siyah. */
  function tint() {
    var page = state.app && state.app.pages[state.app.pages.length - 1];
    glass.classList.toggle('acik-zemin', !!page && !page.classList.contains('koyu-s') && !glass.classList.contains('gece') && !L.golge.classList.contains('on'));
  }

  /* ---------- ana ekran ---------- */
  function shortcut(id) {
    return button('kisayol', NAMES[id], function (e) { openApp(id, e.currentTarget.firstChild); }, appIcon(id), h('span', '', id === 'hesap' ? 'Hesap' : NAMES[id]));
  }
  function buildHome() {
    var d = new Date(), time = h('strong', '', clock()), pager = h('div', 'sayfalar kay-x'), dots = h('div', 'sayfa-nokta', h('i', 'on'), h('i'));
    clockEls = [timeEl, time];
    var widget = button('saat-w', 'Saat', function () { openApp('saat'); }, h('span', '', d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })), time);
    var first = h('div', 'sayfa1'), second = h('div', 'sayfa1 iki'), grid1 = h('div', 'izg'), grid2 = h('div', 'izg'), dock = h('div', 'dok');
    ORDER.slice(0, 8).forEach(function (id) { grid1.append(shortcut(id)); });
    ORDER.slice(12).forEach(function (id) { grid2.append(shortcut(id)); });
    ORDER.slice(8, 12).forEach(function (id) { dock.append(shortcut(id)); });
    first.append(widget, grid1);
    second.append(button('afis', 'Müzik', function () { T.music.toggle(); }, picture('arka-prime')), grid2);
    pager.append(first, second);
    pager.addEventListener('scroll', function () {
      var i = Math.round(pager.scrollLeft / pager.clientWidth);
      Array.prototype.forEach.call(dots.children, function (x, n) { x.classList.toggle('on', n === i); });
    });
    L.ev.replaceChildren(pager, dots, dock);
  }
  function applyTheme(id) {
    state.theme = id;
    glass.style.setProperty('--simge', 'url("' + new URL(IMG + id + '-simge.webp', document.baseURI).href + '")');
    setWallpaper(IMG + id + '-duvar.webp');
    L.kilit.replaceChildren(picture(id + '-kilit'), h('span', 'kilit-ipucu', 'Açmak için yukarı kaydırın'));
    glass.dataset.tema = id;
  }
  function setWallpaper(src) { L.duvar.style.backgroundImage = 'url("' + src + '")'; }

  /* ---------- kilit ---------- */
  function lock() { closeShade(); hideRecents(); dropApp(); state.isLocked = true; L.kilit.style.transform = ''; glass.classList.add('kilitli'); markTab(''); }
  function unlock(from) {
    if (!state.isLocked) return;
    state.isLocked = false;
    var y = from || 0;
    glass.classList.remove('kilitli');
    L.kilit.style.transform = 'translateY(-105%)';
    anim(L.kilit, [{ transform: 'translateY(' + y + 'px)' }, { transform: 'translateY(-105%)' }], 380);
    anim(L.ev, [{ transform: 'scale(1.12)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480);
  }

  /* ---------- uygulama penceresi ---------- */
  /* Açık uygulamalar: listedekiler kaldığı yerden sürer; diğerleri (içeriği sık değişenler) baştan açılır. */
  var KEPT = ['ayarlar', 'tarayici', 'muzik', 'saat', 'hesap', 'notlar', 'dosya', 'hava', 'kamera', 'rehber', 'takvim', 'pusula', 'guvenlik', 'kaydedici', 'ekrankaydi'];
  var MAX_RECENTS = 8, CARD_SCALE = 0.62, HOLD_MS = 220, HOLD_PX = 55, recents = [];
  function snapshot(app) {
    var copy = app.el.cloneNode(true), from = app.el.querySelectorAll('.kay-y,.kay-x');
    copy.removeAttribute('style'); copy.inert = true;
    Array.prototype.forEach.call(copy.querySelectorAll('video'), function (v) { var i = h('img'); i.src = v.poster; i.alt = ''; v.replaceWith(i); });
    copy.places = Array.prototype.map.call(from, function (e) { return [e.scrollLeft, e.scrollTop]; });
    return copy;
  }
  function destroy(entry) { if (!entry.app) return; if (entry.app.close) entry.app.close(); entry.app.el.remove(); }
  function forget(id) { recents.forEach(function (r) { if (r.id === id) destroy(r); }); recents = recents.filter(function (r) { return r.id !== id; }); }
  /** Uygulamayı arka plana alır; ekrandan kaldırmak çağıranın işidir. */
  function sleep(app) {
    var isKept = KEPT.indexOf(app.id) >= 0, entry = { id: app.id, node: snapshot(app), app: isKept ? app : null, param: app.resume ? app.resume() : undefined };
    forget(app.id);
    if (!isKept && app.close) app.close();
    recents = [entry].concat(recents);
    recents.slice(MAX_RECENTS).forEach(destroy);
    recents = recents.slice(0, MAX_RECENTS);
    state.app = null; app.el.inert = true;
    return isKept;
  }
  function dropApp() {
    var app = state.app;
    if (!app) return;
    if (sleep(app)) { app.el.style.transform = ''; app.el.classList.add('uyku'); } else app.el.remove();
    tint();
  }
  function openApp(id, source, param) {
    unlock(); closeShade(); hideRecents();
    if (state.app && state.app.id === id && param === undefined) { markTab(id); return; }
    dropApp();
    var slept = recents.filter(function (r) { return r.id === id; })[0], isResumed = !!(slept && slept.app && param === undefined);
    if (slept && !isResumed) forget(id);
    var app = isResumed ? slept.app : { id: id, el: h('div', 'uyg'), pages: [], close: null }, el = app.el;
    state.app = app;
    if (isResumed) { recents = recents.filter(function (r) { return r !== slept; }); el.classList.remove('uyku'); el.inert = false; tint(); }
    else { L.kap.append(el); push(T.apps[id](app, param), true); }
    markTab(id);
    var g = glass.getBoundingClientRect(), r = source ? source.getBoundingClientRect() : null, k = g.width / glass.offsetWidth;
    app.from = r && r.width ? { x: (r.left - g.left) / k, y: (r.top - g.top) / k, s: r.width / g.width } : { x: glass.offsetWidth * 0.4, y: glass.offsetHeight * 0.6, s: 0.2 };
    anim(el, [{ transform: small(app.from), opacity: 0.2, borderRadius: '70px' }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1, borderRadius: '44px' }], 400);
  }
  function small(f) { return 'translate(' + f.x + 'px,' + f.y + 'px) scale(' + f.s + ',' + f.s * 0.5 + ')'; }
  /** Yeni sayfayı açık uygulamanın üstüne sürer. */
  function push(page, isFirst) {
    var app = state.app, below = app.pages[app.pages.length - 1];
    app.pages = app.pages.concat(page);
    app.el.append(page);
    if (below) below.inert = true;
    if (!isFirst) {
      anim(page, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 320);
      if (below) anim(below, [{ transform: 'none' }, { transform: 'translateX(-25%)' }], 320);
    }
    tint();
  }
  function home() {
    closeShade();
    if (state.isLocked) { unlock(); return; }
    if (L.son.classList.contains('on')) { hideRecents(); return; }
    var app = state.app;
    markTab('');
    if (!app) { L.ev.querySelector('.sayfalar').scrollTo({ left: 0, behavior: 'smooth' }); return; }
    var isKept = sleep(app), now = app.el.style.transform || 'none';
    tint();
    app.el.style.transform = '';
    anim(app.el, [{ transform: now, opacity: 1, borderRadius: '44px' }, { transform: small(app.from), opacity: 0, borderRadius: '70px' }], 330, function () { if (state.app === app) return; if (isKept) app.el.classList.add('uyku'); else app.el.remove(); });
    anim(L.ev, [{ transform: 'scale(.92)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], 380);
  }
  function back() {
    if (L.golge.classList.contains('on')) { closeShade(); return; }
    if (L.son.classList.contains('on')) { hideRecents(); return; }
    var app = state.app;
    if (!app) return;
    var now = app.pages[app.pages.length - 1];
    if (now.onBack && now.onBack()) return;
    if (app.pages.length < 2) { home(); return; }
    var top = app.pages[app.pages.length - 1], below = app.pages[app.pages.length - 2];
    app.pages = app.pages.slice(0, -1);
    below.inert = false;
    if (top.onLeave) top.onLeave();
    anim(below, [{ transform: 'translateX(-25%)' }, { transform: 'none' }], 300);
    anim(top, [{ transform: 'none' }, { transform: 'translateX(100%)' }], 300, function () { top.remove(); });
    tint();
  }
  /* ---------- açık uygulamalar ekranı ---------- */
  function hideRecents() { L.son.classList.remove('on'); L.son.inert = true; }
  function showRecents() {
    if (state.isLocked) return;
    closeShade(); dropApp(); markTab('');
    paintRecents(); L.son.classList.add('on'); L.son.inert = false;
    var first = L.son.querySelector('.son-kart');
    if (first) anim(first, [{ transform: 'translateY(4em) scale(1.45)' }, { transform: 'none' }], 380);
  }
  function killApp(id) { forget(id); T.onKill(id); }
  function paintRecents() {
    var rail = h('div', 'son-raf kay-x');
    if (!recents.length) { L.son.replaceChildren(h('p', 'bos', 'Açık uygulama yok')); return; }
    recents.forEach(function (r) { rail.append(recentCard(r)); });
    L.son.replaceChildren(rail, button('son-temizle', 'Tümünü kapat', function () {
      recents.slice().forEach(function (r, i) { killApp(r.id); });
      anim(rail, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }], 260, hideRecents);
    }, icon('kapat')));
    recents.forEach(function (r) { Array.prototype.forEach.call(r.node.querySelectorAll('.kay-y,.kay-x'), function (e, i) { var p = r.node.places[i]; if (p) { e.scrollLeft = p[0]; e.scrollTop = p[1]; } }); });
  }
  /** Dokununca uygulama açılır, yukarı atınca (ya da Delete tuşuyla) kapanır. */
  function recentCard(r) {
    var w = glass.offsetWidth, tall = glass.offsetHeight, view = h('span', 'son-onizleme', r.node);
    var card = button('son-kart', NAMES[r.id] + ' uygulamasına dön', function () { openApp(r.id, view, r.param); }, h('span', 'son-ad', appIcon(r.id), h('span', '', NAMES[r.id])), view);
    view.style.width = w * CARD_SCALE + 'px'; view.style.height = tall * CARD_SCALE + 'px';
    r.node.style.cssText = 'width:' + w + 'px;height:' + tall + 'px;transform:scale(' + CARD_SCALE + ')';
    function away(from) { anim(card, [{ transform: 'translateY(' + from + 'px)', opacity: 1 }, { transform: 'translateY(-120%)', opacity: 0 }], 240, function () { killApp(r.id); if (recents.length) { card.remove(); } else hideRecents(); }); }
    drag(card, function (dx, dy, s) {
      if (s.isUp === undefined) { s.isUp = dy < 0 && -dy > Math.abs(dx); if (s.isUp) isPulling = true; }
      if (s.isUp) card.style.transform = 'translateY(' + Math.min(0, dy) + 'px)';
    }, function (dx, dy, s) {
      if (!s.isUp) return;
      isPulling = false; card.style.transform = '';
      if (dy < -SWIPE_PX * 1.5) away(dy); else anim(card, [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], 220);
    });
    card.addEventListener('keydown', function (e) { if (e.key === 'Delete') away(0); });
    return card;
  }
  L.son.addEventListener('click', function (e) { if (!e.target.closest('button')) hideRecents(); });

  /** Uygulama sayfası; hepsinde sol üstte geri vardır. opt: {isDark, isPlain (başlıksız), noBack (uygulamanın ilk sayfası, büyük başlık), action} */
  function page(title, opt) {
    opt = opt || {};
    var el = h('div', 's' + (opt.isDark ? ' koyu-s' : '')), body = h('div', 'govde kay-y');
    el.append(h('div', 'ust', button('geri-d', 'Geri', back, icon('geri')), opt.isPlain ? null : h('b', '', title), opt.action || null));
    if (opt.noBack) el.classList.add('buyuk');
    el.append(body);
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) body.append(arguments[i]);
    el.body = body;
    return el;
  }

  /* ---------- Dinamik Ada ---------- */
  var adaTimer = null, shown = null;
  function side(x) { return typeof x === 'string' ? h('span', '', x) : x; }
  function paintIsland(d, kind) {
    shown = d;
    L.ada.className = 'ada' + (kind ? ' ' + kind : '');
    glass.classList.toggle('ada-genis', !!kind); glass.classList.toggle('ada-tam', kind === 'genis' || kind === 'kart');
    if (!d) { L.ada.replaceChildren(); return; }
    if (kind === 'kart') { L.ada.replaceChildren(d.card()); return; }
    L.ada.replaceChildren(h('span', 'a-sol', d.icon ? d.icon() : null, d.left ? side(d.left) : null), h('span', 'a-sag', side(typeof d.right === 'function' ? d.right() : d.right || '')));
  }
  /** Süren iş varsa ada onu gösterir, yoksa kamera deliğine döner. */
  function restIsland() {
    clearTimeout(adaTimer);
    var last = state.live[state.live.length - 1];
    paintIsland(last || null, last ? 'orta' : '');
  }
  function island(d) {
    clearTimeout(adaTimer);
    paintIsland(d, 'genis');
    adaTimer = setTimeout(restIsland, (d.ms || state.set.sure * 1000));
  }
  function expand(d) {
    clearTimeout(adaTimer);
    paintIsland(d, 'kart');
    if (!d.isSticky) adaTimer = setTimeout(restIsland, 6000);
  }
  function setLive(id, d) {
    state.live = state.live.filter(function (x) { return x.id !== id; });
    if (d) { d.id = id; state.live = state.live.concat(d); }
    restIsland(); paintNotes();
  }
  L.ada.addEventListener('click', function (e) {
    if (e.target.closest('[data-is]') || !shown) return;
    if (L.ada.classList.contains('kart')) { if (shown.open) { var go = shown.open; restIsland(); go(); } else restIsland(); return; }
    if (shown.card) expand(shown); else if (shown.open) shown.open();
  });
  /** Kart içindeki düğme: ada zaten düğme olduğu için span + role kullanılır. */
  function act(cls, label, fn) {
    var b = h('span', 'is ' + cls);
    b.setAttribute('role', 'button'); b.tabIndex = 0; b.dataset.is = '1'; b.setAttribute('aria-label', label);
    for (var i = 3; i < arguments.length; i++) b.append(arguments[i]);
    function run(e) { e.stopPropagation(); e.preventDefault(); fn(); }
    b.addEventListener('click', run);
    b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') run(e); });
    return b;
  }

  /* ---------- bildirimler ---------- */
  function noteCard(n) {
    return h('span', 'kart-b', n.icon(), h('span', 'kart-y', h('b', '', n.title), h('span', '', n.text)));
  }
  /** n: {app, title, text, icon, open}. Dinamik Ada ayarındaki biçime uyar. */
  function notify(n) {
    n.icon = n.icon || function () { return appIcon(n.app); };
    n.time = clock();
    state.notes = [n].concat(state.notes).slice(0, 8);
    paintNotes();
    if (state.on.rahatsiz) return; // Rahatsız Etmeyin: yalnız panele düşer
    var style = state.set.bicim;
    if (state.set.titresim) { glass.parentNode.classList.remove('titre'); void glass.offsetWidth; glass.parentNode.classList.add('titre'); }
    var hidden = !state.set.icerik, name = NAMES[n.app] || 'FMKOS';
    if (style !== 1) island({ icon: n.icon, left: hidden ? name : n.title, right: hidden ? 'Yeni bildirim' : n.text, open: n.open, card: function () { return hidden ? noteCard({ icon: n.icon, title: name, text: 'Yeni bildirim' }) : noteCard(n); } });
    if (style !== 0) banner(hidden ? { icon: n.icon, title: name, text: 'Yeni bildirim', open: n.open } : n);
  }
  function banner(n) {
    var b = button('bildirim', n.title, function () { b.remove(); if (n.open) n.open(); }, n.icon(), h('span', 'kart-y', h('b', '', n.title), h('span', '', n.text)));
    L.bant.replaceChildren(b);
    anim(b, [{ transform: 'translateY(-150%)' }, { transform: 'none' }], 380);
    setTimeout(function () { anim(b, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-60%)' }], 260, function () { b.remove(); }); }, BANNER_MS);
  }
  function toast(text) {
    var t = h('div', 'tost', text);
    glass.append(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------- bildirim çubuğu ve denetim merkezi ---------- */
  var noteList = h('div', 'b-liste kay-y'), control = h('div', 'denet kay-y'), shadeTabs = [], pages2 = h('div', 'golge-kay', h('div', 'golge-s', noteList), h('div', 'golge-s', control));
  function shadeTab(i) {
    L.golge.dataset.yan = i;
    shadeTabs.forEach(function (t, n) { t.setAttribute('aria-pressed', String(n === i)); });
    pages2.children[0].inert = i === 1; pages2.children[1].inert = i === 0;
  }
  function paintNotes() {
    noteList.replaceChildren();
    state.live.forEach(function (d) { if (d.note) noteList.append(d.note()); });
    state.notes.forEach(function (n) {
      noteList.append(button('bildirim', n.title, function () { removeNote(n); closeShade(); if (n.open) n.open(); }, n.icon(), h('span', 'kart-y', h('b', '', n.title), h('span', '', n.text)), h('small', '', n.time)));
    });
    if (state.notes.length) noteList.append(button('temizle', 'Bildirimleri temizle', function () { state.notes = []; paintNotes(); }, icon('kapat')));
    if (!noteList.children.length) noteList.append(h('p', 'bos', 'Yeni bildirim yok'));
  }
  function removeNote(n) { state.notes = state.notes.filter(function (x) { return x !== n; }); paintNotes(); }
  function openShade(i) {
    if (state.isLocked) return;
    shadeTab(i || 0); paintNotes(); T.paintControl(control);
    L.golge.style.transform = ''; L.golge.classList.add('on'); L.golge.inert = false; restIsland(); tint();
  }
  function closeShade() { L.golge.style.transform = ''; L.golge.classList.remove('on'); L.golge.inert = true; tint(); }
  ['Bildirimler', 'Denetim merkezi'].forEach(function (t, i) { shadeTabs.push(button('', '', function () { shadeTab(i); }, t)); });
  L.golge.append(h('div', 'golge-ust', shadeTabs[0], shadeTabs[1]), pages2, button('golge-alt', 'Paneli kapat', closeShade));
  closeShade(); shadeTab(0);

  /* ---------- dokunma ---------- */
  var isDragged = false;
  /** Sürükleme: move(dx, dy) parmağı izler, end(dx, dy) sonucu verir. */
  function drag(el, move, end) {
    var s = null;
    el.addEventListener('pointerdown', function (e) { if (!e.target.closest('input')) s = { x: e.clientX, y: e.clientY, id: e.pointerId, target: e.target, isMoving: false }; });
    window.addEventListener('pointermove', function (e) {
      if (!s || e.pointerId !== s.id) return;
      var dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.isMoving && Math.max(Math.abs(dx), Math.abs(dy)) < MOVE_PX) return;
      s.isMoving = isDragged = true;
      move(dx, dy, s, e);
    });
    function finish(e) {
      if (!s || e.pointerId !== s.id) return;
      var was = s; s = null;
      var isCut = e.type === 'pointercancel'; // tarayıcı kendi kaydırmasını başlattı
      if (was.isMoving) { end(isCut ? 0 : e.clientX - was.x, isCut ? 0 : e.clientY - was.y, was); setTimeout(function () { isDragged = false; }, 0); }
    }
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  }
  glass.addEventListener('click', function (e) { if (isDragged) { e.stopPropagation(); e.preventDefault(); } }, true);

  drag(L.kilit, function (dx, dy) { L.kilit.style.transform = 'translateY(' + Math.min(0, dy) + 'px)'; },
    function (dx, dy) { if (dy < -SWIPE_PX) unlock(dy); else { L.kilit.style.transform = ''; anim(L.kilit, [{ transform: 'translateY(' + Math.min(0, dy) + 'px)' }, { transform: 'none' }], 250); } });
  L.kilit.addEventListener('click', function () { unlock(); });

  /* Panel, durum çubuğundan da genişlemiş adanın üstünden de çekilir. */
  var PULL_SPEED = 1.8, isPulling = false;
  function pull(dy, s) {
    if (!s.isReady) { s.isReady = isPulling = true; var r = glass.getBoundingClientRect(); openShade(s.x > r.left + r.width / 2 ? 1 : 0); L.golge.classList.add('surer'); }
    L.golge.style.transform = 'translateY(' + Math.min(0, dy * PULL_SPEED - glass.offsetHeight) + 'px)';
  }
  function pullEnd(dy, s) {
    if (!s.isReady) return;
    isPulling = false; L.golge.classList.remove('surer');
    if (dy > SWIPE_PX) L.golge.style.transform = ''; else closeShade();
  }
  [L.tepe, L.ada].forEach(function (el) { drag(el, function (dx, dy, s) { if (!state.isLocked) pull(dy, s); }, function (dx, dy, s) { pullEnd(dy, s); }); });
  /** Ekranın her yerinden aşağı: solda bildirimler, sağda denetim merkezi. Aşağı kaymış liste önce kendi başına döner. */
  function canPull(target) {
    var list = target.closest('.kay-y');
    return !state.isLocked && !target.closest('.kaydirgec,.pusula') && (!list || list.scrollTop <= 0);
  }
  [L.ev, L.kap].forEach(function (el) { drag(el, function (dx, dy, s) {
    if (s.isPull === undefined) s.isPull = dy > Math.abs(dx) && canPull(s.target);
    if (s.isPull) pull(dy, s);
  }, function (dx, dy, s) { pullEnd(dy, s); }); });
  /* Dokunmatikte sayfanın kendisi kaymasın: hareket bizdeyse tarayıcıya bırakılmaz. */
  glass.parentNode.addEventListener('touchmove', function (e) { if (isPulling && e.cancelable) e.preventDefault(); }, { passive: false });
  L.tepe.addEventListener('click', function (e) { var r = glass.getBoundingClientRect(); openShade(e.clientX > r.left + r.width / 2 ? 1 : 0); });

  drag(L.golge, function (dx, dy, s) { if (s.isSlider === undefined) s.isSlider = !!document.querySelector('.kaydirgec.tutuldu'); if (!s.axis) {
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      var list = s.target.closest('.kay-y');
      s.isUp = !s.isSlider && s.axis === 'y' && dy < 0 && (!list || list.scrollTop + list.clientHeight >= list.scrollHeight - 1);
      if (s.isUp) { isPulling = true; L.golge.classList.add('surer'); }
    }
    if (s.isUp) L.golge.style.transform = 'translateY(' + Math.min(0, dy) + 'px)';
  }, function (dx, dy, s) {
    if (s.isUp) { isPulling = false; L.golge.classList.remove('surer'); if (dy < -SWIPE_PX) closeShade(); else L.golge.style.transform = ''; return; }
    if (!s.isSlider && s.axis === 'x' && Math.abs(dx) > SWIPE_PX) shadeTab(dx < 0 ? 1 : 0);
  });

  /* Alt çizgi: hızlı yukarı = ana ekran, yukarı çekip bekletince = açık uygulamalar. */
  drag(L.jest, function (dx, dy, s) {
    if (s.isRecents) return;
    var app = state.app, up = Math.min(0, dy);
    if (s.at === undefined || Math.abs(dy - s.at) > 4) {
      s.at = dy; clearTimeout(s.hold);
      if (up < -HOLD_PX) s.hold = setTimeout(function () { s.isRecents = true; showRecents(); }, HOLD_MS);
    }
    if (app) { app.el.style.transform = 'translateY(' + up * 0.5 + 'px) scale(' + Math.max(0.5, 1 + up / 700) + ')'; app.el.style.borderRadius = '44px'; }
  }, function (dx, dy, s) { clearTimeout(s.hold); if (s.isRecents) return; if (dy < -SWIPE_PX) home(); else if (state.app) state.app.el.style.transform = ''; });
  L.jest.addEventListener('click', home);

  /* Sol ve sağ kenardan (çerçevenin kendisi dahil) içeri kaydırınca geri gider; ok parmağı izler. */
  var frame = glass.parentNode;
  function edgeSide(s) {
    if (s.side !== undefined) return s.side;
    var r = glass.getBoundingClientRect();
    s.side = state.isLocked ? 0 : s.target === L.kenar ? 1 : s.target === L.kenar2 ? -1 : glass.contains(s.target) ? 0 : s.x <= r.left + 2 ? 1 : s.x >= r.right - 2 ? -1 : 0;
    s.k = r.width / glass.offsetWidth; s.top = r.top;
    return s.side;
  }
  drag(frame, function (dx, dy, s) {
    var side = edgeSide(s), far = Math.max(0, dx * side);
    if (!side) return;
    isPulling = true;
    L.ok.className = 'geri-ok on' + (side < 0 ? ' sag-k' : '') + (far > SWIPE_PX ? ' hazir' : '');
    L.ok.style.top = (s.y + dy - s.top) / s.k + 'px';
    L.ok.style.setProperty('--git', Math.min(1, far / 70));
  }, function (dx, dy, s) {
    if (!edgeSide(s)) return;
    isPulling = false; L.ok.classList.remove('on', 'hazir');
    if (dx * s.side > SWIPE_PX) back();
  });

  /* Fareyle de parmak gibi kaydırılır; dokunmatikte tarayıcının kendi kaydırması çalışır. */
  var mouse = null;
  glass.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.target.closest('input,.kaydirgec')) return;
    mouse = { x: e.clientX, y: e.clientY, h: e.target.closest('.kay-x'), v: e.target.closest('.kay-y'), axis: '' };
    mouse.left = mouse.h ? mouse.h.scrollLeft : 0; mouse.top = mouse.v ? mouse.v.scrollTop : 0;
  });
  window.addEventListener('pointermove', function (e) {
    if (!mouse || e.pointerType !== 'mouse') return;
    var dx = e.clientX - mouse.x, dy = e.clientY - mouse.y;
    if (!mouse.axis) { if (Math.max(Math.abs(dx), Math.abs(dy)) < MOVE_PX) return; mouse.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
    var el = mouse[mouse.axis];
    if (!el) return;
    isDragged = true;
    if (mouse.axis === 'h') { el.classList.add('tutuldu'); el.scrollLeft = mouse.left - dx; } else el.scrollTop = mouse.top - dy;
  });
  window.addEventListener('pointerup', function (e) {
    if (!mouse) return;
    var m = mouse, dx = e.clientX - m.x; mouse = null;
    setTimeout(function () { isDragged = false; }, 0);
    if (m.axis !== 'h' || !m.h) return;
    var w = m.h.clientWidth, at = Math.round(m.left / w);
    if (m.h.classList.contains('sayfalar')) m.h.scrollTo({ left: (at + (dx < -SWIPE_PX ? 1 : dx > SWIPE_PX ? -1 : 0)) * w, behavior: 'smooth' });
    setTimeout(function () { m.h.classList.remove('tutuldu'); }, 420);
  });

  /* ---------- arka ekran: sağda ikinci telefon ---------- */
  var rearBox = rear.querySelector('.rear'), rearTimer = null;
  function setRear(mode, node) {
    clearInterval(rearTimer);
    state.rear = mode;
    box.classList.toggle('cift', !!mode);
    box.querySelector('[data-tus=arka]').hidden = !mode;
    if (T.sync) T.sync();
    if (mode === 'arama') {
      var frames = ['arama1', 'arama2', 'arama3'].map(function (n, i) { return picture(n, 'arka-kare' + (i ? '' : ' on')); }), i = 0;
      rearBox.replaceChildren.apply(rearBox, frames);
      rearTimer = setInterval(function () { frames[i].classList.remove('on'); i = (i + 1) % frames.length; frames[i].classList.add('on'); }, 1800);
    } else if (node) rearBox.replaceChildren(node);
    else setTimeout(function () { if (!state.rear) rearBox.replaceChildren(); }, 700);
  }

  /* ---------- açılış ---------- */
  function markTab(id) { tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.sec === id)); }); }
  function boot() {
    var logo = h('img'), layer = h('div', 'katman acilis', logo);
    state.isBooted = true;
    hideRecents(); T.reset(); lock(); recents.forEach(destroy); recents = []; applyTheme(state.theme);
    logo.src = 'img/acilis.webp'; logo.alt = 'FMKOS açılıyor';
    glass.append(layer);
    setTimeout(function () { anim(layer, [{ opacity: 1 }, { opacity: 0 }], 450, function () { layer.remove(); }); }, BOOT_MS);
  }

  var T = window.FMKTel = { h: h, icon: icon, button: button, picture: picture, page: page, push: push, back: back, home: home, showRecents: showRecents, openApp: openApp, appIcon: appIcon, anim: anim,
    notify: notify, toast: toast, island: island, expand: expand, setLive: setLive, act: act, restIsland: restIsland, setRear: setRear, closeShade: closeShade, openShade: openShade,
    lock: lock, applyTheme: applyTheme, setWallpaper: setWallpaper, duration: duration, clock: clock, state: state, glass: glass, box: box, dim: L.kis, wall: L.duvar, statusEl: statusEl, batteryEl: pilEl, rearBox: rearBox, THEMES: THEMES, NAMES: NAMES, IMG: IMG, isStill: isStill, tint: tint, apps: {} };

  /** Uygulama dosyaları yüklendikten sonra çağrılır. */
  T.start = function () {
    buildHome(); applyTheme(state.theme); glass.classList.add('kilitli');
    tabs.forEach(function (t) { t.addEventListener('click', function () { T.jump(t.dataset.sec); markTab(t.dataset.sec); }); });
    box.querySelector('[data-tus=geri]').addEventListener('click', back);
    box.querySelector('[data-tus=ev]').addEventListener('click', home);
    box.querySelector('[data-tus=son]').addEventListener('click', function () { if (L.son.classList.contains('on')) hideRecents(); else { unlock(); showRecents(); } });
    box.querySelector('[data-tus=ac]').addEventListener('click', boot);
    box.querySelector('[data-tus=arka]').addEventListener('click', function () { T.closeRear(); });
    if (!('IntersectionObserver' in window)) { boot(); return; }
    new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting && !state.isBooted) boot(); }, { threshold: 0.3 }).observe(stage);
  };
})();

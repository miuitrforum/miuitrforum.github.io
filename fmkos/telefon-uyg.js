/* Gezilebilir telefon — uygulamalar. Kişiler, numaralar ve kayıtlar örnektir; hiçbir şey sunucuya gitmez. */
(function () {
  'use strict';
  var T = window.FMKTel;
  if (!T) return;
  var h = T.h, icon = T.icon, button = T.button, page = T.page, A = T.apps;
  var REPLY_MS = 1700;

  function row(opt) {
    var b = button('satir', '', opt.go || function () {}, opt.icon || null, h('span', 'satir-y', h('b', '', opt.title), opt.sub ? h('small', '', opt.sub) : null), opt.value ? h('em', '', opt.value) : null, opt.end || null);
    if (opt.keep) b.dataset.ad = opt.keep;
    return b;
  }
  function avatar(p) { return h('i', 'avatar r' + (p.color || 0), p.name.charAt(0)); }
  function card() { var c = h('div', 'kutu'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) c.append(arguments[i]); return c; }
  function every(ms, fn, app) { var t = setInterval(fn, ms), old = app.close; app.close = function () { clearInterval(t); if (old) old(); }; }
  T.row = row; T.card = card;

  /* ---------- kişiler, arama ---------- */
  var PEOPLE = [{ name: 'Babam', no: '0532 010 45 67', color: 0 }, { name: 'Mehmet', no: '0533 010 12 34', color: 1 }, { name: 'Zeynep', no: '0535 010 22 11', color: 3 }, { name: 'Annem', no: '0536 010 33 55', color: 4 }, { name: 'Ev', no: '0212 010 98 76', color: 2 }];
  var calls = [{ p: PEOPLE[0], when: 'bugün' }, { p: PEOPLE[1], when: 'dün' }, { p: PEOPLE[4], when: 'Pazartesi' }];
  var call = null;

  function callIsland() {
    return { icon: function () { return h('i', 'yesil-t', icon('tel')); }, left: call.p.name, right: callTime, isSticky: true, open: function () { T.openApp('telefon', null, 'arama'); }, card: callCard };
  }
  function callTime() { var s = h('span', 'sure', call && call.start ? T.duration((Date.now() - call.start) / 1000) : call && call.isIncoming ? 'arıyor' : 'aranıyor'); return s; }
  function callCard() {
    var c = h('span', 'kart-b', avatar(call.p), h('span', 'kart-y', h('b', '', call.p.name), h('span', '', call.isIncoming ? 'Gelen arama' : 'Görüşme sürüyor')), T.act('kirmizi', 'Kapat', endCall, icon('tel')));
    if (call.isIncoming) c.append(T.act('yesil', 'Yanıtla', answer, icon('tel')));
    return c;
  }
  setInterval(function () {
    if (!call || !call.start) return;
    var t = T.duration((Date.now() - call.start) / 1000);
    Array.prototype.forEach.call(T.box.querySelectorAll('.sure'), function (e) { e.textContent = t; });
  }, 1000);
  function startCall(p) {
    if (T.state.on.ucak) { T.toast('Uçak modu açık. Aramak için kapatın.'); return; }
    if (call) endCall();
    call = { p: p, start: 0 };
    var mine = call;
    T.setLive('arama', callIsland());
    calls = [{ p: p, when: 'şimdi' }].concat(calls).slice(0, 7);
    if (T.state.app && T.state.app.id === 'telefon') T.push(callPage()); else T.openApp('telefon', null, 'arama');
    setTimeout(function () { if (call === mine) connect(); }, 2300);
  }
  function connect() {
    call.start = Date.now(); call.isIncoming = false;
    Array.prototype.forEach.call(T.box.querySelectorAll('.sure'), function (e) { e.textContent = '00:00'; });
    T.setLive('arama', callIsland());
  }
  function incoming() {
    if (T.state.on.ucak) { T.toast('Uçak modu açıkken arama gelmez'); return; }
    if (call) return;
    call = { p: PEOPLE[0], start: 0, isIncoming: true };
    var d = callIsland();
    T.setLive('arama', d); T.expand(d);
  }
  function answer() { connect(); T.openApp('telefon', null, 'arama'); }
  function endCall() {
    if (!call) return;
    call = null; T.setLive('arama', null);
    if (T.state.rear === 'arama') T.setRear('');
    var app = T.state.app, top = app && app.pages[app.pages.length - 1];
    if (top && top.classList.contains('arama-s')) { if (app.pages.length > 1) T.back(); else T.home(); }
  }
  T.incoming = incoming; T.endCall = endCall;
  function toggleTile(label, name, fn) {
    var b = button('yuvarlak', label, function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (fn) fn(on); }, h('i', '', icon(name)), h('span', '', label));
    b.setAttribute('aria-pressed', 'false');
    return b;
  }
  function callPage() {
    var el = page('', { isPlain: true, isDark: true });
    el.classList.add('arama-s');
    var rec = toggleTile('Kaydet', 'mik', function (on) { T.toast(on ? 'Arama kaydı başladı' : 'Kayıt durdu'); });
    var rear = toggleTile('Arka ekran', 'arka', function (on) { T.setRear(on ? 'arama' : ''); });
    el.body.append(h('div', 'kim', avatar(call.p), h('b', '', call.p.name), callTime(), h('small', '', call.p.no)),
      h('div', 'tuslar3', rec, toggleTile('Sessiz', 'zil'), toggleTile('Hoparlör', 'ses'), rear, toggleTile('Tuşlar', 'tus'), toggleTile('Beklet', 'dur')), button('bitir', 'Aramayı bitir', endCall, icon('tel')));
    return el;
  }
  function peoplePage(isRoot) {
    var s = page('Kişiler', { noBack: isRoot }), list = h('div', 'liste'), input = h('input', 'ara-k');
    input.type = 'search'; input.placeholder = 'Kişilerde ara'; input.setAttribute('aria-label', 'Kişilerde ara');
    function paint() {
      var q = input.value.toLocaleLowerCase('tr');
      list.replaceChildren();
      PEOPLE.filter(function (p) { return p.name.toLocaleLowerCase('tr').indexOf(q) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'tr'); })
        .forEach(function (p) { list.append(row({ icon: avatar(p), title: p.name, sub: p.no, go: function () { T.push(personPage(p)); } })); });
      if (!list.children.length) list.append(h('p', 'bos', 'Kişi bulunamadı'));
    }
    input.addEventListener('input', paint); paint();
    s.body.append(input, list);
    return s;
  }
  function personPage(p) {
    return page('', {}, h('div', 'kim', avatar(p), h('b', '', p.name), h('small', '', p.no)),
      h('div', 'eylem', button('', 'Ara', function () { startCall(p); }, icon('tel'), 'Ara'), button('', 'Mesaj', function () { T.openApp('mesaj', null, p.name); }, icon('mesaj'), 'Mesaj'), button('', 'Video', function () { startCall(p); }, icon('kayit'), 'Video')),
      card(row({ title: 'Cep', value: p.no, go: function () { startCall(p); } }), row({ title: 'Zil sesi', value: 'Varsayılan' })));
  }
  A.rehber = function () { return peoplePage(true); };
  A.telefon = function (app, param) {
    app.resume = function () { return call ? 'arama' : undefined; };
    if (param === 'arama' && call) return callPage();
    var s = page('Telefon', { noBack: true }), list = h('div', 'liste'), shown = h('output', 'numara'), pad = h('div', 'tus-tak'), number = '';
    calls.forEach(function (c) { list.append(row({ icon: avatar(c.p), title: c.p.name, sub: c.p.no + ' · ' + c.when, go: function () { startCall(c.p); }, end: icon('tel') })); });
    [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']].forEach(function (k) {
      pad.append(button('', k[0], function () { if (number.length < 11) number += k[0]; paint(); }, h('b', '', k[0]), h('small', '', k[1])));
    });
    function paint() { shown.textContent = number; }
    s.classList.add('telefon-s');
    s.append(h('div', 'tuslar-alt', shown, pad, h('div', 'ara-sira', button('', 'Kişiler', function () { T.push(peoplePage(false)); }, 'Kişiler'),
      button('ara-d', 'Ara', function () {
        if (!number) { T.toast('Önce bir numara yazın ya da listeden seçin'); return; }
        var known = PEOPLE.filter(function (p) { return p.no.replace(/\s/g, '') === number; })[0];
        startCall(known || { name: number, no: 'Kayıtlı değil', color: 1 });
      }, icon('tel')), button('', 'Rakamı sil', function () { number = number.slice(0, -1); paint(); }, icon('sil')))));
    s.body.append(list);
    return s;
  };

  /* ---------- mesajlar ---------- */
  var ANSWERS = ['Harika, görüşürüz!', 'Tamamdır 👍', 'Süper, haber bekliyorum.', 'Çok sevindim!'];
  var threads = {
    'Babam': { p: PEOPLE[0], when: '14:20', list: [[0, 'Selam! Telefonu değiştirdin mi?'], [1, 'Hayır, aynı telefon. FMKOS kurdum.'], [0, 'Akşam yemeğe geliyor musun?']] },
    'Mehmet': { p: PEOPLE[1], when: '12:05', list: [[0, 'Fotoğrafları gönderdim, çok güzel olmuş.']] },
    'Zeynep': { p: PEOPLE[2], when: 'Dün', list: [[0, 'Yarın saat kaçta buluşuyoruz?']] },
    'Annem': { p: PEOPLE[3], when: 'Pzt', list: [[0, 'Eve gelince ara canım.']] }
  }, answerNo = 0, openThread = '';
  function threadPage(name) {
    var t = threads[name] || (threads[name] = { p: PEOPLE.filter(function (p) { return p.name === name; })[0], when: '', list: [] });
    var flow = h('div', 'sohbet'), input = h('input'), form = h('form', 'yaz', input, h('button', '', icon('yolla'))), s;
    openThread = name;
    input.placeholder = 'Mesaj yazın'; input.maxLength = 160; input.setAttribute('aria-label', 'Mesaj yazın'); form.lastChild.setAttribute('aria-label', 'Gönder');
    function add(m, isNew) { var b = h('p', m[0] ? 'ben' : 'o', m[1]); flow.append(b); if (isNew) T.anim(b, [{ transform: 'translateY(18px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); s.body.scrollTop = 99999; }
    s = page(name, { action: button('geri-d', 'Ara', function () { startCall(t.p); }, icon('tel')) }, flow);
    t.list.forEach(function (m) { add(m); });
    function send(text) {
      if (!text) return;
      if (T.state.on.ucak) { T.toast('Uçak modu açık, mesaj gönderilemedi'); return; }
      t.list = t.list.concat([[1, text]]); t.when = 'şimdi'; add([1, text], true); input.value = '';
      var typing = h('p', 'o yaziyor', h('i'), h('i'), h('i'));
      setTimeout(function () { flow.append(typing); s.body.scrollTop = 99999; }, 500);
      setTimeout(function () {
        var reply = [0, ANSWERS[answerNo++ % ANSWERS.length]];
        typing.remove(); t.list = t.list.concat([reply]);
        if (s.isConnected && openThread === name) add(reply, true);
        else T.notify({ app: 'mesaj', title: name, text: reply[1], open: function () { T.openApp('mesaj', null, name); } });
      }, REPLY_MS);
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value.trim()); });
    s.append(h('div', 'hazir kay-x', button('', '', function () { send('Geliyorum'); }, 'Geliyorum'), button('', '', function () { send('Birazdan ararım'); }, 'Birazdan ararım'), button('', '', function () { send('Tamam, teşekkürler'); }, 'Tamam, teşekkürler')), form);
    s.onLeave = function () { openThread = ''; };
    setTimeout(function () { s.body.scrollTop = 99999; }, 0);
    return s;
  }
  A.mesaj = function (app, name) {
    app.close = function () { openThread = ''; };
    app.resume = function () { return openThread || undefined; };
    if (name) return threadPage(name);
    var s = page('Mesajlar', { noBack: true }), list = h('div', 'liste');
    Object.keys(threads).forEach(function (n) { var t = threads[n], last = t.list[t.list.length - 1]; list.append(row({ icon: avatar(t.p), title: n, sub: last ? last[1] : '', value: t.when, go: function () { T.push(threadPage(n)); } })); });
    s.body.append(list);
    return s;
  };

  /* ---------- tarayıcı ---------- */
  A.tarayici = function () {
    var s = page('', { isPlain: true }), input = h('input'), form = h('form', 'adres', icon('kilit'), input, h('button', '', icon('yenile'))), view = h('div', 'web');
    input.setAttribute('aria-label', 'Adres'); input.placeholder = 'Ara veya adres yaz'; form.lastChild.setAttribute('aria-label', 'Git');
    var SITES = {
      'fmkos.github.io': function () {
        return [T.picture('../baslik', 'web-logo'), h('h4', '', 'Xiaomi\'niz tam Türkçe konuşsun.'), h('p', '', 'Kurulumu uzaktan bağlanıp biz yaparız.'),
          button('web-d', '', function () { document.getElementById('cihazlar') ? document.getElementById('cihazlar').scrollIntoView({ behavior: 'smooth' }) : scrollTo(0, 0); }, 'Cihazımı seç'), T.picture('../promax', 'web-tel')];
      },
      'miuiforum': function () { return [T.picture('../miuiforum', 'web-logo'), h('h4', '', 'Topluluk ve rehberler'), h('p', '', 'Sorular, kurulum rehberleri ve duyurular forumda.')]; }
    };
    function go(key) {
      input.value = key;
      view.className = 'web yukleniyor';
      setTimeout(function () {
        view.className = 'web';
        if (!T.state.on.wifi && !T.state.on.veri) { view.replaceChildren(h('h4', '', 'İnternet bağlantısı yok'), h('p', '', 'Wi-Fi veya mobil veriyi açıp yeniden deneyin.')); return; }
        view.replaceChildren.apply(view, SITES[key] ? SITES[key]() : [h('h4', '', 'Bu telefon bir gösterim'), h('p', '', 'Gerçek internete bağlanmaz. Ana sayfadaki kısayolları açabilirsiniz.')]);
      }, 550);
    }
    function start() {
      input.value = '';
      view.replaceChildren(h('div', 'web-kisa', button('', '', function () { go('fmkos.github.io'); }, T.picture('../logo'), 'FMKOS'), button('', '', function () { go('miuiforum'); }, T.picture('../miuiforum'), 'Forum')));
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, ''); if (v) go(v.indexOf('fmkos') >= 0 ? 'fmkos.github.io' : v.indexOf('forum') >= 0 ? 'miuiforum' : v); });
    s.onBack = function () { if (!input.value) return false; start(); return true; };
    s.classList.add('tarayici-s');
    s.body.append(view);
    s.append(form, h('div', 'web-alt', button('', 'Başlangıç sayfası', start, icon('geri')), button('', 'Yeni sekme', start, icon('arti'))));
    start();
    return s;
  };

  /* ---------- müzik ---------- */
  var TRACKS = [['Gün Batımı', 'palmiye'], ['Kır Bahçesi', 'okuyan'], ['Ulu Ağaç', 'agac']], TRACK_S = 184;
  var music = T.music = { no: 0, at: 0, isOn: false, subs: [] };
  function musicChanged() {
    var t = TRACKS[music.no];
    music.subs = music.subs.filter(function (f) { return f(); });
    T.setLive('muzik', music.isOn ? {
      icon: function () { return T.picture(t[1] + '-duvar', 'kapak'); }, right: function () { return h('span', 'cubuk', h('i'), h('i'), h('i'), h('i')); }, isSticky: true,
      card: function () { return h('span', 'kart-b', T.picture(t[1] + '-duvar', 'kapak'), h('span', 'kart-y', h('b', '', TRACKS[music.no][0]), h('span', '', 'Müzik')), T.act('', 'Duraklat', music.toggle, icon('dur')), T.act('', 'Sonraki', function () { music.step(1); }, icon('sonra'))); },
      open: function () { T.openApp('muzik'); }
    } : null);
  }
  music.title = function () { return TRACKS[music.no][0]; };
  music.toggle = function () { music.isOn = !music.isOn; musicChanged(); };
  music.step = function (n) { music.no = (music.no + n + TRACKS.length) % TRACKS.length; music.at = 0; music.isOn = true; musicChanged(); };
  setInterval(function () { if (!music.isOn) return; music.at++; if (music.at >= TRACK_S) music.step(1); }, 1000);
  A.muzik = function (app) {
    var s = page('', { isPlain: true, isDark: true }), cover = h('div', 'plak'), name = h('b'), bar = h('i'), now = h('small'), play = button('oynat', 'Oynat veya duraklat', music.toggle), list = h('div', 'liste');
    s.classList.add('muzik-s');
    TRACKS.forEach(function (t, i) { list.append(row({ icon: T.picture(t[1] + '-duvar', 'kapak'), title: t[0], sub: 'FMKOS seçkisi', go: function () { music.step(i - music.no); } })); });
    function paint() {
      cover.replaceChildren(T.picture(TRACKS[music.no][1] + '-duvar')); cover.classList.toggle('doner', music.isOn);
      name.textContent = music.title(); play.replaceChildren(icon(music.isOn ? 'dur' : 'cal'));
      return s.isConnected || !s.wasShown;
    }
    function tick() { bar.style.width = music.at / TRACK_S * 100 + '%'; now.textContent = T.duration(music.at) + ' / ' + T.duration(TRACK_S); }
    paint(); tick(); music.subs = music.subs.concat(paint); setTimeout(function () { s.wasShown = true; }, 0);
    every(1000, tick, app);
    s.body.append(cover, h('div', 'parca', name, h('div', 'cizgi', bar), now), h('div', 'oyn', button('', 'Önceki', function () { music.step(-1); }, icon('once')), play, button('', 'Sonraki', function () { music.step(1); }, icon('sonra'))), list);
    return s;
  };

  /* ---------- video ve arka ekran ---------- */
  var CLIPS = [['kedi', 'Kedi'], ['pencere', 'Pencere kenarı']], video = null;
  function clip(name, at) {
    var v = h('video');
    v.src = T.IMG + name + '.mp4'; v.poster = T.IMG + name + '.webp'; v.muted = v.loop = v.playsInline = true; v.setAttribute('playsinline', '');
    v.addEventListener('loadedmetadata', function () { v.currentTime = at || 0; }, { once: true });
    v.play().catch(function () { /* tarayıcı kendiliğinden oynatmayı kapatmış; kapak görünür */ });
    return v;
  }
  function videoNote() {
    var isRear = T.state.rear === 'video';
    return h('div', 'bildirim genis', T.picture(CLIPS[video.no][0], 'kapak'), h('span', 'kart-y', h('b', '', CLIPS[video.no][1]), h('span', '', isRear ? 'Arka ekranda oynuyor' : 'Video oynatılıyor')),
      button('arka-d' + (isRear ? ' on' : ''), isRear ? 'Ön ekrana al' : 'Arka ekrana gönder', T.toggleRearVideo, icon('arka')));
  }
  function videoLive() {
    T.setLive('video', video ? { icon: function () { return T.picture(CLIPS[video.no][0], 'kapak'); }, right: function () { return h('i', 'mor-t', icon(T.state.rear === 'video' ? 'arka' : 'cal')); }, isSticky: true, note: videoNote,
      open: function () { T.openApp('video', null, video.no); }, card: function () { return h('span', 'kart-b', T.picture(CLIPS[video.no][0], 'kapak'), h('span', 'kart-y', h('b', '', CLIPS[video.no][1]), h('span', '', T.state.rear === 'video' ? 'Arka ekranda' : 'Oynatılıyor')), T.act('mor', 'Arka ekran', T.toggleRearVideo, icon('arka')), T.act('', 'Kapat', stopVideo, icon('kapat'))); } } : null);
  }
  function stopVideo() { if (T.state.rear === 'video') T.setRear(''); if (video && video.el) video.el.pause(); video = null; videoLive(); var a = T.state.app; if (a && a.id === 'video' && a.pages.length > 1) T.back(); }
  T.toggleRearVideo = function () {
    if (T.state.rear === 'video') { T.closeRear(); return; }
    if (!video) T.openApp('video', null, 0);
    var at = video.el ? video.el.currentTime : 0;
    if (video.el) video.el.pause();
    T.closeShade();
    video.rearEl = clip(CLIPS[video.no][0], at);
    T.setRear('video', video.rearEl);
    videoLive(); paintPlayer();
  };
  T.closeRear = function (isShadeKept) {
    var was = T.state.rear;
    if (!isShadeKept) T.closeShade();
    T.setRear('');
    if (was === 'arama') { Array.prototype.forEach.call(T.glass.querySelectorAll('.yuvarlak[aria-label="Arka ekran"]'), function (b) { b.setAttribute('aria-pressed', 'false'); }); return; }
    if (!video) return;
    var at = video.rearEl ? video.rearEl.currentTime : 0;
    if (video.rearEl) video.rearEl.pause();
    video.rearEl = null;
    if (video.el && video.el.isConnected) { video.el.currentTime = at; video.el.play().catch(function () {}); }
    videoLive(); paintPlayer();
  };
  function paintPlayer() { var p = T.glass.querySelector('.oynatici'); if (!p) return; var isRear = T.state.rear === 'video'; p.classList.toggle('arkada-oynar', isRear); p.querySelector('.arka-buyuk span').textContent = isRear ? 'Ön ekrana al' : 'Arka ekranda izle'; }
  function playerPage(no) {
    if (T.state.rear === 'video' && video && video.no !== no) T.setRear('');
    if (!video || video.no !== no) video = { no: no };
    var isRear = T.state.rear === 'video', v = video.el = clip(CLIPS[no][0], 0), s = page(CLIPS[no][1], { isDark: true });
    if (isRear) v.pause();
    var play = button('oynat', 'Oynat veya duraklat', function () { if (T.state.rear === 'video') { T.closeRear(); return; } if (v.paused) v.play().catch(function () {}); else v.pause(); }, icon('dur'));
    v.addEventListener('play', function () { play.replaceChildren(icon('dur')); }); v.addEventListener('pause', function () { play.replaceChildren(icon('cal')); });
    var bar = h('i');
    v.addEventListener('timeupdate', function () { bar.style.width = v.currentTime / (v.duration || 1) * 100 + '%'; });
    s.classList.add('oynatici'); s.classList.toggle('arkada-oynar', isRear);
    s.body.append(h('div', 'video-k', v, h('div', 'arka-yazi', icon('arka'), 'Arka ekranda oynatılıyor')), h('div', 'cizgi', bar), h('div', 'oyn', play),
      button('arka-buyuk', '', T.toggleRearVideo, icon('arka'), h('span', '', isRear ? 'Ön ekrana al' : 'Arka ekranda izle')), h('p', 'aciklama', 'Bildirim çubuğundaki arka ekran simgesi de aynı işi yapar.'));
    s.onLeave = function () { if (T.state.rear !== 'video') { v.pause(); video = null; } videoLive(); };
    videoLive();
    return s;
  }
  A.video = function (app, no) {
    app.close = function () { if (video && video.el && T.state.rear !== 'video') { video.el.pause(); video = null; videoLive(); } };
    if (no !== undefined) return playerPage(no);
    var s = page('Video', { noBack: true });
    CLIPS.forEach(function (c, i) { s.body.append(button('klip', c[1], function () { T.push(playerPage(i)); }, T.picture(c[0]), h('span', '', icon('cal'), c[1]))); });
    return s;
  };

  /* ---------- galeri, kamera, temalar ---------- */
  var shots = [];
  function walls() { return shots.concat(T.THEMES.map(function (t) { return t.id + '-duvar'; }), ['arka-prime', 'kedi', 'pencere']); }
  A.galeri = function () {
    var s = page('Galeri', { noBack: true }), grid = h('div', 'foto');
    walls().forEach(function (n) { grid.append(button('', 'Fotoğrafı aç', function () { T.push(photoPage(n)); }, T.picture(n))); });
    s.body.append(grid);
    return s;
  };
  function photoPage(n) {
    return page('', { isDark: true }, h('div', 'tek', T.picture(n)), button('arka-buyuk', '', function () { T.setWallpaper(T.IMG + n + '.webp'); T.toast('Duvar kağıdı ayarlandı'); T.home(); }, h('span', '', 'Duvar kağıdı yap')));
  }
  A.kamera = function () {
    var s = page('', { isPlain: true, isDark: true }), scene = 'agac-duvar', view = h('div', 'vizor', T.picture(scene)), zoom = h('div', 'zoom'), modes = h('div', 'mod kay-x'), thumb = button('kucuk', 'Son fotoğraf', function () { T.openApp('galeri'); });
    function pick(group, b) { Array.prototype.forEach.call(group.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
    [['0.6', 1], ['1', 1.3], ['2', 2], ['5', 3.6]].forEach(function (z, i) { var b = button('', z[0] + ' kat yakınlaştır', function () { view.firstChild.style.transform = 'scale(' + z[1] + ')'; pick(zoom, b); }, z[0] + 'x'); b.setAttribute('aria-pressed', String(!i)); zoom.append(b); });
    ['Video', 'Fotoğraf', 'Portre', 'Gece'].forEach(function (m, i) { var b = button('', '', function () { view.dataset.mod = m; pick(modes, b); }, m); b.setAttribute('aria-pressed', String(i === 1)); modes.append(b); });
    function last() { thumb.replaceChildren(T.picture(shots[0] || scene)); }
    last();
    s.classList.add('kamera-s');
    s.body.append(view);
    s.append(zoom, modes, h('div', 'deklansor', thumb, button('cek', 'Fotoğraf çek', function () { shots = [scene].concat(shots).slice(0, 6); T.anim(view, [{ opacity: 0 }, { opacity: 1 }], 260); last(); }), button('kucuk', 'Sahneyi değiştir', function () { scene = scene === 'agac-duvar' ? 'palmiye-duvar' : 'agac-duvar'; view.firstChild.src = T.IMG + scene + '.webp'; }, icon('yenile'))));
    return s;
  };
  A.temalar = function () {
    var s = page('Temalar', { noBack: true }), grid = h('div', 'tema-izgara');
    T.THEMES.forEach(function (t) {
      var b = button('', t.name, function () { T.applyTheme(t.id); T.lock(); T.anim(T.glass.querySelector('.kilit-kat'), [{ opacity: 0 }, { opacity: 1 }], 400); }, T.picture(t.id + '-kilit'), h('span', '', t.name));
      b.setAttribute('aria-pressed', String(t.id === T.state.theme)); grid.append(b);
    });
    s.body.append(grid);
    return s;
  };

  /* ---------- araçlar ---------- */
  A.saat = function (app) {
    var s = page('Saat', { noBack: true }), hands = h('div', 'kadran', h('i', 'akrep'), h('i', 'yelkovan'), h('i', 'saniye')), text = h('b', 'buyuk-saat');
    function tick() {
      var d = new Date(), sec = d.getSeconds(), m = d.getMinutes() + sec / 60, deg = [(d.getHours() % 12 + m / 60) * 30, m * 6, sec * 6];
      deg.forEach(function (x, i) { hands.children[i].style.transform = 'rotate(' + x + 'deg)'; }); text.textContent = T.clock();
    }
    tick(); every(1000, tick, app);
    s.body.append(hands, text, h('div', 'eylem', button('', '1 dakikalık sayaç', function () { timer(60); }, icon('cal'), '1 dk'), button('', '5 dakikalık sayaç', function () { timer(300); }, icon('cal'), '5 dk'), button('', '10 saniyelik sayaç', function () { timer(10); }, icon('cal'), '10 sn')), h('p', 'aciklama', 'Sayacı başlatıp ana ekrana dönün, Dinamik Ada\'da saymaya devam eder.'));
    return s;
  };
  var timerId = null;
  function timer(sec) {
    var end = Date.now() + sec * 1000, el = h('span', 'say');
    function left() { return Math.max(0, Math.ceil((end - Date.now()) / 1000)); }
    function stop() { clearInterval(timerId); T.setLive('sayac', null); }
    clearInterval(timerId);
    el.textContent = T.duration(sec);
    T.setLive('sayac', { icon: function () { return T.appIcon('saat'); }, left: 'Sayaç', right: function () { return el; }, isSticky: true, open: function () { T.openApp('saat'); },
      card: function () { return h('span', 'kart-b', T.appIcon('saat'), h('span', 'kart-y', h('b', '', el), h('span', '', 'Sayaç')), T.act('kirmizi', 'Durdur', stop, icon('kapat'))); } });
    timerId = setInterval(function () { el.textContent = T.duration(left()); if (!left()) { stop(); T.notify({ app: 'saat', title: 'Sayaç', text: 'Süre doldu' }); } }, 250);
  }
  A.takvim = function () {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, count = new Date(y, m + 1, 0).getDate(), grid = h('div', 'ay-izg'), info = h('p', 'aciklama', 'Bugün için etkinlik yok');
    ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].forEach(function (x) { grid.append(h('small', '', x)); });
    for (var i = 0; i < first; i++) grid.append(h('span'));
    function day(n) { var b = button(n === d.getDate() ? 'bugun' : '', '', function () { info.textContent = n + ' ' + d.toLocaleDateString('tr-TR', { month: 'long' }) + ' için etkinlik yok'; }, String(n)); return b; }
    for (var n = 1; n <= count; n++) grid.append(day(n));
    return page(d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }), { noBack: true }, card(grid), info);
  };
  A.hesap = function () {
    var s = page('', { isPlain: true }), out = h('output', 'sonuc', '0'), keys = h('div', 'hesap-tus'), left = null, op = '', cur = '0', isFresh = true;
    function calc(a, b) { return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b ? a / b : NaN; }
    function show(v) { out.textContent = isNaN(v) ? 'Hata' : String(Math.round(v * 1e8) / 1e8).slice(0, 11).replace('.', ','); }
    function press(k) {
      if (/^\d$/.test(k)) { cur = isFresh || cur === '0' ? k : (cur + k).slice(0, 10); isFresh = false; }
      else if (k === ',') { if (isFresh) cur = '0'; if (cur.indexOf('.') < 0) cur += '.'; isFresh = false; }
      else if (k === 'C') { left = null; op = ''; cur = '0'; isFresh = true; }
      else if (k === '±') cur = String(-Number(cur));
      else if (k === '%') cur = String(Number(cur) / 100);
      else { if (op && left !== null && !isFresh) cur = String(calc(left, Number(cur))); left = Number(cur); op = k === '=' ? '' : k; isFresh = true; }
      if (/\.$/.test(cur)) out.textContent = cur.replace('.', ','); else show(Number(cur));
    }
    'C ± % ÷ 7 8 9 × 4 5 6 − 1 2 3 + 0 , ='.split(' ').forEach(function (k) { keys.append(button(/[÷×−+=]/.test(k) ? 'op' : k === '0' ? 'sifir' : '', '', function () { press(k); }, k)); });
    s.classList.add('hesap-s'); s.body.append(out, keys);
    return s;
  };
  A.hava = function () {
    var s = page('', { isPlain: true, isDark: true }), hours = h('div', 'saatler kay-x');
    [['Şimdi', 18], ['15', 19], ['16', 19], ['17', 17], ['18', 15], ['19', 14], ['20', 13]].forEach(function (x) { hours.append(h('span', '', h('small', '', x[0]), icon('gunes'), h('b', '', x[1] + '°'))); });
    s.classList.add('hava-s');
    s.body.append(h('div', 'hava-b', h('span', '', 'İstanbul'), h('strong', '', '18°'), h('span', '', 'Parçalı bulutlu'), h('small', '', 'Örnek veri')), h('i', 'bulut'), h('i', 'bulut iki'), hours, card(row({ title: 'Yarın', value: '12° / 20°' }), row({ title: 'Cuma', value: '11° / 17°' }), row({ title: 'Cumartesi', value: '9° / 15°' })));
    return s;
  };
  var notes = ['Arka ekrana yeni duvar kağıdı seç', 'Alışveriş: süt, ekmek, kahve'];
  A.notlar = function () {
    var input = h('input'), list = h('div', 'notlar'), form = h('form', 'yaz', input, h('button', '', icon('arti'))), s = page('Notlar', { noBack: true }, list);
    input.placeholder = 'Yeni not'; input.maxLength = 120; input.setAttribute('aria-label', 'Yeni not'); form.lastChild.setAttribute('aria-label', 'Notu ekle');
    function paint() { list.replaceChildren(); notes.forEach(function (n, i) { list.append(h('div', 'kutu not', h('span', '', n), button('', 'Notu sil', function () { notes = notes.filter(function (x, j) { return j !== i; }); paint(); }, icon('cop')))); }); if (!notes.length) list.append(h('p', 'bos', 'Not yok')); }
    form.addEventListener('submit', function (e) { e.preventDefault(); if (input.value.trim()) { notes = [input.value.trim()].concat(notes); input.value = ''; paint(); } });
    s.append(form); paint();
    return s;
  };
  A.dosya = function () {
    function folder(name, items) { return row({ icon: h('i', 'klasor'), title: name, sub: items.length + ' öğe', end: icon('ileri'), go: function () { var p = page(name), l = h('div', 'liste'); items.forEach(function (x) { l.append(row({ title: x[0], value: x[1] })); }); p.body.append(l); T.push(p); } }); }
    return page('Dosyalar', { noBack: true }, card(h('div', 'depo', h('b', '', 'Dahili depolama'), h('div', 'cizgi', h('i', 'yari')), h('small', '', '%17 dolu'))), h('div', 'liste', folder('İndirilenler', [['fatura.pdf', '214 KB'], ['harita.pdf', '1,8 MB']]), folder('Resimler', [['gunbatimi.jpg', '3,1 MB'], ['agac.jpg', '2,7 MB']]), folder('Ses kayıtları', [['toplanti.m4a', '4,2 MB']])));
  };
  /* Kayıtlar uygulamadan çıkınca da sürer; süre adada ve uygulamada birlikte sayar. */
  var recs = {};
  function recTime(id) { return T.duration(recs[id] ? (Date.now() - recs[id]) / 1000 : 0); }
  setInterval(function () {
    Object.keys(recs).forEach(function (id) { Array.prototype.forEach.call(T.glass.querySelectorAll('[data-sure=' + id + ']'), function (e) { e.textContent = recTime(id); }); });
  }, 500);
  function recLabel(tag, cls, id) { var e = h(tag, cls, recTime(id)); e.dataset.sure = id; return e; }
  T.isRecording = function (id) { return !!recs[id]; };
  T.toggleRecord = function (id) {
    var next = Object.assign({}, recs);
    if (next[id]) delete next[id]; else next[id] = Date.now();
    recs = next;
    T.setLive(id, recs[id] ? { icon: function () { return h('i', 'kirmizi-n'); }, left: 'Kayıt', right: function () { return recLabel('span', '', id); }, isSticky: true, open: function () { T.openApp(id); },
      card: function () { return h('span', 'kart-b', T.appIcon(id), h('span', 'kart-y', h('b', '', T.NAMES[id]), recLabel('span', '', id)), T.act('kirmizi', 'Durdur', function () { T.toggleRecord(id); }, icon('kapat'))); } } : null);
    if (!recs[id]) T.island({ icon: function () { return T.appIcon(id); }, left: 'Kayıt', right: 'Tamamlandı', ms: 2200 });
    T.sync();
  };
  function recorder(id) {
    var s = page(T.NAMES[id], { noBack: true }), time = recLabel('b', 'buyuk-saat', id), wave = h('div', 'dalga'), b = button('kayit-d', 'Kaydı başlat veya durdur', function () { T.toggleRecord(id); });
    for (var i = 0; i < 28; i++) wave.append(h('i'));
    T.live(b, function () { b.classList.toggle('on', !!recs[id]); wave.classList.toggle('on', !!recs[id]); time.textContent = recTime(id); });
    s.body.append(time, wave, b, h('p', 'aciklama', 'Gösterimdir, mikrofonunuz ve ekranınız kaydedilmez.'));
    return s;
  }
  A.kaydedici = function () { return recorder('kaydedici'); };
  A.ekrankaydi = function () { return recorder('ekrankaydi'); };
  A.pusula = function () {
    var dial = h('div', 'pusula', h('b', '', 'K'), h('b', '', 'D'), h('b', '', 'G'), h('b', '', 'B')), out = h('b', 'buyuk-saat', '0° K'), s = page('Pusula', { noBack: true, isDark: true }, dial, out, h('p', 'aciklama', 'Kadranın çevresinde gezdirin.'));
    s.addEventListener('pointermove', function (e) {
      var r = dial.getBoundingClientRect(), a = Math.round(Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI + 360) % 360;
      dial.style.transform = 'rotate(' + -a + 'deg)'; out.textContent = a + '° ' + ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'][Math.round(a / 45) % 8];
    });
    return s;
  };
  A.guvenlik = function () {
    var ring = h('div', 'puan', h('b', '', '92')), text = h('p', 'aciklama', 'Telefonunuz iyi durumda'), isBusy = false;
    var go = button('arka-buyuk', '', function () {
      if (isBusy) return;
      isBusy = true; ring.classList.add('on'); text.textContent = 'Taranıyor…';
      setTimeout(function () { isBusy = false; ring.classList.remove('on'); ring.firstChild.textContent = '100'; text.textContent = 'Her şey yolunda'; }, 1800);
    }, h('span', '', 'Şimdi tara'));
    return page('Güvenlik', { noBack: true }, ring, text, go, card(row({ title: 'Pil', value: '%84', go: function () { T.openApp('ayarlar', null, 'pil'); } }), row({ title: 'Uygulama kilidi', value: 'Kapalı' }), row({ title: 'Veri kullanımı', value: '2,4 GB' })));
  };

  T.reset = function () { if (call) endCall(); stopVideo(); clearInterval(timerId); if (music.isOn) music.toggle(); T.setRear(''); recs = {}; T.state.live = []; T.state.notes = []; T.restIsland(); };
  /** Açık uygulamalardan atılan uygulamanın arkada süren işi de biter. */
  T.onKill = function (id) { if (id === 'muzik' && music.isOn) music.toggle(); if (id === 'video') stopVideo(); if (recs[id]) T.toggleRecord(id); };
  /** Soldaki başlıklar telefonu ilgili yere götürür. */
  T.jump = function (id) {
    if (id === 'arkayuz') { T.openApp('video', null, 0); if (T.state.rear !== 'video') setTimeout(function () { if (T.state.rear !== 'video') T.toggleRearVideo(); }, 700); return; }
    if (T.state.rear) T.closeRear();
    if (id === 'uygulamalar') { T.home(); return; }
    T.openApp(id === 'temalar' ? 'temalar' : 'ayarlar', null, id === 'ayarlar' ? 'ana' : id);
    if (id === 'ada') setTimeout(function () { if (T.state.app && T.state.app.id === 'ayarlar') T.testIsland(); }, 900);
  };
})();

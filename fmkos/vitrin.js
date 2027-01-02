/* Vitrin: ana sayfada ve panelde ortak gösterilen etkileşimli bölümler. Sunucuya istek atmaz. */
(function () {
  'use strict';

  var FLOW_STEP_MS = 2400;
  var FLOW = [
    { frame: 'ana', screen: 2, text: 'Telefonunuzu tanıdık, sürümüne baktık.' },
    { frame: '35', screen: 0, text: 'Denetimler geçti, FMKOS yazılıyor.' },
    { frame: '80', screen: 0, text: 'Neredeyse bitti.' },
    { frame: '80', screen: 1, text: 'Telefon FMKOS ile açılıyor.' },
    { frame: 'ana', screen: 2, text: 'Hazır. Telefonunuz artık Türkçe.' }
  ];
  var RESCUE_STEP_MS = 1100;
  var RESCUE = {
    dongu: { title: '', sub: '', steps: ['Döngüyü kesip telefonu fastboot moduna alırız.', 'Bozulan sistem bölümlerini sağlamıyla değiştiririz.', 'Telefon açılana kadar bağlantıda kalırız.'] },
    fastboot: { title: 'FASTBOOT', sub: 'Komut bekliyor', steps: ['Telefonu bilgisayarınız üzerinden tanırız.', 'Model ve sürümü okur, doğru paketi yazarız.', 'Yeniden başlatır, açılışı birlikte izleriz.'] },
    fastbootd: { title: 'fastbootd', sub: 'Kullanıcı alanı', steps: ['Telefonu komutla normal fastboot moduna geçiririz.', 'Eksik kalan bölümleri tamamlarız.', 'Yeniden başlatır, açılışı birlikte izleriz.'] },
    recovery: { title: 'Recovery', sub: 'Main Menu', steps: ['Telefonun neden recovery\'ye düştüğünü okuruz.', 'Uyumsuz veri ya da sistem bölümünü düzeltiriz.', 'Yeniden başlatır, açılışı birlikte izleriz.'] }
  };

  var root = document.getElementById('vitrin');
  if (!root) return;
  var isStill = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var all = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };

  function press(buttons, active) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === active)); });
  }

  /** Bölüm ekrandayken start, çıkınca stop çağrılır; görünmeyen animasyon işlemci harcamaz. */
  function whileVisible(el, start, stop) {
    if (!('IntersectionObserver' in window)) { start(); return; }
    new IntersectionObserver(function (entries) {
      if (entries[entries.length - 1].isIntersecting) start(); else stop();
    }, { threshold: 0.3 }).observe(el);
  }

  /** Kurulum Aracı'nın gerçek kareleri ile telefonun aynı andaki hali birlikte ilerler. */
  function initSession() {
    var box = root.querySelector('[data-oturum]'), text = box.querySelector('.oturum-yazi');
    var frames = all('[data-kare]', box), screens = all('.katman', box);
    var timer = null;
    function show(n) {
      var step = FLOW[n];
      frames.forEach(function (f) { f.classList.toggle('on', f.dataset.kare === step.frame); });
      screens.forEach(function (s, i) { s.classList.toggle('on', i === step.screen); });
      text.textContent = step.text;
    }
    if (isStill) { show(FLOW.length - 1); return; }
    function run(n) {
      show(n);
      timer = setTimeout(function () { run((n + 1) % FLOW.length); }, FLOW_STEP_MS);
    }
    whileVisible(box, function () { if (!timer) run(0); }, function () { clearTimeout(timer); timer = null; });
  }

  function initRescue() {
    var box = root.querySelector('[data-kurtar]');
    var buttons = all('[data-k]', box), steps = all('.k-adim li', box), screen = box.querySelector('.k-ekran');
    var title = box.querySelector('[data-k-baslik]'), sub = box.querySelector('[data-k-alt]');
    var timers = [], isStarted = false;
    function finish() {
      screen.dataset.hal = 'acildi';
    }
    function play(button) {
      var info = RESCUE[button.dataset.k];
      timers.forEach(clearTimeout);
      press(buttons, button);
      screen.dataset.hal = button.dataset.k;
      title.textContent = info.title;
      sub.textContent = info.sub;
      steps.forEach(function (li, i) { li.textContent = info.steps[i]; li.className = isStill ? 'tamam' : ''; });
      if (isStill) { timers = []; return; }
      timers = steps.map(function (li, i) {
        return setTimeout(function () { li.className = 'tamam'; }, RESCUE_STEP_MS * (i + 1));
      }).concat(
        setTimeout(function () { screen.dataset.hal = 'aciliyor'; }, RESCUE_STEP_MS * (steps.length + 0.5)),
        setTimeout(finish, RESCUE_STEP_MS * (steps.length + 2.5)));
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { isStarted = true; play(b); }); });
    steps.forEach(function (li, i) { li.textContent = RESCUE.dongu.steps[i]; });
    whileVisible(box, function () { if (!isStarted) { isStarted = true; play(buttons[0]); } }, function () {});
  }

  /** Pencere görüntüsündeki düğme ile altındaki etiket aynı işi seçer. */
  function initTool() {
    var box = root.querySelector('[data-arac]'), buttons = all('[data-a]', box);
    var chips = all('[data-ne]', box), out = box.querySelector('.a-ne');
    function select(id) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.a === id)); });
      out.querySelector('h3').textContent = chips[id].textContent;
      out.querySelector('p').textContent = chips[id].dataset.ne;
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { select(b.dataset.a); }); });
    select('0');
  }

  /** Paneldeki soru düğmeleri: ana sayfaya dönmeden ilgili bölüme kaydırır. */
  function initJumps() {
    document.addEventListener('click', function (e) {
      var jump = e.target.closest('[data-in]');
      var target = jump && document.getElementById(jump.dataset.in);
      if (target) target.scrollIntoView({ behavior: isStill ? 'auto' : 'smooth', block: 'start' });
    });
  }

  initSession();
  initRescue();
  initTool();
  initJumps();
})();

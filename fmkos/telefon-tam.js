/* Gezilebilir telefonu mobilde tam ekrana açar. Kapat düğmesi, Escape ve cihazın geri tuşu sayfaya döndürür. */
(function () {
  'use strict';
  var T = window.FMKTel;
  if (!T) return;
  var SMALL = '(max-width:680px),(pointer:coarse) and (max-width:1020px)';
  var OPEN_MS = 340;
  var stage = T.box.querySelector('.dene-sahne'), phone = stage.querySelector('.on-tel');
  var spacer = T.h('div', 'tam-yer'), root = document.documentElement;
  var isOpen = false, opener = null, scrollTop = 0;

  var cover = T.button('tam-ac', 'Telefonu tam ekranda aç', function () { open(cover); }, T.h('span', '', 'Dokunun, içinde gezin'));
  var exit = T.button('tam-kapat', 'Tam ekranı kapat', leave, T.icon('kapat'), T.h('span', '', 'Kapat'));
  phone.append(cover);
  stage.append(exit);

  function isSmall() { return !!(window.matchMedia && matchMedia(SMALL).matches); }

  /** Telefon, sayfadaki yerinden ekrana doğru büyür. */
  function grow(from) {
    var to = phone.getBoundingClientRect();
    if (T.isStill || !phone.animate || !to.width) return;
    var x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2;
    phone.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + from.width / to.width + ')' }, { transform: 'none' }], { duration: OPEN_MS, easing: 'cubic-bezier(.2,.85,.25,1)' });
  }

  function open(source) {
    if (isOpen || !isSmall()) return;
    var from = phone.getBoundingClientRect();
    isOpen = true; opener = source; scrollTop = window.scrollY;
    spacer.style.height = stage.offsetHeight + 'px';
    stage.before(spacer);
    stage.classList.add('tam');
    root.classList.add('tam-acik');
    stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-label', 'FMKOS telefonu, tam ekran');
    history.pushState({ telefon: 1 }, '');
    exit.focus({ preventScroll: true });
    grow(from);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (T.state.rear) T.closeRear();
    if (document.activeElement) document.activeElement.blur();
    stage.classList.remove('tam');
    root.classList.remove('tam-acik');
    stage.removeAttribute('role'); stage.removeAttribute('aria-label');
    spacer.remove();
    window.scrollTo({ top: scrollTop, behavior: 'instant' });
    if (opener) opener.focus({ preventScroll: true });
  }

  /** Geçmişe eklenen adım geri alınır; kapanışı popstate yapar. */
  function leave() {
    if (history.state && history.state.telefon) history.back(); else close();
  }

  window.addEventListener('popstate', close);
  document.addEventListener('keydown', function (e) { if (isOpen && e.key === 'Escape') leave(); });
  Array.prototype.forEach.call(T.box.querySelectorAll('[data-sec]'), function (b) { b.addEventListener('click', function () { open(b); }); });
  // Tam ekrandayken yenilenen sayfada artık adım kalmasın
  if (history.state && history.state.telefon) history.replaceState(null, '');
})();

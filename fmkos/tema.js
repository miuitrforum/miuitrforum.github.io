/* Tema seçimi sayfa çizilmeden uygulanır (beyaz/siyah yanıp sönme olmaz). Varsayılan koyu. */
(function () {
  try { if (localStorage.getItem('fmkos_tema') === 'acik') document.documentElement.setAttribute('data-tema', 'acik'); } catch (e) { /* depolama kapalı */ }
})();

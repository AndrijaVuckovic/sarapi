/* The half logs: the name of the man under the pointer, instead of the browser's slow tooltip. */
(function () {
'use strict';
var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
document.querySelectorAll('.fan:not(.still)').forEach(function (f) {
  f.querySelectorAll('a').forEach(function (a) { var t = a.querySelector('title'); if (t) { a.setAttribute('aria-label', t.textContent); t.remove(); } });
  function show(a, x, y) { tip.textContent = a.getAttribute('aria-label'); tip.hidden = false; var w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = y - tip.offsetHeight - 14 + 'px'; }
  function hide() { tip.hidden = true; }
  f.addEventListener('pointermove', function (e) { var a = e.target.closest && e.target.closest('a'); if (a && e.pointerType !== 'touch') show(a, e.clientX, e.clientY); else hide(); });
  f.addEventListener('pointerleave', hide); f.addEventListener('focusout', hide); addEventListener('scroll', hide, { passive: true });
  f.addEventListener('focusin', function (e) { var a = e.target.closest('a'); if (a && a.matches(':focus-visible')) { var b = a.getBoundingClientRect(); show(a, b.left + b.width / 2, b.top); } });
});
document.body.append(tip);
})();

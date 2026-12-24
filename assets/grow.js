// the oak of the nine bratstva grows from the ground when it comes into view; without movement, or in an older browser, it simply stands there
(function () {
  var oak = document.querySelector('.oak'); if (!oak || !('move' in document.documentElement.dataset) || !window.IntersectionObserver || !window.CSS || !CSS.registerProperty) return;
  oak.classList.add('wait');
  var eye = new IntersectionObserver(function (seen) { if (!seen.some(function (s) { return s.isIntersecting; })) return; eye.disconnect(); Promise.all([].map.call(oak.querySelectorAll('img'), function (i) { return i.decode ? i.decode().catch(function () {}) : 0; })).then(function () { oak.classList.add('grow'); oak.classList.remove('wait'); }); }, { threshold: .42 });
  eye.observe(oak);
})();

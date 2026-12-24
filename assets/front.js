/* The first page: where the eight years stand, how they point at the trunk, and its first growth. */
trunk.then(function (T) {
'use strict';
var root = document.querySelector('.front'), box = root.querySelector('.rings'), disc = root.querySelector('.disc'), pins = [].slice.call(root.querySelectorAll('.pins button')), INK = '#1a100a', PAPER = '#ffffff';
var player = Player(T, root); chosen(T, root, player); T.player = player;
var stops = T.cfg.stops.map(function (s) { return { g: s.g, tag: s.tag, who: T.ids(s.who), mark: s.mark, dir: s.dir }; }), ends = [], hot = -1, reach = 0, out = 0, wide = true;

function from(i) {
  setHot(-1);
  player.play(stops, { from: i, grow: function () { return 0; }, view: function (s) { return s.who.length ? { g: T.gens, lit: s.who, lens: s.who[0], marks: s.mark ? s.who : [] } : { g: T.gens }; },
    end: function () { disc.querySelector('b').textContent = T.cfg.t.again; place(); } });
}
/* where a year touches the wood: on its man, or at the rim of the button when his ring is hidden behind it */
function foot(i) {
  var s = stops[i], h = T.home(), rim = disc.offsetWidth / 2 + 15, a;
  if (!s.who.length) { a = 152 * Math.PI / 180; var r = (T.bark(a) - 12) * h.k; return [h.x + Math.cos(a) * r, h.y + Math.sin(a) * r]; }
  if (s.g < 3) { a = s.dir * Math.PI / 180; return [h.x + Math.cos(a) * rim, h.y + Math.sin(a) * rim]; }
  var q = T.spot(s.who[0]), dx = q[0] - h.x, dy = q[1] - h.y, d = Math.hypot(dx, dy) || 1; return d < rim ? [h.x + dx / d * rim, h.y + dy / d * rim] : q;
}
function place() {
  var st = T.state(); if (st.scene) return; wide = innerWidth >= 900; var h = T.home(); disc.style.left = wide ? h.x + 'px' : ''; disc.style.top = wide ? h.y + 'px' : ''; if (st.sel >= 0) return;
  ends = []; T.redraw(); if (!wide) { heads.forEach(function (x) { x.hidden = true; }); return; }
  var b0 = box.getBoundingClientRect();
  pins.forEach(function (b, i) { var r = b.querySelector('span').getBoundingClientRect(); ends[i] = [r.right - b0.left + 16, r.top - b0.top + r.height / 2]; });
  heads.forEach(function (x, i) { var q = foot(i); x.hidden = false; x.style.left = q[0] + 'px'; x.style.top = q[1] + 'px'; });
}
function setHot(i) {
  if (i === hot) return; [heads[hot], pins[hot]].forEach(function (x) { if (x) x.classList.remove('hot'); }); hot = i; reach = 0; [heads[i], pins[i]].forEach(function (x) { if (x) x.classList.add('hot'); });
  var w = i >= 0 ? stops[i].who[0] : -1; T.trace(w == null ? -1 : w); T.redraw();
}
function dot(c, q, r) { c.fillStyle = INK; c.beginPath(); c.arc(q[0], q[1], r + 2, 0, 7); c.fill(); c.fillStyle = PAPER; c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill(); }
T.on('draw', function (c) {
  var now = T.state(); if (now.scene || now.sel >= 0 || now.moving && !(out > 0) || root.classList.contains('full')) return;
  if (!wide) { if (out > 0) stops.forEach(function (s) { if (s.mark) { c.globalAlpha = out; dot(c, T.spot(s.who[0]), 5); } }); c.globalAlpha = 1; return; }
  if (hot < 0 || !ends[hot]) return; var e = ends[hot], q = foot(hot), t = 1 - Math.pow(1 - reach, 3);   // a thread from the year to its place
  if (t > 0) { c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(e[0] + (q[0] - e[0]) * t, e[1] + (q[1] - e[1]) * t); c.stroke(); }
});
T.on('tick', function (dt) {
  if (root.classList.contains('grown') && out < 1) { out = T.calm ? 1 : Math.min(1, out + dt / 1100); T.redraw(); }
  if (hot >= 0 && reach < 1) { reach = T.calm ? 1 : Math.min(1, reach + dt / 420); T.redraw(); }
});
pins.forEach(function (b, i) {
  b.addEventListener('click', function () { from(i); });
  ['mouseenter', 'focus'].forEach(function (e) { b.addEventListener(e, function () { if (wide) setHot(i); }); }); ['mouseleave', 'blur'].forEach(function (e) { b.addEventListener(e, function () { setHot(-1); }); });
});
disc.addEventListener('click', function () { from(0); });
/* a brass pin in the wood for every year */
var heads = stops.map(function (s, i) { var x = document.createElement('i'); x.className = 'pin'; x.style.setProperty('--n', i); x.addEventListener('mouseenter', function () { setHot(i); }); x.addEventListener('mouseleave', function () { setHot(-1); }); x.addEventListener('click', function () { from(i); }); box.appendChild(x); return x; });
if (!T.calm && matchMedia('(hover:hover)').matches) {   // light that follows the hand
  var glow = document.createElement('i'), gx = 0, gy = 0, tx = 0, ty = 0, on = false; glow.className = 'glow'; box.appendChild(glow);
  box.addEventListener('pointermove', function (e) { var r = box.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; if (!on) { on = true; gx = tx; gy = ty; glow.classList.add('on'); } }); box.addEventListener('pointerleave', function () { on = false; glow.classList.remove('on'); });
  T.on('tick', function (dt) { if (!on) return; var f = 1 - Math.exp(-dt / 140); gx += (tx - gx) * f; gy += (ty - gy) * f; glow.style.transform = 'translate(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px)'; });
}
T.on('grown', function () { root.classList.add('grown'); place(); });
T.on('size', place); T.on('choose', function (i) { root.classList.add('grown'); if (i < 0) setTimeout(place, 0); }); place(); root.classList.add('placed');
var tree = function () { if (location.hash === '#stablo' && !root.classList.contains('full')) root.querySelector('.look').click(); };   // the way to the whole tree from other pages
addEventListener('hashchange', tree); tree(); T.on('full', function (on) { if (!on && location.hash === '#stablo') history.replaceState(null, '', location.pathname); });
if (location.hash.length > 1) root.classList.add('grown'); else T.grow(2100);
});

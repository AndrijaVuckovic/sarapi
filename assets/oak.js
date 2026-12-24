/* Paints the trunk. grain.js works out the wood itself; this file cuts the men into it, stains the fallen red and lights the slab.
   trunk.js does the measuring, the names and the camera. Where grain.js can't run, a plainer wood is drawn with lines. */
(function () {
'use strict';
var TAU = Math.PI * 2, cut = null, grain = null, slab = null, close = null, shade = null, M = 0, late = null, since = performance.now();
function dice(n) { return function () { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }; }   // the same wood on every visit
function saw(e) {                                     // done once: which men are a shade darker or lighter, the cuts between them, and the wood
  var r = dice(7), w = { dark: new Path2D(), deep: new Path2D(), pale: new Path2D(), lines: new Path2D(), fine: new Path2D(), red: [] }, splits = [];
  e.P.forEach(function (p, i) { if (p.g < 2) return; if (p.x) w.red.push(i); var d = r(), arc = (p.a1 - p.a0) * e.rad(p.g, p.mid); if (d < .26) w.dark.addPath(p.path); else if (d < .36) w.deep.addPath(p.path); else if (d > .7) w.pale.addPath(p.path); (arc > 11 ? w.lines : w.fine).addPath(p.path); });
  e.B.forEach(function (b) { [b.a0, b.a1].forEach(function (a) { a = (a % TAU + TAU) % TAU; if (!splits.some(function (x) { var d = Math.abs(x - a); return Math.min(d, TAU - d) < .004; })) splits.push(a); }); });
  M = e.maxR + 42; late = function () {
  try { grain = window.Grain && Grain({ gens: e.gens, n: 1440, at: function (g, i) { return e.rad(g, i / 1440 * TAU); }, splits: splits.slice(0, 16) }); } catch (x) { grain = null; }
  if (grain) { slab = document.createElement('canvas'); slab.width = slab.height = innerWidth < 700 ? 1500 : 2200; if (!grain.paint(slab, { x: slab.width / 2, y: slab.width / 2, k: slab.width / 2 / M, rot: 0, turn: REST })) grain = null; }
  if (!grain && !slab) plain(e); late = null; };
  var REST = e.view.rot; if (!window.Grain || Grain.ready()) late(); else plain(e); fall(e);
  return w;
}
/* the shadow: the outline drawn very small and enlarged step by step, which blurs it on any device */
function fall(e) {
  var n = 44, a = document.createElement('canvas'), c, i, b; a.width = a.height = n; c = a.getContext('2d'); c.setTransform(n / 2 / M / 1.3, 0, 0, n / 2 / M / 1.3, n / 2, n / 2); c.fillStyle = c.strokeStyle = '#150b05'; c.lineWidth = 40; c.lineJoin = 'round'; c.fill(e.contour[e.gens]); c.stroke(e.contour[e.gens]);
  for (i = 0; i < 4; i++) { b = document.createElement('canvas'); b.width = b.height = n *= 2; c = b.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(a, 0, 0, n, n); a = b; } shade = a;
}
/* the plainer wood: rings, a few rays and a dark rim */
function plain(e) {
  slab = document.createElement('canvas'); slab.width = slab.height = 1400; var c = slab.getContext('2d'), k = 700 / M, r = dice(3), g, j, i, a, x; c.setTransform(k, 0, 0, k, 700, 700);
  function round(f) { c.beginPath(); for (i = 0; i <= 720; i++) { a = i / 720 * TAU; x = f(a); c.lineTo(x * Math.cos(a), x * Math.sin(a)); } }
  c.fillStyle = '#2f2017'; round(function (a) { return e.rad(e.gens, a) + 17 + 4 * Math.sin(a * 61) * Math.sin(a * 23 + 1); }); c.fill();
  var gr = c.createRadialGradient(0, 0, 0, 0, 0, e.maxR); [[0, '#2f1c12'], [.25, '#4d301d'], [.5, '#7c5433'], [.78, '#b58a5a'], [1, '#e0c295']].forEach(function (s) { gr.addColorStop(s[0], s[1]); });
  c.fillStyle = gr; round(function (a) { return e.rad(e.gens, a); }); c.fill(); c.strokeStyle = '#2a1206';
  for (g = 1; g <= e.gens; g++) for (j = 1; j <= 5; j++) { var t = j / 5 + (r() - .5) * .1, s = r() * 6; c.globalAlpha = .1 + r() * .22; c.lineWidth = .5 + r() * 1.3; round(function (a) { return e.rad(g - 1, a) * (1 - t) + e.rad(g, a) * t + Math.sin(a * 5 + s) * 1.2; }); c.stroke(); }
}
window.OAK = {
  /* the page doesn't wait long for the real wood: after a second or so the plainer one stands in, and 'new' says when it has been replaced */
  ready: function () { if (cut) { if (!late || !Grain.ready()) return true; late(); return 'new'; } return !window.Grain || Grain.ready() || performance.now() - since > 1300; },
  bark: 30, line: .68,                                // room for the bark, and where a chosen line stands across the page
  text: function (p, lit, dim) { return p.x ? '#fff1ea' : lit ? '#241308' : dim || p.g < 9 ? '#fbe6c8' : '#241308'; },
  home: function (W, H) { var r = Math.min(W * .335, H / 2 - 50); return [W - r - Math.max(44, W * .045), H / 2, r]; },
  /* the wood is worked out again, sharp, for the place the camera has stopped at */
  sharpen: function (e, dpr) {
    if (!grain || e.view.k * dpr < slab.width / 2 / M * 1.1) return false; var v = e.view, key = [v.x, v.y, v.k, v.rot, e.W, e.H, dpr].join(); if (close && close.key === key) return false;
    if (!close) close = { cv: document.createElement('canvas') }; close.cv.width = Math.round(e.W * dpr); close.cv.height = Math.round(e.H * dpr); close.key = key;
    if (!grain.paint(close.cv, { x: v.x * dpr, y: v.y * dpr, k: v.k * dpr, rot: v.rot })) { close = null; return false; } return true;
  },
  paint: function (c, e, dpr) {
    var w = cut = cut || saw(e), v = e.view, k = v.k, whole = e.grow >= e.gens, i, m, key = close && [v.x, v.y, v.k, v.rot, e.W, e.H, dpr].join() === close.key;
    var x = Math.max(.02, Math.min(e.gens, e.grow + .1 - 1)), g = Math.min(e.gens - 1, Math.floor(x)), f = x - g, rim = whole ? e.contour[e.gens] : new Path2D();
    if (!whole) for (i = 0; i <= 360; i++) { var a = i / 360 * TAU, q = e.rad(g, a) * (1 - f) + e.rad(g + 1, a) * f; rim.lineTo(q * Math.cos(a), q * Math.sin(a)); }
    function wood() { if (key) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(close.cv, 0, 0); e.wood(); } else c.drawImage(slab, -M, -M, 2 * M, 2 * M); }
    m = M * 1.3 * k * (whole ? 1 : (e.rad(g, 1) * (1 - f) + e.rad(g + 1, 1) * f) / e.rad(e.gens, 1));                  // a wide soft shadow, and a close one where the slab touches the wall
    [[.30, 26, 46, 1.03], [.42, 7, 13, .985]].forEach(function (d) { var u = Math.min(1, m / 420); e.screen(); c.translate(v.x + d[1] * u, v.y + d[2] * u); c.rotate(v.rot); c.globalAlpha = d[0]; c.drawImage(shade, -m * d[3], -m * d[3], 2 * m * d[3], 2 * m * d[3]); });
    e.wood(); c.lineJoin = 'round'; c.globalAlpha = 1; c.imageSmoothingQuality = 'high';
    if (e.sc && e.sc.ghost) { c.strokeStyle = '#a98c6d'; for (i = e.top + 1; i <= e.gens; i++) { c.globalAlpha = .55; c.lineWidth = 1 / k; c.stroke(e.contour[i]); } c.globalAlpha = 1; }   // rings that are still to grow
    if (!whole || e.words < 1) { c.strokeStyle = '#2f2118'; c.lineWidth = 13 / Math.max(k, .8); c.stroke(rim); }   // young bark
    c.save(); if (!whole || e.words < 1) { c.clip(rim); wood(); c.restore(); c.save(); if (whole) { c.globalAlpha = e.words; wood(); c.globalAlpha = 1; } } else wood();
    c.clip(rim);
    c.fillStyle = '#1f0d04'; c.globalAlpha = .06; c.fill(w.dark); c.globalAlpha = .12; c.fill(w.deep); c.fillStyle = '#ffe2b0'; c.globalAlpha = .14; c.fill(w.pale);
    c.strokeStyle = '#1c0b03'; c.globalAlpha = .26; c.lineWidth = Math.min(.8, .6 / k); c.stroke(w.lines); if (k > 1) { c.globalAlpha = Math.min(.3, (k - 1) * .3); c.stroke(w.fine); }   // the narrowest men are parted only when the camera is near
    c.globalAlpha = .34; c.lineWidth = Math.min(1.4, 1 / k); for (i = 2; i < Math.min(e.gens, e.top + 1); i++) c.stroke(e.contour[i]);
    if (whole) {                                      // lines that ended: the wood has opened there
      c.globalAlpha = e.words; c.strokeStyle = '#f7dcb2'; c.lineWidth = 1.1; c.save(); c.translate(.7, .9); c.globalAlpha = .4 * e.words; c.stroke(e.cracks); c.restore(); c.globalAlpha = .93 * e.words; c.fillStyle = '#140904'; c.fill(e.cracks);
    }
    if (e.dusk > 0) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = e.dusk; c.fillStyle = '#5c3c26'; c.fill(rim); c.globalCompositeOperation = 'source-over'; c.globalAlpha = .22 * e.dusk; c.fillStyle = '#0f0704'; c.fill(rim); }                               // the lights go down for whoever is being told about
    c.fillStyle = '#b3181f'; w.red.forEach(function (n) { if (e.path[n]) return; c.globalAlpha = .88 * e.seen(e.P[n]) * (1 - .62 * e.dusk); c.fill(e.P[n].path); });
    c.restore();
    function glow(n, t) { if (t <= 0) return; c.globalAlpha = .94 * t; c.fillStyle = e.P[n].x ? '#c9222a' : '#f6d899'; c.shadowColor = e.P[n].x ? 'rgba(230,60,50,.8)' : 'rgba(255,198,104,.85)'; c.shadowBlur = 22 * dpr * Math.min(1, k); c.fill(e.P[n].path); c.shadowBlur = 0; }
    for (var n in e.path) glow(n, e.seen(e.P[n]));
    if (e.trace) for (n in e.trace) glow(n, e.trace[n]);
    if (e.hover >= 0) { c.globalAlpha = 1; c.strokeStyle = '#fff3dc'; c.lineWidth = 2.6 / k; c.stroke(e.P[e.hover].path); }
    if (k > 0) {                                      // light falls from the upper left and stays there when the trunk turns
      e.screen(); var R = e.maxR * k, l = c.createRadialGradient(v.x - R * .45, v.y - R * .6, 0, v.x - R * .3, v.y - R * .4, R * 1.75); l.addColorStop(0, 'rgba(255,240,214,.22)'); l.addColorStop(.45, 'rgba(255,240,214,0)'); l.addColorStop(1, 'rgba(20,8,2,.34)');
      e.wood(); c.save(); c.clip(rim); e.screen(); c.globalAlpha = 1; c.fillStyle = l; c.fillRect(0, 0, e.W, e.H); c.restore();
    }
    c.globalAlpha = 1;
  }
};
})();

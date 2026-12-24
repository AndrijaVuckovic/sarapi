/* The brotherhood as the cross-section of an oak: one ring per generation, one arc per man.
   This file measures the trunk, writes the names, finds people and lets the page direct it (window.trunk).
   oak.js paints the wood, player.js tells the stories, front.js holds the first page together. */
(function () {
'use strict';
var root = document.querySelector('[data-rings]');
if (!root) return;
var cfg = JSON.parse(root.dataset.rings), T = cfg.t;
var box = root.querySelector('.rings'), canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
var tip = box.querySelector('.tip'), input = document.getElementById('trazi'), list = document.getElementById('nadjeni');
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, still = calm;
var TAU = Math.PI * 2, N = 1440, PAPER = '#ffffff', INK = '#1a100a', RED = '#a81c22', LIGHT = '#fff1dc';

var contour = [], cracks = null, LAST = 12;
var P = [], gens = 0, R = [], B = [], pat = {}, surnames = [], maxR = 1;
var REST = -.35;                                       // how the trunk is turned when nothing is chosen
var view = { x: 0, y: 0, k: 1, rot: REST }, tween = null, sel = -1, path = {}, hover = -1, grow = 99, ramp = null, W = 0, H = 0, dpr = 1, dirty = true, full = false;
var sc = null;                                        // what a story asks for: { g, lit, line, lens, marks, red, ghost }
var intro = null, words = 1, trace = null;             // the first growth, how visible the names are, a line being drawn
var heard = {};                                       // listeners of the page
function tell(what, x) { (heard[what] || []).forEach(function (f) { f(x); }); }

/* ---------- names ---------- */
function plain(s) { return s.replace(/đ/g, 'dj').replace(/Đ/g, 'Dj').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
// đ is typed as "dj" or simply "d": both forms are kept
function forms(s) { var a = plain(s), b = plain(s.replace(/đ/g, 'd').replace(/Đ/g, 'D')); return a === b ? [a] : [a, b]; }
function starts(list, w) { return list.some(function (x) { return x.indexOf(w) === 0; }); }
function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function shortName(p) { return (p.title ? p.title + ' ' : '') + p.name; }
function fullName(p) { var f = P[p.f]; return shortName(p) + (f ? ' ' + pat[f.name] + (p.w ? 'a' : '') : '') + ' ' + surnames[p.s]; }
function say(s, n) { return s.replace('{n}', n); }

/* ---------- layout ---------- */
function build(d) {
  pat = d.pat; surnames = d.surnames;
  P = d.id.map(function (id, i) { return { i: i, id: id, slug: d.slug[i], name: d.n[i], f: d.f[i], b: d.b[i], s: d.s[i], x: d.x[i], title: d.t[i], kids: [], g: 1 }; });
  (d.w || []).forEach(function (i) { P[i].w = 1; });
  P.forEach(function (p) { if (p.f >= 0) { P[p.f].kids.push(p.i); p.g = P[p.f].g + 1; } gens = Math.max(gens, p.g); });
  for (var i = P.length - 1; i >= 0; i--) {           // children come after fathers, so go backwards
    var p = P[i], sum = 0; p.kids.forEach(function (k) { sum += P[k].weight; });
    p.weight = Math.max(sum, p.kids.length ? 0 : .5 + .5 * Math.min(1, p.g / 12));
    p.size = 1 + p.kids.reduce(function (s, k) { return s + P[k].size; }, 0);
  }
  P[0].a0 = 0; P[0].a1 = TAU;
  P.forEach(function (p) {
    var a = p.a0, sum = 0; p.kids.forEach(function (k) { sum += P[k].weight; });
    p.kids.forEach(function (k) { var w = (p.a1 - p.a0) * P[k].weight / sum; P[k].a0 = a; P[k].a1 = a += w; });
  });
  // thickness of each ring at each angle
  var count = [], g, i2;
  P.forEach(function (p) { count[p.g] = (count[p.g] || 0) + 1; });
  R[0] = new Float32Array(N);
  for (g = 1; g <= gens; g++) {
    var here = new Float32Array(N), T0 = 11 + 2.35 * Math.sqrt(count[g]);
    if (g === 1) T0 = 26;
    P.forEach(function (p) { if (p.g === g) for (var i = Math.floor(p.a0 / TAU * N), e = Math.ceil(p.a1 / TAU * N); i < e; i++) here[i % N] = 1; });
    here = blur(blur(blur(here, 20), 20), 20);
    R[g] = new Float32Array(N);
    for (i2 = 0; i2 < N; i2++) { R[g][i2] = R[g - 1][i2] + T0 * (.42 + .58 * here[i2]); if (R[g][i2] > maxR) maxR = R[g][i2]; }
  }
  P.forEach(shape);
  for (g = 2; g <= gens; g++) contour[g] = ringPath(g, 0, TAU);
  // a crack is a line that ended by the twelfth generation: it starts behind its last man and opens to the bark
  cracks = new Path2D();
  for (i = P.length - 1; i >= 0; i--) P[i].deep = P[i].kids.reduce(function (m, k) { return Math.max(m, P[k].deep); }, P[i].g);
  P.forEach(function (p) {
    var run = null; if (p.deep <= LAST) return;
    p.kids.concat(-1).forEach(function (k) {
      var q = P[k]; if (q && q.deep <= LAST) { run = run || { a0: q.a0, deep: 0 }; run.a1 = q.a1; run.deep = Math.max(run.deep, q.deep); return; }
      if (!run) return;
      var mid = (run.a0 + run.a1) / 2, w = Math.min((run.a1 - run.a0) * .22, .017), r = rad(run.deep, mid) + 2, left = [], right = [], x, n = 11, s = run.a0 * 97;
      for (x = 0; x <= n; x++) {                        // it wanders a little and is never quite even, as in dry wood
        var t = x / n, ew = rad(gens, mid) + 2, r2 = r + (ew - r) * t, m = mid + Math.sin(s + t * 7) * w * .22 * t, h = w * Math.pow(t, .8) * (1 + .3 * Math.sin(s * 3 + t * 17) + .2 * Math.sin(s * 7 + t * 41));
        left.push([m - h, r2]); right.unshift([m + h, r2]);
      }
      left.concat(right).forEach(function (q, j) { var y = [q[1] * Math.cos(q[0]), q[1] * Math.sin(q[0])]; j ? cracks.lineTo(y[0], y[1]) : cracks.moveTo(y[0], y[1]); });
      cracks.closePath(); run = null;
    });
  });
  // bark: one piece per brotherhood; Karadaglici are cut out of Vukicevici, from whom they split
  B = d.branches.map(function (b) { return { slug: b[0], name: b[1], p: P[b[2]] }; });
  B.forEach(function (b) {
    b.a0 = b.p.a0; b.a1 = b.p.a1;
    B.forEach(function (c) { if (c !== b && c.p.a0 >= b.p.a0 && c.p.a1 <= b.p.a1) { if (c.p.a0 - b.p.a0 > b.p.a1 - c.p.a1) b.a1 = c.p.a0; else b.a0 = c.p.a1; } });
    b.bark = ringPath(gens, b.a0 + .007, b.a1 - .007, 5);
  });
}
function blur(a, r) {
  var o = new Float32Array(N), s = 0, i; for (i = -r; i <= r; i++) s += a[(i + N) % N];
  for (i = 0; i < N; i++) { o[i] = s / (2 * r + 1); s += a[(i + r + 1) % N] - a[(i - r + N) % N]; } return o;
}
function ringPath(g, a0, a1, off) {
  var path = new Path2D(), n = Math.max(4, Math.ceil((a1 - a0) / TAU * N)), i, a, r;
  for (i = 0; i <= n; i++) { a = a0 + (a1 - a0) * i / n; r = rad(g, a) + (off || 0); i ? path.lineTo(r * Math.cos(a), r * Math.sin(a)) : path.moveTo(r * Math.cos(a), r * Math.sin(a)); }
  return path;
}
function rad(g, a) { var x = ((a % TAU + TAU) % TAU) / TAU * N, i = Math.floor(x), f = x - i; return R[g][i % N] * (1 - f) + R[g][(i + 1) % N] * f; }
function shape(p) {
  var path = new Path2D(), rim = new Path2D(), g = p.g, a, r, mid = (p.a0 + p.a1) / 2; p.mid = mid;
  if (g === 1) { path.arc(0, 0, R[1][0], 0, TAU); p.path = path; p.rim = path; p.lite = false; return; }
  var rOut = rad(g, mid), gap = Math.min(.55 / rOut, (p.a1 - p.a0) * .12), a0 = p.a0 + gap, a1 = p.a1 - gap, n = Math.max(2, Math.ceil((a1 - a0) / (TAU / N) / 1.5)), i;
  for (i = 0; i <= n; i++) { a = a0 + (a1 - a0) * i / n; r = rad(g, a) - .5; i ? path.lineTo(r * Math.cos(a), r * Math.sin(a)) : path.moveTo(r * Math.cos(a), r * Math.sin(a)); i ? rim.lineTo(r * Math.cos(a), r * Math.sin(a)) : rim.moveTo(r * Math.cos(a), r * Math.sin(a)); }
  for (i = n; i >= 0; i--) { a = a0 + (a1 - a0) * i / n; r = rad(g - 1, a) + .5; path.lineTo(r * Math.cos(a), r * Math.sin(a)); }
  path.closePath(); p.path = path; p.rim = rim;
}

/* ---------- drawing ---------- */
function font(px, w) { return (w || 500) + ' ' + px + 'px Sofia, "Arial Narrow", sans-serif'; }
var scope = null, dusk = 0, quiet = 0;                           // what was last painted, and for how long nothing has moved
function draw() {
  if (!OAK.ready()) { dirty = true; return; }                     // the page answers while the wood is being prepared
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  var c = Math.cos(view.rot) * view.k * dpr, s = Math.sin(view.rot) * view.k * dpr;
  ctx.setTransform(c, s, -s, c, view.x * dpr, view.y * dpr);
  var any = sel >= 0 || sc && (sc.lit.length || sc.red), top = Math.min(gens, Math.floor(grow));
  OAK.paint(ctx, scope = { P: P, B: B, gens: gens, maxR: maxR, view: view, grow: grow, top: top, contour: contour, cracks: cracks, path: path, dusk: dusk, sc: sc, sel: sel, hover: hover, trace: trace && trace.on, words: words, rad: rad, seen: seen, W: W, H: H,
    wood: function () { ctx.setTransform(c, s, -s, c, view.x * dpr, view.y * dpr); }, screen: function () { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); } }, dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var who = sc ? (sc.line == null ? -1 : sc.line) : sel, line = who >= 0 ? layLine(who) : [];
  if (words > .02) labels(any, line);
  if (words > .02 && grow >= gens && !(sc && sc.lens != null)) branchLabels(any);
  lineLabels(line);
  if (sc && sc.marks) sc.marks.forEach(mark);
  tell('draw', ctx);
}
function at(a, r) { a += view.rot; return [view.x + Math.cos(a) * r * view.k, view.y + Math.sin(a) * r * view.k]; }
/* how much of a man is already there while the trunk grows */
function seen(p) { return Math.max(0, Math.min(1, grow - p.g + .15)); }
function spot(i) { var p = P[i]; return at(p.mid, p.g === 1 ? 0 : (rad(p.g - 1, p.mid) + rad(p.g, p.mid)) / 2); }
/* a small plate on a pole, the way museums label the rings of an old tree */
function mark(i) {
  var p = P[i], f = P[p.f]; if (p.g > grow) return;
  var r1 = rad(p.g, p.mid), thick = (r1 - rad(p.g - 1, p.mid)) * view.k, arc = (p.a1 - p.a0) * r1 * view.k; if (Math.min(thick, arc) > 30 && Math.max(thick, arc) > 58) return;   // his name is already written on the wood
  var q = spot(i), t = shortName(p) + (f ? ' ' + pat[f.name] + (p.w ? 'a' : '') : ''), px = W < 500 ? 17 : 21; ctx.font = font(px, 600);
  var w = ctx.measureText(t).width + px, h = px * 1.6, right = q[0] >= view.x ? 1 : -1, x = q[0] + right * 34, out = q[1] > view.y ? 1 : -1, y = q[1] + out * 40; if (y < h || y > H - h) y = q[1] - out * 40; if (right < 0) x -= w;   // away from the heart, so the line stays in sight
  if (x < 6 || x + w > W - 6) { x = Math.max(6, Math.min(W - w - 6, q[0] - w / 2)); }
  ctx.strokeStyle = PAPER; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(Math.max(x, Math.min(x + w, q[0])), y); ctx.stroke();
  ctx.fillStyle = p.x ? RED : PAPER; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y - h / 2, w, h, 4); else ctx.rect(x, y - h / 2, w, h); ctx.fill();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(q[0], q[1], 4.5, 0, TAU); ctx.fill();
  ctx.fillStyle = p.x ? PAPER : INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x + px / 2, y + 1);
}
function labels(any, line) {
  if (view.k < .36) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (var i = 0; i < P.length; i++) {
    var p = P[i]; if (p.g > grow || path[i] === 1 && line.length && !bent[i] || sc && sc.marks && sc.marks.indexOf(i) >= 0) continue;   // a marked man has his name on the plate
    var r0 = p.g > 1 ? rad(p.g - 1, p.mid) : 0, r1 = rad(p.g, p.mid), rm = (r0 + r1) / 2, thick = (r1 - r0) * view.k, arc = (p.a1 - p.a0) * rm * view.k;
    if (p.g === 1) { arc = thick = r1 * 2 * view.k; rm = 0; }
    if (Math.max(thick, arc) < 22 || Math.min(thick, arc) < 9.5) continue;
    var q = at(p.mid, rm); if (q[0] < -60 || q[0] > W + 60 || q[1] < -60 || q[1] > H + 60) continue;
    var txt = shortName(p), along = arc > thick, len = (along ? Math.min(arc, rm * view.k * 1.1 || arc) : thick) - 6, across = along ? thick : arc;
    var px = Math.min(sc ? 27 : 19, across * .74); ctx.font = font(px); var w = ctx.measureText(txt).width; if (w > len) { px *= len / w; if (px < 9.5) continue; ctx.font = font(px); }
    var ang = p.g === 1 ? 0 : p.mid + view.rot + (along ? Math.PI / 2 : 0); ang = Math.atan2(Math.sin(ang), Math.cos(ang)); if (ang > Math.PI / 2 + .01 || ang < -Math.PI / 2 - .01) ang += Math.PI;
    w = Math.min(w, len) / 2; var cx = Math.abs(Math.cos(ang)) * w + px / 2, cy = Math.abs(Math.sin(ang)) * w + px / 2;
    if (line.some(function (o) { return q[0] + cx > o.x - 5 && q[0] - cx < o.x + o.w + 5 && Math.abs(q[1] - o.y) < cy + o.px / 2; })) continue;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); ctx.globalAlpha = words * (any && !path[i] ? .5 : 1); ctx.fillStyle = OAK.text(p, path[i], any); ctx.fillText(txt, 0, .04 * px); ctx.restore();
  }
}
/* names of the nine brotherhoods, set along the bark */
function branchLabels(any) {
  var px = W < 700 && !any ? 13 : Math.min(19, 13 + view.k * 4), gap = .03; ctx.font = font(px, 600); var tint = ctx.fillStyle = sc || sel >= 0 ? '#efe3d3' : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  var ls = B.map(function (b) { var c = (b.a0 + b.a1) / 2; return { b: b, a: c, c: c, s: b.a1 - b.a0, h: ctx.measureText(b.name).width / ((rad(gens, c) + 10) * view.k + px * .8) / 2 }; }).sort(function (x, y) { return x.a - y.a; });
  // on a phone a name longer than its piece of bark is raised and joined to it by a line
  if (W < 700 && !any) ls.forEach(function (x) { if (x.s < x.h * .9) { x.up = x.h; x.h = .012; } });
  // neighbours make room for each other, but every name is pulled back to its own piece of bark
  for (var n = 0; n < 80; n++) {
    if (n < 70) ls.forEach(function (x) { x.a += (x.c - x.a) * Math.min(.5, .03 / x.s); });
    ls.forEach(function (x, i) { var y = ls[(i + 1) % ls.length], d = x.h + y.h + gap - ((y.a - x.a) % TAU + TAU) % TAU; if (d > 0) { x.a -= d * x.s / (x.s + y.s); y.a += d * y.s / (x.s + y.s); } });
  }
  ls.forEach(function (l) {
    var b = l.b, w = ctx.measureText(b.name).width, edge = 0, x, r0; if (l.up) l.h = l.up;
    for (x = l.a - l.h; x <= l.a + l.h; x += .01) edge = Math.max(edge, rad(gens, x));
    var r = (edge + OAK.bark) * view.k + px * (l.up ? 2 : .8), down = Math.sin(l.a + view.rot) > 0, t = l.a + view.rot - (down ? -1 : 1) * w / r / 2;
    ctx.globalAlpha = words * (sel >= 0 && P[sel].b !== B.indexOf(b) ? .45 : 1);
    if (l.up) { r0 = rad(gens, l.c) + 12; ctx.strokeStyle = tint; ctx.lineWidth = 1; ctx.beginPath(); x = at(l.c, r0); ctx.moveTo(x[0], x[1]); x = at(l.a, (r - px * .7) / view.k); ctx.lineTo(x[0], x[1]); ctx.stroke(); }
    for (var i = 0; i < b.name.length; i++) {
      var d = ctx.measureText(b.name[i]).width / r / 2 * (down ? -1 : 1); t += d;
      ctx.save(); ctx.translate(view.x + Math.cos(t) * r, view.y + Math.sin(t) * r); ctx.rotate(t + (down ? -Math.PI / 2 : Math.PI / 2)); ctx.fillText(b.name[i], 0, 0); ctx.restore(); t += d;
    }
  });
  ctx.globalAlpha = 1;
}
/* the chosen line, father to son, written level on the ray or just beside it */
var bent = {};                                       // men of the line whose names follow their arc, because a level name would not fit
function layLine(who) {
  bent = {};
  var a = P[who].mid, line = [], out = [], last = Infinity; for (var i = who; i >= 0; i = P[i].f) if (P[i].g <= grow) line.push(P[i]);
  line.reverse().forEach(function (p, n) {
    var end = n === line.length - 1, px = end ? (sc ? 28 : 22) : 16.5, r0 = p.g === 1 ? 0 : rad(p.g - 1, a), r1 = rad(p.g, a), rm = p.g === 1 ? 0 : (r0 + r1) / 2, q = at(a, rm), txt = shortName(p);
    if (Math.abs(last - q[1]) < 13 && !end) return; last = q[1];
    ctx.font = font(px, end ? 700 : 600); var w = ctx.measureText(txt).width, chord = Math.sqrt(r1 * r1 - rm * rm) * view.k;
    var left = Math.min((a - p.a0) * rm * view.k, chord), right = Math.min((p.a1 - a) * rm * view.k, chord), o = { t: txt, y: q[1], w: w, px: px, end: end, inside: true, red: p.x };
    if (p.g === 1 || w / 2 + 6 < Math.min(left, right)) o.x = q[0] - w / 2; else if (w + 16 < right) o.x = q[0] + 9; else if (w + 16 < left) o.x = q[0] - 9 - w;
    else if (p.g > 1 && !end && (p.a1 - p.a0) * rm * view.k > w + 14 && (r1 - r0) * view.k > 13) { bent[p.i] = 1; return; }
    else { o.inside = false; o.x = q[0] + Math.max(8, right + 8); }
    out.push(o);
  });
  return out;
}
/* is this point of the screen on the chosen line? */
function lit(x, y) {
  var dx = (x - view.x) / view.k, dy = (y - view.y) / view.k, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx) - view.rot, n;
  for (n in path) { var p = P[n], q = a; while (q < p.a0) q += TAU; while (q > p.a0 + TAU) q -= TAU; if (r <= rad(p.g, a) && (p.g === 1 || r >= rad(p.g - 1, a) && q <= p.a1)) return 1; }
  return 0;
}
function lineLabels(line) {
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  line.forEach(function (o) {
    var on = o.inside ? 1 : [0, .25, .5, .75, 1].reduce(function (s, t) { return s + lit(o.x + o.w * t, o.y); }, 0) / 5; if (on > 0 && on < 1 && !o.end) return;   // half on the lit wood, half off it: no colour would be readable
    ctx.font = font(o.px, o.end ? 700 : 600); ctx.fillStyle = on === 1 && !o.red ? INK : LIGHT; ctx.fillText(o.t, o.x, o.y + 1); });
}
/* ---------- camera ---------- */
function home() {
  if (!full && innerWidth >= 900) { var h = OAK.home(W, H); return { x: h[0], y: h[1], k: h[2] / (maxR + 10), rot: REST }; }
  var wide = W >= 700, m = wide ? 34 : 26, k = Math.min((W - 2 * m) / 2, (H - 2 * m) / 2) / (maxR + 10);
  return { x: W / 2, y: H / 2 + (wide ? 0 : 5), k: k, rot: REST };
}
function near(rot) { return view.rot + Math.atan2(Math.sin(rot - view.rot), Math.cos(rot - view.rot)); }
/* one man's line turned upright, the trunk standing on its heart and reaching ring g */
function upright(i, g) {
  var a = P[i].mid, r = rad(g, a) + 14, foot = 92;
  var k = Math.min((H - foot - 40) / r, 2.6);   // a young trunk stands in the middle, and sinks as it grows
  return { x: W * (full ? .55 : !sc && innerWidth >= 900 ? OAK.line : .48), y: Math.min(H - foot, Math.max(H / 2, r * k + 40)), k: k, rot: near(-Math.PI / 2 - a) };
}
/* the trunk as far as ring g, seen whole */
function around(g) {
  var r = 0, a; for (a = 0; a < N; a += 8) r = Math.max(r, R[g][a]);
  return { x: W / 2, y: H / 2, k: Math.min(Math.min(W, H) / 2 * .86 / (r + (g === gens ? 40 : 0)), 3.2), rot: view.rot };
}
/* close to one man, with the way from the heart to him still in sight */
function lens(i) {
  var p = P[i], r = rad(p.g, p.mid) + 70, k = Math.min(Math.min(W, H) * .8 / r, 3.2), a = p.mid + view.rot, d = p.g === 1 ? 0 : (r - 60) / 2 * k;
  return { x: W / 2 - Math.cos(a) * d, y: H / 2 - Math.sin(a) * d, k: k, rot: view.rot };
}
function camera(s) { return s.line != null ? upright(s.line, s.g) : s.lens != null ? lens(s.lens) : around(s.g); }
function rest() { return sc ? camera(sc) : sel >= 0 ? upright(sel, gens) : home(); }
function go(to, ms) { if (still || !ms) { view = to; tween = null; } else tween = { a: view, b: to, t: 0, ms: ms }; dirty = true; }
function zoom(f, x, y) { var k = Math.max(home().k * .6, Math.min(14, view.k * f)); f = k / view.k; view = { x: x + (view.x - x) * f, y: y + (view.y - y) * f, k: k, rot: view.rot }; tween = null; dirty = true; }
function growTo(g, ms) { if (still || !ms) { grow = g >= gens ? 99 : g; ramp = null; } else ramp = { a: Math.min(grow, gens), b: g, t: 0, ms: ms }; dirty = true; }
var before = 0;
function frame(now) {
  var wood = OAK.ready(); if (!wood) { before = now; requestAnimationFrame(frame); return; } if (wood === 'new') dirty = true;
  var past = now - (before || now), dt = Math.min(250, past); before = now; tell('tick', document.hidden ? 0 : Math.min(1000, past));   // a slow computer must not make the story longer
  if (tween) {
    tween.t += dt; var t = Math.min(1, tween.t / tween.ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; view = between(tween.a, tween.b, e); dirty = true; if (t >= 1) tween = null;
  }
  if (ramp) { ramp.t += dt; var f = Math.min(1, ramp.t / ramp.ms); grow = ramp.a + (ramp.b - ramp.a) * f; if (f >= 1) { if (ramp.b >= gens) grow = 99; ramp = null; } dirty = true; }
  if (intro) {
    intro.t += dt; grow = 1 + (gens - 1) * (1 - Math.pow(1 - Math.min(1, intro.t / intro.ms), 1.9));
    if (intro.t >= intro.ms) { intro = null; grow = 99; tell('grown'); } dirty = true;
  } else if (words < 1) { words = Math.min(1, words + dt / 500); dirty = true; }
  if (trace && trace.t < 1) { trace.t = still ? 1 : Math.min(1, trace.t + dt / trace.ms); trace.line.forEach(function (j, n) { trace.on[j] = Math.max(0, Math.min(1, trace.t * (trace.line.length + .4) - n)); }); dirty = true; }
  var low = sel >= 0 || sc && (sc.lit.length || sc.red) ? 1 : 0; if (dusk !== low) { dusk = still ? low : low > dusk ? Math.min(1, dusk + dt / 700) : Math.max(0, dusk - dt / 700); dirty = true; }
  if (dirty) { dirty = false; quiet = 0; draw(); } else if (scope && !tween && !ramp && !intro && (quiet += dt) > 140 && quiet < 9e9) { quiet = Infinity; if (OAK.sharpen(scope, dpr)) draw(); }
  requestAnimationFrame(frame);
}
function between(a, b, e) { var m = function (n) { return a[n] + (b[n] - a[n]) * e; }; return { x: m('x'), y: m('y'), k: a.k * Math.pow(b.k / a.k, e), rot: m('rot') }; }
function size() {
  var r = box.getBoundingClientRect(); if (!r.width || !r.height) return; dpr = Math.min(2, devicePixelRatio || 1);
  if (W && tween) { tween.a = view = { x: view.x + (r.width - W) / 2, y: view.y + (r.height - H) / 2, k: view.k, rot: view.rot }; }
  W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  if (tween) { tween.b = rest(); tween.ms = Math.max(1, tween.ms - tween.t); tween.t = 0; } else view = rest();
  dirty = false; draw(); tell('size');
}

/* ---------- what a page may ask of the trunk ---------- */
function scene(s, growMs, viewMs) {
  sc = { g: s.g, lit: s.lit || [], line: s.line, lens: s.lens, marks: s.marks, red: s.red, ghost: s.ghost }; path = {}; hover = -1; trace = null; tip.hidden = true; if (intro) { intro = null; grow = 99; } words = 1; tell('scene', sc);
  sc.lit.forEach(function (i) { for (var j = i; j >= 0; j = P[j].f) path[j] = 1; }); if (sc.red) P.forEach(function (p) { if (p.x) path[p.i] = 2; });
  growTo(sc.g >= gens ? gens : sc.g + .9, growMs); go(camera(sc), viewMs);
}
function whole(ms) {
  sc = null; tell('scene', null); path = {}; for (var j = sel; j >= 0; j = P[j].f) path[j] = 1;
  growTo(gens, ms ? ms * .8 : 0); go(rest(), ms);
}

/* ---------- choosing a person ---------- */
function pick(x, y) {
  var dx = x - view.x, dy = y - view.y, r = Math.hypot(dx, dy) / view.k, a = ((Math.atan2(dy, dx) - view.rot) % TAU + TAU) % TAU;
  if (r > maxR) return -1; var p = P[0];
  for (;;) { if (r <= rad(p.g, a)) return p.i; var n = null; for (var j = 0; j < p.kids.length; j++) { var q = P[p.kids[j]]; if (a >= q.a0 && a < q.a1) { n = q; break; } } if (!n) return -1; p = n; }
}
function choose(i, quiet) {
  if (sc) return; if (intro) { intro = null; tell('grown'); } trace = null; growTo(gens, 0);
  sel = i; path = {}; hover = -1; tip.hidden = true; for (var j = i; j >= 0; j = P[j].f) path[j] = 1;
  go(rest(), i < 0 ? 900 : 1300); if (!quiet) history.replaceState(null, '', i < 0 ? location.pathname + location.search : '#' + P[i].id);
  tell('choose', i);
}
function xy(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

var touches = {}, start = null, moved = false, pinch = 0;
canvas.addEventListener('pointerdown', function (e) { touches[e.pointerId] = xy(e); start = xy(e); moved = false; pinch = 0; if (full) canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', function (e) {
  var q = xy(e), old = touches[e.pointerId], ids = Object.keys(touches);
  if (!old) { if (e.pointerType === 'mouse' && !sc) { var i = pick(q[0], q[1]); if (i !== hover) { hover = i; dirty = true; canvas.classList.toggle('over', i >= 0); } showTip(i, q); } return; }
  if (Math.hypot(q[0] - start[0], q[1] - start[1]) > 5) moved = true;
  touches[e.pointerId] = q; if (!full) return;        // on the page the trunk stands still; it is moved only in full screen
  if (ids.length === 2) {
    var a = touches[ids[0]], b = touches[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = true;
    if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d;
  } else if (moved) { canvas.classList.add('drag'); tip.hidden = true; view = { x: view.x + q[0] - old[0], y: view.y + q[1] - old[1], k: view.k, rot: view.rot }; tween = null; dirty = true; }
});
function up(e) {
  var was = touches[e.pointerId]; delete touches[e.pointerId]; pinch = 0; canvas.classList.remove('drag'); if (!was || moved || e.type !== 'pointerup') return;
  if (sc) { tell('tap'); return; } var i = pick(was[0], was[1]); if (i >= 0) choose(i); else if (sel >= 0) choose(-1);
}
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', function (e) { if (!full) delete touches[e.pointerId]; hover = -1; tip.hidden = true; dirty = true; });
canvas.addEventListener('wheel', function (e) { if (!full) return; e.preventDefault(); var q = xy(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), q[0], q[1]); }, { passive: false });
function showTip(i, q) {
  if (i < 0) { tip.hidden = true; return; } var p = P[i];
  tip.innerHTML = esc(fullName(p)) + '<span>' + esc(say(T.gen, p.g)) + (p.x ? ', ' + esc(T.fallen) : '') + '</span>'; tip.hidden = false;
  tip.style.left = Math.min(W - tip.offsetWidth - 8, q[0] + 16) + 'px'; tip.style.top = Math.max(4, q[1] - tip.offsetHeight - 10) + 'px';
}
canvas.addEventListener('keydown', function (e) {
  if (sc) return; var p = P[sel], to = -2, sib;
  if (e.key === 'Escape') { if (full) toggleFull(); else if (sel >= 0) choose(-1); return; }
  if (full && (e.key === '+' || e.key === '=')) { zoom(1.4, W / 2, H / 2); return; } if (full && e.key === '-') { zoom(1 / 1.4, W / 2, H / 2); return; }
  if (e.key === 'Enter' && p) { location.href = cfg.person + p.slug; return; }
  if (!/^Arrow/.test(e.key)) return; e.preventDefault(); if (!p) { choose(0); return; }
  if (e.key === 'ArrowUp') to = p.f; else if (e.key === 'ArrowDown') to = p.kids.length ? p.kids.reduce(function (a, b) { return P[b].size > P[a].size ? b : a; }) : -2;
  else if (p.f >= 0) { sib = P[p.f].kids; to = sib[(sib.indexOf(sel) + (e.key === 'ArrowRight' ? 1 : sib.length - 1)) % sib.length]; }
  if (to >= 0) choose(to);
});
var tools = box.querySelector('.tools'), look = root.querySelector('[data-do=full]');
tools.addEventListener('click', function (e) { var d = e.target.dataset.do; if (d === 'in') zoom(1.5, W / 2, H / 2); else if (d === 'out') zoom(1 / 1.5, W / 2, H / 2); else if (d === 'all') { input.value = ''; choose(-1); } else if (d === 'close') toggleFull(); });
look.addEventListener('click', toggleFull);
function toggleFull() {
  full = !full; root.classList.toggle('full', full); document.documentElement.classList.toggle('held', full); size(); go(rest(), 0); (full ? tools.querySelector('[data-do=close]') : look).focus({ preventScroll: true }); tell('full', full);
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && full && e.target !== canvas && list.hidden) toggleFull(); });

/* ---------- search: "nikola", "nikola filipov", "nikola banovic", "nikola filipov banovic" ---------- */
var hits = [], at0 = -1, index = null;
function search(q) {
  var words = plain(q).split(/\s+/).filter(Boolean); if (!words.length || words[0].length < 2) return null;
  if (!index) index = P.map(function (p) { return { n: forms(p.name), f: p.f >= 0 ? forms(pat[P[p.f].name]) : [], s: forms(surnames[p.s]), t: p.title ? forms(p.title) : [] }; });
  var out = [];
  index.forEach(function (x, i) {
    var left = words.slice(), score = 0;
    if (left.length > 1 && starts(x.t, left[0])) left.shift();
    if (!starts(x.n, left[0])) return; if (x.n.indexOf(left[0]) < 0) score += 2; left.shift();
    for (var j = 0; j < left.length; j++) { if (starts(x.f, left[j])) score -= 1; else if (!starts(x.s, left[j])) return; }
    out.push([score, -P[i].g, i]);
  });
  return out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[2]; });
}
function show() {
  var all = search(input.value); list.innerHTML = ''; at0 = -1;
  if (!all) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); hits = []; return; }
  hits = all.slice(0, 40);
  if (!hits.length) list.innerHTML = '<li class="note">' + esc(T.none) + '</li>';
  hits.forEach(function (i, n) { var li = document.createElement('li'); li.id = 'n' + n; li.setAttribute('role', 'option'); li.innerHTML = esc(fullName(P[i])) + '<span>' + esc(say(T.gen, P[i].g)) + '</span>'; li.addEventListener('mousedown', function (e) { e.preventDefault(); take(n); }); list.appendChild(li); });
  if (all.length > hits.length) list.insertAdjacentHTML('beforeend', '<li class="note">' + esc(say(T.more, all.length - hits.length)) + '</li>');
  list.hidden = false; input.setAttribute('aria-expanded', 'true'); if (hits.length) pointAt(0);
}
function pointAt(n) { var li = list.children; if (li[at0]) li[at0].removeAttribute('aria-selected'); at0 = n; li[n].setAttribute('aria-selected', 'true'); li[n].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', 'n' + n); }
function take(n) { if (hits[n] == null) return; input.value = fullName(P[hits[n]]); list.hidden = true; input.setAttribute('aria-expanded', 'false'); choose(hits[n]); if (innerWidth < 900) input.blur(); }
input.addEventListener('input', function () { if (P.length) show(); });
input.addEventListener('focus', function () { if (P.length && input.value && hits.length && sel < 0) list.hidden = false; });
input.addEventListener('blur', function () { list.hidden = true; input.setAttribute('aria-expanded', 'false'); });
input.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); if (list.hidden) list.hidden = false; else pointAt((at0 + 1) % hits.length); }
  else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); pointAt((at0 + hits.length - 1) % hits.length); }
  else if (e.key === 'Enter') { e.preventDefault(); take(at0); } else if (e.key === 'Escape') { e.stopPropagation(); list.hidden = true; }
});
input.form.addEventListener('submit', function (e) { e.preventDefault(); if (!P.length) return; if (list.hidden) show(); if (hits.length) take(Math.max(0, at0)); else input.focus(); });
/* ---------- start ---------- */
if (document.fonts) ['500', '600', '700'].forEach(function (w) { document.fonts.load(w + ' 16px Sofia', 'Vučkovići').then(function () { dirty = true; }, function () {}); });
document.addEventListener('visibilitychange', function () { before = 0; });   // the story waits while another tab is open
var loaded = new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); });   // by then the scripts of the page are listening
window.trunk = fetch(cfg.src).then(function (r) { if (!r.ok) throw new Error('stablo.json ' + r.status); return r.json(); }).then(function (d) {
  build(d); size(); view = rest(); new ResizeObserver(size).observe(box);
  var api = window.sarap = {
    people: P, gens: gens, cfg: cfg, ids: function (list) { return list.map(function (id) { return d.id.indexOf(id); }).filter(function (i) { return i >= 0; }); },
    on: function (what, f) { (heard[what] = heard[what] || []).push(f); }, scene: scene, whole: whole, choose: choose, search: search, fullName: fullName, shortName: shortName, esc: esc,
    /* the first growth of the trunk; a line drawn from the heart to one man */
    grow: function (ms) { if (still || sel >= 0 || sc) { tell('grown'); return; } intro = { t: 0, ms: ms }; words = 0; grow = 1; dirty = true; },
    trace: function (i) { if (i == null || i < 0) { trace = null; dirty = true; return; } var l = []; for (var j = i; j >= 0; j = P[j].f) l.unshift(j); trace = { line: l, on: {}, t: 0, ms: 180 + 45 * l.length }; dirty = true; },
    spot: spot, home: home, bark: function (a) { return rad(gens, a - home().rot) + 12; }, redraw: function () { dirty = true; },
    /* whoever presses "play" has asked for movement, even with animations switched off */
    wake: function (on) { still = on ? false : calm; }, calm: calm,
    state: function () { return { view: view, grow: grow, sel: sel, scene: sc, w: W, h: H, moving: !!(tween || ramp || intro), lit: Object.keys(path).map(Number) }; }
  };
  var asked = function () { var id = +location.hash.slice(1); return id ? d.id.indexOf(id) : -1; }, i = asked(); requestAnimationFrame(frame);
  addEventListener('hashchange', function () { var n = asked(); if (n >= 0 && n !== sel) choose(n, true); /* a link to another person, or the back button */ }); root.classList.add('ready');
  loaded.then(function () { setTimeout(function () { if (i >= 0) { input.value = fullName(P[i]); choose(i, true); } }); }); return api;
});
})();

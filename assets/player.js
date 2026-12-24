/* Tells a story over the trunk: one card at a time, with play, pause, back, next, stops and a way out. */
window.Player = function (T, root) {
'use strict';
var t = T.cfg.t, say = root.querySelector('.say'), bar = root.querySelector('.bar'), core = bar.querySelector('.core'), b = {}, own = say.innerHTML;
root.querySelectorAll('[data-p]').forEach(function (x) { b[x.dataset.p] = x; });
var stops = null, at = -1, playing = false, left = 0, total = 1, wait = 0, half = 0, opts = null, back = null, api = { on: false };
var others = [].slice.call(document.querySelectorAll('.skip,.top,.foot')).concat([].filter.call(root.parentNode.children, function (x) { return x !== root && x.tagName !== 'SCRIPT'; }));

function cards() { return say.querySelectorAll('.card'); }
function play(list, o) {                              // o: { html: cards of another story, view: stop -> what the trunk shows, from, end, ms }
  back = document.activeElement; stops = list; opts = o; at = -1; api.on = true; T.wake(true);
  say.innerHTML = o.html ? '<ol class="cards">' + o.html.map(function (h) { return '<li class="card">' + h + '</li>'; }).join('') + '</ol>' : own;
  core.innerHTML = list.map(function (s, i) { return '<button type="button" data-stop="' + i + '"><i><u></u></i><span>' + T.esc(s.tag) + '</span></button>'; }).join('');
  root.classList.add('on-stage'); document.documentElement.classList.add('held'); others.forEach(function (x) { x.inert = true; });
  set(true); show(o.from || 0); b.toggle.focus({ preventScroll: true });
}
function show(i) {
  var was = at, s = stops[i], list = cards(), g0 = was < 0 ? T.gens : stops[was].g, d = Math.abs(s.g - g0), grow = opts.grow ? opts.grow(d, was) : Math.max(900, Math.min(2800, 300 * d));
  at = i; wait = opts.late && was >= 0 && i > was ? grow * .85 : 0; half = s.red ? 1 : 0;
  var text = list[i].cloneNode(true); text.querySelectorAll('figure,.on-to,.names-line').forEach(function (x) { x.remove(); });
  total = left = wait + 3000 + Math.min(11000, text.textContent.length * 52);
  list.forEach(function (x, n) { x.classList.toggle('on', n === i && !wait); });
  core.querySelectorAll('button').forEach(function (x, n) { x.classList.toggle('done', n < i); if (n === i) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); x.querySelector('u').style.transform = 'scaleX(' + (n < i ? 1 : 0) + ')'; });
  b.back.disabled = i === 0; b.next.querySelector('span').textContent = i === stops.length - 1 ? t.end : t.next;
  T.scene(opts.view(s), grow, Math.max(1500, grow));
}
function set(on) { playing = on; root.classList.toggle('paused', !on); b.toggle.querySelector('span').textContent = on ? t.pause : t.resume; }
function step(d) { if (at + d >= stops.length) leave(true); else if (at + d >= 0) show(at + d); }
function leave(done) {
  if (!api.on) return; api.on = false; root.classList.remove('on-stage', 'paused'); document.documentElement.classList.remove('held'); others.forEach(function (x) { x.inert = false; });
  window.scrollTo(0, 0); T.whole(1100); T.wake(false); if (back && back.isConnected && back.offsetParent) back.focus({ preventScroll: true }); if (opts.end) opts.end(done === true);
}
T.on('tick', function (dt) {                          // frames stop in a hidden tab, so the story waits for its listener
  if (!api.on) return;
  if (wait) { wait -= dt; if (wait <= 0) { wait = 0; cards()[at].classList.add('on'); } }
  if (!playing) return; left -= dt;
  if (half && left < total * .5) { half = 0; T.scene({ g: stops[at].g, lit: [], red: true, ghost: true }, 0, 0); }
  core.children[at].querySelector('u').style.transform = 'scaleX(' + Math.min(1, 1 - left / total) + ')';
  if (left <= 0) step(1);
});
T.on('tap', function () { if (api.on) set(!playing); });
b.toggle.addEventListener('click', function () { set(!playing); });
b.back.addEventListener('click', function () { step(-1); if (b.back.disabled) b.toggle.focus(); });
b.next.addEventListener('click', function () { step(1); });
b.leave.addEventListener('click', leave);
core.addEventListener('click', function (e) { var x = e.target.closest('[data-stop]'); if (x) show(+x.dataset.stop); });
document.addEventListener('keydown', function (e) {
  if (!api.on || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') leave(); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === ' ' && !/^(A|BUTTON)$/.test(document.activeElement.tagName)) set(!playing); else return; e.preventDefault();
});
api.play = play; api.state = function () { return { at: at, on: api.on, playing: playing, left: left, total: total }; };
return api;
};
/* What stands beside the trunk when a man is chosen. */
window.chosen = function (T, root, player) {
var t = T.cfg.t, box = root.querySelector('.picked'), input = document.getElementById('trazi'), got = null;
function tellLine() {
  var i = +box.dataset.i; if (!got || got.i !== i) got = { i: i, p: fetch(T.cfg.line + T.people[i].id + '.json').then(function (r) { if (!r.ok) throw new Error('prica-loze ' + r.status); return r.json(); }) };
  got.p.then(function (d) {
    var last = d.stops[d.stops.length - 1], lit = T.ids([d.id])[0];
    player.play(d.stops, { html: d.stops.map(function (s) { return s.html; }), late: true, grow: function (n) { return Math.max(1100, 430 * Math.min(n, 9)); },
      view: function (s) { return { g: s.g, line: lit, lit: [lit], ghost: true }; }, end: function () { var x = box.querySelector('button'); if (x) x.querySelector('b').textContent = t.again; } });
  }).catch(function () { got = null; location.href = T.cfg.person + T.people[i].slug; });
}
T.on('choose', function (i) {
  root.classList.toggle('has-line', i >= 0); box.hidden = i < 0; if (i < 0) { box.innerHTML = ''; return; }
  var p = T.people[i], names = []; for (var j = i; j >= 0; j = T.people[j].f) names.unshift(T.shortName(T.people[j])); box.dataset.i = i; input.value = T.fullName(p);
  box.innerHTML = '<strong>' + T.esc(T.fullName(p)) + '</strong><p>' + T.esc(t.gen.replace('{n}', p.g)) + (p.x ? ', ' + T.esc(t.fallen) : '') + '</p><p class="line">' + names.map(T.esc).join(' → ') + '</p>'
    + '<button type="button" class="big"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 1.8 17.5 10 4.5 18.2z"/></svg><b>' + T.esc(t['line.play']) + '</b></button><p class="ways"><a class="go" href="' + T.cfg.person + p.slug + '">' + T.esc(t.open) + '</a> <a class="go" href="#" data-new>' + T.esc(t.other) + '</a></p>';
  box.querySelector('.big').addEventListener('click', tellLine);
  box.querySelector('[data-new]').addEventListener('click', function (e) { e.preventDefault(); T.choose(-1); input.value = ''; input.focus(); });
});
};

/* Name suggestions for the Srodstvo form. The page works without this script: the server searches the names itself. */
(function () {
'use strict';
var form = document.querySelector('[data-people]'); if (!form) return;
var P = null, S = [], asked = false, after = null, en = document.documentElement.lang === 'en';
function plain(s) { return s.replace(/đ/g, 'dj').replace(/Đ/g, 'Dj').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function forms(s) { var a = plain(s), b = plain(s.replace(/đ/g, 'd').replace(/Đ/g, 'D')); return a === b ? [a] : [a, b]; }
function starts(l, w) { return l.some(function (x) { return x.indexOf(w) === 0; }); }
function load(then) {
  if (P) return then(); after = then; if (asked) return; asked = true; // whoever asked last is served when the names arrive
  fetch(form.dataset.people).then(function (r) { return r.json(); }).then(function (d) {
    var w = {}; (d.w || []).forEach(function (i) { w[i] = 1; });
    P = d.id.map(function (id, i) { return { id: id, n: d.n[i], f: d.f[i], s: d.surnames[d.s[i]], t: d.t[i] || '', w: w[i] }; });
    P.forEach(function (p) { p.g = p.f < 0 ? 1 : 0; p.p = p.f < 0 ? '' : d.pat[P[p.f].n] + (p.w ? 'a' : ''); p.full = (p.t ? p.t + ' ' : '') + p.n + (p.p ? ' ' + p.p : '') + ' ' + p.s; });
    P.forEach(function (p) { var g = 1, q = p; while (q.f >= 0) { q = P[q.f]; g++; } p.g = g; S.push([forms(p.n), p.p ? forms(p.p) : [], forms(p.s), p.t ? forms(p.t) : []]); });
    after();
  }).catch(function () { asked = false; });
}
function search(q) {
  var w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length || w[0].length < 2) return [];
  S.forEach(function (x, i) {
    var l = w.slice(), c = 0; if (l.length > 1 && starts(x[3], l[0])) l.shift(); if (!starts(x[0], l[0])) return; if (x[0].indexOf(l[0]) < 0) c += 2; l.shift();
    for (var j = 0; j < l.length; j++) { if (starts(x[1], l[j])) c--; else if (!starts(x[2], l[j])) return; } out.push([c, -P[i].g, i]);
  });
  return out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }).slice(0, 40).map(function (x) { return P[x[2]]; });
}
[].forEach.call(form.querySelectorAll('input'), function (input) {
  var box = input.parentNode, list = document.createElement('ul'), key = document.createElement('input'), hits = [], at = -1, name = input.name;
  list.className = 'found'; list.id = 'l-' + name; list.hidden = true; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', input.labels[0].textContent); box.appendChild(list);
  key.type = 'hidden'; box.appendChild(key); // carries the number of the chosen person
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', list.id); input.setAttribute('aria-expanded', 'false');
  function open(o) { list.hidden = !o; input.setAttribute('aria-expanded', String(o)); }
  function mark(n) { var li = list.children; if (li[at]) li[at].removeAttribute('aria-selected'); at = n; if (li[n]) { li[n].setAttribute('aria-selected', 'true'); li[n].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li[n].id); } }
  function take(n) { var p = hits[n]; if (!p) return; input.value = p.full; key.name = name; key.value = p.id; input.removeAttribute('name'); open(false); }
  function show() {
    key.removeAttribute('name'); input.name = name; hits = search(input.value); list.textContent = ''; at = -1;
    hits.forEach(function (p, n) { var li = document.createElement('li'), s = document.createElement('span'), g = P[p.f] && P[P[p.f].f]; li.id = list.id + n; li.setAttribute('role', 'option'); li.textContent = p.full; s.textContent = (g ? (en ? 'grandfather ' : 'đed ') + g.n : ''); li.appendChild(s); li.addEventListener('mousedown', function (e) { e.preventDefault(); take(n); }); list.appendChild(li); });
    open(hits.length > 0); if (hits.length) mark(0);
  }
  input.addEventListener('focus', function () { load(function () {}); });
  input.addEventListener('input', function () { load(show); });
  input.addEventListener('blur', function () { open(false); });
  input.addEventListener('keydown', function (e) {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark((at + 1) % hits.length); } else if (e.key === 'ArrowUp') { e.preventDefault(); mark((at + hits.length - 1) % hits.length); }
    else if (e.key === 'Enter') { e.preventDefault(); take(at); } else if (e.key === 'Escape') open(false);
  });
});
})();

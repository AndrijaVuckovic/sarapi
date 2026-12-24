/* The preview has no PHP. This finds people and works out kinship in the browser, by the same rules and in the same words
   as app/kin.php, app/templates/tree.php and app/templates/kinship.php. tools/pregled.mjs --test compares the two. */
(function (root) {
'use strict';
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'); }
function deacc(s) { return s.toLowerCase().replace(/[čć]/g, 'c').replace(/ž/g, 'z').replace(/š/g, 's').replace(/đ/g, 'dj'); }
function forms(s) { var a = deacc(s), b = s.toLowerCase().replace(/[čć]/g, 'c').replace(/ž/g, 'z').replace(/š/g, 's').replace(/đ/g, 'd'); return a === b ? [a] : [a, b]; }
function starts(list, x) { return list.some(function (y) { return y.indexOf(x) === 0; }); }
function words(s) { return s.split(/\s+/).filter(Boolean); }
function query(o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]).replace(/%20/g, '+').replace(/[!'()*~]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }).join('&'); }

/* d: stablo.json with slugs, base: folder the site is served from, en: English, entries: titles of events and books */
root.Pregled = function (d, base, en, entries) {
  var P = [], by = {}, women = {}; (d.w || []).forEach(function (i) { women[i] = 1; });
  d.id.forEach(function (id, i) { var f = d.f[i] < 0 ? null : P[d.f[i]]; by[id] = P[i] = { id: id, name: d.n[i], title: d.t[i] || '', dad: f, sur: d.surnames[d.s[i]], fell: d.x[i], she: !!women[i], slug: d.slug[i], gen: f ? f.gen + 1 : 1 }; });
  function l(sr, eng) { return en ? eng : sr; }
  function url(p) { return base + (en ? '/en/' : '/') + p; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, en ? ',' : '.'); }
  function gen(n) { return en ? 'generation ' + n : n + '. koljeno'; }
  function pat(p) { return p.dad ? d.pat[p.dad.name] + (p.she ? 'a' : '') : ''; }
  function short(p) { return (p.title ? p.title + ' ' : '') + p.name; }
  function full(p) { return short(p) + (p.dad ? ' ' + pat(p) : '') + ' ' + p.sur; }
  function grand(p) { return p.dad && p.dad.dad ? ', ' + l('đed', 'grandfather') + ' ' + esc(p.dad.dad.name) : ''; }
  function line(p) { var o = []; for (; p; p = p.dad) o.unshift(p); return o; }

  /* ---------- search ---------- */
  function find(q) {
    var w = words(deacc(q.trim())), out = []; if (!w.length || w[0].length < 2) return [];
    P.forEach(function (p) {
      var left = w.slice(), score = 0; if (left.length > 1 && p.title && starts(forms(p.title), left[0])) left.shift();
      var n = forms(p.name); if (!starts(n, left[0])) return; if (n.indexOf(left[0]) < 0) score += 2; left.shift();
      for (var j = 0; j < left.length; j++) { if (p.dad && starts(forms(pat(p)), left[j])) score--; else if (!starts(forms(p.sur), left[j])) return; }
      out.push([score, p]);
    });
    return out.sort(function (a, b) { return a[0] - b[0] || a[1].id - b[1].id; }).map(function (x) { return x[1]; });
  }
  function bare(s) { return deacc(s).replace(/dj/g, 'd'); }
  function titles(q) {
    var w = words(bare(q)).filter(function (x) { return x.length > 2; }); if (!w.length) return [];
    return (entries || []).filter(function (e) { var t = bare([e.title, e.line, e.when, e.doc, e.by, e.alt, e.who.map(function (id) { return by[id] ? full(by[id]) : ''; }).join(' ')].join(' ')); return w.every(function (x) { return t.indexOf(x) >= 0; }); });
  }
  function hits(q) {
    var f = find(q), t = titles(q), h = '<section class="hits"><h2>' + (f.length ? l('U stablu: ', 'In the tree: ') + num(f.length) : l('Niko u stablu nema to ime.', 'Nobody in the tree has that name.')) + '</h2>\n';
    if (f.length) h += '<ul>' + f.slice(0, 120).map(function (p) { return '<li><a href="' + url('osoba/' + p.slug) + '"' + (p.fell ? ' class="fell"' : '') + '>' + esc(full(p)) + '</a> <span>' + gen(p.gen) + grand(p) + '</span></li>'; }).join('') + '</ul>';
    if (f.length > 120) h += '<p>' + l('Prikazano je prvih 120. Dodaj ime oca da suziš pretragu.', 'Showing the first 120. Add the father’s name to narrow it down.') + '</p>';
    h += '</section>\n';
    if (t.length) h += '<section class="hits"><h2>' + l('Događaji i knjige', 'Events and books') + '</h2><ul class="its">' + t.map(function (e) { return '<li class="it"><b>' + esc(e.when) + '</b><div><a href="' + url(e.url) + '">' + esc(e.title) + '</a>' + (e.by ? ' <small>' + esc(e.by) + '</small>' : '') + '<p>' + esc(e.line) + '</p></div></li>'; }).join('') + '</ul></section>';
    return h;
  }

  /* ---------- kinship ---------- */
  function terms(da, db, fa, fb) {
    var t, r; if (da > db) { t = terms(db, da, fb, fa); return t ? [t[1], t[0]] : null; }
    function down(k, f) { return (f ? ['kćerka', 'unuka', 'praunuka', 'čukununuka'] : ['sin', 'unuk', 'praunuk', 'čukununuk'])[k - 1]; } r = db - da;
    if (da === 0) return r < 5 ? [['otac', 'đed', 'prađed', 'čukunđed'][r - 1], down(r, fb)] : null;
    if (da === 1) {
      if (r === 0) return null; if (r === 1) return fa ? ['tetka', fb ? 'bratanična' : 'bratanić'] : ['stric', fb ? 'sinovica' : 'sinovac'];
      return r < 5 ? [['đedov', 'prađedov', 'čukunđedov'][r - 2] + (fa ? 'a sestra' : ' brat'), (fb ? 'bratova ' : 'bratov ') + down(r, fb)] : null;
    }
    if (da > 4 || r === 0 || r > 2) return null; var c = ['prvo', 'drugo', 'treće'][da - 2] + 'bratučed';
    return [['oče', 'đedo'][r - 1] + (fa ? 'va ' : 'v ') + c + (fa ? 'a' : ''), down(r, fb) + ' ' + c + 'a'];
  }
  function sentence(a, b, da, db) {
    var A = esc(full(a)), B = esc(full(b)), fa = a.she, fb = b.she, n = Math.min(da, db), r = Math.abs(da - db), g, o, t; function em(s) { return '<em>' + s + '</em>'; }
    if (en) {
      if (n === 0) {
        g = 'great-'.repeat(Math.max(0, r - 2)); if (r > 4) return da ? A + ' is ' + em('a descendant') + ' of ' + B + ', ' + r + ' generations later.' : A + ' is ' + em('an ancestor') + ' of ' + B + ', ' + r + ' generations earlier.';
        return A + ' is the ' + em(da ? (r === 1 ? (fa ? 'daughter' : 'son') : g + (fa ? 'granddaughter' : 'grandson')) : (r === 1 ? 'father' : g + 'grandfather')) + ' of ' + B + '.';
      }
      if (n === 1 && r === 0) return A + ' and ' + B + ' are ' + em(fa && fb ? 'sisters' : (fa || fb ? 'brother and sister' : 'brothers')) + '.';
      if (n === 1) { g = 'great-'.repeat(r - 1); return r > 5 ? A + ' and ' + B + ' are ' + em('kin') + ', ' + r + ' generations apart.' : A + ' is the ' + em(g + (da < db ? (fa ? 'aunt' : 'uncle') : (fa ? 'niece' : 'nephew'))) + ' of ' + B + '.'; }
      o = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n - 2] || (n - 1) + 'th';
      return A + ' and ' + B + ' are ' + em(o + ' cousins' + (r ? ', ' + (['once', 'twice'][r - 1] || r + ' times') + ' removed' : '')) + '.';
    }
    if ((t = terms(da, db, fa, fb))) return A + ' je ' + em(t[0]) + ', a ' + B + ' ' + em(t[1]) + '.';
    if (n === 0) return (da ? B : A) + ' je ' + em('predak') + ', a ' + (da ? A : B) + ' ' + em((da ? fa : fb) ? 'potomkinja' : 'potomak') + ', ' + r + ' koljena niže.';
    if (r === 0 && n < 5) return A + ' i ' + B + ' su ' + em(n === 1 ? (fa && fb ? 'sestre' : (fa || fb ? 'brat i sestra' : 'braća')) : ['prvo', 'drugo', 'treće'][n - 2] + 'bratuče' + (fa && fb ? 'de' : 'di')) + '.';
    return A + ' i ' + B + ' su ' + em(fa && fb ? 'bratstvenice' : 'bratstvenici') + '.';
  }
  function blend(a, b, t) { t = Math.min(1, Math.max(0, t)); return '#' + [1, 3, 5].map(function (i) { var x = parseInt(a.substr(i, 2), 16), y = parseInt(b.substr(i, 2), 16); return ('0' + Math.round(x + (y - x) * t).toString(16)).slice(-2); }).join(''); }
  function tone(p) {
    if (p.fell) return ['#a81c22', true]; var r = [[1, '#361d0f'], [4, '#56311a'], [8, '#83502b'], [11, '#ab7141'], [14, '#ce9a63'], [18, '#e4bc89']], i = 1; while (i < 5 && r[i][0] < p.gen) i++;
    return [blend(r[i - 1][1], r[i][1], (p.gen - r[i - 1][0]) / (r[i][0] - r[i - 1][0])), p.gen < 11];
  }
  function core(list, mark) {
    return '<ol class="core">' + list.map(function (p) { var me = p.id === mark, t = me && !p.fell ? ['#f1d291', false] : tone(p); return '<li style="--t:' + t[0] + '" class="' + (t[1] ? 'dark' : '') + (me ? ' me' : '') + '"><a href="' + url('osoba/' + p.slug) + '"><i>' + p.gen + '</i>' + esc(short(p)) + '</a></li>'; }).join('') + '</ol>';
  }
  function pick(v) {
    v = (v || '').trim(); if (!v) return ['', null, []]; if (/^\d+$/.test(v) && by[+v]) return [full(by[+v]), by[+v], []];
    var f = find(v), same = f.filter(function (p) { return full(p).toLowerCase() === v.toLowerCase(); });
    return f.length === 1 ? [full(f[0]), f[0], []] : same.length === 1 ? [v, same[0], []] : [v, null, f];
  }
  /* what the two names lead to: { a, b: names for the form, ask: a list to choose from, tell: the answer } */
  function kin(qa, qb) {
    var x = pick(qa), y = pick(qb), a = x[1], b = y[1], ta = x[0], tb = y[0], ask = '', tell = '';
    function choose(k, list, t) {
      if (!t) return ''; return '<div class="choose"><p>' + (list.length ? l('Više ljudi ima to ime. Na koga misliš?', 'Several people have that name. Which one?') : l('Nema nikoga s tim imenom: ', 'Nobody by that name: ') + esc(t)) + '</p><ul>' + list.slice(0, 60).map(function (p) {
        var o = k === 'a' ? { a: p.id, b: b ? b.id : tb } : { a: a ? a.id : ta, b: p.id }; return '<li><a href="' + url('srodstvo') + '?' + esc(query(o)) + '">' + esc(full(p)) + '</a> <span>' + gen(p.gen) + grand(p) + '</span></li>';
      }).join('') + '</ul></div>';
    }
    if (!a) ask += choose('a', x[2], ta); if (!b) ask += choose('b', y[2], tb);
    if (a && b) {
      var la = line(a), lb = line(b), k = 0; while (la[k] && lb[k] && la[k] === lb[k]) k++; var c = la[k - 1], da = la.length - k, db = lb.length - k;
      tell = '<section class="related"><h2>' + (a === b ? l('To je ista osoba.', 'That is the same person.') : sentence(a, b, da, db)) + '</h2>\n';
      if (a !== b && da && db) tell += '<p>' + l('Zajednički predak je ', 'Their common ancestor is ') + '<a href="' + url('osoba/' + c.slug) + '">' + esc(full(c)) + '</a>, ' + gen(c.gen) + '. ' + (da + db > 4 ? (da === db ? l('Do njega je od oboje ' + da + ' koljena.', 'He is ' + da + ' generations back from both.') : l('Do njega je od prve osobe ' + da + ', a od druge ' + db + ' koljena.', 'He is ' + da + ' generations back from the first and ' + db + ' from the second.')) : '') + '</p>';
      tell += '<div class="fork" style="--n:' + Math.max(la.length, lb.length) + ';--k:' + k + '">' + core(la.slice(0, k)) + '<div>' + (da ? core(la.slice(k), a.id) : '') + (db ? core(lb.slice(k), b.id) : '') + '</div></div></section>';
    }
    return { a: ta, b: tb, ask: ask, tell: tell };
  }
  return { people: P, find: find, hits: hits, kin: kin };
};

/* ---------- on the page ---------- */
if (typeof document === 'undefined') return;
var here = document.currentScript, base = here.dataset.base, what = here.dataset.page, ask = new URLSearchParams(location.search), en = document.documentElement.lang === 'en', head = document.querySelector('.page-head'), q = (ask.get('q') || '').trim();
if (what === 'stablo' && !q) { location.replace(base + (en ? '/en/' : '/') + '#stablo'); return; }
var other = document.querySelector('a.other'); if (other) other.href += location.search;   // the other language, with the same question
function put(html, where) { head.insertAdjacentHTML(where, html); }
if (what === 'stablo') { document.getElementById('q').value = q; head.querySelector('h1').textContent += q; document.title = document.title.replace(/:\s*·/, ': ' + q + ' ·'); }
else if (!ask.get('a') && !ask.get('b')) return;
fetch(base + '/stablo.json').then(function (r) { if (!r.ok) throw new Error('stablo.json ' + r.status); return r.json(); }).then(function (d) {
  var titles = document.getElementById('naslovi'), S = root.Pregled(d, base, en, titles ? JSON.parse(titles.textContent) : []), k;
  if (what === 'stablo') { put(S.hits(q), 'afterend'); return; }
  k = S.kin(ask.get('a'), ask.get('b')); document.getElementById('a').value = k.a; document.getElementById('b').value = k.b; put(k.ask, 'beforeend'); put(k.tell, 'afterend');
}).catch(function () { put('<p>' + (en ? 'The names could not be loaded. Try again.' : 'Imena nijesu učitana. Pokušaj ponovo.') + '</p>', 'beforeend'); });
})(typeof window === 'undefined' ? globalThis : window);

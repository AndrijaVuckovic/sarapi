// A breeze in the oak of the nine bratstva. The picture of the leaves gives way to the same leaves drawn one by one, and each turns a little on its stalk as the wind passes.
// Only for visitors who want movement (their own setting, see data-move). Without WebGL the picture simply stays.
(function () {
  var oak = document.querySelector('.oak'), html = document.documentElement; if (!oak || !oak.dataset.breeze || !('move' in html.dataset) || !window.IntersectionObserver || !window.WebGL2RenderingContext) return;
  var cfg = JSON.parse(oak.dataset.breeze), pic = oak.querySelectorAll('picture')[1], img = pic.querySelector('img'), narrow = matchMedia('(max-width: 699px)');
  var gl, cv, prog, at = {}, count = 0, shape = '', seen = false, strength = 0, clock = 0, last = 0, frame = 0, slow = 0, sharp = 2, loading, given = false;

  var VERT = '#version 300 es\nprecision highp float;layout(location=0)in vec2 q;layout(location=1)in vec2 p;layout(location=2)in vec4 d;uniform vec2 S;uniform float t,k,L,N;out vec2 uv;out vec3 c;out float l;\n' +
    'const float A[6]=float[](0.,.16,.36,.58,.8,1.);const vec3 C[6]=vec3[](vec3(23,26,13),vec3(41,47,22),vec3(76,84,38),vec3(122,126,55),vec3(172,165,82),vec3(216,202,126));' +
    'void main(){vec2 P=p/32.;float id=float(gl_InstanceID),h1=fract(id*.61803399),h2=fract(id*.75487767+.3),near=.55+.45*id/N;' +
    // the gust: a long, slow wave that crosses the tree from left to right, with a calmer spell between; far from the trunk it moves more
    'float g=.5+.5*sin(t*.62-P.x*.0052+P.y*.0021+.9*sin(t*.21+P.y*.0024));g=g*g*(3.-2.*g);float w=.66*k*(.32+.68*g*(.76+.24*sin(t*.13+.9)))*(.7+.55*min(1.,length((P-S*vec2(.5,.87))/S)*1.25));' +
    // the bough leans with it, every tuft in its own time
    'float bough=sin(t*1.15-P.x*.013+P.y*.008),tuft=sin(t*1.75+P.x*.043+P.y*.037);vec2 o=w*near*vec2(2.6+3.6*bough+1.6*tuft,1.2*bough-1.2*sin(t*1.5+P.x*.039-P.y*.045));' +
    // and the leaf turns on its stalk
    'float s=L*(.75+.45*floor(d.y/16.)/15.),f=.42+.58*mod(d.y,16.)/15.,a=d.x*.0245436926,sw=sin(t*(1.9+1.5*h1)+h2*6.2831853),fl=sin(t*(3.6+1.9*h2)+h1*6.2831853);' +
    'float b=a+w*(.21*sw+.07*fl);f*=1.+w*.2*sin(t*(1.6+h2)+h1*6.2831853);vec2 u=vec2(cos(b),sin(b)),r=vec2(cos(a),sin(a));P+=o-.5*s*r+.5*s*u;vec2 v=q*vec2(s,s*f);P+=vec2(v.x*u.x-v.y*u.y,v.x*u.y+v.y*u.x);' +
    'l=clamp(d.z/255.+w*.045*sw,0.,1.);float h=d.w/255.;int i=1;for(;i<5&&A[i]<l;i++);c=mix(C[i-1],C[i],(l-A[i-1])/(A[i]-A[i-1]));if(h>.965)c=c*vec3(1.22,1.02,.8)+vec3(6,0,0);else c*=vec3(1.+(h-.48)*.2,1.,1.-(h-.48)*.2);c/=255.;' +
    'uv=vec2(q.x/1.0666667+.5,q.y/.6666667+.5);gl_Position=vec4(P/S*vec2(2,-2)+vec2(-1,1),0,1);}';
  var FRAG = '#version 300 es\nprecision mediump float;in vec2 uv;in vec3 c;in float l;uniform sampler2D T;out vec4 o;void main(){vec4 m=texture(T,uv,-.6);vec3 r=c*m.a-.16*m.r*(c-vec3(.063,.086,.024));if(l>.3)r+=.34*l*m.g*(vec3(.925,.91,.667)-c);o=vec4(r,m.a);}';

  // one leaf, the same outline as in tools/oak-painter.js: red marks the shaded half, green the vein
  function sprite() {
    var c = document.createElement('canvas'), g = c.getContext('2d'), E = [[0, 0], [.10, .035], [.2, .15], [.29, .08], [.4, .25], [.5, .12], [.62, .30], [.72, .15], [.84, .22], [.94, .12], [1, 0]]; c.width = 128; c.height = 80;
    g.setTransform(120, 0, 0, 120, 4, 40); function side(up) { var a = up ? E : E.slice().reverse(), i, m = up ? -1 : 1; for (i = 1; i < a.length; i++) { var p = a[i - 1], n = a[i]; g.quadraticCurveTo(p[0] + (n[0] - p[0]) * (n[1] > p[1] ? .15 : .85), m * Math.max(p[1], n[1]), n[0], m * n[1]); } }
    g.beginPath(); g.moveTo(0, 0); side(true); side(false); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.moveTo(0, 0); side(true); g.fillStyle = '#f00'; g.fill();
    g.globalCompositeOperation = 'lighter'; g.fillStyle = '#0f0'; g.fillRect(.02, -.025, .88, .05); return c;
  }
  function start() { // -> true if this computer can draw it well
    cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); if (!gl) return false;
    prog = gl.createProgram(); [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(prog, h); });
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false; gl.useProgram(prog); ['S', 't', 'k', 'L', 'N'].forEach(function (n) { at[n] = gl.getUniformLocation(prog, n); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.533333, -.333333, .533333, -.333333, -.533333, .333333, .533333, .333333]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, false, 8, 0); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 8, 4); gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); cv.addEventListener('webglcontextlost', giveUp); return true;
  }
  function giveUp() { given = true; cancelAnimationFrame(frame); frame = 0; oak.classList.remove('breeze'); if (cv) cv.remove(); }
  function size() { var w = pic.clientWidth, h = pic.clientHeight, d = Math.min(sharp, window.devicePixelRatio || 1, Math.sqrt(4e6 / (w * h || 1))); w = Math.round(w * d); h = Math.round(h * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); }
  function load() { // the leaves of the tree that is on the page now: the wide one or the tall one for phones
    var want = narrow.matches ? 'tall' : 'wide'; if (shape === want) return Promise.resolve(); if (loading === want) return new Promise(function () {}); loading = want;
    return fetch(new URL('lisce' + (want === 'tall' ? '-uski' : '') + '.bin?v=' + cfg.v, img.currentSrc || img.src)).then(function (r) { if (!r.ok) throw new Error('lisce ' + r.status); return r.arrayBuffer(); }).then(function (b) {
      if (loading !== want) return new Promise(function () {}); loading = ''; gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); count = b.byteLength >> 3; shape = want; gl.uniform2f(at.S, cfg[want][0], cfg[want][1]); gl.uniform1f(at.L, cfg[want][2]); gl.uniform1f(at.N, count); });
  }
  function draw() { gl.uniform1f(at.t, clock); gl.uniform1f(at.k, strength); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); }
  function step(now) {
    frame = 0; if (given || !seen || document.hidden) { last = 0; return; }
    if (last && now - last < 30) { frame = requestAnimationFrame(step); return; } // about thirty pictures a second is plenty for something this slow
    var dt = last ? (now - last) / 1000 : 0; last = now; if (dt > .09) { if (++slow > 24) { if (sharp > 1) { sharp = 1; slow = 0; size(); } else return giveUp(); } } else if (slow) slow -= .25;
    dt = Math.min(dt, .1); clock += dt * .88; strength = Math.min(1, strength + dt / 2.6); draw(); frame = requestAnimationFrame(step);
  }
  function go() {
    if (given || !seen) return; if (!gl && !start()) return giveUp();
    load().then(function () { if (given) return; size(); draw(); if (!cv.parentNode) { pic.appendChild(cv); void cv.offsetWidth; } oak.classList.add('breeze'); if (!frame) { last = 0; frame = requestAnimationFrame(step); } }).catch(giveUp);
  }

  // first the tree grows, then the wind comes
  function ready() { new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; go(); }, { rootMargin: '80px' }).observe(oak); }
  if (oak.classList.contains('wait')) { var once = function (e) { if (e.target === oak && e.propertyName === '--grown') { oak.removeEventListener('transitionend', once); ready(); } }; oak.addEventListener('transitionend', once); } else ready();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });
  new ResizeObserver(function () { if (!gl || given || !cv.parentNode) return; if ((narrow.matches ? 'tall' : 'wide') !== shape) return go(); size(); draw(); }).observe(pic);
})();

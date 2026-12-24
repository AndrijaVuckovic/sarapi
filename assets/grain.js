/* End grain of oak, worked out on the graphics card: rings, pores, rays, bark. It knows nothing about people.
   Grain(rings) -> { paint(canvas, view) } or null where the browser can't; oak.js then paints a simpler wood.
   rings: { gens, n, at(g, i): radius of ring g at the i-th of n angles, splits: [angles where the bark is parted] } */
(function () {
'use strict';
/* the graphics card prepares the program in the background from the moment this file loads; Grain.ready() says when */
function start() {
var cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true });
if (!gl) return {};
var VS = '#version 300 es\nin vec2 q;void main(){gl_Position=vec4(q,0.,1.);}';
var FS = ['#version 300 es',
'precision highp float;precision highp int;',
'uniform sampler2D R;uniform int G,N,M;uniform float splits[16];uniform vec2 O,X,Y;uniform float H,px,turn;out vec4 o;',
'const float TAU=6.28318530718;',
'uniform sampler2D Z;float tab(int x,int y){return texelFetch(Z,ivec2((x^(y*157))&511,(y+(x>>9)*61)&511),0).r;}',          // chance is looked up in a table: worked out here, it would take the card seconds to prepare
'float h2(vec2 p){ivec2 i=ivec2(floor(p));return tab(i.x,i.y);}',
'float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(Z,(i+f*f*(3.-2.*f)+.5)/512.,0.).r;}',
'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s/.9375;}',
'float ring(int g,float t){int i=int(t);float f=t-float(i);return mix(texelFetch(R,ivec2(i%N,g),0).r,texelFetch(R,ivec2((i+1)%N,g),0).r,f);}',
'float drift(float y){return mod(y,7.)<.5?0.:(h2(vec2(y,21.))-.5)*.78;}',
'vec3 oak(float u){',                                   // from the dark heart to the pale sapwood
' vec3 c=mix(vec3(.170,.096,.057),vec3(.292,.176,.104),smoothstep(0.,4.,u));',
' c=mix(c,vec3(.482,.308,.180),smoothstep(3.5,8.,u));c=mix(c,vec3(.690,.478,.288),smoothstep(7.5,11.5,u));',
' c=mix(c,vec3(.835,.635,.415),smoothstep(11.,15.,u));return mix(c,vec3(.950,.815,.620),smoothstep(15.,17.2,u));}',
'void main(){',
' vec2 fc=vec2(gl_FragCoord.x,H-gl_FragCoord.y),p=O+X*fc.x+Y*fc.y;float r=length(p),a=atan(p.y,p.x);if(a<0.)a+=TAU;',
' float t=a/TAU*float(N),edge=ring(G,t),blot=fbm(p*.0105+3.),slow=fbm(p*.0042+40.);',
' float rr=r+(fbm(p*.021)-.5)*5.+(vn(p*.11)-.5)*.9,b=r-edge;',
' vec2 out1=vec2(cos(a+turn),sin(a+turn));float lit=dot(out1,normalize(vec2(-.55,-.83)));',
' float part=1e3;for(int i=0;i<M;i++){float d=abs(mod(a-splits[i]+TAU*.5,TAU)-TAU*.5)*r;part=min(part,d);}',
' if(b>0.){',                                           // bark
'  float s=a*500.,wob=fbm(vec2(s*.045,b*.05)),thick=15.+13.*fbm(vec2(s*.034,7.))+5.*vn(vec2(s*.11,3.))+1.6*vn(vec2(s*.5,9.)),open=2.2+b*.16+1.6*vn(vec2(b*.3,splits[0]*9.));',
'  float f1=abs(vn(vec2(s*.085+wob*2.4,b*.045+2.))*2.-1.),f2=abs(vn(vec2(s*.21+wob*3.,b*.11+8.))*2.-1.),d=b/thick;',
'  float fur=smoothstep(.02,.26,f1)*mix(.55,1.,smoothstep(.0,.22,f2));thick-=(1.-smoothstep(.0,.2,f1))*5.*d;',   // furrows bite into the rim
'  float al=(1.-smoothstep(-px,px,b-thick))*smoothstep(-px,px,part-open);if(al<=0.){o=vec4(0);return;}',
'  float fine=fbm(p*.34),lay=vn(vec2(s*.03,b*.55+wob*5.));',
'  vec3 c=mix(vec3(.185,.128,.092),vec3(.430,.335,.255),smoothstep(.25,.80,wob*.6+fine*.5));c*=.86+.24*lay;',
'  c*=mix(.30,1.,mix(1.,fur,smoothstep(.12,.42,d)));c=mix(vec3(.400,.232,.135)*(.70+.5*fine),c,smoothstep(.08,.26,d+(fine-.5)*.14));',
'  c*=mix(1.,.62,smoothstep(.80,1.,d))*(1.+.46*lit)*(.86+.3*blot);c*=smoothstep(0.,2.,b+.4)*.5+.5;',
'  o=vec4(c*al,al);return;}',
' int lo=0,hi=G;for(int i=0;i<5;i++){int m=(lo+hi)/2;if(m==lo)break;if(ring(m,t)<=rr)lo=m;else hi=m;}',
' float r0=lo==0?0.:ring(lo,t),r1=ring(lo+1,t),wide=max(r1-r0,1.),u=float(lo)+clamp((rr-r0)/wide,0.,1.);',
' float K=7.,q=u*K,yr=floor(q);if(q<yr+drift(yr))yr-=1.;else if(q>=yr+1.+drift(yr+1.))yr+=1.;',                   // the years within a generation, some wide, some narrow
' float from=yr+drift(yr),span=yr+1.+drift(yr+1.)-from,k=(q-from)/span,one=span*wide/K,in1=k*one;',                // how far into this year we are, how wide it is, and the same as a length
' float see=smoothstep(1.4,4.2,one/px),near=smoothstep(3.2,9.,one/px)*mix(.42,1.,smoothstep(.05,.19,px));',
' vec3 c=oak(u+(slow-.5)*2.6+(blot-.5)*1.2);',
' float strong=.55+.7*h2(vec2(yr,11.)),late=smoothstep(.22,.96,k)*(1.-smoothstep(.965,1.,k)*.7);',
' c*=1.+see*strong*(.095-.31*late);',
' c*=1.-.16*(vn(vec2(u*2.6,2.))-.42)*1.25;',
' float s=a*(yr*29./K+9.);',                       // pores: a row of open vessels where each year begins
' float soft=max(px,.10);for(int j=0;j<3;j++){float J=float(j);vec2 w=vec2(s/2.5+J*.47+h2(vec2(yr,4.+J))*9.+vn(vec2(s*.06,yr+J))*1.7,yr+J*300.),ci=floor(w);',
'  float big=(.58+.62*h2(ci+77.))*(1.-.2*J),at=.55+big+J*1.62+(h2(ci+31.)-.5)*.9;vec2 to=vec2((fract(w.x)-.5-(h2(ci+.5)-.5)*.5)*2.5,(in1-at)*(.92+.2*h2(ci+9.)));',
'  float hole=(1.-smoothstep(-soft,soft*.6,length(to)-big))*step(.16+.16*J,h2(ci+63.))*step(at+big*.6,max(one*(.46-.04*J),1.7-J*4.));c*=1.-near*hole*(.36+.20*h2(ci+5.));}',
' float flame=vn(vec2(s*.24,yr*3.+in1*.05));vec2 c2=vec2(s/.95,in1/.95+yr*7.),c3=floor(c2);',                         // the later wood: fine vessels in pale tongues
' float hs=(1.-smoothstep(.14,.34,length(fract(c2)-.5-(vec2(h2(c3),h2(c3+9.))-.5)*.5)))*step(1.02-.62*flame,h2(c3+21.))*smoothstep(.2,.4,k);c*=1.+smoothstep(5.,13.,one/px)*(.07*(flame-.45)*smoothstep(.2,.5,k)-hs*.17);',
' float oct=floor(log2(max(r,14.)/14.)),m=26.*exp2(oct),ra=a/TAU*m;',                                              // medullary rays: thin, pale, broken
' for(int i=0;i<2;i++){float z=ra*(i==0?1.:2.),zi=floor(z),w=abs(fract(z)-.5-(h2(vec2(zi,oct+float(i)*50.))-.5)*.8)*TAU/m/(i==0?1.:2.)*r,l=smoothstep(.46,.72,vn(vec2(zi*7.3+oct*31.,r*(i==0?.019:.034)+zi)));',
'  c=mix(c,c*1.32+.035,(1.-smoothstep(.22,.22+max(px,.6),w))*l*(i==0?.34:.17)*(.35+1.3*h2(vec2(zi,oct+7.)))*smoothstep(2.6,.8,px));}',
' c*=1.+(vn(vec2(ra*13.,r*.07))-.5)*.10*smoothstep(.55,.2,px)+(vn(p*2.7)-.5)*.07*smoothstep(.5,.2,px);',
' c*=.90+.20*blot;c=mix(c,c*vec3(.90,.86,.82),smoothstep(.52,.80,fbm(vec2(a*5.,r*.012)))*.7);c*=.965+.07*vn(p*vec2(.9,.9)+vec2(4.,9.));',
' float cut=dot(p,vec2(.83,.56)),arc=length(p-vec2(-1500.,900.));c*=1.+.022*sin(arc*.42+3.*vn(p*.01))*vn(vec2(arc*.05,cut*.004));',  // the saw that cut it
' float star=exp(-r*.055),sp=pow(abs(cos(a*2.5+vn(vec2(r*.06,2.))*2.2)),26.);c*=1.-star*sp*.55;c*=1.-.45*exp(-r*r/22.);',            // the pith
' c*=1.-.30*smoothstep(-5.,0.,b);c*=mix(.62,1.,smoothstep(1.,7.,part+max(-b-9.,0.)*.8));',
' c=pow(c*1.10,vec3(.94,.98,1.03));o=vec4(min(c,1.),1.);}'].join('\n');
function make(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
var pr = gl.createProgram(), fs = make(gl.FRAGMENT_SHADER, FS); gl.attachShader(pr, make(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, fs); gl.linkProgram(pr);
return { cv: cv, gl: gl, pr: pr, fs: fs, asks: gl.getExtension('KHR_parallel_shader_compile'), since: performance.now() };
}
var begun = start();
window.Grain = function (rings) {
var b = begun || start(), cv = b.cv, gl = b.gl, pr = b.pr, at = {}; begun = null; if (!gl) return null;
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('grain.js: ' + gl.getProgramInfoLog(pr) + gl.getShaderInfoLog(b.fs)); return null; }
gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
var q = gl.getAttribLocation(pr, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
['Z', 'G', 'N', 'M', 'splits', 'O', 'X', 'Y', 'H', 'px', 'turn'].forEach(function (n) { at[n] = gl.getUniformLocation(pr, n); });
var data = new Float32Array(rings.n * (rings.gens + 1)); for (var g = 0; g <= rings.gens; g++) for (var i = 0; i < rings.n; i++) data[g * rings.n + i] = rings.at(g, i);
gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, rings.n, rings.gens + 1, 0, gl.RED, gl.FLOAT, data);
gl.uniform1i(at.G, rings.gens); gl.uniform1i(at.N, rings.n); gl.uniform1i(at.M, rings.splits.length); gl.uniform1fv(at.splits, rings.splits.concat(new Array(16 - rings.splits.length).fill(0)));
var chance = new Uint8Array(512 * 512), x = 7; for (i = 0; i < chance.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; chance[i] = x >>> 16; }
gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 512, 0, gl.RED, gl.UNSIGNED_BYTE, chance); gl.uniform1i(at.Z, 1);
var most = gl.getParameter(gl.MAX_TEXTURE_SIZE), lost = false; cv.addEventListener('webglcontextlost', function () { lost = true; });
return {
  /* view: the trunk's centre on the canvas (x, y), its scale and its turn, all in the canvas's own pixels */
  paint: function (to, v) {
    if (lost || to.width > most || to.height > most) return false; if (cv.width !== to.width || cv.height !== to.height) { cv.width = to.width; cv.height = to.height; }
    var c = Math.cos(v.rot) / v.k, s = Math.sin(v.rot) / v.k;                  // canvas -> trunk
    gl.viewport(0, 0, to.width, to.height); gl.uniform2f(at.X, c, -s); gl.uniform2f(at.Y, s, c); gl.uniform2f(at.O, -c * v.x - s * v.y, s * v.x - c * v.y); gl.uniform1f(at.H, to.height); gl.uniform1f(at.px, 1 / v.k); gl.uniform1f(at.turn, v.turn == null ? v.rot : v.turn);
    gl.drawArrays(gl.TRIANGLES, 0, 3); var d = to.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, to.width, to.height); d.drawImage(cv, 0, 0); return !lost;
  }
};
};
Grain.ready = function () { return !begun || !begun.asks || begun.gl.getProgramParameter(begun.pr, begun.asks.COMPLETION_STATUS_KHR) || performance.now() - begun.since > 9000; };
})();

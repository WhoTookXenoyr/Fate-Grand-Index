/* A map that isn't flat: the inside of a well with nine layers, seen from within, with the places on its wall. In the game this
   one is built out of moving pieces, so there's no picture of it to load; this is our own drawing, after what the game's looks
   like: forest with lakes and mountains, a ring of water, silver trees, a sea, and a sun hanging in the middle. Every point of
   the picture is a look at the wall. The camera hangs closer to the wall below it, so the land curves up on both sides.

   mount(view, {stops: [{k, a: where on the wall, from below, d: how deep}], end: how deep it goes, shut: [how far each of the
   four underworlds is still sealed, 1 to 0], pad(): how much is covered at the bottom, seen(list): where every stop is now})
   -> the same handles as a flat map (map.js, pane), or null where the browser can't draw it. */
"use strict";
(() => {
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
// how far below the middle the camera hangs, and where each layer ends (the ninth goes on)
const LOW = .27, ENDS = [2.3, 2.78, 4.6, 5.6, 7.2, 7.8, 9.1, 9.7];
// the places of Nahui Mictlan by the game's number: how deep, in the layer they belong to, and on which side of the wall; and the sections that open the four sealed layers
const DEEP = {31102: [.5, .62], 31103: [.8, .5], 31104: [1.1, .35], 31105: [1.5, .08], 31106: [2.55, -.3], 31107: [2.98, -.66], 31109: [3.35, .16], 31116: [3.62, -.95], 31111: [3.9, -.62], 31108: [4.25, -.16], 31112: [5.1, .1], 31113: [6, .55], 31114: [6.65, .95], 31117: [7.5, -.05], 31118: [8.35, -.12], 31119: [8.6, .3], 31122: [8.95, .2], 31125: [9.4, -.15], 31126: [10.3, .05], 31150: [10.7, .02], 31173: [11.6, .3]}, SEALS = [3001303, 3001309, 3001315, 3001320];
const FS = `#version 300 es
precision highp float;precision highp sampler2D;uniform vec2 size,mid;uniform float foc,cam,roll,t;uniform vec4 shut,B,E;uniform sampler2D N,T,M;out vec4 o;
const float TAU=6.2831853,C=${LOW};
vec2 gx,gy; // how much wall one point of the screen covers, so the pictures stay calm far away
vec4 tx(sampler2D s,vec2 w,vec2 k){k.x/=TAU;return textureGrad(s,w*k,gx*k,gy*k);}
// the same without care for the slant: quick, and good enough for soft or raised things
float mip;vec4 tl(sampler2D s,vec2 w,vec2 k){k.x/=TAU;return textureLod(s,w*k,mip+log2(k.y));}
float hit(vec2 u,float R){float A=dot(u,u)+1e-7,b=C*u.y;return(-b+sqrt(b*b+A*(R*R-C*C)))/A;}
int layer(float D){return int(dot(step(B,vec4(D)),vec4(1.))+dot(step(E,vec4(D)),vec4(1.))+.5);}
float ends(int i){return i<4?B[i]:E[i-4];}
// mountains stand in chains, and only where there's land
float chain(vec2 w){return smoothstep(.63,.76,tl(N,w+vec2(.7,.1),vec2(4.,1.25)).r);}
float rocky(float D){return smoothstep(.04,.16,max(max(B.x-D,min(D-B.y,B.z-D)),max(min(D-E.y,E.z-D),D-E.w)));}
float high(vec2 w){float c=chain(w)*rocky(w.y);return c<.01?0.:tl(M,w,vec2(11.,1.75)).g*c;}
float puff(vec2 w,float k){w.x+=w.y*.35;vec4 a=tl(N,w,vec2(2.,.85)),b=tl(N,w+a.r*.12,vec2(6.,2.1)),c=tl(N,w+b.g*.05,vec2(19.,5.));return smoothstep(.50+k,.92+k*.5,a.b*.66+b.b*.36+(c.r-.5)*.26);}
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-mid,u=q/foc,O=vec2(0.,C);float s=hit(u,1.),S=s;vec2 p=O+u*s;float g=max(dot(p,u),.012);
  gx=vec2(s/foc,0.);gy=vec2(0.,s/foc/max(g,.05));mip=log2(256.*sqrt(gx.x*gy.y));vec2 w=vec2(atan(p.x,p.y)+roll,cam+s);
  // walk along the last bit of the look, to see what stands in front of the wall
  float rise=0.;if(s<8.){const float TOP=.06;float len=min(TOP/g,1.2),x=s-len,st=len/12.,was=1.;
    for(int k=0;k<12;k++){x+=st;vec2 P=O+u*x;float up=1.-length(P),h=high(vec2(atan(P.x,P.y)+roll,cam+x))*TOP;if(h>up){float e=up-h,f=was/(was-e);x-=st*(1.-f);s=x;break;}was=up-h;}
    p=O+u*s;w=vec2(atan(p.x,p.y)+roll,cam+s);rise=high(w);}
  vec4 n1=tx(N,w,vec2(3.,.50)),n2=tx(N,w,vec2(8.,1.9)),n3=tx(N,w,vec2(34.,6.2));
  // the borders between the layers aren't quite straight
  float D=w.y+(n1.r-.5)*.07+(n2.g-.5)*.035;int L=layer(D);float top=L==0?9.:D-ends(L-1),end=L==8?9.:ends(L)-D;
  // a roof of trees; the near ones stand up a little
  vec4 c0=tx(T,w,vec2(14.,2.23)),c1=tx(T,w-vec2(0.,(c0.g-.4)*.016/max(g,.2)),vec2(14.,2.23)),c2=tx(T,w.yx*vec2(TAU*.2,.2)+w*.3,vec2(TAU*4.7,4.7));
  float leaf=mix(c1.r,c2.r,.22),big=n1.r*.6+n2.r*.4;
  vec3 col;
  float lakes=n1.b+(n2.r-.5)*.16+(n3.r-.5)*.025,shore=L==6?.755:L==8?.775:.715,open=smoothstep(.10,.22,min(top,end));
  float lake=smoothstep(shore,shore+.006+s*.002,lakes)*open,bank=smoothstep(shore-.035,shore,lakes)*open;
  float bend=abs(n1.a-.5+(n2.g-.5)*.05),river=smoothstep(.011+s*.0012,.005,bend)*open*smoothstep(.36,.46,n1.g+n2.a*.1);
  float plain=smoothstep(.625,.64,n2.a*.55+n1.g*.45+(n3.g-.5)*.10);
  vec3 dark=vec3(.040,.135,.090),midc=vec3(.135,.370,.200),hi=vec3(.38,.60,.29),grass=vec3(.47,.60,.29),wet=vec3(.27,.66,.83),stone=vec3(.70,.61,.57),deep=vec3(.20,.155,.18);
  if(L==2){float lime=smoothstep(.62,.20,end+(n2.r-.5)*.25);midc=mix(midc,vec3(.30,.54,.20),lime);hi=mix(hi,vec3(.62,.82,.40),lime);dark=mix(dark,vec3(.13,.33,.14),lime);plain=max(plain,lime*smoothstep(.40,.50,n2.r));grass=mix(grass,vec3(.56,.80,.42),lime);}
  if(L==6){dark=vec3(.035,.045,.12);midc=vec3(.13,.17,.33);hi=vec3(.52,.58,.78);grass=vec3(.40,.42,.62);wet=vec3(.70,.78,.98);stone=vec3(.60,.60,.74);deep=vec3(.10,.10,.20);}
  if(L==8){float neb=smoothstep(.42,.70,n1.b*.6+n2.r*.4),pink=smoothstep(.55,.80,n1.g);dark=vec3(.020,.022,.085);midc=mix(vec3(.05,.07,.30),vec3(.09,.36,.52),neb);hi=mix(vec3(.16,.20,.62),vec3(.36,.84,.84),neb);midc=mix(midc,vec3(.42,.16,.40),pink*.8);hi=mix(hi,vec3(.92,.48,.68),pink*.8);grass=midc*1.4;wet=mix(vec3(.26,.62,.72),vec3(.80,.50,.72),pink*.7);stone=vec3(.34,.24,.52);deep=vec3(.07,.03,.14);}
  vec3 wood=mix(dark,midc,smoothstep(.05,.62,leaf));wood=mix(wood,hi,smoothstep(.55,1.,leaf)*(.45+.5*c1.b));wood*=.72+.62*big;wood=mix(wood,wood*vec3(1.22,1.10,.80),(c1.b-.4)*.5);
  vec3 field=grass*(.72+.36*n3.r+.16*n2.g);field=mix(field,wood,smoothstep(.70,.86,c1.g*n3.b+c1.g*.35)*.8);
  col=mix(wood,field,plain*.88);
  // rock, lit from the depths where the sun hangs
  vec4 rk=tx(M,w,vec2(11.,1.75));float cr=n3.g*.5+tx(N,w,vec2(90.,15.)).g*.5;vec3 rock=mix(deep,stone,smoothstep(.14,.86,rk.r+(cr-.5)*.62));rock+=vec3(.16)*smoothstep(.72,.95,rk.g+(cr-.5)*.4);rock*=.80+.35*rk.b;
  float foot=smoothstep(.05,.17,rise);col*=1.-.45*smoothstep(0.,.06,rise)*(1.-foot);col=mix(col,rock,foot);lake*=1.-foot;river*=1.-foot;bank*=1.-foot;
  // water: a dark bank, a bright edge, and light on its ripples
  float rip=n3.a*.6+n2.g*.4;vec3 sea=wet*(.80+.30*rip)+vec3(.55)*smoothstep(.80,.95,n3.g)*.35;col=mix(col,col*.55,bank);col=mix(col,mix(sea,vec3(.80,.96,.98),smoothstep(shore+.022,shore+.004,lakes)*.55),lake);col=mix(col,wet*.80,river*.8);
  float foam=0.,sh=0.;if(L==1||L==3||L==4||L==5||L==7){vec3 land=col,flat0;sh=L==1?shut.x:L==3?shut.y:L==5?shut.z:L==7?shut.w:0.;float soft=n1.r*.5+n2.r*.35+n3.r*.15;
    if(L==1){vec4 a=tx(N,w+vec2(0.,(n2.r-.5)*.05),vec2(4.,7.)),b=tx(N,w+vec2(.4,(n2.a-.5)*.06),vec2(7.,11.));float br=max(smoothstep(.040,.008,abs(a.r-.5)),smoothstep(.034,.006,abs(b.b-.5))*.9);br=max(br,smoothstep(.030,.006,abs(a.b-.46))*.8)*(.55+.6*n3.r);
      land=mix(vec3(.10,.42,.54),vec3(.30,.74,.82),a.r*.6+n3.r*.4);land=mix(land,vec3(.88,1.,1.),clamp(br,0.,1.)*.92);foam=smoothstep(.060,.018,min(top,end)+(n3.r-.5)*.03);land=mix(land,vec3(.82,.98,1.),foam*.85);flat0=vec3(.42,.105,.095)*(.82+.36*soft);}
    if(L==3){float tr=smoothstep(.12,.95,leaf);land=mix(vec3(.20,.32,.36),vec3(.74,.87,.88),tr)*(.78+.56*big);land=mix(land,vec3(.97,1.,1.),smoothstep(.50,.92,leaf)*(.25+.75*c1.b)*.85);land=mix(land,vec3(.52,.76,.82),lake);flat0=vec3(.70,.86,.86)*(.80+.34*soft);}
    if(L==4){float wv=n3.g*.55+tx(N,w+n2.r*.04,vec2(26.,11.)).g*.45;land=mix(vec3(.07,.24,.46),vec3(.20,.50,.74),n1.r*.5+n2.r*.5)*(.82+.34*wv);land+=vec3(.55,.68,.72)*smoothstep(.76,.96,wv)*.5;float isl=smoothstep(.655,.665,n2.b*.6+n1.g*.4+(n3.r-.5)*.05);land=mix(land,vec3(.55,.85,.86),smoothstep(.635,.655,n2.b*.6+n1.g*.4)*.5);land=mix(land,wood,isl);flat0=land;}
    if(L==5){vec4 a=tx(N,w+n2.r*.05,vec2(7.,6.));a.g=smoothstep(.034,.006,abs(a.r-.5));land=mix(vec3(.05,.30,.27),vec3(.30,.70,.58),a.r*.55+n3.r*.45);land=mix(land,vec3(.80,.98,.88),a.g*.8);flat0=vec3(.15,.43,.39)*(.82+.36*soft);}
    if(L==7){vec4 a=tx(N,w+n2.r*.06,vec2(6.,3.4));float vein=(smoothstep(.030,.004,abs(a.r-.5))+smoothstep(.024,.003,abs(a.b-.47))*.8)*smoothstep(.35,.65,n1.g);land=mix(vec3(.035,.035,.05),vec3(.22,.21,.27),rk.r*.6+n3.g*.4);land+=(vec3(1.,.52,.14)*vein+vec3(.45,.12,.03)*smoothstep(.10,.0,abs(a.r-.5))*smoothstep(.35,.65,n1.g)*.5);flat0=vec3(.055,.055,.075)*(.75+.5*soft);}
    col=mix(land,flat0,sh);}
  // every layer begins under the edge of the one above
  col*=mix(.42+.58*smoothstep(-.004,.075,top),1.,foam*(1.-sh)*.8);col*=1.-.30*smoothstep(.030,.0,end);
  // clouds hang in the air between you and the wall, and lay their shade on it
  float sky=L==0||L==2?1.:L==3?.55:L==4?.7:L==6?.5:.12;sky*=smoothstep(.0,.35,s);
  if(sky>.01){float v=t*.006;col*=1.-.34*puff(w+vec2(v-.05,.10),.02)*sky*smoothstep(.2,.8,s);
    for(int k=0;k<2;k++){float R=k==0?.92:.82,x=hit(u,R);vec2 P=O+u*x,W=vec2(atan(P.x,P.y)+roll+v*(k==0?1.:1.7)+float(k)*1.9,cam+x+float(k)*2.3);float d=puff(W,k==0?.0:.07)*sky*smoothstep(.15,.6,x);
      float sun=clamp((d-puff(W+vec2(-.03,.06),k==0?.0:.07))*1.6+.5,0.,1.);col=mix(col,mix(vec3(.60,.70,.72),vec3(.97,1.,1.),sun*.6+.4*d),d*(k==0?.86:.70));}}
  // the air gets thicker with the distance
  float far=1.-exp(-max(0.,S-1.7)*.17),low=smoothstep(7.2,9.6,cam+min(S,2.)*.4);vec3 air=mix(vec3(.23,.53,.50),vec3(.07,.07,.24),low);col=mix(col,air,far*.93);
  // the sun hangs in the middle of the well, until you're below it
  float sz=max(5.9-cam,2.6),sv=1.-smoothstep(5.2,6.6,cam);vec2 sp=(q-vec2(0.,-C*foc/sz))/foc;float sd=length(sp)*sz;col=mix(col,vec3(1.),smoothstep(.175,.160,sd)*sv);col+=vec3(.80,1.,.96)*(exp(-sd*sd*9.)*.34+exp(-sd*2.2)*.16)*sv;
  col=mix(col,col*col*(3.-2.*col),.32);vec2 e=gl_FragCoord.xy/size-.5;col*=1.-dot(e,e)*.45;o=vec4(col,1.);
}`;
/* two small pictures that fit onto themselves on every side: a roof of trees from above, and mountains. Red is how much light
   falls on it, green how high it is, blue a number of its own for every tree or mountain. */
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tile(S, n, one) {
  const d = new Uint8Array(S * S * 4), rnd = dice(n * 977 + 3), seeds = Array.from({length: n * n}, () => [rnd(), rnd(), rnd(), rnd(), rnd()]), h = new Float32Array(S * S), id = new Float32Array(S * S), g = noise();
  const at = (x, y) => g[((y & 255) * 256 + (x & 255)) * 4 + 1] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / S * n, Y = y / S * n, cx = X | 0, cy = Y | 0; let best = 0, who = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = seeds[((cy + j + n) % n) * n + (cx + i + n) % n], v = one(X - cx - i - .5 - (q[0] - .5) * .8, Y - cy - j - .5 - (q[1] - .5) * .8, q); if (v > best) { best = v; who = q[4]; } }
    h[y * S + x] = best; id[y * S + x] = who;
  }
  return {S: S, h: h, id: id, at: at, d: d};
}
function lit({S, h, id, at, d}, steep, rough, base) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, v = h[i], dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], l = (dx * .62 - dy * .78) * steep, k = Math.sqrt(1 + (dx * dx + dy * dy) * steep * steep), r = (at(x, y) - .5) * rough;
    d[i * 4] = 255 * Math.min(1, Math.max(0, base(v) + l / k * .5 + r)); d[i * 4 + 1] = 255 * Math.min(1, v); d[i * 4 + 2] = 255 * id[i]; d[i * 4 + 3] = 255; }
  return d;
}
const trees = (S) => lit(tile(S, 34, (x, y, q) => { if (x * x + y * y > .87) return 0; const a = Math.atan2(y, x), r = (.50 + q[2] * .30) * (1 + .10 * Math.sin(a * 5 + q[3] * 9) + .06 * Math.sin(a * 9 + q[0] * 9)), k = 1 - (x * x + y * y) / (r * r); return k > 0 ? Math.sqrt(k) * (.55 + q[3] * .45) : 0; }), S / 34 * .55, .22, (v) => .12 + v * .50);
const peaks = (S) => { const g = noise(), n = (x, y) => g[(((y * 41 + 900 | 0) & 255) * 256 + ((x * 41 + 900 | 0) & 255)) * 4 + 1] / 255;
  return lit(tile(S, 8, (x, y, q) => { if (x * x + y * y > 1.31) return 0; const a = Math.atan2(y, x), l = Math.hypot(x, y), e = n(x + q[0] * 6, y + q[1] * 6), r = (.52 + q[2] * .36) * (1 + .20 * Math.sin(a * 3 + q[3] * 9 + l * 2) + .10 * Math.sin(a * 5 + q[0] * 9 - l * 4)), k = 1 - l / r; return k > 0 ? Math.pow(k, .9) * (.60 + q[3] * .40) * (.80 + .36 * e) : 0; }), S / 8 * .62, .20, (v) => .34 + v * .30); };
// clouds of noise in the four colours of one picture that fits onto itself on every side
let grain = null;
function noise(S = 256) {
  if (grain) return grain; const d = grain = new Uint8Array(S * S * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lay = (from, n, ridge) => { const v = new Float32Array(S * S); let amp = 1, sum = 0;
    for (let o = 0, p = from; o < n && p <= S / 2; o++, p *= 2, amp *= .52) { const g = Float32Array.from({length: p * p}, rnd), st = S / p; sum += amp;
      for (let y = 0; y < S; y++) { const fy = y / st, y0 = fy | 0, y1 = (y0 + 1) % p; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty); for (let x = 0; x < S; x++) { const fx = x / st, x0 = fx | 0, x1 = (x0 + 1) % p; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx); const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], e = g[y1 * p + x1], q = a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty; v[y * S + x] += amp * (ridge ? 1 - Math.abs(q * 2 - 1) : q); } } }
    let lo = 1e9, hi = -1e9; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } for (let i = 0; i < v.length; i++) v[i] = (v[i] - lo) / (hi - lo); return v; };
  [lay(4, 6), lay(8, 5), lay(4, 6), lay(3, 4)].forEach((v, k) => { for (let i = 0; i < v.length; i++) d[i * 4 + k] = v[i] * 255; }); return d;
}

let paint = null;
function mount(view, o) {
  const cv = document.createElement("canvas"); cv.className = "wl"; let gl = null; try { gl = cv.getContext("webgl2", {antialias: false, alpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !window.FGL_SOFT}); } catch (e) { /* none */ } if (!gl) return null;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); return x; }, pr = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); const fs = sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs)); return null; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const lp = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n), u = Object.fromEntries(["size", "mid", "foc", "cam", "roll", "t", "B", "E", "shut", "N", "T", "M"].map((n) => [n, U(n)]));
  const tex = (unit, S, d) => { gl.activeTexture(gl.TEXTURE0 + unit); const X = gl.TEXTURE_2D; gl.bindTexture(X, gl.createTexture()); gl.texImage2D(X, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(X, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(X); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x && !window.FGL_SOFT) gl.texParameterf(X, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  paint = paint || [noise(), trees(512), peaks(512)]; tex(0, 256, paint[0]); tex(1, 512, paint[1]); tex(2, 512, paint[2]);
  view.prepend(cv); const over = document.createElement("canvas"); over.className = "wl way"; cv.after(over); const pen = over.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, BASE = o.end + .6;
  let W = 0, H = 0, z = 0, roll = 0, shut = o.shut, fly = 0, beat = 0, moved = 0, shown = true, last = 0, gone = false, sharp = window.FGL_SOFT || 1, slow = 0, tick = 0;
  // the middle of the well on the screen, and how far the camera stays from a place so that it stands well above the bar
  const lens = () => ({x: W / 2, y: H * .17, f: Math.min(H * .86, W * 1.05)}), NEAR = () => { const l = lens(); return l.f * (1 - LOW) / ((H - o.pad()) * .72 - l.y); };
  const spot = (a, d, l) => { const x = d - z; if (x < .12) return null; const b = a - roll; return [l.x + Math.sin(b) * l.f / x, l.y + (Math.cos(b) - LOW) * l.f / x, x]; };
  function put() {
    if (!W || gone) return; const l = lens(), k = cv.width / W, s = (n, ...v) => gl["uniform" + v.length + "f"](u[n], ...v);
    s("size", cv.width, cv.height); s("mid", l.x * k, l.y * k); s("foc", l.f * k); s("cam", z); s("roll", roll); s("t", still ? 0 : performance.now() / 1000); s("shut", ...shut); s("B", ...ENDS.slice(0, 4)); s("E", ...ENDS.slice(4)); gl.uniform1i(u.N, 0); gl.uniform1i(u.T, 1); gl.uniform1i(u.M, 2); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the way from stop to stop, as dots along the wall
    const g = over.width / W; pen.setTransform(g, 0, 0, g, 0, 0); pen.clearRect(0, 0, W, H);
    for (const [p, q] of o.way) { const n = Math.max(6, Math.round(Math.hypot((q.a - p.a) * 1.1, q.d - p.d) * 13)); for (let i = 1; i < n; i++) { const e = i / n, b = spot(p.a + (q.a - p.a) * e, p.d + (q.d - p.d) * e, l); if (!b || b[2] > 11) continue; const r = Math.min(4.6, Math.max(1.1, 5.4 / b[2])); pen.globalAlpha = Math.min(1, (b[2] - .16) * 4) * Math.min(1, 2.2 - b[2] / 5); for (const [c, m] of [["#120d04", 1.5], ["#fff3cf", 1]]) { pen.fillStyle = c; pen.beginPath(); pen.arc(b[0], b[1], r * m, 0, 7); pen.fill(); } } }
    pen.globalAlpha = 1; const n = NEAR(); o.seen(o.stops.map((p) => { const b = spot(p.a, p.d, l), v = b && b[2] / n; return b && {k: p.k, x: b[0], y: b[1], s: Math.min(1.4, 1.12 / v), o: Math.min(1, Math.max(0, (v - .28) * 5)) * Math.min(1, Math.max(0, 3.2 - v / 2.4)), z: Math.round(1000 - b[2] * 50)}; }));
  }
  const clamp = () => { z = Math.min(BASE - NEAR(), Math.max(-NEAR() - .5, z)); }, now = () => { clamp(); put(); };
  const fit = () => { if (!view.clientWidth) return; W = view.clientWidth; H = view.clientHeight; const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * sharp; cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = Math.min(2, devicePixelRatio || 1); over.width = W * g; over.height = H * g; now(); };
  const near = (a) => { const T = Math.PI * 2; return roll + ((a - roll) % T + T * 1.5) % T - Math.PI; };
  // the camera sinks, turns, or rises to a place; at once for whoever wants less motion
  const go = (a, d) => { cancelAnimationFrame(fly); roll = near(a); z = d - NEAR(); now(); };
  const glide = (a, d, ms = 1250, seal = shut) => {
    cancelAnimationFrame(fly); const t0 = performance.now(), z0 = z, r0 = roll, r1 = near(a), z1 = Math.min(BASE - NEAR(), d - NEAR()), m0 = shut; ms = still ? 0 : ms;
    const step = (n) => { const k = ms ? Math.min(1, (n - t0) / ms) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; z = z0 + (z1 - z0) * e; roll = r0 + (r1 - r0) * e; shut = m0.map((v, i) => v + (seal[i] - v) * e); put(); if (k < 1 && !gone) fly = requestAnimationFrame(step); }; step(t0 + (ms ? 1 : 0));
  };
  const zoom = (k) => glide(roll, z + NEAR() + (k > 1 ? .9 : -.9) * Math.abs(Math.log(k)) / .4, 420);
  const on = new Map();
  view.onpointerdown = (e) => { if (e.button) return; cancelAnimationFrame(fly); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; };
  view.onpointermove = (e) => {
    const was = on.get(e.pointerId); if (!was) return; if (!e.buttons) return on.delete(e.pointerId); const n = [e.clientX, e.clientY], dx = n[0] - was[0], dy = n[1] - was[1];
    moved += Math.hypot(dx, dy); if (moved > 6 && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId); on.set(e.pointerId, n);
    if (on.size === 2) { const q = [...on].find(([k]) => k !== e.pointerId)[1], f = (p) => Math.hypot(p[0] - q[0], p[1] - q[1]); z += (f(n) - f(was)) * .012; } else { roll -= dx / (H * .5); z += dy / H * 2.6; } now();
  };
  view.onpointerup = view.onpointercancel = (e) => { on.delete(e.pointerId); };
  view.onwheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); cancelAnimationFrame(fly); z -= e.deltaY * .004; now(); };
  view.onkeydown = (e) => { const s = {ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .35], ArrowDown: [0, -.35]}[e.key]; if (s) { e.preventDefault(); roll += s[0]; z += s[1]; now(); } else if (e.key === "+" || e.key === "=") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); };
  view.onscroll = () => { view.scrollLeft = view.scrollTop = 0; };
  // the clouds keep drifting, about twenty times a second, only while you can see them
  const loop = (n) => {
    if (!view.isConnected || !cv.isConnected) return end(); beat = requestAnimationFrame(loop); if (!shown || document.hidden) { last = tick = 0; return; }
    // a machine that can't keep up gets a softer picture
    slow = tick && n - tick > 45 ? slow + 1 : Math.max(0, slow - .15); tick = n; if (slow > 9 && sharp > .3) { sharp *= .72; slow = 0; return fit(); } if (n - last >= 48) { last = n; put(); }
  };
  const eyes = new IntersectionObserver((l) => { shown = l[l.length - 1].isIntersecting; }); eyes.observe(view); const wide = new ResizeObserver(() => { if (view.isConnected) fit(); }); wide.observe(view);
  function end() { if (gone) return; gone = true; cancelAnimationFrame(beat); cancelAnimationFrame(fly); eyes.disconnect(); wide.disconnect(); cv.remove(); over.remove(); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!gone) { end(); if (o.lost) o.lost(); } });
  fit(); if (!still) beat = requestAnimationFrame(loop);
  return {fit: fit, go: go, glide: glide, zoom: zoom, all: () => glide(0, Math.min(1.5, ...o.stops.map((p) => p.d)) - .1, 1500), dragged: () => moved > 6, end: end, look: () => ({z: z, roll: roll, shut: shut})};
}
window.FGL_WELL = {mount: mount, noise: noise, deep: DEEP, seals: SEALS};
})();

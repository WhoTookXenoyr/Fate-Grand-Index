/* A map that isn't flat: the inside of a well with nine layers, seen from within, with the places on its wall. In the game this
   one is built out of moving pieces, so there's no picture of it to load; this is our own drawing. Every point of the picture is
   a look at the wall: how far down it is follows from how close it lies to the middle. Land, rivers and clouds come from noise.

   mount(view, {stops: [{k, a: where on the wall, from below, d: how deep}], reach: how deep the mist starts, end: how deep it goes,
   pad(): how much is covered at the bottom, seen(list): where every stop is now, light(): a light page}) -> the same handles as a flat map
   (map.js, pane), or null where the browser can't draw it. */
"use strict";
(() => {
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;uniform vec2 size,mid;uniform float foc,cam,roll,t,reach,thick,first;uniform sampler2D N,P;uniform vec3 mistA,mistB;out vec4 o;
const float TAU=6.2831853;
// the noise at a place on the wall; how fast the wall runs by on the screen is known, so it stays calm far away
vec4 at(float a,float d,vec2 k,float r,float f){return textureGrad(N,vec2(a/TAU*k.x,d*k.y),vec2(k.x/TAU/r,0.),vec2(0.,f/(r*r)*k.y));}
float row(float i){return (clamp(i,0.,8.)+.5)/9.;}
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-mid;float r=max(length(q),size.y*.006),a=atan(q.x,q.y)+roll,d=foc/r;
  float D=cam+d;vec4 n=at(a,D,vec2(3.,.44),r,foc);
  D-=(n.r-.5)*.34*min(1.,d);n=at(a,D,vec2(3.,.44),r,foc);vec4 m=at(a,D,vec2(13.,1.9),r,foc),up=at(a+.012,D-.035,vec2(3.,.44),r,foc),um=at(a+.006,D-.012,vec2(13.,1.9),r,foc);
  float jag=(n.g-.5)*1.1+(m.r-.5)*.35,L=(D+first*thick)/thick+jag*.42,i=floor(L),h=n.r*.66+m.g*.34;
  vec3 c=texture(P,vec2(clamp(h*1.25-.12,.02,.95),row(i))).rgb;float edge=fract(L);
  c*=.62+.38*smoothstep(0.,.10,edge);c=mix(c,c*1.25,smoothstep(.93,1.,edge)*.6);
  // light falls in from the top left, the high parts throw their shade away from it
  float lit=(n.r-up.r)*4.2+(m.g-um.g)*2.1;c*=clamp(1.+lit,.42,1.75);
  float river=smoothstep(.045,.012,abs(n.a-.5))*smoothstep(.40,.52,n.g);c=mix(c,texture(P,vec2(.995,row(i))).rgb*(1.+lit*.3),river*.85);
  // clouds hang in the air between you and the wall, in two layers that slide past each other
  for(int k=0;k<2;k++){float R=k==0?.90:.76,x=foc*R/r,E=cam+x;vec4 w=at(a+t*(k==0?.0065:.011)+float(k)*1.7,E+float(k)*3.1,vec2(3.,.42),r,foc*R),v=at(a-t*.004,E,vec2(9.,1.1),r,foc*R);
    float s=smoothstep(.60,.88,w.b*.80+v.b*.28)*smoothstep(.35,1.1,x)*(k==0?.85:.6);c=mix(c,vec3(.93,.97,.98)*(.86+.2*v.r),s);}
  // the air gets thicker with the distance, and there's a light at the very bottom
  float far=1.-exp(-max(0.,d-1.1)*.21);c=mix(c,mix(vec3(.16,.45,.47),vec3(.42,.74,.74),smoothstep(4.,16.,d)),far*.94);
  vec2 s0=(gl_FragCoord.xy*vec2(1.,-1.)+vec2(0.,size.y)-mid)/size.y+vec2(0.,.020);c+=vec3(.9,1.,.98)*(exp(-dot(s0,s0)*5200.)*1.1+exp(-dot(s0,s0)*420.)*.28);
  // what you haven't reached lies under the mist
  float cl=at(a+t*.008,D,vec2(4.,.55),r,foc).b*.65+at(a-t*.012,D*1.1,vec2(9.,1.4),r,foc).b*.35;cl=mix(cl,.5,smoothstep(2.,7.,d));float mist=smoothstep(-.35,.75,D-reach+(cl-.5)*1.5);
  vec3 fog=mix(mistA,mistB,smoothstep(.25,.8,cl));c=mix(c,fog,mist*.985);
  vec2 e=gl_FragCoord.xy/size-.5;c*=1.-dot(e,e)*.62;o=vec4(c,1.);
}`;
// low, middle, high and water of the nine layers, from the top down
const LAYERS = ["10281c 1f4a2e 57824a 4fb4d6", "1b2f16 5c6a1f d2ab3c 5fc0c9", "241a12 6b5634 b79c62 6fa9b8", "3a0f12 7a1c1f a9432f d86b4b", "7ba6ad bcd9d6 f4fbf8 5a93b8", "0f1020 2b2946 6c6391 8e7bd6", "35090d 6e1217 b23a2a f0a34e", "06202f 0f4a68 2f8fa9 9fe6ea", "0d3a3c 2b8280 a4e0d2 f0fff8"].map((l) => l.split(" ").map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))));
function palette() {
  const d = new Uint8Array(64 * 9 * 4); LAYERS.forEach(([lo, md, hi, wa], y) => { for (let x = 0; x < 64; x++) { const k = x / 60, a = k < .5 ? lo : md, b = k < .5 ? md : hi, f = k < .5 ? k * 2 : k * 2 - 1; for (let i = 0; i < 3; i++) d[(y * 64 + x) * 4 + i] = x > 61 ? wa[i] : a[i] + (b[i] - a[i]) * Math.min(1, f); d[(y * 64 + x) * 4 + 3] = 255; } }); return d;
}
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

function mount(view, o) {
  const cv = document.createElement("canvas"); cv.className = "wl"; let gl = null; try { gl = cv.getContext("webgl2", {antialias: false, alpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !window.FGL_SOFT}); } catch (e) { /* none */ } if (!gl) return null;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); return x; }, pr = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); const fs = sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs)); return null; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const lp = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n), u = Object.fromEntries(["size", "mid", "foc", "cam", "roll", "t", "reach", "thick", "first", "N", "P", "mistA", "mistB"].map((n) => [n, U(n)]));
  const tex = (unit, w, h, d, wrap) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); const S = gl.TEXTURE_2D; gl.texParameteri(S, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(S, gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(S, gl.TEXTURE_MAG_FILTER, wrap ? gl.LINEAR : gl.NEAREST); gl.texParameteri(S, gl.TEXTURE_MIN_FILTER, wrap ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST); if (wrap) { gl.generateMipmap(S); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(S, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); } };
  tex(0, 256, 256, noise(), true); tex(1, 64, 9, palette(), false);
  view.prepend(cv); const over = document.createElement("canvas"); over.className = "wl way"; cv.after(over); const pen = over.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, NEAR = 1.12, DEEP = o.end + .6;
  let W = 0, H = 0, z = 0, roll = 0, reach = o.reach, fly = 0, beat = 0, moved = 0, shown = true, last = 0, gone = false, sharp = 1, slow = 0;
  const lens = () => { const h = H - o.pad(); return {x: W / 2, y: h * .17, f: h * .52 * NEAR}; };
  const spot = (a, d, l) => { const x = d - z; if (x < .16) return null; const r = l.f / x, b = a - roll; return [l.x + Math.sin(b) * r, l.y + Math.cos(b) * r, x]; };
  function put() {
    if (!W || gone) return; const l = lens(), k = cv.width / W, s = (n, ...v) => gl["uniform" + v.length + "f"](u[n], ...v), mist = o.light() ? [[.80, .83, .86], [.96, .97, .98]] : [[.045, .06, .085], [.20, .25, .31]];
    s("size", cv.width, cv.height); s("mid", l.x * k, l.y * k); s("foc", l.f * k); s("cam", z); s("roll", roll); s("t", still ? 0 : performance.now() / 1000); s("reach", reach); s("thick", Math.max(1.5, (o.end + 1.5) / 7)); s("first", o.first || 0); s("mistA", ...mist[0]); s("mistB", ...mist[1]); gl.uniform1i(u.N, 0); gl.uniform1i(u.P, 1); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the way from stop to stop, as dots along the wall
    const g = over.width / W; pen.setTransform(g, 0, 0, g, 0, 0); pen.clearRect(0, 0, W, H); pen.fillStyle = "#fff3cf"; pen.shadowColor = "#000a"; pen.shadowBlur = 3;
    for (const [p, q] of o.way) { const n = Math.max(6, Math.round(Math.hypot((q.a - p.a) * 1.1, q.d - p.d) * 15)); for (let i = 1; i < n; i++) { const e = i / n, b = spot(p.a + (q.a - p.a) * e, p.d + (q.d - p.d) * e, l); if (!b || b[2] > 7) continue; const r = Math.min(4.2, 2.9 / b[2]); pen.globalAlpha = Math.min(1, (b[2] - .16) * 4) * Math.max(0, 1 - b[2] / 6.5); pen.beginPath(); pen.arc(b[0], b[1], r, 0, 7); pen.fill(); } }
    pen.globalAlpha = 1; o.seen(o.stops.map((p) => { const b = spot(p.a, p.d, l); return b && {k: p.k, x: b[0], y: b[1], s: Math.min(1.25, 1.08 / b[2]), o: Math.min(1, Math.max(0, (b[2] - .30) * 5)) * Math.min(1, Math.max(0, 1.9 - b[2] / 2.6)), z: Math.round(1000 - b[2] * 100)}; }));
  }
  const clamp = () => { z = Math.min(DEEP - NEAR, Math.max(-NEAR - .5, z)); }, now = () => { clamp(); put(); };
  const fit = () => { if (!view.clientWidth) return; W = view.clientWidth; H = view.clientHeight; const k = Math.min(1, 1280 / W) * (devicePixelRatio > 1.5 && W < 700 ? 1.4 : 1) * sharp; cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = Math.min(2, devicePixelRatio || 1); over.width = W * g; over.height = H * g; now(); };
  const near = (a) => { const T = Math.PI * 2; return roll + ((a - roll) % T + T * 1.5) % T - Math.PI; };
  // the camera sinks, turns, or rises to a place; at once for whoever wants less motion
  const go = (a, d) => { cancelAnimationFrame(fly); roll = near(a); z = d - NEAR; now(); };
  const glide = (a, d, ms = 1150, k0 = reach) => {
    cancelAnimationFrame(fly); const t0 = performance.now(), z0 = z, r0 = roll, r1 = near(a), z1 = Math.min(DEEP - NEAR, d - NEAR), m0 = reach; ms = still ? 0 : ms;
    const step = (n) => { const k = ms ? Math.min(1, (n - t0) / ms) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; z = z0 + (z1 - z0) * e; roll = r0 + (r1 - r0) * e; reach = m0 + (k0 - m0) * e; put(); if (k < 1 && !gone) fly = requestAnimationFrame(step); }; step(t0 + (ms ? 1 : 0));
  };
  const zoom = (k) => glide(roll, z + NEAR + (k > 1 ? .9 : -.9) * Math.abs(Math.log(k)) / .4, 420);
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
  const loop = (n) => { if (!view.isConnected || !cv.isConnected) return end(); beat = requestAnimationFrame(loop); if (!shown || document.hidden) { last = 0; return; } if (n - last < 48) return;
    // a machine that can't keep up gets a softer picture
    slow = last && n - last > 110 ? slow + 1 : Math.max(0, slow - .2); last = n; if (slow > 8 && sharp > .4) { sharp *= .7; slow = 0; fit(); } else put(); };
  const eyes = new IntersectionObserver((l) => { shown = l[l.length - 1].isIntersecting; }); eyes.observe(view); const wide = new ResizeObserver(() => { if (view.isConnected) fit(); }); wide.observe(view);
  function end() { if (gone) return; gone = true; cancelAnimationFrame(beat); cancelAnimationFrame(fly); eyes.disconnect(); wide.disconnect(); cv.remove(); over.remove(); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!gone) { end(); if (o.lost) o.lost(); } });
  fit(); if (!still) beat = requestAnimationFrame(loop);
  return {fit: fit, go: go, glide: glide, zoom: zoom, all: () => glide(0, -.2, 1400), dragged: () => moved > 6, end: end, look: () => ({z: z, roll: roll, reach: reach})};
}
window.FGL_WELL = {mount: mount, noise: noise};
})();

/* ================= 0.75.0: the Packs' reveals, made grand =================
   Noyr (9 Dec 2026): "The animations of fake-outs are really basic and bland. The sounds are basic too ... It should be
   grand. If you get a Godly, the animation takes 10 seconds with its own unique unraveling. Mysticals 5 seconds. Super and
   Ultra cards get the best animation and also take 10 seconds." Three drafts were made to watch; Noyr chose Shattered Seal
   for everything and Heaven's Gate for a Godly, and a chime of their own for Epic and Insane (no animation).

   - PKFX plays one reveal over the page (#pk-stage stays under it): a canvas behind the card and one in front of it, the
     card itself lifted from its slot to the middle (the hero), turned over at its moment and put back. Particles, light,
     cracks and glass are drawn a frame at a time; the timeline's cues start the sounds.
   - Sound (PKFX.A) is made with Web Audio as it plays: reverb, choirs, bells, booms, risers, glass. No files. It only
     plays when the Packs' sound is on (pkSoundOn), as before.
   - PKFX_REVEAL: the pack's fake-out (fake(lv): 1 Mystical, 2 Godly, 3 Super, 4 Ultra), myst (5 s, a crystal that
     cracks and breaks), god (10 s, golden gates that lock the card away, unseal and open on a sky, then wings), sup (10 s,
     Super and Ultra by palette: beams into a turning crystal, then the whole screen shatters), and the small sounds
     (tear, deal, the chimes by tier, done).
   With reduced motion none of this runs (81-packs.js turns the cards over at once). */
// @part fx
const PKFX = (() => {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const eo = (k) => 1 - Math.pow(1 - k, 3);
  const ei = (k) => k * k * k;
  const eio = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const bk = (k) => { const c = 1.9, c3 = c + 1; return 1 + c3 * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const bell = (t, a, b, c, d) => seg(t, a, b) * (1 - seg(t, c, d)); // up from a to b, down from c to d
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

  /* ---------- sprites: a glow dot (white core) and a soft cloud, one per colour ---------- */
  const sprites = new Map();
  function sprite(col, soft) {
    const k = col + (soft ? "s" : ""); let c = sprites.get(k); if (c) return c;
    c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (soft) { r.addColorStop(0, rgba(col, 0.55)); r.addColorStop(0.5, rgba(col, 0.2)); r.addColorStop(1, rgba(col, 0)); }
    else { r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.16, rgba(col, 0.95)); r.addColorStop(0.42, rgba(col, 0.3)); r.addColorStop(1, rgba(col, 0)); }
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); sprites.set(k, c); return c;
  }

  /* ---------- particles ---------- */
  class Parts {
    constructor() { this.a = []; }
    add(p) {
      const q = Object.assign({x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 1, size: 4, size1: null, col: "#ffffff", kind: "glow", alpha: 1, fin: 0.08, rot: 0, vr: 0, layer: "f", age: 0, tw: 0}, p);
      this.a.push(q); return q;
    }
    step(dt, S) {
      const keep = [];
      for (const p of this.a) {
        p.age += dt; if (p.age >= p.life) continue;
        if (p.fn) p.fn(p, dt, S);
        p.vx += p.ax * dt; p.vy += p.ay * dt;
        if (p.drag) { const d = Math.pow(1 - p.drag, dt * 60); p.vx *= d; p.vy *= d; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        keep.push(p);
      }
      this.a = keep;
    }
    draw(g, layer) {
      for (const p of this.a) {
        if (p.layer !== layer) continue;
        const k = p.age / p.life, fade = Math.min(1, p.age / Math.max(0.001, p.fin)) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
        let a = p.alpha * fade; if (p.tw) a *= 0.55 + 0.45 * Math.sin(p.age * p.tw + p.x);
        if (a <= 0.003) continue;
        const s = p.size1 == null ? p.size : lerp(p.size, p.size1, k);
        g.globalAlpha = a;
        if (p.kind === "glow") { g.globalCompositeOperation = "lighter"; g.drawImage(sprite(p.col), p.x - s, p.y - s, s * 2, s * 2); }
        else if (p.kind === "cloud") { g.globalCompositeOperation = p.add ? "lighter" : "source-over"; g.drawImage(sprite(p.col, true), p.x - s, p.y - s, s * 2, s * 2); }
        else if (p.kind === "streak") {
          g.globalCompositeOperation = "lighter"; const L = p.len || 0.06;
          g.strokeStyle = p.col; g.lineWidth = s; g.lineCap = "round";
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * L, p.y - p.vy * L); g.stroke();
          g.drawImage(sprite(p.col), p.x - s * 2.5, p.y - s * 2.5, s * 5, s * 5);
        } else if (p.kind === "drop") { // rain: a thin line, no glow
          g.globalCompositeOperation = "source-over"; g.strokeStyle = p.col; g.lineWidth = s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * (p.len || 0.03), p.y - p.vy * (p.len || 0.03)); g.stroke();
        } else if (p.kind === "star") {
          g.globalCompositeOperation = "lighter"; g.strokeStyle = p.col; g.lineWidth = Math.max(0.6, s * 0.12);
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
          g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore();
          g.drawImage(sprite(p.col), p.x - s * 0.6, p.y - s * 0.6, s * 1.2, s * 1.2);
        } else if (p.kind === "shard") {
          g.globalCompositeOperation = "source-over";
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); if (p.sx != null) g.scale(p.sx, 1);
          g.beginPath(); p.pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath();
          g.fillStyle = p.fill || rgba(p.col, 0.35); g.fill();
          g.strokeStyle = p.edge || p.col; g.lineWidth = p.lw || 1.2; g.stroke(); g.restore();
        } else if (p.kind === "feather") {
          g.globalCompositeOperation = "source-over";
          g.save(); g.translate(p.x + Math.sin(p.age * 2.2 + p.ph) * 14, p.y); g.rotate(p.rot + Math.sin(p.age * 2.2 + p.ph) * 0.5);
          g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, s * 0.32, s, 0, 0, TAU); g.fill();
          g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.3); g.stroke(); g.restore();
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    }
  }

  /* ---------- drawing helpers (all in CSS pixels) ---------- */
  const D = {
    dim(g, W, H, a, col) { if (a <= 0) return; g.globalAlpha = a; g.fillStyle = col || "#020208"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; },
    flash(g, W, H, a, col) { if (a <= 0) return; g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a); g.fillStyle = col || "#ffffff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; },
    // a soft round light
    orb(g, x, y, r, col, a, white) {
      if (a <= 0 || r <= 0) return; g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, white === false ? rgba(col, 1) : "rgba(255,255,255,1)"); gr.addColorStop(0.2, rgba(col, 0.85)); gr.addColorStop(0.55, rgba(col, 0.25)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    },
    // god rays: n wedges turning about (x, y)
    rays(g, x, y, n, len, wid, rot, cols, a) {
      if (a <= 0) return; g.save(); g.translate(x, y); g.rotate(rot); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        const col = Array.isArray(cols) ? cols[i % cols.length] : cols, w = wid * (0.55 + 0.45 * Math.sin(i * 2.7 + 1));
        const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, rgba(col, 0.9 * a)); gr.addColorStop(0.35, rgba(col, 0.35 * a)); gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, -w * len); g.lineTo(len, w * len); g.closePath(); g.fill();
        g.rotate(TAU / n);
      }
      g.restore();
    },
    ring(g, x, y, r, w, col, a, sy) {
      if (a <= 0 || r <= 0) return; g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a);
      g.translate(x, y); if (sy) g.scale(1, sy);
      g.strokeStyle = col; g.lineWidth = w; g.shadowColor = col; g.shadowBlur = w * 3;
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.restore();
    },
    // a glowing polyline, drawn up to fraction k of its length
    line(g, pts, k, col, w, a) {
      if (a <= 0 || k <= 0 || pts.length < 2) return;
      let tot = 0; for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      let left = tot * clamp(k);
      g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(a); g.lineCap = "round"; g.lineJoin = "round";
      const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); let rem = left;
        for (let i = 1; i < pts.length && rem > 0; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0);
          if (d <= rem) { g.lineTo(x1, y1); rem -= d; } else { const f = rem / d; g.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); rem = 0; } } };
      g.strokeStyle = rgba(col, 0.35); g.lineWidth = w * 4; path(); g.stroke();
      g.strokeStyle = col; g.lineWidth = w; path(); g.stroke();
      g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(0.6, w * 0.4); path(); g.stroke();
      g.restore();
    },
    // a jagged crack from (x0, y0) heading at angle ang, with branches: an array of polylines
    crack(x0, y0, ang, len, depth, jit) {
      const J = jit == null ? 0.55 : jit, out = [], walk = (x, y, a, L, d) => {
        const pts = [[x, y]], n = Math.max(3, Math.round(L / 22)), a0 = a;
        for (let i = 0; i < n; i++) { a += rnd(-J, J); if (J < 0.4) a = a0 + (a - a0) * 0.6; x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; pts.push([x, y]);
          if (d > 0 && Math.random() < 0.28) walk(x, y, a + rnd(-1.1, 1.1), L * rnd(0.3, 0.55), d - 1); }
        out.push(pts);
      };
      walk(x0, y0, ang, len, depth == null ? 2 : depth); return out;
    },
    // screen glass: cells of a spider-web around (cx, cy) to cover W×H; each a polygon in screen space
    web(cx, cy, W, H, nA, nR) {
      const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.05, rad = [0];
      for (let i = 1; i <= nR; i++) rad.push(R * Math.pow(i / nR, 1.35));
      const ang = Array.from({length: nA}, (_, i) => (i + rnd(-0.3, 0.3)) / nA * TAU);
      const P = (ri, ai) => { const a = ang[ai % nA] + (ri ? rnd(-0.04, 0.04) : 0), r = rad[ri] * (ri ? rnd(0.92, 1.06) : 1); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
      const grid = rad.map((_, ri) => ang.map((_, ai) => P(ri, ai))), cells = [];
      for (let ri = 0; ri < nR; ri++) for (let ai = 0; ai < nA; ai++) {
        const p = ri === 0 ? [[cx, cy], grid[1][ai], grid[1][(ai + 1) % nA]] : [grid[ri][ai], grid[ri + 1][ai], grid[ri + 1][(ai + 1) % nA], grid[ri][(ai + 1) % nA]];
        const mx = p.reduce((s, v) => s + v[0], 0) / p.length, my = p.reduce((s, v) => s + v[1], 0) / p.length;
        cells.push({pts: p.map((v) => [v[0] - mx, v[1] - my]), x: mx, y: my, ri: ri});
      }
      return cells;
    },
    text(g, s, x, y, size, col, a) { if (a <= 0) return; g.globalAlpha = a; g.fillStyle = col; g.font = `700 ${size}px Cinzel, serif`; g.textAlign = "center"; g.fillText(s, x, y); g.globalAlpha = 1; }
  };

  /* ---------- sound: Web Audio, made as it plays (reverb, choirs, bells, booms; no files) ---------- */
  const A = (() => {
    let ac = null, master = null, rev = null, on = true, vol = 0.8;
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const NOTE = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
    const n = (s) => { if (typeof s === "number") return s; const m = /^([A-G])(#|b)?(-?\d)$/.exec(s); return hz(12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0)); };
    function ctx() {
      if (S.gate ? !S.gate() : !on) return null;
      try {
        if (!ac) {
          const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C();
          const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.3;
          master = ac.createGain(); master.gain.value = vol; master.connect(comp); comp.connect(ac.destination);
          const cv = ac.createConvolver(), len = Math.floor(ac.sampleRate * 3.4), b = ac.createBuffer(2, len, ac.sampleRate);
          for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
          cv.buffer = b; rev = ac.createGain(); rev.gain.value = 0.7; rev.connect(cv); cv.connect(master);
        }
        if (ac.state === "suspended") ac.resume();
        return ac;
      } catch (e) { return null; }
    }
    function out(node, wet, pan) {
      let x = node;
      if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; x.connect(p); x = p; }
      x.connect(master);
      if (wet) { const g = ac.createGain(); g.gain.value = wet; x.connect(g); g.connect(rev); }
    }
    const T = (at) => ac.currentTime + 0.02 + (at || 0);
    function env(g, t0, a, peak, dur, rel) {
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + Math.max(0.005, a));
      g.gain.setValueAtTime(Math.max(0.0002, peak), t0 + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    const S = {
      n: n,
      on: () => on, set: (v) => { on = !!v; if (!on && ac) ac.suspend(); else ctx(); }, volume: (v) => { vol = v; if (master) master.gain.value = v; },
      unlock: () => ctx(),
      now: () => (ac ? ac.currentTime : 0),
      // a note: f (Hz or "A4"), at (s from now), dur, type, vol, a (attack), rel, glide (to Hz), wet, pan, cut (low-pass)
      tone(o) {
        if (!ctx()) return; const t0 = T(o.at), dur = o.dur || 0.5, osc = ac.createOscillator(), g = ac.createGain();
        osc.type = o.type || "sine"; osc.frequency.setValueAtTime(n(o.f), t0); if (o.detune) osc.detune.value = o.detune;
        if (o.glide) osc.frequency.exponentialRampToValueAtTime(n(o.glide), t0 + dur * (o.gk || 1));
        env(g, t0, o.a == null ? 0.01 : o.a, o.vol || 0.1, dur, o.rel == null ? dur * 0.8 : o.rel);
        let last = osc; if (o.cut) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.cut; f.Q.value = o.q || 0.7; osc.connect(f); last = f; }
        last.connect(g); out(g, o.wet == null ? 0.25 : o.wet, o.pan); osc.start(t0); osc.stop(t0 + dur + 0.05);
      },
      // a warm chord: detuned saws through a low-pass that opens (cut [from, to])
      pad(o) {
        if (!ctx()) return; const t0 = T(o.at), dur = o.dur || 2, g = ac.createGain(), f = ac.createBiquadFilter();
        f.type = "lowpass"; const c = o.cut || [400, 2400]; f.frequency.setValueAtTime(c[0], t0); f.frequency.exponentialRampToValueAtTime(c[1], t0 + dur * 0.7); f.Q.value = 0.8;
        env(g, t0, o.a == null ? dur * 0.3 : o.a, o.vol || 0.05, dur, o.rel == null ? dur * 0.4 : o.rel);
        f.connect(g); out(g, o.wet == null ? 0.5 : o.wet);
        o.fs.forEach((fr) => [-9, 0, 9].forEach((dt) => { const x = ac.createOscillator(); x.type = o.type || "sawtooth"; x.frequency.value = n(fr); x.detune.value = dt; x.connect(f); x.start(t0); x.stop(t0 + dur + 0.1); }));
      },
      // voices singing "ah": saws with vibrato through three formants
      choir(o) {
        if (!ctx()) return; const t0 = T(o.at), dur = o.dur || 3, sum = ac.createGain(), g = ac.createGain();
        sum.gain.value = 1; env(g, t0, o.a == null ? Math.min(1.2, dur * 0.35) : o.a, o.vol || 0.06, dur, o.rel == null ? Math.min(1.5, dur * 0.4) : o.rel);
        [[700, 1, 7], [1150, 0.6, 9], [2700, 0.25, 11]].forEach(([fq, amp, q]) => { const bp = ac.createBiquadFilter(), ga = ac.createGain(); bp.type = "bandpass"; bp.frequency.value = fq; bp.Q.value = q; ga.gain.value = amp * 3.2; sum.connect(bp); bp.connect(ga); ga.connect(g); });
        out(g, o.wet == null ? 0.7 : o.wet);
        const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 9; lfo.connect(lg); lfo.start(t0); lfo.stop(t0 + dur + 0.1);
        o.fs.forEach((fr) => [-11, -3, 6, 13].forEach((dt) => { const x = ac.createOscillator(); x.type = "sawtooth"; x.frequency.value = n(fr); x.detune.value = dt; lg.connect(x.detune); x.connect(sum); x.start(t0); x.stop(t0 + dur + 0.1); }));
      },
      // a bell: inharmonic partials, each fading at its own speed
      bell(o) {
        if (!ctx()) return; const t0 = T(o.at), f0 = n(o.f), dur = o.dur || 2.4, v = o.vol || 0.05;
        [[1, 1, 1], [2.01, 0.55, 0.7], [2.76, 0.4, 0.5], [5.4, 0.22, 0.3], [8.93, 0.12, 0.18]].forEach(([r, a, d]) => {
          const x = ac.createOscillator(), g = ac.createGain(); x.frequency.value = f0 * r; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v * a, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * d);
          x.connect(g); out(g, o.wet == null ? 0.45 : o.wet, o.pan); x.start(t0); x.stop(t0 + dur * d + 0.05);
        });
      },
      // a pluck (a harp): a triangle that fades fast through a closing filter
      pluck(o) {
        if (!ctx()) return; const t0 = T(o.at), x = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
        x.type = "triangle"; x.frequency.value = n(o.f); f.type = "lowpass"; f.frequency.setValueAtTime(5000, t0); f.frequency.exponentialRampToValueAtTime(600, t0 + 0.6);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.06, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 1.2));
        x.connect(f); f.connect(g); out(g, o.wet == null ? 0.4 : o.wet, o.pan); x.start(t0); x.stop(t0 + (o.dur || 1.2) + 0.05);
      },
      // noise through a band that slides f0 to f1; shape "hit" (fast up, fade), "rise" (swells to the end and stops), "swell" (up and down)
      noise(o) {
        if (!ctx()) return; const t0 = T(o.at), dur = o.dur || 0.5, len = Math.max(1, Math.floor(ac.sampleRate * (dur + 0.05))), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b;
        f.type = o.ft || "bandpass"; f.Q.value = o.q || 0.9; f.frequency.setValueAtTime(o.f0 || 1000, t0); f.frequency.exponentialRampToValueAtTime(o.f1 || o.f0 || 1000, t0 + dur);
        const v = o.vol || 0.1, sh = o.shape || "hit";
        g.gain.setValueAtTime(0.0001, t0);
        if (sh === "rise") { g.gain.exponentialRampToValueAtTime(v, t0 + dur); g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.03); }
        else if (sh === "swell") { g.gain.exponentialRampToValueAtTime(v, t0 + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); }
        else { g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(0.01, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); }
        s.connect(f); f.connect(g); out(g, o.wet == null ? 0.2 : o.wet, o.pan); s.start(t0); s.stop(t0 + dur + 0.05);
      },
      // a deep hit: a falling sine and a thump of low noise
      boom(o) {
        o = o || {}; if (!ctx()) return; const v = o.vol || 0.5;
        S.tone({f: o.f0 || 110, glide: o.f1 || 32, gk: 0.6, at: o.at, dur: o.dur || 1.8, vol: v, a: 0.004, rel: (o.dur || 1.8) * 0.95, wet: 0.35});
        S.tone({f: (o.f0 || 110) * 0.5, glide: 24, gk: 0.8, at: o.at, dur: (o.dur || 1.8) * 1.2, vol: v * 0.6, a: 0.01, wet: 0.2});
        S.noise({at: o.at, dur: 0.5, f0: 900, f1: 80, ft: "lowpass", q: 0.5, vol: v * 0.55, wet: 0.4});
      },
      // a rising sweep up to an impact at at + dur
      riser(o) {
        if (!ctx()) return;
        S.noise({at: o.at, dur: o.dur, f0: o.f0 || 250, f1: o.f1 || 7000, q: 1.6, shape: "rise", vol: o.vol || 0.12, wet: 0.3});
        S.tone({f: o.p0 || 110, glide: o.p1 || 880, at: o.at, dur: o.dur, type: "sawtooth", vol: (o.vol || 0.12) * 0.25, a: o.dur * 0.9, rel: 0.03, cut: 2400, wet: 0.2});
      },
      // a breath drawn in before a hit (reversed swell of air)
      suck(o) { S.noise({at: o.at, dur: o.dur || 0.8, f0: 300, f1: 3000, ft: "lowpass", q: 0.4, shape: "rise", vol: o.vol || 0.18, wet: 0.1}); },
      // breaking glass: many small high bells and a crash of bright noise
      glass(o) {
        o = o || {}; if (!ctx()) return; const k = o.n || 14, v = o.vol || 0.06;
        S.noise({at: o.at, dur: 0.6, f0: 6000, f1: 2500, ft: "highpass", q: 0.5, vol: v * 2.2, wet: 0.4});
        for (let i = 0; i < k; i++) S.bell({f: rnd(2200, 7600), at: (o.at || 0) + Math.pow(Math.random(), 2) * (o.spread || 0.9), vol: v * rnd(0.4, 1), dur: rnd(0.4, 1.4), wet: 0.5, pan: rnd(-0.8, 0.8)});
      },
      // ice cracking: a sharp click and a hiss
      crack(o) {
        o = o || {}; S.noise({at: o.at, dur: 0.07, f0: 5200, f1: 2200, ft: "bandpass", q: 2, vol: o.vol || 0.3, wet: 0.35});
        S.noise({at: (o.at || 0) + 0.03, dur: 0.25, f0: 2600, f1: 900, q: 1.2, vol: (o.vol || 0.3) * 0.4, wet: 0.3});
        S.tone({f: 70, at: o.at, dur: 0.4, vol: (o.vol || 0.3) * 0.5, wet: 0.1});
      },
      // a slow low drone (A1 and its fifth by default)
      drone(o) {
        if (!ctx()) return; const fs = o.fs || ["A1", "E2"];
        fs.forEach((f, i) => S.tone({f: f, at: o.at, dur: o.dur, type: i ? "triangle" : "sine", vol: (o.vol || 0.12) * (i ? 0.6 : 1), a: o.a || o.dur * 0.4, rel: o.rel || o.dur * 0.3, wet: 0.3}));
        S.noise({at: o.at, dur: o.dur, f0: 180, f1: 420, q: 0.6, shape: "swell", vol: (o.vol || 0.12) * 0.5, wet: 0.4});
      },
      // a metal chain: a few short low inharmonic bells and a rattle
      chain(o) {
        o = o || {}; for (let i = 0; i < 4; i++) S.bell({f: rnd(380, 900), at: (o.at || 0) + i * 0.045, vol: (o.vol || 0.05) * rnd(0.6, 1), dur: 0.5, wet: 0.25});
        S.noise({at: o.at, dur: 0.25, f0: 4000, f1: 2500, q: 3, vol: (o.vol || 0.05) * 1.2, wet: 0.2});
      },
      // a big gong
      gong(o) {
        o = o || {}; S.bell({f: o.f || "C2", at: o.at, vol: o.vol || 0.12, dur: o.dur || 6, wet: 0.6});
        S.bell({f: (n(o.f || "C2")) * 1.5, at: o.at, vol: (o.vol || 0.12) * 0.4, dur: (o.dur || 6) * 0.7, wet: 0.6});
        S.noise({at: o.at, dur: 1.6, f0: 300, f1: 1200, q: 0.8, shape: "swell", vol: (o.vol || 0.12) * 0.25, wet: 0.6});
      }
    };
    return S;
  })();

  /* ---------- the run: one overlay, a timeline, the hero card or the pack ---------- */
  // (speed: the tests' fast-forward; 1 for everyone else)
  let cur = null, speed = 1;
  function mount() {
    const root = document.createElement("div"); root.className = "fx-root"; root.setAttribute("aria-hidden", "true");
    root.innerHTML = `<canvas class="fx-b"></canvas><div class="fx-hero"><i class="fx-aura"></i><div class="fx-card"><div class="fx-side fx-cb"></div><div class="fx-side fx-cf"></div></div></div><canvas class="fx-f"></canvas><div class="fx-title"><b></b><small></small></div>`;
    document.body.appendChild(root);
    return root;
  }
  function size(S) {
    const dpr = Math.min(2, window.devicePixelRatio || 1); S.W = window.innerWidth; S.H = window.innerHeight; S.dpr = dpr;
    [S.cb, S.cf].forEach((c) => { c.width = Math.round(S.W * dpr); c.height = Math.round(S.H * dpr); c.style.width = S.W + "px"; c.style.height = S.H + "px"; });
  }
  // play(seq, {from: the element the card or pack sits in, back, face (HTML), pack: true for a pack's fake-out, pal})
  function play(seq, o) {
    if (cur) cur.stop(true);
    return new Promise((done) => {
      const root = mount(), S = {seq: seq, pal: o.pal || {}, parts: new Parts(), root: root, cb: root.querySelector(".fx-b"), cf: root.querySelector(".fx-f"), hero: root.querySelector(".fx-hero"),
        card: root.querySelector(".fx-card"), aura: root.querySelector(".fx-aura"), title: root.querySelector(".fx-title"), shake: 0, t: 0, dur: seq.dur, mem: {}, from: o.from, mv: o.move || o.from, pack: !!o.pack, A: A};
      S.b = S.cb.getContext("2d"); S.f = S.cf.getContext("2d"); size(S);
      const r = o.from.getBoundingClientRect(); S.slot = {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height};
      if (S.pack) { S.hero.style.display = "none"; S.cx = S.slot.x; S.cy = S.slot.y; S.cw = r.width; S.ch = r.height; }
      else {
        root.querySelector(".fx-cb").innerHTML = o.back || ""; root.querySelector(".fx-cf").innerHTML = o.face || "";
        const ch = Math.min(S.H * (seq.ch || 0.52), 470), cw = ch * (r.width / r.height);
        S.cw = cw; S.ch = ch; S.cx = S.W / 2; S.cy = S.H * (seq.cy || 0.54);
        S.hero.style.setProperty("--cw", r.width + "px");
        Object.assign(S.hero.style, {width: r.width + "px", height: r.height + "px", left: (S.slot.x - r.width / 2) + "px", top: (S.slot.y - r.height / 2) + "px"});
        S.k = cw / r.width; // how much the card grows
        o.from.style.visibility = "hidden";
      }
      if (seq.init) seq.init(S);
      const cues = (seq.cues ? seq.cues(S) : []).slice().sort((a, b) => a[0] - b[0]); let ci = 0;
      let t0 = performance.now(), last = t0, raf = 0, stopped = false;
      const onResize = () => size(S); window.addEventListener("resize", onResize);
      const finish = () => {
        if (stopped) return; stopped = true; cancelAnimationFrame(raf); window.removeEventListener("resize", onResize);
        if (!S.pack) o.from.style.visibility = ""; root.remove(); cur = null; done(S);
      };
      const frame = (now) => {
        if (stopped) return;
        const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)) * speed; last = Math.max(last, now); const t = Math.max(0, (now - t0) / 1000) * speed; S.t = t; S.dt = dt;
        while (ci < cues.length && cues[ci][0] <= t) { try { cues[ci][1](S); } catch (e) { console.error(e); } ci++; }
        S.parts.step(dt, S); S.shake *= Math.pow(0.02, dt);
        const sx = (Math.random() - 0.5) * S.shake, sy = (Math.random() - 0.5) * S.shake;
        root.style.transform = S.shake > 0.3 ? `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)` : "";
        for (const [c, g] of [[S.cb, S.b], [S.cf, S.f]]) { g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, S.W, S.H); }
        try {
          if (seq.back) seq.back(S, S.b, t); S.parts.draw(S.b, "b");
          if (seq.front) seq.front(S, S.f, t); S.parts.draw(S.f, "f");
          if (!S.pack) heroDraw(S, t);
          if (seq.pk) seq.pk(S, t);
          titleDraw(S, t);
        } catch (e) { console.error(e); }
        if (t >= seq.dur) { finish(); return; }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      cur = {stop: finish, S: S};
    });
  }
  // the hero: lifted from its slot to the middle, held, turned over at flip, back to its slot at the end
  function heroDraw(S, t) {
    const h = S.seq.hero || {}, lift = h.lift || [0, 0.8], ret = h.ret || [S.dur - 0.75, S.dur], fl = h.flip;
    const up = eio(seg(t, lift[0], lift[1])), down = eio(seg(t, ret[0], ret[1])), k = up * (1 - down);
    const x = lerp(S.slot.x, S.cx, k), y = lerp(S.slot.y, S.cy, k) + (h.y ? h.y(S, t) : 0);
    let s = lerp(1, S.k, k) * (h.s ? h.s(S, t) : 1);
    const fk = fl == null ? 0 : eo(seg(t, fl, fl + (h.flipLen || 0.55)));
    let ry = fk * 180, rz = 0, jx = 0, jy = 0;
    if (h.spin) ry += h.spin(S, t);
    const sh = h.shake ? h.shake(S, t) : 0; if (sh > 0) { jx = (Math.random() - 0.5) * sh; jy = (Math.random() - 0.5) * sh; rz = (Math.random() - 0.5) * sh * 0.4; }
    const fly = Math.sin(t * 1.6) * 6 * k * (1 - seg(t, ret[0] - 0.2, ret[0]));
    S.hero.style.transform = `translate(${(x - S.slot.x + jx).toFixed(1)}px,${(y - S.slot.y + jy + fly).toFixed(1)}px) scale(${s.toFixed(4)})`;
    S.card.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    const au = h.aura ? h.aura(S, t) : 0;
    S.aura.style.opacity = clamp(au).toFixed(3); S.aura.style.setProperty("--ac", h.auraCol || S.pal.main || "#fff");
    // (a filter on the turning card would flatten it and show its back from behind: each side gets it instead)
    // op: the card's opacity; clip: how much of it is built, from the bottom up (the face sits in the back slot when it doesn't turn)
    S.hero.style.opacity = h.op ? clamp(h.op(S, t)).toFixed(3) : "";
    if (h.clip) { const c = clamp(h.clip(S, t)), v = c >= 1 ? "" : `inset(${((1 - c) * 100).toFixed(2)}% 0 0 0)`; if (v !== S.cl) { S.cl = v; S.card.querySelector(".fx-cb").style.clipPath = v; } }
    const br = h.bright ? `brightness(${Math.max(0, 1 + h.bright(S, t)).toFixed(3)})` : "";
    if (br !== S.br) { S.br = br; S.card.querySelectorAll(".fx-side").forEach((e) => (e.style.filter = br)); }
  }
  function titleDraw(S, t) {
    const T = S.seq.title; if (!T) return; const a = T.a(S, t);
    const el = S.title; el.style.opacity = clamp(a).toFixed(3);
    if (a <= 0) return;
    if (!el.dataset.set) { el.dataset.set = 1; el.querySelector("b").textContent = T.text(S); el.querySelector("small").textContent = T.sub ? T.sub(S) : ""; el.className = "fx-title " + (T.cls ? T.cls(S) : ""); }
    const s = T.s ? T.s(S, t) : 1, ls = T.ls ? T.ls(S, t) : 0.12;
    el.style.transform = `translate(-50%, 0) scale(${s.toFixed(4)})`; el.querySelector("b").style.letterSpacing = ls.toFixed(3) + "em";
    el.style.setProperty("--tc", T.col ? T.col(S) : S.pal.main || "#fff");
  }
  return {play: play, A: A, D: D, Parts: Parts, util: {clamp, lerp, seg, eo, ei, eio, bk, rnd, pick, bell, rgba, TAU}, stop: () => cur && cur.stop(), speed: (v) => { speed = v > 0 ? v : 1; }, get busy() { return !!cur; }};
})();

const PKFX_REVEAL = (() => {
  const {A, D, util: U} = PKFX, {clamp, lerp, seg, eo, ei, eio, bk, rnd, pick, bell, rgba, TAU} = U;
  const FAKE_LEN = [0, 2.2, 3.0, 3.2, 3.4];
  const MAJ = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6", "C7"];
  const MIN = ["A4", "C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6"];
  const LYD = ["D5", "E5", "F#5", "A5", "B5", "D6", "E6", "F#6", "A6", "B6", "D7"];

  /* ---------- shared pieces ---------- */
  const spark = (S, x, y, n, cols, sp, o) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = sp * Math.pow(Math.random(), 0.5);
    S.parts.add(Object.assign({x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.035, life: rnd(0.8, 1.9), size: rnd(1.2, 2.6), col: pick(cols), kind: "streak", len: 0.05, layer: "f"}, o || {})); } };
  const dust = (S, x, y, n, cols, r, o) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = r * Math.sqrt(Math.random());
    S.parts.add(Object.assign({x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: rnd(-12, 12), vy: rnd(-30, -6), life: rnd(1.5, 3), size: rnd(2, 5), col: pick(cols), kind: "glow", tw: rnd(4, 9), fin: 0.3, layer: "f"}, o || {})); } };
  const rain = (S, n, cols, o) => { for (let i = 0; i < n; i++) S.parts.add(Object.assign({x: rnd(0, S.W), y: rnd(-40, S.H * 0.3), vx: rnd(-8, 8), vy: rnd(40, 110), life: rnd(2, 3.5), size: rnd(2, 4.5), col: pick(cols), kind: "star", tw: rnd(5, 10), rot: rnd(0, 1), vr: rnd(-1, 1), fin: 0.4, layer: "f"}, o || {})); };
  const cols = (S) => S.pal.rainbow || [S.pal.main, S.pal.hi, S.pal.alt];
  const dimOf = (S, t, a, k) => (k || 0.9) * eo(seg(t, 0, a || 0.8)) * (1 - seg(t, S.dur - 0.7, S.dur));
  // the name: up on the hit, letters drawing in, gone before the card goes back
  const titleAt = (t0, cls) => ({text: (S) => S.pal.name.toUpperCase(), sub: (S) => S.pal.mult || "", cls: () => cls || "",
    a: (S, t) => bell(t, t0, t0 + 0.35, S.dur - 1.05, S.dur - 0.6), s: (S, t) => (S.pal.mult ? 2.3 - 1.3 * bk(seg(t, t0, t0 + 0.45)) : 1.2 - 0.2 * eo(seg(t, t0, t0 + 0.7))),
    ls: (S, t) => (S.pal.mult ? 0.14 : 0.55 - 0.4 * eo(seg(t, t0, t0 + 1.2)))});
  const slam = (S, at) => { A.boom({at: at, vol: 0.45, f0: 140, f1: 40, dur: 1.2}); A.noise({at: at, dur: 0.35, f0: 3000, f1: 300, q: 0.6, vol: 0.25}); };
  // a pack's shake and glow while it fakes out (and its fall when it opens)
  const packFx = (S, t, amp, glow, hue) => {
    const d = S.dur, end = seg(t, d - 0.4, d), x = (Math.random() - 0.5) * amp, y = (Math.random() - 0.5) * amp, r = (Math.random() - 0.5) * amp * 0.3;
    S.mv.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${(1 + 0.04 * glow + 0.25 * eo(end)).toFixed(3)})`;
    S.mv.style.filter = `brightness(${(1 + glow * 0.9 + end * 2).toFixed(2)})${hue != null ? ` hue-rotate(${hue.toFixed(0)}deg) saturate(1.4)` : ""}`;
    S.mv.style.opacity = (1 - end).toFixed(3);
  };
  // the chord that lands on the turn: Mystical's is darker, the Godly's wide, Super's lydian, Ultra's highest
  const landing = (S, at, kind) => {
    const set = kind === "myst" ? [["D3", "A3", "D4", "F#4", "A4"], ["A5", "D6", "F#6", "A6"]] : kind === "god" ? [["C3", "G3", "C4", "E4", "G4", "C5"], ["C6", "G6", "E6", "C7", "G7"]]
      : S.pal.ultra ? [["E3", "B3", "E4", "G#4", "B4", "D#5"], ["E6", "G#6", "B6", "D#7", "E7", "B7"]] : [["D3", "A3", "D4", "F#4", "A4", "G#5"], ["D6", "F#6", "A6", "G#6", "D7"]];
    A.choir({fs: set[0], at: at, dur: kind === "myst" ? 2.2 : 3.6, vol: kind === "myst" ? 0.05 : 0.07, a: 0.08});
    A.pad({fs: set[0], at: at, dur: kind === "myst" ? 2 : 3.4, vol: 0.035, a: 0.05, cut: [1800, 4200]});
    set[1].forEach((f, i) => A.bell({f: f, at: at + 0.08 + i * 0.09, vol: 0.05, dur: 3, pan: (i % 2 ? 0.4 : -0.4)}));
  };
  const back = (S, at) => A.noise({at: at, dur: 0.6, f0: 900, f1: 3000, q: 0.7, shape: "swell", vol: 0.08});
  // tearing: a crackle of paper and a soft swoosh (all three share it)
  const tear = () => { for (let i = 0; i < 16; i++) A.noise({at: i * 0.019 + rnd(0, 0.01), dur: rnd(0.02, 0.05), f0: rnd(1800, 5200), q: 3, vol: rnd(0.08, 0.2)}); A.noise({at: 0, dur: 0.4, f0: 2500, f1: 700, q: 0.8, vol: 0.12}); A.noise({at: 0.02, dur: 0.18, f0: 300, f1: 150, ft: "lowpass", vol: 0.15}); };
  const deal = (n) => { for (let i = 0; i < Math.min(n, 12); i++) A.noise({at: i * 0.07, dur: 0.12, f0: 3500, f1: 1400, q: 0.9, vol: 0.05, pan: (i / Math.max(1, n - 1) - 0.5) * 1.2}); };

  const spriteOf = (col) => (spriteOf.m = spriteOf.m || new Map()).get(col) || (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, rgba(col, 0.9)); r.addColorStop(1, rgba(col, 0)); g.fillStyle = r; g.fillRect(0, 0, 32, 32); spriteOf.m.set(col, c); return c; })();

  /* =============================== 2. SHATTERED SEAL ===============================
     Crystal and glass: the card is sealed, cracks run (for a Godly, across the whole screen), and it all breaks. */
  const crystalFacets = (S, R) => { // shards round the card: a ring of triangles making a crystal
    const out = [], n = 14, w = S.cw * 0.62, h = S.ch * 0.62;
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, rr = (a) => [Math.cos(a) * w * (1.25 + 0.18 * Math.sin(a * 3 + 1)), Math.sin(a) * h * (1.2 + 0.15 * Math.cos(a * 2))];
      out.push({p: [[0, 0], rr(a0), rr(a1)].map((v) => [v[0] * (R || 1), v[1] * (R || 1)]), d: Math.abs(Math.sin(a0 + 0.3)) * 0.5 + i / n * 0.4}); }
    return out;
  };
  const shattered = {
    id: "shattered", name: "Shattered Seal", blurb: "Crystal and glass. The card is sealed in ice or light, cracks spread (for a Godly, across your whole screen) and everything breaks away.",
    tear: tear, deal: deal,
    flip(lv) { A.noise({at: 0, dur: 0.09, f0: 3000, f1: 6500, q: 0.9, vol: 0.06}); A.bell({f: ["E6", "B6", "E7", "G#7"][Math.min(3, lv)], at: 0.03, vol: 0.03 + lv * 0.01, dur: 1.2 + lv * 0.4});
      if (lv) A.bell({f: ["B6", "E7", "B7"][Math.min(2, lv - 1)], at: 0.09, vol: 0.025, dur: 1.4}); },
    done() { ["B6", "E7", "G#7"].forEach((f, i) => A.bell({f: f, at: i * 0.06, vol: 0.03, dur: 1.4})); },
    fake(lv) {
      const d = FAKE_LEN[lv];
      return {dur: d,
        init(S) { const n = 3 + lv * 2; S.mem.cr = []; for (let i = 0; i < n; i++) { const e = i % 4, x = e === 0 ? S.cx - S.cw / 2 : e === 1 ? S.cx + S.cw / 2 : S.cx + rnd(-S.cw / 2.4, S.cw / 2.4), y = e > 1 ? (e === 2 ? S.cy - S.ch / 2 : S.cy + S.ch / 2) : S.cy + rnd(-S.ch / 2.4, S.ch / 2.4);
          S.mem.cr.push({t: 0.25 + i * (d - 1.1) / n, ps: D.crack(x, y, Math.atan2(S.cy - y, S.cx - x) + rnd(-0.5, 0.5), Math.min(S.cw, S.ch) * rnd(0.45, 0.75), 2)}); } },
        cues: (S) => [[0, () => { A.noise({dur: d - 0.5, f0: 5000, f1: 9000, q: 0.5, shape: "swell", vol: 0.05}); A.drone({dur: d, fs: ["E2", "B2"], vol: 0.07, a: 0.6}); }],
          ...S.mem.cr.map((c, i) => [c.t, (S) => { A.crack({vol: 0.18 + i * 0.03}); S.shake = 4 + i; chips(S, 3 + lv); }]),
          [d - 0.45, (S) => { A.glass({n: 12 + lv * 4, vol: 0.05}); A.boom({vol: 0.3, f0: 110, f1: 40, dur: 1}); chips(S, 26 + lv * 8, true); S.shake = 14; S.mem.pop = S.t; }]],
        back(S, g, t) { D.dim(g, S.W, S.H, 0.5 * eo(seg(t, 0, 0.4)) * (1 - seg(t, d - 0.3, d))); D.orb(g, S.cx, S.cy, Math.max(S.cw, S.ch) * 0.9, S.pal.main, 0.35 * seg(t, 0.2, d - 0.5)); },
        front(S, g, t) {
          // frost creeping in from the edges, then the cracks, glowing in the tier's colour
          const fr = seg(t, 0, 0.9) * (1 - seg(t, d - 0.45, d - 0.3)); if (fr > 0) { g.save(); g.globalAlpha = 0.35 * fr; g.strokeStyle = "#dff6ff"; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 40; i++) { const e = i % 4, x = e < 2 ? S.cx + (e ? 1 : -1) * S.cw / 2 : S.cx + ((i * 37) % 100 / 100 - 0.5) * S.cw, y = e < 2 ? S.cy + ((i * 53) % 100 / 100 - 0.5) * S.ch : S.cy + (e === 2 ? -1 : 1) * S.ch / 2, L = 14 + (i % 5) * 4;
            const a = Math.atan2(S.cy - y, S.cx - x) + ((i * 13) % 10 / 10 - 0.5); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L * fr, y + Math.sin(a) * L * fr); } g.stroke(); g.restore(); }
          const al = 1 - seg(t, d - 0.45, d - 0.3);
          for (const c of S.mem.cr) for (const p of c.ps) D.line(g, p, seg(t, c.t, c.t + 0.12), lv >= 3 ? pick(S.pal.rainbow) : S.pal.main, 1.4, al);
          if (lv >= 3) D.rays(g, S.cx, S.cy, 10, Math.max(S.W, S.H) * 0.5, 0.02, t * 0.5, S.pal.rainbow, 0.5 * seg(t, 1, d - 0.5) * al);
          if (S.mem.pop) { const k = seg(t, S.mem.pop, S.mem.pop + 0.45); D.flash(g, S.W, S.H, 0.75 * (1 - k), S.pal.hi); }
        },
        pk(S, t) { packFx(S, t, 1 + 10 * seg(t, 0.2, d - 0.45), 0.6 * seg(t, 0.2, d - 0.45), lv >= 3 ? Math.sin(t * 6) * 40 : null); }
      };
    },
    myst: {dur: 5, hero: {lift: [0, 0.7], flip: 3.45, aura: (S, t) => 0.4 * seg(t, 1, 3.3) + 0.7 * bell(t, 3.45, 3.6, 4.2, 4.9), shake: (S, t) => (t > 1.3 && t < 3.4 ? 1 + 4 * seg(t, 1.3, 3.4) : 0)},
      init(S) { S.mem.f = crystalFacets(S); S.mem.cr = []; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), r = rnd(0.5, 1.1); S.mem.cr.push({t: 1.3 + i * 0.22, ps: D.crack(S.cx + Math.cos(a) * S.cw * 0.7 * r, S.cy + Math.sin(a) * S.ch * 0.65 * r, a + Math.PI + rnd(-0.6, 0.6), S.ch * rnd(0.3, 0.55), 1)}); } },
      cues: (S) => [[0, () => { A.noise({dur: 0.7, f0: 6000, f1: 2500, q: 0.6, shape: "swell", vol: 0.06}); A.choir({fs: ["E3", "B3", "G4"], dur: 3.4, vol: 0.04}); A.drone({dur: 3.5, fs: ["E2", "B2"], vol: 0.07}); }],
        ...Array.from({length: 10}, (_, i) => [0.3 + i * 0.09, () => A.bell({f: rnd(2500, 6000), vol: 0.015, dur: 0.6, pan: rnd(-0.7, 0.7)})]),
        ...Array.from({length: 9}, (_, i) => [1.3 + i * 0.22, (S) => { A.crack({vol: 0.12 + i * 0.02}); A.bell({f: MIN[2 + i], vol: 0.025, dur: 1.2}); S.shake = 2 + i * 0.6; }]),
        [3.2, () => A.suck({dur: 0.25, vol: 0.18})],
        [3.45, (S) => { A.glass({n: 18, vol: 0.05}); A.boom({vol: 0.35, f0: 120, f1: 40}); landing(S, 0, "myst"); S.shake = 14; S.mem.f.forEach((f) => { const m = f.p.reduce((s, v) => [s[0] + v[0] / 3, s[1] + v[1] / 3], [0, 0]), a = Math.atan2(m[1], m[0]);
          S.parts.add({x: S.cx + m[0], y: S.cy + m[1], vx: Math.cos(a) * rnd(250, 520), vy: Math.sin(a) * rnd(250, 520) - 80, ay: 600, life: 1.4, size: 1, col: S.pal.main, kind: "shard", pts: f.p.map((v) => [v[0] - m[0], v[1] - m[1]]), vr: rnd(-6, 6), fill: rgba(S.pal.main, 0.3), edge: S.pal.hi, layer: "f", fin: 0.01}); });
          spark(S, S.cx, S.cy, 140, [S.pal.main, S.pal.hi, S.pal.alt], 800); }],
        [4.3, (S) => back(S, 0)]],
      back(S, g, t) { D.dim(g, S.W, S.H, dimOf(S, t, 0.6, 0.86)); D.orb(g, S.cx, S.cy, S.ch * 1.1, S.pal.main, 0.3 * seg(t, 0.5, 3.4) * (1 - seg(t, 4.3, 4.9)), false);
        const h = seg(t, 3.45, 4.5); if (h > 0 && h < 1) { D.ring(g, S.cx, S.cy, eo(h) * S.ch * 1.9, 3, S.pal.hi, 1 - h); D.rays(g, S.cx, S.cy, 14, S.ch * 1.7, 0.035, -t * 0.4, [S.pal.main, S.pal.alt], 0.7 * (1 - h)); } },
      front(S, g, t) {
        // the crystal grows from the bottom, cracks, then breaks (its pieces fly as particles)
        if (t < 3.45) { const gr = eo(seg(t, 0.3, 1.3)); g.save(); g.translate(S.cx, S.cy); g.beginPath(); g.rect(-S.W, S.ch * 0.75 - gr * S.ch * 1.6, S.W * 2, S.H * 2); g.clip();
          for (const f of S.mem.f) { g.beginPath(); f.p.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.fillStyle = rgba(S.pal.main, 0.12 + 0.1 * f.d); g.fill(); g.strokeStyle = rgba(S.pal.hi, 0.55); g.lineWidth = 1; g.stroke(); }
          g.restore(); for (const c of S.mem.cr) for (const p of c.ps) D.line(g, p, seg(t, c.t, c.t + 0.15), S.pal.hi, 1.3, 0.9); }
        D.flash(g, S.W, S.H, 0.85 * (1 - seg(t, 3.45, 3.9)) * (t >= 3.45), S.pal.hi);
      },
      title: titleAt(3.7)},
    god: {dur: 10, hero: {lift: [0, 1], flip: 6.1, flipLen: 0.6, aura: (S, t) => 0.35 * seg(t, 0.8, 4) + 0.4 * seg(t, 4, 6) * (t < 6) + bell(t, 6.1, 6.3, 9, 9.6), shake: (S, t) => (t > 4 && t < 6 ? 1 + 6 * seg(t, 4, 6) : 0)},
      init(S) {
        // glass breaking: straight cracks running out from the card, then rings joining them
        S.mem.hits = [1.4, 2.4, 3.3]; const M = Math.max(S.W, S.H);
        S.mem.cr = S.mem.hits.map((h, i) => { const out = [], n = [5, 6, 8][i];
          for (let j = 0; j < n; j++) { const a = (j + rnd(-0.3, 0.3)) / n * TAU + i * 0.37; out.push(...D.crack(S.cx + Math.cos(a) * S.cw * 0.45, S.cy + Math.sin(a) * S.ch * 0.45, a, M * (0.22 + i * 0.2) * rnd(0.8, 1.1), i ? 1 : 0, 0.22)); }
          if (i) for (let j = 0; j < 7 + i * 3; j++) { const a0 = rnd(0, TAU), a1 = a0 + rnd(0.3, 0.7), R = M * rnd(0.14, 0.2 + i * 0.12), pts = [];
            for (let q = 0; q <= 5; q++) { const a = lerp(a0, a1, q / 5), rr = R * rnd(0.96, 1.04); pts.push([S.cx + Math.cos(a) * rr, S.cy + Math.sin(a) * rr * 0.85]); } out.push(pts); }
          return {t: h, ps: out}; });
        S.mem.web = D.web(S.cx, S.cy, S.W, S.H, 16, 7).map((c) => Object.assign(c, {vx: 0, vy: 0, r: 0, vr: rnd(-3, 3), go: 6.0 + c.ri * 0.05 + rnd(0, 0.06)}));
        S.mem.web.forEach((c) => { const a = Math.atan2(c.y - S.cy, c.x - S.cx), v = rnd(80, 260) * (1 + c.ri * 0.2); c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v - rnd(40, 160); });
        S.mem.motes = Array.from({length: 70}, () => ({x: rnd(0, S.W), y: rnd(0, S.H), s: rnd(2, 6), v: rnd(10, 40), p: rnd(0, TAU)}));
      },
      cues: (S) => [[0, () => { A.drone({dur: 6, fs: ["C2", "G2"], vol: 0.12, a: 1.5, rel: 0.1}); A.noise({dur: 0.8, f0: 5000, f1: 1500, q: 0.6, shape: "swell", vol: 0.06}); }],
        [0.9, () => A.chain({vol: 0.06})], [1.02, () => A.chain({vol: 0.05})], [1.15, () => A.chain({vol: 0.06})],
        ...S.mem.hits.map((h, i) => [h, (S) => { A.boom({vol: 0.35 + i * 0.1, f0: 100, f1: 35, dur: 1.4}); A.crack({vol: 0.3 + i * 0.05}); A.crack({at: 0.08, vol: 0.2}); A.gong({f: ["C2", "D2", "E2"][i], vol: 0.06, dur: 3}); A.chain({at: 0.05, vol: 0.06});
          S.shake = 14 + i * 6; spark(S, S.cx, S.cy, 50 + i * 30, [S.pal.main, S.pal.hi], 500); S.mem.lastHit = S.t; }]),
        [4, () => { A.choir({fs: ["C3", "G3", "C4", "D4", "G4"], dur: 2.05, vol: 0.07, a: 1.6, rel: 0.05}); A.riser({dur: 2, vol: 0.18, p0: 130, p1: 1046}); }],
        ...Array.from({length: 8}, (_, i) => [4.1 + i * 0.22, () => A.crack({vol: 0.06 + i * 0.012})]),
        [6, (S) => { A.glass({n: 34, vol: 0.06, spread: 1.6}); A.boom({vol: 0.65, f0: 140, f1: 30, dur: 2.6}); landing(S, 0.1, "god"); S.shake = 30; spark(S, S.cx, S.cy, 260, [S.pal.main, S.pal.hi, "#ffffff"], 1000); }],
        ...Array.from({length: 9}, (_, i) => [6.9 + i * 0.24, () => A.bell({f: MAJ[10 - i], vol: 0.03, dur: 2.2, pan: (i % 2 ? 0.5 : -0.5)})]),
        [9.25, (S) => back(S, 0)]],
      back(S, g, t) {
        if (t < 6) D.dim(g, S.W, S.H, dimOf(S, t, 0.9, 0.95), "#04040b");
        else { // the golden realm behind the glass
          const a = 1 - seg(t, 9.25, 9.95), gr = g.createRadialGradient(S.cx, S.cy, 0, S.cx, S.cy, Math.max(S.W, S.H) * 0.8);
          gr.addColorStop(0, rgba(S.pal.hi, 0.95)); gr.addColorStop(0.25, rgba(S.pal.main, 0.85)); gr.addColorStop(0.6, rgba(S.pal.alt, 0.55)); gr.addColorStop(1, rgba("#2a1604", 0.95));
          g.globalAlpha = a; g.fillStyle = "#2a1604"; g.fillRect(0, 0, S.W, S.H); g.fillStyle = gr; g.fillRect(0, 0, S.W, S.H); g.globalAlpha = 1;
          D.rays(g, S.cx, S.cy, 24, Math.max(S.W, S.H) * 0.8, 0.03, t * 0.1, ["#ffffff", S.pal.hi], 0.55 * a);
          for (const m of S.mem.motes) { m.y -= m.v * S.dt; if (m.y < -10) m.y = S.H + 10; g.globalAlpha = a * (0.5 + 0.5 * Math.sin(t * 3 + m.p)); g.drawImage(spriteOf("#fff2c4"), m.x - m.s * 2, m.y - m.s * 2, m.s * 4, m.s * 4); } g.globalAlpha = 1;
        }
        // light behind the cracks pushes through
        if (t < 6) { const push = seg(t, 1.4, 6); D.orb(g, S.cx, S.cy, S.ch * (0.6 + push), S.pal.main, 0.2 + 0.5 * push); }
      },
      front(S, g, t) {
        // the seal on the card: chains of light in an X and a lock, which break with the hits
        if (t < 6) {
          const k = eo(seg(t, 0.85, 1.25)), hw = S.cw / 2 * 1.15, hh = S.ch / 2 * 1.1, broken = S.mem.hits.filter((h) => t >= h).length;
          [[[-hw, -hh], [hw, hh]], [[hw, -hh], [-hw, hh]], [[-hw * 1.2, 0], [hw * 1.2, 0]]].forEach((L, i) => { if (i < broken) return; D.line(g, [[S.cx + L[0][0], S.cy + L[0][1]], [S.cx + L[1][0], S.cy + L[1][1]]], k, S.pal.main, 3, 0.85); });
          if (broken < 3) { D.ring(g, S.cx, S.cy, S.cw * 0.22 * k, 3, S.pal.hi, 0.9); D.ring(g, S.cx, S.cy, S.cw * 0.16 * k, 1.5, S.pal.main, 0.9); }
          // cracks across the whole screen, glowing brighter as the light pushes
          const glow = 0.6 + 0.4 * seg(t, 4, 6) + 0.3 * Math.sin(t * 30) * seg(t, 4.5, 6);
          for (const c of S.mem.cr) for (const p of c.ps) D.line(g, p, seg(t, c.t, c.t + 0.18), S.pal.hi, 1 + seg(t, 4, 6) * 1.2, glow);
          if (S.mem.lastHit) D.flash(g, S.W, S.H, 0.5 * (1 - seg(t, S.mem.lastHit, S.mem.lastHit + 0.25)), S.pal.hi);
        } else {
          // the glass falls away, the middle first
          for (const c of S.mem.web) { if (t < c.go) { drawCell(g, c, c.x, c.y, 0, 1); continue; } const dt = t - c.go;
            const x = c.x + c.vx * dt, y = c.y + c.vy * dt + 700 * dt * dt, r = c.vr * dt, s = 1 + dt * dt * 1.6; if (y - 200 > S.H || dt > 1.6) continue; drawCell(g, c, x, y, r, s, null, null, 1 - seg(dt, 0.5, 1.4)); }
          D.flash(g, S.W, S.H, 1 - seg(t, 6, 6.6), "#fffaf0");
          if (t > 6.8 && t < 9 && Math.random() < 0.5) rain(S, 2, ["#ffffff", S.pal.hi]);
        }
      },
      title: titleAt(6.9)},
    sup: {dur: 10, hero: {lift: [0, 0.9], flip: 6.1, flipLen: 0.6, aura: (S, t) => 0.3 + 0.5 * seg(t, 1, 5.8) * (t < 5.8) + bell(t, 6.1, 6.3, 9, 9.6), shake: (S, t) => (t > 0.9 && t < 1.8 ? 7 : t > 4 && t < 5.8 ? 2 + 6 * seg(t, 4, 5.8) : 0)},
      init(S) { S.mem.ultra = S.pal.ultra; S.mem.web = D.web(S.cx, S.cy, S.W, S.H, 18, 7).map((c, i) => Object.assign(c, {col: S.pal.rainbow[i % S.pal.rainbow.length], go: 6.1 + c.ri * 0.045 + rnd(0, 0.05), vr: rnd(-4, 4)}));
        S.mem.web.forEach((c) => { const a = Math.atan2(c.y - S.cy, c.x - S.cx), v = rnd(120, 340) * (1 + c.ri * 0.2); c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v - rnd(60, 200); });
        S.mem.beams = Array.from({length: 8}, (_, i) => ({a: i / 8 * TAU + 0.2, t: 1.2 + i * 0.32, col: S.pal.rainbow[i % S.pal.rainbow.length]})); },
      cues: (S) => [[0, () => { A.drone({dur: 5.8, fs: ["D2", "A2"], vol: 0.11, a: 1.2, rel: 0.1}); A.noise({dur: 0.8, f0: 6000, f1: 2000, q: 0.6, shape: "swell", vol: 0.08}); }],
        [0.9, () => { A.chain({vol: 0.05}); A.crack({vol: 0.2}); }],
        ...S.mem.beams.map((b, i) => [b.t, () => { A.bell({f: LYD[i + 1], vol: 0.045, dur: 2.4, pan: Math.cos(b.a) * 0.7}); A.noise({dur: 0.3, f0: 2000, f1: 7000, q: 1.4, shape: "rise", vol: 0.04}); }]),
        [4, () => { A.choir({fs: ["D3", "A3", "E4", "G#4"], dur: 1.85, vol: 0.065, a: 1.4, rel: 0.05}); A.riser({dur: 1.8, vol: 0.2, p0: 147, p1: 1175}); }],
        [5.8, () => { A.tone({f: 2349, dur: 0.32, vol: 0.035}); A.tone({f: 2380, dur: 0.32, vol: 0.035}); }],
        [6.1, (S) => { A.glass({n: 40, vol: 0.06, spread: 1.8}); A.boom({vol: 0.7, f0: 160, f1: 30, dur: 2.8}); landing(S, 0.05, "sup"); S.shake = 38; spark(S, S.cx, S.cy, 420, S.pal.rainbow, 1250); }],
        [6.35, (S) => slam(S, 0)],
        ...(S.pal.ultra ? [[6.95, (S) => { A.boom({vol: 0.45, f0: 100, f1: 30}); A.glass({n: 16, vol: 0.04}); spark(S, S.cx, S.cy, 240, ["#ffd35a", "#fff7d6"], 1000); S.mem.u2 = 6.95; }]] : []),
        ...Array.from({length: 12}, (_, i) => [6.9 + i * 0.17, () => A.bell({f: LYD[10 - (i % 11)], vol: 0.028, dur: 2, pan: (i % 2 ? 0.6 : -0.6)})]),
        [9.25, (S) => back(S, 0)]],
      back(S, g, t) {
        if (t < 6.1) D.dim(g, S.W, S.H, dimOf(S, t, 0.8, 0.95), "#03040c");
        else { const a = 1 - seg(t, 9.25, 9.95); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, S.W, S.H); S.pal.rainbow.forEach((c, i) => gr.addColorStop(i / (S.pal.rainbow.length - 1), rgba(c, 0.55))); g.fillStyle = "#0b0a1a"; g.fillRect(0, 0, S.W, S.H); g.fillStyle = gr; g.fillRect(0, 0, S.W, S.H); g.globalAlpha = 1;
          D.orb(g, S.cx, S.cy, S.ch * 1.4, "#ffffff", 0.6 * a); D.rays(g, S.cx, S.cy, 36, Math.max(S.W, S.H) * 0.8, 0.026, t * 0.12, S.pal.rainbow, 0.7 * a);
          if (S.mem.u2) { const k = seg(t, S.mem.u2, S.mem.u2 + 1.2); D.ring(g, S.cx, S.cy, eo(k) * Math.max(S.W, S.H), 8, "#ffd35a", 1 - k); } }
        // beams from the screen's edges into a crystal round the card; it spins, splitting light into a spectrum
        if (t < 6.1) { const R = Math.max(S.W, S.H);
          S.mem.beams.forEach((b) => { const k = seg(t, b.t, b.t + 0.3); if (k <= 0) return; D.line(g, [[S.cx + Math.cos(b.a) * R, S.cy + Math.sin(b.a) * R], [S.cx, S.cy]], k, b.col, 2.5, 0.75 * (1 - seg(t, 5.7, 5.85))); });
          const sp = seg(t, 4, 5.8); if (sp > 0) D.rays(g, S.cx, S.cy, 7, R, 0.06, t * (0.5 + 4 * sp * sp), S.pal.rainbow, 0.55 * sp * (1 - seg(t, 5.75, 5.85))); }
      },
      front(S, g, t) {
        if (t < 6.1) { // the crystal: an octahedron, built in three layers, turning
          const build = [seg(t, 1, 1.8), seg(t, 2, 2.8), seg(t, 3, 3.8)], rot = t * 0.6 + 6 * Math.pow(seg(t, 4, 5.9), 2.2);
          build.forEach((k, L) => { if (k <= 0) return; const sc = (1.05 + L * 0.18), w = S.cw * 0.75 * sc, h = S.ch * 0.72 * sc;
            const V = [[0, -h, 0], [0, h, 0], [w, 0, 0], [-w, 0, 0], [0, 0, w], [0, 0, -w]].map(([x, y, z]) => { const c = Math.cos(rot * (L % 2 ? -1 : 1) + L), s = Math.sin(rot * (L % 2 ? -1 : 1) + L), X = x * c + z * s; return [S.cx + X, S.cy + y]; });
            const E = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]];
            E.forEach(([a, b], i) => D.line(g, [V[a], V[b]], clamp(k * 12 - i), S.pal.rainbow[(i + L) % S.pal.rainbow.length], 1.2, 0.7 * (1 - seg(t, 5.8, 6.1)))); });
          const ec = bell(t, 5.8, 5.86, 6.04, 6.1); if (ec > 0) D.dim(g, S.W, S.H, 0.5 * ec, "#000");
        } else {
          for (const c of S.mem.web) { if (t < c.go) { drawCell(g, c, c.x, c.y, 0, 1, "rgba(6,6,18,.88)", c.col); continue; } const dt = t - c.go;
            const x = c.x + c.vx * dt, y = c.y + c.vy * dt + 700 * dt * dt, r = c.vr * dt, s = 1 + dt * dt * 1.6; if (y - 200 > S.H || dt > 1.6) continue; drawCell(g, c, x, y, r, s, "rgba(6,6,18,.88)", c.col, 1 - seg(dt, 0.5, 1.4)); }
          D.flash(g, S.W, S.H, 1 - seg(t, 6.1, 6.8), "#ffffff");
          if (S.mem.u2 && t >= S.mem.u2) D.flash(g, S.W, S.H, 0.6 * (1 - seg(t, S.mem.u2, S.mem.u2 + 0.5)), "#ffe9a8");
          if (t > 6.6 && t < 9.1 && Math.random() < 0.8) rain(S, S.mem.ultra ? 3 : 2, S.pal.rainbow);
        }
      },
      title: titleAt(6.35, "slam")}
  };
  function drawCell(g, c, x, y, r, s, fill, edge, al) {
    if (al != null && al <= 0) return;
    g.save(); g.globalAlpha = al == null ? 1 : al; g.translate(x, y); g.rotate(r); g.scale(s, s); g.beginPath(); c.pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath();
    g.fillStyle = fill || "rgba(6,6,16,.9)"; g.fill();
    const sh = g.createLinearGradient(-60, -60, 60, 60); sh.addColorStop(0, "rgba(255,255,255,.16)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(255,255,255,.08)"); g.fillStyle = sh; g.fill(); g.strokeStyle = edge ? rgba(edge, 0.9) : "rgba(255,240,200,.8)"; g.lineWidth = 1.4 / s; g.stroke();
    g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 4 / s; g.stroke(); g.restore();
  }
  function chips(S, n, big) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), z = rnd(4, big ? 16 : 9), x = S.cx + Math.cos(a) * S.cw * 0.45, y = S.cy + Math.sin(a) * S.ch * 0.45;
    S.parts.add({x: x, y: y, vx: Math.cos(a) * rnd(80, big ? 520 : 220), vy: Math.sin(a) * rnd(80, 300) - 120, ay: 900, life: rnd(0.8, 1.4), kind: "shard", col: S.pal.main, pts: [[0, -z], [z * 0.7, z * 0.4], [-z * 0.6, z * 0.5]], vr: rnd(-9, 9), fill: rgba("#ffffff", 0.35), edge: S.pal.hi, layer: "f", fin: 0.01}); } }

  /* =============================== 3. HEAVEN'S GATE ===============================
     Light from above: clouds part, gates of gold lock the card away and open on a sky, wings unfold from it. */
  // feathers drifting down from above, or (burst: speed) flung out from the card
  const feathers = (S, n, cols, burst) => { for (let i = 0; i < n; i++) { const p = {x: rnd(0, S.W), y: rnd(-80, -10), vx: rnd(-10, 10), vy: rnd(40, 90), life: rnd(3, 5), size: rnd(7, 13), col: pick(cols), kind: "feather", rot: rnd(-0.6, 0.6), ph: rnd(0, TAU), fin: 0.3, alpha: 0.9, layer: "f"};
    if (burst) { const a = rnd(0, TAU), v = rnd(0.3, 1) * burst; Object.assign(p, {x: S.cx + rnd(-40, 40), y: S.cy + rnd(-60, 60), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, drag: 0.03, ay: 40, fin: 0.05}); }
    S.parts.add(p); } };
  const harp = (notes, at, step, vol) => notes.forEach((f, i) => A.pluck({f: f, at: at + i * step, vol: vol || 0.05, pan: (i / notes.length - 0.5)}));
  // a wing of feathers from (x, y), folded (k 0: over the card) to spread (k 1)
  function wing(g, S, x, y, side, k, col, a) {
    if (a <= 0) return; g.save(); g.translate(x, y); g.scale(side, 1); g.rotate(lerp(-2.3, -0.35, eio(k)));
    const L = S.ch * 0.95;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const f = i / 8, len = L * (0.45 + 0.55 * (row === 0 ? 1 - f * 0.2 : 0.7 - f * 0.25)) * (1 - row * 0.22), ang = -0.25 + f * 1.55 * (0.4 + 0.6 * eio(k));
      g.save(); g.rotate(ang); g.translate(len * 0.5, 0); g.globalAlpha = a * (0.55 + row * 0.15); g.fillStyle = row ? "#ffffff" : col;
      g.beginPath(); g.ellipse(0, 0, len * 0.5, len * 0.085 * (1 + row * 0.2), 0, 0, TAU); g.fill();
      g.globalCompositeOperation = "lighter"; g.globalAlpha = a * 0.35; g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, len * 0.55, len * 0.12, 0, 0, TAU); g.fill(); g.globalCompositeOperation = "source-over"; g.restore(); }
    g.restore(); g.globalAlpha = 1;
  }
  // gates: two doors meeting at cx, open k (0 shut, 1 gone); 3 seals down the seam lit by lit (0..3)
  function gates(g, S, k, lit, col, seam) {
    if (k >= 1) return; const mid = S.cx;
    [-1, 1].forEach((side) => {
      // each door hangs on the screen's edge; opening squeezes it towards its hinge
      const dw = side < 0 ? mid : S.W - mid, sx = Math.max(0.001, 1 - eio(k));
      g.save(); if (side < 0) g.scale(sx, 1); else { g.translate(S.W, 0); g.scale(-sx, 1); }
      const gr = g.createLinearGradient(0, 0, dw, 0); gr.addColorStop(0, "#0e0802"); gr.addColorStop(1, k > 0 ? "#2c1b05" : "#3a2508");
      g.fillStyle = gr; g.fillRect(0, 0, dw + 1, S.H);
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.globalAlpha = 0.85;
      for (let r = 0; r < 3; r++) { const y = S.H * (0.06 + r * 0.31), h = S.H * 0.26; g.strokeRect(dw * 0.12, y, dw * 0.74, h); g.lineWidth = 1.5; g.strokeRect(dw * 0.17, y + 9, dw * 0.64, h - 18); g.lineWidth = 3;
        for (let q = 0; q < 6; q++) { g.beginPath(); g.arc(dw * (0.15 + q * 0.136), y + h + S.H * 0.022, 3, 0, TAU); g.fill(); } }
      g.lineWidth = 7; g.beginPath(); g.moveTo(dw - 3.5, 0); g.lineTo(dw - 3.5, S.H); g.stroke();
      // shade as it turns away
      g.globalAlpha = 0.6 * eio(k); g.fillStyle = "#000"; g.fillRect(0, 0, dw + 1, S.H);
      g.restore(); g.globalAlpha = 1;
    });
    // the seals, lit one by one, on the seam
    [S.cy - S.ch * 0.42, S.cy, S.cy + S.ch * 0.42].forEach((y, i) => { const on = clamp(lit - i), r = Math.min(S.cw, S.ch) * 0.2 * (i === 1 ? 1.4 : 1); if (k > 0.05) return;
      g.globalAlpha = 0.9; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(S.cx, y, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(S.cx, y, r * 0.7, 0, TAU); g.stroke();
      for (let s = 0; s < 8; s++) { const a = s / 8 * TAU + (on ? S.t * 0.6 : 0); g.beginPath(); g.moveTo(S.cx + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.lineTo(S.cx + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
      g.globalAlpha = 1; if (on > 0) { D.orb(g, S.cx, y, r * 1.8, col, on * 0.9); D.ring(g, S.cx, y, r, 2.5, "#ffffff", on); } });
    if (seam > 0) { g.globalCompositeOperation = "lighter"; const w = 2 + seam * 26, gr = g.createLinearGradient(S.cx - w, 0, S.cx + w, 0);
      gr.addColorStop(0, "rgba(255,240,200,0)"); gr.addColorStop(0.5, `rgba(255,250,235,${clamp(seam)})`); gr.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = gr; g.fillRect(S.cx - w, 0, w * 2, S.H); g.globalCompositeOperation = "source-over"; }
  }
  const heaven = {
    id: "heaven", name: "Heaven's Gate", blurb: "Divine light. Clouds part for a Mystical; for a Godly, golden gates lock the card away, unseal, open on a sky, and wings unfold from it. Super and Ultra get a stained-glass rose window that bursts.",
    tear: tear, deal: deal,
    flip(lv) { A.noise({at: 0, dur: 0.14, f0: 1800, f1: 4500, q: 0.7, vol: 0.05}); harp(lv ? ["C5", "E5", "G5", "C6"].slice(0, 2 + lv) : ["G5"], 0.03, 0.05, 0.05 + lv * 0.01); },
    done() { harp(["C5", "E5", "G5", "C6", "E6"], 0, 0.06, 0.045); },
    fake(lv) {
      const d = FAKE_LEN[lv];
      return {dur: d,
        cues: (S) => [[0, () => { A.choir({fs: lv >= 3 ? ["D4", "A4", "E5"] : ["C4", "G4", "E5"], dur: d - 0.5, vol: 0.035 + lv * 0.008, a: d * 0.55, rel: 0.05}); harp(["C5", "E5", "G5", "B5", "D6", "E6"].slice(0, 2 + lv), 0.2, 0.12, 0.04); }],
          ...(lv >= 2 ? [[1.0, () => A.bell({f: "C4", vol: 0.06, dur: 3})], [1.0, (S) => feathers(S, 18, ["#ffffff", "#fff3d1"])]] : []),
          [d - 0.5, () => A.suck({dur: 0.05, vol: 0.05})],
          [d - 0.45, (S) => { A.boom({vol: 0.3, f0: 110, f1: 40, dur: 1}); A.bell({f: lv >= 3 ? "D6" : "C6", vol: 0.05, dur: 2.4}); spark(S, S.cx, S.cy, 90 + lv * 30, lv >= 3 ? S.pal.rainbow : ["#ffffff", "#fff2c4", S.pal.main], 650); S.shake = 10; S.mem.pop = S.t; }]],
        back(S, g, t) { D.dim(g, S.W, S.H, 0.5 * eo(seg(t, 0, 0.4)) * (1 - seg(t, d - 0.3, d)));
          const col = lv >= 3 ? S.pal.rainbow[Math.floor(t * 6) % S.pal.rainbow.length] : "#fff3d1", k = seg(t, 0.2, d - 0.45);
          // a beam from above onto the pack
          g.globalCompositeOperation = "lighter"; const w = S.cw * (0.4 + 0.5 * k), gr = g.createLinearGradient(S.cx - w, 0, S.cx + w, 0); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.5, rgba(col, 0.45 * k)); gr.addColorStop(1, rgba(col, 0));
          g.fillStyle = gr; g.fillRect(S.cx - w, 0, w * 2, S.cy); g.globalCompositeOperation = "source-over"; D.orb(g, S.cx, S.cy, S.ch * (0.6 + k * 0.4), S.pal.main, 0.4 * k); },
        front(S, g, t) {
          // seams of light up the pack
          const k = seg(t, 0.2, d - 0.45); for (let i = 0; i < 2 + lv; i++) { const x = S.cx + (i / (1 + lv) - 0.5) * S.cw * 0.7; D.line(g, [[x, S.cy + S.ch / 2], [x + rnd(-2, 2), S.cy - S.ch / 2]], seg(k, i * 0.15, i * 0.15 + 0.4), "#fff6dc", 1.5, 0.8 * (1 - seg(t, d - 0.45, d - 0.3))); }
          if (lv >= 2) { const h = seg(t, 1, 1.5) * (1 - seg(t, d - 0.45, d - 0.3)); D.ring(g, S.cx, S.cy - S.ch * 0.62, S.cw * 0.42, 4, lv >= 3 ? S.pal.rainbow[Math.floor(t * 5) % S.pal.rainbow.length] : "#ffe7a1", h, 0.28); }
          if (S.mem.pop) { const k2 = seg(t, S.mem.pop, S.mem.pop + 0.45); D.flash(g, S.W, S.H, 0.75 * (1 - k2), "#fff8e6"); D.ring(g, S.cx, S.cy, eo(k2) * S.ch * 2, 5, "#ffffff", 1 - k2); }
        },
        pk(S, t) { packFx(S, t, 1 + 8 * seg(t, 0.4, d - 0.45), 0.9 * seg(t, 0.2, d - 0.45), lv >= 3 ? t * 120 : null); }
      };
    },
    god: {dur: 10, hero: {lift: [0, 0.6], flip: 6.6, flipLen: 0.6, aura: (S, t) => bell(t, 6.2, 6.5, 9, 9.6), y: (S, t) => -14 * seg(t, 6.2, 7.4)},
      cues: (S) => [[0, () => { A.noise({dur: 0.5, f0: 200, f1: 1200, q: 0.6, shape: "rise", vol: 0.12}); A.drone({dur: 6.1, fs: ["C2", "G2"], vol: 0.12, a: 1, rel: 0.1}); }],
        [0.95, (S) => { A.boom({vol: 0.55, f0: 80, f1: 30, dur: 2}); A.chain({vol: 0.06}); A.noise({dur: 0.4, f0: 600, f1: 150, ft: "lowpass", vol: 0.2}); S.shake = 16; }],
        ...[1.5, 2.5, 3.5].map((h, i) => [h, (S) => { A.gong({f: ["G2", "C3", "E3"][i], vol: 0.1, dur: 4}); A.bell({f: ["G5", "C6", "E6"][i], vol: 0.05, dur: 3}); A.choir({fs: [["C4", "G4"], ["C4", "E4", "G4"], ["C4", "E4", "G4", "C5"]][i], dur: 1.2, vol: 0.04, a: 0.1}); S.shake = 6; }]),
        [4.2, () => { A.choir({fs: ["C3", "G3", "C4", "E4", "G4"], dur: 2.05, vol: 0.075, a: 1.6, rel: 0.05}); A.riser({dur: 1.95, vol: 0.18, p0: 130, p1: 1046}); A.noise({dur: 2, f0: 80, f1: 200, ft: "lowpass", shape: "swell", vol: 0.25}); }],
        [6.2, (S) => { A.boom({vol: 0.65, f0: 130, f1: 30, dur: 2.6}); landing(S, 0.05, "god"); harp(["C5", "E5", "G5", "C6", "E6", "G6", "C7"], 0.2, 0.06, 0.05); S.shake = 26;
          feathers(S, 50, ["#ffffff", "#fff3d1", "#ffe6a3"], 480); spark(S, S.cx, S.cy, 220, ["#ffffff", S.pal.hi, S.pal.main], 900); }],
        [7.4, (S) => { A.bell({f: "C7", vol: 0.04, dur: 3}); feathers(S, 24, ["#ffffff", "#fff3d1"]); }],
        ...Array.from({length: 8}, (_, i) => [7.6 + i * 0.2, () => A.bell({f: MAJ[10 - i], vol: 0.03, dur: 2.2, pan: (i % 2 ? 0.5 : -0.5)})]),
        [9.25, (S) => back(S, 0)]],
      back(S, g, t) {
        if (t < 4.8) D.dim(g, S.W, S.H, dimOf(S, t, 0.5, 0.96), "#05040a");
        else { const a = 1 - seg(t, 9.25, 9.95), gr = g.createRadialGradient(S.cx, S.cy - S.ch * 0.3, 0, S.cx, S.cy, Math.max(S.W, S.H) * 0.85);
          gr.addColorStop(0, rgba("#fffaf0", 0.98)); gr.addColorStop(0.22, rgba(S.pal.hi, 0.9)); gr.addColorStop(0.55, rgba(S.pal.main, 0.6)); gr.addColorStop(1, rgba("#3a2205", 0.95));
          g.globalAlpha = a; g.fillStyle = "#3a2205"; g.fillRect(0, 0, S.W, S.H); g.fillStyle = gr; g.fillRect(0, 0, S.W, S.H); g.globalAlpha = 1;
          D.rays(g, S.cx, S.cy - S.ch * 0.2, 30, Math.max(S.W, S.H) * 0.85, 0.028, t * 0.08, ["#ffffff", S.pal.hi], 0.6 * a);
          const wa = seg(t, 6.2, 6.4) * (1 - seg(t, 8.8, 9.25)); wing(g, S, S.cx - S.cw * 0.18, S.cy - S.ch * 0.12, -1, seg(t, 6.3, 7.5), S.pal.hi, wa); wing(g, S, S.cx + S.cw * 0.18, S.cy - S.ch * 0.12, 1, seg(t, 6.3, 7.5), S.pal.hi, wa); }
      },
      front(S, g, t) {
        if (t < 6.2) { const shut = eo(seg(t, 0.35, 0.95)), op = seg(t, 4.8, 6.2);
          g.save(); if (shut < 1) { g.beginPath(); const w = S.W * 0.5 * shut; g.rect(0, 0, w, S.H); g.rect(S.W - w, 0, w, S.H); g.clip(); }
          gates(g, S, op, (t >= 1.5) + (t >= 2.5) + (t >= 3.5), S.pal.main, seg(t, 3.6, 4.8) * 0.6 + 0.4 * (t >= 4.8)); g.restore();
        }
        // before the wings open they lie folded over the card
        if (t >= 6.2) { D.flash(g, S.W, S.H, 1 - seg(t, 6.2, 6.9), "#fffaf0"); const k = seg(t, 6.3, 7.5); if (k < 1) { wing(g, S, S.cx - S.cw * 0.18, S.cy - S.ch * 0.12, -1, k, S.pal.hi, 1 - k); wing(g, S, S.cx + S.cw * 0.18, S.cy - S.ch * 0.12, 1, k, S.pal.hi, 1 - k); }
          const hl = seg(t, 7.2, 7.7) * (1 - seg(t, 9.1, 9.5)); D.ring(g, S.cx, S.cy - S.ch * 0.64, S.cw * 0.4, 5, "#fff3c0", hl, 0.26); }
      },
      title: titleAt(7.3)}
  };
  /* ---------- the chimes: Epic, Insane and Legendary get no animation, only a chime of their own ---------- */
  const chime = {
    // (Common to Rare: a flick and one small tink)
    low() { A.noise({at: 0, dur: 0.09, f0: 3000, f1: 6500, q: 0.9, vol: 0.06}); A.bell({f: "E6", at: 0.03, vol: 0.028, dur: 1.1}); },
    // Epic: two crystal notes rising, a shimmer after
    epic() { A.noise({at: 0, dur: 0.09, f0: 3000, f1: 6500, q: 0.9, vol: 0.06}); A.bell({f: "B5", at: 0.03, vol: 0.045, dur: 1.8}); A.bell({f: "E6", at: 0.15, vol: 0.05, dur: 2.2});
      A.noise({at: 0.15, dur: 0.9, f0: 7000, f1: 9000, q: 2, shape: "swell", vol: 0.018, wet: 0.6}); },
    // Insane: a quick three-note run up, a sparkle on top and a warm note under it
    insane() { A.noise({at: 0, dur: 0.09, f0: 3000, f1: 6500, q: 0.9, vol: 0.06}); ["E6", "G#6", "B6"].forEach((f, i) => A.bell({f: f, at: 0.03 + i * 0.08, vol: 0.05, dur: 2.2, pan: (i - 1) * 0.4}));
      A.bell({f: "E7", at: 0.3, vol: 0.03, dur: 2.4}); A.tone({f: "E3", at: 0.03, dur: 1.4, vol: 0.05, type: "triangle", a: 0.02, wet: 0.5});
      for (let i = 0; i < 6; i++) A.bell({f: rnd(5000, 8000), at: 0.3 + i * 0.05, vol: 0.012, dur: 0.5, pan: rnd(-0.7, 0.7)}); },
    // Legendary: a four-note chord in glass, a soft low hit and a longer ring
    legend() { A.noise({at: 0, dur: 0.09, f0: 3000, f1: 6500, q: 0.9, vol: 0.06}); A.boom({at: 0.02, vol: 0.14, f0: 90, f1: 40, dur: 0.9});
      ["B5", "E6", "G#6", "B6", "E7"].forEach((f, i) => A.bell({f: f, at: 0.03 + i * 0.07, vol: 0.05, dur: 2.8, pan: (i - 2) * 0.3}));
      A.pad({fs: ["E4", "B4", "G#5"], at: 0.05, dur: 1.8, vol: 0.02, a: 0.05, cut: [2000, 4000]}); A.glass({at: 0.35, n: 6, vol: 0.02, spread: 0.6}); }
  };
  return {tear: tear, deal: deal, chime: chime, done: shattered.done,
    // the pack's fake-out: lv 1 Mystical, 2 Godly (Heaven's Gate), 3 Super, 4 Ultra
    fake: (lv) => (lv === 2 ? heaven.fake(2) : shattered.fake(lv)),
    myst: shattered.myst, god: heaven.god, sup: shattered.sup};
})();

// (sound only while the Packs' sound is on)
PKFX.A.gate = () => pkSoundOn();
// @end part

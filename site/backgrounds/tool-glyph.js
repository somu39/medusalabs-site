/* BACKGROUND: "ASCII Render"  (Tools page; glyph-grid style, studied from glyph-animals.html)
   A sculptable donut drawn entirely in text characters, and it is a small poster for your three tools:
   - SHOT SCULPT CLUSTER: a soft-falloff handle pulls the surface out, with the same heat-map idea as the tool (violet -> pink -> orange).
     The handle follows your cursor, sticks to the surface as the donut spins, and idles along its own path when you are elsewhere. Click = a big pull + ripple.
   - MEDUSA RENDER MANAGER: three render "buckets" sweep the shape in a spiral (orange bracket frames, noisy glyphs while rendering). Finished buckets turn
     into the full-colour final image and slowly fall back to the dim live preview, so a bright band keeps sweeping around.
   - MIXAMO SEQUENCER: the little status lines in the corner count the clip frame, like a timeline.
   RENDERING: Canvas2D. Every cell raymarches a small signed-distance donut (lumps + the handle's gaussian pull), shades it, and picks a glyph from a density
   ramp; cursor motion sheds fading dots like the reference. Pauses when off screen. prefers-reduced-motion: one finished still frame.
   Select it with ?bg=tool-glyph */
(window.MedusaBG = window.MedusaBG || {})['tool-glyph'] = {
  label: 'ASCII Render',
  start(cv, reduce, api) {
    const ctx = cv.getContext('2d', { alpha: false });
    const T = window.MedusaTheme || { light: false, bg: '#07070a' };
    const LIGHT = !!T.light;
    const host = cv.parentElement;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
    const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const BG = hexRGB(T.bg && T.bg.length === 7 ? T.bg : '#07070a');
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const css = (c) => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
    /* heat-map colours = the site's gradient (violet, pink, orange); darker versions for the light theme */
    const STOPS = LIGHT ? [[92, 60, 214], [214, 36, 84], [222, 112, 14]] : [[124, 92, 255], [255, 77, 109], [255, 162, 77]];
    const KARMA = LIGHT ? [206, 92, 6] : [255, 170, 60];
    const HOT = LIGHT ? [110, 34, 0] : [255, 240, 205];
    const INK = LIGHT ? [38, 35, 47] : [200, 205, 235];
    const heatCol = (h) => { const f = clamp(h, 0, 1) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, f | 0); return mix(STOPS[i], STOPS[i + 1], f - i); };
    const RAMP = ' .:-=+*#%@', PREV = '.:-=+*#%', NOISE = '#%@&$0123';
    const FONT = 'ui-monospace, "Geist Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

    /* ---------- geometry of the shape (object space) ---------- */
    const TR = 1.0, TT = 0.42, D = 4.6, BOUND = 1.95;     // donut major radius, tube radius, camera distance, bounding sphere
    const SIG = 0.40, INV2S2 = 1 / (2 * SIG * SIG), INV2H = 1 / (2 * 0.62 * 0.62);
    const H = { x: 1, y: 0, z: 0 };                      // handle position (object space)
    let amp = 0.16, time = 0, spin = 0;
    const lump = { a: 0, b: 0, c: 0 };
    const map = (x, y, z) => {
      const q = Math.sqrt(x * x + z * z) - TR;
      let d = Math.sqrt(q * q + y * y) - TT;
      d -= 0.04 * Math.sin(3 * x + lump.a) * Math.sin(3 * y + lump.b) * Math.sin(3 * z + lump.c);
      const dx = x - H.x, dy = y - H.y, dz = z - H.z;
      return d - amp * Math.exp(-(dx * dx + dy * dy + dz * dz) * INV2S2);
    };

    /* ---------- layout ---------- */
    let W = 1, Ht = 1, dpr = 1, cw = 12, ch = 17, cols = 0, rows = 0, cx = 0, cy = 0, pxu = 100, wide = true;
    let hit, gl, lum, heat, fGl, fLum, fHeat, fT, energy, energyTmp, bucketOf;
    let grid = null, buckets = [], stars = [];
    const size = () => {
      const r = cv.getBoundingClientRect();
      W = Math.max(1, r.width); Ht = Math.max(1, r.height); dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(Ht * dpr);
      cw = clamp(Math.round(W / 110), 7, 15); ch = Math.round(cw * 1.45);
      cols = Math.ceil(W / cw); rows = Math.ceil(Ht / ch);
      wide = W > 820;
      cx = wide ? W * 0.76 : W * 0.5; cy = wide ? Ht * 0.52 : Ht * 0.74;
      const Rpx = wide ? Math.min(W * 0.22, Ht * 0.35) : Math.min(W * 0.34, Ht * 0.22);
      pxu = Rpx / 1.42;
      const n = cols * rows;
      hit = new Uint8Array(n); gl = new Uint8Array(n); lum = new Float32Array(n); heat = new Float32Array(n);
      fGl = new Uint8Array(n); fLum = new Float32Array(n); fHeat = new Float32Array(n); fT = new Float32Array(n).fill(-1e9);
      energy = new Float32Array(n); energyTmp = new Float32Array(n); bucketOf = new Int16Array(n).fill(-1);
      /* backdrop: page colour + a faint cell grid, painted once */
      grid = document.createElement('canvas'); grid.width = cv.width; grid.height = cv.height;
      const g = grid.getContext('2d'); g.fillStyle = css(BG); g.fillRect(0, 0, grid.width, grid.height);
      g.strokeStyle = LIGHT ? 'rgba(30,34,60,.06)' : 'rgba(255,255,255,.04)'; g.lineWidth = 1; g.beginPath();
      for (let i = 0; i <= cols; i++) { const x = Math.round(i * cw * dpr) + .5; g.moveTo(x, 0); g.lineTo(x, grid.height); }
      for (let j = 0; j <= rows; j++) { const y = Math.round(j * ch * dpr) + .5; g.moveTo(0, y); g.lineTo(grid.width, y); }
      g.stroke();
      stars = Array.from({ length: Math.round(W * Ht / 5200) }, (_, i) => ({ c: (hash(i, 1, 9) * cols) | 0, r: (hash(i, 2, 9) * rows) | 0, p: hash(i, 3, 9) * 40, s: hash(i, 4, 9) }));
      /* render buckets: ~100 px tiles over the shape's bounding area, taken from the middle outward like Karma's spiral order */
      const bc = Math.max(5, Math.round(104 / cw)), br = Math.max(3, Math.round(104 / ch));
      const ext = 2.15 * pxu, c0 = Math.max(0, Math.floor((cx - ext) / cw)), c1 = Math.min(cols, Math.ceil((cx + ext) / cw));
      const r0 = Math.max(0, Math.floor((cy - ext) / ch)), r1 = Math.min(rows, Math.ceil((cy + ext) / ch));
      buckets = [];
      for (let r = r0; r < r1; r += br) for (let c = c0; c < c1; c += bc) {
        const b = { c0: c, r0: r, c1: Math.min(cols, c + bc), r1: Math.min(rows, r + br) };
        b.d = Math.hypot(((b.c0 + b.c1) / 2) * cw - cx, ((b.r0 + b.r1) / 2) * ch - cy); buckets.push(b);
      }
      buckets.sort((a, b) => a.d - b.d); buckets.forEach((b, i) => { for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) bucketOf[r * cols + c] = i; });
      sweep.next = 0; sweep.w.forEach((w) => { w.on = false; });
      if (reduce) still();
    };

    /* ---------- pointer ---------- */
    const ptr = { x: 0, y: 0, in: false, last: -9, px: 0, py: 0, down: 0 };
    const gaze = { x: 0, y: 0 };
    const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
    const stamp = (x, y, radius, amount) => {
      const ci = Math.floor(x / cw), cj = Math.floor(y / ch);
      for (let j = cj - radius; j <= cj + radius; j++) for (let i = ci - radius; i <= ci + radius; i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const d = Math.hypot(i - ci, (j - cj) * 1.4); if (d > radius + .5) continue;
        const k = j * cols + i; energy[k] = Math.min(1.6, energy[k] + amount * (1 - d / (radius + 1)));
      }
    };
    const onMove = (e) => {
      const [x, y, r] = local(e); const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      ptr.in = inside; if (!inside) return;
      const fx = ptr.have ? ptr.px : x, fy = ptr.have ? ptr.py : y, sp = Math.hypot(x - fx, y - fy);
      ptr.have = true; ptr.px = ptr.x = x; ptr.py = ptr.y = y; ptr.last = time;
      const n = Math.min(8, Math.ceil(sp / (cw * .7))), amt = Math.min(.55, sp / 80);
      if (amt > .02) for (let i = 1; i <= n; i++) stamp(fx + (x - fx) * i / n, fy + (y - fy) * i / n, 0, amt);
    };
    const onDown = (e) => {
      if (e.target && e.target.closest && e.target.closest('a,button')) return;
      const [x, y, r] = local(e); if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      ptr.down = 1; stamp(x, y, 7, .9);
      const ring = 9; for (let a = 0; a < 40; a++) { const th = a / 40 * Math.PI * 2; stamp(x + Math.cos(th) * ring * cw, y + Math.sin(th) * ring * cw * .7, 1, .5); }
    };
    const onLeave = () => { ptr.in = false; };

    /* ---------- live frame: raymarch every cell of the shape ---------- */
    let iM = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const mm = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
    const rx = (a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
    const ry = (a) => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
    const rz = (a) => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
    const LW = (() => { const v = [-.5, .62, -.6], l = Math.hypot(...v); return v.map((x) => x / l); })();
    let LO = [0, 0, 0];
    const cast = (px, py) => {                    // returns -1 (miss), else t; fills out.* with the hit position
      const ux = (px - cx) / pxu / D, vy = -(py - cy) / pxu / D, inv = 1 / Math.sqrt(ux * ux + vy * vy + 1);
      const dx = ux * inv, dy = vy * inv, dz = inv;
      const b = -D * dz, disc = b * b - (D * D - BOUND * BOUND); if (disc < 0) return null;
      const sq = Math.sqrt(disc), t1 = -b + sq; let t = -b - sq;
      const rdx = iM[0] * dx + iM[1] * dy + iM[2] * dz, rdy = iM[3] * dx + iM[4] * dy + iM[5] * dz, rdz = iM[6] * dx + iM[7] * dy + iM[8] * dz;
      const ox = -D * iM[2], oy = -D * iM[5], oz = -D * iM[8];
      let steps = 0, dmin = 1e9, mx = 0, my = 0, mz = 0;
      for (; steps < 34; steps++) {
        const x = ox + rdx * t, y = oy + rdy * t, z = oz + rdz * t, d = map(x, y, z);
        if (d < dmin) { dmin = d; mx = x; my = y; mz = z; }
        if (d < 0.003) return { hit: true, x, y, z, rdx, rdy, rdz, steps };
        t += d * 0.72; if (t > t1) break;
      }
      return { hit: false, x: mx, y: my, z: mz, rdx, rdy, rdz, steps, dmin };
    };
    const computeLive = () => {
      hit.fill(0);
      const ext = 2.2 * pxu, c0 = Math.max(0, Math.floor((cx - ext) / cw)), c1 = Math.min(cols - 1, Math.ceil((cx + ext) / cw));
      const r0 = Math.max(0, Math.floor((cy - ext) / ch)), r1 = Math.min(rows - 1, Math.ceil((cy + ext) / ch));
      const e = 0.012;
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
        const o = cast((i + .5) * cw, (j + .5) * ch); if (!o) continue;
        if (!o.hit) { if (o.dmin < .1) { const q = j * cols + i; hit[q] = 2; lum[q] = 1 - o.dmin / .1; const hx = o.x - H.x, hy = o.y - H.y, hz = o.z - H.z; heat[q] = clamp(Math.exp(-(hx * hx + hy * hy + hz * hz) * INV2H) * clamp(.55 + amp * 1.4, 0, 1), 0, 1); } continue; }
        const { x, y, z } = o;
        const nx = map(x + e, y - e, z - e) - map(x - e, y - e, z + e) - map(x - e, y + e, z - e) + map(x + e, y + e, z + e);
        const ny = -map(x + e, y - e, z - e) - map(x - e, y - e, z + e) + map(x - e, y + e, z - e) + map(x + e, y + e, z + e);
        const nz = -map(x + e, y - e, z - e) + map(x - e, y - e, z + e) - map(x - e, y + e, z - e) + map(x + e, y + e, z + e);
        const nl = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), Nx = nx * nl, Ny = ny * nl, Nz = nz * nl;
        const diff = Math.max(0, Nx * LO[0] + Ny * LO[1] + Nz * LO[2]), fres = 1 - Math.max(0, -(Nx * o.rdx + Ny * o.rdy + Nz * o.rdz));
        const dx = x - H.x, dy = y - H.y, dz = z - H.z;
        const k = j * cols + i;
        let L = 0.07 + 0.8 * diff + 0.42 * fres * fres * fres; L *= 1 - 0.22 * (o.steps / 34);
        hit[k] = 1; lum[k] = clamp(L + (hash(i, j, Math.floor(time * 5)) - .5) * .05, 0, 1);
        heat[k] = clamp(Math.exp(-(dx * dx + dy * dy + dz * dz) * INV2H) * clamp(.55 + amp * 1.4, 0, 1), 0, 1);
        gl[k] = Math.min(9, Math.floor(lum[k] * 9.99));
      }
    };

    /* ---------- render buckets (Karma-style) ---------- */
    const sweep = { next: 0, hold: 0, w: [{ on: false, b: 0, t0: 0, dur: 0 }, { on: false, b: 0, t0: 0, dur: 0 }, { on: false, b: 0, t0: 0, dur: 0 }] };
    const finish = (bi) => {
      const b = buckets[bi]; for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) { const k = r * cols + c; if (hit[k] !== 1) continue; fGl[k] = gl[k]; fLum[k] = lum[k]; fHeat[k] = heat[k]; fT[k] = time; }
    };
    const hasShape = (bi) => { const b = buckets[bi]; for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) if (hit[r * cols + c] === 1) return true; return false; };
    const stepBuckets = () => {
      let busy = 0;
      for (const w of sweep.w) {
        if (w.on) { busy++; if (time - w.t0 >= w.dur) { finish(w.b); w.on = false; busy--; } }
        if (!w.on && sweep.next < buckets.length) {
          let bi = sweep.next++;
          while (bi < buckets.length && !hasShape(bi)) bi = sweep.next++;                // skip empty tiles instantly
          if (bi < buckets.length) { w.on = true; w.b = bi; w.t0 = time; w.dur = .09 + .1 * hash(bi, Math.floor(time), 5); busy++; }
        }
      }
      if (!busy && sweep.next >= buckets.length) { if (!sweep.hold) sweep.hold = time + .7; else if (time > sweep.hold) { sweep.next = 0; sweep.hold = 0; } }
    };

    /* ---------- drawing ---------- */
    let life = 4.4;
    const drawFrame = (allFinal) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(grid, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '600 ' + Math.round(ch * .74) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      /* twinkling stars */
      for (const s of stars) {
        const k = s.r * cols + s.c; if (hit[k]) continue;
        const tw = .5 + .5 * Math.sin(time * (.7 + s.s * 1.4) + s.p); if (tw < .35) continue;
        ctx.fillStyle = css(mix(BG, INK, .1 + .22 * tw * (.4 + s.s * .6)));
        ctx.fillText(s.s > .93 ? '+' : s.s > .6 ? '*' : '.', s.c * cw + cw / 2, s.r * ch + ch / 2 + 1);
      }
      /* cursor trail (fading dots) */
      const size = Math.max(2, Math.round(cw * .19));
      for (let k = 0; k < energy.length; k++) {
        const v = energy[k]; if (v < .12 || hit[k] === 1) continue;
        const i = k % cols, j = (k / cols) | 0, a = clamp(v * (.75 + .25 * Math.sin(time * 5 + hash(i, j, 3) * 40)), 0, 1);
        ctx.fillStyle = css(mix(BG, KARMA, .25 + .75 * a)); const s = v > .6 ? size + 1 : size;
        ctx.fillRect(Math.round(i * cw + cw * .5 - s / 2), Math.round(j * ch + ch * .6 - s / 2), s, s);
      }
      /* the shape (on phones it sits behind the text, so it is dimmed) */
      ctx.globalAlpha = wide ? 1 : .5;
      const act = new Set(); for (const w of sweep.w) if (w.on) act.add(w.b);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i; if (!hit[k]) continue;
        const x = i * cw, y = j * ch, L = lum[k], hv = heat[k];
        if (hit[k] === 2) {                                                 // soft edge: a faint dot just outside the surface
          ctx.fillStyle = css(mix(BG, mix(STOPS[0], heatCol(hv), .6), .16 + .34 * L)); ctx.fillText(L > .55 ? ':' : '.', x + cw / 2, y + ch / 2 + 1); continue;
        }
        if (act.has(bucketOf[k])) {                                        // being rendered right now: hot noisy glyphs
          ctx.fillStyle = css(mix(BG, KARMA, .2 + .12 * Math.sin(time * 30 + i * 3 + j))); ctx.fillRect(x + 1, y + 1, cw - 1, ch - 1);
          ctx.fillStyle = css(mix(KARMA, HOT, hash(i, j, Math.floor(time * 24)) * .8 + .2));
          ctx.fillText(NOISE[(hash(i, j, Math.floor(time * 30)) * NOISE.length) | 0], x + cw / 2, y + ch / 2 + 1);
          continue;
        }
        const age = allFinal ? 0 : time - fT[k];
        let fa = age < life ? (age < .15 ? age / .15 : 1 - smooth(life - 1, life, age)) : 0; if (allFinal) fa = 1;
        /* dim live preview */
        const pc = mix(BG, mix(STOPS[0], heatCol(hv), .5 + .3 * hv), .4 + .45 * L);
        if (fa < .98) {
          const g = PREV[Math.min(PREV.length - 1, (L * PREV.length * .98) | 0)];
          if (g !== ' ') { ctx.fillStyle = css(mix(pc, BG, fa)); ctx.fillText(g, x + cw / 2, y + ch / 2 + 1); }
        }
        if (fa > .02) {                                                    // final image: heat-map colour, filled cell, full density ramp
          const fl = fLum[k], hc = heatCol(fHeat[k]);
          ctx.fillStyle = css(mix(BG, hc, fa * (.1 + .24 * fl))); ctx.fillRect(x + 1, y + 1, cw - 1, ch - 1);
          const g = RAMP[fGl[k]];
          if (g !== ' ') { const gc = mix(hc, LIGHT ? [20, 10, 40] : [255, 255, 255], fl * fl * fl * .42); ctx.fillStyle = css(mix(BG, gc, fa * (.62 + .38 * fl))); ctx.fillText(g, x + cw / 2, y + ch / 2 + 1); }
        }
      }
      /* bucket brackets: corner marks with short arms, so empty tiles never look like boxes */
      ctx.fillStyle = css(KARMA);
      const put = (c, r, g) => ctx.fillText(g, c * cw + cw / 2, r * ch + ch / 2 + 1);
      for (const bi of act) {
        const b = buckets[bi], arm = 2;
        for (const [c, r, sx, sy] of [[b.c0, b.r0, 1, 1], [b.c1 - 1, b.r0, -1, 1], [b.c0, b.r1 - 1, 1, -1], [b.c1 - 1, b.r1 - 1, -1, -1]]) {
          put(c, r, '+');
          for (let q = 1; q <= arm; q++) { put(c + sx * q, r, '-'); put(c, r + sy * q, '|'); }
        }
      }
      ctx.globalAlpha = 1;
      /* corner read-out: one line per tool */
      if (wide) {
        ctx.font = '600 11px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        const frame = String(Math.floor(time * 24) % 10000).padStart(4, '0'), n = Math.min(buckets.length, sweep.next), push = (amp >= 0 ? '+' : '') + amp.toFixed(2);
        const lines = ['mix.seq   clip=idle_loop   f=' + frame, 'ssc.ctrl  handle=01   r=' + SIG.toFixed(2) + "  push=" + push, 'mrm.bkt   ' + String(n).padStart(3, '0') + '/' + String(buckets.length).padStart(3, '0') + '   ' + Math.round(100 * n / Math.max(1, buckets.length)) + '%'];
        ctx.fillStyle = css(mix(BG, INK, .55));
        lines.forEach((s, i) => ctx.fillText(s, W - 24, Ht - 24 - (lines.length - 1 - i) * 15));
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      }
    };

    /* ---------- simulation of the handle / spin ---------- */
    const hTarget = { x: 1, y: 0, z: 0 };
    const frame = (dt) => {
      time += dt; spin += dt * .3;
      lump.a = time * .5; lump.b = 1 - time * .4; lump.c = time * .3;
      const near = ptr.in && Math.hypot(ptr.x - cx, ptr.y - cy) < 2.0 * pxu;
      const gx = ptr.in ? clamp((ptr.x - cx) / (W * .5), -1, 1) : 0, gy = ptr.in ? clamp((ptr.y - cy) / (Ht * .5), -1, 1) : 0;
      gaze.x += (gx - gaze.x) * Math.min(1, dt * 2); gaze.y += (gy - gaze.y) * Math.min(1, dt * 2);
      const tilt = .95 + .1 * Math.sin(time * .3) + gaze.y * .28, roll = time * .12 + gaze.x * .4;
      iM = mm(mm(ry(-spin), rx(-tilt)), rz(-roll));
      LO = [iM[0] * LW[0] + iM[1] * LW[1] + iM[2] * LW[2], iM[3] * LW[0] + iM[4] * LW[1] + iM[5] * LW[2], iM[6] * LW[0] + iM[7] * LW[1] + iM[8] * LW[2]];
      let want = .24 + .06 * Math.sin(time * .9);
      if (near) {
        const o = cast(ptr.x, ptr.y); if (o) { hTarget.x = o.x; hTarget.y = o.y; hTarget.z = o.z; }
        want = .3 + .08 * Math.sin(time * 3);
      } else {                                                              // idle: the handle wanders along the surface on its own
        const th = time * .55, ph = time * 1.1, rr = TR + TT * Math.cos(ph);
        hTarget.x = rr * Math.cos(th); hTarget.y = TT * Math.sin(ph); hTarget.z = rr * Math.sin(th);
      }
      ptr.down = Math.max(0, ptr.down - dt * 1.6); if (ptr.down > 0 && near) want = .3 + .45 * ptr.down + .06;
      const k = Math.min(1, dt * (near ? 10 : 3));
      H.x += (hTarget.x - H.x) * k; H.y += (hTarget.y - H.y) * k; H.z += (hTarget.z - H.z) * k;
      amp += (want - amp) * Math.min(1, dt * 6);
      life += ((time - ptr.last < .5 && near ? 1.8 : 4.4) - life) * Math.min(1, dt * 3);
      /* trail diffusion */
      const e = energy, o = energyTmp, dec = Math.exp(-dt * 1.3);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const q = j * cols + i, l = i > 0 ? e[q - 1] : e[q], r = i < cols - 1 ? e[q + 1] : e[q], u = j > 0 ? e[q - cols] : e[q], d = j < rows - 1 ? e[q + cols] : e[q];
        o[q] = (e[q] * 4 + l + r + u + d) * .125 * dec;
      }
      energy = o; energyTmp = e;
      computeLive(); stepBuckets(); drawFrame(false);
    };
    function still() { time = 3; spin = .9; iM = mm(mm(ry(-spin), rx(-1)), rz(-.4)); LO = [iM[0] * LW[0] + iM[1] * LW[1] + iM[2] * LW[2], iM[3] * LW[0] + iM[4] * LW[1] + iM[5] * LW[2], iM[6] * LW[0] + iM[7] * LW[1] + iM[8] * LW[2]]; lump.a = 1.5; lump.b = .2; lump.c = .9; H.x = .8; H.y = .3; H.z = .9; amp = .3; computeLive(); drawFrame(true); }

    /* ---------- run ---------- */
    size();
    let raf = 0, vis = true, rt = 0, last = performance.now(), io = null;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 160); };
    addEventListener('resize', onResize);
    if (reduce) return () => { removeEventListener('resize', onResize); clearTimeout(rt); };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true }); host.addEventListener('pointerleave', onLeave);
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(([en]) => { vis = en.isIntersecting; }); io.observe(cv); }
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (!vis || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .05); last = now; frame(dt);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(rt); if (io) io.disconnect();
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); host.removeEventListener('pointerleave', onLeave);
    };
  }
};

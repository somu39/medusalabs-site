/* BACKGROUND: "ASCII Morph"  (Tools page; ASCII style, Canvas2D text grid)
   "ASCII Morph": a cloud of ~2,600 points drawn as glyphs (nearer = denser character; colour runs along the shape in the site gradient and flows over time).
   It morphs every few seconds between the things your tools are about, each point flying to its new place at its own speed so the change sweeps through like a wave:
   SCULPT (a sphere pulled by a soft handle = Shot Sculpt Cluster), CLOTH (a draped Vellum mesh), FLIP SPLASH (a crown splash with droplets),
   NODE NETWORK (a Houdini graph of nodes and wires), RENDER CAMERA (camera + frustum + image plane = Medusa Render Manager), MOTION RIG (a dancing skeleton = Mixamo Sequencer).
   MOUSE: the cursor repels the glyphs (they spring back) and the shape turns to face wherever you point. Click = scatter + jump to the next shape.
   Everything is drawn as monospace characters on a cell grid; glyphs are batched by colour (one fillStyle per palette step), so a frame is ~30 state changes.
   The left side is dimmed so the headline stays readable. Pauses off screen. prefers-reduced-motion: one still frame. Light theme = dark ink on paper.
   Select it with ?bg=tool-morph */
(window.MedusaBG = window.MedusaBG || {})['tool-morph'] = {
  label: 'ASCII Morph',
  start(cv, reduce, api) {
    const ctx = cv.getContext('2d', { alpha: false });
    const T = window.MedusaTheme || { light: false, bg: '#07070a' };
    const LIGHT = !!T.light, host = cv.parentElement;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
    const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const BG = hexRGB(T.bg && T.bg.length === 7 ? T.bg : '#07070a');
    const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    const css = (c) => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
    const STOPS = LIGHT ? [[92, 60, 214], [214, 36, 84], [222, 112, 14]] : [[124, 92, 255], [255, 77, 109], [255, 162, 77]];
    const WHITE = LIGHT ? [24, 20, 48] : [255, 255, 255];
    const INK = LIGHT ? [38, 35, 47] : [200, 205, 235];
    const FONT = 'ui-monospace, "Geist Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
    const CH = []; for (let i = 0; i < 128; i++) CH[i] = String.fromCharCode(i);

    let W = 1, Ht = 1, dpr = 1, cw = 12, ch = 17, cols = 1, rows = 1, wide = true, t = 0;
    let PAL = [], bins = [];
    /* colour ramp: page colour -> colors[0] -> ... -> last, n steps (index 0 is nearly invisible) */
    const ramp = (colors, n) => {
      const out = [];
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1); let c;
        if (u < .22) c = mix(BG, colors[0], u / .22);
        else { const f = (u - .22) / .78 * (colors.length - 1), i = Math.min(colors.length - 2, f | 0); c = mix(colors[i], colors[i + 1], f - i); }
        out.push(css(c));
      }
      return out;
    };
    const setPal = (p) => { PAL = p; bins = p.map(() => []); };
    const put = (c, r, code, k) => { if (c < 0 || r < 0 || c >= cols || r >= rows) return; bins[k].push((code * 4096 + r) * 4096 + c); };
    const shade = (c) => (wide ? .3 + .7 * smooth(.1, .5, c / cols) : .6);
    /* glyph atlas: every printable character in every palette colour, drawn once; a frame is then just drawImage per cell */
    let atlas = null, cwp = 8, chp = 12;
    const buildAtlas = () => {
      cwp = Math.max(1, Math.round(cw * dpr)); chp = Math.max(1, Math.round(ch * dpr));
      atlas = document.createElement('canvas'); atlas.width = 96 * cwp; atlas.height = PAL.length * chp;
      const g = atlas.getContext('2d'); g.font = '600 ' + Math.round(cw * 1.5 * dpr) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let k = 0; k < PAL.length; k++) { g.fillStyle = PAL[k]; for (let code = 33; code < 127; code++) g.fillText(CH[code], (code - 32) * cwp + cwp / 2, k * chp + chp / 2 + dpr * .5); }
    };
    const flush = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = css(BG); ctx.fillRect(0, 0, cv.width, cv.height);
      for (let k = 0; k < bins.length; k++) {
        const a = bins[k]; if (!a.length) continue; const sy = k * chp;
        for (let i = 0; i < a.length; i++) { const v = a[i], c = v % 4096, r = ((v / 4096) | 0) % 4096, code = (v / 16777216) | 0; if (code < 33) continue; ctx.drawImage(atlas, (code - 32) * cwp, sy, cwp, chp, Math.round(c * cw * dpr), Math.round(r * ch * dpr), cwp, chp); }
        a.length = 0;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const hud = (lines) => {
      if (!wide) return;
      ctx.font = '600 11px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = css(mix(BG, INK, .5));
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], W - 28, Ht - 40 + i * 14);
      ctx.textAlign = 'left';
    };
    const size = () => {
      const r = cv.getBoundingClientRect();
      W = Math.max(1, r.width); Ht = Math.max(1, r.height); dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(Ht * dpr);
      cw = clamp(Math.round(W / 110), 7, 15); ch = Math.round(cw * 1.45); cols = Math.ceil(W / cw); rows = Math.ceil(Ht / ch); wide = W > 820;
      buildAtlas(); onSize(); if (reduce) still();
    };
    const ptr = { in: false, x: 0, y: 0, c: 0, r: 0, have: false };
    const onMove = (e) => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      ptr.in = x >= 0 && y >= 0 && x <= b.width && y <= b.height; if (!ptr.in) return;
      ptr.x = x; ptr.y = y; ptr.c = x / cw; ptr.r = y / ch; ptr.have = true;
    };
    const onLeave = () => { ptr.in = false; };
    const onClick = (e) => {
      if (e.target && e.target.closest && e.target.closest('a,button,input,select')) return;
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (x < 0 || y < 0 || x > b.width || y > b.height) return; onPress(x / cw, y / ch, x, y);
    };

    const HN = 12, BN = 10, RAMPM = ' .:-=+*#%@', RL = RAMPM.length - 1;
    const pal = [];
    for (let h = 0; h < HN; h++) {
      const f = h / (HN - 1) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, f | 0), base = mix(STOPS[i], STOPS[i + 1], f - i);
      const rr = ramp([base, WHITE], BN); for (let b = 0; b < BN; b++) pal.push(rr[b]);
    }
    setPal(pal);
    const SH = ['SCULPT', 'CLOTH', 'FLIP SPLASH', 'NODE NETWORK', 'RENDER CAMERA', 'MOTION RIG'];
    const PIT = [.3, .5, .25, .3, .28, .06], YAW = [1.4, .7, 1.2, .9, .8, .55];
    const SUB = ['shot sculpt cluster', 'vellum cloth', 'flip fluid', 'houdini network', 'medusa render manager', 'mixamo sequencer'];
    let N = 2600, px, py, pz, tg, kk, ox, oy, hue, zb, hb, cnt, shape = 0, nextAt = 5.5, cx = 0, cy = 0, S = 100, yaw = 0, yo = 0, pit = .35, pcount = 0;
    const J = { head: [0, -.98, 0], neck: [0, -.74, 0], chest: [0, -.45, 0], pelvis: [0, -.02, 0], sl: [-.3, -.68, 0], sr: [.3, -.68, 0], el: [-.62, -.55, .1], er: [.58, -.4, .12], hl: [-.86, -.92, .15], hr: [.9, -.18, .1], hipl: [-.17, 0, 0], hipr: [.17, 0, 0], kl: [-.3, .45, .05], kr: [.36, .38, .2], fl: [-.3, .95, -.05], fr: [.55, .78, .25] };
    const JK = Object.keys(J);
    const BONES = [['neck', 'head'], ['neck', 'chest'], ['chest', 'pelvis'], ['neck', 'sl'], ['neck', 'sr'], ['sl', 'el'], ['el', 'hl'], ['sr', 'er'], ['er', 'hr'], ['pelvis', 'hipl'], ['pelvis', 'hipr'], ['hipl', 'kl'], ['kl', 'fl'], ['hipr', 'kr'], ['kr', 'fr']];
    const NM = 16, NODES = [], EDGES = [];
    for (let m = 0; m < NM; m++) { const y = 1 - 2 * (m + .5) / NM, rd = Math.sqrt(1 - y * y), th = m * 2.39996, R = .55 + .4 * hash(m, 3, 3); NODES.push([rd * Math.cos(th) * R, y * R, rd * Math.sin(th) * R]); EDGES.push([m, (m + 1) % NM], [m, (m + 5) % NM]); }
    const CORN = [[.75, -.55, -.75], [.75, .55, -.75], [.75, .55, .75], [.75, -.55, .75]];
    function gen(s, i, n) {
      const f = hash(i, 71, s), g = hash(i, 73, s), h3 = hash(i, 77, s);
      if (s === 0) {
        const y = 1 - 2 * (i + .5) / n, rd = Math.sqrt(1 - y * y), th = i * 2.39996, dx = rd * Math.cos(th), dz = rd * Math.sin(th);
        const hd = [.85, -.45, .3], hl = Math.hypot(hd[0], hd[1], hd[2]), dot = clamp((dx * hd[0] + y * hd[1] + dz * hd[2]) / hl, -1, 1), a = Math.acos(dot);
        const r = .7 + .95 * Math.exp(-a * a / (2 * .3 * .3)) + .03 * Math.sin(6 * dx + 4 * y);
        return [dx * r, y * r, dz * r];
      }
      if (s === 1) {
        const q = Math.floor(f * 22) / 21 * 2 - 1, fr = g * 2 - 1, vert = i & 1, x = (vert ? q : fr) * .95, z = (vert ? fr : q) * .95;
        return [x, .2 * Math.sin(2.6 * x + 4 * z) * (.35 + .65 * (x + 1) / 2) + .3 * z * z - .15 + (h3 - .5) * .02, z];
      }
      if (s === 2) {
        const jn = i % 10, th = f * 6.2832;
        if (jn < 5) { const hh = g, r = (.25 + .75 * Math.pow(hh, .8)) * (1 + .18 * Math.sin(th * 9)); return [Math.cos(th) * r, .5 - hh * 1.25 + (h3 - .5) * .04, Math.sin(th) * r]; }
        if (jn < 7) { const r = .3 + g * .9; return [Math.cos(th) * r, -.5 - h3 * .6, Math.sin(th) * r]; }
        const R = .55 + Math.floor(g * 4) * .28; return [Math.cos(th) * R, .52 + .02 * Math.sin(th * 5), Math.sin(th) * R];
      }
      if (s === 3) {
        if (i % 5 === 0) { const nd = NODES[(i / 5 | 0) % NM]; return [nd[0] + (f - .5) * .2, nd[1] + (g - .5) * .14, nd[2] + (h3 - .5) * .2]; }
        const e = EDGES[(i * 7) % EDGES.length], a = NODES[e[0]], b = NODES[e[1]]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
      if (s === 4) {
        const m = i % 10; let q;
        if (m < 4) { const c = CORN[m]; q = [-.8 + (c[0] + .8) * f, c[1] * f, c[2] * f]; }
        else if (m < 7) { const a = CORN[(i >> 3) & 3], b = CORN[((i >> 3) + 1) & 3]; q = [.75, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
        else if (m < 9) q = [.75, (f * 2 - 1) * .55, (g * 2 - 1) * .75];
        else if (f < .5) { const th = g * 6.2832; q = [-.7, Math.cos(th) * .14, Math.sin(th) * .14]; }
        else q = [-1.12 + g * .34, (h3 * 2 - 1) * .2, (f < .75 ? -.28 : .28)];
        return [q[0] + .18, q[1], q[2]];
      }
      const m = i % 12;
      if (m === 0) { const th = f * 6.2832, ph = Math.acos(g * 2 - 1), hd = J.head; return [hd[0] + .15 * Math.sin(ph) * Math.cos(th), hd[1] + .15 * Math.cos(ph), hd[2] + .15 * Math.sin(ph) * Math.sin(th)]; }
      if (m === 1) { const jt = J[JK[(i / 12 | 0) % JK.length]]; return [jt[0] + (f - .5) * .09, jt[1] + (g - .5) * .09, jt[2] + (h3 - .5) * .09]; }
      const bn = BONES[(i >> 1) % BONES.length], a = J[bn[0]], b = J[bn[1]]; return [a[0] + (b[0] - a[0]) * f + (g - .5) * .04, a[1] + (b[1] - a[1]) * f + (h3 - .5) * .04, a[2] + (b[2] - a[2]) * f];
    }
    function onSize() {
      N = wide ? 2600 : 1400;
      px = new Float32Array(N); py = new Float32Array(N); pz = new Float32Array(N); kk = new Float32Array(N); ox = new Float32Array(N); oy = new Float32Array(N); hue = new Float32Array(N);
      tg = []; for (let s = 0; s < SH.length; s++) { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const g = gen(s, i, N); a[i * 3] = g[0]; a[i * 3 + 1] = g[1]; a[i * 3 + 2] = g[2]; } tg.push(a); }
      for (let i = 0; i < N; i++) { px[i] = tg[shape][i * 3]; py[i] = tg[shape][i * 3 + 1]; pz[i] = tg[shape][i * 3 + 2]; kk[i] = 1.4 + hash(i, 1, 2) * 3.6; hue[i] = (i / N * 2) % 1; }
      zb = new Float32Array(cols * rows); hb = new Float32Array(cols * rows); cnt = new Uint8Array(cols * rows);
      cx = wide ? W * .73 : W * .5; cy = wide ? Ht * .5 : Ht * .76; S = wide ? Math.min(W * .19, Ht * .34) : Math.min(W * .28, Ht * .2);
    }
    function nextShape(burst) {
      shape = (shape + 1) % SH.length; nextAt = t + 5.5;
      if (burst) for (let i = 0; i < N; i++) { const a = hash(i, 29, shape) * 6.2832, m = .5 + hash(i, 31, shape) * 1.1; px[i] += Math.cos(a) * m; py[i] += Math.sin(a) * m; pz[i] += (hash(i, 37, shape) - .5) * m; ox[i] += Math.cos(a) * 160; oy[i] += Math.sin(a) * 160; }
    }
    function onPress() { nextShape(true); }
    function step(dt) {
      if (t > nextAt) nextShape(false);
      const T0 = tg[shape];
      for (let i = 0; i < N; i++) { const f = 1 - Math.exp(-dt * kk[i]); px[i] += (T0[i * 3] - px[i]) * f; py[i] += (T0[i * 3 + 1] - py[i]) * f; pz[i] += (T0[i * 3 + 2] - pz[i]) * f; }
      const yT = ((ptr.in ? ptr.x : cx) - cx) / W * 1.7 * .6, pT = PIT[shape] + ((ptr.in ? ptr.y : cy) - cy) / Ht * .55, k = Math.min(1, dt * 2.2);
      yo += (yT - yo) * k; pit += (pT - pit) * k; yaw = Math.sin(t * .5) * YAW[shape] + yo;
    }
    function paint() {
      const sy = Math.sin(yaw), cyw = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), Rr = Math.min(W, Ht) * (wide ? .2 : .26);
      zb.fill(1e9); cnt.fill(0); pcount = 0;
      for (let i = 0; i < N; i++) {
        const x = px[i] * cyw + pz[i] * sy; let z = -px[i] * sy + pz[i] * cyw; const y = py[i] * cp - z * sp; z = py[i] * sp + z * cp;
        const f = 3.4 / (3.4 + z), X = cx + x * f * S + ox[i], Y = cy + y * f * S + oy[i];
        if (ptr.in) {
          const dx = X - ptr.x, dy = Y - ptr.y, d = Math.hypot(dx, dy);
          if (d < Rr && d > 1e-3) { const w = 1 - d / Rr; ox[i] += dx / d * w * w * 14; oy[i] += dy / d * w * w * 14; }
        }
        ox[i] *= .93; oy[i] *= .93;
        const c = Math.floor(X / cw), r = Math.floor(Y / ch); if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const idx = r * cols + c; cnt[idx]++; if (z < zb[idx]) { zb[idx] = z; hb[idx] = hue[i]; }
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const idx = r * cols + c, n = cnt[idx]; if (!n) continue; pcount++;
        const near = clamp(1 - (zb[idx] + 1.3) / 2.6, 0, 1), I = clamp(.18 + near * .62 + Math.min(n - 1, 4) * .06, 0, 1), g = Math.floor(I * RL), sh = wide ? 1 : .5;
        const h = Math.floor(((hb[idx] + t * .06) % 1) * (HN - 1)), b = Math.floor(clamp(I * sh, 0, 1) * (BN - 1));
        put(c, r, RAMPM.charCodeAt(Math.max(1, g)), h * BN + b);
      }
    }
    function drawHud() { hud(['morph.shape  ' + SH[shape] + '  //  ' + SUB[shape], 'pts=' + N + '  cells=' + String(pcount).padStart(4, '0') + '  next ' + Math.max(0, nextAt - t).toFixed(1) + 's']); }
    function still() { t = 3; shape = 0; onSize(); yaw = .9; pit = .38; paint(); flush(); drawHud(); }

    size();
    let raf = 0, vis = true, rt = 0, last = performance.now(), io = null;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 160); };
    addEventListener('resize', onResize);
    if (reduce) return () => { removeEventListener('resize', onResize); clearTimeout(rt); };
    addEventListener('pointermove', onMove, { passive: true }); host.addEventListener('pointerleave', onLeave); host.addEventListener('click', onClick);
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(([en]) => { vis = en.isIntersecting; }); io.observe(cv); }
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (!vis || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .05); last = now; t += dt; step(dt); paint(); flush(); drawHud();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(rt); if (io) io.disconnect();
      removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); host.removeEventListener('click', onClick);
    };
  }
};

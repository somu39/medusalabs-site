/* BACKGROUND: "Data Rain"  (Tools page; ASCII style, Canvas2D text grid)
   "Data Rain": falling streams of glyphs in the site gradient (white head, pink, violet tail). Rows of hidden text run behind the rain: the names of your three
   tools. Whenever a drop passes over a letter it DECODES it for a moment, so the names flicker in and out like a terminal breaking a cipher.
   MOUSE: the cursor is a decoder lens. Rain is pushed out of a circle around it and the circle shows every hidden line, with a ring of marks on the edge;
   columns under the lens fall in slow motion. Click = a shock ring that expands, scrambles the rain and decodes everything it crosses.
   With the cursor away, a ghost lens drifts around the right side.
   Everything is drawn as monospace characters on a cell grid; glyphs are batched by colour (one fillStyle per palette step), so a frame is ~30 state changes.
   The left side is dimmed so the headline stays readable. Pauses off screen. prefers-reduced-motion: one still frame. Light theme = dark ink on paper.
   Select it with ?bg=tool-rain */
(window.MedusaBG = window.MedusaBG || {})['tool-rain'] = {
  label: 'Data Rain',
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

    const NP = 28;
    setPal(ramp([STOPS[0], STOPS[1], WHITE], NP).concat(ramp([STOPS[2], WHITE], NP)));
    const MSG = ['SHOT SCULPT CLUSTER', 'MEDUSA RENDER MANAGER', 'MIXAMO SEQUENCER', 'HOUDINI DIGITAL ASSETS', 'BUILT ON REAL SHOTS'];
    const UNITS = MSG.map((s) => s + '   //   ');
    const RAINCH = '01<>/\\|+=*#:;ABCDEFXYZ', RING = [58, 43, 42, 43];
    let ys, sp, ln, lit, rainK, rainC, shocks = [], lens = { x: 0, y: 0, R: 0 }, Rpx = 120, decoded = 0;
    const rc = (a, b, c) => RAINCH.charCodeAt(Math.floor(hash(a, b, c) * RAINCH.length));
    function seedCol(c, first) { ys[c] = first ? -Math.random() * rows * 1.5 : -Math.random() * 14; sp[c] = 7 + Math.random() * 14; ln[c] = 8 + ((Math.random() * 20) | 0); }
    function onSize() {
      ys = new Float32Array(cols); sp = new Float32Array(cols); ln = new Float32Array(cols); for (let c = 0; c < cols; c++) seedCol(c, true);
      lit = new Float32Array(cols * rows); rainK = new Int16Array(cols * rows); rainC = new Uint8Array(cols * rows);
      Rpx = clamp(Math.min(W, Ht) * .17, 90, 170);
    }
    function letterAt(c, r) {
      const rr = r - 3; if (rr < 0 || rr % 5) return 0; const m = rr / 5, u = UNITS[m % UNITS.length], n = u.length;
      const off = Math.floor(t * (m % 2 ? 2.2 : -2.6)) + m * 13, code = u.charCodeAt((((c + off) % n) + n) % n); return code === 32 ? 0 : code;
    }
    function onPress(c, r, x, y) { shocks.push({ x, y, t0: t }); if (shocks.length > 3) shocks.shift(); }
    function step(dt) {
      let tx, ty, tr;
      if (ptr.in) { tx = ptr.x; ty = ptr.y; tr = Rpx; } else { tx = W * .7 + Math.sin(t * .31) * W * .16; ty = Ht * .5 + Math.sin(t * .43 + 1) * Ht * .22; tr = Rpx * .8; }
      const k = Math.min(1, dt * (ptr.in ? 12 : 2)); lens.x += (tx - lens.x) * k; lens.y += (ty - lens.y) * k; lens.R += (tr - lens.R) * Math.min(1, dt * 4);
      for (let c = 0; c < cols; c++) {
        const slow = Math.abs((c + .5) * cw - lens.x) < lens.R * 1.05 ? .4 : 1, prev = Math.floor(ys[c]);
        ys[c] += sp[c] * slow * dt; const now = Math.floor(ys[c]);
        for (let r = prev + 1; r <= now; r++) if (r >= 0 && r < rows && letterAt(c, r)) lit[r * cols + c] = 1;
        if (ys[c] - ln[c] > rows) seedCol(c, false);
      }
      const dk = Math.exp(-dt * .8); for (let i = 0; i < lit.length; i++) lit[i] *= dk;
      shocks = shocks.filter((s) => t - s.t0 < 1.5);
    }
    function paint() {
      rainK.fill(-1);
      for (let c = 0; c < cols; c++) {
        const head = Math.floor(ys[c]), L = ln[c], sh = shade(c);
        for (let i = 0; i <= L; i++) {
          const r = head - i; if (r < 0) break; if (r >= rows) continue;
          const dd = Math.hypot((c + .5) * cw - lens.x, (r + .5) * ch - lens.y); if (dd < lens.R) continue;
          const b = i === 0 ? 1 : Math.pow(1 - i / L, 1.6) * .85, k = Math.floor(b * (NP - 1) * sh), idx = r * cols + c;
          if (k > rainK[idx]) { rainK[idx] = k; rainC[idx] = i === 0 ? rc(c, r, Math.floor(t * 14)) : rc(c, r, Math.floor(t * 2.2 + c * .37)); }
        }
      }
      let dec = 0, tot = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const idx = r * cols + c, sh = shade(c), lc = r >= 3 && (r - 3) % 5 === 0 ? letterAt(c, r) : 0;
        const dd = Math.hypot((c + .5) * cw - lens.x, (r + .5) * ch - lens.y), inLens = dd < lens.R;
        let sk = -1, sd = 0;
        for (let q = 0; q < shocks.length; q++) {
          const s = shocks[q], age = t - s.t0, e = Math.abs(Math.hypot((c + .5) * cw - s.x, (r + .5) * ch - s.y) - age * 620);
          if (e < ch * .9) { sk = Math.floor((1 - age / 1.5) * (NP - 1)); sd = 1; }
          else if (lc && e < 2600 && Math.hypot((c + .5) * cw - s.x, (r + .5) * ch - s.y) < age * 620) lit[idx] = Math.max(lit[idx], .9 * (1 - age / 1.5));
        }
        if (sd) { put(c, r, 35 + (hash(c, r, Math.floor(t * 20)) * 3 | 0) * 0 + ((c + r) % 3 === 0 ? 37 - 35 : 0), NP + Math.max(2, sk)); continue; }
        if (lens.R > 20 && Math.abs(dd - lens.R) < ch * .7) { put(c, r, RING[(c * 7 + r * 3 + Math.floor(t * 6)) & 3], NP + Math.floor(.8 * (NP - 1) * Math.max(sh, .6))); continue; }
        if (lc) {
          tot++; const v = Math.max(lit[idx] * .95, inLens ? .85 : 0, .09); if (v > .4) dec++;
          if (!(rainK[idx] >= 0 && !inLens && rainK[idx] / (NP - 1) > v + .15)) { put(c, r, lc, NP + Math.floor(v * (NP - 1) * Math.max(sh, inLens ? .9 : 0))); continue; }
        }
        if (inLens) { if (lens.R > 20 && ((c + r) & 1) === 0) put(c, r, 46, NP + 4); continue; }
        if (rainK[idx] >= 0) put(c, r, rainC[idx], rainK[idx]);
      }
      decoded = tot ? Math.round(100 * dec / tot) : 0;
    }
    function drawHud() { hud(['rain.cols ' + String(cols).padStart(3, '0') + '   lens r=' + String(Math.round(lens.R)).padStart(3, '0'), 'cipher.decoded ' + String(decoded).padStart(2, '0') + '%']); }
    function still() { t = 4; ptr.in = false; lens.R = Rpx * .8; lens.x = W * .7; lens.y = Ht * .5; for (let i = 0; i < 160; i++) { t += .05; step(.05); } paint(); flush(); drawHud(); }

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

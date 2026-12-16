/* AI Dev hero background: "Dot Morph"
   One swarm of dots that keeps re-forming into new shapes: rings, a neural network, a spiral, the letters "AI",
   waves and a lattice. Each dot has its own delay and curls along the way, so a change looks like a ripple.
   The cursor pushes dots aside; click to blow the swarm apart and watch it reassemble.
   Motion style: shape-shifting particle choreography (spring physics). */
(window.MedusaBG = window.MedusaBG || {})['dot-morph'] = {
  label: 'Dot Morph',
  start(cv, reduce) {
    const h = window.MedusaHalftone(cv, { cell: [8, 7] }), LIGHT = h.LIGHT, R = Math.random, TAU = h.TAU;
    const HUES = [24, 342, 290, 258, 190], HOLD = 4.4, ORDER = ['ring', 'network', 'spiral', 'ai', 'wave', 'grid'];
    let P = [], shape = 0, clock = 0, cx, cy, S, textPts = null, label = '';

    function makeText() {
      const c = document.createElement('canvas'); c.width = 300; c.height = 150; const x = c.getContext('2d');
      x.fillStyle = '#000'; x.font = '800 140px "Plus Jakarta Sans", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('AI', 150, 80);
      const d = x.getImageData(0, 0, 300, 150).data, pts = [];
      for (let yy = 0; yy < 150; yy += 2) for (let xx = 0; xx < 300; xx += 2) if (d[(yy * 300 + xx) * 4 + 3] > 128) pts.push([(xx - 150) / 75, (yy - 75) / 75]);
      return pts.length ? pts : [[0, 0]];
    }
    function target(name, i, N) {
      const f = i / N;
      switch (name) {
        case 'ring': { const k = i % 3, r = [.4, .7, 1][k], a = R() * TAU; return [Math.cos(a) * r, Math.sin(a) * r * .86]; }
        case 'spiral': { const arm = i % 2, tt = Math.pow(f, .8), a = arm * Math.PI + tt * 9.5 + (R() - .5) * .18; return [Math.cos(a) * tt * 1.05, Math.sin(a) * tt * 1.05 * .86]; }
        case 'network': {
          const L = [3, 5, 5, 2], li = (R() * 3) | 0, a = L[li], b = L[li + 1], ia = (R() * a) | 0, ib = (R() * b) | 0, u = R();
          const px = (l) => -1.05 + 2.1 * l / 3, py = (n, cnt) => (cnt === 1 ? 0 : -.8 + 1.6 * n / (cnt - 1));
          if (R() < .22) { const l = (R() * 4) | 0, n = (R() * L[l]) | 0; return [px(l) + (R() - .5) * .09, py(n, L[l]) + (R() - .5) * .09]; }
          return [px(li) + (px(li + 1) - px(li)) * u, py(ia, a) + (py(ib, b) - py(ia, a)) * u];
        }
        case 'wave': { const k = i % 4, x = -1.05 + 2.1 * R(); return [x, Math.sin(x * 3.2 + k * 1.1) * (.22 + k * .04) + (k - 1.5) * .36]; }
        case 'grid': { const cols = Math.ceil(Math.sqrt(N * 1.6)), gx = i % cols, gy = (i / cols) | 0, rows = Math.ceil(N / cols); return [-1 + 2 * gx / (cols - 1), (-1 + 2 * gy / (rows - 1)) * .78]; }
        default: { const p = textPts[(R() * textPts.length) | 0]; return [p[0] * .95 + (R() - .5) * .02, p[1] * .95 + (R() - .5) * .02]; }
      }
    }
    function retarget(next) {
      const name = ORDER[next], N = P.length; label = name;
      for (let i = 0; i < N; i++) { const p = P[i], t = target(name, i, N); p.tx = cx + t[0] * S; p.ty = cy + t[1] * S; p.delay = ((p.tx - cx) / S + 1) * .28 + R() * .35; p.wait = p.delay; }
    }

    return h.run({
      rebuild(h) {
        const { W, H, wide } = h; cx = wide ? W * .68 : W * .5; cy = H * (wide ? .52 : .79); S = Math.min(W * (wide ? .27 : .4), H * (wide ? .4 : .19));
        textPts = textPts || makeText(); const N = wide ? 1150 : 620; P = [];
        for (let i = 0; i < N; i++) P.push({ x: cx + (R() - .5) * W, y: cy + (R() - .5) * H, vx: 0, vy: 0, tx: cx, ty: cy, wait: 0, delay: 0, ph: R() * 6.3, col: h.hsl(HUES[i % 5] + (R() - .5) * 14, .85, LIGHT ? 46 : 62), r: .6 + R() * .5 });
        shape = 0; clock = 0; retarget(0);
      },
      click(h, x, y) { P.forEach((p) => { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) + 20, f = 900 / d; p.vx += dx / d * f * (.5 + R()); p.vy += dy / d * f * (.5 + R()); }); },
      frame(h, now, dt) {
        const { sc, cell, mouse } = h, t = now / 1000;
        clock += dt; if (clock > HOLD) { clock = 0; shape = (shape + 1) % ORDER.length; retarget(shape); }
        h.begin();
        for (let i = 0; i < P.length; i++) {
          const p = P[i]; if (p.wait > 0) p.wait -= dt;
          const live = p.wait <= 0, tx = p.tx + Math.sin(t * 1.3 + p.ph) * 2.2, ty = p.ty + Math.cos(t * 1.1 + p.ph) * 2.2;
          const dx = tx - p.x, dy = ty - p.y, k = live ? 20 : 1.5, c = live ? 7.5 : 1.4, sw = live ? 3.4 : 0;
          p.vx += (dx * k - p.vx * c - dy * sw) * dt; p.vy += (dy * k - p.vy * c + dx * sw) * dt;
          const mdx = p.x - mouse.x, mdy = p.y - mouse.y, md = mdx * mdx + mdy * mdy;
          if (md < 14400) { const d = Math.sqrt(md) + 1, f = (1 - d / 120) * 900; p.vx += mdx / d * f * dt; p.vy += mdy / d * f * dt; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          sc.fillStyle = p.col; sc.beginPath(); sc.arc(p.x, p.y, cell * p.r, 0, h.TAU); sc.fill();
        }
        h.end();
      }
    }, reduce);
  }
};

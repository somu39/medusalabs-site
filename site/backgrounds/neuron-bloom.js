/* AI Dev hero background: "Neuron Bloom"
   A living cluster of neurons in two depth layers. Dendrites sway, a hovered cell fires, the spike races through its
   branches (leaving a glowing afterimage), bursts at the tips, crosses an axon and sets the neighbour off.
   The scene drifts with your mouse (parallax). Click anywhere to trigger the nearest cell. */
(window.MedusaBG = window.MedusaBG || {})['neuron-bloom'] = {
  label: 'Neuron Bloom',
  start(cv, reduce) {
    const T = window.MedusaTheme, LIGHT = T.light, ctx = cv.getContext('2d'), hero = cv.parentElement, R = Math.random, TAU = 6.2832;
    const AL = [.1, .28, .55, .95];
    const col = (i, a) => T.grad[i % 3] + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
    const COL = T.grad.map((_, c) => AL.map((a) => col(c, a)));
    const BASE = T.grad.map((_, c) => col(c, LIGHT ? .34 : .4));
    const lerp = (a, b, t) => a + (b - a) * t;
    let W, H, dpr, wide, neurons = [], axons = [], imps = [], parts = [], rings = [], layers = [[], []];
    let mouse = { x: -1e4, y: -1e4 }, par = { x: 0, y: 0 }, t = 0, visible = true, alive = true, raf = 0, ambient = 0, spikes = 0, hist = new Array(90).fill(0), histT = 0;

    /* ---------- build ---------- */
    function branch(n, x, y, ang, len, depth, delay) {
      const step = 9, steps = Math.max(3, Math.round(len / step)), turn = (R() - .5) * .35; let a = ang;
      const bx = [x], by = [y];
      for (let i = 0; i < steps; i++) { a += turn * .4 + (R() - .5) * .35; x += Math.cos(a) * step; y += Math.sin(a) * step; bx.push(x); by.push(y); }
      const cum = [0], f = [];
      for (let i = 1; i < bx.length; i++) cum.push(cum[i - 1] + Math.hypot(bx[i] - bx[i - 1], by[i] - by[i - 1]));
      for (let i = 0; i < bx.length; i++) f.push(Math.min(1, Math.hypot(bx[i] - n.x, by[i] - n.y) / 70));
      n.chains.push({ n, bx, by, x: bx.slice(), y: by.slice(), f, cum, total: cum[cum.length - 1], depth, delay, h: new Float32Array(bx.length), act: 0 });
      if (depth < 2 && len > 38) {
        const forks = depth === 0 ? 2 : 1;
        for (let k = 0; k < forks; k++) {
          const idx = Math.max(1, Math.min(steps, Math.round(steps * (.4 + R() * .45))));
          const pa = Math.atan2(by[idx] - by[idx - 1], bx[idx] - bx[idx - 1]) + (R() < .5 ? -1 : 1) * (.5 + R() * .6);
          branch(n, bx[idx], by[idx], pa, len * .62, depth + 1, delay + cum[idx]);
        }
      }
    }
    function pointAt(ch, d) {
      d = Math.max(0, Math.min(ch.total, d)); const c = ch.cum; let i = 1;
      while (i < c.length - 1 && c[i] < d) i++;
      const u = (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
      return [ch.x[i - 1] + (ch.x[i] - ch.x[i - 1]) * u, ch.y[i - 1] + (ch.y[i] - ch.y[i - 1]) * u];
    }
    const bez = (ax, u) => { const m = 1 - u; return [m * m * ax.a.x + 2 * m * u * ax.cx + u * u * ax.b.x, m * m * ax.a.y + 2 * m * u * ax.cy + u * u * ax.b.y]; };

    function build() {
      dpr = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; wide = W > 900;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const x0 = wide ? W * .46 : 30, x1 = W - (wide ? 50 : 30), y0 = wide ? 100 : H * .34, y1 = H - 64;
      const total = wide ? Math.max(10, Math.min(18, Math.round((x1 - x0) * (y1 - y0) / 42000))) : 8;
      neurons = []; axons = []; imps = []; parts = []; rings = []; layers = [[], []];
      for (let tries = 0; neurons.length < total && tries < 600; tries++) {
        const z = neurons.length < total * .4 ? 0 : 1, sc = z ? 1 : .68, x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), minD = (wide ? 118 : 92) * (z ? 1 : .8);
        if (neurons.every((q) => q.z !== z || Math.hypot(q.x - x, q.y - y) > minD)) {
          const n = { x, y, z, sc, r: (6.5 + R() * 4) * sc, glow: 0, last: -1e9, ph: R() * 6, ci: neurons.length % 3, chains: [] };
          neurons.push(n); layers[z].push(n);
        }
      }
      neurons.forEach((n) => {
        const k = 5 + (R() * 3 | 0), a0 = R() * TAU;
        for (let i = 0; i < k; i++) { const ang = a0 + i / k * TAU + R() * .5; branch(n, n.x + Math.cos(ang) * n.r, n.y + Math.sin(ang) * n.r, ang, (58 + R() * 72) * n.sc, 0, 0); }
      });
      neurons.forEach((a) => {       // each cell sends an axon to its 1-2 nearest neighbours in the same layer
        neurons.filter((b) => b !== a && b.z === a.z).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 1 + (R() < .5 ? 1 : 0)).forEach((b) => {
          if (axons.some((e) => e.a === b && e.b === a)) return;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), s = (R() < .5 ? -1 : 1) * d * .22;
          axons.push({ a, b, z: a.z, cx: (a.x + b.x) / 2 - dy / d * s, cy: (a.y + b.y) / 2 + dx / d * s, len: d * 1.05, heat: 0 });
        });
      });
    }

    /* ---------- activity ---------- */
    function fire(n, now, force) {
      if (!force && now - n.last < 800) return false;
      n.last = now; n.glow = 1; spikes++;
      rings.push({ x: n.x, y: n.y, r: n.r, life: 1, c: n.ci, z: n.z, g: 2.2 });
      n.chains.forEach((ch) => { const sp = 2.6 + R() * 1.4; imps.push({ ch, d: 0, sp, wait: Math.round(ch.delay / sp), li: 0, c: n.ci, z: n.z }); });
      axons.forEach((e) => { if (e.a === n) { e.heat = 1; imps.push({ ax: e, u: 0, sp: 3.6 / e.len, wait: 4, c: n.ci, z: n.z }); } });
      if (imps.length > 460) imps.splice(0, imps.length - 460);
      return true;
    }
    function burst(x, y, c, z) {
      for (let k = 0; k < 4 && parts.length < 220; k++) { const a = R() * TAU, s = .4 + R() * 1.1; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c, z }); }
    }
    const nearest = (x, y, md) => { let b = null, bd = md * md; neurons.forEach((n) => { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; b = n; } }); return b; };

    const onMove = (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    const onClick = (e) => {
      if (e.target.closest('a,button')) return;
      const r = cv.getBoundingClientRect(), n = nearest(e.clientX - r.left, e.clientY - r.top, 9999);
      if (n) fire(n, performance.now(), true);
    };
    hero.addEventListener('pointermove', onMove); hero.addEventListener('pointerleave', onLeave); hero.addEventListener('click', onClick);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);

    function update(now) {
      t += .016;
      par.x = lerp(par.x, mouse.x > -1e3 ? (mouse.x / W - .5) * -26 : 0, .05); par.y = lerp(par.y, mouse.x > -1e3 ? (mouse.y / H - .5) * -16 : 0, .05);
      if (mouse.x > -1e3) { const n = nearest(mouse.x - par.x, mouse.y - par.y, 125); if (n) fire(n, now); }
      if (now - ambient > 1100) { fire(neurons[R() * neurons.length | 0], now); ambient = now; }
      neurons.forEach((n) => {                                      // sway the dendrites
        const a = 2.8 * n.sc; n.glow *= .965;
        n.chains.forEach((c) => {
          for (let i = 0; i < c.bx.length; i++) { const f = c.f[i] * a; c.x[i] = c.bx[i] + Math.sin(c.by[i] * .021 + t * .9 + n.ph) * f; c.y[i] = c.by[i] + Math.cos(c.bx[i] * .019 + t * .8 + n.ph) * f; }
          if (c.act) { let mx = 0; for (let i = 0; i < c.h.length; i++) { c.h[i] *= .955; if (c.h[i] > mx) mx = c.h[i]; } if (mx < .04) c.act = 0; }
        });
      });
      for (let i = imps.length - 1; i >= 0; i--) {
        const p = imps[i];
        if (p.wait > 0) { p.wait--; continue; }
        if (p.ch) {
          const ch = p.ch; p.d += p.sp; ch.act = 1; let k = p.li;
          if (k === 0) ch.h[0] = 1;
          while (k < ch.cum.length - 1 && ch.cum[k + 1] <= p.d) { k++; ch.h[k] = 1; } p.li = k;
          if (p.d >= ch.total) { if (ch.depth > 0 || R() < .5) burst(ch.x[ch.x.length - 1], ch.y[ch.y.length - 1], p.c, p.z); imps.splice(i, 1); }
        } else {
          p.u += p.sp;
          if (p.u >= 1) { fire(p.ax.b, now); rings.push({ x: p.ax.b.x, y: p.ax.b.y, r: p.ax.b.r, life: 1, c: p.c, z: p.z, g: 1.5 }); imps.splice(i, 1); }
        }
      }
      parts.forEach((q) => { q.x += q.vx; q.y += q.vy; q.vx *= .97; q.vy *= .97; q.life -= .018; });
      parts = parts.filter((q) => q.life > 0);
      rings.forEach((g) => { g.r += g.g; g.life -= .022; });
      rings = rings.filter((g) => g.life > 0);
      axons.forEach((e) => { e.heat *= .97; });
      if (++histT % 4 === 0) { hist.push(Math.min(1, imps.length / 140)); hist.shift(); }
    }

    /* ---------- drawing ---------- */
    function drawLayer(z) {
      const ns = layers[z]; if (!ns.length) return;
      ctx.save(); ctx.translate(par.x * (z ? 1 : .45), par.y * (z ? 1 : .45)); ctx.globalAlpha = (wide ? 1 : .6) * (z ? 1 : .62);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // dendrites: base tint, one path per colour x depth
      for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) {
        ctx.strokeStyle = BASE[c]; ctx.lineWidth = [1.7, 1.2, .85][d] * (z ? 1 : .8); ctx.beginPath();
        ns.forEach((n) => { if (n.ci !== c) return; n.chains.forEach((ch) => { if (ch.depth !== d) return; ctx.moveTo(ch.x[0], ch.y[0]); for (let i = 1; i < ch.x.length; i++) ctx.lineTo(ch.x[i], ch.y[i]); }); });
        ctx.stroke();
      }
      // afterglow where spikes have passed
      for (let c = 0; c < 3; c++) for (let b = 1; b <= 3; b++) {
        const lo = [0, .04, .33, .66][b], hi = [0, .33, .66, 1.01][b]; let any = false; ctx.beginPath();
        ns.forEach((n) => { if (n.ci !== c) return; n.chains.forEach((ch) => { if (!ch.act) return; for (let i = 1; i < ch.x.length; i++) { const h = Math.max(ch.h[i], ch.h[i - 1]); if (h >= lo && h < hi) { ctx.moveTo(ch.x[i - 1], ch.y[i - 1]); ctx.lineTo(ch.x[i], ch.y[i]); any = true; } } });
        });
        if (any) { ctx.strokeStyle = COL[c][b]; ctx.lineWidth = 1.6 + b * .8; ctx.stroke(); }
      }
      // axons
      axons.forEach((e) => {
        if (e.z !== z) return;
        const g = ctx.createLinearGradient(e.a.x, e.a.y, e.b.x, e.b.y); g.addColorStop(0, col(e.a.ci, LIGHT ? .4 : .46)); g.addColorStop(1, col(e.b.ci, LIGHT ? .4 : .46));
        ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.quadraticCurveTo(e.cx, e.cy, e.b.x, e.b.y); ctx.stroke();
        if (e.heat > .05) { ctx.strokeStyle = col(e.a.ci, e.heat * .7); ctx.lineWidth = 2.6; ctx.stroke(); }
      });
      // travelling spikes
      imps.forEach((p) => {
        if (p.z !== z || p.wait > 0) return;
        const cs = COL[p.c]; let prev, hd;
        if (p.ch) { prev = pointAt(p.ch, p.d - 18); for (let j = 1; j <= 3; j++) { const q = pointAt(p.ch, p.d - (3 - j) * 6); ctx.strokeStyle = cs[j]; ctx.lineWidth = 1.2 + j * .9; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q; } hd = 2.4; }
        else { prev = bez(p.ax, Math.max(0, p.u - .09)); for (let j = 1; j <= 3; j++) { const q = bez(p.ax, Math.max(0, p.u - .09 + j * .03)); ctx.strokeStyle = cs[j]; ctx.lineWidth = 1.6 + j * 1.1; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q; } hd = 3.2; }
        ctx.fillStyle = cs[3]; ctx.beginPath(); ctx.arc(prev[0], prev[1], hd, 0, TAU); ctx.fill();
      });
      // neurotransmitter bursts + shock rings
      parts.forEach((q) => { if (q.z !== z) return; ctx.fillStyle = col(q.c, q.life * .85); ctx.beginPath(); ctx.arc(q.x, q.y, 1.2 + q.life * 1.4, 0, TAU); ctx.fill(); });
      rings.forEach((g) => { if (g.z !== z) return; ctx.strokeStyle = col(g.c, g.life * .55); ctx.lineWidth = 1 + g.life * 2; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, TAU); ctx.stroke(); });
      // cell bodies
      ns.forEach((n) => {
        const dm = Math.hypot(mouse.x - par.x - n.x, mouse.y - par.y - n.y), prox = dm < 150 ? 1 - dm / 150 : 0;
        const r = n.r * (1 + .07 * Math.sin(t * 1.7 + n.ph) + .24 * prox + .32 * n.glow), gl = Math.max(n.glow, prox * .45);
        if (gl > .02) { const g = ctx.createRadialGradient(n.x, n.y, r * .3, n.x, n.y, r + 38); g.addColorStop(0, col(n.ci, gl * .55)); g.addColorStop(1, col(n.ci, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, r + 38, 0, TAU); ctx.fill(); }
        const body = ctx.createRadialGradient(n.x - r * .3, n.y - r * .3, r * .1, n.x, n.y, r); body.addColorStop(0, LIGHT ? '#ffffff' : T.nodeHot); body.addColorStop(1, LIGHT ? col(n.ci, .18) : T.node);
        ctx.fillStyle = body; ctx.strokeStyle = gl > .05 ? col(n.ci, .6 + .4 * gl) : col(n.ci, LIGHT ? .55 : .6); ctx.lineWidth = 2 + n.glow * 1.5;
        ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col(n.ci, .3 + .65 * n.glow); ctx.beginPath(); ctx.arc(n.x, n.y, r * .4, 0, TAU); ctx.fill();
      });
      ctx.restore();
    }
    function drawAura() {                                          // slow drifting colour behind the cells
      for (let i = 0; i < 3; i++) {
        const x = W * (wide ? .64 : .5) + Math.sin(t * .23 + i * 2.1) * W * .16, y = H * .5 + Math.cos(t * .19 + i * 1.7) * H * .22, r = Math.min(W, H) * (wide ? .55 : .7);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col(i, LIGHT ? .13 : .17)); g.addColorStop(1, col(i, 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    function drawHud() {
      if (!wide) return;
      const x = W - 250, y = H - 96, w = 190, h = 26;
      ctx.font = '700 10px "Plus Jakarta Sans",system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = T.mute; ctx.globalAlpha = .85;
      ctx.fillText('ACTIVITY', x, y - 8); ctx.textAlign = 'right'; ctx.fillText('SPIKES ' + spikes.toLocaleString('en-US'), x + w, y - 8);
      const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, col(0, .9)); g.addColorStop(.5, col(1, .9)); g.addColorStop(1, col(2, .9));
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.beginPath();
      hist.forEach((v, i) => { const px = x + i / (hist.length - 1) * w, py = y + h - v * h; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame); if (!visible) return;
      update(now); ctx.clearRect(0, 0, W, H);
      drawAura(); drawLayer(0); drawLayer(1);
      if (mouse.x > -1e3) { const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 110); g.addColorStop(0, col(1, LIGHT ? .16 : .2)); g.addColorStop(1, col(1, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 110, 0, TAU); ctx.fill(); }
      drawHud();
    }

    build();
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 180); };
    addEventListener('resize', onResize);
    if (reduce) { neurons.forEach((n) => { n.glow = R() * .5; }); frame(0); alive = false; } else raf = requestAnimationFrame(frame);

    return function stop() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(rt); io.disconnect();
      hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); hero.removeEventListener('click', onClick);
      removeEventListener('resize', onResize); ctx.clearRect(0, 0, cv.width, cv.height);
    };
  }
};

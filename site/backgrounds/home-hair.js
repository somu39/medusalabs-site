/* Home hero background: "Hair Groom"  (CFX: strand simulation)
   A meadow of simulated hair / grass strands. Each strand is a Verlet chain (root pinned, segment lengths kept) and behaves like a
   cantilever beam with its OWN material, so no two strands react or settle alike:
     natural frequency   w = w_ref * (r / r_ref) * (L_ref / L)^2 * sqrt(E)      (Euler-Bernoulli: thick + short = stiff and quick,
                                                                                long + thin = floppy and slow; E = random stiffness)
     damping ratio       z  grows as the strand gets thinner/longer (air drag per mass ~ 1/r)  -> thick strands ring, thin ones sag and settle
     wind / comb push    acceleration ~ 1 / r (the same force moves a light strand more than a heavy one)
   Stiffness is applied two ways: a bending spring between neighbouring segments (the whip / travelling bend of a real beam) and a weak
   pull to the groom shape, scaled by a STIFFNESS MAP along the strand (like a painted Houdini attribute: 1.0 from the root up to 40% of the length (+-5% random per strand),
   then a smooth fade to 0.8 at the tip; see STIFF_ROOT / STIFF_TIP / STIFF_HOLD). Damping is low, so a strand springs and rings like grass instead of drifting like seaweed. Wind comes as
   GUST PACKETS that sweep across the meadow: only the strands under a packet get a wave, the rest stand almost still. Your cursor is a comb:
   it parts and drags the strands, each answers at its own pace. Click for a gust.
   About 6% of the strands are FLOWER STEMS: taller, thicker, stiffer (full stiffness up to 72% of the length), and they hardly react to the
   cursor (FLOWER_COMB). Each carries a simple six-petal flower that follows the tip. Light look = ink strands, dark look = glowing fibres. */
(window.MedusaBG = window.MedusaBG || {})['home-hair'] = {
  label: 'Hair Groom',
  start(cv, reduce) {
    const T = window.MedusaTheme || { light: true, bg: '#fbf7f1', grad: ['#ff8a2a', '#f0457f', '#7a5cf0'] };
    const LIGHT = !!T.light, ctx = cv.getContext('2d');
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const PAL = (T.grad || ['#ff8a2a', '#f0457f', '#7a5cf0']).map(hex);
    // natural meadow: deep green -> fresh green -> lime -> straw gold (a few strands), instead of the brand gradient
    const GRASS = ['#2a6b46', '#3f8a4c', '#5fa754', '#8fc15a', '#c3cf6a'].map(hex);
    const grassMix = (u) => { u = Math.max(0, Math.min(.999, u)) * (GRASS.length - 1); const i = Math.floor(u), f = u - i, a = GRASS[i], b = GRASS[i + 1]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); };
    const mix = (u) => { u = Math.max(0, Math.min(.999, u)) * 2; const i = Math.floor(u), f = u - i, a = PAL[i], b = PAL[i + 1]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); };
    const M = 15;                                                    // points per strand
    const STIFF_ROOT = 1, STIFF_TIP = .8;                            // stiffness map along the strand (root -> tip)
    const STIFF_HOLD = .4, STIFF_HOLD_VAR = .05;                     // full stiffness up to 40% of the length (+-5% random per strand), then a smooth fade to the tip value
    const stiffAt = (f, bp) => { if (f <= bp) return STIFF_ROOT; const u = (f - bp) / (1 - bp), e = u * u * (3 - 2 * u); return STIFF_ROOT + (STIFF_TIP - STIFF_ROOT) * e; };
    const GRASS_FLOWERISH = .5;                                       // how far the ordinary grass is pulled toward the flower stems' material (0 = floppy grass, 1 = same as flowers)
    const FLOWER_SHARE = .06, FLOWER_COMB = .06, FLOWER_COLORS = ['#fbf8ee', '#fff0a6', '#ffd24f', '#ffc3d6', '#cdbcff', '#b7d6ff'];   // cream white, pale yellow, buttercup, blush, lavender, pale blue
    const SD = .55, VX = new Float32Array(M), VY = new Float32Array(M);   // structural damping strength + scratch
    let W = 0, H = 0, dpr = 1, S = [], t = 0, raf = 0, alive = true, visible = true, G = [];
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, px: -9999, py: -9999, down: 0 };

    function build() {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(240, Math.min(780, Math.round(W / 1.9)));
      S = [];
      for (let s = 0; s < n; s++) {
        const u = (s + Math.random() * .9) / n, x0 = -20 + u * (W + 40);
        const y0 = H * (.955 + .015 * Math.sin(x0 * .004 + 1.3)) + (Math.random() - .5) * 14;
        const mf = GRASS_FLOWERISH;
        const flower = x0 > W * .34 && Math.random() < FLOWER_SHARE * 1.5;                // flowers stay out of the headline/paragraph area
        const wF = flower ? 1 : mf;                                                          // 1 for flower stems, GRASS_FLOWERISH for grass
        const lerpF = (g, f) => g + (f - g) * wF;
        const layer = flower ? 2 : Math.random() < .35 ? 0 : Math.random() < .6 ? 1 : 2;      // 0 = far (thin, faint), 2 = near (bold)
        const len = H * (flower ? .22 + Math.random() * .11 : (.12 + Math.random() * .22) * (.85 + layer * .12)), seg = len / (M - 1);
        const lean = Math.sin(x0 * .0035 + .8) * .7 + Math.sin(x0 * .011) * .25;
        // ---- beam material of this strand
        const r = (.35 + layer * .26 + Math.random() * .34) * (flower ? 1.2 : 1);            // radius (px)  ~ thickness
        const Erel = Math.max(.6, Math.min(1.9, Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * .7))) * lerpF(1, 1.25);   // stiffness spread
        const Lref = H * .2, rref = .7, w0 = 2 * Math.PI * 2.1;                                // reference strand: 2.1 Hz
        const om = Math.max(2 * Math.PI * 1.1, Math.min(2 * Math.PI * 4.2, w0 * (r / rref) * Math.pow(Lref / len, 2) * Math.sqrt(Erel)));
        const stiff = Math.max(0, Math.min(1, (Math.log(om / (2 * Math.PI)) - Math.log(1.1)) / (Math.log(4.2) - Math.log(1.1))));  // 0 floppy .. 1 stiff
        const zeta = Math.min(.4, .07 + .1 * Math.pow(rref / r, .8) * Math.pow(len / Lref, .4));                               // thin / long = more damped
        const dt2 = .016 * .016, k2 = om * om * dt2;
        const hair = { x: new Float32Array(M), y: new Float32Array(M), px: new Float32Array(M), py: new Float32Array(M), rx: new Float32Array(M), ry: new Float32Array(M), seg, layer, u, c: grassMix(Math.pow(Math.random(), 1.25)), w: 2 * r * 1.05,
          ret: Math.max(.85, Math.min(.997, 1 - 2 * zeta * om * .016 - .002)),                // velocity kept per frame
          kb: Math.min(lerpF(.2, .3), k2 * lerpF(.9, 1.1)), ka: Math.min(lerpF(.08, .1), k2 * lerpF(.6, .8)),                           // bending spring, pull to groom shape
          inv: Math.pow(rref / r, .3) * Math.pow(len / Lref, .15), expo: .55 + Math.random() * .9,                         // push response ~ 1/mass
          om, stiff, ph: Math.random() * 6.28, bp: lerpF(STIFF_HOLD, .72) + (Math.random() * 2 - 1) * STIFF_HOLD_VAR,
          flower, cm: lerpF(1, FLOWER_COMB), wm: flower ? 3 : 1.55, fc: FLOWER_COLORS[Math.floor(Math.random() * FLOWER_COLORS.length)], fs: 8 + Math.random() * 5 };
        // floppy strands rest more curved / drooped, stiff ones stand straight
        const curl = (((Math.random() - .5) * .2 + Math.sin(x0 * .002) * .05) * (1.7 - stiff) + (1 - stiff) * .05 * Math.sign(lean || 1)) * (flower ? .3 : 1);
        let a = -Math.PI / 2 + lean * (flower ? .15 : .35 + (1 - stiff) * .3), x = x0, y = y0;
        for (let i = 0; i < M; i++) {
          hair.rx[i] = hair.x[i] = hair.px[i] = x; hair.ry[i] = hair.y[i] = hair.py[i] = y;
          a += curl; x += Math.cos(a) * seg; y += Math.sin(a) * seg;
        }
        S.push(hair);
      }
      S.sort((p, q) => p.layer - q.layer);
      G = [];                                                      // wind gust packets: a moving bump of wind with a wave inside it
      for (let g = 0; g < 3; g++) G.push({ off: Math.random() * (W + 1400), v: 110 + Math.random() * 90, w: 170 + Math.random() * 200, a: .7 + Math.random() * .5 });
    }

    function simulate() {
      const R = 120, R2 = R * R, mvx = mouse.vx, mvy = mouse.vy, gust = mouse.down;
      for (const h of S) {
        const X = h.x, Y = h.y, PX = h.px, PY = h.py, rx = h.rx, ry = h.ry, inv = h.inv;
        for (let i = 1; i < M; i++) {
          const f = i / (M - 1);
          let vx = (X[i] - PX[i]) * h.ret, vy = (Y[i] - PY[i]) * h.ret;
          PX[i] = X[i]; PY[i] = Y[i];
          // wind: gust packets sweep across the field; only strands under a packet are waved, the others barely move
          let wave = .03 * (1 + Math.sin(t * .5 + h.ph));
          for (const g of G) {
            const span = W + 6 * g.w, xc = ((g.off + t * g.v) % span) - 3 * g.w, d = (X[i] - xc) / g.w;   // enters and leaves fully off-screen: no pop
            if (d > -2.6 && d < 2.6) wave += g.a * Math.exp(-d * d);                                         // smooth push downwind, a front rolling across
          }
          vx += (wave * .22 * f * f * h.expo * h.wm + gust * .4 * f) * inv;
          const sm = stiffAt(f, h.bp);
          X[i] += vx + (rx[i] - X[i]) * h.ka * sm; Y[i] += vy + (ry[i] - Y[i]) * h.ka * sm;
          const dx = X[i] - mouse.x, dy = Y[i] - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) {                                           // the comb: drag along the stroke + part the strands (light strands fly further)
            const d = Math.sqrt(d2) + .01, k = (1 - d / R), kk = k * k;
            X[i] += (mvx * .62 * kk + (dx / d) * 5.2 * kk) * inv * h.cm; Y[i] += (mvy * .62 * kk + (dy / d) * 3.4 * kk) * inv * h.cm;
          }
        }
        // beam bending: each segment is pulled back to its rest direction, scaled by the stiffness map (1.0 from the root up to ~40% of the length, then a smooth fade to 0.8 at the tip), so bends travel and whip along the strand
        for (let i = 1; i < M; i++) {
          const kb = h.kb * stiffAt(i / (M - 1), h.bp);
          const ex = (rx[i] - rx[i - 1]) - (X[i] - X[i - 1]), ey = (ry[i] - ry[i - 1]) - (Y[i] - Y[i - 1]);
          if (i === 1) { X[i] += ex * kb; Y[i] += ey * kb; } else { X[i] += ex * kb * .5; Y[i] += ey * kb * .5; X[i - 1] -= ex * kb * .5; Y[i - 1] -= ey * kb * .5; }
        }
        for (let it = 0; it < 3; it++) {                           // keep segment lengths, root stays put
          for (let i = 1; i < M; i++) {
            const dx = X[i] - X[i - 1], dy = Y[i] - Y[i - 1], d = Math.hypot(dx, dy) || 1, e = (d - h.seg) / d;
            if (i === 1) { X[i] -= dx * e; Y[i] -= dy * e; } else { X[i] -= dx * e * .5; Y[i] -= dy * e * .5; X[i - 1] += dx * e * .5; Y[i - 1] += dy * e * .5; }
          }
        }
        // structural damping: smooth the velocity along the strand, so the fast jittery bending modes die out and only the slow sway stays
        for (let i = 0; i < M; i++) { VX[i] = X[i] - PX[i]; VY[i] = Y[i] - PY[i]; }
        for (let i = 1; i < M; i++) {
          const a = VX[i - 1], b = i < M - 1 ? VX[i + 1] : VX[i], c = VY[i - 1], d = i < M - 1 ? VY[i + 1] : VY[i];
          PX[i] = X[i] - (VX[i] + SD * ((a + b) * .5 - VX[i])); PY[i] = Y[i] - (VY[i] + SD * ((c + d) * .5 - VY[i]));
        }
      }
      mouse.vx *= .82; mouse.vy *= .82; mouse.down *= .93;
    }

    function render() {
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      const glow = ctx.createLinearGradient(0, H * .55, 0, H);
      glow.addColorStop(0, 'rgba(0,0,0,0)'); glow.addColorStop(1, LIGHT ? 'rgba(110,170,80,.12)' : 'rgba(90,180,90,.13)');
      ctx.fillStyle = glow; ctx.fillRect(0, H * .55, W, H * .45);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (!LIGHT) ctx.globalCompositeOperation = 'lighter';
      for (const h of S) {
        const X = h.x, Y = h.y, c = h.c, a = [.22, .42, .7][h.layer];
        ctx.beginPath(); ctx.moveTo(X[0], Y[0]);
        for (let i = 1; i < M - 1; i++) ctx.quadraticCurveTo(X[i], Y[i], (X[i] + X[i + 1]) / 2, (Y[i] + Y[i + 1]) / 2);
        ctx.lineTo(X[M - 1], Y[M - 1]);
        if (LIGHT) {
          const g = ctx.createLinearGradient(X[0], Y[0], X[M - 1], Y[M - 1]);
          g.addColorStop(0, `rgba(22,52,34,${a * .95})`); g.addColorStop(.5, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`); g.addColorStop(1, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a * .5})`);
          ctx.strokeStyle = g; ctx.lineWidth = h.w;
        } else {
          const g = ctx.createLinearGradient(X[0], Y[0], X[M - 1], Y[M - 1]);
          g.addColorStop(0, `rgba(${c[0] * .35 | 0},${c[1] * .3 | 0},${c[2] * .5 | 0},${a * .5})`); g.addColorStop(.6, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a * .85})`); g.addColorStop(1, `rgba(${Math.min(255, c[0] + 70) | 0},${Math.min(255, c[1] + 60) | 0},${Math.min(255, c[2] + 80) | 0},${a * .9})`);
          ctx.strokeStyle = g; ctx.lineWidth = h.w * .9;
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const h of S) if (h.flower) drawFlower(h);
    }

    // simple flower: six rounded petals round a golden eye, turned along the stem tip and breathing very slightly
    function drawFlower(h) {
      const X = h.x, Y = h.y, tx = X[M - 1], ty = Y[M - 1], ang = Math.atan2(ty - Y[M - 3], tx - X[M - 3]);
      const c = hex(h.fc), size = h.fs * (1 + .035 * Math.sin(t * 1.3 + h.ph)), N = 6;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang + Math.PI / 2 * 0);
      if (!LIGHT) { ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.6); hg.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},.32)`); hg.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, size * 1.6, 0, Math.PI * 2); ctx.fill(); }   // cheap halo instead of shadowBlur (which is very slow on canvas)
      for (let k = 0; k < N; k++) {
        const a = k / N * Math.PI * 2 + h.ph * .1;
        ctx.save(); ctx.rotate(a); ctx.translate(size * .62, 0);
        const g = ctx.createRadialGradient(-size * .35, 0, 0, 0, 0, size * .75);
        g.addColorStop(0, LIGHT ? `rgba(${Math.min(255, c[0] + 60)},${Math.min(255, c[1] + 60)},${Math.min(255, c[2] + 60)},.98)` : `rgba(${c[0]},${c[1]},${c[2]},.55)`);
        g.addColorStop(1, LIGHT ? `rgba(${c[0]},${c[1]},${c[2]},.95)` : `rgba(${c[0]},${c[1]},${c[2]},.35)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, size * .62, size * .36, 0, 0, Math.PI * 2); ctx.fill();
        if (LIGHT) { ctx.strokeStyle = 'rgba(40,70,45,.32)'; ctx.lineWidth = .7; ctx.stroke(); }
        ctx.restore();
      }
      const eye = ctx.createRadialGradient(0, 0, 0, 0, 0, size * .34);
      eye.addColorStop(0, '#fff3c4'); eye.addColorStop(.55, '#f2b52e'); eye.addColorStop(1, '#d98a12');
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(0, 0, size * .3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    const rel = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
    const onMove = (e) => {
      const [x, y, inside] = rel(e);
      if (!inside) { mouse.x = mouse.y = -9999; mouse.px = -9999; return; }
      if (mouse.px > -9000) { mouse.vx = mouse.vx * .5 + (x - mouse.px) * .5; mouse.vy = mouse.vy * .5 + (y - mouse.py) * .5; }
      mouse.x = mouse.px = x; mouse.y = mouse.py = y;
    };
    const onDown = (e) => { const [, , inside] = rel(e); if (inside && !e.target.closest('a,button')) mouse.down = 1.6; };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    build();
    function frame() { if (!alive) return; raf = requestAnimationFrame(frame); if (!visible || document.hidden) return; t += .016; simulate(); render(); }
    if (reduce) { for (let i = 0; i < 40; i++) { t += .016; simulate(); } render(); } else raf = requestAnimationFrame(frame);
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduce) render(); }, 200); };
    addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt); removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('resize', onResize); };
  }
};

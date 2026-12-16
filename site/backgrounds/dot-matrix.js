/* AI Dev hero background: "Dot Matrix"
   The whole hero is a halftone newspaper print of a living neural network. The scene is painted small, then
   re-drawn as a grid of dots (dot size = ink density), same treatment as the Dispatch pictures.
   Move the mouse: your cursor is a flashlight that swells the dots. Click: a dotted shockwave fires the nearest cell. */
(window.MedusaBG = window.MedusaBG || {})['dot-matrix'] = {
  label: 'Dot Matrix',
  start(cv, reduce) {
    const T = window.MedusaTheme, LIGHT = T.light, ctx = cv.getContext('2d'), hero = cv.parentElement, R = Math.random, TAU = 6.2832;
    const sm = document.createElement('canvas'), sc = sm.getContext('2d', { willReadFrequently: true });
    const HUES = [24, 342, 258, 190];
    const hsl = (h, a = 1, l) => `hsla(${h},88%,${l == null ? (LIGHT ? 50 : 62) : l}%,${a})`;
    let W, H, dpr, cell, ow, oh, wide, nodes = [], edges = [], pulses = [], rings = [];
    let mouse = { x: -1e4, y: -1e4 }, t = 0, visible = true, alive = true, raf = 0, ambient = 0;

    function build() {
      dpr = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; wide = W > 900;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = wide ? 8 : 7; ow = Math.ceil(W / cell); oh = Math.ceil(H / cell); sm.width = ow; sm.height = oh;
      const x0 = wide ? W * .38 : W * .04, x1 = W * .97, y0 = H * (wide ? .1 : .3), y1 = H * .92, count = wide ? 44 : 22;
      nodes = []; edges = []; pulses = []; rings = [];
      for (let k = 0; k < count * 8 && nodes.length < count; k++) {
        const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
        if (nodes.every((q) => Math.hypot(q.hx - x, q.hy - y) > (wide ? 74 : 62))) nodes.push({ hx: x, hy: y, x, y, ax: 6 + R() * 16, ay: 6 + R() * 16, fx: .2 + R() * .4, fy: .2 + R() * .4, ph: R() * 6.3, r: 1.2 + R() * 1.3, glow: 0, c: HUES[nodes.length % HUES.length], out: [] });
      }
      nodes.forEach((a) => {
        nodes.filter((b) => b !== a).sort((p, q) => Math.hypot(p.hx - a.hx, p.hy - a.hy) - Math.hypot(q.hx - a.hx, q.hy - a.hy)).slice(0, 2 + (R() < .4 ? 1 : 0)).forEach((b) => {
          if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
          const e = { a, b }; edges.push(e); a.out.push(e);
        });
      });
    }
    const nearest = (x, y, md) => { let b = null, bd = md * md; nodes.forEach((n) => { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; b = n; } }); return b; };
    function fire(n, amp = 1) {
      n.glow = Math.min(1, n.glow + amp);
      n.out.forEach((e) => { if (pulses.length < 160) pulses.push({ e, u: 0, sp: .008 + R() * .008, c: n.c }); });
    }

    const onMove = (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    const onClick = (e) => {
      if (e.target.closest('a,button')) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, n = nearest(x, y, 9999);
      rings.push({ x, y, r: 6, life: 1 }); if (n) fire(n, 1);
    };
    hero.addEventListener('pointermove', onMove); hero.addEventListener('pointerleave', onLeave); hero.addEventListener('click', onClick);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);

    function scene(now) {
      t += .016;
      if (now - ambient > 700) { fire(nodes[R() * nodes.length | 0], .9); ambient = now; }
      nodes.forEach((n) => {
        n.x = n.hx + Math.sin(t * n.fx + n.ph) * n.ax; n.y = n.hy + Math.cos(t * n.fy + n.ph * 1.7) * n.ay;
        const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
        if (d < 150) { const k = (1 - d / 150) * 18 / (d || 1); n.x += dx * k; n.y += dy * k; n.glow = Math.max(n.glow, (1 - d / 150) * .7); }
        n.glow *= .958;
      });
      // paint the scene small (1 pixel = 1 dot)
      sc.setTransform(1, 0, 0, 1, 0, 0); sc.fillStyle = T.bg; sc.fillRect(0, 0, ow, oh);
      sc.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0); sc.lineCap = 'round';
      // slow colour fields (they become fine dotted gradients)
      for (let i = 0; i < 3; i++) {
        const x = W * (wide ? .68 : .5) + Math.sin(t * .22 + i * 2.1) * W * .2, y = H * .5 + Math.cos(t * .17 + i * 1.7) * H * .3, r = Math.min(W, H) * (wide ? .7 : .85);
        const g = sc.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hsl(HUES[i], LIGHT ? .16 : .13, LIGHT ? 62 : 34)); g.addColorStop(1, hsl(HUES[i], 0));
        sc.fillStyle = g; sc.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // a soft scan band sweeping across
      const bx = ((t * 60) % (W * 1.4)) - W * .2, gb = sc.createLinearGradient(bx - 90, 0, bx + 90, 0);
      gb.addColorStop(0, hsl(24, 0)); gb.addColorStop(.5, hsl(24, LIGHT ? .1 : .09)); gb.addColorStop(1, hsl(24, 0)); sc.fillStyle = gb; sc.fillRect(bx - 90, 0, 180, H);
      // wires
      sc.lineWidth = cell * .8; sc.strokeStyle = hsl(250, LIGHT ? .4 : .34, LIGHT ? 40 : 66); sc.beginPath();
      edges.forEach((e) => { sc.moveTo(e.a.x, e.a.y); sc.lineTo(e.b.x, e.b.y); }); sc.stroke();
      // travelling pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]; p.u += p.sp; const a = p.e.a, b = p.e.b;
        if (p.u >= 1) { if (R() < .85) fire(b, .9); pulses.splice(i, 1); continue; }
        const u0 = Math.max(0, p.u - .22);
        sc.lineWidth = cell * 1.5; sc.strokeStyle = hsl(p.c, .9); sc.beginPath(); sc.moveTo(a.x + (b.x - a.x) * u0, a.y + (b.y - a.y) * u0); sc.lineTo(a.x + (b.x - a.x) * p.u, a.y + (b.y - a.y) * p.u); sc.stroke();
        const hx = a.x + (b.x - a.x) * p.u, hy = a.y + (b.y - a.y) * p.u, g = sc.createRadialGradient(hx, hy, 0, hx, hy, cell * 2.4);
        g.addColorStop(0, hsl(p.c, 1, LIGHT ? 42 : 72)); g.addColorStop(1, hsl(p.c, 0)); sc.fillStyle = g; sc.beginPath(); sc.arc(hx, hy, cell * 2.4, 0, TAU); sc.fill();
      }
      // cells
      nodes.forEach((n) => {
        const rr = cell * (n.r + .7 + n.glow * 2.4), g = sc.createRadialGradient(n.x, n.y, 0, n.x, n.y, rr);
        g.addColorStop(0, hsl(n.c, 1, LIGHT ? 38 : 76)); g.addColorStop(.45, hsl(n.c, .5 + n.glow * .4)); g.addColorStop(1, hsl(n.c, 0));
        sc.fillStyle = g; sc.beginPath(); sc.arc(n.x, n.y, rr, 0, TAU); sc.fill();
      });
      // shockwaves (become dotted rings)
      for (let i = rings.length - 1; i >= 0; i--) {
        const g = rings[i]; g.r += 5.5; g.life -= .02; if (g.life <= 0) { rings.splice(i, 1); continue; }
        sc.lineWidth = cell * 1.6; sc.strokeStyle = hsl(24, g.life * .9); sc.beginPath(); sc.arc(g.x, g.y, g.r, 0, TAU); sc.stroke();
      }
      // cursor flashlight
      if (mouse.x > -1e3) { const g = sc.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 120); g.addColorStop(0, hsl(30, LIGHT ? .55 : .6, LIGHT ? 48 : 60)); g.addColorStop(1, hsl(30, 0)); sc.fillStyle = g; sc.beginPath(); sc.arc(mouse.x, mouse.y, 120, 0, TAU); sc.fill(); }
    }

    function dots() {
      const d = sc.getImageData(0, 0, ow, oh).data;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const lo = LIGHT ? .06 : .1, ink = T.ink;
      for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
        const i = (y * ow + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], lum = (.2126 * r + .7152 * g + .0722 * b) / 255;
        const size = LIGHT ? 1 - lum : lum, s2 = Math.min(1, Math.max(0, size - lo) * 1.9), rad = cell * .62 * Math.sqrt(s2);
        if (rad < .45) continue;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        ctx.fillStyle = sat > 45 ? (LIGHT ? `rgb(${r * .82 | 0},${g * .82 | 0},${b * .82 | 0})` : `rgb(${r},${g},${b})`) : ink;
        ctx.beginPath(); ctx.arc(x * cell + cell / 2, y * cell + cell / 2, rad, 0, TAU); ctx.fill();
      }
    }
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame); if (!visible) return;
      scene(now); dots();
    }

    build();
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 180); };
    addEventListener('resize', onResize);
    if (reduce) { nodes.forEach((n) => { n.glow = R() * .6; }); scene(0); dots(); alive = false; } else raf = requestAnimationFrame(frame);

    return function stop() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(rt); io.disconnect();
      hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); hero.removeEventListener('click', onClick);
      removeEventListener('resize', onResize); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    };
  }
};

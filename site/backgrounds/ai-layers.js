/* AI Dev hero background: "Neural Layers" — a layered network that fires forward passes when you touch it. */
(window.MedusaBG = window.MedusaBG || {})['ai-layers'] = {
  label: 'Neural Layers',
  start: (() => {
  function start(cv, reduce) {
    const T = window.MedusaTheme, lerp = (a, b, t) => a + (b - a) * t;
    const ctx = cv.getContext('2d'), hero = cv.parentElement;
    const LAYERS = [4, 7, 8, 7, 4], NAMES = ['input', 'embed', 'attend', 'reason', 'act'];
    const OUT = ['plan', 'tool call', 'patch', 'ok ✓', 'render()', '0.97', 'diff', 'done'];
    let W, H, dpr, wide, nodes = [], edges = [], pulses = [], tags = [], mouse = { x: -1e4, y: -1e4 }, t = 0, lastEmit = 0, ambient = 0, visible = true;
    const R = Math.random;
    function build() {
      dpr = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; wide = W > 900;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const x0 = wide ? W * .46 : W * .1, x1 = wide ? W * .95 : W * .9, y0 = wide ? 120 : H * .3, y1 = H - 100;
      nodes = []; edges = []; pulses = []; tags = [];
      LAYERS.forEach((n, l) => { for (let i = 0; i < n; i++) {
        const hx = x0 + (x1 - x0) * l / (LAYERS.length - 1) + (R() - .5) * 18, hy = y0 + (y1 - y0) * (i + .5) / n + (R() - .5) * 16;
        nodes.push({ l, hx, hy, x: hx, y: hy, r: 4 + R() * 3.5, glow: 0, ph: R() * 6.28, out: [] });
      } });
      nodes.forEach((a) => { if (a.l === LAYERS.length - 1) return;
        nodes.filter((b) => b.l === a.l + 1).sort((p, q) => Math.abs(p.hy - a.hy) - Math.abs(q.hy - a.hy)).slice(0, 3).forEach((b) => { const e = { a, b }; edges.push(e); a.out.push(e); }); });
    }
    function fire(n, amp = 1) {
      n.glow = Math.min(1, n.glow + amp);
      n.out.forEach((e) => { if (pulses.length < 260 && R() < .8) pulses.push({ e, u: 0, sp: .007 + R() * .008, c: (n.l + (R() * 2 | 0)) % 3 }); });
      if (!n.out.length) { tags.push({ x: n.x, y: n.y, s: OUT[R() * OUT.length | 0], life: 1 }); if (tags.length > 5) tags.shift(); }
    }
    const nearest = (x, y, maxD) => { let b = null, bd = maxD * maxD; nodes.forEach((n) => { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; b = n; } }); return b; };
    const onMove = (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    hero.addEventListener('pointermove', onMove);
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    hero.addEventListener('pointerleave', onLeave);
    const onClick = (e) => {
      if (e.target.closest('a,button')) return;
      const r = cv.getBoundingClientRect(), n = nearest(e.clientX - r.left, e.clientY - r.top, 9999);
      if (n) { fire(n, 1); nodes.filter((q) => q.l === 0).forEach((q, i) => setTimeout(() => fire(q, .8), 120 * i)); }
    };
    hero.addEventListener('click', onClick);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    const col = (i, a) => { const g = T.grad[i % 3]; return g + Math.round(a * 255).toString(16).padStart(2, '0'); };

    let raf = 0, alive = true;
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame); if (!visible) return; t += .016;
      ctx.clearRect(0, 0, W, H);
      const mm = wide ? 1 : .45;                                     // quieter behind the text on narrow screens
      ctx.globalAlpha = mm;
      if (now - lastEmit > 130 && mouse.x > -1e3) { const n = nearest(mouse.x, mouse.y, 120); if (n) { fire(n, .9); lastEmit = now; } }
      if (now - ambient > 900) { const ins = nodes.filter((n) => n.l === 0); fire(ins[R() * ins.length | 0], .7); ambient = now; }
      nodes.forEach((n) => {
        n.x = n.hx + Math.sin(t * .7 + n.ph) * 7; n.y = n.hy + Math.cos(t * .6 + n.ph * 1.3) * 7;
        const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
        if (d < 170) { const k = (1 - d / 170) * 16 / (d || 1); n.x += dx * k; n.y += dy * k; n.glow = Math.max(n.glow, (1 - d / 170) * .6); }
        n.glow *= .955;
      });
      ctx.lineWidth = 1; ctx.strokeStyle = T.edge; ctx.beginPath();
      edges.forEach((e) => { ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); }); ctx.stroke();
      ctx.lineCap = 'round';
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]; p.u += p.sp * (1 + p.e.a.glow);
        if (p.u >= 1) { fireNext(p.e.b); pulses.splice(i, 1); continue; }
        const ax = p.e.a.x, ay = p.e.a.y, bx = p.e.b.x, by = p.e.b.y, u0 = Math.max(0, p.u - .16);
        const g = ctx.createLinearGradient(lerp(ax, bx, u0), lerp(ay, by, u0), lerp(ax, bx, p.u), lerp(ay, by, p.u));
        g.addColorStop(0, col(p.c, 0)); g.addColorStop(1, col(p.c, .95));
        ctx.strokeStyle = g; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(lerp(ax, bx, u0), lerp(ay, by, u0)); ctx.lineTo(lerp(ax, bx, p.u), lerp(ay, by, p.u)); ctx.stroke();
      }
      nodes.forEach((n) => {
        if (n.glow > .02) { ctx.fillStyle = col(n.l, n.glow * .22); ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 8 + n.glow * 14, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = T.node; ctx.strokeStyle = n.glow > .08 ? col(n.l, .5 + n.glow * .5) : T.edge; ctx.lineWidth = 1.6 + n.glow * 1.4;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + n.glow * 2.5, 0, 6.283); ctx.fill(); ctx.stroke();
      });
      ctx.font = '600 12px "Plus Jakarta Sans",system-ui,sans-serif'; ctx.textAlign = 'center';
      for (let i = tags.length - 1; i >= 0; i--) {
        const g = tags[i]; g.life -= .012; if (g.life <= 0) { tags.splice(i, 1); continue; }
        ctx.globalAlpha = mm * Math.min(1, g.life * 1.6); ctx.fillStyle = T.ink; ctx.fillText(g.s, g.x, g.y - 16 - (1 - g.life) * 24);
      }
      ctx.globalAlpha = mm * .75; ctx.fillStyle = T.mute; ctx.font = '700 11px "Plus Jakarta Sans",system-ui,sans-serif';
      LAYERS.forEach((_, l) => { const n = nodes.find((q) => q.l === l); ctx.fillText(NAMES[l].toUpperCase(), n.hx, H - 62); });
      ctx.globalAlpha = 1;
    }
    function fireNext(n) { n.glow = 1; if (R() < .78) { n.out.forEach((e) => { if (pulses.length < 260 && R() < .6) pulses.push({ e, u: 0, sp: .007 + R() * .008, c: (n.l + (R() * 2 | 0)) % 3 }); }); }
      if (!n.out.length) { tags.push({ x: n.x, y: n.y, s: OUT[R() * OUT.length | 0], life: 1 }); if (tags.length > 5) tags.shift(); } }
    build();
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 180); };
    addEventListener('resize', onResize);
    if (reduce) { nodes.forEach((n) => { n.glow = R() * .4; }); frame(0); alive = false; }
    else raf = requestAnimationFrame(frame);
    return function stop() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(rt); io.disconnect();
      hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); hero.removeEventListener('click', onClick);
      removeEventListener('resize', onResize); ctx.clearRect(0, 0, cv.width, cv.height);
    };
  }


  return start;
  })()
};

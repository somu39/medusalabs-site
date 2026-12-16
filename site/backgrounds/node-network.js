/* BACKGROUND: "Node Network"
   Houdini-style node boxes drifting and wiring themselves together.
   Nodes move away from the cursor and the wires near it light up.
   Saved from the first Tools page. Select it with ?bg=node-network */
(window.MedusaBG = window.MedusaBG || {})['node-network'] = {
  label: 'Node Network',
  start(cv, reduce) {
    const ctx = cv.getContext('2d'), host = cv.parentElement;
    const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
    const T = window.MedusaTheme;
    const palette = [24, 340, 265, 200, 150];
    let W, H, nodes = [], mouse = { x: -999, y: -999 }, vis = true, tt = 0, raf = 0, alive = true, rt;

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(14, Math.min(34, Math.floor(W * H / 26000)));
      nodes = Array.from({ length: n }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25,
        hue: palette[i % palette.length], w: 54 + Math.random() * 30
      }));
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      if (reduce) frame();
    }
    const onMove = (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    const onLeave = () => { mouse.x = mouse.y = -999; };
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 180); };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave); addEventListener('resize', onResize);
    const io = new IntersectionObserver(([e]) => vis = e.isIntersecting); io.observe(cv);

    function frame() {
      if (!alive) return;
      if (!reduce) raf = requestAnimationFrame(frame);
      if (!vis) return; tt += .01;
      ctx.fillStyle = T.fade(.35); ctx.fillRect(0, 0, W, H);
      for (const n of nodes) {
        const dx = n.x - mouse.x, dy = n.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 180) { n.vx += (-dx / d) * .01; n.vy += (-dy / d) * .01; }
        n.vx *= .995; n.vy *= .995; n.x += n.vx; n.y += n.vy;
        if (n.x < -60) n.x = W + 40; if (n.x > W + 60) n.x = -40; if (n.y < -20) n.y = H + 10; if (n.y > H + 20) n.y = -10;
      }
      for (const a of nodes) {
        const near = nodes.filter(b => b !== a && b.x > a.x && Math.hypot(b.x - a.x, b.y - a.y) < 260)
          .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 2);
        for (const b of near) {
          const sx = a.x + a.w, ex = b.x, mx = (sx + ex) / 2, md = Math.hypot(mouse.x - (a.x + b.x) / 2, mouse.y - (a.y + b.y) / 2);
          ctx.strokeStyle = hsl(a.hue, 90, 60, md < 220 ? .55 : .2); ctx.lineWidth = md < 220 ? 1.8 : 1;
          ctx.beginPath(); ctx.moveTo(sx, a.y + 8); ctx.bezierCurveTo(mx, a.y + 8, mx, b.y + 8, ex, b.y + 8); ctx.stroke();
          const k = (tt * .6 + a.x * .003) % 1, u = 1 - k; ctx.fillStyle = hsl(a.hue, 95, 70, .9);
          const px = u ** 3 * sx + 3 * u * u * k * mx + 3 * u * k * k * mx + k ** 3 * ex;
          const py = u ** 3 * (a.y + 8) + 3 * u * u * k * (a.y + 8) + 3 * u * k * k * (b.y + 8) + k ** 3 * (b.y + 8);
          ctx.beginPath(); ctx.arc(px, py, 2.4, 0, 6.283); ctx.fill();
        }
      }
      for (const n of nodes) {
        const lit = Math.hypot(n.x - mouse.x, n.y - mouse.y) < 140;
        ctx.fillStyle = lit ? T.nodeHot : T.node; ctx.strokeStyle = lit ? hsl(n.hue, 90, 60, .85) : T.edge; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(n.x, n.y, n.w, 16, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hsl(n.hue, 85, 58); ctx.beginPath(); ctx.roundRect(n.x, n.y, 5, 16, [5, 0, 0, 5]); ctx.fill();
      }
    }
    size(); if (!reduce) frame();
    return function stop() {
      alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); removeEventListener('resize', onResize);
    };
  }
};

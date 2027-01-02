/* BACKGROUND: "Tool Graph"
   Your three tools as live nodes in a pipeline: Mixamo Sequencer + Animated Body -> Shot Sculpt Cluster -> Medusa Render Manager -> EXR.
   Drag any node (the rest of the graph stretches and springs back), hover to light up its wires,
   click a tool node to open its product popup. Faint ambient nodes drift behind, like the Node Network.
   Select it with ?bg=tool-graph */
(window.MedusaBG = window.MedusaBG || {})['tool-graph'] = {
  label: 'Tool Graph',
  start(cv, reduce, api) {
    const ctx = cv.getContext('2d'), host = cv.parentElement;
    const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
    const T = window.MedusaTheme;

    // nx, ny = home position inside the graph region (0..1). tool:true = clickable product (id matches tools.js).
    const gn = [
      { id: 'mix', tool: true, title: 'Mixamo Sequencer', sub: 'Animation', hue: 205, icon: 'clips', nx: .12, ny: .16 },
      { id: 'cache', title: 'Animated Body', sub: 'Input', hue: 150, icon: 'cache', nx: .12, ny: .64, small: true },
      { id: 'ssc', tool: true, title: 'Shot Sculpt Cluster', sub: 'CFX', hue: 24, icon: 'cluster', nx: .5, ny: .4 },
      { id: 'krm', tool: true, title: 'Medusa Render Manager', sub: 'Rendering', hue: 340, icon: 'queue', nx: .88, ny: .62 },
      { id: 'out', title: 'EXR Sequence', sub: 'Output', hue: 265, icon: 'frame', nx: .88, ny: .93, small: true }
    ];
    const by = Object.fromEntries(gn.map(n => [n.id, n]));
    const edges = [['mix', 'ssc'], ['cache', 'ssc'], ['ssc', 'krm'], ['krm', 'out']].map(([a, b]) => ({ a: by[a], b: by[b] }));
    gn.forEach(n => { n.x = n.y = n.vx = n.vy = 0; n.placed = false; });

    let W, H, wN = 190, amb = [], gridC = null, vis = true, alive = true, raf = 0, rt, last = performance.now(), time = 0;
    let hover = null, drag = null, touched = false;
    const P = { x: -999, y: -999 };

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = W > 900, reg = wide ? { x: .5, y: .15, w: .48, h: .74 } : { x: .04, y: .56, w: .92, h: .4 };
      wN = wide ? Math.min(200, W * .14) : Math.min(150, W * .3);
      for (const n of gn) {
        n.w = n.small ? wN * .8 : wN; n.h = (n.small ? .74 : 1) * Math.max(44, wN * .29);
        ctx.font = '600 9px "Plus Jakarta Sans",system-ui,sans-serif'; if (n.title) n.w = Math.max(n.w, Math.ceil(ctx.measureText(n.title).width) + 62);   // long titles get a wider node
        n.hx = W * (reg.x + reg.w * n.nx); n.hy = H * (reg.y + reg.h * n.ny);
        if (!n.placed) { n.x = n.hx; n.y = n.hy; n.placed = true; }
      }
      amb = Array.from({ length: Math.max(8, Math.min(16, Math.floor(W * H / 60000))) }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22,
        w: 44 + Math.random() * 28, hue: [24, 340, 265, 205, 150][i % 5]
      }));
      gridC = document.createElement('canvas'); gridC.width = W; gridC.height = H;
      const g = gridC.getContext('2d'); g.fillStyle = T.grid;
      for (let x = 20; x < W; x += 36) for (let y = 20; y < H; y += 36) g.fillRect(x, y, 1.4, 1.4);
      if (reduce) draw(0);
    }

    /* ---- pointer ---- */
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pick = (x, y) => {
      for (let i = gn.length - 1; i >= 0; i--) { const n = gn[i]; if (Math.abs(x - n.x) <= n.w / 2 + 6 && Math.abs(y - n.y) <= n.h / 2 + 6) return n; }
      return null;
    };
    const onMove = (e) => {
      [P.x, P.y] = pos(e);
      if (drag && !drag.moved && Math.hypot(P.x - drag.sx, P.y - drag.sy) > 5) drag.moved = true;
      hover = drag ? drag.n : pick(P.x, P.y);
      host.style.cursor = hover ? (drag && drag.moved ? 'grabbing' : hover.tool ? 'pointer' : 'grab') : '';
      if (reduce) draw(0);
    };
    const onDown = (e) => {
      if (e.target.closest('a,button')) return;
      const [x, y] = pos(e), n = pick(x, y); if (!n) return;
      touched = true; drag = { n, ox: n.x - x, oy: n.y - y, sx: x, sy: y, moved: false, touch: e.pointerType === 'touch' };
      if (!drag.touch) { host.style.userSelect = 'none'; try { host.setPointerCapture(e.pointerId); } catch (_) {} }
    };
    const onUp = () => {
      if (!drag) return;
      if (!drag.moved && drag.n.tool && api && api.open) api.open(drag.n.id);
      drag = null; host.style.userSelect = '';
    };
    const onLeave = () => { if (!drag) { hover = null; P.x = P.y = -999; host.style.cursor = ''; } };
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 160); };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerdown', onDown);
    addEventListener('pointerup', onUp); host.addEventListener('pointerleave', onLeave); addEventListener('resize', onResize);
    const io = new IntersectionObserver(([e]) => vis = e.isIntersecting); io.observe(cv);

    /* ---- drawing helpers ---- */
    function icon(type, x, y, hue) {
      const c = ctx, col = hsl(hue, 90, 62);
      c.save(); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 1.5; c.lineCap = 'round';
      if (type === 'clips') { c.beginPath(); c.roundRect(x - 9, y - 7, 11, 5, 2); c.fill(); c.beginPath(); c.roundRect(x - 3, y + 1, 12, 5, 2); c.fill(); }
      else if (type === 'cluster') { c.beginPath(); c.arc(x, y, 7, 0, 6.283); c.stroke(); [[0, -3], [3, 2], [-3, 3], [0, 0]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a, y + b, 1.6, 0, 6.283); c.fill(); }); }
      else if (type === 'queue') { [[-8, 14], [-2, 9], [4, 5]].forEach(([dy, w], i) => { c.beginPath(); c.roundRect(x - 8, y - 7 + i * 5, w + 3, 3, 1.5); c.fill(); }); }
      else if (type === 'cache') { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(x - 6 + i * 6, y - 3 + j * 6, 1.7, 0, 6.283); c.fill(); } }
      else { c.beginPath(); c.roundRect(x - 9, y - 6, 18, 12, 2); c.stroke(); c.beginPath(); c.moveTo(x - 2, y - 3); c.lineTo(x + 4, y); c.lineTo(x - 2, y + 3); c.closePath(); c.fill(); }
      c.restore();
    }
    function drawNode(n, hot) {
      const c = ctx, w = n.w, h = n.h, x = n.x - w / 2, y = n.y - h / 2;
      c.save(); c.translate(n.x, n.y); c.scale(hot ? 1.045 : 1, hot ? 1.045 : 1); c.translate(-n.x, -n.y);
      if (hot) { c.shadowColor = hsl(n.hue, 95, 60, .75); c.shadowBlur = 26; }
      if (!hot && T.light) {   // cheap soft shadow (no blur filter)
        c.fillStyle = 'rgba(90,60,30,.06)'; c.beginPath(); c.roundRect(x - 3, y + 2, w + 6, h + 7, 13); c.fill();
        c.fillStyle = 'rgba(90,60,30,.08)'; c.beginPath(); c.roundRect(x - 1, y + 3, w + 2, h + 3, 11); c.fill();
      }
      c.fillStyle = hot ? T.nodeHot : T.node; c.strokeStyle = hot ? hsl(n.hue, 95, 58, .95) : T.edge; c.lineWidth = 1.2;
      c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill(); c.stroke(); c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.fillStyle = hsl(n.hue, 90, 58); c.beginPath(); c.roundRect(x, y, 6, h, [10, 0, 0, 10]); c.fill();
      icon(n.icon, x + 25, n.y, n.hue);
      const maxW = w - 54; let fs = 13; c.textBaseline = 'middle';
      c.font = `600 ${fs}px "Plus Jakarta Sans",system-ui,sans-serif`;
      while (c.measureText(n.title).width > maxW && fs > 9) { fs -= .5; c.font = `600 ${fs}px "Plus Jakarta Sans",system-ui,sans-serif`; }
      c.fillStyle = T.ink; c.fillText(n.title, x + 44, n.y - (n.sub ? 7 : 0));
      if (n.sub) { c.fillStyle = hot && n.tool ? hsl(n.hue, 90, T.light ? 40 : 70) : T.mute; c.font = '400 11px "DM Sans",system-ui,sans-serif'; c.fillText(hot && n.tool && !drag ? 'Click to open ↗' : n.sub, x + 44, n.y + 9); }
      c.fillStyle = hsl(n.hue, 90, 58); c.strokeStyle = T.bg; c.lineWidth = 2;
      for (const px of [x, x + w]) { c.beginPath(); c.arc(px, n.y, 4.5, 0, 6.283); c.fill(); c.stroke(); }
      c.restore();
    }
    function wire(a, b, hot, t, i) {
      const sx = a.x + a.w / 2, sy = a.y, ex = b.x - b.w / 2, ey = b.y, mx = (sx + ex) / 2;
      const g = ctx.createLinearGradient(sx, 0, ex, 0);
      g.addColorStop(0, hsl(a.hue, 90, 62, hot ? .95 : .4)); g.addColorStop(1, hsl(b.hue, 90, 62, hot ? .95 : .4));
      ctx.strokeStyle = g; ctx.lineWidth = hot ? 2.4 : 1.4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.bezierCurveTo(mx, sy, mx, ey, ex, ey); ctx.stroke();
      for (let p = 0; p < 2; p++) {
        const k = (t * (hot ? .55 : .22) + i * .23 + p * .5) % 1, u = 1 - k;
        const bx = u ** 3 * sx + 3 * u * u * k * mx + 3 * u * k * k * mx + k ** 3 * ex, by = u ** 3 * sy + 3 * u * u * k * sy + 3 * u * k * k * ey + k ** 3 * ey;
        ctx.fillStyle = hsl(a.hue + (b.hue - a.hue) * k, 95, 72, hot ? 1 : .75); ctx.beginPath(); ctx.arc(bx, by, hot ? 3.4 : 2.4, 0, 6.283); ctx.fill();
      }
    }

    function draw(t) {
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      if (gridC) ctx.drawImage(gridC, 0, 0, W, H);
      // ambient nodes
      for (const a of amb) {
        const nearest = amb.filter(b => b !== a && b.x > a.x && Math.hypot(b.x - a.x, b.y - a.y) < 240).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
        if (nearest) { ctx.strokeStyle = hsl(a.hue, 80, 60, .13); ctx.lineWidth = 1; const sx = a.x + a.w, mx = (sx + nearest.x) / 2; ctx.beginPath(); ctx.moveTo(sx, a.y + 7); ctx.bezierCurveTo(mx, a.y + 7, mx, nearest.y + 7, nearest.x, nearest.y + 7); ctx.stroke(); }
      }
      for (const a of amb) {
        ctx.fillStyle = T.light ? 'rgba(255,255,255,.85)' : 'rgba(21,21,29,.75)'; ctx.strokeStyle = T.faint; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(a.x, a.y, a.w, 14, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hsl(a.hue, 80, 55, .7); ctx.beginPath(); ctx.roundRect(a.x, a.y, 4, 14, [5, 0, 0, 5]); ctx.fill();
      }
      // pipeline
      edges.forEach((e, i) => wire(e.a, e.b, hover && (hover === e.a || hover === e.b), t, i));
      for (const n of gn) if (n !== hover) drawNode(n, false);
      if (hover) drawNode(hover, true);
      // hint
      if (!touched && W > 600) {
        ctx.fillStyle = T.mute; ctx.font = '500 10px "Plus Jakarta Sans",system-ui,sans-serif'; ctx.textBaseline = 'alphabetic';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
        ctx.textAlign = 'right'; ctx.fillText('DRAG A NODE · CLICK A TOOL TO OPEN IT', W - 28, H - 24); ctx.textAlign = 'left';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
    }

    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, .05); last = now; if (!vis) return;
      time += dt; const f = dt * 60;
      // spring physics for the pipeline nodes
      for (const n of gn) {
        if (drag && drag.n === n && !drag.touch) { n.x = P.x + drag.ox; n.y = P.y + drag.oy; n.vx = n.vy = 0; continue; }
        n.vx += (n.hx - n.x) * .014 * f; n.vy += (n.hy - n.y) * .014 * f;
      }
      for (const e of edges) {
        const dx = (e.b.x - e.a.x) - (e.b.hx - e.a.hx), dy = (e.b.y - e.a.y) - (e.b.hy - e.a.hy), fx = dx * .009 * f, fy = dy * .009 * f;
        e.a.vx += fx; e.a.vy += fy; e.b.vx -= fx; e.b.vy -= fy;
      }
      const damp = Math.pow(.9, f);
      for (const n of gn) { if (drag && drag.n === n && !drag.touch) continue; n.vx *= damp; n.vy *= damp; n.x += n.vx * f; n.y += n.vy * f; }
      // ambient drift
      for (const a of amb) {
        const dx = a.x - P.x, dy = a.y - P.y, d = Math.hypot(dx, dy);
        if (d < 170) { a.vx += dx / d * .012 * f; a.vy += dy / d * .012 * f; }
        a.vx *= Math.pow(.995, f); a.vy *= Math.pow(.995, f); a.x += a.vx * f; a.y += a.vy * f;
        if (a.x < -80) a.x = W + 40; if (a.x > W + 80) a.x = -40; if (a.y < -20) a.y = H + 10; if (a.y > H + 20) a.y = -10;
      }
      draw(time);
    }
    size(); if (!reduce) raf = requestAnimationFrame(frame);
    return function stop() {
      alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerdown', onDown); removeEventListener('pointerup', onUp);
      host.removeEventListener('pointerleave', onLeave); removeEventListener('resize', onResize);
      host.style.cursor = ''; host.style.userSelect = '';
    };
  }
};

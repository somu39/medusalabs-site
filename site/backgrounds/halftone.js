/* Shared halftone engine for the AI Dev backgrounds (Dot Matrix family).
   A scene is painted onto a tiny canvas (1 pixel = 1 dot); every frame it is re-drawn as a grid of dots whose size
   follows ink density, exactly like the Dispatch pictures.
   Usage:  const h = MedusaHalftone(cv, {cell:[8,7]});
           return h.run({ rebuild(h){}, frame(h, now, dt){ h.begin(); ...paint on h.sc in CSS px...; h.end(); }, click(h,x,y){} }, reduce);  */
window.MedusaHalftone = function (cv, opts) {
  opts = opts || {};
  const T = window.MedusaTheme, LIGHT = T.light, ctx = cv.getContext('2d'), hero = cv.parentElement;
  const sm = document.createElement('canvas'), sc = sm.getContext('2d', { willReadFrequently: true }), TAU = 6.2832;
  const h = { T, LIGHT, ctx, sc, cell: 8, W: 0, H: 0, dpr: 1, ow: 0, oh: 0, wide: true, mouse: { x: -1e4, y: -1e4 }, TAU };
  const cells = opts.cell || [8, 7];

  h.hsl = (hue, a = 1, l) => `hsla(${hue},88%,${l == null ? (LIGHT ? 50 : 62) : l}%,${a})`;
  h.resize = function () {
    h.dpr = Math.min(devicePixelRatio || 1, 1.5); h.W = cv.clientWidth; h.H = cv.clientHeight; h.wide = h.W > 900;
    cv.width = h.W * h.dpr; cv.height = h.H * h.dpr; ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0);
    h.cell = h.wide ? cells[0] : cells[1]; h.ow = Math.ceil(h.W / h.cell); h.oh = Math.ceil(h.H / h.cell); sm.width = h.ow; sm.height = h.oh;
  };
  h.begin = function () {
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.fillStyle = T.bg; sc.fillRect(0, 0, h.ow, h.oh);
    sc.setTransform(1 / h.cell, 0, 0, 1 / h.cell, 0, 0); sc.lineCap = 'round';
  };
  h.end = function () {
    const { ow, oh, cell, W, H } = h, d = sc.getImageData(0, 0, ow, oh).data, lo = LIGHT ? .06 : .1, ink = T.ink;
    ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const i = (y * ow + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], lum = (.2126 * r + .7152 * g + .0722 * b) / 255;
      const s = LIGHT ? 1 - lum : lum, s2 = Math.min(1, Math.max(0, s - lo) * 1.9), rad = cell * .62 * Math.sqrt(s2);
      if (rad < .45) continue;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      ctx.fillStyle = sat > 45 ? (LIGHT ? `rgb(${r * .82 | 0},${g * .82 | 0},${b * .82 | 0})` : `rgb(${r},${g},${b})`) : ink;
      ctx.beginPath(); ctx.arc(x * cell + cell / 2, y * cell + cell / 2, rad, 0, TAU); ctx.fill();
    }
  };

  h.run = function (scene, reduce) {
    let alive = true, visible = true, raf = 0, last = 0, rt;
    const rebuild = () => { h.resize(); scene.rebuild && scene.rebuild(h); };
    const onMove = (e) => { const r = cv.getBoundingClientRect(); h.mouse.x = e.clientX - r.left; h.mouse.y = e.clientY - r.top; };
    const onLeave = () => { h.mouse.x = h.mouse.y = -1e4; };
    const onClick = (e) => { if (e.target.closest('a,button')) return; const r = cv.getBoundingClientRect(); scene.click && scene.click(h, e.clientX - r.left, e.clientY - r.top); };
    const onResize = () => { clearTimeout(rt); rt = setTimeout(rebuild, 180); };
    hero.addEventListener('pointermove', onMove); hero.addEventListener('pointerleave', onLeave); hero.addEventListener('click', onClick); addEventListener('resize', onResize);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    const tick = (now) => {
      if (!alive) return; raf = requestAnimationFrame(tick); if (!visible) return;
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; scene.frame(h, now, dt);
    };
    rebuild();
    if (reduce) { scene.frame(h, 1000, .016); alive = false; } else raf = requestAnimationFrame(tick);
    return function stop() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(rt); io.disconnect();
      hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); hero.removeEventListener('click', onClick); removeEventListener('resize', onResize);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    };
  };
  return h;
};

/* AI Dev hero background: "Dot Tide"
   A calm ocean of halftone dots. Overlapping swells roll diagonally across the page; dot size is wave height, colour
   shifts orange -> pink -> violet along the crest. Your cursor pushes a swell up under it; click to drop a ripple.
   Motion style: slow, fluid, continuous (no discrete objects). */
(window.MedusaBG = window.MedusaBG || {})['dot-tide'] = {
  label: 'Dot Tide',
  start(cv, reduce) {
    const h = window.MedusaHalftone(cv, { cell: [9, 8] }), T = h.T, LIGHT = h.LIGHT, sin = Math.sin, exp = Math.exp;
    const STOPS = [24, 346, 300, 258], NB = 18;           // crest hue ramp, colour buckets
    const bucketCol = [];
    for (let b = 0; b < NB; b++) {
      const f = b / (NB - 1) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, f | 0), hue = STOPS[i] + (STOPS[i + 1] - STOPS[i]) * (f - i);
      bucketCol.push(`hsl(${hue},${LIGHT ? 78 : 84}%,${LIGHT ? 46 : 62}%)`);
    }
    let rings = [], t = 0;
    const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

    return h.run({
      rebuild() { rings = []; },
      click(h, x, y) { rings.push({ x, y, r: 0, life: 1 }); },
      frame(h, now, dt) {
        t += dt; const { W, H, cell, ctx, mouse } = h, cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
        for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.r += 260 * dt; g.life -= .45 * dt; if (g.life <= 0) rings.splice(i, 1); }
        ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        const inkPath = new Path2D(), paths = new Array(NB).fill(0).map(() => new Path2D());
        const mx = mouse.x, my = mouse.y;
        for (let j = 0; j < rows; j++) {
          const y = j * cell + cell / 2, vy = y / H, env = .5 + .5 * vy;
          for (let i = 0; i < cols; i++) {
            const x = i * cell + cell / 2, u = x / W;
            let v = sin(x * .011 + t * 1.05 + sin(y * .007 + t * .45) * 1.7) * .5
                  + sin((x * .72 + y) * .0085 - t * .8) * .34
                  + sin(y * .019 + t * .6 + x * .004) * .2
                  + sin((x - y * .6) * .026 + t * 1.5) * .09;
            const dx = x - mx, dy = y - my, dm = dx * dx + dy * dy;
            if (dm < 40000) v += .8 * exp(-dm / 8000);
            for (let k = 0; k < rings.length; k++) {
              const g = rings[k], d = Math.hypot(x - g.x, y - g.y) - g.r; if (d > -90 && d < 90) v += sin(d * .11) * exp(-d * d / 1600) * g.life * 1.3;
            }
            let s = (v + 1.1) / 2.2; s = s < 0 ? 0 : s > 1 ? 1 : s;
            s *= h.wide ? .28 + .72 * smooth(.16, .52, u) : .22 + .78 * smooth(.5, .85, vy);   // calmer behind the headline
            s *= env + .08;
            const rad = cell * .62 * Math.pow(s, 1.25) * 1.55;
            if (rad < .5) continue;
            const R = Math.min(rad, cell * .66);
            const target = s > (LIGHT ? .44 : .5) ? paths[Math.min(NB - 1, Math.max(0, ((u * .75 + (1 - vy) * .25 + (s - .5) * .5) * (NB - 1)) | 0))] : inkPath;
            target.moveTo(x + R, y); target.arc(x, y, R, 0, h.TAU);
          }
        }
        ctx.fillStyle = T.ink; ctx.globalAlpha = LIGHT ? .78 : .66; ctx.fill(inkPath); ctx.globalAlpha = 1;
        for (let b = 0; b < NB; b++) { ctx.fillStyle = bucketCol[b]; ctx.fill(paths[b]); }
      }
    }, reduce);
  }
};

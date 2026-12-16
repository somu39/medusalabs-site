/* AI Dev hero background: "Dot Galaxy"
   A spinning spiral galaxy printed in halftone: a glowing core, two curling arms that rotate faster near the centre,
   a twinkling starfield, and little satellites on orbit rings. Move the mouse to tilt the disc; click to set off a
   supernova that throws out a burst of stars and a shock ring.
   Motion style: slow rotation + orbits + depth (a tilted disc seen in perspective). */
(window.MedusaBG = window.MedusaBG || {})['dot-galaxy'] = {
  label: 'Dot Galaxy',
  start(cv, reduce) {
    const h = window.MedusaHalftone(cv, { cell: [8, 7] }), LIGHT = h.LIGHT, R = Math.random, TAU = h.TAU, cos = Math.cos, sin = Math.sin;
    const HUES = [24, 342, 290, 258, 200];
    let stars = [], bg = [], sats = [], burst = [], shocks = [], t = 0, tilt = .42, rot = -.32, tiltT = .42, rotT = -.32, cx, cy, RAD;

    return h.run({
      rebuild(h) {
        const { W, H, wide } = h; cx = wide ? W * .67 : W * .5; cy = H * (wide ? .5 : .8); RAD = Math.min(W * (wide ? .32 : .46), H * (wide ? 1.05 : .62));
        const N = wide ? 1700 : 850; stars = []; bg = []; sats = []; burst = []; shocks = [];
        for (let i = 0; i < N; i++) {
          const arm = i % 2, rr = Math.pow(R(), .72), r = rr * RAD, a0 = arm * Math.PI + rr * 6.2 + (R() - .5) * (.25 + rr * .5);
          const hue = rr < .22 ? 24 : rr < .5 ? 346 : rr < .75 ? 290 : 258 + R() * 30;
          stars.push({ r, a0, w: .55 / Math.sqrt(rr * .9 + .12), rad: .45 + R() * .85, col: h.hsl(hue + (R() - .5) * 20, .55 + R() * .4, LIGHT ? 46 : 64), z: (R() - .5) * .12 });
        }
        for (let i = 0; i < (wide ? 140 : 70); i++) bg.push({ x: R() * W, y: R() * H, ph: R() * 6.3, sp: .6 + R() * 1.6, rad: .35 + R() * .5, col: h.hsl(HUES[i % 5], .8) });
        for (let i = 0; i < 4; i++) sats.push({ r: RAD * (.28 + i * .2), a: R() * 6.3, w: .5 / Math.sqrt(.3 + i * .2) * (i % 2 ? -1 : 1), hue: HUES[i], trail: [] });
      },
      click(h, x, y) {
        const px = x, py = y; shocks.push({ x: px, y: py, r: 4, life: 1 });
        for (let i = 0; i < 70; i++) { const a = R() * TAU, s = 40 + R() * 170; burst.push({ x: px, y: py, vx: cos(a) * s, vy: sin(a) * s, life: 1, hue: HUES[i % 5] }); }
      },
      frame(h, now, dt) {
        t += dt; const { sc, W, H, cell, mouse } = h;
        if (mouse.x > -1e3) { tiltT = .3 + (mouse.y / H) * .34; rotT = -.32 + ((mouse.x / W) - .5) * .5; } else { tiltT = .42; rotT = -.32; }
        tilt += (tiltT - tilt) * .04; rot += (rotT - rot) * .04;
        h.begin();
        // twinkling starfield
        bg.forEach((s) => { const a = .25 + .75 * (.5 + .5 * sin(t * s.sp + s.ph)); sc.globalAlpha = a; sc.fillStyle = s.col; sc.beginPath(); sc.arc(s.x, s.y, cell * s.rad * .9, 0, TAU); sc.fill(); }); sc.globalAlpha = 1;
        // core glow
        const cg = sc.createRadialGradient(cx, cy, 0, cx, cy, RAD * .42), pulse = .85 + .15 * sin(t * 1.6);
        cg.addColorStop(0, h.hsl(30, pulse, LIGHT ? 48 : 78)); cg.addColorStop(.25, h.hsl(24, .7 * pulse)); cg.addColorStop(.65, h.hsl(342, .2)); cg.addColorStop(1, h.hsl(342, 0));
        sc.fillStyle = cg; sc.beginPath(); sc.arc(cx, cy, RAD * .42, 0, TAU); sc.fill();
        const cr = cos(rot), sr = sin(rot);
        // orbit rings (faint) + satellites with trails
        sats.forEach((s) => {
          sc.lineWidth = cell * .55; sc.strokeStyle = h.hsl(s.hue, LIGHT ? .22 : .2); sc.beginPath();
          for (let k = 0; k <= 64; k++) { const a = k / 64 * TAU, ex = cos(a) * s.r, ey = sin(a) * s.r * tilt; const X = cx + ex * cr - ey * sr, Y = cy + ex * sr + ey * cr; k ? sc.lineTo(X, Y) : sc.moveTo(X, Y); } sc.stroke();
          s.a += s.w * dt; const ex = cos(s.a) * s.r, ey = sin(s.a) * s.r * tilt, X = cx + ex * cr - ey * sr, Y = cy + ex * sr + ey * cr;
          s.trail.push(X, Y); if (s.trail.length > 36) s.trail.splice(0, 2);
          for (let k = 0; k < s.trail.length; k += 2) { sc.fillStyle = h.hsl(s.hue, (k / s.trail.length) * .7); sc.beginPath(); sc.arc(s.trail[k], s.trail[k + 1], cell * (.4 + k / s.trail.length * .6), 0, TAU); sc.fill(); }
          sc.fillStyle = h.hsl(s.hue, 1, LIGHT ? 40 : 74); sc.beginPath(); sc.arc(X, Y, cell * 1.5, 0, TAU); sc.fill();
        });
        // the disc
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i], a = s.a0 + s.w * t, ex = cos(a) * s.r, ey = sin(a) * s.r * tilt + s.z * s.r;
          const X = cx + ex * cr - ey * sr, Y = cy + ex * sr + ey * cr;
          sc.fillStyle = s.col; sc.beginPath(); sc.arc(X, Y, cell * s.rad, 0, TAU); sc.fill();
        }
        // supernova bits
        for (let i = shocks.length - 1; i >= 0; i--) { const g = shocks[i]; g.r += 240 * dt; g.life -= .8 * dt; if (g.life <= 0) { shocks.splice(i, 1); continue; } sc.lineWidth = cell * 1.5; sc.strokeStyle = h.hsl(24, g.life * .85); sc.beginPath(); sc.arc(g.x, g.y, g.r, 0, TAU); sc.stroke(); }
        for (let i = burst.length - 1; i >= 0; i--) { const b = burst[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .985; b.vy *= .985; b.life -= .7 * dt; if (b.life <= 0) { burst.splice(i, 1); continue; } sc.fillStyle = h.hsl(b.hue, b.life); sc.beginPath(); sc.arc(b.x, b.y, cell * (.5 + b.life * .7), 0, TAU); sc.fill(); }
        h.end();
      }
    }, reduce);
  }
};

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== look: light (friendly, default) or dark. Canvases read these colours. ===== */
  const LIGHT = document.documentElement.dataset.theme !== 'dark';
  const THEME = window.MedusaTheme = LIGHT ? {
    light: true, bg: '#e8e4db', bg2: '#ddd8cd', fade: a => `rgba(232,228,219,${a})`, ink: '#25222d', mute: '#5d5966',
    node: '#ffffff', nodeHot: '#ffffff', edge: 'rgba(38,35,47,.2)', faint: 'rgba(38,35,47,.08)', grid: 'rgba(38,35,47,.12)',
    track: 'rgba(38,35,47,.09)', wire: 'rgba(38,35,47,.24)', artTop: h => `hsl(${h},90%,95%)`, shadow: 'rgba(90,60,30,.22)',
    grad: ['#ff8a2a', '#f0457f', '#7a5cf0']
  } : {
    light: false, bg: '#07070a', bg2: '#0e0e14', fade: a => `rgba(7,7,10,${a})`, ink: '#f4f1ec', mute: '#9a97a3',
    node: '#15151d', nodeHot: '#242432', edge: 'rgba(255,255,255,.17)', faint: 'rgba(255,255,255,.08)', grid: 'rgba(255,255,255,.07)',
    track: 'rgba(255,255,255,.07)', wire: 'rgba(255,255,255,.22)', artTop: h => `hsl(${h},45%,9%)`, shadow: 'rgba(0,0,0,.5)',
    grad: ['#ffa24d', '#ff4d6d', '#7c5cff']
  };

  /* ===== MedusaLabs mark: single source of truth (same geometry as assets/logo_mark_white.svg) ===== */
  const MARK = {
    vb: '135.9 306.5 728.2 387',
    paths: [
      'M482.19,693.50 L551.11,693.50 A52,52 0 0 0 593.17,610.94 L399.24,344.01 A91,91 0 0 0 236.29,380.14 L215.72,486.00 C252.20,446.19 270.53,452.67 278.76,464.00 L423.94,663.82 A72,72 0 0 0 482.19,693.50 Z',
      'M743.19,693.50 L812.11,693.50 A52,52 0 0 0 854.17,610.94 L660.24,344.01 A91,91 0 0 0 496.09,388.30 A36,36 0 0 0 502.78,413.10 L684.94,663.82 A72,72 0 0 0 743.19,693.50 Z'
    ],
    circle: [214.90, 614.50, 79]
  };
  const markSVG = (cls = '') =>
    `<svg class="${cls}" viewBox="${MARK.vb}" aria-hidden="true">` +
    MARK.paths.map(d => `<path pathLength="1" d="${d}"/>`).join('') +
    `<circle pathLength="1" cx="${MARK.circle[0]}" cy="${MARK.circle[1]}" r="${MARK.circle[2]}"/></svg>`;
  // shared brand gradient (user-space so every shape in a mark shares one sweep)
  document.body.insertAdjacentHTML('afterbegin',
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="mg" gradientUnits="userSpaceOnUse" x1="136" y1="306" x2="864" y2="694">' +
    `<stop offset="0" stop-color="${THEME.grad[0]}"/><stop offset=".55" stop-color="${THEME.grad[1]}"/><stop offset="1" stop-color="${THEME.grad[2]}"/>` +
    '</linearGradient></defs></svg>');
  document.querySelectorAll('[data-mark]').forEach(el => { el.innerHTML = markSVG(el.dataset.mark); });

  /* ===== intro: the mark draws itself, fills, then the page opens (once per session) ===== */
  const ready = () => document.body.classList.add('ready');
  let seen = false; try { seen = !!sessionStorage.getItem('medusa-intro'); } catch (e) {}
  if (reduce || seen) {
    addEventListener('load', () => requestAnimationFrame(ready));
  } else {
    const L = document.createElement('div');
    L.className = 'loader'; L.innerHTML = markSVG('lmark') + '<p>MedusaLabs</p>';
    document.body.appendChild(L);
    document.documentElement.style.overflow = 'hidden';
    let loaded = document.readyState === 'complete', finished = false;
    addEventListener('load', () => { loaded = true; });
    const finish = () => {
      if (finished) return; finished = true;
      try { sessionStorage.setItem('medusa-intro', '1'); } catch (e) {}
      L.classList.add('out'); document.documentElement.style.overflow = '';
      setTimeout(() => L.remove(), 1000); ready();
    };
    setTimeout(function wait() { (loaded || performance.now() > 5000) ? finish() : setTimeout(wait, 100); }, 2300);
  }
  document.getElementById('yr').textContent = new Date().getFullYear();
  document.querySelectorAll('a[data-top]').forEach((a) => a.addEventListener('click', () => window.scrollTo({ top: 0 })));

  // reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach((el, i) => {
    if (el.closest('.grid')) el.style.transitionDelay = (i % 3) * 90 + 'ms';
    io.observe(el);
  });
  // big background mark draws itself when scrolled into view
  const mio = new IntersectionObserver((es) => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); mio.unobserve(e.target); }
  }), { threshold: .25 });
  document.querySelectorAll('.bigmark').forEach(el => mio.observe(el));

  // count-up stats
  const cio = new IntersectionObserver((es) => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick); cio.unobserve(el);
  }), { threshold: .6 });
  document.querySelectorAll('[data-count]').forEach(el => cio.observe(el));

  // scroll progress
  const bar = document.querySelector('.progress');
  const onScroll = () => {
    const h = document.documentElement;
    bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%';
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // header: floating islands (logo | link dock with a gliding lens | actions)
  (function () {
    const header = document.querySelector('.nav'), nav = header && header.querySelector('nav'); if (!nav) return;
    const logo = header.querySelector('.logo');
    if (logo) [...logo.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement('span'); sp.className = 'lt'; sp.textContent = n.textContent.trim(); logo.replaceChild(sp, n); } });
    const links = [...nav.querySelectorAll('a:not(.pill)')], pill = nav.querySelector('.pill');
    const dock = document.createElement('div'), lens = document.createElement('i'), acts = document.createElement('div');
    dock.className = 'dock'; lens.className = 'lens'; acts.className = 'acts';
    const qs = new URLSearchParams(location.search).get('nav'), peek = document.createElement('span'), wrap = document.createElement('div'), li = document.createElement('div');
    if (qs) { try { localStorage.setItem('medusa-nav', qs); } catch (e) {} }
    let style = qs; if (!style) { try { style = localStorage.getItem('medusa-nav'); } catch (e) {} }
    document.documentElement.dataset.nav = style === 'notch' ? 'notch' : 'island';
    peek.className = 'peek'; peek.innerHTML = '<i class="pd"></i><b>Menu</b><em>\u2304</em>'; wrap.className = 'links'; li.className = 'li';
    li.appendChild(lens); links.forEach(a => li.appendChild(a)); wrap.appendChild(li); dock.appendChild(peek); dock.appendChild(wrap);
    if (pill) acts.appendChild(pill);
    nav.prepend(dock); nav.appendChild(acts);
    const cur = () => links.find(a => a.classList.contains('active')) || links.find(a => a.classList.contains('spy'));
    const put = (a) => {
      if (!a || !a.offsetWidth) { lens.style.opacity = 0; return; }
      lens.style.opacity = 1; lens.style.width = a.offsetWidth + 'px'; lens.style.height = a.offsetHeight + 'px'; lens.style.transform = `translate(${a.offsetLeft}px,${a.offsetTop}px)`;
    };
    let hov = false;
    const pk = peek.querySelector('b'), label = () => { const c = cur(); pk.textContent = c ? c.textContent : 'Menu'; };
    dock.addEventListener('pointerenter', () => put(cur()));
    links.forEach(a => a.addEventListener('pointerenter', () => { hov = true; put(a); }));
    dock.addEventListener('pointerleave', () => { hov = false; put(cur()); });
    const place = () => { lens.style.transition = 'none'; put(cur()); label(); lens.offsetWidth; lens.style.transition = ''; };
    place(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(place); addEventListener('resize', place);
    // scroll: compact logo, hide on scroll-down, dock progress line, section spy (home)
    const spy = links.filter(a => /^#\w/.test(a.getAttribute('href') || '')), secs = spy.map(a => document.querySelector(a.getAttribute('href')));
    let ly = scrollY;
    const onS = () => {
      const y = scrollY, de = document.documentElement;
      header.classList.toggle('min', y > 60);
      if (y > 240 && y > ly + 6) header.classList.add('hide'); else if (y < ly - 6 || y < 240) header.classList.remove('hide');
      ly = y; dock.style.setProperty('--p', Math.max(0, Math.min(1, y / Math.max(1, de.scrollHeight - de.clientHeight))).toFixed(4));
      if (spy.length) {
        let hit = null; secs.forEach((sec, i) => { if (sec) { const r = sec.getBoundingClientRect(); if (r.top < innerHeight * .45 && r.bottom > innerHeight * .45) hit = spy[i]; } });
        spy.forEach(a => a.classList.toggle('spy', a === hit)); label(); if (!hov) put(cur());
      }
    };
    addEventListener('scroll', onS, { passive: true }); onS();
  })();

  // look toggle (light <-> dark)
  const navLinks = document.querySelector('.nav nav');
  if (navLinks) {
    const tb = document.createElement('button');
    tb.className = 'themebtn'; tb.type = 'button'; tb.title = LIGHT ? 'Switch to the dark look' : 'Switch to the light look';
    tb.setAttribute('aria-label', tb.title);
    tb.innerHTML = '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
      '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    tb.addEventListener('click', () => { try { localStorage.setItem('medusa-theme', LIGHT ? 'dark' : 'light'); } catch (e) {} location.reload(); });
    (navLinks.querySelector('.acts') || navLinks).appendChild(tb);
  }

  // cursor
  const cur = document.querySelector('.cursor');
  let cx = 0, cy = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY; cur.classList.add('on');
  });
  (function loop() {
    cx += (tx - cx) * .18; cy += (ty - cy) * .18;
    cur.style.transform = `translate(${cx}px,${cy}px)`;
    requestAnimationFrame(loop);
  })();
  document.querySelectorAll('a,.card,.themebtn').forEach(el => {
    el.addEventListener('pointerenter', () => cur.classList.add('big'));
    el.addEventListener('pointerleave', () => cur.classList.remove('big'));
  });

  // 3D tilt on cards
  document.querySelectorAll('[data-tilt]').forEach(card => {
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || reduce) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-6px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  /* ===== flow-field hero: wind that flows AROUND the MedusaLabs mark =====
     - The two "M" strokes are a solid object: a signed-distance field makes wind slide around them and bounce off on contact.
     - The circle is a mini black hole: particles spiral in, brighten, and are swallowed, then re-enter from outside.
     Dark look : glowing trails (fade accumulation).  Light look: ink-on-paper trails redrawn each frame (no haze). */
  const cv = document.getElementById('field');
  if (!cv || reduce) return;
  const startFlow = () => {
  const ctx = cv.getContext('2d');
  let W, H, dpr, parts = [], mouse = { x: -9999, y: -9999 }, t = 0;
  let plate = null, box = { x: 0, y: 0, w: 0, h: 0 }, pbox = { x: 0, y: 0, w: 1, h: 1 };
  let BH = { x: 0, y: 0, r: 1, R: 1 };
  let sdf = null, SG = 3, sgw = 0, sgh = 0, ngx = 0, ngy = 0;
  const N = () => LIGHT ? Math.min(1250, Math.floor(innerWidth * innerHeight / 1300)) : Math.min(1400, Math.floor(innerWidth * innerHeight / 1100));

  // light look palette: [h, s, l] inks, weighted pick. LOGO_INK = accretion colours, outer (violet) -> inner (gold).
  const INK = [[250, 18, 22], [228, 62, 46], [262, 68, 56], [342, 78, 52], [18, 90, 50], [34, 92, 50]];
  const INK_W = [.3, .15, .15, .15, .15, .1];
  const LOGO_INK = [[34, 96, 50], [18, 94, 50], [342, 84, 52], [262, 74, 55]];
  const BAND_A = [.06, .17, .34, .58], LOGO_A = [.2, .42, .7, .95], TL = 44;
  const pickInk = () => { let r = Math.random(), i = 0; for (; i < INK_W.length - 1 && r > INK_W[i]; i++) r -= INK_W[i]; return i; };

  /* signed distance field (positive outside, negative inside) of the two solid strokes, via a 2-pass chamfer transform */
  function buildSDF(alpha) {
    sgw = Math.ceil(W / SG); sgh = Math.ceil(H / SG);
    const n = sgw * sgh, inside = new Uint8Array(n), INF = 1e7;
    for (let y = 0; y < sgh; y++) for (let x = 0; x < sgw; x++) {
      const px = Math.min(W - 1, x * SG + 1), py = Math.min(H - 1, y * SG + 1);
      inside[y * sgw + x] = alpha[(py * W + px) * 4 + 3] > 128 ? 1 : 0;
    }
    const chamfer = (zero) => {
      const D = new Float32Array(n);
      for (let i = 0; i < n; i++) D[i] = inside[i] === zero ? 0 : INF;
      for (let y = 0; y < sgh; y++) for (let x = 0; x < sgw; x++) {
        const i = y * sgw + x; let v = D[i];
        if (x > 0) v = Math.min(v, D[i - 1] + 3);
        if (y > 0) { v = Math.min(v, D[i - sgw] + 3); if (x > 0) v = Math.min(v, D[i - sgw - 1] + 4); if (x < sgw - 1) v = Math.min(v, D[i - sgw + 1] + 4); }
        D[i] = v;
      }
      for (let y = sgh - 1; y >= 0; y--) for (let x = sgw - 1; x >= 0; x--) {
        const i = y * sgw + x; let v = D[i];
        if (x < sgw - 1) v = Math.min(v, D[i + 1] + 3);
        if (y < sgh - 1) { v = Math.min(v, D[i + sgw] + 3); if (x < sgw - 1) v = Math.min(v, D[i + sgw + 1] + 4); if (x > 0) v = Math.min(v, D[i + sgw - 1] + 4); }
        D[i] = v;
      }
      return D;
    };
    const dOut = chamfer(1), dIn = chamfer(0);
    sdf = new Float32Array(n);
    for (let i = 0; i < n; i++) sdf[i] = inside[i] ? -(dIn[i] / 3) * SG : (dOut[i] / 3) * SG;
  }
  // distance to the solid at (x,y); also leaves the outward normal in ngx, ngy
  function sdfQ(x, y) {
    const cx = (x / SG) | 0, cy = (y / SG) | 0;
    if (cx < 1 || cy < 1 || cx >= sgw - 1 || cy >= sgh - 1) return 1e6;
    const i = cy * sgw + cx;
    ngx = sdf[i + 1] - sdf[i - 1]; ngy = sdf[i + sgw] - sdf[i - sgw];
    const l = Math.hypot(ngx, ngy) || 1; ngx /= l; ngy /= l;
    return sdf[i];
  }

  function buildLogo() {
    const { lw, cx0, cy0 } = place, s = lw / 728.2;
    const tx = cx0 - 500 * s, ty = cy0 - 500 * s;
    box = { x: cx0 - 364.1 * s, y: cy0 - 193.5 * s, w: 728.2 * s, h: 387 * s };
    BH = { x: tx + MARK.circle[0] * s, y: ty + MARK.circle[1] * s, r: MARK.circle[2] * s, R: MARK.circle[2] * s * 2.3 };
    const strokes = (c) => { c.setTransform(s, 0, 0, s, tx, ty); MARK.paths.forEach(d => c.fill(new Path2D(d))); };
    const whole = (c) => { strokes(c); c.beginPath(); c.arc(MARK.circle[0], MARK.circle[1], MARK.circle[2], 0, 6.283); c.fill(); };
    // collision mask = the whole mark: both M strokes AND the circle are solid
    const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
    const m = mc.getContext('2d', { willReadFrequently: true }); whole(m);
    buildSDF(m.getImageData(0, 0, W, H).data);
    // drawn plate: the whole mark as a solid object
    const gm = 120; pbox = { x: Math.max(0, box.x - gm), y: Math.max(0, box.y - gm), w: 0, h: 0 };
    pbox.w = Math.min(W, box.x + box.w + gm) - pbox.x; pbox.h = Math.min(H, box.y + box.h + gm) - pbox.y;
    plate = document.createElement('canvas'); plate.width = W; plate.height = H;
    const g = plate.getContext('2d');
    // the mark as a flat solid in the brand gradient: no outline, no glow, no shadow
    const gr = g.createLinearGradient(136, 694, 864, 306);   // gradient is evaluated in logo (viewBox) coordinates
    gr.addColorStop(0, THEME.grad[0]); gr.addColorStop(.5, THEME.grad[1]); gr.addColorStop(1, THEME.grad[2]);
    g.fillStyle = gr; whole(g);
  }

  /* Decide where the logo lives so it never touches the text: beside the text when there is room,
     otherwise underneath it (the hero grows taller to make space). */
  let place = { lw: 300, cx0: 0, cy0: 0 };
  function layout() {
    const hero = cv.parentElement; hero.style.paddingBottom = '';
    const cr = cv.getBoundingClientRect(), RT = 28;
    let right = 0, bottom = 0;
    hero.querySelectorAll('.hero-inner h1 .line > span, .hero-inner .lead, .hero-inner .cta, .hero-inner .eyebrow').forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      right = Math.max(right, r.right - cr.left); bottom = Math.max(bottom, r.bottom - cr.top);
    });
    const cw = cv.clientWidth, avail = cw - right - RT * 2;
    if (avail >= 300) {                                   // side by side
      const lw = Math.min(cw * .42, avail);
      place = { lw, cx0: right + RT + avail / 2, cy0: null, side: true };
    } else {                                              // stacked: logo under the text
      const lw = Math.min(cw * .78, 520);
      hero.style.paddingBottom = Math.round(lw * .531 + 150) + 'px';
      place = { lw, cx0: cw / 2, cy0: null, side: false };
    }
  }

  function resize() {
    layout();
    dpr = Math.min(devicePixelRatio || 1, LIGHT ? 1.5 : 2);
    W = cv.clientWidth; H = cv.clientHeight;
    place.cy0 = place.side ? Math.max(place.lw * .3 + 90, Math.min(H * .52, H - place.lw * .3 - 90)) : H - 90 - place.lw * .531 / 2;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = THEME.bg; ctx.fillRect(0, 0, W, H);
    buildLogo();
    parts = Array.from({ length: N() }, spawn);
  }
  function spawn() {
    const life = Math.random() * 200 + 80, s = Math.random() * .8 + .5, ci = pickInk();
    let x = 0, y = 0;
    if (Math.random() < .26) {             // keep plenty of wind hitting the mark so you can see it bounce off
      for (let k = 0; k < 8; k++) { x = box.x - 110 + Math.random() * (box.w + 220); y = box.y - 110 + Math.random() * (box.h + 220); if (sdfQ(x, y) > 4) break; }
    } else {
      for (let k = 0; k < 6; k++) { x = Math.random() * W; y = Math.random() * H; if (sdfQ(x, y) > 6) break; }
    }
    const p = { x, y, life, s, ci, ix: 0, iy: 0, sg: Math.random() < .5 ? -1 : 1, n: 1, tr: null };
    if (LIGHT) { p.tr = new Float32Array(TL * 2); p.tr[TL * 2 - 2] = x; p.tr[TL * 2 - 1] = y; }   // ring of recent points, newest at the end
    return p;
  }
  const field = (x, y) =>
    Math.sin(x * .0042 + t * .5) * 2 + Math.cos(y * .0051 - t * .4) * 2 + Math.sin((x + y) * .0021 + t * .3);

  cv.parentElement.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  });
  cv.parentElement.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });

  let visible = true;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(cv);

  /* one motion step: wind + mouse push + black-hole spiral + solid-object slide/bounce.
     returns { k, nx, ny } where k (0..1) is how deep the particle is inside the black hole's pull. */
  const SLIDE = 30;
  function step(p) {
    let a = field(p.x, p.y);
    const mx = p.x - mouse.x, my = p.y - mouse.y, m2 = mx * mx + my * my;
    if (m2 < 22000) a += Math.atan2(my, mx) * (1 - m2 / 22000) * 1.6;
    const spd = p.s * 2;
    let vx = Math.cos(a) * spd, vy = Math.sin(a) * spd, k = 0;

    const bx = p.x - BH.x, by = p.y - BH.y, b2 = bx * bx + by * by;      // mini black hole: a gentle gravitational bend
    if (b2 < BH.R * BH.R) {
      const br = Math.sqrt(b2) || 1, ux = bx / br, uy = by / br;
      k = Math.max(0, 1 - (br - BH.r) / (BH.R - BH.r));                   // 0 at the edge of its reach, 1 touching the circle
      const kk = k * k, tang = 1.1 * kk * spd, pull = .55 * kk * spd;
      vx += -uy * tang - ux * pull; vy += ux * tang - uy * pull;           // swirl around it + slight pull inward
    }
    vx += p.ix; vy += p.iy; p.ix *= .86; p.iy *= .86;                     // leftover kick from a bounce

    let nx = p.x + vx, ny = p.y + vy;
    if (nx > box.x - 60 && nx < box.x + box.w + 60 && ny > box.y - 60 && ny < box.y + box.h + 60) {
      const d = sdfQ(nx, ny);                                             // solid strokes
      if (d <= 1) {                                                       // touching: push out and bounce
        nx += ngx * (2 - d); ny += ngy * (2 - d);
        const j = (Math.random() - .5) * 1.6;
        p.ix = (ngx * 1.15 - ngy * j) * spd; p.iy = (ngy * 1.15 + ngx * j) * spd;
      } else if (d < SLIDE) {                                             // near: flow around it
        const vn = vx * ngx + vy * ngy;
        if (vn < 0) {
          let f = 1 - (d - 1) / (SLIDE - 1); f = f * f * (3 - 2 * f);
          vx -= vn * ngx * f; vy -= vn * ngy * f;                         // remove the part heading into the wall
          vx += -ngy * p.sg * -vn * f * .8; vy += ngx * p.sg * -vn * f * .8;   // and steer sideways so nothing stalls
          nx = p.x + vx; ny = p.y + vy;
        }
      }
    }
    return { k, nx, ny, a };
  }
  const dead = (p) => --p.life < 0 || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10;

  function drawCore() {}                                      // no marker: the circle is just the solid mark

  const DB = new Map();                                       // dark look: strokes are batched by colour (one stroke per bucket instead of one per particle)
  function drawDark() {
    ctx.fillStyle = THEME.fade(.075); ctx.fillRect(0, 0, W, H);
    DB.clear();
    for (const p of parts) {
      const { k, a, nx, ny } = step(p);
      const key = k > .3 ? 100 + Math.round(k * 6) : Math.round(((a * 18) % 60 + (p.x / W) * 75) / 5);
      let e = DB.get(key); if (!e) { e = new Path2D(); DB.set(key, e); }
      e.moveTo(p.x, p.y); e.lineTo(nx, ny);
      p.x = nx; p.y = ny;
      if (dead(p)) Object.assign(p, spawn());
    }
    for (const [key, e] of DB) {
      if (key >= 100) { const k = (key - 100) / 6; ctx.strokeStyle = `hsla(${22 + (1 - k) * 40},100%,${66 + k * 14}%,${Math.min(.9, .4 + k * .6)})`; ctx.lineWidth = 1.3; }
      else { ctx.strokeStyle = `hsla(${18 + key * 5},95%,60%,.6)`; ctx.lineWidth = 1.1; }
      ctx.stroke(e);
    }
    ctx.globalAlpha = 1; ctx.drawImage(plate, pbox.x, pbox.y, pbox.w, pbox.h, pbox.x, pbox.y, pbox.w, pbox.h); ctx.globalAlpha = 1;   // solid mark
    drawCore();
  }

  const BK = INK.length + LOGO_INK.length, lists = Array.from({ length: BK }, () => []);
  function drawLight() {
    ctx.fillStyle = THEME.bg; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(plate, pbox.x, pbox.y, pbox.w, pbox.h, pbox.x, pbox.y, pbox.w, pbox.h);   // the mark as a solid white object
    for (const l of lists) l.length = 0;
    const lastX = TL * 2 - 2;
    for (const p of parts) {
      const { k, nx, ny } = step(p);
      p.x = nx; p.y = ny;
      p.tr.copyWithin(0, 2); p.tr[lastX] = nx; p.tr[lastX + 1] = ny; if (p.n < TL) p.n++;
      lists[k > .3 ? INK.length + Math.max(0, Math.min(3, 3 - ((k * 4) | 0))) : p.ci].push(p);
      if (dead(p)) Object.assign(p, spawn());
    }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'bevel';           // cheapest stroke geometry (1px base lines also hit the fast hairline path)
    const S = 3;                                            // draw every 3rd stored point: long trails, few segments
    for (let bk = 0; bk < BK; bk++) {
      const list = lists[bk]; if (!list.length) continue;
      const isHole = bk >= INK.length, c3 = isHole ? LOGO_INK[bk - INK.length] : INK[bk], A = isHole ? LOGO_A : BAND_A;
      ctx.lineWidth = isHole ? 1.7 : 1;
      for (let band = 0; band < 4; band++) {
        ctx.beginPath();
        for (let li = 0; li < list.length; li++) {
          const p = list[li], m = Math.floor((p.n - 1) / S) + 1;
          if (m < 2) continue;
          const k0 = Math.max(0, Math.ceil(band * m / 4) - 1), k1 = Math.ceil((band + 1) * m / 4) - 1;
          if (k1 <= k0) continue;
          const tr = p.tr, top = (TL - 1) - S * (m - 1);       // point index of sample 0
          let q = (top + S * k0) * 2; ctx.moveTo(tr[q], tr[q + 1]);
          for (let kk = k0 + 1; kk <= k1; kk++) { q = (top + S * kk) * 2; ctx.lineTo(tr[q], tr[q + 1]); }
        }
        ctx.strokeStyle = `hsla(${c3[0]},${c3[1]}%,${c3[2]}%,${A[band]})`; ctx.stroke();
      }
    }
    drawCore();
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    t += .004;
    LIGHT ? drawLight() : drawDark();
  }
  resize(); frame();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 180); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(resize, 50));
  };

  /* hero background choice: site/data/settings.json -> "home": {"background": "...", "switcher": true|false}
     ids: flow-field (original, above), home-ink, home-hair, home-silk (backgrounds/*.js). ?bg=<id> forces one for testing. */
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  fetch('data/settings.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((c) => {
    const o = (c && c.home) || {}, B = window.MedusaBG || {};
    let name = new URLSearchParams(location.search).get('bg') || (o.switcher ? store.get('medusa-home-bg') : null) || o.background || 'flow-field';
    if (!Object.prototype.hasOwnProperty.call(B, name)) name = 'flow-field';
    document.documentElement.dataset.homebg = name;
    /* last sentence of the hero intro follows the active background (humour matched to its theme).
       NEW BACKGROUND? give it a line: either set `quip` on its MedusaBG entry or add it to QUIPS below. */
    const QUIPS = {
      'flow-field': 'Nothing here bites, except maybe the chilling wind currents.',
      'home-ink': 'Nothing here bites, but mind the ink. It never fully washes off.',
      'home-hair': 'Nothing here bites, but mind the grass. Something small is hiding in there, and it has been watching you since you arrived.',
      'home-silk': 'Nothing here bites, but the curtains are delicate, so no dramatic exits.',
      _default: 'Nothing here bites.'
    };
    const qe = document.querySelector('.hero .quip');
    if (qe) qe.textContent = (B[name] && B[name].quip) || QUIPS[name] || QUIPS._default;          // the rotating headline reads this to pick its switch effect
    if (name === 'flow-field') startFlow(); else B[name].start(cv, reduce);
    if (o.switcher) {
      /* playful "mood" picker: a floating button (bottom-left) that opens a small card of background tiles.
         NEW BACKGROUND? optionally add a line to MOODS (tag + two swatch colours); it still works without one. */
      const MOODS = {
        'flow-field': { tag: 'Catch a breeze', c: ['#7dd3fc', '#a78bfa'] },
        'home-ink':   { tag: 'Make a mess', c: ['#fb923c', '#8b5cf6'] },
        'home-hair':  { tag: 'Comb the grass', c: ['#4ade80', '#14532d'] },
        'home-silk':  { tag: 'Float and flow', c: ['#f0abfc', '#f472b6'] },
        'home-pond':  { tag: 'Feed the koi', c: ['#fb923c', '#0f766e'] },
        'home-meadow': { tag: 'Say hi to the cats', c: ['#a3c43a', '#f59e42'] },
        'home-axon':  { tag: 'Stir the stardust', c: ['#aa88ff', '#1c1c1c'] }
      };
      const sw = document.createElement('div'); sw.className = 'mood';
      sw.innerHTML = '<button class="mood-fab" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Change the background mood">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>' +
          '<span class="mood-tip">Change the mood</span></button>' +
        '<div class="mood-pop" role="group" aria-label="Pick a background mood"><p class="mood-h">Pick a mood <small>the page will remix itself</small></p>' +
        Object.entries(B).filter(([k]) => k === 'flow-field' || k.indexOf('home-') === 0).map(([k, v], i) => {
          const m = MOODS[k] || { tag: '', c: ['#a78bfa', '#f472b6'] };
          return `<button type="button" class="mood-opt${k === name ? ' on' : ''}" data-bg="${k}" style="--i:${i};--c1:${m.c[0]};--c2:${m.c[1]}"><i class="mood-dot"></i><span><b>${v.label}</b><small>${m.tag}</small></span></button>`;
        }).join('') + '</div>';
      const fab = sw.querySelector('.mood-fab');
      const setOpen = (on) => { sw.classList.toggle('open', on); fab.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { sw.classList.remove('nudge'); store.set('medusa-mood-seen', '1'); } };
      fab.addEventListener('click', () => setOpen(!sw.classList.contains('open')));
      document.addEventListener('click', (e) => { if (!sw.contains(e.target)) setOpen(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
      if (!store.get('medusa-mood-seen')) setTimeout(() => { if (!sw.classList.contains('open')) sw.classList.add('nudge'); }, 2500);   // first visit: wiggle + show the hint once
      sw.addEventListener('click', (e) => { const b = e.target.closest('.mood-opt'); if (!b || b.dataset.bg === name) return; store.set('medusa-home-bg', b.dataset.bg);
        const u = new URL(location.href); u.hash = '';                       // drop #work etc. so the page opens at the top
        if (u.searchParams.has('bg')) u.searchParams.set('bg', b.dataset.bg);   // a ?bg= test link would otherwise override the click
        try { history.scrollRestoration = 'manual'; history.replaceState(null, '', u.pathname + u.search); } catch (err) {}
        scrollTo(0, 0); location.reload(); });
      setTimeout(() => { try { history.scrollRestoration = 'auto'; } catch (err) {} }, 1500);
      document.body.appendChild(sw);
    }
  });
})();

/* film carousel arrows */
(() => {
  const wrap = document.querySelector('.film-wrap'); if (!wrap) return;
  const g = wrap.querySelector('.film-grid'), pv = wrap.querySelector('.prev'), nx = wrap.querySelector('.next');
  const step = () => { const c = g.querySelector('.fcard'); return c ? c.getBoundingClientRect().width + 20 : g.clientWidth; };
  const upd = () => { pv.disabled = g.scrollLeft < 10; nx.disabled = g.scrollLeft + g.clientWidth >= g.scrollWidth - 10; };
  pv.addEventListener('click', () => g.scrollBy({ left: -step(), behavior: 'smooth' }));
  nx.addEventListener('click', () => g.scrollBy({ left: step(), behavior: 'smooth' }));
  g.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  g.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); nx.click(); } if (e.key === 'ArrowLeft') { e.preventDefault(); pv.click(); } });
})();

/* rotating hero headline: swaps between the .hset headings every few seconds; the effect follows the active background */
(() => {
  const h = document.querySelector('h1.rot'); if (!h) return;
  const sets = [...h.querySelectorAll('.hset')]; if (sets.length < 2) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FX = { 'flow-field': 'wind', 'home-ink': 'ink', 'home-hair': 'hair', 'home-silk': 'silk', 'home-pond': 'pond', 'home-meadow': 'wind' };
  const HOLD = 6500;
  // split every heading into letters (plain words) or whole words (gradient words) so they can be animated one by one
  sets.forEach((s) => {
    let i = 0;
    const unit = (el) => { el.style.setProperty('--i', i++); el.style.setProperty('--r', Math.random().toFixed(3)); return el; };
    s.querySelectorAll('.line > span').forEach((ln) => {
      const out = document.createDocumentFragment();
      ln.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach((t) => {
            if (!t) return;
            if (/^\s+$/.test(t)) { out.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            [...t].forEach((ch) => { const u = document.createElement('span'); u.className = 'u'; u.textContent = ch; w.appendChild(unit(u)); });
            out.appendChild(w);
          });
        } else if (n.nodeType === 1) {
          const w = document.createElement('span'); w.className = 'w u'; w.appendChild(n.cloneNode(true)); out.appendChild(unit(w));
        }
      });
      ln.textContent = ''; ln.appendChild(out);
    });
    if (s !== sets[0]) s.setAttribute('aria-hidden', 'true');
  });
  if (reduce) return;
  let cur = 0, busy = false, vis = true;
  const hero = h.closest('.hero');
  if (hero && 'IntersectionObserver' in window) new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(hero);
  const next = () => {
    if (busy || document.hidden || !vis) return;
    busy = true;
    h.classList.add('fx');
    h.dataset.fx = FX[document.documentElement.dataset.homebg] || 'wind';
    const a = sets[cur], b = sets[(cur + 1) % sets.length];
    a.classList.remove('on'); a.classList.add('out'); a.setAttribute('aria-hidden', 'true');
    b.removeAttribute('aria-hidden'); b.classList.add('on');
    cur = (cur + 1) % sets.length;
    setTimeout(() => { a.classList.remove('out'); busy = false; }, 2600);
  };
  setInterval(next, HOLD);
  window.__heroNext = next;                                 // handy for testing
})();

/* showreel: digital slate; YouTube is only loaded when played (youtube-nocookie) */
(() => {
  const reel = document.querySelector('.reel'); if (!reel) return;
  const btn = reel.querySelector('.reel-play'), stage = reel.querySelector('.reel-stage'), id = btn.dataset.yt;
  const style = 'clap';   // the digital slate is the chosen showreel style (classic styling remains in CSS, unused)
  reel.dataset.style = style;
  const frame = () => { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1'; f.title = '2025 CFX Showreel'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; return f; };
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* digital slate: red 7-segment LED timecode (HH:MM:SS:FF at 24 fps) */
  const lcd = btn.querySelector('.slate-lcd');
  const NS = 'http://www.w3.org/2000/svg';
  const SEG = { a: '4.5,1 19.5,1 17.2,4.4 6.8,4.4', b: '21.2,2.2 21.2,19.2 18.1,16.2 18.1,5.4', c: '21.2,20.8 21.2,37.8 18.1,34.6 18.1,23.8', d: '4.5,39 6.8,35.6 17.2,35.6 19.5,39', e: '2.8,20.8 5.9,23.8 5.9,34.6 2.8,37.8', f: '2.8,2.2 5.9,5.4 5.9,16.2 2.8,19.2', g: '4.5,20 7,16.8 17,16.8 19.5,20 17,23.2 7,23.2' };
  const MAP = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const digits = [];
  if (lcd) {
    for (let k = 0; k < 8; k++) {
      if (k && k % 2 === 0) { const c = document.createElementNS(NS, 'svg'); c.setAttribute('viewBox', '0 0 8 40'); c.setAttribute('class', 'col'); c.innerHTML = '<circle cx="4" cy="12" r="2.1"/><circle cx="4" cy="28" r="2.1"/>'; lcd.appendChild(c); }
      const sv = document.createElementNS(NS, 'svg'); sv.setAttribute('viewBox', '0 0 24 40'); const segs = {};
      Object.keys(SEG).forEach((n) => { const pg = document.createElementNS(NS, 'polygon'); pg.setAttribute('points', SEG[n]); sv.appendChild(pg); segs[n] = pg; });
      lcd.appendChild(sv); digits.push({ segs, v: -1 });
    }
  }
  const show = (n) => { const s = String(n).padStart(8, '0'); digits.forEach((d, k) => { const v = +s[k]; if (v === d.v) return; d.v = v; Object.keys(d.segs).forEach((g) => d.segs[g].classList.toggle('on', MAP[v].indexOf(g) >= 0)); }); };
  let frozen = false, visible = false, t0 = 0;   // the clock starts the first time the board is seen
  const tick = () => { if (frozen || !visible || !t0 || style !== 'clap') return; const f = Math.floor((performance.now() - t0) / 41.667); show(String(Math.floor(f / 86400) % 100).padStart(2, '0') + String(Math.floor(f / 1440) % 60).padStart(2, '0') + String(Math.floor(f / 24) % 60).padStart(2, '0') + String(f % 24).padStart(2, '0')); };
  show('00000000');
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && !t0) t0 = performance.now(); }, { threshold: 0.35 }).observe(stage); else { visible = true; t0 = performance.now(); }
  const note = reel.querySelector('.reel-note');
  const jokes = [[0, 'The clock is ticking. The showreel is not watching itself.'], [20, 'Still not pressed? The slate is starting to sweat.'], [60, 'A full minute. The sims are getting nervous.'], [150, 'At this point the slate has filed a complaint.']];
  setInterval(() => { if (frozen || !t0 || !note) return; const sec = (performance.now() - t0) / 1000; let m = jokes[0][1]; jokes.forEach(([from, txt]) => { if (sec >= from) m = txt; }); if (note.textContent !== m) note.textContent = m; }, 1000);
  const spent = () => { const sec = t0 ? Math.round((performance.now() - t0) / 1000) : 0; return sec < 60 ? sec + (sec === 1 ? ' second' : ' seconds') : Math.floor(sec / 60) + ' min ' + (sec % 60) + ' s'; };
  if (style === 'clap') setInterval(tick, 42);

  btn.addEventListener('click', () => {
    if (style === 'clap') {
      frozen = true; reel.classList.add('clapping');
      if (note) {
        const sec = t0 ? (performance.now() - t0) / 1000 : 0;
        note.textContent = 'Clap! Clock stopped at ' + spent() + '. ' + (sec < 10 ? 'Quick. Someone has taste.' : sec < 60 ? 'Better late than never.' : 'Took you a while, but the sims forgive you.');
        note.classList.add('done');
      }
      const screen = stage.querySelector('.slate-screen'), body = btn.querySelector('.slate-body'), arm = btn.querySelector('.slate-arm');
      setTimeout(() => reel.classList.add('dark'), quick ? 0 : 400);          // the whole slate fades to dark
      setTimeout(() => {                                                       // then the dark slate opens up to the size of the video
        const sr = stage.getBoundingClientRect(), b = body.getBoundingClientRect(), a = arm.getBoundingClientRect();
        screen.style.transition = 'none';
        screen.style.clipPath = 'inset(' + (a.top - sr.top) + 'px ' + (sr.right - b.right) + 'px ' + (sr.bottom - b.bottom) + 'px ' + (b.left - sr.left) + 'px round 6px)';
        screen.classList.add('on'); void screen.offsetWidth; screen.style.transition = '';
        screen.style.clipPath = 'inset(0px round 22px)';
        setTimeout(() => { screen.appendChild(frame()); screen.classList.add('rolled'); btn.style.visibility = 'hidden'; btn.tabIndex = -1; }, quick ? 0 : 1150);
      }, quick ? 0 : 950);
    } else { btn.replaceWith(frame()); }
  });
})();

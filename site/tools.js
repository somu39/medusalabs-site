(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CONTACT = 'hello@example.com'; // replace with your email

  /* ============ CATALOGUE ============
     To sell for real: paste a payment link (Gumroad, Lemon Squeezy, Stripe Payment Link...)
     into buy.personal / buy.studio. Empty = demo toast.                                  */
  const products = [
    { id: 'bundle', name: 'Pipeline Bundle', cats: ['Houdini', 'CFX', 'Rendering'], art: 'nodes', hue: [330, 20],
      price: { personal: 89, studio: 229 }, status: 'live', featured: true, badge: 'Best value',
      blurb: 'All three live tools in one pack, plus every future update to them.',
      features: ['Karma Render Manager', 'Shot Sculpt Cluster', 'Mixamo Sequencer', 'Free updates to these tools'],
      specs: { Host: 'Houdini 21.0+', Type: 'HDA bundle', Delivery: 'Instant download', Updates: 'Included' },
      buy: { personal: '', studio: '' } },
    { id: 'krm', name: 'Karma Render Manager', cats: ['Houdini', 'Rendering'], art: 'queue', hue: [24, -30],
      price: { personal: 49, studio: 129 }, status: 'live', featured: true, badge: 'Popular',
      blurb: 'A background render farm for Karma. Queue, prioritise and resume renders even after Houdini is closed.',
      features: ['Background agent keeps rendering with Houdini closed', 'Priorities, parallel slots and resume', 'Job database saved next to your .hip', 'Standalone Render Manager window', 'Installs itself from the HDA'],
      specs: { Host: 'Houdini 21.0+', Type: 'HDA', Renderer: 'Karma', Delivery: 'Instant download' },
      buy: { personal: '', studio: '' } },
    { id: 'ssc', name: 'Shot Sculpt Cluster', cats: ['Houdini', 'CFX'], art: 'cluster', hue: [24, -35],
      price: { personal: 39, studio: 99 }, status: 'live', featured: true, badge: 'New',
      blurb: 'Pick points on an animated body, drop a 3D handle and sculpt shot fixes with soft falloff, like a Maya cluster.',
      features: ['Point selection with a 3D handle', 'Soft falloff with live heat-map', 'Several controllers per node', 'Move, rotate and scale gizmos', 'Corrections sit on top of cached animation'],
      specs: { Host: 'Houdini 21.0+', Type: 'SOP HDA', Use: 'Shot fixes', Delivery: 'Instant download' },
      buy: { personal: '', studio: '' } },
    { id: 'mix', name: 'Mixamo Sequencer', cats: ['Houdini', 'Animation'], art: 'timeline', hue: [205, 280],
      price: { personal: 19, studio: 49 }, status: 'live',
      blurb: 'Chain several Mixamo animations into one continuous sequence inside a single SOP.',
      features: ['Play ANIM clips back to back', 'Single SOP, driven by frame ranges', 'Handy for dance and motion-library shots'],
      specs: { Host: 'Houdini 21.0+', Type: 'SOP', Input: 'Mixamo FBX clips', Delivery: 'Instant download' },
      buy: { personal: '', studio: '' } },
    { id: 'vellum', name: 'Vellum Cloth Starter Kit', cats: ['Houdini', 'CFX'], art: 'wave', hue: [170, 215],
      price: { personal: 29, studio: 79 }, status: 'soon',
      blurb: 'Ready-made cloth setups for garments, flags and drapes, with sensible defaults.',
      features: ['Garment, flag and drape presets', 'Wind and collision controls', 'Cache-friendly setup'],
      specs: { Host: 'Houdini 21.0+', Type: 'HDA kit', Status: 'In development' }, buy: {} },
    { id: 'groom', name: 'Groom Toolkit', cats: ['Houdini', 'CFX'], art: 'hair', hue: [38, 12],
      price: { personal: 34, studio: 89 }, status: 'soon',
      blurb: 'Guides, clumping and wind-driven hair dynamics that stay easy to art-direct.',
      features: ['Guide painting helpers', 'Clump and frizz controls', 'Wind-driven dynamics'],
      specs: { Host: 'Houdini 21.0+', Type: 'HDA kit', Status: 'In development' }, buy: {} },
    { id: 'lookdev', name: 'Karma Look-Dev Pack', cats: ['Houdini', 'Lighting'], art: 'nodes', hue: [265, 320],
      price: { personal: 24, studio: 59 }, status: 'soon',
      blurb: 'MaterialX shaders and lighting rigs tuned for Karma, ready to drop into Solaris.',
      features: ['MaterialX shader library', 'Studio and HDRI light rigs', 'Karma render settings presets'],
      specs: { Host: 'Houdini 21.0+', Type: 'Pack', Status: 'In development' }, buy: {} }
  ];
  const CATS = ['All', 'Houdini', 'CFX', 'Rendering', 'Animation', 'Lighting'];

  /* ============ helpers ============ */
  const $ = (s, r = document) => r.querySelector(s);
  const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
  const T = window.MedusaTheme;
  const lerp = (a, b, t) => a + (b - a) * t;
  const cursor = $('.cursor');
  const bindCursor = (el) => {
    el.addEventListener('pointerenter', () => cursor && cursor.classList.add('big'));
    el.addEventListener('pointerleave', () => cursor && cursor.classList.remove('big'));
  };
  let toastTimer;
  const toast = (msg) => {
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  };

  /* ============ generative art ============ */
  const ART = {
    cluster(c, w, h, t, p, [h1, h2]) {
      const cols = 20, rows = 24, R = w * .2;
      const hx = w * (.5 + .2 * Math.sin(t * .9)), hy = h * (.45 + .14 * Math.cos(t * .7));
      const gx = lerp(hx, p.x * w, p.hv), gy = lerp(hy, p.y * h, p.hv);
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const u = q / (cols - 1), v = r / (rows - 1);
        if (((u - .5) / .5) ** 2 + ((v - .5) / .5) ** 2 > 1) continue;
        const x0 = w * (.2 + .6 * u), y0 = h * (.1 + .78 * v);
        const f = Math.exp(-(((x0 - gx) ** 2 + (y0 - gy) ** 2) / (R * R)) * 1.6);
        const x = x0 + (gx - x0) * f * .28, y = y0 + (gy - y0) * f * .28 - f * 6;
        c.fillStyle = hsl(lerp(h1, h2, f), 90, T.light ? 55 - f * 9 : 45 + f * 25, T.light ? .45 + f * .55 : .35 + f * .65);
        c.beginPath(); c.arc(x, y, 1.5 + f * 3.4, 0, 6.283); c.fill();
      }
      // gizmo
      c.lineWidth = 2; c.lineCap = 'round';
      const L = Math.min(w, h) * .13;
      [['#ff5a5a', L, 0], ['#2fc874', 0, -L], ['#4d8dff', -L * .6, L * .6]].forEach(([col, dx, dy]) => {
        c.strokeStyle = col; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + dx, gy + dy); c.stroke();
        c.fillStyle = col; c.beginPath(); c.arc(gx + dx, gy + dy, 3.5, 0, 6.283); c.fill();
      });
      c.strokeStyle = T.ink; c.beginPath(); c.arc(gx, gy, 6, 0, 6.283); c.stroke();
    },
    queue(c, w, h, t, p, [h1, h2]) {
      const rows = 7;
      for (let i = 0; i < rows; i++) {
        const y = h * (.13 + i * .115), x = w * .12, bw = w * .76, bh = Math.max(8, h * .05);
        const sp = .06 + ((i * 37) % 5) * .018 + p.hv * .05;
        let pr = (t * sp + i * .21) % 1.3; const done = pr >= 1; pr = Math.min(pr, 1);
        c.fillStyle = T.track; c.beginPath(); c.roundRect(x, y, bw, bh, bh / 2); c.fill();
        const g = c.createLinearGradient(x, 0, x + bw, 0);
        g.addColorStop(0, hsl(h1, 95, 58)); g.addColorStop(1, hsl(h2, 90, 60));
        c.fillStyle = g; c.beginPath(); c.roundRect(x, y, Math.max(bh, bw * pr), bh, bh / 2); c.fill();
        c.fillStyle = done ? '#2fc874' : hsl(h1, 95, 58);
        c.beginPath(); c.arc(x - 14, y + bh / 2, 4, 0, 6.283); c.fill();
        if (!done) { c.fillStyle = T.wire; c.fillRect(x + bw * pr - 2, y - 3, 2, bh + 6); }
      }
    },
    timeline(c, w, h, t, p, [h1, h2]) {
      const tracks = 5, playX = w * (.5 + (p.x - .5) * .7 * p.hv);
      for (let tr = 0; tr < tracks; tr++) {
        const y = h * (.14 + tr * .15), lens = [];
        for (let k = 0; k < 8; k++) lens.push(w * (.16 + ((tr * 7 + k * 13) % 5) * .05));
        const period = lens.reduce((a, b) => a + b, 0);
        let x = -((t * 26 + tr * 47) % period);
        for (let rep = 0; rep < 2; rep++) for (let k = 0; k < 8; k++) {
          const len = lens[k];
          if (x + len > 0 && x < w) {
            const active = playX >= x && playX <= x + len;
            c.fillStyle = hsl(lerp(h1, h2, ((tr + k) % 5) / 4), 80, 58, active ? .98 : .5);
            c.beginPath(); c.roundRect(x + 2, y, len - 4, h * .1, 6); c.fill();
          }
          x += len;
        }
      }
      c.strokeStyle = T.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(playX, h * .06); c.lineTo(playX, h * .94); c.stroke();
      c.fillStyle = T.ink; c.beginPath(); c.moveTo(playX - 6, h * .06); c.lineTo(playX + 6, h * .06); c.lineTo(playX, h * .1); c.fill();
    },
    wave(c, w, h, t, p, [h1, h2]) {
      const lines = 18, k = 1 + p.hv * 1.3;
      for (let i = 0; i < lines; i++) {
        const v = i / (lines - 1), y0 = h * (.14 + .72 * v), amp = 10 * (1 + v * 1.4) * k;
        c.strokeStyle = hsl(lerp(h1, h2, v), 85, 62, .3 + .55 * v); c.lineWidth = 1.4; c.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const u = x / w, y = y0 + Math.sin(u * 6 + t * 1.6 + v * 3 + (p.x - .5) * p.hv * 4) * amp * Math.sin(u * Math.PI);
          x ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
      }
    },
    hair(c, w, h, t, p, [h1, h2]) {
      const n = 46, seg = 14;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1); let x = w * (.08 + .84 * u), y = h * .94 - Math.sin(u * 3.14) * h * .06;
        const L = h * (.4 + .25 * ((i * 7) % 5) / 5) / seg, wind = Math.sin(t * 1.2 + i * .2) * .35 + (p.x - .5) * p.hv * 1.4;
        c.strokeStyle = hsl(lerp(h1, h2, u), 85, 58, .75); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y);
        for (let s = 1; s <= seg; s++) {
          const a = -Math.PI / 2 + wind * Math.pow(s / seg, 1.5) * 2 + Math.sin(u * 9) * .15;
          x += Math.cos(a) * L; y += Math.sin(a) * L; c.lineTo(x, y);
        }
        c.stroke();
      }
    },
    nodes(c, w, h, t, p, [h1, h2]) {
      const P = [[.12, .2], [.12, .58], [.38, .3], [.38, .72], [.64, .18], [.64, .5], [.64, .82], [.86, .48]];
      const E = [[0, 2], [1, 2], [1, 3], [2, 4], [2, 5], [3, 5], [3, 6], [4, 7], [5, 7], [6, 7]];
      const pos = P.map(([x, y], i) => [w * x + Math.sin(t + i) * 5 + (p.x - .5) * 14 * p.hv * (i % 3 - 1), h * y + Math.cos(t * .8 + i * 2) * 5]);
      const bw = w * .17, bh = h * .09;
      E.forEach(([a, b], i) => {
        const [x1, y1] = pos[a], [x2, y2] = pos[b], sx = x1 + bw / 2, ex = x2 - bw / 2, mx = (sx + ex) / 2;
        c.strokeStyle = T.wire; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx, y1); c.bezierCurveTo(mx, y1, mx, y2, ex, y2); c.stroke();
        const k = (t * .35 + i * .17) % 1, u = 1 - k, bx = u ** 3 * sx + 3 * u * u * k * mx + 3 * u * k * k * mx + k ** 3 * ex, by = u ** 3 * y1 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k ** 3 * y2;
        c.fillStyle = hsl(lerp(h1, h2, k), 95, 65); c.beginPath(); c.arc(bx, by, 3, 0, 6.283); c.fill();
      });
      pos.forEach(([x, y], i) => {
        c.fillStyle = T.node; c.strokeStyle = T.edge; c.lineWidth = 1;
        c.beginPath(); c.roundRect(x - bw / 2, y - bh / 2, bw, bh, 6); c.fill(); c.stroke();
        c.fillStyle = hsl(lerp(h1, h2, i / 7), 85, 58); c.beginPath(); c.roundRect(x - bw / 2, y - bh / 2, 5, bh, [6, 0, 0, 6]); c.fill();
      });
    }
  };

  /* scheduler: one rAF loop for every visible art canvas */
  let arts = [], time = 0, last = performance.now();
  function makeArt(cv, type, hue, host) {
    const a = { cv, c: cv.getContext('2d'), type, hue, vis: true, hv: 0, tg: 0, x: .5, y: .5, tx: .5, ty: .5, w: 0, h: 0, dpr: 1 };
    const size = () => {
      a.dpr = Math.min(devicePixelRatio || 1, 2); a.w = cv.clientWidth; a.h = cv.clientHeight;
      cv.width = a.w * a.dpr; cv.height = a.h * a.dpr; a.c.setTransform(a.dpr, 0, 0, a.dpr, 0, 0);
      if (reduce) draw(a, 3);
    };
    new ResizeObserver(size).observe(cv);
    new IntersectionObserver(([e]) => a.vis = e.isIntersecting).observe(cv);
    const area = host || cv;
    area.addEventListener('pointerenter', () => a.tg = 1);
    area.addEventListener('pointerleave', () => a.tg = 0);
    area.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      a.tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); a.ty = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    });
    arts.push(a); size(); return a;
  }
  function draw(a, t) {
    const { c, w, h } = a; if (!w) return;
    const [h1] = a.hue;
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, T.light ? hsl(h1, 90, 95) : hsl(h1, 45, 9)); bg.addColorStop(1, T.bg);
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const gl = c.createRadialGradient(w * .5, h * .45, 0, w * .5, h * .45, w * .6);
    gl.addColorStop(0, hsl(h1, 90, 50, .16)); gl.addColorStop(1, 'transparent');
    c.fillStyle = gl; c.fillRect(0, 0, w, h);
    ART[a.type](c, w, h, t, a, a.hue);
  }
  if (!reduce) (function loop(now) {
    requestAnimationFrame(loop);
    time += Math.min((now - last) / 1000, .05); last = now;
    for (const a of arts) {
      if (!a.vis) continue;
      a.hv += (a.tg - a.hv) * .12; a.x += (a.tx - a.x) * .2; a.y += (a.ty - a.y) * .2;
      draw(a, time);
    }
  })(performance.now());

  /* ============ shop grid ============ */
  const state = { cat: 'All', q: '', sort: 'featured' };
  const grid = $('#grid'), chips = $('#chips');
  chips.innerHTML = CATS.map(c => `<button class="chip${c === 'All' ? ' on' : ''}" data-cat="${c}" role="tab">${c}</button>`).join('');
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    state.cat = b.dataset.cat; chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); render();
  });
  $('#q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });

  let gridArts = [];
  function render() {
    arts = arts.filter(a => !gridArts.includes(a)); gridArts = [];
    let list = products.filter(p => (state.cat === 'All' || p.cats.includes(state.cat)) &&
      (!state.q || (p.name + ' ' + p.blurb + ' ' + p.cats.join(' ')).toLowerCase().includes(state.q)));
    const by = { featured: (a, b) => (b.featured | 0) - (a.featured | 0), low: (a, b) => a.price.personal - b.price.personal,
      high: (a, b) => b.price.personal - a.price.personal, name: (a, b) => a.name.localeCompare(b.name) }[state.sort];
    list = list.slice().sort(by);
    $('#count').textContent = list.length + (list.length === 1 ? ' tool' : ' tools');
    if (!list.length) { grid.innerHTML = '<p class="empty">No tools match that search.</p>'; return; }
    grid.innerHTML = list.map((p, i) => `
      <article class="prod" data-id="${p.id}" style="--i:${i};--glow:${hsl(p.hue[0], 90, 55, .45)}" tabindex="0" aria-label="${p.name}">
        <canvas></canvas>
        ${p.status === 'soon' ? '<span class="badge">Coming soon</span>' : p.badge ? `<span class="badge hot">${p.badge}</span>` : ''}
        <div class="body">
          <div class="tags">${p.cats.map(c => `<span>${c}</span>`).join('')}</div>
          <h3>${p.name}</h3><p>${p.blurb}</p>
          <div class="row">
            <div class="price">${p.status === 'soon' ? '<small>Notify me</small>' : '$' + p.price.personal + '<small>from</small>'}</div>
            <button class="btn primary sm" data-view>${p.status === 'soon' ? 'Preview' : 'View &amp; buy'}</button>
          </div>
        </div>
      </article>`).join('');
    grid.querySelectorAll('.prod').forEach((card, i) => {
      const p = list[i];
      gridArts.push(makeArt(card.querySelector('canvas'), p.art, p.hue, card));
      bindCursor(card);
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || reduce) return;
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-5px)`;
      });
      card.addEventListener('pointerleave', () => card.style.transform = '');
      card.addEventListener('animationend', () => card.style.animation = 'none');
    });
  }
  grid.addEventListener('click', (e) => { const c = e.target.closest('.prod'); if (c) openModal(c.dataset.id); });
  grid.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = e.target.closest('.prod'); if (c) openModal(c.dataset.id); } });

  /* ============ modal ============ */
  const dlg = $('#modal'); let modalArt = null, priceTween = 0;
  function openModal(id) {
    const p = products.find(x => x.id === id); let lic = 'personal', shown = p.price.personal;
    const soon = p.status === 'soon';
    dlg.innerHTML = `
      <div class="mpanel">
        <button class="mclose" aria-label="Close">×</button>
        <div class="mart"><canvas></canvas></div>
        <div class="minfo">
          <div class="tags">${p.cats.map(c => `<span>${c}</span>`).join('')}</div>
          <h2>${p.name}</h2><p class="desc">${p.blurb}</p>
          ${soon ? '' : `<div class="seg" data-lic="personal"><span class="pillbg"></span><button class="on" data-lic="personal">Personal</button><button data-lic="studio">Studio</button></div>
          <div class="mprice"><span id="mp">$${shown}</span><small>one-time</small></div>
          <p class="lic-note" id="ln">One artist, any number of personal and client projects.</p>`}
          <ul class="feat">${p.features.map(f => `<li>${f}</li>`).join('')}</ul>
          <div class="specs">${Object.entries(p.specs).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
          <div class="mbuy">${soon
            ? `<button class="btn primary" data-notify>Notify me when it's ready</button>`
            : `<button class="btn primary" data-buy>Buy now <span>→</span></button>`}
            <a class="btn ghost" href="mailto:${CONTACT}?subject=${encodeURIComponent('Question about ' + p.name)}">Ask a question</a></div>
        </div>
      </div>`;
    if (!dlg.open) dlg.showModal();
    if (modalArt) arts = arts.filter(a => a !== modalArt);
    modalArt = makeArt($('.mart canvas', dlg), p.art, p.hue, $('.mart', dlg));
    bindCursor($('.mclose', dlg));
    const notes = { personal: 'One artist, any number of personal and client projects.', studio: 'Up to 10 artists in one studio, shared projects included.' };
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest('.mclose')) return dlg.close();
      const lb = e.target.closest('button[data-lic]');
      if (lb) {
        lic = lb.dataset.lic; $('.seg', dlg).dataset.lic = lic;
        dlg.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b === lb));
        $('#ln', dlg).textContent = notes[lic];
        const from = shown, to = p.price[lic], t0 = performance.now(); cancelAnimationFrame(priceTween);
        const step = (t) => { const k = Math.min((t - t0) / 450, 1); shown = Math.round(lerp(from, to, 1 - (1 - k) ** 3)); $('#mp', dlg).textContent = '$' + shown; if (k < 1) priceTween = requestAnimationFrame(step); };
        priceTween = requestAnimationFrame(step);
      }
      if (e.target.closest('[data-buy]')) {
        const url = p.buy && p.buy[lic];
        if (url) window.open(url, '_blank', 'noopener'); else toast('Demo checkout: paste your payment link into tools.js to sell this for real.');
      }
      if (e.target.closest('[data-notify]')) location.href = `mailto:${CONTACT}?subject=${encodeURIComponent('Notify me: ' + p.name)}`;
    };
  }
  dlg.addEventListener('close', () => { if (modalArt) arts = arts.filter(a => a !== modalArt); modalArt = null; cancelAnimationFrame(priceTween); });

  render();

  /* ============ hero background (swappable) ============
     Backgrounds live in /backgrounds. Pick one with ?bg=node-network or ?bg=tool-graph,
     or use the "Background" switcher (bottom-left). When you decide: set BG_DEFAULT,
     set SHOW_SWITCHER = false, and delete the file you don't need. */
  let BG_DEFAULT = 'node-network';
  let SHOW_SWITCHER = true;
  function bootBG() {
  const bgCv = $('#bg'); if (!bgCv || !window.MedusaBG) return;
  let stopBG = null, current = null;
  const sw = SHOW_SWITCHER ? document.createElement('div') : null;
  function setBG(name, remember = true) {
    if (!window.MedusaBG[name]) name = BG_DEFAULT;
    if (name === current) return;
    if (stopBG) stopBG();
    bgCv.width = bgCv.width; // clear
    stopBG = window.MedusaBG[name].start(bgCv, reduce, { open: openModal }); current = name;
    if (remember) { try { localStorage.setItem('medusa-bg', name); } catch (e) {} }
    if (sw) sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.bg === name));
  }
  if (sw) {
    sw.className = 'bgswitch';
    sw.innerHTML = '<span>Background</span>' + Object.entries(window.MedusaBG).map(([k, v]) => `<button data-bg="${k}">${v.label}</button>`).join('');
    sw.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setBG(b.dataset.bg); });
    document.body.appendChild(sw); sw.querySelectorAll('button').forEach(bindCursor);
  }
  let want = new URLSearchParams(location.search).get('bg');
  if (!want && SHOW_SWITCHER) { try { want = localStorage.getItem('medusa-bg'); } catch (e) {} }
  setBG(want || BG_DEFAULT, false);
  }
  fetch('data/settings.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((c) => { const o = (c && c.tools) || {}; if (o.background) BG_DEFAULT = o.background; if ('switcher' in o) SHOW_SWITCHER = !!o.switcher; bootBG(); });
})();

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CONTACT = 'someshdas39@gmail.com';

  /* ============ CATALOGUE ============
     Nothing is for sale. Each tool opens a small info page (like a story on the AI Dev page).
     To add pictures, GIFs or videos to a tool, put the files in assets/tools/<id>/ and list them in `media`:
       media: [ { type: 'image', src: 'assets/tools/krm/queue.png', caption: 'The queue' },
                { type: 'gif',   src: 'assets/tools/krm/demo.gif' },
                { type: 'video', src: 'assets/tools/krm/demo.mp4', caption: 'Short demo' },
                { type: 'drive', src: '<Google Drive file ID>', caption: 'Demo' }   <- file shared as "Anyone with the link" ]
     Empty media = no gallery shown.                                                          */
  const products = [
    { id: 'krm', name: 'Medusa Render Manager', cats: ['Houdini', 'Rendering'], art: 'queue', hue: [24, -30],
      featured: true, badge: 'In development',
      blurb: 'A background render farm for Karma. Queue, prioritise and resume renders even after Houdini is closed.',
      features: ['Background agent keeps rendering with Houdini closed', 'Priorities, parallel slots and resume', 'Job database saved next to your .hip', 'Standalone Render Manager window', 'Installs itself from the HDA'],
      specs: { Host: 'Houdini 21.0+', Type: 'HDA', Renderer: 'Karma' }, media: [] },
    { id: 'ssc', name: 'Shot Sculpt Cluster', cats: ['Houdini', 'CFX'], art: 'cluster', hue: [24, -35],
      featured: true, badge: 'New',
      blurb: 'A viewport sculpting tool for animated bodies and cloth. Pick points, drop a controller on them, and push, rotate or scale the surface with soft falloff. The sculpt follows the animation, so one fix holds on every frame.',
      features: ['Point selection with a 3D handle', 'Soft falloff with live heat-map', 'Several controllers per node', 'Move, rotate and scale gizmos', 'Corrections sit on top of cached animation'],
      specs: { Host: 'Houdini 21 and 22', Type: 'SOP HDA', Use: 'Shot fixes', Author: 'Somesh Das' },
      doc: [
        { h: 'Overview', p: 'Shot Sculpt Cluster sits after your animated geometry. You select points on the body, create a controller from them, and shape the surface with on-screen gizmos. Each controller moves, rotates and scales its points with a smooth weight that fades out around them. You can keep as many controllers as you need on one node, and each one has its own radius, strength and settings.' },
        { h: 'Quick start', steps: [
          'Connect your animated geometry to the node\'s input.',
          'Hover over the viewport and press <b>Enter</b> to start the tool (point selection turns on).',
          'Select points on the body. Right-click and choose <b>Create Controller</b>.',
          'Drag the gizmo. Use the <b>mouse wheel</b> to change the falloff radius.',
          'Press <b>Enter</b> again to leave the tool. Your previous selection mode comes back.'],
          p: 'The tool never starts by itself when you create or connect the node.' },
        { h: 'Controllers', list: [
          '<b>Several controllers on one node</b>, each with its own name, points, radius and strength.',
          'Menu: Create, Next, Previous, Reset, Key, Remove Keys, Delete and Exit.',
          '<b>Edit</b> button on every controller in the parameter pane.',
          '<b>Enable</b> toggle and <b>Strength</b> per controller. Key either one to fade a fix in or out.',
          'Controllers <b>follow the animation</b>: the offsets ride on the surface of the body (or stay in world space if you prefer).'] },
        { h: 'Gizmos', table: [['0 or Q', 'Free locator: drag to move in any direction'], ['1', 'Move arrows (surface X, normal, surface Z)'], ['2', 'Rotate rings'], ['3', 'Scale lines, plus a centre box for uniform scale (drag left and right)'], ['P', 'Pivot mode']],
          list: ['The gizmos float just above the surface, stay on top of the geometry and keep a constant size on screen.', '<b>Gizmo Size</b> and <b>Gizmo Height</b> are set on the Output tab.'] },
        { h: 'Pivot editing', list: [
          'Press <b>P</b>, or right-click and choose <b>Edit Pivot</b>, then drag the yellow gizmo to move the point that Rotate and Scale turn around.',
          'Press <b>P</b> again, or untick the menu item, to go back to normal.',
          'Right-click and choose <b>Reset Pivot</b> to put it back at the centre of the points.',
          'The pivot has its own <b>Pivot Offset</b> parameter and can be keyed.'] },
        { h: 'Selecting', list: [
          'Select points with the normal viewport tools.',
          '<b>Edge loops:</b> select two neighbouring points and press <b>Shift+A</b> to select the whole loop. Shift-click two more neighbouring points and press Shift+A again to add more loops. Several loops can be selected at once, and Create Controller then uses all of them.'] },
        { h: 'Falloff and weights', list: [
          '<b>Falloff radius</b> per controller, set with the mouse wheel (Shift + wheel still zooms the camera).',
          '<b>Falloff Curve</b>: smooth, linear, cubic, or your own ramp.',
          '<b>Weight Mode</b> per controller. <b>Normal:</b> nearby points of the same piece, even over folds. <b>Mesh Flow:</b> follows the mesh surface only, not across folds, and the falloff stays round.',
          '<b>Stay on Connected Piece</b> keeps the effect on one piece of geometry.',
          '<b>Show Weights</b> colours the surface with the active controller\'s weight while you work.'] },
        { h: 'Layered cloth (Sub-surfaces)', list: [
          'Turn on <b>Sub-surfaces</b> on a controller and the layers beneath or beside it come along, as if attached.',
          '<b>Sub-surface Distance</b> sets how close another layer must be to be affected.',
          '<b>Sub-surface Falloff</b> makes nearby layers follow more than distant ones.',
          'Works with both Weight Modes.'] },
        { h: 'Transform folder', p: 'Each controller has a collapsible <b>Transform</b> folder with <b>Translate</b>, <b>Rotate</b>, <b>Scale</b> and <b>Pivot Offset</b>. Everything is keyframeable.' },
        { h: 'Output', list: ['Optional weight attribute for use further down the network.', 'Optional normal recompute.', 'Controller helper data is cleaned from the output.'] },
        { h: 'Two versions', list: ['<b>Shot Sculpt Cluster:</b> the full, editable asset.', '<b>Shot Sculpt Cluster (beta):</b> a locked copy with the network hidden. It behaves the same.'] },
        { h: 'Tips', list: [
          'Set the <b>pivot before</b> you rotate or scale. Moving it afterwards changes the result.',
          'For cloth layers, turn on <b>Sub-surfaces</b>, then raise <b>Sub-surface Falloff</b> if the far layers move too much.',
          'If the falloff crosses a fold you do not want it to, switch the controller to <b>Mesh Flow</b>.'] },
        { h: 'Notes', list: ['Requires Houdini 21.x or 22.x.', 'Some keys (such as <b>P</b> and <b>Shift+A</b>) work only while the tool is running in the viewport.'] }
      ], media: [{ type: 'drive', src: '12TgomYFyVFMtrxlJG87hB-S3Z5-Z5F1p', caption: 'Shot Sculpt Cluster in action' }] },
    { id: 'mix', name: 'Mixamo Sequencer', cats: ['Houdini', 'Animation'], badge: 'In development', art: 'timeline', hue: [205, 280],
      blurb: 'Chain several Mixamo animations into one continuous sequence inside a single SOP.',
      features: ['Play ANIM clips back to back', 'Single SOP, driven by frame ranges', 'Handy for dance and motion-library shots'],
      specs: { Host: 'Houdini 21.0+', Type: 'SOP', Input: 'Mixamo FBX clips' }, media: [] }
  ];
  const CATS = ['All', 'Houdini', 'CFX', 'Rendering', 'Animation'];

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
    const by = { featured: (a, b) => (b.featured | 0) - (a.featured | 0), name: (a, b) => a.name.localeCompare(b.name) }[state.sort];
    list = list.slice().sort(by);
    $('#count').textContent = list.length + (list.length === 1 ? ' tool' : ' tools');
    if (!list.length) { grid.innerHTML = '<p class="empty">No tools match that search.</p>'; return; }
    grid.innerHTML = list.map((p, i) => `
      <article class="prod" data-id="${p.id}" style="--i:${i};--glow:${hsl(p.hue[0], 90, 55, .45)}" tabindex="0" aria-label="${p.name}">
        <canvas></canvas>
        ${p.badge ? `<span class="badge ${p.badge === 'New' ? 'hot' : 'dev'}">${p.badge}</span>` : ''}
        <div class="body">
          <div class="tags">${p.cats.map(c => `<span>${c}</span>`).join('')}</div>
          <h3>${p.name}</h3><p>${p.blurb}</p>
          <div class="row"><button class="btn primary sm" data-view>Read more <span>→</span></button></div>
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
  const dlg = $('#modal');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mediaHTML = (m) => {
    const cap = m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : '';
    const src = esc(m.src || '');
    if (m.type === 'drive') return `<figure><div class="mframe"><iframe src="https://drive.google.com/file/d/${encodeURIComponent(m.src)}/preview" allow="autoplay; fullscreen" allowfullscreen loading="lazy" title="${esc(m.caption || 'Video')}"></iframe></div><div class="mtools"><button type="button" data-fs>Full screen</button><a href="https://drive.google.com/file/d/${encodeURIComponent(m.src)}/view" target="_blank" rel="noopener">Open in Drive</a></div>${cap}</figure>`;
    if (m.type === 'video') return `<figure><video src="${src}" controls playsinline preload="metadata"></video>${cap}</figure>`;
    return `<figure><img src="${src}" alt="${esc(m.caption || '')}" loading="lazy">${cap}</figure>`;
  };
  const docHTML = (d) => `<section class="mdoc"><h4 class="mh">${d.h}</h4>${d.p ? `<p>${d.p}</p>` : ''}${d.steps ? `<ol>${d.steps.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}${d.table ? `<table>${d.table.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>` : ''}${d.list ? `<ul class="feat">${d.list.map(s => `<li><span>${s}</span></li>`).join('')}</ul>` : ''}</section>`;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-fs]'); if (!b) return; const w = b.closest('figure').querySelector('.mframe'); const r = w.requestFullscreen || w.webkitRequestFullscreen; if (r) r.call(w); else { const i = w.querySelector('iframe'); window.open(i.src, '_blank', 'noopener'); } });
  function openModal(id) {
    const p = products.find(x => x.id === id); if (!p) return;
    const media = (p.media || []).filter(m => m && m.src);
    dlg.innerHTML = `
      <div class="mpanel info">
        <button class="mclose" aria-label="Close">×</button>
        <div class="minfo">
          <div class="tags">${p.cats.map(c => `<span>${c}</span>`).join('')}${p.badge === 'In development' ? '<span class="devtag">In development</span>' : ''}</div>
          <h2>${p.name}</h2><p class="desc">${p.blurb}</p>
          <div class="mdetails">${Object.entries(p.specs).map(([k, v]) => `<span><i>${k}</i><b>${v}</b></span>`).join('')}</div>
          <a class="mask" href="mailto:${CONTACT}?subject=${encodeURIComponent('Question about ' + p.name)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/></svg>Ask a question about this tool</a>
          ${media.length ? `<div class="mmedia">${media.map(mediaHTML).join('')}</div>` : ''}
          ${p.doc ? p.doc.map(docHTML).join('') : `<h4 class="mh">What it does</h4><ul class="feat">${p.features.map(f => `<li>${f}</li>`).join('')}</ul>`}
        </div>
      </div>`;
    if (!dlg.open) dlg.showModal();
    bindCursor($('.mclose', dlg));
    dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('.mclose') || e.target.closest('[data-close]')) dlg.close(); };
  }
  dlg.addEventListener('close', () => { dlg.querySelectorAll('video').forEach(v => v.pause()); });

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
    if (!Object.prototype.hasOwnProperty.call(window.MedusaBG, name)) name = BG_DEFAULT;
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

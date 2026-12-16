(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = window.MedusaTheme;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };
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
  const ago = (ts) => {
    const m = Math.max(1, Math.round((Date.now() - ts) / 60000));
    if (m < 60) return m + ' min ago'; const h = Math.round(m / 60);
    return h < 24 ? h + ' h ago' : Math.round(h / 24) + ' d ago';
  };

  /* ===================== CONTENT (edit me) ===================== */
  /* Stories live in data/community.json (auto-curated) and data/mywork.json (yours). */
  let NEWS = [];
  const SECTIONS = [['all', 'All'], ['community', 'AI Community'], ['mywork', 'My Work']];
  let dataUpdated = '';

  const POST_KINDS = ['Link', 'Project', 'Question', 'Idea'];
  const SEED_POSTS = [
    { id: 's1', kind: 'Project', title: 'A small MCP bridge that lets an LLM place and wire nodes', url: '', note: 'Every action is validated and wrapped in one undo block. Happy to share the structure.', votes: 14, ts: Date.now() - 3 * 3600e3 },
    { id: 's2', kind: 'Question', title: 'How do you test prompts that generate VEX?', url: '', note: 'I run the output on a tiny grid and compare attribute ranges. Curious what others do.', votes: 9, ts: Date.now() - 9 * 3600e3 },
    { id: 's3', kind: 'Idea', title: 'A shared set of 20 evals for DCC assistants', url: '', note: 'Same tasks, same scoring, so tools can be compared fairly.', votes: 7, ts: Date.now() - 26 * 3600e3 },
    { id: 's4', kind: 'Link', title: 'A tidy checklist for running models locally', url: '', note: 'GPU memory, quantisation, and what to measure first.', votes: 5, ts: Date.now() - 50 * 3600e3 }
  ];

  /* Marketplace. Put a real payment link in buy:'' to sell for real (Gumroad, Lemon Squeezy, Stripe Payment Link...). */
  const MARKET_CATS = ['All', 'Prompts', 'Workflows', 'Datasets', 'Templates', 'Guides', 'Services'];
  const CAT_ART = { Prompts: 'text', Workflows: 'graph', Datasets: 'matrix', Templates: 'stack', Guides: 'wave', Services: 'wave' };
  const MARKET = [
    { id: 'm1', cat: 'Workflows', name: 'Houdini × MCP Starter Kit', price: 29, hue: 330, featured: true, badge: 'Popular', seller: 'MedusaLabs', buy: '',
      blurb: 'Safe, undoable tool definitions and example prompts for driving Houdini from an AI assistant.',
      features: ['Validated tool set with undo blocks', 'Example prompts that build real networks', 'Read-only inspection tools', 'Setup guide'] },
    { id: 'm2', cat: 'Prompts', name: 'Procedural Prompt Pack', price: 12, hue: 24, seller: 'MedusaLabs', buy: '',
      blurb: '120 tested prompts for wrangles, SOP networks, naming and documentation.',
      features: ['120 prompts in plain text', 'Grouped by task', 'Notes on what each one is good at'] },
    { id: 'm3', cat: 'Templates', name: 'Agent Starter Template', price: 19, hue: 262, badge: 'New', seller: 'MedusaLabs', buy: '',
      blurb: 'A clean project skeleton for tool-calling agents, with logging, retries and a tiny eval harness.',
      features: ['Tool registry and validation', 'Structured logs', 'Retry and timeout helpers', 'Starter eval set'] },
    { id: 'm4', cat: 'Datasets', name: 'Cloth Reference Notes (sample)', price: 24, hue: 200, seller: 'MedusaLabs', buy: '',
      blurb: 'A small, well-labelled set of fabric behaviour notes for training or evaluating your own helpers.',
      features: ['Labelled fabric types', 'Clear licence terms', 'CSV and JSON'] },
    { id: 'm5', cat: 'Guides', name: 'Local LLM Setup Checklist', price: 0, hue: 150, seller: 'MedusaLabs', buy: '',
      blurb: 'What to check, in order, before running a model on your own machine.',
      features: ['Hardware checklist', 'What to measure first', 'Common pitfalls'] },
    { id: 'm6', cat: 'Workflows', name: 'Texture Diffusion Workflow', price: 15, hue: 18, seller: 'MedusaLabs', buy: '',
      blurb: 'From prompt to tileable base map: a repeatable path with the finishing steps in your usual tools.',
      features: ['Step-by-step workflow', 'Tiling and cleanup tips', 'Naming conventions'] },
    { id: 'm7', cat: 'Prompts', name: 'Lookdev Prompt Library', price: 9, hue: 44, seller: 'MedusaLabs', buy: '',
      blurb: 'Prompts for describing materials, lighting moods and camera notes consistently.',
      features: ['80 prompts', 'Consistent vocabulary', 'Material and light sections'] },
    { id: 'm8', cat: 'Services', name: 'AI Pipeline Review (1 hour)', price: 75, hue: 290, seller: 'MedusaLabs', buy: '',
      blurb: 'One focused hour on where AI could safely save your studio time, with a short written summary.',
      features: ['60-minute video call', 'Written summary', 'No tools to install'] }
  ];

  /* ===================== generative art (shared by cards + modal) ===================== */
  const rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hsl = (h, l = 56, a = 1) => `hsla(${((h % 360) + 360) % 360},88%,${l}%,${a})`;
  const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const ART = {
    graph(c, w, h, t, r, hue) {
      const n = 12, pts = Array.from({ length: n }, () => [w * (.1 + .8 * r()), h * (.12 + .76 * r()), r()]), es = [];
      pts.forEach((p, i) => { pts.map((q, j) => [j, Math.hypot(p[0] - q[0], p[1] - q[1])]).filter(x => x[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(x => es.push([i, x[0]])); });
      c.lineWidth = 1.2; c.strokeStyle = T.edge; c.beginPath(); es.forEach(([a, b]) => { c.moveTo(pts[a][0], pts[a][1]); c.lineTo(pts[b][0], pts[b][1]); }); c.stroke();
      es.forEach(([a, b], k) => { const u = (t * .45 + k * .31) % 1; c.fillStyle = hsl(hue + 50 * pts[a][2], 58); c.beginPath(); c.arc(lerp(pts[a][0], pts[b][0], u), lerp(pts[a][1], pts[b][1], u), 2.6, 0, 6.283); c.fill(); });
      pts.forEach((p, i) => { const g = .5 + .5 * Math.sin(t * 1.4 + i); c.fillStyle = T.node; c.strokeStyle = hsl(hue + 50 * p[2], 54, .6 + .4 * g); c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 6 + p[2] * 4, 0, 6.283); c.fill(); c.stroke(); });
    },
    matrix(c, w, h, t, r, hue) {
      const cols = 22, rows = 14, sx = w / (cols + 1), sy = h / (rows + 1), ph = r() * 6;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const v = .5 + .5 * Math.sin(i * .5 + j * .35 + t * 1.2 + ph), q = r();
        c.fillStyle = hsl(hue + i * 4, 40 + 20 * v, .25 + .6 * v * (q > .15 ? 1 : .4));
        c.beginPath(); c.arc((i + 1) * sx, (j + 1) * sy, 1.2 + 3.2 * v, 0, 6.283); c.fill();
      }
    },
    text(c, w, h, t, r, hue) {
      const rows = 9, lh = h / (rows + 1); c.lineCap = 'round';
      for (let j = 0; j < rows; j++) {
        let x = w * .1; const y = (j + 1) * lh; c.lineWidth = Math.max(4, lh * .32);
        while (x < w * (.55 + .35 * r())) {
          const len = w * (.05 + .13 * r()), hot = r() > .72;
          c.strokeStyle = hot ? hsl(hue + 40 * r(), 56) : T.light ? 'rgba(38,35,47,.16)' : 'rgba(255,255,255,.16)';
          c.beginPath(); c.moveTo(x, y); c.lineTo(Math.min(w * .9, x + len), y); c.stroke(); x += len + 9;
        }
      }
      if (Math.floor(t * 1.8) % 2 === 0) { c.fillStyle = hsl(hue, 56); c.fillRect(w * .1 + (rows % 3) * 60, h * .45, 4, lh * .8); }
    },
    stack(c, w, h, t, r, hue) {
      for (let i = 4; i >= 0; i--) {
        c.save(); c.translate(w * .5, h * .5); c.rotate(Math.sin(t * .6 + i * .5) * .05 + (i - 2) * .07);
        const ww = w * .46, hh = h * .5, o = (i - 2) * 14; c.translate(o * .6, o);
        c.fillStyle = i === 2 ? hsl(hue + 10 * i, 60, .95) : T.light ? 'rgba(255,255,255,.9)' : 'rgba(30,30,44,.9)';
        c.strokeStyle = hsl(hue + 18 * i, 58, i === 2 ? 1 : .5); c.lineWidth = 2; c.beginPath(); c.roundRect(-ww / 2, -hh / 2, ww, hh, 16); c.fill(); c.stroke();
        c.fillStyle = hsl(hue + 18 * i, 58, .5); c.fillRect(-ww / 2 + 18, -hh / 2 + 20, ww * .32, 6); c.restore();
      }
    },
    wave(c, w, h, t, r, hue) {
      c.lineWidth = 2.2;
      for (let k = 0; k < 6; k++) {
        c.strokeStyle = hsl(hue + k * 14, 56, .9 - k * .1); c.beginPath();
        const f = .012 + r() * .01, a = h * (.1 + .05 * k), ph = r() * 6 + t * (.6 + k * .12);
        for (let x = 0; x <= w; x += 6) { const y = h * .5 + Math.sin(x * f + ph) * a * Math.sin(x / w * 3.14) + (k - 3) * 9; x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      }
    }
  };
  const tmp = document.createElement('canvas'), off = document.createElement('canvas'), offc = off.getContext('2d', { willReadFrequently: true });
  /* halftone: render the art, then re-draw it as a grid of dots (size = ink density), like a newspaper photo */
  function paint(cv, spec, t) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    tmp.width = w; tmp.height = h; const c = tmp.getContext('2d');
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, T.artTop(spec.hue)); g.addColorStop(1, T.bg); c.fillStyle = g; c.fillRect(0, 0, w, h);
    ART[spec.art](c, w, h, t, rng(spec.seed), spec.hue);
    const cell = w > 420 ? 7 : 6, ow = Math.ceil(w / cell), oh = Math.ceil(h / cell);
    off.width = ow; off.height = oh; offc.drawImage(tmp, 0, 0, ow, oh);
    const d = offc.getImageData(0, 0, ow, oh).data, o = cv.getContext('2d');
    o.setTransform(dpr, 0, 0, dpr, 0, 0); o.fillStyle = T.bg; o.fillRect(0, 0, w, h);
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const i = (y * ow + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], lum = (.2126 * r + .7152 * gg + .0722 * b) / 255;
      const size = T.light ? 1 - lum : lum, s2 = Math.min(1, Math.max(0, size - (T.light ? .05 : .07)) * 1.9), rad = cell * .62 * Math.sqrt(s2);
      if (rad < .45) continue;
      const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
      o.fillStyle = sat > 45 ? (T.light ? `rgb(${r * .82 | 0},${gg * .82 | 0},${b * .82 | 0})` : `rgb(${r},${gg},${b})`) : T.ink;
      o.beginPath(); o.arc(x * cell + cell / 2, y * cell + cell / 2, rad, 0, 6.283); o.fill();
    }
  }
  let hov = null, hovRaf = 0;
  function hoverLoop() { if (!hov) return; paint(hov.cv, hov.spec, performance.now() / 1000); hovRaf = requestAnimationFrame(hoverLoop); }
  function bindArt(cv, spec) {
    requestAnimationFrame(() => paint(cv, spec, 1.3));
    if (reduce) return;
    const host = cv.closest('.lead-story,.story,.ad') || cv.parentElement;
    host.addEventListener('pointerenter', () => { hov = { cv, spec }; cancelAnimationFrame(hovRaf); hoverLoop(); });
    host.addEventListener('pointerleave', () => { hov = null; cancelAnimationFrame(hovRaf); paint(cv, spec, 1.3); });
  }

  /* ===================== modal helpers ===================== */
  const modal = $('#modal');
  let modalRaf = 0;
  function openModal(html, spec, afterOpen) {
    modal.innerHTML = html; modal.showModal();
    const cv = $('.mart canvas', modal);
    if (cv && spec) {
      const loop = () => { paint(cv, spec, performance.now() / 1000); modalRaf = requestAnimationFrame(loop); };
      cancelAnimationFrame(modalRaf); reduce ? paint(cv, spec, 1.3) : loop();
    }
    $$('[data-close]', modal).forEach((b) => b.addEventListener('click', () => modal.close()));
    if (afterOpen) afterOpen(modal);
  }
  modal.addEventListener('close', () => cancelAnimationFrame(modalRaf));
  [modal, $('#sellmodal')].forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  /* ===================== NEWS ===================== */
  let saved = new Set(store.get('medusa-ai-saved', []));
  let nCat = 'all', nQuery = '', leadOpen = false;
  const nchips = $('#nchips');
  function renderNChips() {
    nchips.innerHTML = SECTIONS.map(([k, label]) => `<button class="chip${k === nCat ? ' on' : ''}" data-c="${k}" role="tab" aria-selected="${k === nCat}">${esc(label)}</button>`).join('');
    $$('.chip', nchips).forEach((b) => { bindCursor(b); b.addEventListener('click', () => { nCat = b.dataset.c; renderNChips(); renderNews(); }); });
  }
  const kick = (n) => n.section === 'mywork' ? `My Work · ${esc(n.cat)}` : (n.kind === 'research' && n.cat !== 'Research' ? `Research · ${esc(n.cat)}` : esc(n.cat));
  const srcLink = (n) => (n.source && safeUrl(n.source.url)) ? `<a class="orig" href="${esc(safeUrl(n.source.url))}" target="_blank" rel="noopener noreferrer">Read the original${n.source.name ? ' · ' + esc(n.source.name) : ''} ↗</a>` : '';
  const published = (n) => !n.publishAt || new Date(n.publishAt) <= new Date();
  async function loadNews() {
    try {
      const get = (f) => fetch(f, { cache: 'no-cache' }).then((r) => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] }));
      const [c, m] = await Promise.all([get('data/community.json'), get('data/mywork.json')]);
      NEWS = [...(c.items || []), ...(m.items || [])].filter(published).filter((n) => !n.hidden).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      dataUpdated = c.updated || m.updated || '';
    } catch (e) { NEWS = []; }
  }
  const pageNo = (n) => (NEWS.indexOf(n) + 1);
  const withMark = (text, m) => { const t = esc(text); return m && text.includes(m) ? t.replace(esc(m), `<mark>${esc(m)}</mark>`) : t; };
  function renderNews() {
    const q = nQuery.trim().toLowerCase();
    const all = NEWS.filter((n) => (nCat === 'all' || (nCat === 'saved' ? saved.has(n.id) : n.section === nCat)) && (!q || (n.title + n.blurb + n.cat).toLowerCase().includes(q)));
    const briefs = all.filter((n) => n.kind === 'brief'), list = all.filter((n) => n.kind !== 'brief');
    const stamp = dataUpdated ? ' · Updated ' + new Date(dataUpdated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    $('#ncount').innerHTML = (list.length ? `${list.length} stor${list.length > 1 ? 'ies' : 'y'}` : '') + stamp + (saved.size ? ` · <button type="button" class="clipfilter${nCat === 'saved' ? ' on' : ''}" id="clipf">${nCat === 'saved' ? 'Show all' : 'Clipped (' + saved.size + ')'}</button>` : '');
    const cf = $('#clipf'); if (cf) cf.addEventListener('click', () => { nCat = nCat === 'saved' ? 'all' : 'saved'; renderNChips(); renderNews(); });
    const front = $('#front'), grid = $('#ngrid');
    const lead = nCat !== 'saved' && !q ? list.find((n) => n.featured) : null;
    const rest = list.filter((n) => n !== lead);
    if (lead) {
      front.innerHTML = `<div class="lead-grid"><article class="lead-story${leadOpen ? ' open' : ''}" data-id="${lead.id}">
        <span class="kicker">${kick(lead)} · Lead story</span><div class="hlbar"></div>
        <h3 tabindex="0">${esc(lead.title)}</h3><div class="hlbar"></div>
        <p class="deck">${withMark(lead.blurb, lead.mark)}</p>
        <div class="halfwrap wide"><canvas aria-hidden="true"></canvas></div><p class="cap">Hover the picture. It is drawn fresh from the story, in dots.</p>
        <div class="cols">${lead.body.slice(0, 2).map((p, i) => `<p>${i === 0 ? `<span class="runin">In the lab. </span>` : ''}${esc(p)}</p>`).join('')}</div>
        <div class="more" id="leadmore"><div class="more-in"><div class="cols">${lead.body.slice(2).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          <button class="btn primary sm clipit" type="button">${saved.has(lead.id) ? 'Clipped ✓' : 'Clip this story'}</button></div></div>
        ${lead.body.length > 2 && !(lead.videos || []).length ? `<button class="contd" type="button" aria-expanded="${leadOpen}" aria-controls="leadmore"><span>${leadOpen ? 'Show less' : 'Continue reading'}</span> <i>${leadOpen ? '↑' : '↓'}</i></button>` : `<button class="contd" type="button">${(lead.videos || []).length ? 'Watch &amp; read →' : 'Read the story →'}</button>`}</article>
        <aside class="lead-side">
          ${lead.brief ? `<div class="sidebox brief"><div class="b1"><small>${esc(lead.brief[0][0])}</small><p>${esc(lead.brief[0][1])}</p></div><div class="b2"><small>${esc(lead.brief[1][0])}</small><p>${esc(lead.brief[1][1])}</p></div></div>` : ''}
          <div class="sidebox"><div class="sh"><span>Index</span><span>Section</span></div><ul class="index">
            ${list.map((n, i) => `<li data-id="${n.id}"><i>${String(i + 1).padStart(2, '0')}</i>${esc(n.title)}<em>${esc(n.section === 'mywork' ? 'My Work' : n.cat)}</em></li>`).join('')}</ul></div>
        </aside></div>`;
      const art = $('.lead-story', front), contd = $('.contd', art);
      const toggle = () => { if (!$('#leadmore', art)) return; const o = !art.classList.contains('open'); leadOpen = o; art.classList.toggle('open', o); contd.setAttribute('aria-expanded', o); $('span', contd).textContent = o ? 'Show less' : 'Continue reading'; $('i', contd).textContent = o ? '↑' : '↓'; if (!o) art.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); };
      const ci = $('.clipit', art); if (ci) ci.addEventListener('click', () => toggleSave(lead.id));
      bindArt($('canvas', art), { art: lead.art, hue: lead.hue, seed: hashStr(lead.id) }); bindCursor(art);
      const act = lead.body.length > 2 && !(lead.videos || []).length ? toggle : () => openNews(lead);
      $('h3', art).addEventListener('click', act); contd.addEventListener('click', act);
      $('h3', art).addEventListener('keydown', (e) => { if (e.key === 'Enter') act(); });
      $$('.index li', front).forEach((li) => li.addEventListener('click', () => openNews(NEWS.find((x) => x.id === li.dataset.id))));
    } else front.innerHTML = '';
    renderBriefs(briefs);
    if (!list.length) { grid.innerHTML = `<p class="empty">${nCat === 'Saved' ? 'Nothing clipped yet. Tap “Clip” on a story to keep it here.' : 'No stories match. Try another word or section.'}</p>`; updateNumbers(); return; }
    grid.innerHTML = rest.map((n, i) => `
      <article class="story" style="--i:${i}" data-id="${n.id}" tabindex="0">
        <span class="kicker">${kick(n)}</span>
        <div class="halfwrap"><canvas aria-hidden="true"></canvas></div>
        <h3>${esc(n.title)}</h3><p>${withMark(n.blurb, n.mark)}</p>
        <div class="meta"><span>No. ${String(pageNo(n)).padStart(2, "0")} · ${n.read} min</span><button type="button" class="save${saved.has(n.id) ? ' on' : ''}">${saved.has(n.id) ? 'Clipped ✓' : 'Clip'}</button></div>
      </article>`).join('');
    $$('.story', grid).forEach((el) => {
      const n = NEWS.find((x) => x.id === el.dataset.id); bindCursor(el);
      bindArt($('canvas', el), { art: n.art, hue: n.hue, seed: hashStr(n.id) });
      el.addEventListener('click', (e) => { if (!e.target.closest('.save')) openNews(n); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === el) openNews(n); });
      $('.save', el).addEventListener('click', () => toggleSave(n.id));
    });
    updateNumbers();
  }
  function renderBriefs(briefs) {
    let box = $('#briefs'); if (!box) { box = document.createElement('section'); box.id = 'briefs'; box.className = 'goodtoknow'; $('#ngrid').after(box); }
    box.innerHTML = briefs.length ? `<div class="gh"><span>Good to know</span><i>${briefs.length} short note${briefs.length > 1 ? 's' : ''}</i></div><ul>${briefs.map((b) => `<li><em>${esc(b.section === 'mywork' ? 'My Work' : b.cat)}</em><div><h4>${esc(b.title)}</h4><p>${esc(b.blurb)}${srcLink(b) ? ' ' + srcLink(b) : ''}</p></div></li>`).join('')}</ul>` : '';
  }
  function toggleSave(id) {
    saved.has(id) ? saved.delete(id) : saved.add(id); store.set('medusa-ai-saved', [...saved]);
    toast(saved.has(id) ? 'Clipped. Find it under “Saved”.' : 'Removed from your clippings.'); renderNChips(); renderNews();
  }
  const KIND = { news: 'News', research: 'Research paper', brief: 'Short note', tool: 'Tool news' };
  const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
  const goodVid = (v) => v && ((v.p === 'youtube' && /^[\w-]{11}$/.test(v.id)) || (v.p === 'vimeo' && /^\d{6,}$/.test(v.id)));
  const vids = (n) => { const list = (n.videos || []).filter(goodVid).slice(0, 4); return list.length ? `<div class="vids n${Math.min(list.length, 3)}">${list.map((v, i) => `<button type="button" class="vid" data-p="${v.p}" data-id="${v.id}" aria-label="Play video ${i + 1} of ${list.length}"><span class="play"></span><em>${i === 0 ? 'Watch the video' : 'Video ' + (i + 1)}</em></button>`).join('')}</div>` : ''; };
  const bindVids = (root) => $$('.vid', root).forEach((b) => { bindCursor(b); b.addEventListener('click', () => {
    const src = b.dataset.p === 'youtube' ? `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${b.dataset.id}?autoplay=1&dnt=1`;
    const f = document.createElement('iframe'); f.src = src; f.className = 'vidframe'; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'Video';
    b.replaceWith(f);
  }); });
  const glance = (n) => `<div class="glance"><div><small>Source</small><b>${esc((n.source && n.source.name) || (n.section === 'mywork' ? 'MedusaLabs' : '—'))}</b></div><div><small>Published</small><b>${esc(fmtDate(n.date) || '—')}</b></div><div><small>Section</small><b>${esc(n.section === 'mywork' ? 'My Work' : n.cat)}</b></div><div><small>Type</small><b>${esc(KIND[n.kind] || 'Story')}</b></div></div>`;
  const extras = (n) => ((n.takeaways || []).length ? `<div class="takeaways"><h5>Key points</h5><ul>${n.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '') +
    ((n.topics || []).length ? `<div class="topics"><h5>Topics</h5>${n.topics.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '');
  function openNews(n) {
    openModal(`<div class="mpanel nmodal${n.body.join('').length > 650 ? ' long' : ''}"><button class="mclose" data-close aria-label="Close">×</button>
      <div class="mart"><canvas aria-hidden="true"></canvas></div>
      <div class="minfo"><div class="tags"><span>${esc(n.cat)}</span><span>${n.read} min read</span><span>${n.sample ? 'Sample story' : esc((n.source && n.source.name) || 'Story')}</span></div>
      <h2>${esc(n.title)}</h2><p class="desc">${withMark(n.blurb, n.mark)}</p>
      ${glance(n)}
      ${vids(n)}
      <div class="nbody">${n.body.map((p) => `<p class="para">${esc(p)}</p>`).join('')}</div>
      ${extras(n)}
      ${srcLink(n) ? `<p class="para srcrow">${srcLink(n)}</p>` : ''}
      <div class="mbuy"><button class="btn primary" id="msave" type="button">${saved.has(n.id) ? 'Clipped ✓' : 'Clip this story'}</button><button class="btn ghost" data-close type="button">Close</button></div></div></div>`,
      { art: n.art, hue: n.hue, seed: hashStr(n.id) },
      (m) => { bindVids(m); $('#msave', m).addEventListener('click', () => { toggleSave(n.id); $('#msave', m).textContent = saved.has(n.id) ? 'Clipped ✓' : 'Clip this story'; }); });
  }
  $('#nq').addEventListener('input', (e) => { nQuery = e.target.value; renderNews(); });

  /* ===================== SHARE BOARD ===================== */
  let kind = 'Link', fSort = 'top';
  let mine = store.get('medusa-ai-board', []);
  let voted = new Set(store.get('medusa-ai-votes', []));
  $('#kinds').innerHTML = POST_KINDS.map((k) => `<button type="button" class="${k === kind ? 'on' : ''}" data-k="${k}" role="radio" aria-checked="${k === kind}">${k}</button>`).join('');
  $$('#kinds button').forEach((b) => { bindCursor(b); b.addEventListener('click', () => { kind = b.dataset.k; $$('#kinds button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); }); });
  $$('#fsort button').forEach((b) => b.addEventListener('click', () => { fSort = b.dataset.s; $$('#fsort button').forEach((x) => x.classList.toggle('on', x === b)); renderPosts(); }));
  function renderPosts() {
    const all = [...mine.map((p) => ({ ...p, mine: true })), ...SEED_POSTS];
    const vc = (p) => p.votes + (voted.has(p.id) ? 1 : 0);
    all.sort((a, b) => fSort === 'top' ? vc(b) - vc(a) || b.ts - a.ts : b.ts - a.ts);
    $('#fcount').textContent = `${all.length} letters`;
    updateNumbers();
    $('#posts').innerHTML = all.map((p, i) => {
      const url = safeUrl(p.url);
      return `<article class="letter" style="--i:${i}" data-id="${p.id}">
        <span class="kicker kc kind-${esc(p.kind)}">${esc(p.kind)}</span>
        <h4>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(p.title)} ↗</a>` : esc(p.title)}</h4>
        ${p.note ? `<p>${esc(p.note)}</p>` : ''}
        <div class="who"><button type="button" class="vote${voted.has(p.id) ? ' on' : ''}" aria-label="Endorse" aria-pressed="${voted.has(p.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>${vc(p)}</button>
          <span>${p.mine ? 'You' : 'Sample letter'} · ${ago(p.ts)}</span>${p.mine ? '<button type="button" class="del" aria-label="Delete your letter">×</button>' : ''}</div>
      </article>`;
    }).join('');
    $$('.letter').forEach((el) => {
      const id = el.dataset.id; bindCursor(el);
      $('.vote', el).addEventListener('click', () => { voted.has(id) ? voted.delete(id) : voted.add(id); store.set('medusa-ai-votes', [...voted]); renderPosts(); });
      const d = $('.del', el); if (d) d.addEventListener('click', () => { mine = mine.filter((p) => p.id !== id); store.set('medusa-ai-board', mine); renderPosts(); toast('Letter withdrawn.'); });
    });
  }
  $('#composer').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('#ptitle').value.trim(); if (!title) return;
    const raw = $('#purl').value.trim(), url = raw ? safeUrl(raw) : '';
    if (raw && !url) { toast('That link needs to start with http:// or https://'); return; }
    mine.unshift({ id: 'u' + Date.now(), kind, title, url, note: $('#pnote').value.trim(), votes: 0, ts: Date.now() });
    store.set('medusa-ai-board', mine); e.target.reset(); fSort = 'new';
    $$('#fsort button').forEach((x) => x.classList.toggle('on', x.dataset.s === 'new')); renderPosts(); toast('Sent to the editor. It lives in this browser for now.');
  });

  /* ===================== MARKET ===================== */
  let mCat = 'All', mQuery = '', mSortBy = 'featured';
  let listings = store.get('medusa-ai-listings', []);
  const allItems = () => [...listings.map((l) => ({ ...l, mine: true })), ...MARKET];
  const priceText = (p) => p === 0 ? 'Free' : '$' + p;
  const mchips = $('#mchips');
  function renderMChips() {
    mchips.innerHTML = MARKET_CATS.map((c) => `<button class="chip${c === mCat ? ' on' : ''}" data-c="${c}" role="tab" aria-selected="${c === mCat}">${c}</button>`).join('');
    $$('.chip', mchips).forEach((b) => { bindCursor(b); b.addEventListener('click', () => { mCat = b.dataset.c; renderMChips(); renderMarket(); }); });
  }
  function renderMarket() {
    const q = mQuery.trim().toLowerCase();
    let list = allItems().filter((m) => (mCat === 'All' || m.cat === mCat) && (!q || (m.name + m.blurb + m.cat).toLowerCase().includes(q)));
    if (mSortBy === 'low') list.sort((a, b) => a.price - b.price);
    else if (mSortBy === 'high') list.sort((a, b) => b.price - a.price);
    else if (mSortBy === 'new') list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    else list.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    $('#mcount').textContent = `${list.length} ad${list.length === 1 ? '' : 's'}`;
    const grid = $('#mgrid');
    if (!list.length) { grid.innerHTML = '<p class="empty">Nothing here yet. Be the first to place an ad.</p>'; return; }
    grid.innerHTML = list.map((m, i) => {
      const disp = m.featured || m.mine || m.badge === 'New';
      const head = `<span class="adcat"><span>${esc(m.cat)}</span>${m.badge ? `<u>${esc(m.badge)}</u>` : m.mine ? '<u>Yours</u>' : ''}</span><b class="adname">${esc(m.name)}</b><p>${esc(m.blurb)}</p><div class="adfoot"><b class="adprice${m.price === 0 ? ' free' : ''}">${priceText(m.price)}</b><span>${m.price === 0 ? 'Get it' : 'Read the ad'} →</span></div>`;
      return `<button type="button" class="ad${disp ? ' display' : ''}" style="--i:${i}" data-id="${m.id}">${disp ? `<div class="halfwrap"><canvas aria-hidden="true"></canvas></div><div class="adbody">${head}</div>` : head}</button>`;
    }).join('');
    $$('.ad', grid).forEach((el) => {
      const m = list.find((x) => x.id === el.dataset.id); bindCursor(el);
      const cv = $('canvas', el); if (cv) bindArt(cv, { art: CAT_ART[m.cat] || 'graph', hue: m.hue, seed: hashStr(m.id) });
      el.addEventListener('click', () => openItem(m));
    });
    updateNumbers();
  }
  function openItem(m) {
    const spec = { art: CAT_ART[m.cat] || 'graph', hue: m.hue, seed: hashStr(m.id) };
    openModal(`<div class="mpanel nmodal"><button class="mclose" data-close aria-label="Close">×</button>
      <div class="mart"><canvas aria-hidden="true"></canvas></div>
      <div class="minfo"><div class="tags"><span>${esc(m.cat)}</span>${m.mine ? '<span class="mine">Your ad</span>' : ''}</div>
      <h2>${esc(m.name)}</h2><p class="desc">${esc(m.blurb)}</p>
      <div class="mprice">${priceText(m.price)}${m.price ? '<small>one-time</small>' : ''}</div>
      <p class="sellers">Sold by ${esc(m.seller || 'You')}</p>
      ${(m.features && m.features.length) ? `<ul class="feat">${m.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      <div class="mbuy"><button class="btn primary" id="buy" type="button">${m.price === 0 ? 'Get it free' : 'Buy now'} <span>→</span></button>
      ${m.mine ? '<button class="btn ghost" id="rm" type="button">Withdraw ad</button>' : '<button class="btn ghost" data-close type="button">Close</button>'}</div></div></div>`,
      spec, (d) => {
        $('#buy', d).addEventListener('click', () => {
          const url = safeUrl(m.buy || '');
          if (url) window.open(url, '_blank', 'noopener,noreferrer');
          else toast(m.mine ? 'Your ad is live in this demo. Add a payment link to let people buy.' : 'Demo checkout: add a payment link to this listing in ai.js to sell it for real.');
        });
        const rm = $('#rm', d); if (rm) rm.addEventListener('click', () => { listings = listings.filter((l) => l.id !== m.id); store.set('medusa-ai-listings', listings); d.close(); renderMarket(); toast('Ad withdrawn.'); });
      });
  }
  $('#mq').addEventListener('input', (e) => { mQuery = e.target.value; renderMarket(); });
  $('#msort').addEventListener('change', (e) => { mSortBy = e.target.value; renderMarket(); });

  const sell = $('#sellmodal');
  $('#scat').innerHTML = MARKET_CATS.filter((c) => c !== 'All').map((c) => `<option>${c}</option>`).join('');
  $('#sellbtn').addEventListener('click', () => sell.showModal());
  bindCursor($('#sellbtn'));
  $$('[data-close]', sell).forEach((b) => b.addEventListener('click', () => sell.close()));
  $('#sellform').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('#surl').value.trim(), url = raw ? safeUrl(raw) : '';
    if (raw && !url) { toast('The buy link needs to start with http:// or https://'); return; }
    const price = Math.max(0, Math.min(9999, Math.round(+$('#sprice').value || 0)));
    const name = $('#stitle').value.trim(), cat = $('#scat').value;
    listings.unshift({ id: 'l' + Date.now(), cat, name, price, hue: Math.floor(Math.random() * 360), badge: 'New', seller: 'You', buy: url,
      blurb: $('#sdesc').value.trim(), features: [], ts: Date.now() });
    store.set('medusa-ai-listings', listings); sell.close(); e.target.reset(); $('#sprice').value = 15;
    mCat = 'All'; mQuery = ''; $('#mq').value = ''; renderMChips(); renderMarket();
    toast('Ad published. It leads page 3 (saved in this browser).');
    $('#market').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ===================== newsletter (demo) ===================== */
  $('#join').addEventListener('submit', (e) => { e.preventDefault(); e.target.reset(); toast('Demo only: nothing was sent. Connect a mailing service (Buttondown, Substack, Mailchimp) to collect emails.'); });

  /* ===================== masthead + numbers ===================== */
  const now0 = new Date();
  $('#today').textContent = now0.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  $('#issue').textContent = Math.floor((now0 - new Date(now0.getFullYear(), 0, 0)) / 864e5);
  const edBtn = $('#edition');
  edBtn.textContent = T.light ? 'Day edition' : 'Night edition';
  edBtn.addEventListener('click', () => { const b = $('.themebtn'); if (b) b.click(); });
  bindCursor(edBtn);
  function updateNumbers() {
    const letters = mine.length + SEED_POSTS.length, ads = MARKET.length + listings.length, stories = NEWS.filter((n) => n.kind !== 'brief').length;
    $('#nStories').textContent = stories; $('#nLetters').textContent = letters; $('#nAds').textContent = ads; $('#nTotal').textContent = stories + letters + ads;
  }

  /* ===================== boot ===================== */
  renderNChips(); renderPosts(); renderMChips(); renderMarket();
  loadNews().then(() => { renderNews(); });
  /* ===================== hero background (swappable) =====================
     Backgrounds live in /backgrounds. Pick one with ?bg=dot-matrix, dot-tide, dot-galaxy, dot-morph, ai-layers or neuron-bloom, or use the
     "Background" switcher (bottom-left). When you decide: set BG_DEFAULT, set SHOW_SWITCHER = false
     and delete the file you don't need. */
  let BG_DEFAULT = 'dot-matrix', SHOW_SWITCHER = true;
  const bgCv = $('#bg');
  const bootBG = () => { if (bgCv && window.MedusaBG) {
    let stopBG = null, current = null;
    const sw = SHOW_SWITCHER ? document.createElement('div') : null;
    const setBG = (name, remember = true) => {
      if (!window.MedusaBG[name]) name = BG_DEFAULT;
      if (name === current) return;
      if (stopBG) stopBG();
      bgCv.width = bgCv.width;
      stopBG = window.MedusaBG[name].start(bgCv, reduce); current = name;
      if (remember) store.set('medusa-ai-bg', name);
      if (sw) sw.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.bg === name));
    };
    if (sw) {
      sw.className = 'bgswitch';
      sw.innerHTML = '<span>Background</span>' + Object.entries(window.MedusaBG).map(([k, v]) => `<button data-bg="${k}">${v.label}</button>`).join('');
      sw.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setBG(b.dataset.bg); });
      document.body.appendChild(sw); $$('button', sw).forEach(bindCursor);
    }
    setBG(new URLSearchParams(location.search).get('bg') || (SHOW_SWITCHER ? store.get('medusa-ai-bg', null) : null) || BG_DEFAULT, false);
  } };
  fetch('data/settings.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((c) => { const o = (c && c.ai) || {}; if (o.background) BG_DEFAULT = o.background; if ('switcher' in o) SHOW_SWITCHER = !!o.switcher; bootBG(); });
})();

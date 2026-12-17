/* Home hero background: "Cat Meadow"  (FX: cosy top-down grass field with two cats, WebGL2 + Canvas2D)
   FIELD (fragment shader): flat, painterly lime grass with big soft-edged cloud shadows drifting across it (always a calm dark patch behind the
   headline), faint diagonal leaf streaks, rooted grass blades (fixed root, tip bends with the wind and the cursor), tiny red / orange / yellow
   flowers on thin stems that sway, a few petals and seeds blown along. WIND GUSTS: long soft bands travel across the field every few seconds;
   inside a band the grass sheens lighter, the flecks and flowers lean hard, the petals speed up, and the cats' tails and ears feel it.
   CATS (Canvas2D, redrawn every frame into a texture): an orange tabby and a black cat lying in the grass, drawn flat like the reference pictures
   (tilted head, big white-ringed eyes, forehead and cheek stripes, striped curling tail) with a hard offset shadow. Tails swish (each cat has its
   own rhythm), they blink on their own timing, breathe, twitch an ear now and then, and when the cursor comes near they turn the head and look at
   it. Click near a cat = happy squint and a fast tail.
   Light mode = sunny meadow; dark mode = the same meadow by moonlight with a few fireflies. Falls back to "Hair Groom" without WebGL2. */
(window.MedusaBG = window.MedusaBG || {})['home-meadow'] = {
  label: 'Cat Meadow',
  quip: 'Nothing here bites, but the cats are only pretending to nap. They saw you scroll in.',
  start(cv, reduce) {
    const T = window.MedusaTheme || { light: true };
    const DARK = !T.light;
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) { const f = window.MedusaBG['home-hair']; return f ? f.start(cv, reduce) : () => {}; }

    const SPR = 512, K = 300;                         // sprite canvas size (px) and px per cat unit (a cat is ~1 unit tall)
    const QUAD = SPR / K;                             // sprite side in cat units

    const VS = `#version 300 es
precision highp float;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

    const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uWT, uGust, uDusk;       // time, wind-time (speeds up in gusts), gust strength, night (1 = moonlit dark mode)
uniform vec4 uM;                                              // cursor x, y, presence, speed
uniform vec4 uF[14];                                          // fireflies (dark mode): x, y, -, glow
uniform vec4 uC0, uC1;                                        // cats: x, y, sprite side, rotation
uniform sampler2D uS0, uS1;
out vec4 o;

const vec2 W = vec2(.9578, -.2873);
vec2 gM;                                                      // cursor in field space (the field is drawn from further away than the cats' scene space)                           // wind direction (blows to the right and slightly down)
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h21(i), h21(i + vec2(1.,0.)), f.x), mix(h21(i + vec2(0.,1.)), h21(i + vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vn(p); p = p*2.03 + vec2(7.1,3.7); a *= .5; } return s; }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

/* grass blades with fixed ROOTS: the root never moves, the blade bends from it (tip offset grows with height squared) under the wind and the cursor.
   tuft = blades per cell (1..3). returns x = coverage, y = height along the blade (0 root .. 1 tip) for the root-dark -> tip-light shading */
vec2 grass(vec2 p, float sc, float seed, float len, float wid, float prob, float wind, float aa, int tuft){
  vec2 id = floor(p*sc); vec2 best = vec2(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c = id + vec2(float(i), float(j)); float h = h21(c + seed);
    if(h > prob) continue;
    vec2 cell = (c + vec2(h21(c*1.3 + seed + 2.), h21(c*2.1 + seed + 5.)))/sc;
    for(int b=0;b<3;b++){
      if(b >= tuft) break;
      float hb = h21(c + seed + 7.*float(b) + 3.);
      vec2 root = cell + (vec2(h21(c + seed + float(b)*5. + 1.), h21(c + seed + float(b)*9. + 2.)) - .5)*(tuft > 1 ? .9/sc : 0.);
      float L = len*(.5 + .9*hb)*(1. - .12*float(b));
      float t = (p.y - root.y)/L; if(t < 0. || t > 1.) continue;
      vec2 dr = root - gM;
      float push = dr.x/(length(dr) + .07)*exp(-dot(dr,dr)*26.)*uM.z*.55;             // smooth: strongest right next to the cursor, fades out, no seam
      float tip = clamp(((hb - .5)*.45 + wind*(.55 + .45*h21(root*91.)) + sin(uT*1.4 + hb*25. + root.x*9.)*.07*(.4 + wind) + push), -.8, .8)*L;
      float cx = root.x + tip*t*t, w = wid*(1. - .82*t)*(.75 + .5*hb);
      float cov = smoothstep(w + aa, w - aa, abs(p.x - cx));
      if(cov > best.x) best = vec2(cov, t);
    }
  }
  return best;
}

/* flowers on stems: rgb + alpha */
vec4 flowers(vec2 p, float lean, float aa){
  const float SC = 6.5; vec2 id = floor(p*SC); vec4 r = vec4(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c = id + vec2(float(i), float(j)); float h = h21(c + 31.);
    if(h > .82) continue;
    vec2 ctr = (c + vec2(h21(c + 3.), h21(c + 8.))*.8 + .1)/SC;
    float R = .0100 + .0050*h21(c + 17.);
    vec2 dc = ctr - gM; float away = dc.x/(length(dc) + .08)*exp(-dot(dc,dc)*22.)*uM.z;
    float sw = sin(uT*1.5 + h*40.)*.0020 + lean*.010 + away*.010;
    vec2 fp = ctr + vec2(sw, 0.), base = ctr + vec2(0., -.034);                              // the stem is fixed at its foot, only the head sways
    vec2 pa = p - base, ba = fp - base; float hh = clamp(dot(pa,ba)/dot(ba,ba), 0., 1.);
    float stem = smoothstep(.0009 + aa, .0009 - aa, length(pa - ba*hh));
    vec3 pc = h < .30 ? vec3(.93,.36,.28) : h < .55 ? vec3(.97,.60,.20) : h < .72 ? vec3(.99,.80,.25) : vec3(.95,.45,.36);
    vec2 v = p - fp; float d = length(v), th = atan(v.y, v.x);
    float pr = R*(.66 + .34*cos(5.*th + h*6.));
    float pet = smoothstep(pr + aa, pr - aa, d), cen = smoothstep(R*.34 + aa, R*.34 - aa, d);
    vec3 fc = mix(pc, vec3(1.,.86,.35), cen);
    if(stem > r.a) r = vec4(.34,.52,.12, stem);
    if(pet > .01) r = vec4(fc, pet);
  }
  return r;
}

/* sprite lookup: P = x, y, side, rotation; returns premultiplied colour */
vec4 cat(sampler2D tx, vec4 P, vec2 q){
  vec2 d = rot(q - P.xy, -P.w)/P.z + .5;
  if(d.x < 0. || d.x > 1. || d.y < 0. || d.y > 1.) return vec4(0.);
  return texture(tx, d);
}
float shadowOf(sampler2D tx, vec4 P, vec2 q, float k){
  vec2 e = vec2(.003, .003)*k;
  return .25*(cat(tx,P,q + vec2(e.x,e.y)).a + cat(tx,P,q + vec2(-e.x,e.y)).a + cat(tx,P,q + vec2(e.x,-e.y)).a + cat(tx,P,q + vec2(-e.x,-e.y)).a);
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 p = (fc - .5*uRes)/uRes.y; float asp = uRes.x/uRes.y, aa = 1.3/uRes.y, t = uT;
  vec2 P2 = vec2(-W.y, W.x);
  vec2 cd = p - uM.xy; float cur = uM.z*exp(-dot(cd,cd)*16.);
  const float Z = 1.32;                                                 // camera pulled back: grass, flowers, shadows are Z times smaller on screen
  vec2 q = p*Z; float aq = aa*Z, asq = asp*Z; gM = uM.xy*Z;

  /* wind gusts: soft bands travelling with the wind */
  float gf = fbm(vec2(dot(p,W)*.85 - uWT*.55, dot(p,P2)*1.5 + 4.));
  float gs = clamp(smoothstep(.42,.78,gf)*(.35 + .65*uGust) + cur*uM.w*.8, 0., 1.);
  float lean = .10 + gs*.55;

  /* grass base: two close greens, soft mottling, diagonal leaf streaks */
  vec3 Lc = vec3(.60,.73,.17), Dc = vec3(.54,.67,.15);
  vec3 col = mix(Dc, Lc, smoothstep(.3,.7,fbm(q*2. + 7.)));
  vec2 rp = rot(q, .75);
  col += (vn(vec2(rp.x*60., rp.y*2.3)) - .5)*.022 + (vn(rp*vec2(16.,1.4)) - .5)*.035;
  col += vec3(.10,.115,.02)*gs*(.45 + .55*vn(vec2(dot(p,P2)*48., dot(p,W)*3. - uWT*3.2)));      // lighter sheen where the wind lays the grass over

  /* flecks, flowers, drifting petals */
  vec2 g1 = grass(q, 55., 1., .030, .0011, .30, lean, aq, 1), g2 = grass(q, 17., 11., .055, .0019, .30, lean, aq, 3);
  vec3 gcA = mix(vec3(.45,.60,.14), vec3(.82,.92,.46), smoothstep(.0,.9,g1.y)), gcB = mix(vec3(.40,.56,.12), vec3(.80,.91,.44), smoothstep(.0,.9,g2.y));
  col = mix(col, gcA, g1.x*.85); col = mix(col, gcB, g2.x*.95);
  float tipM = max(g1.x*smoothstep(.5,1.,g1.y), g2.x*smoothstep(.5,1.,g2.y));            // blade tips (they catch the moonlight at night)
  vec4 fl = flowers(q, lean, aq); col = mix(col, fl.rgb, fl.a);
  for(int i=0;i<12;i++){
    float h = h21(vec2(float(i), 5.));
    vec2 st = vec2(fract(h*7.13)*asq*1.5 - .75*asq, fract(h*3.71) - .5);
    float sp = .05 + .08*fract(h*11.3);
    vec2 pos = st + W*(mod(uWT*sp*1.4 + h*6., 2.6) - 1.0) + vec2(0., sin(uWT*2. + h*9.)*.03);
    vec2 d = rot(q - pos, uWT*1.3 + h*6.)*vec2(1., 1.9); float pe = smoothstep(.0045 + aq, .0045 - aq, length(d));
    col = mix(col, mix(vec3(1.,.93,.82), vec3(.98,.70,.72), step(.5, fract(h*5.))), pe*.9);
  }

  /* cloud shadows: flat patches, drifting very slowly; the left side (headline) is always shaded */
  vec2 sq = rot(q, .55)*vec2(.9,1.5) + vec2(-uWT*.03 - t*.004, 0.);
  float sn = fbm(sq*vec2(1.05,1.25) + vec2(3.,1.)) + (vn(q*8.) - .5)*.04 + .40*smoothstep(.10, -.40, p.x/asp);
  float se = .014 + .014*vn(q*2.5 + 9.);                              // penumbra width varies along the edge, like a real cloud shadow
  float sh = .6*smoothstep(.52 - se*2.2, .52 + se*.8, sn) + .4*smoothstep(.52 - se*.4, .52 + se*1.4, sn);       // wide soft edge + a slightly darker core
  col *= mix(vec3(1.), vec3(.66,.72,.83), sh);
  /* dark mode: a moonlit night. Moonlight reads as desaturated silver-blue with deep indigo (not black) shadows, a bright cool pool where the light lands,
     silvery rim light on blade tips and on the cats' right edges, a little low mist. Warm colours (fur, fireflies) stay the only warm things. */
  vec2 mp = p - vec2(asp*.27, .0); float pool = exp(-dot(mp,mp)*2.0);
  float Ly = dot(col, vec3(.30,.55,.15));
  vec3 nf = mix(vec3(Ly)*vec3(.55,.82,.98), col*vec3(.22,.44,.56), .45) + vec3(.008,.022,.040);
  nf = mix(nf, nf*vec3(.62,.70,.95) + vec3(.008,.014,.036), sh);
  nf *= .55 + 1.2*pool;
  nf += vec3(.09,.15,.21)*pool*(1. - sh)*(.5 + .5*fbm(q*3. + 2.));
  nf += vec3(.10,.16,.26)*smoothstep(.15, -.45, p.y)*fbm(q*vec2(1.1,2.4) + vec2(uWT*.05, 3.))*.22;
  nf += vec3(.22,.38,.52)*tipM*(1. - sh*.8)*(.25 + pool);
  col = mix(col, nf, uDusk);

  /* the cats: hard offset shadow, then the sprites */
  vec2 so = vec2(.020, .009);                                      // shadow falls to the left (light from the right)
  float s0 = shadowOf(uS0, uC0, p + so, 1.), s1 = shadowOf(uS1, uC1, p + so, 1.);
  col = mix(col, col*vec3(.30,.40,.24), clamp(max(s0, s1)*1.6, 0., 1.)*.92);
  vec3 ct = mix(vec3(1.), vec3(.80,.86,1.08), uDusk)*(1. + .25*uDusk*pool);               // moonlit fur
  vec4 c1 = cat(uS1, uC1, p); col = col*(1. - c1.a) + c1.rgb*ct;
  vec4 c0 = cat(uS0, uC0, p); col = col*(1. - c0.a) + c0.rgb*ct;
  if(uDusk > .01){ vec2 ld = vec2(.0040, .0016);                                           // rim light from the moon (right, slightly above)
    float r0 = c0.a*(1. - cat(uS0, uC0, p + ld).a), r1 = c1.a*(1. - cat(uS1, uC1, p + ld).a);
    col += vec3(.36,.58,.90)*clamp(max(r0, r1), 0., 1.)*.55*uDusk; }
  /* fireflies (night only): soft warm glow, they also light the grass a little */
  if(uDusk > .01){ for(int i=0;i<14;i++){ vec4 F = uF[i]; vec2 d = p - F.xy; float q2 = dot(d,d); if(q2 > .03) continue;
      float core = exp(-q2/(.0065*.0065)), halo = exp(-sqrt(q2)/.034)*.34;
      col += vec3(.80,1.,.34)*(core*1.5 + halo)*F.w*uDusk + vec3(.30,.45,.10)*exp(-q2*500.)*F.w*.10*uDusk; } }

  /* grade: soft vignette (deeper at night), dither */
  col *= mix(1., .82, uDusk*smoothstep(.5, 1.3, length(p*vec2(.8,1.))));
  col *= mix(.80, 1., smoothstep(1.4, .5, length(p*vec2(.75,1.))));
  col += (h21(fc) - .5)/255.;
  o = vec4(col, 1.);
}`;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog;
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.error('home-meadow shader error', e); const f = window.MedusaBG['home-hair']; return f ? f.start(cv, reduce) : () => {}; }
    gl.useProgram(prog);
    const U = {}; const u = (n) => (U[n] !== undefined ? U[n] : (U[n] = gl.getUniformLocation(prog, n)));

    /* ---------- cat drawing (Canvas2D, units: a cat is ~1 tall, y down, origin = middle of the cat) ---------- */
    const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const ell = (c, x, y, rx, ry, rot, fill) => { c.beginPath(); c.ellipse(x, y, Math.max(1e-4, rx), Math.max(1e-4, ry), rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); };
    const rr = (c, x, y, w, h, r, rot, fill) => { c.save(); c.translate(x, y); c.rotate(rot || 0); c.beginPath(); const a = -w / 2, b = -h / 2, e = w / 2, d = h / 2;
      c.moveTo(a + r, b); c.arcTo(e, b, e, d, r); c.arcTo(e, d, a, d, r); c.arcTo(a, d, a, b, r); c.arcTo(a, b, e, b, r); c.closePath(); c.fillStyle = fill; c.fill(); c.restore(); };
    const stroke = (c, x1, y1, x2, y2, w, col) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); };
    const tri = (c, a, b, d, fill, round) => { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fillStyle = fill; c.fill(); if (round) { c.lineJoin = 'round'; c.lineWidth = round; c.strokeStyle = fill; c.stroke(); } };
    const tailPts = (bx, by, th0, curl, len, wag, ph, n) => { const pts = []; let x = bx, y = by; const ds = len / n; for (let i = 0; i <= n; i++) { const s = i / n, th = th0 + curl * s + wag * Math.sin(ph - s * 2.6) * s; pts.push([x, y, th, s]); x += Math.cos(th) * ds; y += Math.sin(th) * ds; } return pts; };
    function drawTail(c, pts, r0, r1, col, rings, ringCol) {
      for (const q of pts) ell(c, q[0], q[1], r0 + (r1 - r0) * q[3], r0 + (r1 - r0) * q[3], 0, col);
      if (!rings) return;
      for (const s of rings) { const q = pts[Math.round(s * (pts.length - 1))], r = r0 + (r1 - r0) * q[3]; const nx = -Math.sin(q[2]), ny = Math.cos(q[2]);
        c.save(); c.beginPath(); for (const z of pts) { c.moveTo(z[0] + r0, z[1]); c.arc(z[0], z[1], r0 + (r1 - r0) * z[3], 0, TAU); } c.clip();
        stroke(c, q[0] - nx * r * 1.4, q[1] - ny * r * 1.4, q[0] + nx * r * 1.4, q[1] + ny * r * 1.4, r * .62, ringCol); c.restore(); }
    }
    function eye(c, x, y, st, kind) {
      const open = 1 - st.blink, o2 = Math.max(.09, open);
      if (st.happy > .2) { c.beginPath(); c.arc(x, y + .028, .05, Math.PI * 1.12, Math.PI * 1.88); c.lineWidth = .018; c.lineCap = 'round'; c.strokeStyle = kind === 'O' ? '#15110e' : '#f4f1e6'; c.stroke(); return; }
      if (kind === 'O') {
        ell(c, x, y, .077, .077 * o2, 0, '#fbe9c8');                                                  // thin cream ring
        ell(c, x + st.lx * .009, y + st.ly * .008, .069, .069 * o2, 0, '#15110e');                      // big dark pupil
        if (open > .5) { ell(c, x + st.lx * .009 - .02, y + st.ly * .008 - .022, .0155, .0155, 0, '#ffffff'); ell(c, x + st.lx * .009 + .022, y + st.ly * .008 + .02, .007, .007, 0, '#ffffff'); }
      } else {
        c.beginPath(); c.ellipse(x, y, .069, .069 * o2, 0, 0, TAU); c.fillStyle = '#08080a'; c.fill(); c.lineWidth = .0105; c.strokeStyle = '#f6f3e8'; c.stroke();
        if (open > .5) { ell(c, x + st.lx * .012 - .02, y + st.ly * .01 - .022, .0155, .0155, 0, '#f6f3e8'); ell(c, x + st.lx * .012 + .022, y + st.ly * .01 + .02, .007, .007, 0, '#f6f3e8'); }
      }
    }
    function earShape(c, tip, b1, b2, ang, fill, inner, fi) {
      const mx = (b1[0] + b2[0]) / 2, my = (b1[1] + b2[1]) / 2; c.save(); c.translate(mx, my); c.rotate(ang); c.translate(-mx, -my);
      tri(c, tip, b1, b2, fill, .02);
      if (inner) { const cx = (tip[0] + b1[0] + b2[0]) / 3, cy = (tip[1] + b1[1] + b2[1]) / 3, f = fi || .46; tri(c, [cx + (tip[0] - cx) * f * 1.15, cy + (tip[1] - cy) * f * 1.15], [cx + (b1[0] - cx) * f, cy + (b1[1] - cy) * f], [cx + (b2[0] - cx) * f, cy + (b2[1] - cy) * f], inner, .006); }
      c.restore();
    }
    function drawOrange(c, st) {                                                              // proportions from the character sheet: huge round head, small stubby body, short thick tail
      const O = '#f2a23c', D = '#d27a26', WH = '#f9d6ae';
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SPR, SPR); c.setTransform(K, 0, 0, K, SPR / 2, SPR / 2);
      drawTail(c, tailPts(-.15, .4, Math.PI - .3, 1.75, .38, st.wag, st.tph, 16), .052, .047, O, [.4, .75], D);
      ell(c, -.14, .47, .095, .08, 0, O); ell(c, .15, .47, .095, .08, 0, O);                          // hind feet
      c.save(); c.translate(0, .26); c.scale(1 + st.br * .5, 1 + st.br); rr(c, 0, 0, .52, .48, .21, 0, O);
      stroke(c, -.26, .08, -.16, .09, .032, D); stroke(c, -.27, .18, -.17, .19, .032, D);              // side stripes
      stroke(c, .26, .08, .16, .09, .032, D); stroke(c, .27, .18, .17, .19, .032, D);
      stroke(c, -.12, -.02, -.1, .08, .03, D); stroke(c, 0, -.02, 0, .08, .03, D); stroke(c, .12, -.02, .1, .08, .03, D); c.restore();
      rr(c, -.19, .3, .14, .2, .07, .05, O); rr(c, .19, .3, .14, .2, .07, -.05, O);                    // front paws
      stroke(c, -.25, .27, -.15, .28, .024, D); stroke(c, .25, .27, .15, .28, .024, D);
      c.save(); c.translate(0, -.12); c.rotate(st.hr); c.translate(st.lx * .016, st.ly * .011);        // ----- head (centre = middle of the face)
      c.save(); c.globalCompositeOperation = 'source-atop';                                        // the head rests on the belly and shades it
      rr(c, -.045, .12, .84, .6, .27, 0, 'rgba(150,64,0,.14)'); rr(c, -.035, .09, .78, .55, .25, 0, 'rgba(150,64,0,.26)'); c.restore();
      earShape(c, [-.29, -.35], [-.37, -.13], [-.14, -.25], -st.ear * 1.2, O, WH);
      earShape(c, [.29, -.35], [.37, -.13], [.14, -.25], st.ear * .6, O, WH);
      rr(c, 0, 0, .78, .55, .25, 0, O);
      stroke(c, -.11, -.26, -.1, -.16, .03, D); stroke(c, 0, -.27, 0, -.16, .03, D); stroke(c, .11, -.26, .1, -.16, .03, D);
      stroke(c, -.39, .01, -.28, .01, .028, D); stroke(c, -.385, .08, -.28, .08, .028, D); stroke(c, -.37, .15, -.28, .15, .026, D);
      stroke(c, .39, .01, .28, .01, .028, D); stroke(c, .385, .08, .28, .08, .028, D); stroke(c, .37, .15, .28, .15, .026, D);
      eye(c, -.17, .0, st, 'O'); eye(c, .17, .0, st, 'O');
      tri(c, [-.022, .068], [.022, .068], [0, .095], '#2a1a14', .012); stroke(c, 0, .095, 0, .115, .009, '#2a1a14');
      c.restore();
    }
    /* ---- Persian-style fur helpers: tufts grown outward from a shape, so the silhouette becomes fluffy ---- */
    const hr01 = (i, sd) => { const x = Math.sin(i * 12.9898 + sd * 78.233) * 43758.5453; return x - Math.floor(x); };
    function fluff(c, cx, cy, rx, ry, rot, n, len, col, sd, st, boost) {
      c.fillStyle = col; const cr = Math.cos(rot), sr = Math.sin(rot), w = TAU * (rx + ry) / 2 / n * .9;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), lx = rx * ca, ly = ry * sa;
        const bx = cx + lx * cr - ly * sr, by = cy + lx * sr + ly * cr;
        let nx = ca / rx, ny = sa / ry; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
        const wx = nx * cr - ny * sr, wy = nx * sr + ny * cr, tx = -wy, ty = wx;
        const L = len * (.4 + 1.2 * hr01(i, sd)) * (boost ? boost(a) : 1);
        const lean = (hr01(i, sd + 3) - .5) * .9 + Math.sin(st.tm * 2.1 + i * 1.7 + sd) * .2 * st.fw;
        const tipx = bx + (wx + tx * lean) * L, tipy = by + (wy + ty * lean) * L;
        const blx = bx - tx * w - wx * .03, bly = by - ty * w - wy * .03, brx = bx + tx * w - wx * .03, bry = by + ty * w - wy * .03, k = w * .12;   // fairly pointed, ragged tip like the sheet
        c.beginPath(); c.moveTo(blx, bly);
        c.bezierCurveTo(blx + wx * L * .6, bly + wy * L * .6, tipx - tx * k - wx * L * .25, tipy - ty * k - wy * L * .25, tipx - tx * k, tipy - ty * k);
        c.lineTo(tipx + tx * k, tipy + ty * k);
        c.bezierCurveTo(tipx + tx * k - wx * L * .25, tipy + ty * k - wy * L * .25, brx + wx * L * .6, bry + wy * L * .6, brx, bry);
        c.closePath(); c.fill();
      }
    }
    function tailFluff(c, pts, r0, r1, len, col, sd, st) {                                      // a bushy plume: tufts down both sides of the tail, swept toward the tip
      c.fillStyle = col;
      for (let i = 1; i < pts.length; i++) for (const side of [-1, 1]) {
        const q = pts[i], tx = Math.cos(q[2]), ty = Math.sin(q[2]), nx = -ty * side, ny = tx * side, r = r0 + (r1 - r0) * q[3];
        const bx = q[0] + nx * r * .75, by = q[1] + ny * r * .75, L = len * (.6 + .8 * hr01(i * 2 + (side > 0 ? 1 : 0), sd)) * (1 + .7 * q[3]);
        const sw = Math.sin(st.tm * 2.4 + i * .9 + side) * .25 * st.fw, dx = nx * .75 + tx * (.6 + sw), dy = ny * .75 + ty * (.6 + sw);
        c.beginPath(); c.moveTo(bx - tx * .06, by - ty * .06); c.bezierCurveTo(bx + nx * L * .6 - tx * .05, by + ny * L * .6 - ty * .05, bx + dx * L - tx * .02, by + dy * L - ty * .02, bx + dx * L, by + dy * L); c.bezierCurveTo(bx + dx * L + tx * .03, by + dy * L + ty * .03, bx + nx * L * .4 + tx * .06, by + ny * L * .4 + ty * .06, bx + tx * .06, by + ty * .06); c.closePath(); c.fill();
      }
      for (let i = 0; i < pts.length; i += 2) { const q = pts[i]; ell(c, q[0], q[1], r0 + (r1 - r0) * q[3] + .01, r0 + (r1 - r0) * q[3] + .01, 0, col); }
    }
    function furStrokes(c, items, col, w) {                                                       // thin lighter strands over what is already drawn
      c.save(); c.globalCompositeOperation = 'source-atop'; c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = col;
      for (const it of items) { c.beginPath(); c.moveTo(it[0], it[1]); c.quadraticCurveTo(it[2], it[3], it[4], it[5]); c.stroke(); }
      c.restore();
    }
    const strands = (n, sd, cx, cy, rx, ry, dirx, diry, len) => Array.from({ length: n }, (_, i) => {   // random strands inside an ellipse, flowing away from (dirx, diry)
      const a = hr01(i, sd) * TAU, r = Math.sqrt(hr01(i, sd + 1)), x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
      let fx = x - dirx, fy = y - diry; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl; const L = len * (.6 + .8 * hr01(i, sd + 2));
      return [x, y, x + fx * L * .5 - fy * L * .12, y + fy * L * .5 + fx * L * .12, x + fx * L, y + fy * L]; });
    const HEAD_FUR = strands(34, 11, 0, .04, .36, .24, 0, .06, .075), BODY_FUR = strands(24, 21, 0, .27, .26, .22, 0, .0, .08);
    function drawBlack(c, st) {                                                                   // a Persian: round flat face, big cheek ruff, chest mane, fluffy body, bushy plume tail, two small fangs
      const B = '#1f2229', H = '#2d313b', BIB = '#5a5566';
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SPR, SPR); c.setTransform(K, 0, 0, K, SPR / 2, SPR / 2);
      const tp = tailPts(-.2, .36, Math.PI - .08, 1.55, .5, st.wag, st.tph, 18);
      tailFluff(c, tp, .075, .062, .04, B, 1, st); drawTail(c, tp, .075, .062, B, null, null);
      fluff(c, -.15, .47, .1, .075, 0, 9, .03, B, 2, st); fluff(c, .15, .47, .1, .075, 0, 9, .03, B, 3, st);
      ell(c, -.15, .47, .1, .075, 0, B); ell(c, .15, .47, .1, .075, 0, B);
      c.save(); c.translate(0, .26); c.scale(1 + st.br * .5, 1 + st.br); fluff(c, 0, 0, .31, .27, 0, 18, .05, B, 4, st); rr(c, 0, 0, .6, .52, .25, 0, B); c.restore();
      fluff(c, -.2, .32, .08, .11, .05, 10, .03, B, 5, st); fluff(c, .2, .32, .08, .11, -.05, 10, .03, B, 6, st);
      rr(c, -.2, .32, .15, .2, .07, .05, B); rr(c, .2, .32, .15, .2, .07, -.05, B);
      fluff(c, 0, .1, .31, .15, 0, 16, .05, B, 7, st); ell(c, 0, .1, .3, .14, 0, B);               // chest mane
      c.save(); c.globalCompositeOperation = 'source-atop'; c.beginPath();                          // lighter grey-purple zig-zag bib on the chest (character sheet)
      const bz = [[-.19, .2], [.19, .2], [.18, .34], [.13, .31], [.1, .42], [.05, .37], [0, .49], [-.05, .37], [-.1, .42], [-.13, .31], [-.18, .34]];
      bz.forEach((q, n) => n ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = BIB; c.fill(); c.restore();
      furStrokes(c, BODY_FUR, 'rgba(150,162,185,.11)', .008);
      c.save(); c.translate(0, -.12); c.rotate(st.hr); c.translate(st.lx * .016, st.ly * .011);   // ----- head
      c.save(); c.globalCompositeOperation = 'source-atop';
      rr(c, -.045, .12, .86, .6, .28, 0, 'rgba(0,0,0,.22)'); rr(c, -.035, .09, .8, .55, .26, 0, 'rgba(0,0,0,.40)'); c.restore();
      fluff(c, 0, .05, .45, .3, 0, 22, .06, H, 8, st, (a) => 1 + .8 * Math.max(0, Math.sin(a)));  // ragged cheek ruff, longest under the chin
      rr(c, 0, .03, .88, .54, .27, 0, H);
      earShape(c, [-.31, -.42], [-.40, -.17], [-.15, -.26], -st.ear * 1.2, H, '#e9c9a0', .58);       // pointed ears, peach inside, on top of the fur
      earShape(c, [.31, -.42], [.40, -.17], [.15, -.26], st.ear * .6, H, '#e9c9a0', .58);
      furStrokes(c, HEAD_FUR, 'rgba(160,172,196,.12)', .0085);
      eye(c, -.17, .03, st, 'B'); eye(c, .17, .03, st, 'B');
      tri(c, [-.022, .085], [.022, .085], [0, .112], '#a3808c', .012); stroke(c, 0, .112, 0, .13, .009, '#5b606c');   // nose, dusty pink so it shows
      for (const sx of [-1, 1]) {                                                                   // two small upper fangs (canines) peeking out, no mouth line
        tri(c, [sx * .066 - .0085, .158], [sx * .066 + .0085, .158], [sx * .066, .18], '#fbf8ee', .005);
      }
      c.restore();
      c.save(); c.globalCompositeOperation = 'source-atop';                                         // a touch of lighter charcoal on top so the shapes read
      const g = c.createLinearGradient(-.2, -.5, .3, .5); g.addColorStop(0, 'rgba(70,70,82,.18)'); g.addColorStop(.55, 'rgba(70,70,82,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    }
    function mkCat(kind, x, y, rot, rate, amp) {
      const cvs = document.createElement('canvas'); cvs.width = cvs.height = SPR;
      return { kind, cv: cvs, c: cvs.getContext('2d'), tex: gl.createTexture(), x, y, rot, S: .34, rate, amp, tph: rnd(0, 6), wag: 0, blink: 0, blinkT: 0, nextBlink: rnd(1, 3.5), happy: 0, dir: 1, ear: 0, earT: 0, nextEar: rnd(3, 8), br: 0, lx: 0, ly: .2, hr: 0, bph: rnd(0, 6), look: 0 };
    }
    const cats = [mkCat('O', 0, 0, .3, 2.0, .38), mkCat('B', 0, 0, .27, 1.55, .26)];
    cats.forEach((k) => { gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SPR, SPR, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); });

    /* ---------- state ---------- */
    let W = 0, H = 0, asp = 1, clock = 0, windT = 0, gust = .3, gustTarget = .3, nextGust = 2.5;
    const ptr = { x: 0, y: 0, in: false, px: 0, py: 0, sp: 0 };
    const NFF = 14, FF = new Float32Array(NFF * 4);                              // fireflies (dark mode only)
    const flies = Array.from({ length: NFF }, () => ({ x: 0, y: 0, vx: 0, vy: 0, th: rnd(0, 6.283), ph: rnd(0, 6.283), per: rnd(2.6, 5.2), sd: Math.random(), fl: 0 }));
    const placeFlies = () => flies.forEach((f) => { f.x = (Math.random() < .7 ? rnd(-.1, .5) : rnd(-.5, -.1)) * asp; f.y = rnd(-.4, .38); });
    function updFlies(dt) {
      const hx = asp * .5 + .03;
      for (const f of flies) {
        f.th += (Math.sin(clock * .4 + f.sd * 30) + .6 * Math.sin(clock * .9 + f.sd * 12)) * dt * 1.2;
        let tx = Math.cos(f.th) * .035, ty = Math.sin(f.th) * .02 + Math.sin(clock * 1.1 + f.sd * 20) * .008;
        if (f.x < -hx) tx += .04; else if (f.x > hx) tx -= .04; if (f.y < -.42) ty += .04; else if (f.y > .4) ty -= .04;
        if (ptr.in) { const dx = f.x - ptr.x, dy = f.y - ptr.y, d = Math.hypot(dx, dy); if (d < .22 && d > 1e-4) { const k = 1 - d / .22; tx += dx / d * k * k * .12; ty += dy / d * k * k * .12; } }
        const a = Math.min(1, dt * 1.6); f.vx += (tx - f.vx) * a; f.vy += (ty - f.vy) * a; f.x += f.vx * dt; f.y += f.vy * dt;
        f.ph += dt * 6.283 / f.per;
      }
      flies.forEach((f, i) => { const b = Math.max(0, Math.sin(f.ph)); FF.set([f.x, f.y, 0, .16 + .84 * b * b], i * 4); });
    }
    let ux = 0, uy = 0, uz = 0, uw = 0;
    function layout() {
      const wide = asp >= 1.3;
      const S = wide ? .27 : clamp(asp * .26, .12, .19);
      if (wide) { cats[0].x = asp * .19; cats[0].y = -.13; cats[1].x = asp * .345; cats[1].y = .17; }
      else if (asp < .9) { cats[0].x = -asp * .08; cats[0].y = -.36; cats[1].x = asp * .3; cats[1].y = -.27; }          // phones: tucked in the corner under the buttons
      else { cats[0].x = asp * .2; cats[0].y = -.3; cats[1].x = asp * .36; cats[1].y = -.02; }
      cats[1].x = Math.min(cats[1].x, asp / 2 - .55 * S - .015);                                  // keep the whole black cat (legs/tail) on screen at any window shape
      cats[1].y = Math.max(cats[1].y, -.5 + .6 * S + .05);
      cats.forEach((k) => { k.S = S; });
    }
    function build() {
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; asp = W / H;
      const px = W * H * dpr * dpr, k = px > 1.7e6 ? Math.sqrt(1.7e6 / px) : 1;
      cv.width = Math.max(2, Math.round(W * dpr * k)); cv.height = Math.max(2, Math.round(H * dpr * k));
      gl.viewport(0, 0, cv.width, cv.height); layout(); placeFlies();
    }

    function updateCat(k, dt) {
      k.nextBlink -= dt; if (k.nextBlink < 0) { k.blinkT = .2; k.nextBlink = Math.random() < .2 ? .4 : rnd(2.4, 6); }
      k.blink = k.blinkT > 0 ? Math.sin(Math.PI * (1 - k.blinkT / .2)) : 0; k.blinkT = Math.max(0, k.blinkT - dt);
      k.nextEar -= dt; if (k.nextEar < 0) { k.earT = .35; k.nextEar = rnd(4, 10); }
      k.ear = k.earT > 0 ? Math.sin(Math.PI * (1 - k.earT / .35)) * .32 : 0; k.earT = Math.max(0, k.earT - dt);
      k.happy = Math.max(0, k.happy - dt * .55);
      k.tph += dt * k.rate * (1 + k.happy * 2.2 + gust * .5);
      k.wag = k.amp * (1 + k.happy * .9) * (.75 + .25 * Math.sin(clock * .7 + k.bph));
      k.br = Math.sin(clock * 1.7 + k.bph) * .012;
      k.tm = clock; k.fw = .4 + gust;                                                    // fur sways a little, more in a gust
      // gaze: the cursor, when it is near enough; otherwise a lazy look about
      const dx = ptr.x - k.x, dy = ptr.y - k.y, d = Math.hypot(dx, dy), near = ptr.in ? sstep(1.1, .35, d) : 0;
      const c = Math.cos(k.rot), s = Math.sin(k.rot), lx = (c * dx + s * dy), ly = (-s * dx + c * dy);   // cursor in the cat's frame (y up)
      const lenv = Math.hypot(lx, ly) || 1;
      const tx = near * (lx / lenv) + (1 - near) * Math.sin(clock * .3 + k.bph) * .45, ty = near * (-ly / lenv) + (1 - near) * (.25 + Math.sin(clock * .23 + k.bph * 2) * .25);
      const a = Math.min(1, dt * 7); k.lx += (clamp(tx, -1, 1) - k.lx) * a; k.ly += (clamp(ty, -1, 1) - k.ly) * a;
      k.hr = clamp(k.lx, -1, 1) * .16 * (near * .8 + .2);
    }
    function simulate(dt) {
      clock += dt; nextGust -= dt;
      if (nextGust < 0) { gustTarget = 1; nextGust = rnd(6, 11); setTimeout(() => { gustTarget = .25; }, rnd(2600, 4200)); }
      gust += (gustTarget - gust) * Math.min(1, dt * (gustTarget > gust ? 1.4 : .6));
      windT += dt * (.35 + .9 * gust);
      cats.forEach((k) => updateCat(k, dt)); if (DARK) updFlies(dt);
    }
    function paintCats() {
      cats.forEach((k) => {
        (k.kind === 'O' ? drawOrange : drawBlack)(k.c, k);
        gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k.cv);
      });
    }

    /* ---------- input ---------- */
    const toScene = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / r.height, -(e.clientY - r.top - r.height / 2) / r.height, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
    const onMove = (e) => { const [x, y, inside] = toScene(e); ptr.in = inside; if (inside) { ptr.x = x; ptr.y = y; } };
    const onDown = (e) => { const [x, y, inside] = toScene(e); if (!inside || (e.target.closest && e.target.closest('a,button'))) return;
      cats.forEach((k) => { if (Math.hypot(x - k.x, y - k.y) < k.S * 1.1) { k.happy = 1; k.blinkT = 0; } else k.happy = Math.max(k.happy, .25); }); gustTarget = 1; nextGust = rnd(6, 11); setTimeout(() => { gustTarget = .25; }, 2000); };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });

    const draw = () => {
      paintCats();
      gl.uniform2f(u('uRes'), cv.width, cv.height); gl.uniform1f(u('uT'), clock); gl.uniform1f(u('uWT'), windT); gl.uniform1f(u('uGust'), gust); gl.uniform1f(u('uDusk'), DARK ? 1 : 0); if (DARK) gl.uniform4fv(u('uF'), FF);
      gl.uniform4f(u('uM'), ux, uy, uz, uw);
      cats.forEach((k, i) => { gl.uniform4f(u('uC' + i), k.x, k.y, QUAD * k.S, k.rot);
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.uniform1i(u('uS' + i), i); });
      gl.activeTexture(gl.TEXTURE0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    build(); for (let i = 0; i < 20; i++) simulate(.05);
    let raf = 0, last = performance.now(), visible = true, alive = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .05); last = now;
      const k = Math.min(1, dt * 8);
      if (ptr.in) { ux += (ptr.x - ux) * k; uy += (ptr.y - uy) * k; }
      uz += ((ptr.in ? 1 : 0) - uz) * Math.min(1, dt * 3);
      const sp = Math.hypot(ptr.x - ptr.px, ptr.y - ptr.py) / Math.max(dt, 1e-3); ptr.px = ptr.x; ptr.py = ptr.y;
      uw += (Math.min(1, ptr.in ? sp * .3 : 0) - uw) * Math.min(1, dt * 2.5);
      simulate(dt); draw();
    }
    if (reduce) { simulate(.016); draw(); } else raf = requestAnimationFrame(frame);
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduce) draw(); }, 180); };
    addEventListener('resize', onResize);
    window.__cats = cats;                                                      // debug hook
    return () => {
      alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt);
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('resize', onResize);
      cats.forEach((k) => gl.deleteTexture(k.tex));
      const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    };
  }
};

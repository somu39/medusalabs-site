/* BACKGROUND: "Event Horizon"  (Tools page; sci-fi, WebGL2 fragment shader, reacts to the mouse)
   "Event Horizon" v2: a physically based, ray-traced Schwarzschild black hole. Every pixel shoots a light ray BACKWARDS through curved space
   (null geodesic, integrated numerically: acceleration = -1.5 * h^2 * r / |r|^5 in units of the Schwarzschild radius). The ray either falls in
   (the black shadow, ~2.6 Rs), escapes to the starfield (so stars are bent into an Einstein ring), or crosses the thin accretion disk in the equatorial plane.
   Because a ray can cross the disk several times, you see the famous Interstellar picture: the disk's far side lensed up over the top and under the bottom,
   plus a thin bright photon ring at the shadow's edge.
   DISK PHYSICS: Keplerian orbit speed beta = sqrt(0.5/(r-1)); relativistic Doppler beaming g = 1/(gamma*(1 - beta cos)) times gravitational redshift sqrt(1-1/r);
   observed temperature = T * g (so the side moving toward you is brighter and whiter, the receding side dimmer and redder); brightness ~ g^3 * T^3.5;
   colour from a blackbody curve; turbulence streaks rotate differentially (inner gas faster). Inner edge = ISCO (3 Rs).
   MOUSE: the cursor orbits the camera around the black hole: left/right swings the viewing angle, up/down tilts from edge-on to a more face-on disk, and
   the whole starfield moves with it. Hold still and the disk "feeds" (brighter, faster). Click (and fast moves) = an outward flare ring across the disk.
   Runs on its own canvas (inserted next to #bg), so you can switch between WebGL and 2D backgrounds with the switcher without a reload.
   Pauses off screen / hidden tab; render scale drops automatically if frames run slow; prefers-reduced-motion = one still frame; falls back to Node Network without WebGL2.
   Select it with ?bg=tool-lens */
(window.MedusaBG = window.MedusaBG || {})['tool-lens'] = {
  label: 'Event Horizon',
  start(cv, reduce, api) {
    const T = window.MedusaTheme || { light: false, bg: '#07070a' };
    const LIGHT = !!T.light, host = cv.parentElement;
    const cvs = document.createElement('canvas'); cvs.setAttribute('aria-hidden', 'true');
    cvs.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1'; cv.style.display = 'none'; host.insertBefore(cvs, cv.nextSibling);
    const fallback = () => { cvs.remove(); cv.style.display = ''; const f = window.MedusaBG['node-network']; return f ? f.start(cv, reduce, api) : () => {}; };
    const gl = cvs.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return fallback();
    const VS = '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }';
    const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT; uniform vec2 uM; uniform float uMass; uniform vec2 uLook; uniform vec4 uHit[8];
uniform float uLight; uniform vec3 uBg; uniform float uWide;
out vec4 o;

float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*noise(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
vec3 bb(float T){
  T = clamp(T, 1000., 14000.)/100.;
  float r = T <= 66. ? 1. : clamp(1.292936*pow(T-60., -.1332047), 0., 1.);
  float g = T <= 66. ? clamp(.3900816*log(T) - .6318414, 0., 1.) : clamp(1.129891*pow(T-60., -.0755148), 0., 1.);
  float b = T >= 66. ? 1. : (T <= 19. ? 0. : clamp(.5432068*log(T-10.) - 1.19625, 0., 1.));
  return vec3(r, g, b);
}
vec3 starfield(vec3 d){
  vec3 c = vec3(0.);
  for (int l = 0; l < 3; l++) {
    float fl = float(l), sc = 36. + fl*34.;
    vec3 p = d*sc, id = floor(p), f = p - id;
    if (hash31(id + fl*13.7) < .62) continue;
    vec3 sp = vec3(hash31(id+1.3), hash31(id+7.1), hash31(id+3.9));
    float dd = length(f - sp), sz = mix(.1, .045, fl/2.);
    float br = smoothstep(sz, 0., dd) * (.35 + 2.2*pow(hash31(id+9.), 5.));
    c += br * mix(vec3(.7,.82,1.), vec3(1.,.8,.62), hash31(id+5.5));
  }
  vec3 ax = normalize(vec3(.35,.9,.25));
  float band = exp(-pow(dot(d, ax)/.2, 2.)), n = fbm(d.xz*5. + d.y*3.);
  c += (vec3(.55,.42,.36)*(.2 + 1.1*n) + vec3(.12,.18,.36))*band*.16;
  return c;
}
void main(){
  vec2 fc = gl_FragCoord.xy, uv = (fc - .5*uRes)/uRes.y;
  float asp = uRes.x/uRes.y;
  vec2 ctr = uWide > .5 ? vec2(.20*asp, 0.) : vec2(0., -.2);
  vec2 p = uv - ctr;

  /* camera orbiting the hole (distances in Schwarzschild radii) */
  float el = .06 + .30*(.5 + .5*uLook.y) + .025*sin(uT*.31);
  float az = -uLook.x*.65 + .16*sin(uT*.17);
  const float D = 38., RIN = 3., ROUT = 8., RESC = 42.;
  vec3 cam = D*vec3(sin(az)*cos(el), sin(el), cos(az)*cos(el));
  vec3 fwd = -normalize(cam), rgt = normalize(cross(fwd, vec3(0.,1.,0.))), upv = cross(rgt, fwd);
  vec3 vel = normalize(fwd*1.6 + rgt*p.x + upv*p.y), pos = cam;
  vec3 hh = cross(pos, vel); float h2 = dot(hh, hh);

  vec3 col = vec3(0.); float tr = 1.; int state = 0;
  float spin = 1. + .8*uMass;
  for (int i = 0; i < 230; i++) {
    float r = length(pos);
    if (r < 1.) { state = 2; break; }
    if (r > RESC && dot(pos, vel) > 0.) { state = 1; break; }
    float dt = clamp(.1*(r - 1.), .025, 2.4);
    vel += -1.5*h2*pos/(r*r*r*r*r) * dt;
    vec3 np = pos + vel*dt;
    if (pos.y*np.y < 0.) {
      float tt = pos.y/(pos.y - np.y); vec3 hp = mix(pos, np, tt); float rr = length(hp.xz);
      if (rr > RIN*.9 && rr < ROUT*1.05) {
        float T = pow(RIN/max(rr, RIN*.9), .75);
        float eIn = smoothstep(RIN*.9, RIN*1.12, rr), eOut = 1. - smoothstep(ROUT*.65, ROUT*1.04, rr);
        vec3 tang = normalize(vec3(-hp.z, 0., hp.x));
        float beta = sqrt(.5/(rr - 1.)), gam = inversesqrt(1. - beta*beta);
        float dop = 1./(gam*(1. - beta*dot(tang, -normalize(vel))));
        float g = dop*sqrt(max(1. - 1./rr, .05));
        float phi = atan(hp.z, hp.x) - uT*.55*spin*pow(rr, -1.5)*3.;
        float n1 = fbm(vec2(phi*2.2, rr*3.4)), n2 = fbm(vec2(phi*8., rr*15.) + 4.);
        float tex = .35 + .85*n1 + .5*n2;
        float emis = pow(T, 3.5)*tex*eIn*eOut;
        float fl = 0.;
        for (int k = 0; k < 8; k++) { vec4 h = uHit[k]; float age = uT - h.z; if (age > 0. && age < 5.) fl += h.w*exp(-pow((rr - (RIN + age*2.2))/.55, 2.))*exp(-age*.7); }
        vec3 bc = bb(5000.*T*mix(1., g, .8));
        col += tr*bc*emis*pow(g, 3.)*3.4*(1. + .35*uMass)*(1. + 1.6*fl);
        tr *= 1. - .9*eIn*eOut*clamp(tex*1.2, 0., 1.);
        if (tr < .02) { state = 3; break; }
      }
    }
    pos = np;
  }
  vec3 stars = vec3(0.); if (state == 1) stars = starfield(normalize(vel))*1.15;
  float rc = length(p);
  float lm = uWide > .5 ? mix(.55, 1., smoothstep(-.5*asp, .12*asp, uv.x)) : .7;
  vec3 res;
  if (uLight > .5) {
    /* light theme: ink on paper. horizon = solid dark, disk = glowing orange ink, stars = dark specks */
    float lum = dot(col, vec3(.3, .5, .2));
    float cov = (1. - tr)*clamp(.5 + lum*1.1, 0., 1.)*smoothstep(.1, .4, lum);
    vec3 inkc = mix(vec3(.30, .07, .02), vec3(.98, .50, .08), smoothstep(0., .9, lum));
    vec3 base = uBg - dot(stars, vec3(.33))*vec3(.6, .6, .5);
    if (state == 2) base = vec3(.06, .05, .08);
    else if (state == 0) base = mix(base, vec3(.25, .12, .05), .6);
    res = mix(base, inkc, cov);
    res = mix(uBg, res, state == 2 ? 1. : lm);
  } else {
    col += tr*stars;
    if (state == 0) col += tr*vec3(1., .78, .5)*.22;
    col += vec3(1., .55, .25)*.045*exp(-rc*5.5)*(.5 + uMass);
    col *= lm * (1. - .25*dot(uv*.8, uv*.8));
    res = 1. - exp(-col*1.35);
  }
  res += (hash21(fc + fract(uT)*100.) - .5)/200.;
  o = vec4(clamp(res, 0., 1.), 1.);
}

`;
    let prog;
    try {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.error('tool-lens shader error', e); return fallback(); }
    gl.useProgram(prog);
    const U = {}; const loc = (n) => (n in U ? U[n] : (U[n] = gl.getUniformLocation(prog, n)));
    const bgc = [1, 3, 5].map((i) => parseInt((T.bg && T.bg.length === 7 ? T.bg : '#07070a').slice(i, i + 2), 16) / 255);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);

    let W = 1, H = 1, scale = Math.min(window.devicePixelRatio || 1, 1) * .75, t = 0, mass = 0;
    const hits = new Float32Array(32); for (let i = 0; i < 8; i++) hits[i * 4 + 2] = -100;
    let hi = 0; const addHit = (x, y, amp) => { hits[hi * 4] = x; hits[hi * 4 + 1] = y; hits[hi * 4 + 2] = t; hits[hi * 4 + 3] = amp; hi = (hi + 1) % 8; };
    const m = { x: .3, y: 0 }, ptr = { in: false, x: 0, y: 0, have: false, vx: 0, vy: 0 }, look = { x: 0, y: 0 }, ev = { last: -9, dwell: 0 };
    const asp = () => W / H;
    const idle = (tt) => [0, 0];
    const toP = (x, y) => [(x - W / 2) / H, -(y - H / 2) / H];
    const size = () => {
      const r = cvs.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      cvs.width = Math.max(1, Math.round(W * scale)); cvs.height = Math.max(1, Math.round(H * scale)); gl.viewport(0, 0, cvs.width, cvs.height);
      if (reduce) draw();
    };
    const draw = () => {
      gl.useProgram(prog);
      gl.uniform2f(loc('uRes'), cvs.width, cvs.height); gl.uniform1f(loc('uT'), t); gl.uniform2f(loc('uM'), m.x, m.y); gl.uniform1f(loc('uMass'), mass);
      gl.uniform2f(loc('uLook'), look.x, look.y); gl.uniform4fv(loc('uHit'), hits); gl.uniform1f(loc('uLight'), LIGHT ? 1 : 0); gl.uniform3f(loc('uBg'), bgc[0], bgc[1], bgc[2]); gl.uniform1f(loc('uWide'), W > 820 ? 1 : 0);
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const onMove = (e) => {
      const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ptr.in = x >= 0 && y >= 0 && x <= r.width && y <= r.height; if (!ptr.in) return; ptr.x = x; ptr.y = y; ptr.have = true;
    };
    const onLeave = () => { ptr.in = false; };
    const onClick = (e) => {
      if (e.target && e.target.closest && e.target.closest('a,button,input,select')) return;
      const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      const p = toP(x, y); addHit(p[0], p[1], 1); ev.dwell = 0;
    };
    const step = (dt) => {
      t += dt;
      let tx, ty;
      if (ptr.in) { const p = toP(ptr.x, ptr.y); tx = p[0]; ty = p[1]; } else { const p = idle(t); tx = p[0]; ty = p[1]; }
      const k = 1 - Math.exp(-dt * (ptr.in ? 9 : 1.6)), ox = m.x, oy = m.y; m.x += (tx - m.x) * k; m.y += (ty - m.y) * k;
      const sp = Math.hypot(m.x - ox, m.y - oy) / Math.max(dt, 1e-3);
      ev.dwell = sp < .12 && ptr.in ? Math.min(1, ev.dwell + dt * .35) : Math.max(0, ev.dwell - dt * (ptr.in ? 1.6 : .5));
      mass += ((ptr.in ? .15 + .85 * ev.dwell : .35) - mass) * Math.min(1, dt * 3);
      if (ptr.in && sp > .55 && t - ev.last > .13) { ev.last = t; addHit(m.x, m.y, clamp(sp * .22, .12, .42)); }
      const lx = ptr.in ? clamp((ptr.x - W / 2) / (W / 2), -1, 1) : 0, ly = ptr.in ? clamp(-(ptr.y - H / 2) / (H / 2), -1, 1) : 0;
      look.x += (lx - look.x) * Math.min(1, dt * 2.5); look.y += (ly - look.y) * Math.min(1, dt * 2.5);
    };
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    size();
    let raf = 0, vis = true, rt = 0, last = performance.now(), io = null, slow = 0, n = 0;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 160); };
    addEventListener('resize', onResize);
    const cleanup = () => { cancelAnimationFrame(raf); clearTimeout(rt); if (io) io.disconnect(); removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); host.removeEventListener('click', onClick); try { const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch (e) {} cvs.remove(); cv.style.display = ''; };
    if (reduce) { t = 6; mass = .5; draw(); return cleanup; }
    addEventListener('pointermove', onMove, { passive: true }); host.addEventListener('pointerleave', onLeave); host.addEventListener('click', onClick);
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(([en]) => { vis = en.isIntersecting; }); io.observe(cvs); }
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (!vis || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .05); last = now; step(dt); draw();
      if (++n > 40 && n <= 100) { slow += dt; if (n === 100) { if (slow / 60 > .026 && scale > .4) { scale = Math.max(.4, scale * .75); size(); } n = 0; slow = 0; } }
    };
    raf = requestAnimationFrame(loop);
    return cleanup;
  }
};

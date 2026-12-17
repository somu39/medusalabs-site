/* Home hero background: "Ink Flow"  (FX: a real fluid simulation)
   GPU "Stable Fluids" (Jos Stam): velocity advection, vorticity confinement, pressure solve, divergence-free projection.
   Your cursor stirs the fluid and injects brand-coloured pigment; three invisible currents keep it alive when you are idle.
   Click to drop a burst. Light look = ink on paper, dark look = glowing dye. Needs WebGL2, falls back to "Hair Groom". */
(window.MedusaBG = window.MedusaBG || {})['home-ink'] = {
  label: 'Ink Flow',
  start(cv, reduce) {
    const T = window.MedusaTheme || { light: true, bg: '#fbf7f1' };
    const LIGHT = !!T.light;
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe || !probe.getExtension('EXT_color_buffer_float')) {
      const f = window.MedusaBG['home-hair'];
      return f ? f.start(cv, reduce) : () => {};
    }
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    gl.getExtension('EXT_color_buffer_float');
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const BG = hex(T.bg || '#fbf7f1');
    const PAL = (T.grad || ['#ff8a2a', '#f0457f', '#7a5cf0']).map(hex);
    const PAL5 = ['#f2b52e', '#f0457f', '#7a5cf0', '#22b8c9', '#5fa8ff', '#ff7a45'].map(hex);   // golden paint, rose, violet, teal, sky blue, coral
    const pal = (u) => { const n = PAL5.length; u = ((u % 1) + 1) % 1 * n; const i = Math.floor(u), f = u - i, a = PAL5[i % n], b = PAL5[(i + 1) % n]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); };

    const goldW = (u) => { const f = ((u % 1) + 1) % 1, d = Math.min(f, 1 - f) * PAL5.length; return Math.max(0, 1 - d * 2.4); };
    const GOLD = () => pal(0);

    /* ---------- shaders ---------- */
    const VS = `#version 300 es
precision highp float; out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv = p; gl_Position = vec4(p*2.-1., 0., 1.); }`;
    const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o;\n';
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const vs = sh(gl.VERTEX_SHADER, VS);
    const prog = (fs) => { const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + fs)); gl.linkProgram(p); p.u = {}; return p; };
    const U = (p, n) => (p.u[n] !== undefined ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)));
    const P = {
      advect: prog('uniform sampler2D uVel,uSrc; uniform vec2 tx; uniform float dt,dis; void main(){ vec2 c = vUv - dt*texture(uVel,vUv).xy*tx; o = texture(uSrc,c)/(1.+dis*dt); }'),
      div: prog(`uniform sampler2D uVel; uniform vec2 tx; void main(){
        vec2 L=vUv-vec2(tx.x,0.),R=vUv+vec2(tx.x,0.),T=vUv+vec2(0.,tx.y),B=vUv-vec2(0.,tx.y);
        float l=texture(uVel,L).x,r=texture(uVel,R).x,t=texture(uVel,T).y,b=texture(uVel,B).y; vec2 c=texture(uVel,vUv).xy;
        if(L.x<0.)l=-c.x; if(R.x>1.)r=-c.x; if(T.y>1.)t=-c.y; if(B.y<0.)b=-c.y; o=vec4(.5*(r-l+t-b),0.,0.,1.); }`),
      curl: prog(`uniform sampler2D uVel; uniform vec2 tx; void main(){
        float l=texture(uVel,vUv-vec2(tx.x,0.)).y,r=texture(uVel,vUv+vec2(tx.x,0.)).y,t=texture(uVel,vUv+vec2(0.,tx.y)).x,b=texture(uVel,vUv-vec2(0.,tx.y)).x;
        o=vec4(.5*(r-l-t+b),0.,0.,1.); }`),
      vort: prog(`uniform sampler2D uVel,uCurl; uniform vec2 tx; uniform float curl,dt; void main(){
        float l=texture(uCurl,vUv-vec2(tx.x,0.)).x,r=texture(uCurl,vUv+vec2(tx.x,0.)).x,t=texture(uCurl,vUv+vec2(0.,tx.y)).x,b=texture(uCurl,vUv-vec2(0.,tx.y)).x,c=texture(uCurl,vUv).x;
        vec2 f=.5*vec2(abs(t)-abs(b),abs(r)-abs(l)); f/=length(f)+1e-4; f*=curl*c; f.y*=-1.;
        vec2 v=clamp(texture(uVel,vUv).xy+f*dt,-1000.,1000.); o=vec4(v,0.,1.); }`),
      pres: prog(`uniform sampler2D uP,uDiv; uniform vec2 tx; void main(){
        float l=texture(uP,vUv-vec2(tx.x,0.)).x,r=texture(uP,vUv+vec2(tx.x,0.)).x,t=texture(uP,vUv+vec2(0.,tx.y)).x,b=texture(uP,vUv-vec2(0.,tx.y)).x;
        o=vec4((l+r+t+b-texture(uDiv,vUv).x)*.25,0.,0.,1.); }`),
      grad: prog(`uniform sampler2D uP,uVel; uniform vec2 tx; void main(){
        float l=texture(uP,vUv-vec2(tx.x,0.)).x,r=texture(uP,vUv+vec2(tx.x,0.)).x,t=texture(uP,vUv+vec2(0.,tx.y)).x,b=texture(uP,vUv-vec2(0.,tx.y)).x;
        o=vec4(texture(uVel,vUv).xy-vec2(r-l,t-b),0.,1.); }`),
      clear: prog('uniform sampler2D uTex; uniform float v; void main(){ o = v*texture(uTex,vUv); }'),
      splat: prog(`uniform sampler2D uTex; uniform float aspect,rad,ga; uniform vec3 col; uniform vec2 pt; void main(){
        vec2 p=vUv-pt; p.x*=aspect; float e=exp(-dot(p,p)/rad); vec4 t=texture(uTex,vUv); o=vec4(t.rgb+e*col,t.a+e*ga); }`),
      show: prog(`uniform sampler2D uDye; uniform vec2 tx; uniform vec3 bg; uniform float light,aspect,time; uniform vec2 res;
        float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float h(vec2 uv){ return dot(texture(uDye,uv).rgb,vec3(.34)); }
        void main(){
          vec3 d=texture(uDye,vUv).rgb; float dens=max(d.r,max(d.g,d.b));
          float dx=h(vUv+vec2(tx.x,0.))-h(vUv-vec2(tx.x,0.)), dy=h(vUv+vec2(0.,tx.y))-h(vUv-vec2(0.,tx.y));
          vec3 n=normalize(vec3(-dx*3.6,-dy*3.6,.16)); vec3 L=normalize(vec3(-.45,.55,.7));
          float diff=clamp(dot(n,L),0.,1.), spec=pow(clamp(dot(reflect(-L,n),vec3(0.,0.,1.)),0.,1.),22.);
          float zone=aspect>1.15?mix(.58,1.,smoothstep(.12,.62,vUv.x)):.8;           /* keep the headline area calmer */
          vec3 c;
          if(light>.5){
            float a=(1.-exp(-dens*2.5))*.86*zone; vec3 pig=d/max(dens,1e-3);
            pig=pig*(.74+.4*diff)+spec*.28*dens; c=mix(bg,pig,a);
          } else {
            c=bg+d*(.7+.8*diff)*mix(.6,1.,zone)+spec*dens*.55; c=c/(1.+c*.18);
          }
          /* glitter paint: gold metallic paint (its amount rides in the dye's alpha, so it flows with the liquid)
             with soft flakes that catch a slowly moving light and twinkle one by one */
          float ga=clamp(texture(uDye,vUv).a,0.,1.5); float gz=smoothstep(.08,1.,ga)*zone;
          vec3 Lg=normalize(vec3(.55*sin(time*.2+vUv.x*2.4), .55*cos(time*.15+vUv.y*2.1), .75)); vec3 Hg=normalize(Lg+vec3(0.,0.,1.));
          vec2 g1=floor(vUv*res/2.2); float r1=hs(g1), r2=hs(g1+3.1), r3=hs(g1+8.7);
          vec3 nf=normalize(n+vec3((vec2(r1,r2)-.5)*1.0,0.));
          float tw=.5+.5*sin(time*(.35+r3*.9)+r1*31.);
          float fl=pow(max(dot(nf,Hg),0.),44.)*tw;
          if(light>.5){
            c=mix(c,vec3(.93,.68,.2)*(.8+.3*diff)+vec3(.16)*spec,gz*.5);
            c=mix(c,vec3(1.,.9,.6),clamp(fl*gz*1.4,0.,1.)*.85);
          } else {
            c=mix(c,vec3(1.,.78,.36)*(.25+.4*diff),gz*.28);
            c+=fl*gz*vec3(1.,.86,.5)*.4;
          }
          o=vec4(c,1.); }`),
    };

    /* ---------- render targets ---------- */
    const mk = (w, h, filter) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f, w, h, tx: [1 / w, 1 / h], bind(i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); return i; } };
    };
    let a2, b2;
    let vel, dye, prs, dv, cu, W, H;
    const pair = (w, h, filter) => { const o = { r: mk(w, h, filter), w: mk(w, h, filter), swap() { const x = this.r; this.r = this.w; this.w = x; } }; return o; };
    const size = (res) => { const asp = Math.max(cv.clientWidth, 2) / Math.max(cv.clientHeight, 2); return asp >= 1 ? [Math.round(res * asp), res] : [res, Math.round(res / asp)]; };
    function build() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.max(2, Math.round(cv.clientWidth * dpr)); cv.height = Math.max(2, Math.round(cv.clientHeight * dpr));
      const [sw, sh2] = size(128), [dw, dh] = size(560);
      vel = pair(sw, sh2, gl.LINEAR); dye = pair(dw, dh, gl.LINEAR);
      prs = pair(sw, sh2, gl.NEAREST); dv = mk(sw, sh2, gl.NEAREST); cu = mk(sw, sh2, gl.NEAREST);
      W = cv.width; H = cv.height;
    }
    const draw = (target, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const use = (p) => gl.useProgram(p);

    /* ---------- one simulation step ---------- */
    const CFG = { curl: 0, vdis: 2.8, ddis: .85, pdis: .8, iters: 18, rad: .62, force: 850 };   // calm: low vorticity, motion dies away, pigment lingers
    function step(dt) {
      use(P.curl); gl.uniform2fv(U(P.curl, 'tx'), vel.r.tx); gl.uniform1i(U(P.curl, 'uVel'), vel.r.bind(0)); draw(cu, cu.w, cu.h);
      use(P.vort); gl.uniform2fv(U(P.vort, 'tx'), vel.r.tx); gl.uniform1i(U(P.vort, 'uVel'), vel.r.bind(0)); gl.uniform1i(U(P.vort, 'uCurl'), cu.bind(1));
      gl.uniform1f(U(P.vort, 'curl'), CFG.curl); gl.uniform1f(U(P.vort, 'dt'), dt); draw(vel.w, vel.w.w, vel.w.h); vel.swap();
      use(P.div); gl.uniform2fv(U(P.div, 'tx'), vel.r.tx); gl.uniform1i(U(P.div, 'uVel'), vel.r.bind(0)); draw(dv, dv.w, dv.h);
      use(P.clear); gl.uniform1i(U(P.clear, 'uTex'), prs.r.bind(0)); gl.uniform1f(U(P.clear, 'v'), CFG.pdis); draw(prs.w, prs.w.w, prs.w.h); prs.swap();
      use(P.pres); gl.uniform2fv(U(P.pres, 'tx'), vel.r.tx); gl.uniform1i(U(P.pres, 'uDiv'), dv.bind(1));
      for (let i = 0; i < CFG.iters; i++) { gl.uniform1i(U(P.pres, 'uP'), prs.r.bind(0)); draw(prs.w, prs.w.w, prs.w.h); prs.swap(); }
      use(P.grad); gl.uniform2fv(U(P.grad, 'tx'), vel.r.tx); gl.uniform1i(U(P.grad, 'uP'), prs.r.bind(0)); gl.uniform1i(U(P.grad, 'uVel'), vel.r.bind(1)); draw(vel.w, vel.w.w, vel.w.h); vel.swap();
      use(P.advect); gl.uniform2fv(U(P.advect, 'tx'), vel.r.tx); gl.uniform1f(U(P.advect, 'dt'), dt);
      gl.uniform1i(U(P.advect, 'uVel'), vel.r.bind(0)); gl.uniform1i(U(P.advect, 'uSrc'), vel.r.bind(1)); gl.uniform1f(U(P.advect, 'dis'), CFG.vdis); draw(vel.w, vel.w.w, vel.w.h); vel.swap();
      gl.uniform1i(U(P.advect, 'uVel'), vel.r.bind(0)); gl.uniform1i(U(P.advect, 'uSrc'), dye.r.bind(1)); gl.uniform1f(U(P.advect, 'dis'), CFG.ddis); draw(dye.w, dye.w.w, dye.w.h); dye.swap();
    }
    function splat(x, y, dx, dy, col, k = 1, glit = 0) {
      const asp = W / H;
      use(P.splat); gl.uniform1f(U(P.splat, 'aspect'), asp); gl.uniform2f(U(P.splat, 'pt'), x, y);
      const r = (CFG.rad / 100) * (asp > 1 ? asp : 1) * k;
      gl.uniform1f(U(P.splat, 'rad'), r);
      gl.uniform1f(U(P.splat, 'ga'), 0); gl.uniform1i(U(P.splat, 'uTex'), vel.r.bind(0)); gl.uniform3f(U(P.splat, 'col'), dx, dy, 0); draw(vel.w, vel.w.w, vel.w.h); vel.swap();
      gl.uniform1f(U(P.splat, 'ga'), glit); gl.uniform1i(U(P.splat, 'uTex'), dye.r.bind(0)); gl.uniform3f(U(P.splat, 'col'), col[0], col[1], col[2]); draw(dye.w, dye.w.w, dye.w.h); dye.swap();
    }
    const show = () => {
      use(P.show); gl.uniform1i(U(P.show, 'uDye'), dye.r.bind(0)); gl.uniform2fv(U(P.show, 'tx'), dye.r.tx);
      gl.uniform3f(U(P.show, 'bg'), BG[0], BG[1], BG[2]); gl.uniform1f(U(P.show, 'light'), LIGHT ? 1 : 0); gl.uniform1f(U(P.show, 'aspect'), W / H); gl.uniform1f(U(P.show, 'time'), clock); gl.uniform2f(U(P.show, 'res'), W, H);
      draw(null, W, H);
    };

    /* ---------- input + idle currents ---------- */
    let clock = 0;
    const ptr = { x: .5, y: .5, px: .5, py: .5, in: false, last: 0, hue: Math.random() };
    const rel = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
    const onMove = (e) => { const [x, y, inside] = rel(e); ptr.in = inside; if (!inside) return; ptr.x = x; ptr.y = y; ptr.last = performance.now(); };
    const onDown = (e) => { const [x, y, inside] = rel(e); if (!inside || e.target.closest('a,button')) return; for (let i = 0; i < 3; i++) splat(x, y, (Math.random() - .5) * 700, (Math.random() - .5) * 700, pal(ptr.hue += .09).map((v) => v * (LIGHT ? .3 : .26)), 1.8, goldW(ptr.hue) * .5); };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });
    const asp = () => W / H;
    function interact(t) {
      if (ptr.x !== ptr.px || ptr.y !== ptr.py) {
        let dx = (ptr.x - ptr.px), dy = (ptr.y - ptr.py);
        if (asp() < 1) dx *= asp(); if (asp() > 1) dy /= asp();
        const sp = Math.hypot(dx, dy);
        if (ptr.in && sp > 0) { ptr.hue += sp * 1.6; splat(ptr.x, ptr.y, dx * CFG.force, dy * CFG.force, pal(ptr.hue).map((v) => v * (LIGHT ? .2 : .17) * Math.min(1.3, .5 + sp * 40)), 1, goldW(ptr.hue) * Math.min(.2, sp * 10)); }
        ptr.px = ptr.x; ptr.py = ptr.y;
      }
      const idle = performance.now() - ptr.last > 2200 ? 1 : .35;
      for (let i = 0; i < 3; i++) {                              // three slow currents drifting on Lissajous paths
        const a = t * (.05 + i * .02) + i * 2.1, x = .5 + .42 * Math.sin(a * 1.1 + i), y = .5 + .34 * Math.cos(a * .93 - i * .7);
        const vx = Math.cos(a * 1.1 + i) * .42 * 1.1, vy = -Math.sin(a * .93 - i * .7) * .34 * .93;
        splat(x, y, vx * 6 * idle, vy * 6 * idle, (i === 0 ? GOLD() : pal(t * .02 + i * .33 + .17)).map((v) => v * (i === 0 ? .1 : 1) * (LIGHT ? .04 : .03) * idle), 3.4, i === 0 ? .004 * idle : 0);
      }
    }

    /* ---------- loop ---------- */
    build();
    for (let i = 0; i < 12; i++) splat(Math.random(), Math.random(), (Math.random() - .5) * 120, (Math.random() - .5) * 120, (i === 1 ? GOLD() : pal(i / 12 + .1 + Math.random() * .05)).map((v) => v * (LIGHT ? .16 : .12)), 3.2, i === 1 ? .4 : 0);
    let raf = 0, last = performance.now(), tt = 0, visible = true, alive = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .0166); last = now; tt += dt; clock = tt;
      interact(tt); step(dt || .0166); show();
    }
    if (reduce) { for (let i = 0; i < 40; i++) { interact(i * .05); step(.0166); } show(); } else raf = requestAnimationFrame(frame);
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { build(); for (let i = 0; i < 5; i++) splat(.1 + Math.random() * .8, .1 + Math.random() * .8, 0, 0, pal(i / 5).map((v) => v * (LIGHT ? .2 : .15)), 2.8); if (reduce) show(); }, 200); };
    addEventListener('resize', onResize);
    return () => {
      alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt);
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('resize', onResize);
      const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    };
  }
};

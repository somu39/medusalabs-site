/* Home hero background: "Silk Veil"  (CFX: cloth simulation, physically based render)
   SIMULATION (JS, position based dynamics, 2 substeps per 60 Hz frame): a ~96 x 88 particle sheet hung from a GATHERED header (pins closer together
   than the fabric is wide, so it falls into irregular drapery pleats). Structural + shear + bending constraints; gravity; aerodynamic wind
   (force ~ n.(wind - v) so it billows and flutters) with rolling gust fronts. The cursor is NOT a solid object: it is a soft gaussian air-flow that drags the
   silk along with your pointer velocity and puffs it gently away (advection), so fast mouse moves can never shove a fold through another. SELF-COLLISION: spatial-hash particle repulsion with a
   thickness sized to the mesh, so folds can never pass through each other, plus a velocity cap and a wall behind the cloth.
   RENDER (WebGL2, linear HDR workflow): three shadow-mapped lights (key with PCSS contact-hardening soft shadows, fill, top) so folds self-shadow and the
   cloth throws a real soft shadow on the wall; MSAA RGBA16F scene -> resolve -> bloom (bright pass + two blurs) -> ACES composite over the wall (direct
   fallback if float targets are missing); specular anti-aliasing; adaptive resolution (drops when frames run slow; ?silkq=1 forces full quality); procedural studio lighting (key / fill / top softboxes + sky gradient) used for diffuse irradiance and anisotropic reflections; silk
   shading = bent-normal anisotropic reflection (Filament style), Charlie sheen (Estevez-Kulla / Imageworks) for the fibre glow, shot-silk colour (warp
   dye facing the viewer, darker weft at grazing angles), thin-fabric transmission, brushed micro-detail along the threads, ACES tone mapping, dithering.
   Falls back to the Hair Groom background if WebGL2 is not available. */
(window.MedusaBG = window.MedusaBG || {})['home-silk'] = {
  label: 'Silk Veil',
  start(cv, reduce) {
    const T = window.MedusaTheme || { light: true, bg: '#fbf7f1' };
    const LIGHT = !!T.light;
    const hdrOK = (() => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); const ok = !!(g && g.getExtension('EXT_color_buffer_float')); const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return ok; } catch (e) { return false; } })();
    const gl = cv.getContext('webgl2', { alpha: false, antialias: !hdrOK, depth: !hdrOK, powerPreference: 'high-performance' });
    if (gl && hdrOK) gl.getExtension('EXT_color_buffer_float');
    if (!gl) { const alt = window.MedusaBG['home-hair']; return alt ? alt.start(cv, reduce) : () => {}; }

    /* ---------- tunables ---------- */
    const F = 1100, GATHER = .64, ZW = 150;               // camera focal length, header gathering (pin width / fabric width), wall depth
    const SUB = 2, ITER = 5, DT = 1 / 60;                // substeps per frame, constraint iterations per substep
    let hdr = hdrOK, qual = 1;
    const GRAV = .3, DAMP = .9975, AERO = .15, DRAG = .006, VMAX = 13;
    const CUR_R = 105, CUR_ADV = .07, CUR_PUSH = .02;    // cursor air-flow: gaussian radius (px), lateral advection, push away from the viewer
    const KEY = (() => { const v = [-.45, -.5, -.74], l = Math.hypot(...v); return v.map((x) => x / l); })();   // direction TO the key light (screen y is down)

    let COLS = 96, ROWS = 88, N = 0, W = 0, H = 0, dpr = 1, cx = 0, cy = 0, rx = 9, ry = 12, rd = 15, TH = 9.5, TH2 = 90, t = 0, acc = 0, last = performance.now(), raf = 0, alive = true, visible = true, G = [];
    let X, Y, Z, PX, PY, PZ, NX, NY, NZ, pin, colOf, rowOf, dyn, ind, vao, dbuf, ibuf, ubuf, cellItems, keyOf;
    const HS = 32768, MASK = HS - 1, cellStart = new Int32Array(HS + 1), fillPos = new Int32Array(HS);
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, gust: 0, on: false };
    const cur = { vx: 0, vy: 0 };                        // smoothed cursor velocity (px per frame)
    const idx = (c, r) => r * COLS + c;
    const STRIDE = 10;

    /* ---------- GL helpers ---------- */
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const lin = (h) => hex(h).map((v) => Math.pow(v, 2.2));
    const BG = hex(T.bg || '#fbf7f1');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return s; };
    const U = {}; let pid = 0;
    const mk = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;\n' + vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\n' + fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); p.__id = 'p' + (pid++) + ':'; return p; };
    const loc = (p, n) => { const k = p.__id + n; if (!(k in U)) U[k] = gl.getUniformLocation(p, n); return U[k]; };

    const MESH_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 tg; layout(location=3) in float ao; layout(location=4) in vec2 uv;
      uniform vec2 res; uniform vec2 c; uniform float F;
      out vec3 vN; out vec3 vT; out vec3 vP; out float vAo; out vec2 vUv;
      void main(){ float s=F/(F+p.z); vec2 sp=c+(p.xy-c)*s;
        gl_Position=vec4(sp.x/res.x*2.-1., 1.-sp.y/res.y*2., clamp(p.z/900.,-.95,.95), 1.); vN=n; vT=tg; vP=p; vAo=ao; vUv=uv; }`;
    const SHADOW_VS = `layout(location=0) in vec3 p; uniform vec3 uLc; uniform vec3 uR; uniform vec3 uU; uniform vec3 uD; uniform float uE;
      void main(){ vec3 d=p-uLc; gl_Position=vec4(dot(d,uR)/uE, dot(d,uU)/uE, dot(d,-uD)/uE, 1.); }`;
    /* three shadow-mapped lights (0 key, 1 fill, 2 top). The key light uses PCSS (contact-hardening soft shadows: sharp where the silk touches, soft far away). */
    const SHADOW_GLSL = `uniform sampler2DShadow uShK; uniform sampler2DShadow uShF; uniform sampler2DShadow uShT; uniform sampler2D uRawK;
      uniform vec3 uLc; uniform vec3 uLr[3]; uniform vec3 uLu[3]; uniform vec3 uLd[3]; uniform float uExt; uniform float uTexel[3]; uniform float uTexW[3];
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      vec2 vogel(int i,int n,float a){ float r=sqrt((float(i)+.5)/float(n)); float th=float(i)*2.39996323+a; return r*vec2(cos(th),sin(th)); }
      vec3 lq(int L,vec3 p){ vec3 d=p-uLc; return vec3(dot(d,uLr[L]),dot(d,uLu[L]),dot(d,-uLd[L]))/uExt*.5+.5; }
      float shadowKey(vec3 p,float lightSize){
        vec3 q=lq(0,p); float a=ign(gl_FragCoord.xy)*6.2831853; float zb=0.,cn=0.;
        for(int i=0;i<10;i++){ float z=texture(uRawK,q.xy+vogel(i,10,a)*16.*uTexel[0]).r; if(z<q.z-.0016){ zb+=z; cn+=1.; } }
        if(cn<.5) return 1.;
        zb/=cn; float pen=clamp((q.z-zb)*uExt*2.*lightSize/uTexW[0],1.2,18.);
        float s=0.; for(int i=0;i<16;i++) s+=texture(uShK,vec3(q.xy+vogel(i,16,a)*pen*uTexel[0],q.z-.0008)); return s/16.; }
      float shadowSm(sampler2DShadow sm,int L,vec3 p,float rad){
        vec3 q=lq(L,p); float a=ign(gl_FragCoord.xy+17.)*6.2831853; float s=0.;
        for(int i=0;i<10;i++) s+=texture(sm,vec3(q.xy+vogel(i,10,a)*rad*uTexel[L],q.z-.001)); return s/10.; }`;

    const FS_CLOTH = `in vec3 vN; in vec3 vT; in vec3 vP; in float vAo; in vec2 vUv; out vec4 outC;
      ${SHADOW_GLSL}
      uniform vec3 uEye; uniform vec3 cA; uniform vec3 cB; uniform vec3 cC; uniform vec3 cW; uniform vec3 cS; uniform float light; uniform float expo; uniform float uHdr;
      const float PI=3.14159265;
      float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
      float rectL(vec3 d,vec3 C,vec2 hs,float w){ float z=dot(d,C); if(z<.08) return 0.; vec3 R=normalize(cross(C,abs(C.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.))); vec3 U=cross(R,C);
        vec2 q=vec2(dot(d,R),dot(d,U))/z; vec2 e=hs-abs(q); float n=(hs.x*hs.y)/((hs.x+w*.7)*(hs.y+w*.7));
        return smoothstep(-w,w,e.x)*smoothstep(-w,w,e.y)*n; }
      float charlieD(float NoH,float a){ float inv=1./a; float s2=max(1.-NoH*NoH,1e-4); return (2.+inv)*pow(s2,inv*.5)/(2.*PI); }
      float velvetV(float NoL,float NoV){ return 1./(4.*(NoL+NoV-NoL*NoV)); }
      float sheenL(vec3 L,vec3 N,vec3 V,float NoV,float a){ vec3 Hh=normalize(L+V); float NoL=clamp(dot(N,L),0.,1.); return charlieD(clamp(dot(N,Hh),0.,1.),a)*velvetV(NoL,NoV)*NoL; }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec3 KL=uLd[0], FL=uLd[1], TL=uLd[2], BL=normalize(vec3(.35,-.5,.8));
        vec3 V=normalize(uEye-vP);
        vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
        vec3 T0=vT-N*dot(vT,N); T0=length(T0)<1e-3?vec3(0.,1.,0.):normalize(T0); vec3 B0=cross(N,T0);
        float u=vUv.x, v=vUv.y;
        float n1=vnoise(vec2(u*160.,v*5.))-.5, n2=vnoise(vec2(u*50.,v*26.))-.5;         /* brushed micro detail: streaks along the warp threads */
        N=normalize(N+B0*n1*.06+T0*n2*.025); T0=normalize(T0-N*dot(T0,N)); B0=cross(N,T0);
        float nv=length(fwidth(N));                                                     /* specular anti-aliasing: widen lobes where the normal varies faster than a pixel */
        float NoV=clamp(dot(N,V),1e-3,1.);
        vec3 warp=mix(mix(cA,cB,smoothstep(0.,.55,u)),cC,smoothstep(.45,1.,u));
        vec3 alb=mix(warp,cW,clamp(pow(1.-NoV,2.2)*1.5,0.,.8));                          /* shot silk: weft colour at grazing angles */
        alb*=.9+.2*vnoise(vec2(u*3.,v*2.5));
        float ao=mix(.46,1.,vAo*vAo);                                                   /* deeper contact darkening in the fold valleys */
        vec3 Ns=dot(N,KL)>=0.?N:-N; float shd=shadowKey(vP+Ns*3.5,.12);
        float shF=mix(.16,1.,shadowSm(uShF,1,vP+(dot(N,FL)>=0.?N:-N)*3.,3.5));
        float shT=mix(.16,1.,shadowSm(uShT,2,vP+(dot(N,TL)>=0.?N:-N)*3.,4.5));
        /* diffuse irradiance from the studio */
        float wk=clamp((dot(N,KL)+.25)/1.25,0.,1.);
        vec3 irr=mix(vec3(.04,.035,.07),vec3(.2,.19,.27),clamp(-N.y*.5+.5,0.,1.))*ao*mix(.6,1.,shT);
        irr+=vec3(1.,.93,.85)*1.3*wk*wk*wk*shd + vec3(.55,.66,1.)*.3*clamp((dot(N,FL)+.3)/1.3,0.,1.)*mix(.6,1.,ao)*shF + vec3(1.,.9,.95)*.2*clamp((dot(N,TL)+.3)/1.3,0.,1.)*shT;
        vec3 col=alb*irr;
        col+=alb*vec3(1.,.78,.85)*pow(clamp(-dot(N,BL),0.,1.),3.)*.28;                    /* light seen through the thin fabric */
        /* anisotropic reflection of the softboxes (bent normal, stretched across the threads) */
        float rough=.34, aniso=.8;
        vec3 bent=normalize(mix(N,cross(B0,V),aniso)); vec3 R=reflect(-V,bent); float w=.03+.55*rough*rough+nv*1.2;
        float F0=.08; float Fr=F0+(max(1.-rough,F0)-F0)*pow(1.-NoV,5.);
        vec3 spec=vec3(1.,.9,.78)*7.5*rectL(R,KL,vec2(.62,.42),w)*mix(.1,1.,shd) + vec3(.7,.8,1.)*3.4*rectL(R,FL,vec2(.22,1.),w)*shF + vec3(1.,.92,.96)*3.*rectL(R,TL,vec2(1.,.2),w)*shT
                 + mix(vec3(.04,.035,.06),vec3(.3,.29,.38),clamp(-R.y*.5+.5,0.,1.))*.6*mix(.7,1.,shT);
        vec3 sc=mix(vec3(1.),alb/max(max(alb.r,alb.g),max(alb.b,1e-3)),.4);
        col+=Fr*sc*spec*mix(.35,1.,ao);
        /* Charlie sheen: the soft fibre glow that makes silk read as fabric */
        float sa=.3+nv*.8;
        float sheen=sheenL(KL,N,V,NoV,sa)*5.*shd + sheenL(FL,N,V,NoV,sa)*1.5*shF + sheenL(TL,N,V,NoV,sa)*1.4*shT;
        col+=cS*sheen*.32*mix(.5,1.,ao);
        col*=expo;
        if(uHdr>.5){ outC=vec4(col,1.); return; }                                        /* HDR path: tone mapping + bloom happen in the post pass */
        col=aces(col); col=pow(col,vec3(1./2.2));
        col+=(hash(gl_FragCoord.xy+7.)-.5)/255.;
        outC=vec4(col,1.); }`;

    let pCloth, pShadow, pWall, pBright, pBlur, pComp;
    try {
      pCloth = mk(MESH_VS, FS_CLOTH);
      pShadow = mk(SHADOW_VS, `out vec4 o; void main(){ o=vec4(1.); }`);
      const FS_VS = `out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
      pWall = mk(FS_VS, `in vec2 vUv; out vec4 outC; uniform vec3 bg; uniform vec3 glowC; uniform float light; uniform vec2 res; uniform vec2 c; uniform float F; uniform float ZW;
        ${SHADOW_GLSL}
        void main(){ vec2 q=vec2(vUv.x,1.-vUv.y); vec2 sp=q*res;
          float g=exp(-pow(length((q-vec2(.78,.38))*vec2(res.x/res.y,1.)),2.)*2.6);
          vec3 col=bg+glowC*g;
          float vg=smoothstep(1.1,.35,length(q-.5)); col*=mix(light>.5?.97:.82,1.,vg);
          float s=F/(F+ZW); vec3 wp=vec3(c+(sp-c)/s,ZW);
          float lit=shadowKey(wp,.14);
          vec3 tint=light>.5?vec3(.5,.4,.62):vec3(.24,.21,.36);
          col=mix(col,col*tint,(1.-lit)*(light>.5?.78:.82));
          col+=(hash(gl_FragCoord.xy)-.5)/255.; outC=vec4(col,1.); }`);
      pBright = mk(FS_VS, `in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ vec3 c=texture(t,vUv).rgb; float l=dot(c,vec3(.3,.6,.1)); o=vec4(c*smoothstep(.55,1.5,l),1.); }`);
      pBlur = mk(FS_VS, `in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 dir;
        void main(){ vec3 c=texture(t,vUv).rgb*.227027; float w[4]=float[](.1945946,.1216216,.0540541,.016216);
          for(int k=1;k<=4;k++){ vec2 d=dir*float(k)*1.6; c+=(texture(t,vUv+d).rgb+texture(t,vUv-d).rgb)*w[k-1]; } o=vec4(c,1.); }`);
      pComp = mk(FS_VS, `in vec2 vUv; out vec4 o; uniform sampler2D uScene; uniform sampler2D uB0; uniform sampler2D uB1; uniform float bloomK;
        float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){ vec4 s=texture(uScene,vUv); float a=s.a; vec3 c=a>.001?s.rgb/a:vec3(0.);
          vec3 m=pow(aces(c),vec3(1./2.2));
          vec3 b=(texture(uB0,vUv).rgb*.55+texture(uB1,vUv).rgb*.85)*bloomK; b=pow(b,vec3(1./2.2));
          o=vec4(m*a+b+(ign(gl_FragCoord.xy)-.5)/255.*a, a); }`);
    } catch (e) { console.error('home-silk shader error', e); return () => {}; }

    /* ---------- shadow maps ---------- */
    const SMALL = (cv.clientWidth || innerWidth) <= 760, SHR = SMALL ? 1024 : 2048, SHR2 = SMALL ? 512 : 1024;
    function mkShadow(res) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, res, res, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) console.warn('home-silk: shadow framebuffer incomplete');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fbo, res };
    }
    const sRaw = gl.createSampler();                                  // same key shadow texture, read as plain depth for the PCSS blocker search
    gl.samplerParameteri(sRaw, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.samplerParameteri(sRaw, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.samplerParameteri(sRaw, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(sRaw, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.samplerParameteri(sRaw, gl.TEXTURE_COMPARE_MODE, gl.NONE);
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
    const mkLight = (d, res) => { const up = Math.abs(d[1]) > .85 ? [0, 0, 1] : [0, 1, 0], r = nrm(crs(d, up)); return Object.assign(mkShadow(res), { d, r, u: crs(r, d) }); };
    const LIGHTS = [mkLight(KEY, SHR), mkLight(nrm([.92, -.12, -.38]), SHR2), mkLight(nrm([.05, -.95, -.3]), SHR2)];

    /* ---------- HDR render targets (MSAA scene -> resolve -> bloom chain -> composite); falls back to direct rendering ---------- */
    let msaaFbo = null, msaaCol = null, msaaDep = null, scene = null, bl = [];
    const mkTex = (w, h) => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) hdr = false;
      return { tx, fb, w, h }; };
    function freeTargets() {
      if (msaaFbo) { gl.deleteFramebuffer(msaaFbo); gl.deleteRenderbuffer(msaaCol); gl.deleteRenderbuffer(msaaDep); msaaFbo = null; }
      for (const o of [scene, ...bl]) if (o) { gl.deleteTexture(o.tx); gl.deleteFramebuffer(o.fb); }
      scene = null; bl = [];
    }
    function makeTargets() {
      freeTargets(); if (!hdr) return;
      const w = cv.width, h = cv.height, ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      msaaCol = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msaaCol); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA16F, w, h);
      msaaDep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msaaDep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h);
      msaaFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msaaFbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msaaCol); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msaaDep);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) hdr = false;
      scene = mkTex(w, h);
      const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1), qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2);
      bl = [mkTex(hw, hh), mkTex(hw, hh), mkTex(qw, qh), mkTex(qw, qh)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!hdr) freeTargets();
    }

    /* ---------- cloth mesh ---------- */
    function alloc() {
      N = COLS * ROWS;
      X = new Float32Array(N); Y = new Float32Array(N); Z = new Float32Array(N); PX = new Float32Array(N); PY = new Float32Array(N); PZ = new Float32Array(N);
      NX = new Float32Array(N); NY = new Float32Array(N); NZ = new Float32Array(N); pin = new Uint8Array(N); colOf = new Int16Array(N); rowOf = new Int16Array(N);
      cellItems = new Int32Array(N); keyOf = new Int32Array(N); dyn = new Float32Array(N * STRIDE);
      const uvs = new Float32Array(N * 2);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = idx(c, r); colOf[i] = c; rowOf[i] = r; uvs[i * 2] = c / (COLS - 1); uvs[i * 2 + 1] = r / (ROWS - 1); }
      ind = new Uint16Array((COLS - 1) * (ROWS - 1) * 6);
      let k = 0; for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const a = idx(c, r), b = a + 1, d = a + COLS, e = d + 1; ind[k++] = a; ind[k++] = d; ind[k++] = b; ind[k++] = b; ind[k++] = d; ind[k++] = e; }
      if (vao) { gl.deleteVertexArray(vao); gl.deleteBuffer(dbuf); gl.deleteBuffer(ibuf); gl.deleteBuffer(ubuf); }
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      dbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferData(gl.ARRAY_BUFFER, dyn.byteLength, gl.DYNAMIC_DRAW);
      const a = (l, s, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, STRIDE * 4, o); };
      a(0, 3, 0); a(1, 3, 12); a(2, 3, 24); a(3, 1, 36);
      ubuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ubuf); gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 8, 0);
      ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ind, gl.STATIC_DRAW);
    }
    const vaoE = gl.createVertexArray();

    function applySize() {                                            // drawing-buffer size = CSS size x device ratio x adaptive quality
      dpr = Math.min(devicePixelRatio || 1, hdr ? 1.5 : 1.75);
      cv.width = Math.max(2, Math.round(W * dpr * qual)); cv.height = Math.max(2, Math.round(H * dpr * qual)); makeTargets();
    }
    const QFORCE = (location.search.match(/silkq=([\d.]+)/) || [])[1]; if (QFORCE) qual = Math.min(1, +QFORCE);
    let prevNow = 0, slow = 0;

    function build() {
      W = cv.clientWidth; H = cv.clientHeight; applySize();
      cx = W / 2; cy = H / 2;
      const wide = W > 760; COLS = wide ? 84 : 52; ROWS = wide ? 76 : 64; alloc();
      const pinned = wide ? W * .52 : W * .62, left = wide ? W * .46 : W * .3;
      const restW = pinned / GATHER; rx = restW / (COLS - 1); ry = (H * 1.14) / (ROWS - 1); rd = Math.hypot(rx, ry);
      TH = .62 * rd; TH2 = TH * TH;
      let ph = .6;
      for (let c = 0; c < COLS; c++) {
        const per = 9 + 3.2 * Math.sin(c * .11 + .7) + 1.4 * Math.sin(c * .31);       // irregular pleat period (in columns)
        ph += Math.PI * 2 / per;
        const amp = rx * (2.6 + .8 * Math.sin(c * .23 + 1.1)), z0 = amp * Math.sin(ph);
        for (let r = 0; r < ROWS; r++) {
          const i = idx(c, r), x = left + (c / (COLS - 1)) * pinned, y = -ry * .6 + r * ry * .98, z = z0 * Math.min(1, .35 + r / 6);
          X[i] = PX[i] = x; Y[i] = PY[i] = y; Z[i] = PZ[i] = z; NX[i] = 0; NY[i] = 0; NZ[i] = -1; pin[i] = r === 0 ? 1 : 0;
        }
      }
      G = [{ off: Math.random() * W * 1.5, v: 120 + Math.random() * 60, w: 240 + Math.random() * 120, a: 1 }, { off: Math.random() * W * 1.5 + W, v: 80 + Math.random() * 50, w: 320, a: .7 }];
      acc = 0; cur.vx = cur.vy = 0;
    }

    function link(a, b, rest, k) {
      let dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, e = (d - rest) / d * .5 * k;
      dx *= e; dy *= e; dz *= e;
      if (!pin[a]) { X[a] += dx; Y[a] += dy; Z[a] += dz; }
      if (!pin[b]) { X[b] -= dx; Y[b] -= dy; Z[b] -= dz; }
    }

    /* self-collision: particles of different parts of the sheet keep a minimum distance, found with a spatial hash */
    function selfCollide() {
      const inv = 1 / TH; cellStart.fill(0);
      for (let i = 0; i < N; i++) { const k = (Math.imul(Math.floor(X[i] * inv), 73856093) ^ Math.imul(Math.floor(Y[i] * inv), 19349663) ^ Math.imul(Math.floor(Z[i] * inv), 83492791)) & MASK; keyOf[i] = k; cellStart[k + 1]++; }
      for (let k = 0; k < HS; k++) cellStart[k + 1] += cellStart[k];
      for (let k = 0; k < HS; k++) fillPos[k] = cellStart[k];
      for (let i = 0; i < N; i++) cellItems[fillPos[keyOf[i]]++] = i;
      for (let i = 0; i < N; i++) {
        const ix = Math.floor(X[i] * inv), iy = Math.floor(Y[i] * inv), iz = Math.floor(Z[i] * inv), ci = colOf[i], ri = rowOf[i], pi = pin[i];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
          const k = (Math.imul(ix + a, 73856093) ^ Math.imul(iy + b, 19349663) ^ Math.imul(iz + c, 83492791)) & MASK;
          for (let q = cellStart[k], e = cellStart[k + 1]; q < e; q++) {
            const j = cellItems[q]; if (j <= i) continue;
            const dc = colOf[j] - ci, dr = rowOf[j] - ri; if (dc <= 2 && dc >= -2 && dr <= 2 && dr >= -2) continue;
            const dx = X[i] - X[j], dy = Y[i] - Y[j], dz = Z[i] - Z[j], d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < TH2 && d2 > 1e-6) {
              const d = Math.sqrt(d2), s = (TH - d) / d * .5 * .9;
              if (!pi) { X[i] += dx * s; Y[i] += dy * s; Z[i] += dz * s; }
              if (!pin[j]) { X[j] -= dx * s; Y[j] -= dy * s; Z[j] -= dz * s; }
            }
          }
        }
      }
    }

    function windAt(x, y, out) {
      let wz = Math.sin(t * .5 + x * .004 - y * .002) * .75 + Math.sin(t * 1.15 + x * .009 + y * .006) * .4 - .1, wx = Math.sin(t * .4 + y * .003) * .22 + .12;
      for (const g of G) {
        const span = W + 4 * g.w, xc = ((g.off + t * g.v) % span) - 2 * g.w, d = (x - xc) / g.w;
        if (d > -2.6 && d < 2.6) { const e = Math.exp(-d * d) * g.a; wz -= 1.5 * e; wx += .8 * e; }
      }
      out[0] = wx; out[1] = 0; out[2] = wz - mouse.gust * 1.5;
    }
    const wv = [0, 0, 0];

    function calcNormals() {
      NX.fill(0); NY.fill(0); NZ.fill(0);
      for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
        const a = idx(c, r), b = a + 1, d = a + COLS, e = d + 1;
        for (let k = 0; k < 2; k++) {                                                      // triangles (a,d,b) and (b,d,e)
          const i0 = k ? b : a, i1 = d, i2 = k ? e : b;
          const ux = X[i1] - X[i0], uy = Y[i1] - Y[i0], uz = Z[i1] - Z[i0], vx = X[i2] - X[i0], vy = Y[i2] - Y[i0], vz = Z[i2] - Z[i0];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          NX[i0] += nx; NY[i0] += ny; NZ[i0] += nz; NX[i1] += nx; NY[i1] += ny; NZ[i1] += nz; NX[i2] += nx; NY[i2] += ny; NZ[i2] += nz;
        }
      }
      for (let i = 0; i < N; i++) { const l = Math.hypot(NX[i], NY[i], NZ[i]) || 1; NX[i] /= l; NY[i] /= l; NZ[i] /= l; }
    }

    function step(h, sc) {
      t += DT * h;
      const gk = GRAV * h * h, dk = Math.pow(DAMP, h), ak = AERO * h, rk = DRAG * h, VM2 = VMAX * VMAX;
      // cursor = a soft gust of air that follows your pointer (advection), not a solid object: it can only nudge the silk
      const cvx = cur.vx * h, cvy = cur.vy * h, cs2 = 1 / (2 * CUR_R * CUR_R * .25), cOn = mouse.on && (cur.vx * cur.vx + cur.vy * cur.vy) > .01, cm = Math.min(3, Math.hypot(cur.vx, cur.vy));
      for (let i = 0; i < N; i++) {
        if (pin[i]) continue;
        let vx = (X[i] - PX[i]) * dk, vy = (Y[i] - PY[i]) * dk, vz = (Z[i] - PZ[i]) * dk;
        const v2 = vx * vx + vy * vy + vz * vz; if (v2 > VM2) { const k = VMAX / Math.sqrt(v2); vx *= k; vy *= k; vz *= k; }
        PX[i] = X[i]; PY[i] = Y[i]; PZ[i] = Z[i];
        windAt(X[i], Y[i], wv);
        if (cOn) {
          const dx = X[i] - mouse.x, dy = Y[i] - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < CUR_R * CUR_R * 2.2) {
            const w = Math.exp(-d2 * cs2 * .25);
            vx += (cvx * .55 - vx) * w * CUR_ADV; vy += (cvy * .55 - vy) * w * CUR_ADV;       // fabric is dragged along with the flow
            wv[2] += w * cm * CUR_PUSH * 30;                                                    // and billows gently away from the swipe
          }
        }
        const rxv = wv[0] * h - vx, ryv = wv[1] * h - vy, rzv = wv[2] * h - vz;
        const pf = (NX[i] * rxv + NY[i] * ryv + NZ[i] * rzv) * ak;                      // pressure ~ n . relative wind
        X[i] += vx + NX[i] * pf + rxv * rk; Y[i] += vy + gk + NY[i] * pf + ryv * rk; Z[i] += vz + NZ[i] * pf + rzv * rk;
      }
      for (let it = 0; it < ITER; it++) {
        const bend = it % 2 === 0;
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const i = idx(c, r);
          if (c < COLS - 1) link(i, i + 1, rx, 1);
          if (r < ROWS - 1) { link(i, i + COLS, ry, 1); if (c < COLS - 1) link(i, i + COLS + 1, rd, .85); if (c > 0) link(i, i + COLS - 1, rd, .85); }
          if (bend) {                                                                      // bending: silk folds easily but keeps rounded folds
            if (c < COLS - 2) link(i, i + 2, rx * 1.9, .4);
            if (r < ROWS - 2) link(i, i + 2 * COLS, ry * 1.94, .3);
          }
        }
        if (it === 2 && sc) selfCollide();
      }
      for (let i = 0; i < N; i++) if (Z[i] > ZW - 8) Z[i] = ZW - 8;                     // the wall behind
      mouse.gust *= Math.pow(.94, h);
    }
    const frameSim = () => { calcNormals(); for (let s = 0; s < SUB; s++) step(1 / SUB, s === 0); };

    /* tangents + a cheap fold-occlusion term, packed for the GPU */
    function pack() {
      calcNormals();
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const i = idx(c, r), r0 = Math.max(0, r - 1), r1 = Math.min(ROWS - 1, r + 1);
        let tx = X[idx(c, r1)] - X[idx(c, r0)], ty = Y[idx(c, r1)] - Y[idx(c, r0)], tz = Z[idx(c, r1)] - Z[idx(c, r0)]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let za = 0, n = 0;
        for (const [dc, dr] of [[-4, 0], [4, 0], [-8, 0], [8, 0], [0, -4], [0, 4]]) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) { za += Z[idx(cc, rr)]; n++; } }
        const ao = n ? Math.max(0, Math.min(1, 1 - (Z[i] - za / n) * .03)) : 1;
        const o = i * STRIDE; dyn[o] = X[i]; dyn[o + 1] = Y[i]; dyn[o + 2] = Z[i]; dyn[o + 3] = NX[i]; dyn[o + 4] = NY[i]; dyn[o + 5] = NZ[i]; dyn[o + 6] = tx; dyn[o + 7] = ty; dyn[o + 8] = tz; dyn[o + 9] = ao;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);
    }

    /* ---------- render ---------- */
    /* colourways: warp dyes left -> right (A,B,C), weft at grazing angles (W), sheen tint (S), wall glow [light, dark]. ?silkpal=<n|name> picks one; the P key cycles. */
    const PALS = [
      { n: 'magenta', a: '#c4154f', b: '#932286', c: '#4a30c0', w: '#22166e', s: '#ffd9c4', g: ['#f04680', '#7a5cf0'] },
      { n: 'emerald', a: '#0e9c6c', b: '#0b7f86', c: '#1e5bb0', w: '#07294f', s: '#d2fff0', g: ['#1fc08c', '#2ec9b0'] },
      { n: 'sapphire', a: '#1c63e6', b: '#2b3fb8', c: '#6a2fc2', w: '#0b1252', s: '#dbe6ff', g: ['#4c86ff', '#5470ff'] },
      { n: 'amber', a: '#e08a1e', b: '#c24a1c', c: '#8c1c3e', w: '#3a0e26', s: '#ffe9c4', g: ['#ffb04a', '#ff8a3c'] },
      { n: 'ruby', a: '#c40f33', b: '#85093a', c: '#4a0a48', w: '#1c0632', s: '#ffd2d8', g: ['#ff4a66', '#d0306e'] },
      { n: 'peacock', a: '#08a88a', b: '#2166cc', c: '#7e2fbe', w: '#0e1a5e', s: '#d8f6ff', g: ['#2ecfb0', '#6a6cf0'] },
    ];
    const pq = (location.search.match(/silkpal=([\w-]+)/) || [])[1];
    let palI = Math.max(0, pq ? (isNaN(+pq) ? PALS.findIndex((p) => p.n === pq) : +pq % PALS.length) : 0);
    let dA, dB, dC, dW, dS, GLOW;
    const setPal = (i) => { palI = (i + PALS.length) % PALS.length; const p = PALS[palI]; dA = lin(p.a); dB = lin(p.b); dC = lin(p.c); dW = lin(p.w); dS = lin(p.s);
      GLOW = lin(p.g[LIGHT ? 0 : 1]).map((v) => v * (LIGHT ? .1 : .2)); };
    setPal(palI);
    const EXPO = LIGHT ? .9 : .78, BLOOM = LIGHT ? .28 : .5;
    const bindLights = (p, ext) => {
      const f = (k) => [].concat(...LIGHTS.map((l) => l[k]));
      gl.uniform3f(loc(p, 'uLc'), W / 2, H / 2, 0); gl.uniform1f(loc(p, 'uExt'), ext);
      gl.uniform3fv(loc(p, 'uLr'), f('r')); gl.uniform3fv(loc(p, 'uLu'), f('u')); gl.uniform3fv(loc(p, 'uLd'), f('d'));
      gl.uniform1fv(loc(p, 'uTexel'), LIGHTS.map((l) => 1 / l.res)); gl.uniform1fv(loc(p, 'uTexW'), LIGHTS.map((l) => 2 * ext / l.res));
      gl.uniform1i(loc(p, 'uShK'), 1); gl.uniform1i(loc(p, 'uShF'), 2); gl.uniform1i(loc(p, 'uShT'), 3); gl.uniform1i(loc(p, 'uRawK'), 4);
    };
    const drawCloth = (ext, hdrOn) => {
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.useProgram(pCloth); gl.bindVertexArray(vao); bindLights(pCloth, ext);
      gl.uniform2f(loc(pCloth, 'res'), W, H); gl.uniform2f(loc(pCloth, 'c'), cx, cy); gl.uniform1f(loc(pCloth, 'F'), F); gl.uniform3f(loc(pCloth, 'uEye'), cx, cy, -F);
      gl.uniform1f(loc(pCloth, 'light'), LIGHT ? 1 : 0); gl.uniform1f(loc(pCloth, 'expo'), EXPO); gl.uniform1f(loc(pCloth, 'uHdr'), hdrOn ? 1 : 0);
      gl.uniform3f(loc(pCloth, 'cA'), dA[0], dA[1], dA[2]); gl.uniform3f(loc(pCloth, 'cB'), dB[0], dB[1], dB[2]); gl.uniform3f(loc(pCloth, 'cC'), dC[0], dC[1], dC[2]);
      gl.uniform3f(loc(pCloth, 'cW'), dW[0], dW[1], dW[2]); gl.uniform3f(loc(pCloth, 'cS'), dS[0], dS[1], dS[2]);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_SHORT, 0);
    };
    const pass = (prog, tgt, srcTex, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fb); gl.viewport(0, 0, tgt.w, tgt.h); gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcTex); gl.uniform1i(loc(prog, 't'), 0); if (dx !== undefined) gl.uniform2f(loc(prog, 'dir'), dx, dy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    function render() {
      pack();
      const ext = Math.max(W, H) * .95;
      // 1) shadow depth passes: key (PCSS), fill, top
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
      gl.useProgram(pShadow); gl.bindVertexArray(vao);
      for (const l of LIGHTS) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, l.fbo); gl.viewport(0, 0, l.res, l.res); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniform3f(loc(pShadow, 'uLc'), W / 2, H / 2, 0); gl.uniform3f(loc(pShadow, 'uR'), l.r[0], l.r[1], l.r[2]); gl.uniform3f(loc(pShadow, 'uU'), l.u[0], l.u[1], l.u[2]); gl.uniform3f(loc(pShadow, 'uD'), l.d[0], l.d[1], l.d[2]); gl.uniform1f(loc(pShadow, 'uE'), ext);
        gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_SHORT, 0);
      }
      gl.colorMask(true, true, true, true);
      // shadow textures: units 1-3 compare, unit 4 raw depth of the key map
      for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, LIGHTS[i].tex); }
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, LIGHTS[0].tex); gl.bindSampler(4, sRaw);
      // 2) wall with the soft contact-hardening shadow
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(pWall); gl.bindVertexArray(vaoE); bindLights(pWall, ext);
      gl.uniform3f(loc(pWall, 'bg'), BG[0], BG[1], BG[2]); gl.uniform3f(loc(pWall, 'glowC'), GLOW[0], GLOW[1], GLOW[2]); gl.uniform1f(loc(pWall, 'light'), LIGHT ? 1 : 0); gl.uniform2f(loc(pWall, 'res'), W, H); gl.uniform2f(loc(pWall, 'c'), cx, cy); gl.uniform1f(loc(pWall, 'F'), F); gl.uniform1f(loc(pWall, 'ZW'), ZW);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 3) cloth
      if (!hdr) { gl.clear(gl.DEPTH_BUFFER_BIT); drawCloth(ext, false); return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, msaaFbo); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawCloth(ext, true);
      // 4) resolve MSAA, bloom (bright-pass, two blur scales), composite over the wall
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaaFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
      gl.blitFramebuffer(0, 0, cv.width, cv.height, 0, 0, cv.width, cv.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vaoE);
      const [A0, A1, C0, C1] = bl;
      pass(pBright, A0, scene.tx);
      pass(pBlur, A1, A0.tx, 1 / A0.w, 0); pass(pBlur, A0, A1.tx, 0, 1 / A0.h);
      pass(pBlur, C0, A0.tx, 0, 0); pass(pBlur, C1, C0.tx, 1 / C0.w, 0); pass(pBlur, C0, C1.tx, 0, 1 / C0.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pComp);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, scene.tx); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, A0.tx); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, C0.tx);
      gl.uniform1i(loc(pComp, 'uScene'), 5); gl.uniform1i(loc(pComp, 'uB0'), 6); gl.uniform1i(loc(pComp, 'uB1'), 7); gl.uniform1f(loc(pComp, 'bloomK'), BLOOM);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    }

    /* ---------- input + loop ---------- */
    const rel = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
    const onMove = (e) => { const [x, y, inside] = rel(e); if (!inside) { mouse.on = false; return; } if (!mouse.on) { mouse.x = x; mouse.y = y; } mouse.on = true; mouse.tx = x; mouse.ty = y; };
    const onDown = (e) => { const [, , inside] = rel(e); if (inside && !(e.target.closest && e.target.closest('a,button'))) mouse.gust = 3; };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });
    let renderHook = () => {};
    const onKey = (e) => { if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { setPal(palI + 1); renderHook(); } };
    addEventListener('keydown', onKey);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    build();
    const settle = (n) => { for (let i = 0; i < n; i++) frameSim(); };
    settle(70);                                                       // let it hang and settle before the first frame
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; prevNow = 0; return; }
      const rdt = prevNow ? now - prevNow : 16; prevNow = now;                       // adaptive quality: if frames stay slow, lower the render resolution (never raised again)
      if (!QFORCE && !reduce && rdt < 250) { if (rdt > 26) slow++; else if (rdt < 20) slow = Math.max(0, slow - 1); if (slow > 50 && qual > .56) { qual = Math.max(.56, qual - .14); slow = 0; applySize(); } }
      acc += Math.min(.05, (now - last) / 1000); last = now;
      let n = 0; while (acc >= DT && n < 2) {
        const px = mouse.x, py = mouse.y;
        if (mouse.on) { mouse.x += (mouse.tx - mouse.x) * .3; mouse.y += (mouse.ty - mouse.y) * .3; cur.vx += ((mouse.x - px) - cur.vx) * .25; cur.vy += ((mouse.y - py) - cur.vy) * .25; } else { cur.vx *= .9; cur.vy *= .9; }
        frameSim(); acc -= DT; n++;
      }
      if (n === 2) acc = 0;
      render();
    }
    if (reduce) { settle(60); render(); renderHook = render; } else raf = requestAnimationFrame(frame);    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { build(); settle(70); if (reduce) render(); }, 200); };
    addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt); removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey); removeEventListener('resize', onResize); const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); };
  }
};

/* Home hero background: "Koi Pond"  (FX: anime-style top-down pond, WebGL2)
   WATER PHYSICS: a real 2D wave-equation height field runs on the GPU (ping-pong float textures). The cursor, clicks and raindrops push
   the surface, waves travel, reflect off the edges and are soaked up by the lily pads (which bob and slide on them). The height drives
   refraction of the pond floor, moving caustics (light focusing from the surface curvature), sky/cloud/tree reflections, hard-edged
   specular sparkles and hand-drawn style white ripple lines (iso-contours of the real waves). Fish are switched off for now (FISH_ON).
   Older notes below.
   Cel-shaded water with a drifting pool of light, dappled leaf shadows, caustic lines and bottom debris; koi built from a bent-spine
   signed-distance shape (kohaku / sanke / orange / gold) with swishing translucent tails and flapping fins, plus their drop shadows;
   hand-drawn style broken white ripple arcs (rings around each fish, wakes, cursor ripples); lily pads that bob, lotus flowers,
   drifting petals and glints. Move the cursor to ripple the water (fish shy away), click to drop food (fish swim over).
   Light look = sunny turquoise pond, dark look = moonlit green pond with a golden pool. Needs WebGL2, falls back to "Hair Groom". */
const ROCK_URL = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, '') : 'backgrounds/') + 'pond-rocks.webp';   // rocks + grass picture next to this file
(window.MedusaBG = window.MedusaBG || {})['home-pond'] = {
  label: 'Koi Pond',
  quip: 'Nothing here bites, but the koi are judging your scrolling speed.',
  start(cv, reduce) {
    const T = window.MedusaTheme || { light: true };
    const LIGHT = !!T.light;
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) { const f = window.MedusaBG['home-hair']; return f ? f.start(cv, reduce) : () => {}; }

    const FISH_ON = false;
    const SAME_POND_BOTH_MODES = true;            // the deep emerald pond is used in light mode too (set false to bring back the aqua daylight palette)                        // koi are parked while the water is being worked on (code kept)
    const NF = 7, NR = 16, NP = 16, NT = 20;     // fish, ripples, pads/flowers, floating petals (keep in step with the shader)

    const VS = `#version 300 es
precision highp float;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

    const FS = `#version 300 es
precision highp float;
#define NF ${NF}
#define NR ${NR}
#define NP ${NP}
#define NT ${NT}
const float PI = 3.14159265;
uniform vec2 uRes; uniform float uT, uLight; uniform int uNF;
uniform vec4 uFishA[NF];   // x, y, heading, length
uniform vec4 uFishB[NF];   // tail phase, seed, kind, swish amount
uniform vec4 uFishC[NF];   // turning (body curve), ...
uniform vec4 uRip[NR];     // x, y, start time, strength
uniform vec4 uPadA[NP];    // x, y, radius, rotation
uniform vec4 uPadB[NP];    // notch half-angle, tone, flower flag, phase
uniform vec4 uPet[NT];     // x, y, rotation, size
uniform sampler2D uH, uPS, uRock; uniform vec2 uHx; uniform float uSim;     // uPS: per-pad spring state (row 0: offset+velocity, row 1: rock, heave)   // wave height field (r = height), texel size, 1 when the simulation runs
out vec4 o;

float PX;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+19.7)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.03+7.1)*.3 + vn(p*4.1+3.3)*.15; }
mat2 R(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }          // rotates a vector by +a
float st(float x, float e, float w){ return smoothstep(e-w, e+w, x); }
float cov(float d){ return 1.-smoothstep(-PX*.9, PX*.9, d); }                // 1 inside (d<0), antialiased
float ring(float d, float rr, float lw){ return 1.-smoothstep(max(lw-PX,0.), lw+PX, abs(d-rr)); }
float brk(vec2 v, float seed, float thr){ vec2 u = normalize(v+1e-5); return step(thr, vn(u*3.2+seed)); }   // broken-arc mask round a centre
vec3 L3(vec3 d, vec3 l){ return mix(d, l, uLight); }

/* ------------------------------------------------ pond floor ------------------------------------------------ */
float vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9., d2=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+.5+.45*sin(uT*.35+6.283*h22(i+g))-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return sqrt(d2)-sqrt(d1); }

vec3 floorCol(vec2 q, float foc){
  vec3 deep = L3(vec3(.02,.15,.14), vec3(.03,.17,.31));
  vec3 mid  = L3(vec3(.05,.36,.31), vec3(.04,.42,.60));
  vec3 lit  = L3(vec3(.16,.54,.42), vec3(.26,.76,.84));
  float n = fbm(q*2.1 + vec2(uT*.012, -uT*.01));
  vec3 c = mix(deep, mid, st(n,.44,.05));
  c = mix(c, mid*1.1, st(n,.62,.04)*.6);
  // depth: the middle of the pond is deep, so it is darker and bluer; the shallows near the edges and pads stay lighter
  float dep = 1. - smoothstep(.1, .95, length((q - vec2(.03,-.03))/vec2(.66,.52)) + (fbm(q*2.2 + 4.) - .5)*.35);
  dep = mix(dep, smoothstep(.25,.5,dep)*.5 + smoothstep(.55,.8,dep)*.5, .55);
  c = mix(c, L3(vec3(.005,.05,.05), vec3(.01,.10,.22)), dep*mix(.7,.9,uLight));
  // drifting pool of light (soft), brighter round the middle
  vec2 sc = vec2(.0 + .06*sin(uT*.06), -.02 + .04*cos(uT*.05));
  float lp = 1. - length((q-sc)*vec2(.7,1.05))*1.2 + (fbm(q*3.+uT*.02)-.5)*.34;
  c = mix(c, mix(c, lit, .35), smoothstep(.34,.6,lp)*(1.-dep*.6));
  c = mix(c, lit, smoothstep(.66,.95,lp)*.2*(1.-dep));
  // painterly blotches: dark algae shadows and lighter mottling
  float bl = fbm(q*2.6 + vec2(3., uT*.006));
  c *= mix(1., L3(vec3(.60), vec3(.78)).r, st(bl,.55,.035));
  float bl2 = fbm(q*5. + 9.);
  c = mix(c, c*1.25 + .015, st(bl2,.64,.04)*.45);
  float tr = fbm(q*vec2(1.5,2.2) + vec2(uT*.012, uT*.008) + 11.);
  c *= mix(1., .62, st(tr,.62,.012)*uLight);
  // caustics: light focused by the wave surface; the network is warped by the waves and brightened where the surface curves like a lens
  vec2 wq = vec2(vn(q*3.1 + uT*.12), vn(q*3.1 - uT*.1 + 4.)) - .5;
  float c1 = 1. - smoothstep(.0,.06, vor(q*5. + wq*1.6 + vec2(uT*.06, 0.)));
  float c2 = 1. - smoothstep(.0,.06, vor(q*8.5 + wq*2. + vec2(-uT*.05, uT*.04) + 3.));
  float caus = max(c1, c2*.45);
  caus = mix(caus, st(caus,.5,.15), .5);
  c += caus * clamp(foc, .35, 2.2) * L3(vec3(.045,.10,.065), vec3(.13,.19,.12)) * (1. - dep*.85) * (.6 + .4*smoothstep(.15,.6,lp+.2));
  // bottom debris: leaves / pebbles
  for(int k=0;k<2;k++){
    float sc2 = k==0 ? 6.5 : 11.5;
    vec2 g=q*sc2+float(k)*9.3, id=floor(g), f=fract(g)-.5; float hh=h21(id);
    vec2 off=(h22(id+3.7)-.5)*.5; vec2 ff = R(hh*6.283)*(f-off);
    float lf = length(ff*vec2(1.,2.3));
    float leaf = step(.6,hh) * (1.-smoothstep(.15,.18,lf));
    float cc = h21(id+1.3);
    vec3 lc = cc<.5 ? L3(vec3(.03,.20,.15), vec3(.12,.50,.36)) : (cc<.8 ? L3(vec3(.10,.32,.20), vec3(.34,.70,.38)) : L3(vec3(.30,.34,.16), vec3(.95,.52,.40)));
    c = mix(c, lc, leaf*(k==0?.85:.6)*mix(.45,1.,uLight)*(1.-dep*.7));
  }
  return c;
}

/* ------------------------------------------------ koi ------------------------------------------------ */
vec4 koi(vec2 p, int i, bool shadow){
  vec4 A = uFishA[i], B = uFishB[i], C = uFishC[i];
  float Ln = A.w;
  vec2 v = p - A.xy;
  if(dot(v,v) > Ln*Ln*.64) return vec4(0.);
  vec2 q = R(-A.z)*v;
  float u = q.x/Ln + .5;
  if(u < -.05 || u > 1.03) return vec4(0.);
  float amp = B.w, s = B.x - u*5.;
  float env = pow(clamp(1.-u,0.,1.), 1.5);
  float swing = Ln*(.015 + .09*env)*amp*sin(s) + Ln*C.x*.42*(u-.5)*(u-.5);
  float yb = q.y - swing;
  // body: slim, widest behind the middle, blunt rounded head
  float rise = smoothstep(.18,.56,u);
  float bw = Ln*mix(.016,.074,rise) * mix(1., .8, smoothstep(.56,.86,u));
  bw *= sqrt(max(0., 1. - pow(max(u-.86,0.)/.14, 2.)));
  float dB = (u<.16 || u>1.) ? 1. : abs(yb) - bw;
  // tail fin (translucent, flows with a delay)
  float tu = clamp((.3-u)/.3, 0., 1.);
  float yt = q.y - swing - Ln*.06*amp*tu*sin(s-1.1);
  float fw = Ln*(.014 + .2*pow(tu,.7));
  float notch = u < .09 ? (.09-u)*Ln*2.2 : 0.;
  float dF = abs(yt) - fw; dF = max(dF, notch - abs(yt));
  if(u > .3 || u < -.05) dF = 1.;
  // pectoral fins (yellow) + small pelvic fins
  float dP = 1., dV = 1.;
  for(int k=0;k<2;k++){
    float sg = k==0 ? 1. : -1.;
    float fl = .8 + .3*sin(B.x*1.2 + float(k)*1.7);
    vec2 dir = vec2(-cos(fl), sg*sin(fl));
    vec2 w = vec2(q.x, yb) - (vec2(.17*Ln, sg*.062*Ln) + dir*Ln*.07);
    float e = length(vec2(dot(w,dir)/(Ln*.12), dot(w,vec2(-dir.y,dir.x))/(Ln*.04))) - 1.;
    dP = min(dP, e*Ln*.04);
    float fv = .55 + .2*sin(B.x*1.1 + float(k)*2.4);
    vec2 dv = vec2(-cos(fv), sg*sin(fv));
    vec2 w2 = vec2(q.x, yb) - (vec2(-.12*Ln, sg*.045*Ln) + dv*Ln*.035);
    dV = min(dV, (length(vec2(dot(w2,dv)/(Ln*.06), dot(w2,vec2(-dv.y,dv.x))/(Ln*.022))) - 1.)*Ln*.022);
  }
  float aB = cov(dB), aF = cov(dF)*.82, aP = cov(dP)*.86, aV = cov(dV)*.7;
  if(shadow) return vec4(0., 0., 0., max(aB, max(aF*.8, max(aP*.7, aV*.5))));
  vec3 white = vec3(.98,.95,.89), org = vec3(1.,.43,.12), red = vec3(.88,.19,.07), blk = vec3(.10,.09,.12), gold = vec3(.98,.76,.30);
  float seed = B.y, kind = B.z;
  float n = fbm(vec2(u*6.5 + seed*13., yb/Ln*13. + seed*5.));
  float rear = .5 - u;
  vec3 base = white;
  if(kind < .5){                                           // kohaku: orange/red patches, more toward the tail
    base = mix(base, org, st(n + .1*rear + .05*sin(u*11.+seed*9.), .55, .02));
    base = mix(base, red, st(n + .08*rear, .68, .02)*.85);
  } else if(kind < 1.5){                                   // sanke: red + black spots
    base = mix(base, org, st(n + .2*rear + .08*sin(u*9.+seed*5.), .52, .025));
    base = mix(base, blk, st(fbm(vec2(u*5.+seed*7., yb/Ln*11.-seed)), .66, .02)*step(.25,u)*step(u,.9));
  } else if(kind < 2.5){                                   // orange
    base = mix(org, red, st(n,.62,.02)*.8); base = mix(base, white, st(fbm(vec2(u*4.+seed, yb/Ln*9.)), .72, .02)*.9);
  } else {                                                 // golden
    base = mix(gold, white, st(n,.58,.02));
  }
  vec2 fc = vec2(u*46., yb/Ln*40.), fi = floor(fc), ff2 = fract(fc) - .5;   // little round flecks
  base = mix(base, org*.95, step(.9, h21(fi + seed*7.))*(1. - smoothstep(.22,.38,length(ff2)))*.6*step(u,.82));
  base = mix(base, org, (1. - smoothstep(0., PX*1.5, length(vec2(q.x-.38*Ln, yb - .01*Ln)) - Ln*.045))*step(seed,.5));   // orange crown
  // round, lit body: light from the top-left, soft diffuse plus a narrow highlight
  float tt = clamp(yb/max(bw,1e-4), -1., 1.), nz = sqrt(1.-tt*tt);
  vec2 ld = R(-A.z)*normalize(vec2(-.55,.8));
  vec3 Lv = normalize(vec3(ld*.7, .75));
  float dif = max(dot(vec3(0.,tt,nz), Lv), 0.);
  float spec = pow(max(dot(vec3(0.,tt,nz), normalize(Lv + vec3(0.,0.,1.))), 0.), 16.)*.3;
  vec3 body = base*(.7 + .42*dif)*(.9 + .1*nz) + vec3(.2,.18,.12)*spec;
  body *= 1. - .022*(.5 + .5*sin(u*Ln*520.)*sin(yb*520.));                     // faint scales
  body = mix(body, base*.62, (1. - smoothstep(PX*.3, PX*1.4, abs(yb)))*step(.26,u)*step(u,.82)*.55);   // dorsal ridge
  body = mix(body, body*.5, smoothstep(-PX*2.2, -PX*.4, dB));                  // outline
  float eyeY = Ln*.034;
  float eyes = max(cov(length(vec2(q.x-.42*Ln, yb-eyeY)) - Ln*.0095), cov(length(vec2(q.x-.42*Ln, yb+eyeY)) - Ln*.0095));
  body = mix(body, vec3(.04,.03,.04), eyes);
  body = mix(body, vec3(1.), cov(length(vec2(q.x-.422*Ln, abs(yb)-eyeY-.002*Ln)) - Ln*.003)*eyes*.8);
  body = mix(body, base*.45 + vec3(.1,.02,.02), cov(length(vec2((q.x-.495*Ln)*1.4, yb)) - Ln*.012));   // mouth
  vec3 tailC = (kind > 1.5 && kind < 2.5 || seed < .8) ? vec3(.98,.66,.34) : vec3(.99,.9,.8);
  tailC = mix(tailC, base, .15) * (1. - .12*sin(yt/max(fw,1e-3)*10.)*smoothstep(.02,.5,tu));
  vec3 pecC = vec3(1.,.78,.32) * (1. - .08*sin(yb/Ln*160.));
  vec3 col = tailC; float a = aF;
  col = mix(col, pecC*.95, aV); a = max(a, aV);
  col = mix(col, pecC, aP); a = max(a, aP);
  col = mix(col, body, aB); a = max(a, aB);
  return vec4(col, a);
}

/* ------------------------------------------------ ripples (broken white arcs) ------------------------------------------------ */
vec2 ripples(vec2 p, out float lines){
  vec2 d = vec2(0.); lines = 0.;
  for(int i=0;i<NR;i++){
    vec4 r = uRip[i]; float age = uT - r.z; if(age < 0. || age > 5.) continue;
    vec2 v = p - r.xy; float dist = length(v); float rad = age*.1 + .008;
    float env = exp(-age*.85)*r.w;
    float w = dist - rad;
    d += v/(dist+1e-4) * exp(-w*w*700.)*sin(w*58.) * env * .011;
    if(dist < rad + .02 && dist > rad - .13){
      float bm = vn(normalize(v+1e-5)*2.4 + float(i)*3.7);
      for(int k=0;k<3;k++){
        float rr = rad - float(k)*.036;
        float lw = (.0016 + .0016*r.w)*(.6 + bm);
        lines = max(lines, ring(dist, rr, lw) * step(.36 + float(k)*.05, bm) * env * (1.-.28*float(k)) * step(0.,rr));
      }
    }
  }
  return d;
}
float fishRings(vec2 p){
  float res = 0.;
  for(int i=0;i<NF;i++){
    if(i>=uNF) break;
    vec4 A = uFishA[i]; vec2 v = p - A.xy; float dist = length(v); float Ln = A.w;
    if(dist > Ln*1.5 || dist < Ln*.28) continue;
    float at = atan(v.y,v.x);
    for(int k=0;k<4;k++){
      float rr = Ln*(.46 + .17*float(k)) + Ln*.015*sin(uT*.9 + float(k)*2. + uFishB[i].y*9.);
      float ang = float(k)*2.1 + uT*(.1 + .04*float(k)) * (k==1 ? -1. : 1.) + uFishB[i].y*20.;
      float bm = vn(vec2(cos(at+ang), sin(at+ang))*2.6 + uFishB[i].y*30. + float(k)*5.);
      float lw = Ln*(.0085 - .0012*float(k))*(.55 + bm);
      res = max(res, ring(dist, rr, lw)*step(.45,bm)*(.7-.13*float(k)));
    }
  }
  return res;
}

/* ------------------------------------------------ lily pads, lotus, petals ------------------------------------------------ */
vec2 padOff(vec2 c){                                    // lily pads slide a little with the passing waves
  if(uSim < .5) return vec2(0.);
  vec2 u0 = c/vec2(uRes.x/uRes.y,1.) + .5; vec2 dx = uHx*3.;
  float l = texture(uH,u0-vec2(dx.x,0.)).r, r = texture(uH,u0+vec2(dx.x,0.)).r, b = texture(uH,u0-vec2(0.,dx.y)).r, t = texture(uH,u0+vec2(0.,dx.y)).r;
  return vec2(r-l, t-b)*.04;
}
float petalLayer(float a, float d, float n, float Rr, float off){
  float k = abs(fract((a+off)/(2.*PI)*n) - .5)*2.;
  float e = Rr*(1. - .8*pow(k,1.1));
  return cov(d - e);
}

void main(){
  vec2 p = (gl_FragCoord.xy - .5*uRes)/uRes.y; PX = 1./uRes.y;
  float asp = uRes.x/uRes.y;
  vec2 suv = p/vec2(asp,1.) + .5;
  // --- the water surface: simulated waves + always-moving wind wavelets ---
  float hC = 0., lap = 0., fwH = 0.; vec2 gS = vec2(0.), disp = vec2(0.); float lines = 0., rBright = 0., rDark = 0.;
  if(uSim > .5){
    hC = texture(uH, suv).r;
    float hL = texture(uH, suv - vec2(uHx.x,0.)).r, hR = texture(uH, suv + vec2(uHx.x,0.)).r, hB = texture(uH, suv - vec2(0.,uHx.y)).r, hT = texture(uH, suv + vec2(0.,uHx.y)).r;
    gS = vec2(hR-hL, hT-hB)*.5; lap = hL+hR+hB+hT-4.*hC; fwH = fwidth(hC);
  } else { disp = ripples(p, lines); }
  vec2 gA = vec2(0.); float lapA = 0.;
  for(int k=0;k<3;k++){
    float fk = float(k); vec2 dk = vec2(cos(.7+fk*2.1), sin(.7+fk*2.1)); float fr = 26. + fk*17., ak = .0028/(1.+fk*.55);
    float ph = dot(p,dk)*fr + uT*(.9 + fk*.35) + fk*1.7; gA += dk*cos(ph)*ak*fr; lapA -= ak*fr*fr*sin(ph);
  }
  vec2 S = gS*3. + gA;                                  // total surface slope
  float foc = 1. - lap*4. - lapA*.02;                      // focusing: >1 where the surface acts like a lens
  vec2 pw = p + S*.05 + disp;
  vec3 col = floorCol(pw, foc);
  vec3 waterTint = L3(vec3(.05,.2,.16), vec3(.05,.34,.50));

  // --- reflections of the sky, clouds and trees overhead, broken up by the waves ---
  { vec2 rp = p*.75 + vec2(.08,.1) - S*.9; float sl = length(S);
    vec3 skyC = L3(vec3(.10,.34,.42), vec3(.38,.66,.78));
    float cloud = st(fbm(rp*2.3 + vec2(uT*.014, 0.)), .55, .03);
    vec3 env = mix(skyC, L3(vec3(.30,.50,.52), vec3(.78,.88,.90)), cloud*.6);
    float ex = length(rp/vec2(asp*.5,.5));
    float tree = st(fbm(rp*vec2(1.7,2.6) + 20. + uT*.01), .58, .02) * smoothstep(.45,1.05, ex);
    env = mix(env, L3(vec3(.01,.07,.05), vec3(.05,.28,.20)), tree*.92);
    float sd = length(rp - vec2(.2,.24));
    env += L3(vec3(.65,.95,.85), vec3(1.,.96,.72)) * ((1. - smoothstep(.04,.065,sd)) + .25*exp(-sd*5.));
    col = mix(col, env, (.12 + clamp(sl*1.8, 0., .25)) * L3(vec3(.9), vec3(.8)).r);
    // hard-edged sparkles where a wave face tips toward the light
    vec3 Hv = normalize(vec3(.35,.45,1.8)); float spc = dot(normalize(vec3(-S*1.8, 1.)), Hv);
    col = mix(col, L3(vec3(.9,1.,.9), vec3(1.)), st(spc, .9985, .0008)*.9);
  }
  // anime ripple strokes: contour lines of the real wave height, broken like hand-drawn arcs
  if(uSim > .5){
    float sls = dot(gS, normalize(vec2(-.5,.85)));                 // slope toward the sun
    float aa = fwidth(sls)*.8 + .0016;
    float bmk = .55 + .45*step(.28, vn(p*9. + vec2(uT*.05, 0.)) + .3*vn(p*23.));
    rBright = smoothstep(.006, .006 + aa + .004, sls) * bmk;
    rDark   = smoothstep(.006, .006 + aa + .004, -sls) * bmk;
  }

  // fish drop shadows, then the fish
  float shd = 0.;
  for(int i=0;i<NF;i++){ if(i>=uNF) break; shd = max(shd, koi(pw - vec2(.022,-.036)*(uFishA[i].w/.22), i, true).a); }
  col = mix(col, col*L3(vec3(.45,.55,.5), vec3(.40,.58,.62)), shd*.7);
  for(int i=0;i<NF;i++){ if(i>=uNF) break; vec4 f = koi(pw, i, false); col = mix(col, mix(f.rgb, waterTint, .09), f.a); }

  // ripples lit like the reference: thin bright crests, thin dark troughs, long sun streaks on the tiny waves
  col = mix(col, col*L3(vec3(.45,.6,.55), vec3(.30,.52,.72)), rDark*.6);
  col = mix(col, L3(vec3(.85,1.,.95), vec3(.80,.98,1.)), rBright*.85);
  { vec2 gq = vec2(p.x*4.2, p.y*34.) + vec2(uT*.06, uT*.015);
    float gk = vn(gq) * (.55 + .9*vn(gq*.45 + 7.));
    float zone = smoothstep(.0, .5, p.y*.9 - p.x*.25 + .05);
    float tw = .45 + .55*sin(uT*1.3 + vn(gq*.3)*12.);
    col = mix(col, vec3(.95,1.,1.), st(gk, .68, .025) * zone * (.25 + .75*clamp(length(S)*10.,0.,1.)) * tw * .8); }
  // white ripple strokes
  float rl = max(lines, fishRings(p));
  col = mix(col, vec3(.92,1.,.97), rl*L3(vec3(.7), vec3(.85)).r);

  // lily pad shadows and the little arcs round their edges
  for(int i=0;i<NP;i++){
    vec4 A = uPadA[i], B = uPadB[i]; float r = A.z*((B.z>.5 && B.z<1.5) ? .62 : 1.);
    vec2 v = p - A.xy - (uSim > .5 ? texelFetch(uPS, ivec2(i,0), 0).xy : vec2(0.)); float d = length(v);
    if(d > (B.z > 1.5 ? r*3.8 : r*1.4 + .03)) continue;
    if(B.z > 1.5){                                                                          // soft shadow of the rocks on the water
      vec2 sc = A.xy + normalize(A.xy + 1e-4)*r*.6; vec2 sz = vec2(r*3.3, r*3.3*.953);
      vec2 us = (p - sc - vec2(.028,-.04))/sz + .5; if(A.x < 0.) us.x = 1. - us.x;
      if(us.x > 0. && us.x < 1. && us.y > 0. && us.y < 1.) col = mix(col, col*L3(vec3(.35,.52,.47), vec3(.34,.50,.66)), textureLod(uRock, us, 3.).a*.6);
      continue; }   // rock: long soft shadow on the water
    float sh = 1. - smoothstep(r-.014, r+.02, length(v - vec2(.016,-.026)));
    col = mix(col, col*L3(vec3(.42,.6,.55), vec3(.48,.7,.74)), sh*.7);
    if(B.z < .5){
      float bm = vn(normalize(v+1e-5)*2.2 + B.w*5.);
      float arc = max(ring(d, r*1.1, .0017), ring(d, r*1.2, .0014)*step(.5,bm)) * step(.4,bm);
      col = mix(col, vec3(1.), arc*.5);
    }
  }
  // small leaves crowding the edges of the pond
  { float e = length(p/vec2(asp*.5,.5)); float dens = smoothstep(.8, 1.12, e);
    for(int k=0;k<2;k++){
      float sc2 = k==0 ? 19. : 27.;
      vec2 g = p*sc2 + float(k)*17.3, id = floor(g), f = fract(g) - .5; float hh = h21(id + float(k)*3.1);
      vec2 off = (h22(id+5.5)-.5)*.35; vec2 ff = R(hh*6.283)*(f-off);
      float lf = length(ff*vec2(1.,2.6));
      float on = step(hh, dens*(.35 + 1.2*fbm(p*3.+float(k)*5.)));
      float cc = h21(id+2.2);
      vec3 lc = mix(L3(vec3(.05,.26,.17), vec3(.12,.46,.28)), L3(vec3(.30,.66,.26), vec3(.45,.80,.30)), step(.55,cc));
      col = mix(col, lc, on*(1.-smoothstep(.2,.24,lf)));
    } }
  float landM = 0.;
  for(int k=0;k<3*NP;k++){                                   // pass 1: lily pads, pass 2: flowers, pass 3: rocks and grass
    int i = k % NP; vec4 A = uPadA[i], B = uPadB[i]; float r = A.z; float rockX = 0.;
    if((B.z > 1.5 ? 2 : (B.z > .5 ? 1 : 0)) != k/NP) continue;
    vec2 pof = vec2(0.);
    if(uSim > .5){ vec4 q0 = texelFetch(uPS, ivec2(i,0), 0), q1 = texelFetch(uPS, ivec2(i,1), 0); pof = q0.xy; rockX = q1.x; r *= 1. + .35*q1.z; }
    vec2 v = p - A.xy - pof; float d = length(v);
    if(d > (B.z > 1.5 ? r*3.8 : r*1.12)) continue;
    float a = atan(v.y, v.x) - A.w - rockX; a = mod(a + PI, 2.*PI) - PI;
    if(B.z > 1.5){                                          // rocks + grass: a painted sprite (pond-rocks.webp) standing in the water at the frame edge
      vec2 sc = A.xy + normalize(A.xy + 1e-4)*r*.6; float W = r*3.3; vec2 sz = vec2(W, W*.953);
      vec2 uv = (p - sc)/sz + .5; if(A.x < 0.) uv.x = 1. - uv.x;
      if(uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.){
        vec4 sp = texture(uRock, uv);                                                          // premultiplied
        vec2 uw = (uv - .5)*.955 + .5, uw2 = (uv - .5)*.915 + .5;
        float halo = clamp(textureLod(uRock, uw, 1.).a - textureLod(uRock, uw2, 1.).a*1.0, 0., 1.)*(1. - sp.a);   // thin wet line where the water laps the edge
        col = mix(col, vec3(.9,1.,.97), halo*.55);
        // colour-match to the painted pond: pull the lime toward emerald, tame saturation, a little cel posterising, dark pad-style outline
        vec3 sc2 = sp.rgb/max(sp.a, .001); float lu = dot(sc2, vec3(.3,.59,.11));
        sc2 = mix(vec3(lu), sc2, .9)*vec3(.86,.99,.94);
        sc2 = mix(sc2, floor(sc2*7. + .5)/7., .45);
        sc2 = mix(sc2, L3(vec3(.05,.2,.2), vec3(.1,.3,.3)), .06)*1.1;
        vec2 ro = vec2(PX*2.4)/sz; float ad = 0.;
        for(int q=0;q<8;q++){ float qa = float(q)*.7854; ad = max(ad, texture(uRock, uv + vec2(cos(qa), sin(qa))*ro).a); }
        col = mix(col, L3(vec3(.02,.09,.07), vec3(.04,.14,.1)), clamp(ad - sp.a, 0., 1.)*.85);   // outline just outside the silhouette
        col = col*(1. - sp.a) + sc2*sp.a;
        landM = max(landM, max(sp.a, ad*.9));
      }
    } else if(B.z < .5){                                           // lily pad: wobbly outline, notch cut out, veins and yellow mottling
      float ph = B.w*6.283;
      float edge = r*(1. + .08*sin(a*2.+ph) + .055*sin(a*3.+ph*1.7) + .03*sin(a*5.+ph*2.3));
      float nr = d/edge;
      float inside = cov(d - edge) * st((abs(a) - B.x)*d, 0., PX);
      vec3 dk = L3(vec3(.13,.48,.30), vec3(.20,.55,.26)) * (.78 + .32*B.y);
      vec3 lt = L3(vec3(.46,.80,.44), vec3(.62,.86,.36)) * (.88 + .2*B.y);
      float m = fbm(v*6. + B.w*9.);
      float lgt = .42*m + .36*(dot(normalize(v+1e-5), normalize(vec2(-.55,.8)))*.5+.5)*smoothstep(.2,1.,nr) + .22*(1.-nr);
      vec3 pc = mix(dk, lt, smoothstep(.25,.75,lgt));
      float sp = abs(fract(a/(2.*PI)*9. + B.y*3. + .5) - .5)/(9./(2.*PI)) * d;
      float vein = (1. - smoothstep(PX*.4, PX*1.4, sp)) * smoothstep(.05,.16,nr) * (1. - .3*nr);
      pc = mix(pc, L3(vec3(.95,.55,.14), vec3(.98,.70,.22)), vein*.8);
      float yb2 = st(fbm(v*13.+B.w*7.), .56, .025) * smoothstep(.5,.92,nr);
      pc = mix(pc, L3(vec3(.66,.66,.16), vec3(.84,.86,.26)), yb2*.85);
      pc = mix(pc, L3(vec3(.9,.5,.12), vec3(.98,.7,.2)), cov(d - r*.014));
      pc = mix(pc, pc*.62, st(nr,.97,.02));
      col = mix(col, pc, inside);
    } else {                                                // lotus flower
      float nr = d/r; vec3 c = col; float aa = a;
      float l1 = petalLayer(aa, d, 9., r, 0.), l2 = petalLayer(aa, d, 7., r*.74, .5), l3 = petalLayer(aa, d, 5., r*.5, .2);
      vec3 pOut = mix(L3(vec3(.95,.55,.74), vec3(1.,.65,.78)), vec3(1.,.93,.96), smoothstep(.35,1.,nr)*.9);
      vec3 pMid = mix(vec3(.95,.40,.62), vec3(1.,.80,.88), smoothstep(.2,.8,nr/.74)*.8);
      vec3 pIn  = mix(vec3(.90,.25,.45), vec3(1.,.72,.82), smoothstep(.1,.7,nr/.5)*.8);
      c = mix(c, pOut*(.85 + .15*B.y), l1); c = mix(c, pMid, l2); c = mix(c, pIn, l3);
      c = mix(c, c*.62, l1 * (1. - smoothstep(0.,PX*1.8, abs(d - r*(1. - .8*pow(abs(fract((aa)/(2.*PI)*9.)-.5)*2.,1.1))))));
      c = mix(c, vec3(1.,.74,.20), cov(d - r*.15)); c = mix(c, vec3(.95,.38,.12), cov(d - r*.075));
      col = mix(col, c, max(l1, 0.));
    }
  }
  // drifting petals
  for(int i=0;i<NT;i++){
    vec4 A = uPet[i]; vec2 v = R(-A.z)*(p - A.xy); float s = A.w;
    if(abs(v.x) > s*2. + .01 || abs(v.y) > s*2. + .01) continue;
    float e = length(vec2(v.x/(s*1.8), v.y/s)) - 1.; float cv2 = cov(e*s)*(1. - landM);
    vec2 vs = R(-A.z)*(p - A.xy - vec2(.006,-.009)); float sh = cov((length(vec2(vs.x/(s*1.8), vs.y/s)) - 1.)*s);
    col = mix(col, col*.6, sh*.45*(1.-cv2)*(1.-landM));
    col = mix(col, mix(vec3(1.,.55,.70), vec3(1.,.82,.88), smoothstep(-s*1.8, s*1.8, v.x)), cv2);
  }
  // glints
  { vec2 g = p*7.5 + vec2(uT*.02, 0.); vec2 id = floor(g), f = fract(g) - .5; float hh = h21(id); vec2 off = (h22(id+2.2)-.5)*.5; f -= off;
    float tw = pow(max(0., sin(uT*1.7 + hh*40.)), 10.) * step(.72, hh);
    float star = (1. - smoothstep(0., .035, min(abs(f.x), abs(f.y)))) * (1. - smoothstep(.0,.26,length(f)));
    col += star*tw*L3(vec3(.45,.42,.2), vec3(.5,.5,.45)); }
  { vec2 g = p*15. + vec2(uT*.03, uT*.015); vec2 id = floor(g), f = fract(g) - .5; float hh = h21(id+8.1); f -= (h22(id+4.4)-.5)*.5;
    float dot1 = (1. - smoothstep(.04,.09,length(f))) * step(.72, hh) * (.55 + .45*sin(uT*1.2 + hh*50.));
    col = mix(col, L3(vec3(.55,1.,.35), vec3(.95,1.,.75)), dot1*L3(vec3(.8), vec3(.55))); }
  { vec2 g = p*8.; vec2 id = floor(g), f = fract(g) - .5; float hh = h21(id+1.7); f -= (h22(id+9.)-.5)*.4;
    float aa = mod(atan(f.y,f.x) - hh*6.283 + PI, 2.*PI) - PI;
    float dsh = ring(length(f)/8., .036, .0011) * step(abs(aa), .9) * step(.78, hh) * (.5 + .5*sin(uT*.5 + hh*30.));
    col = mix(col, vec3(.9,1.,.95), dsh*.6); }
  // light shaft, vignette, calm veil behind the headline
  float band = dot(p, normalize(vec2(1.,.55))) - (.12 + .1*sin(uT*.04));
  col += st(.14 - abs(band), 0., .05) * L3(vec3(.05,.045,.02), vec3(.07,.07,.05));
  col *= 1. - .34*smoothstep(.5, 1.05, length(p*vec2(.62,1.)));
  float u = p.x/(asp*.5);
  float calm = max(smoothstep(.45, -.55, u)*.5, asp < 1.1 ? .38 : 0.);
  vec3 calmC = L3(vec3(.035,.12,.09), vec3(.62,.82,.82));
  col = mix(col, calmC, calm*.36);
  o = vec4(col, 1.);
}`;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog;
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.error('home-pond shader error', e); const f = window.MedusaBG['home-hair']; return f ? f.start(cv, reduce) : () => {}; }
    gl.useProgram(prog);
    const U = {}; const u = (n) => (U[n] !== undefined ? U[n] : (U[n] = gl.getUniformLocation(prog, n)));

    /* ---------- wave simulation (GPU): h' = h + (h - hPrev)*damping + c*laplacian(h), ping-pong float textures ---------- */
    const SFS = `#version 300 es
precision highp float;
#define NP ${NP}
uniform sampler2D uS; uniform vec2 tx; uniform float asp; uniform int uNI; uniform vec4 uImp[8]; uniform vec4 uPad[NP];
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy*tx; vec2 s = texture(uS, uv).rg; float h = s.r, hp = s.g;
  float l = texture(uS, uv - vec2(tx.x,0.)).r, r = texture(uS, uv + vec2(tx.x,0.)).r, b = texture(uS, uv - vec2(0.,tx.y)).r, t = texture(uS, uv + vec2(0.,tx.y)).r;
  vec2 p = (uv - .5)*vec2(asp,1.);
  float damp = .9972;
  float e = min(min(uv.x, 1.-uv.x), min(uv.y, 1.-uv.y)); damp -= .06*(1. - smoothstep(0., .022, e));          // waves fade out at the pond edge
  float pad = 0.; for(int i=0;i<NP;i++){ vec4 A = uPad[i]; if(A.z > 0.){ pad = max(pad, 1. - smoothstep(A.z*.8, A.z*1.02, length(p - A.xy))); } }
  damp -= pad*.05;                                                                                   // lily pads soak up waves
  float hn = (h + (h - hp)*damp + .38*(l + r + b + t - 4.*h))*.9993;                                  // tiny leak so no net lift builds up
  for(int i=0;i<8;i++){ if(i>=uNI) break; vec4 m = uImp[i]; vec2 d = p - m.xy; float q2 = dot(d,d)/(m.z*m.z); hn += m.w*(exp(-q2) - exp(-q2/3.24)/3.24); }          // zero-volume splash: bump with a shallow ring round it
  o = vec4(hn, h, 0., 1.);
}`;
    const fext = gl.getExtension('EXT_color_buffer_float'), flin = gl.getExtension('OES_texture_float_linear');
    let simProg = null, sim = null; const SU = {};
    const su = (n) => (SU[n] !== undefined ? SU[n] : (SU[n] = gl.getUniformLocation(simProg, n)));
    if (fext) {
      try {
        simProg = gl.createProgram(); gl.attachShader(simProg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(simProg, sh(gl.FRAGMENT_SHADER, SFS)); gl.linkProgram(simProg);
        if (!gl.getProgramParameter(simProg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(simProg));
      } catch (e) { console.warn('home-pond: wave simulation unavailable, using analytic ripples', e); simProg = null; }
    }
    /* lily pads are heavy, tethered floats: each one is a damped spring (slow, small movement) pushed by the average slope of the water
       under it, rocking a little and heaving up and down. State lives in a 16 x 2 float texture (row 0: offset + velocity, row 1: rock, heave). */
    const PSFS = `#version 300 es
precision highp float;
#define NP ${NP}
uniform sampler2D uH, uP; uniform float asp, uT, dt; uniform vec4 uPad[NP];
out vec4 o;
float hAt(vec2 p){ return texture(uH, p/vec2(asp,1.) + .5).r; }
void main(){
  int i = int(gl_FragCoord.x), row = int(gl_FragCoord.y);
  vec4 s0 = texelFetch(uP, ivec2(i,0), 0), s1 = texelFetch(uP, ivec2(i,1), 0); vec4 A = uPad[i];
  if(A.z <= 0. || A.w > .5){ o = vec4(0.); return; }              // empty slot, or a rock (doesn't move)
  float r = A.z, fi = float(i);
  vec2 c = A.xy + s0.xy; float rho = r*.7;
  float hc = hAt(c), gx = 0., gy = 0., sad = 0.;
  for(int k=0;k<8;k++){ float a = float(k)*.7853982; vec2 d = vec2(cos(a), sin(a)); float h = hAt(c + d*rho); gx += h*d.x; gy += h*d.y; sad += h*d.x*d.y; }
  vec2 grad = vec2(gx, gy)*.25/rho;                              // mean slope of the surface under the pad
  float w = mix(2.6, 1.0, smoothstep(.04, .14, r)), zeta = .85;  // bigger pad = heavier = slower
  if(row == 0){
    vec2 force = 1.6*grad + .012*vec2(sin(uT*.33 + fi*1.3), cos(uT*.27 + fi*2.1));       // waves + a lazy drift
    vec2 v = s0.zw, off = s0.xy;
    v += (force - 2.*zeta*w*v - w*w*off)*dt; off += v*dt; off = clamp(off, vec2(-.06), vec2(.06));
    o = vec4(off, v);
  } else {
    float rw = s1.y, rot = s1.x, vz = s1.w, z = s1.z; float wz = w*1.5;
    rw += (2.2*sad/(rho*rho)*.25 - 2.*zeta*w*rw - w*w*rot)*dt; rot += rw*dt; rot = clamp(rot, -.25, .25);
    vz += (140.*hc - 2.*zeta*wz*vz - wz*wz*z)*dt; z += vz*dt; z = clamp(z, -1., 1.);
    o = vec4(rot, rw, z, vz);
  }
}`;
    let padProg = null, pstate = null; const PU = {};
    const pu = (n) => (PU[n] !== undefined ? PU[n] : (PU[n] = gl.getUniformLocation(padProg, n)));
    if (fext) { try { padProg = gl.createProgram(); gl.attachShader(padProg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(padProg, sh(gl.FRAGMENT_SHADER, PSFS)); gl.linkProgram(padProg); if (!gl.getProgramParameter(padProg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(padProg)); } catch (e) { console.warn('home-pond: pad physics unavailable', e); padProg = null; } }
    function freePads() { if (!pstate) return; pstate.t.forEach((t) => gl.deleteTexture(t)); pstate.f.forEach((f) => gl.deleteFramebuffer(f)); pstate = null; }
    function createPads() {
      freePads(); if (!padProg) return;
      const t = [], f = [];
      for (let i = 0; i < 2; i++) {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NP, 2, 0, gl.RGBA, gl.FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); t.push(tex); f.push(fb);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); pstate = { t, f, i: 0 };
    }
    function stepPads(dt) {
      if (!sim || !pstate) return;
      const rd = pstate.i, wr = 1 - rd;
      gl.useProgram(padProg); gl.bindFramebuffer(gl.FRAMEBUFFER, pstate.f[wr]); gl.viewport(0, 0, NP, 2);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim.t[sim.i]); gl.uniform1i(pu('uH'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pstate.t[rd]); gl.uniform1i(pu('uP'), 1);
      gl.uniform1f(pu('asp'), asp); gl.uniform1f(pu('uT'), clock); gl.uniform1f(pu('dt'), Math.min(dt, .033)); gl.uniform4fv(pu('uPad'), padSim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pstate.i = wr; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(prog); gl.activeTexture(gl.TEXTURE0);
    }
    let simAcc = 0;
    /* the rock + grass picture (static sprite, premultiplied alpha, mip-mapped) */
    const rockTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, rockTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const rockImg = new Image(); let rockOk = true;
    rockImg.onload = () => {
      if (!rockOk) return;
      gl.bindTexture(gl.TEXTURE_2D, rockTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rockImg);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    };
    rockImg.src = ROCK_URL;
    const IMPQ = [];                                                         // pending water disturbances: {x, y, r, a, t}
    const padSim = new Float32Array(NP * 4);
    function freeSim() { if (!sim) return; sim.t.forEach((t) => gl.deleteTexture(t)); sim.f.forEach((f) => gl.deleteFramebuffer(f)); sim = null; }
    function createSim() {
      freeSim(); freePads(); if (!simProg) return;
      const sh2 = 256, sw2 = Math.max(128, Math.min(640, Math.round(sh2 * asp)));
      const IF = flin ? gl.RGBA32F : gl.RGBA16F, TY = flin ? gl.FLOAT : gl.HALF_FLOAT;
      const t = [], f = [];
      for (let i = 0; i < 2; i++) {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, IF, sw2, sh2, 0, gl.RGBA, TY, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { console.warn('home-pond: float framebuffer incomplete, using analytic ripples'); gl.bindFramebuffer(gl.FRAMEBUFFER, null); t.forEach((x) => gl.deleteTexture(x)); f.forEach((x) => gl.deleteFramebuffer(x)); gl.deleteTexture(tex); gl.deleteFramebuffer(fb); return; }
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); t.push(tex); f.push(fb);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      sim = { w: sw2, h: sh2, t, f, i: 0 }; createPads();
    }
    const pushImp = (x, y, r, a, delay = 0) => { IMPQ.push({ x, y, r, a, t: clock + delay }); };
    function stepSim() {
      if (!sim) return;
      const due = []; for (let i = IMPQ.length - 1; i >= 0 && due.length < 8; i--) if (IMPQ[i].t <= clock) due.push(IMPQ.splice(i, 1)[0]);
      const imp = new Float32Array(32); due.forEach((m, i) => imp.set([m.x, m.y, m.r, m.a], i * 4));
      const rd = sim.i, wr = 1 - sim.i;
      gl.useProgram(simProg); gl.bindFramebuffer(gl.FRAMEBUFFER, sim.f[wr]); gl.viewport(0, 0, sim.w, sim.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim.t[rd]); gl.uniform1i(su('uS'), 0);
      gl.uniform2f(su('tx'), 1 / sim.w, 1 / sim.h); gl.uniform1f(su('asp'), asp); gl.uniform1i(su('uNI'), due.length); gl.uniform4fv(su('uImp'), imp); gl.uniform4fv(su('uPad'), padSim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      sim.i = wr; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(prog);
    }

    /* ---------- scene state (all in "scene units": height = 1, x spans +-aspect/2, y up) ---------- */
    const rnd = (a, b) => a + Math.random() * (b - a);
    let W = 0, H = 0, asp = 1;
    const fishA = new Float32Array(NF * 4), fishB = new Float32Array(NF * 4), fishC = new Float32Array(NF * 4);
    const rip = new Float32Array(NR * 4), padA = new Float32Array(NP * 4), padB = new Float32Array(NP * 4), pet = new Float32Array(NT * 4);
    for (let i = 0; i < NR; i++) rip[i * 4 + 2] = -99;
    let ripI = 0;
    const addRip = (x, y, s, delay = 0) => {
      if (sim) {                                                                                 // real waves: a drop shakes the surface a few times, giving a train of rings
        const n = Math.round(1 + 5 * Math.min(1, s)), r = .011 + .008 * Math.min(1, s);
        for (let k = 0; k < n; k++) pushImp(x, y, r, (k % 2 ? -.85 : 1) * 1.1 * s * Math.pow(.85, k), delay + k * .1);
        return;
      }
      const k = ripI++ % NR; rip[k * 4] = x; rip[k * 4 + 1] = y; rip[k * 4 + 2] = clock + delay; rip[k * 4 + 3] = s;   // analytic fallback
    };

    let clock = 0, nFish = 6;
    const kinds = [0, 0, 2, 1, 0, 3, 1];
    const fish = [];
    const makeFish = (i) => ({ x: rnd(-asp * .4, asp * .4), y: rnd(-.35, .35), th: rnd(0, 6.283), tv: 0, v: i < 2 ? rnd(.05, .075) : rnd(.07, .11), len: i < 2 ? rnd(.25, .29) : rnd(.11, .17), ph: rnd(0, 6.28), seed: Math.random(), kind: kinds[i % kinds.length], boost: 0, curv: 0, wake: rnd(0, 2) });
    const food = { x: 0, y: 0, until: -1 };
    const ptr = { x: 0, y: 0, in: false, lastRip: 0, px: 9, py: 9 };

    const mulberry = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    /* layout follows the reference picture: x,y,radius in scene units (height = 1) measured from a 1.5:1 frame; left items hang off the left edge, right items off the right edge */
    const PADS = [
      [-.469, .405, .135, 0], [.42, .462, .11, 0], [.497, .265, .11, 0], [.29, .283, .08, 0], [.478, .105, .065, 0], [.52, -.12, 0, 0],
      [.428, -.298, .13, 0], [-.572, .077, .085, 0], [-.685, -.13, .098, 0], [-.43, -.28, .14, 0], [-.58, -.46, .12, 2], [.62, -.43, .09, 0],
      [-.676, .368, .066, 1], [-.582, .462, .047, 1], [-.43, -.4, .056, 1], [.516, -.477, .06, 1]
    ];
    function layout() {
      const rg = mulberry(20261217), pads = [], sc = asp < 1.3 ? Math.max(.55, asp / 1.5) : 1;
      for (let i = 0; i < NP; i++) {
        const t = PADS[i], x = (t[0] < 0 ? t[0] + .75 - asp / 2 : t[0] - .75 + asp / 2), flower = t[3] === 1, rock = t[3] === 2;
        pads.push({ x: asp < 1.3 ? x * (1 + (1.3 - asp) * .25) : x, y: t[1], r: t[2] * sc, flower, rock, rot: rg() * 6.283, notch: .1 + rg() * .14, tone: rg(), ph: rg() });
      }
      pads.forEach((q, i) => { padA.set([q.x, q.y, q.r, q.rot], i * 4); padB.set([q.notch, q.tone, q.rock ? 2 : q.flower ? 1 : 0, q.ph], i * 4); });
      pads.forEach((q, i) => { const L = Math.hypot(q.x, q.y) || 1, ox = q.rock ? q.x / L * q.r * .6 : 0, oy = q.rock ? q.y / L * q.r * .6 : 0; padSim.set([q.x + ox, q.y + oy, q.r * (q.flower ? .6 : q.rock ? 1.7 : .95), q.rock ? 1 : 0], i * 4); });
      layout.pads = pads;
    }
    const petals = Array.from({ length: NT }, () => ({ x: rnd(-.9, .9), y: rnd(-.5, .5), rot: rnd(0, 6.28), s: rnd(.007, .012), vx: rnd(-.004, .004), vy: rnd(-.004, .004), ph: rnd(0, 6.28) }));

    const SCALE_MAX = 1;
    function build() {
      const dpr = Math.min(devicePixelRatio || 1, SCALE_MAX);
      W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; asp = W / H;
      const px = W * H * dpr * dpr, k = px > 1.7e6 ? Math.sqrt(1.7e6 / px) : 1;        // keep the shader's pixel count in check on big screens
      cv.width = Math.max(2, Math.round(W * dpr * k)); cv.height = Math.max(2, Math.round(H * dpr * k));
      gl.viewport(0, 0, cv.width, cv.height);
      nFish = FISH_ON ? (asp < 1.1 ? 4 : 7) : 0;
      while (fish.length < NF) fish.push(makeFish(fish.length));
      layout(); createSim();
    }

    const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    function simulate(dt) {
      const hx = asp * .5 + .08, hy = .58, now = clock;
      for (let i = 0; i < nFish; i++) {
        const f = fish[i];
        f.tv += (Math.random() - .5) * dt * 5; f.tv *= 1 - Math.min(1, dt * 1.6); f.tv = Math.max(-.8, Math.min(.8, f.tv));
        let want = 0;
        if (Math.abs(f.x) > hx - .1 || Math.abs(f.y) > hy - .1) want += wrapA(Math.atan2(-f.y, -f.x) - f.th) * 1.8;
        let boost = 0;
        if (now < food.until) {
          const dx = food.x - f.x, dy = food.y - f.y, dd = Math.hypot(dx, dy);
          if (dd < .7) { want += wrapA(Math.atan2(dy, dx) - f.th) * 3; boost = dd > .05 ? .9 : -.5; if (dd < .06 && Math.random() < dt * 1.4) addRip(f.x, f.y, .35); }
        }
        if (ptr.in) {
          const dx = f.x - ptr.x, dy = f.y - ptr.y, dd = Math.hypot(dx, dy);
          if (dd < .22) { want += wrapA(Math.atan2(dy, dx) - f.th) * 3.2; boost = Math.max(boost, 1.2); }
        }
        for (let j = 0; j < nFish; j++) if (j !== i) { const g = fish[j], dx = f.x - g.x, dy = f.y - g.y, dd = Math.hypot(dx, dy); if (dd < f.len * .8) want += wrapA(Math.atan2(dy, dx) - f.th) * 1.4; }
        const turn = f.tv + want; f.th += turn * dt * .9; f.curv += (turn * 2.2 + Math.sin(f.ph * .3 + f.seed * 6) * .9 - f.curv) * Math.min(1, dt * 3);
        f.boost += (boost - f.boost) * Math.min(1, dt * 2.5);
        const sp = Math.max(.012, f.v * (1 + f.boost));
        f.x += Math.cos(f.th) * sp * dt; f.y += Math.sin(f.th) * sp * dt;
        f.ph += dt * (3.4 + sp * 26);
        f.wake -= dt; if (f.wake < 0 && sp > .09) { addRip(f.x + Math.cos(f.th) * f.len * .45, f.y + Math.sin(f.th) * f.len * .45, .28); f.wake = rnd(.9, 1.7); }
        fishA.set([f.x, f.y, f.th, f.len], i * 4); fishB.set([f.ph, f.seed, f.kind, .75 + Math.min(1.1, sp * 7)], i * 4); fishC.set([Math.max(-1.5, Math.min(1.5, f.curv)), 0, 0, 0], i * 4);
      }
      for (const q of petals) {
        q.x += (q.vx + Math.sin(clock * .3 + q.ph) * .003) * dt * 2; q.y += (q.vy + Math.cos(clock * .27 + q.ph) * .003) * dt * 2; q.rot += dt * .08;
        if (q.x > asp * .5 + .05) q.x = -asp * .5 - .05; if (q.x < -asp * .5 - .05) q.x = asp * .5 + .05; if (q.y > .55) q.y = -.55; if (q.y < -.55) q.y = .55;
      }
      petals.forEach((q, i) => pet.set([q.x, q.y, q.rot, q.s], i * 4));
      const pads = layout.pads;                                                                           // pads bob on the water
      
    }

    /* ---------- input ---------- */
    const toScene = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / r.height, -(e.clientY - r.top - r.height / 2) / r.height, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
    const onMove = (e) => { const [x, y, inside] = toScene(e); ptr.in = inside; if (!inside) return; ptr.x = x; ptr.y = y; const now = performance.now(); if (now - ptr.lastRip > 200 && Math.hypot(x - ptr.px, y - ptr.py) > .07) { if (sim) pushImp(x, y, .018, .12); else addRip(x, y, .3); ptr.lastRip = now; ptr.px = x; ptr.py = y; } };
    const onDown = (e) => { const [x, y, inside] = toScene(e); if (!inside || e.target.closest('a,button')) return; addRip(x, y, .5); addRip(x, y, .25, .3); food.x = x; food.y = y; food.until = clock + 4.5; };
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true });

    /* ---------- loop ---------- */
    build();
    window.__pondPads = () => { if (!pstate) return 'no pad state'; const b = new Float32Array(NP * 8); gl.bindFramebuffer(gl.FRAMEBUFFER, pstate.f[pstate.i]); gl.readPixels(0, 0, NP, 2, gl.RGBA, gl.FLOAT, b); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const r = []; for (let i = 0; i < 12; i++) r.push([b[i * 4].toFixed(4), b[i * 4 + 1].toFixed(4), 'rock', b[NP * 4 + i * 4].toFixed(3), 'z', b[NP * 4 + i * 4 + 2].toFixed(3)].join(' ')); return r; };   // debug
    window.__pondSim = () => { if (!sim || !flin) return 'no sim / half float'; const n = sim.w * sim.h * 4, b = new Float32Array(n); gl.bindFramebuffer(gl.FRAMEBUFFER, sim.f[sim.i]); gl.readPixels(0, 0, sim.w, sim.h, gl.RGBA, gl.FLOAT, b); gl.bindFramebuffer(gl.FRAMEBUFFER, null); let mx = -9, mn = 9, neg = 0, nan = 0, sum = 0; for (let i = 0; i < n; i += 4) { const v = b[i]; if (v !== v) { nan++; continue; } mx = Math.max(mx, v); mn = Math.min(mn, v); if (v < -1e-6) neg++; sum += v; } return { w: sim.w, h: sim.h, max: mx, min: mn, neg, nan, mean: sum / (sim.w * sim.h), g: b[1], mid: Array.from(b.slice((sim.w * 128 + 160) * 4, (sim.w * 128 + 160) * 4 + 8)) }; };   // debug
    window.__pondFish = fish;                       // debug hook (inspect / pose the fish from the console)
    for (let i = 0; i < 40; i++) simulate(.05);     // let the fish settle into their wandering
    const draw = () => {
      gl.uniform2f(u('uRes'), cv.width, cv.height); gl.uniform1f(u('uT'), clock); gl.uniform1f(u('uLight'), SAME_POND_BOTH_MODES ? 0 : (LIGHT ? 1 : 0)); gl.uniform1i(u('uNF'), nFish);
      gl.uniform4fv(u('uFishA'), fishA); gl.uniform4fv(u('uFishB'), fishB); gl.uniform4fv(u('uFishC'), fishC); gl.uniform4fv(u('uRip'), rip);
      gl.uniform4fv(u('uPadA'), padA); gl.uniform4fv(u('uPadB'), padB); gl.uniform4fv(u('uPet'), pet);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rockTex); gl.uniform1i(u('uRock'), 2);
      gl.uniform1f(u('uSim'), sim && pstate ? 1 : 0);
      if (sim && pstate) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pstate.t[pstate.i]); gl.uniform1i(u('uPS'), 1); }
      if (sim) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim.t[sim.i]); gl.uniform1i(u('uH'), 0); gl.uniform2f(u('uHx'), 1 / sim.w, 1 / sim.h); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let raf = 0, last = performance.now(), visible = true, alive = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(cv);
    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, .05); last = now; clock += dt;
      simulate(dt); simAcc = Math.min(simAcc + dt, .05); while (simAcc >= 1 / 60) { simAcc -= 1 / 60; stepSim(); } stepPads(dt); draw();
    }
    if (reduce) { addRip(.1, 0, .6); for (let i = 0; i < 70; i++) { clock += .016; stepSim(); } simulate(.016); draw(); } else raf = requestAnimationFrame(frame);
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduce) draw(); }, 180); };
    addEventListener('resize', onResize);
    return () => {
      alive = false; cancelAnimationFrame(raf); io.disconnect(); clearTimeout(rt);
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('resize', onResize);
      rockOk = false; gl.deleteTexture(rockTex); freeSim();
      const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    };
  }
};

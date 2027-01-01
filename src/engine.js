import { THREE, A, loadAll, clamp, ease, seg } from './lib.js';
import { SHOTS, TRANS, overlayFor } from './shots.js';
import { CAPTIONS } from './captions.js';

export const W = 1080, H = 1920, FPS = 60;
const q = new URLSearchParams(location.search);
const RS = +(q.get('rs') || .75);                 // 3D render scale (captions are drawn at full size)
const rw = Math.round(W * RS), rh = Math.round(H * RS);

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(rw, rh, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const out = document.getElementById('c'); out.width = W; out.height = H;
const ctx = out.getContext('2d');

const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
const hdr = rt(rw, rh, { samples: 2, depthTexture: new THREE.DepthTexture(rw, rh) });
const half = rt(rw >> 1, rh >> 1);
const ldrA = new THREE.WebGLRenderTarget(rw, rh), ldrB = new THREE.WebGLRenderTarget(rw, rh);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadScene = new THREE.Scene();
quadScene.add(quad);
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, uniforms, vs = VS) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
const U = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));

const COC = `
uniform sampler2D tD; uniform float near, far, focus, aper;
float lin(vec2 p){ float d=texture2D(tD,p).x; return near*far/(far-d*(far-near)); }
float coc(vec2 p){ float z=lin(p); return clamp(aper*abs(z-focus)/z,0.,1.); }`;
const blur = pass(`
varying vec2 v; uniform sampler2D tC; uniform vec2 px;
${COC}
void main(){
  float c=coc(v); vec3 sum=texture2D(tC,v).rgb; float w=1.;
  for(int i=1;i<28;i++){
    float r=sqrt(float(i)/28.), a=float(i)*2.39996;
    vec2 p=v+vec2(cos(a),sin(a))*r*px*max(c,.02);
    float k=max(coc(p),c*.25)+.03;
    sum+=min(texture2D(tC,p).rgb,vec3(6.))*k; w+=k;
  }
  gl_FragColor=vec4(sum/w,c);
}`, U({ tC: null, tD: null, px: new THREE.Vector2(), near: .01, far: 50, focus: 1, aper: 0 }));

const comp = pass(`
varying vec2 v; uniform sampler2D tC, tB; uniform float exposure, sat; uniform vec3 tint;
${COC}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec3 sharp=texture2D(tC,v).rgb; vec4 b=texture2D(tB,v);
  float c=max(coc(v), b.a*.7);
  vec3 col=mix(sharp,b.rgb,smoothstep(.04,.22,c));
  vec2 o=1./vec2(540.,960.); vec3 glow=vec3(0.);
  for(int i=0;i<12;i++){ float a=float(i)*.5236; glow+=max(texture2D(tB,v+vec2(cos(a),sin(a))*o*(6.+float(i%3)*7.)).rgb-1.,0.); }
  col+=glow/12.*.45;
  col=aces(col*exposure*tint);
  float l=dot(col,vec3(.2126,.7152,.0722));
  col=mix(vec3(l),col,sat);
  col=pow(col,vec3(1./2.2));
  col=mix(col, col*col*(3.-2.*col), .18);
  float lm=dot(col,vec3(.299,.587,.114));
  col*=mix(vec3(.9,.98,1.12), vec3(1.035,1.,.95), smoothstep(.08,.62,lm));
  vec2 d=v-.5; col*=1.-.55*smoothstep(.28,.78,length(d*vec2(1.05,.9)));
  gl_FragColor=vec4(col,1.);
}`, U({ tC: null, tB: null, tD: null, near: .01, far: 50, focus: 1, aper: 0, exposure: 1, sat: 1, tint: new THREE.Vector3(1, 1, 1) }));

const fin = pass(`
varying vec2 vS; uniform sampler2D tA, tB; uniform float p, time; uniform int mode; uniform vec2 center; uniform float kick, pump;
vec3 zoomS(sampler2D t, vec2 uv, float s, float blur){ vec3 c=vec3(0.); for(int i=0;i<10;i++){ float k=1./(1.+ (s + blur*float(i)/10.)); c+=texture2D(t,center+(uv-center)*k).rgb; } return c/10.; }
vec3 dirS(sampler2D t, vec2 uv, vec2 off, float blur){ vec3 c=vec3(0.); for(int i=0;i<10;i++){ c+=texture2D(t,clamp(uv+off+vec2(0.,blur*(float(i)/10.-.5)),0.,1.)).rgb; } return c/10.; }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 v=(vS-.5)*(1.-kick*.07-pump*.035)+.5+vec2(sin(time*97.),cos(time*83.))*kick*.012; vec3 col; float e=p*p*(3.-2.*p); float bell=sin(p*3.14159);
  vec2 asp=vec2(.5625,1.);
  if(mode==0) col=texture2D(tA,v).rgb;
  else if(mode==1) col=mix(texture2D(tA,v).rgb, texture2D(tB,v).rgb, e);                                   // dissolve
  else if(mode==2) col=mix(zoomS(tA,v,e*2.2,bell*.6), zoomS(tB,v,(1.-e)*-.25,bell*.3), smoothstep(.35,.7,p)); // push in
  else if(mode==3){ float r=length((v-center)*asp), R=e*1.25; float m=1.-smoothstep(R-.02,R+.02,r);        // x-ray circle
      col=mix(texture2D(tA,v).rgb, texture2D(tB,v).rgb, m); col+=vec3(1.,.78,.5)*exp(-pow((r-R)*38.,2.))*bell*.8; }
  else if(mode==4){ vec2 d=(v-center)*asp; float r=length(d); float w=sin(r*70.-p*22.)*exp(-pow((r-e*1.1)*5.,2.))*.035*bell; // ripple
      vec2 uv=v+normalize(d+1e-5)*w/asp; col=mix(texture2D(tA,uv).rgb, texture2D(tB,uv).rgb, smoothstep(-.08,.08,e*1.3-r-.1)); col+=abs(w)*3.; }
  else if(mode==5){ col = p<.5 ? dirS(tA,v,vec2(0.,-e*.9),bell*.35) : dirS(tB,v,vec2(0.,(1.-e)*.9),bell*.35); } // whip down
  else if(mode==6){ col=mix(texture2D(tA,v).rgb, texture2D(tB,v).rgb, smoothstep(.4,.6,p)); col=mix(col, vec3(1.,.83,.58), pow(bell,3.)*.48); } // light flood
  else if(mode==7){ col = zoomS(tA,v,e*1.1,bell*.12)*(1.-smoothstep(.3,.62,p)) + texture2D(tB,v).rgb*smoothstep(.42,.72,p); } // into black glass
  else if(mode==10){ // a water drop falls onto the lens, refracts the picture, and we go through it
    float fall=smoothstep(0.,.45,p), grow=smoothstep(.42,1.,p);
    vec2 c=vec2(.5, mix(1.08,.5,fall*fall)); vec2 d=(v-c)*asp; d.y*=1.-.18*(1.-grow)*fall;
    float R=mix(.07,.11,fall)+grow*grow*1.15, r=length(d)/R;
    if(r<1.){ float z=sqrt(1.-r*r); vec2 q=c+(v-c)*mix(-.55,1.,smoothstep(.55,.95,p))*(.55+.45*r*r);
      vec3 inside=mix(texture2D(tA,clamp(q,0.,1.)).rgb, texture2D(tB,clamp(q,0.,1.)).rgb, smoothstep(.4,.62,p));
      float spec=pow(max(0.,dot(normalize(vec3(d/R,z)),normalize(vec3(-.5,.6,.62)))),60.);
      float rim=pow(r,6.)*(1.-grow);
      col=inside*(1.08-rim*.55)+vec3(.16,.11,.06)*(1.-grow)+vec3(1.,.86,.62)*(spec*.9+rim*smoothstep(0.,-.1,d.y)*.35)*(1.-grow); }
    else col=texture2D(tA,v).rgb*(1.-.25*exp(-pow((r-1.08)*9.,2.))); }
  else if(mode==11){ // power cut: the picture collapses into a glowing wire, dies, then sparks back on
    float off=smoothstep(0.,.34,p), on=smoothstep(.62,1.,p);
    float open = p<.5 ? 1.-off : on;
    float hgt=max(.0025, open*open), wid = p<.5 ? 1.-smoothstep(.34,.48,p) : smoothstep(.50,.64,p);
    vec2 q=vec2(.5+(v.x-.5)/max(wid,.002), .5+(v.y-.5)/hgt);
    float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    vec3 pic = p<.5 ? texture2D(tA,clamp(q,0.,1.)).rgb : texture2D(tB,clamp(q,0.,1.)).rgb;
    float hot=1.-open;
    col=inside*mix(pic, vec3(1.,.82,.5), smoothstep(.75,1.,hot));
    float jag=(h(vec2(floor(v.x*46.),floor(time*30.)))-.5)*.012*step(.48,p);
    float line=exp(-pow((v.y-.5-jag)*150.,2.))*step(abs(v.x-.5),wid*.5)*smoothstep(.6,1.,hot);
    float spark=exp(-dot((v-.5)*vec2(1.,1.78),(v-.5)*vec2(1.,1.78))*900.)*smoothstep(.4,.5,p)*(1.-smoothstep(.5,.62,p));
    col+=vec3(1.,.6,.2)*(line*1.3+spark*2.); }
  else { col = p<.5 ? texture2D(tA,v).rgb : texture2D(tB,v).rgb; }                                          // hard (match cut)
  col*=1.+pump*.22*smoothstep(.15,.75,length(v-.5));
  col.r*=1.+pump*.14;
  col+=vec3(1.,.72,.42)*kick*kick*.16;
  float g=h(v*vec2(1080.,1920.)+fract(time*7.31)*100.)-.5;
  col+=g*.045*(1.-dot(col,vec3(.33))*.6);
  gl_FragColor=vec4(col,1.);
}`, U({ tA: null, tB: null, p: 0, time: 0, mode: 0, center: new THREE.Vector2(.5, .5), kick: 0, pump: 0 }), VS.replace(/\bv\b/g, 'vS'));

function draw(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

const built = new Map();
function get(i) {
  if (!built.has(i)) {
    const s = SHOTS[i].make();
    built.set(i, s);
  }
  return built.get(i);
}
function renderShot(i, t, target, overlay) {
  const s = get(i), def = SHOTS[i];
  const u = clamp((t - def.t0) / (def.t1 - def.t0), -.1, 1.1);
  const o = s.frame(t, u) || {};
  renderer.shadowMap.needsUpdate = true;
  renderer.setRenderTarget(hdr); renderer.autoClear = true; renderer.render(s.scene, s.camera);
  if (overlay) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(overlay.scene, overlay.camera); renderer.autoClear = true; }
  const c = s.camera, set = m => { m.uniforms.tD.value = hdr.depthTexture; m.uniforms.near.value = c.near; m.uniforms.far.value = c.far; m.uniforms.focus.value = o.focus ?? 1; m.uniforms.aper.value = overlay ? 0 : (o.aper ?? .6); };
  set(blur); blur.uniforms.tC.value = hdr.texture; blur.uniforms.px.value.set(46 * RS / rw, 46 * RS / rh); draw(blur, half);
  set(comp); comp.uniforms.tC.value = hdr.texture; comp.uniforms.tB.value = half.texture;
  comp.uniforms.exposure.value = o.exposure ?? 1; comp.uniforms.sat.value = o.sat ?? 1; comp.uniforms.tint.value.fromArray(o.tint ?? [1, 1, 1]);
  draw(comp, target);
}

function captions(t) {
  let chunk = null;
  for (let i = 0; i < CAPTIONS.length; i++) {
    const c = CAPTIONS[i], next = CAPTIONS[i + 1];
    const end = Math.min(c.words.at(-1)[1] + .45, next ? next.words[0][0] - .02 : 99);
    if (t >= c.words[0][0] - .06 && t < end) chunk = c;
  }
  if (!chunk) return;
  const appear = clamp((t - chunk.words[0][0] + .06) / .14);
  ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  let size = 84; const gap = () => size * .3;
  const measure = () => { ctx.font = `700 ${size}px Cairo`; return chunk.words.map(w => ctx.measureText(w[2]).width); };
  let ws = measure(), total = ws.reduce((a, b) => a + b, 0) + gap() * (ws.length - 1);
  while (total > 940) { size -= 3; ws = measure(); total = ws.reduce((a, b) => a + b, 0) + gap() * (ws.length - 1); }
  let x = (W + total) / 2; const y = 270 + (1 - ease(appear)) * 14;
  ctx.globalAlpha = appear;
  chunk.words.forEach((w, i) => {
    const cur = t >= w[0] - .04 && (i === chunk.words.length - 1 || t < chunk.words[i + 1][0] - .04);
    const past = t >= w[0] - .04;
    ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3;
    ctx.fillStyle = cur ? '#ffffff' : past ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.3)';
    ctx.fillText(w[2], x, y);
    if (w[3] && past) {
      const g = seg(t, w[0] - .04, w[0] + .16), bx = x - ws[i] - 14, by = y - size * .68, bw = ws[i] + 28, bh = size * 1.38;
      ctx.shadowColor = 'rgba(20,110,255,.6)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#3b95ff'; ctx.lineWidth = 3; ctx.strokeRect(bx + bw * (1 - g), by, bw * g, bh);
      ctx.fillStyle = '#3b95ff';
      if (g > .98) for (const [hx, hy] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) ctx.fillRect(hx - 6, hy - 6, 12, 12);
    }
    x -= ws[i] + gap();
  });
  ctx.restore();
}

// hand lands, wrist flops, clot, signal dies, friend wakes / heartbeats inside the vessel
const KICKS = [.42, 3.04, 4.90, 15.72, 34.72], PUMPS = [3.82, 4.30, 4.90];
window.renderAt = async t => {
  let i = SHOTS.findIndex(s => t < s.t1); if (i < 0) i = SHOTS.length - 1;
  // transition window around a boundary
  let tr = null;
  for (let k = 0; k < TRANS.length; k++) {
    const b = SHOTS[k].t1, d = TRANS[k].d;
    if (t >= b - d / 2 && t < b + d / 2) tr = { k, p: (t - (b - d / 2)) / d, ...TRANS[k] };
  }
  fin.uniforms.time.value = t;
  const hit = (list, decay) => list.reduce((m, h) => t >= h ? Math.max(m, Math.exp(-(t - h) * decay)) : m, 0);
  fin.uniforms.kick.value = hit(KICKS, 13); fin.uniforms.pump.value = hit(PUMPS, 7);
  if (tr) {
    const ov = tr.overlay ? overlayFor(tr.overlay, tr.p) : null;
    const mode = ov ? 8 : tr.mode;
    if (mode === 8) { renderShot(tr.p < .5 ? tr.k : tr.k + 1, t, ldrA, ov); fin.uniforms.mode.value = 0; }
    else { renderShot(tr.k, t, ldrA); renderShot(tr.k + 1, t, ldrB); fin.uniforms.mode.value = mode; }
    fin.uniforms.p.value = tr.p; fin.uniforms.center.value.set(...(tr.center || [.5, .5]));
  } else { renderShot(i, t, ldrA); fin.uniforms.mode.value = 0; }
  fin.uniforms.tA.value = ldrA.texture; fin.uniforms.tB.value = ldrB.texture;
  draw(fin, null);
  ctx.drawImage(renderer.domElement, 0, 0, W, H);
  captions(t);
  // free far-away shots
  for (const k of built.keys()) if (k < i - 1) built.delete(k);
};
window.frameData = async t => { await window.renderAt(t); return out.toDataURL('image/jpeg', .94); };

(async () => {
  const f = new FontFace('Cairo', 'url(/node_modules/@fontsource/cairo/files/cairo-arabic-700-normal.woff2)');
  const f2 = new FontFace('Cairo', 'url(/node_modules/@fontsource/cairo/files/cairo-latin-700-normal.woff2)');
  for (const x of [f, f2]) { await x.load(); document.fonts.add(x); }
  await loadAll(renderer);
  window.ready = true;
})().catch(e => { console.error(e.stack || e.message || e); window.failed = String(e); });

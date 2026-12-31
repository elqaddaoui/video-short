// Inside-the-body shots (anatomy from Z-Anatomy, procedural tissue detail).
import { THREE, A, BGU, V, mesh, std, phys, newScene, sun, clamp, lerp, ease, seg, vlerp, fbm, noise3, rng, wall } from './lib.js';
import { PI, cam, look } from './shots_bed.js';

/* ---------- tissue building blocks ---------- */
function canvasTex(w, h, fn, rep) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, col = fn(x / w, y / h);
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); t.anisotropy = 4;
  return t;
}
const cache = {};
const tnoise = (x, y, fx, fy, s) => { // tileable in y (around the tube)
  const a = y * PI * 2; return fbm(x * fx, Math.cos(a) * fy + s, Math.sin(a) * fy);
};
export function fibreTex(kind) {
  if (cache[kind]) return cache[kind];
  const pal = { nerve: [[214, 168, 96], [250, 222, 160]], muscle: [[74, 14, 12], [150, 48, 34]], vessel: [[92, 8, 8], [170, 26, 20]], fascia: [[60, 26, 16], [120, 62, 38]] }[kind];
  const map = canvasTex(1024, 256, (u, v) => {
    const s = tnoise(u, v, 5, 9, 1) * .6 + tnoise(u, v, 14, 22, 4) * .4;
    const band = kind === 'nerve' ? .12 * Math.sin(u * 420 + tnoise(u, v, 8, 3, 2) * 9) : 0;
    const k = clamp(.5 + s * .9 + band);
    return pal[0].map((c, i) => c + (pal[1][i] - c) * k);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = canvasTex(1024, 256, (u, v) => { const k = 128 + 100 * tnoise(u, v, 6, 26, 8) + 40 * tnoise(u, v, 60, 40, 3); return [k, k, k]; });
  return cache[kind] = { map, bump };
}
export const tissue = (kind, o = {}) => {
  const t = fibreTex(kind);
  return phys({ map: t.map, bumpMap: t.bump, bumpScale: o.bump ?? 2.5, roughness: o.rough ?? .42, clearcoat: o.cc ?? .45, clearcoatRoughness: .28, sheen: .4, sheenColor: new THREE.Color(kind === 'nerve' ? 0xffc070 : 0x902010), ...(o.extra || {}) });
};
/** tube along a curve whose radius / flattening can be animated */
export class Tube {
  constructor(parent, pts, radius, mat, { seg: n = 260, rad = 40, lumps = .05, seed = 1 } = {}) {
    this.curve = Array.isArray(pts) ? new THREE.CatmullRomCurve3(pts) : pts;
    this.n = n; this.rad = rad; this.radius = radius; this.lumps = lumps; this.seed = seed;
    this.g = new THREE.TubeGeometry(this.curve, n, radius, rad, false);
    this.frames = this.curve.computeFrenetFrames(n, false);
    this.mesh = mesh(this.g, mat, parent); this.shape();
  }
  /** squash(u) -> [scaleUp, scaleSide, yOffset] */
  shape(squash) {
    const p = this.g.attributes.position, up = V(0, 1, 0), T = V(), S = V(), U = V(), o = V();
    for (let i = 0; i <= this.n; i++) {
      const u = i / this.n, c = this.curve.getPointAt(u); this.curve.getTangentAt(u, T);
      S.crossVectors(T, up).normalize(); U.crossVectors(S, T).normalize();
      const [sy, sx, dy] = squash ? squash(u, c) : [1, 1, 0];
      for (let j = 0; j <= this.rad; j++) {
        const a = j / this.rad * PI * 2;
        const l = 1 + this.lumps * fbm(u * 26 + this.seed, Math.cos(a) * 2.2, Math.sin(a) * 2.2);
        o.copy(c).addScaledVector(U, Math.sin(a) * this.radius * l * sy).addScaledVector(S, Math.cos(a) * this.radius * l * sx);
        p.setXYZ(i * (this.rad + 1) + j, o.x, o.y + dy, o.z);
      }
    }
    p.needsUpdate = true; this.g.computeVertexNormals();
  }
}
/** travelling impulse written into a material's emissive along the tube's u coordinate */
export function addPulse(mat) {
  const uni = { uHead: { value: -1 }, uW: { value: .06 }, uGain: { value: 1 }, uStop: { value: 2 }, uNoise: { value: 0 }, uTime: { value: 0 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'varying vec2 vU;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vU = uv;');
    sh.fragmentShader = 'varying vec2 vU; uniform float uHead,uW,uGain,uStop,uNoise,uTime;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float d = (vU.x - uHead)/uW;
      float g = d>0. ? exp(-d*d*6.) : exp(-d*d*.35);
      if(uNoise>0.){ float s=floor(uTime*14.); float cell=floor(vU.x*38.);
        float r=fract(sin(cell*91.7+s*37.3)*43758.5); g = step(.78,r)*(1.-abs(fract(vU.x*38.)-.5)*2.)*uNoise*1.6 + g*(1.-uNoise); }
      g *= 1. - smoothstep(uStop-.02, uStop+.005, vU.x);
      totalEmissiveRadiance += vec3(1.,.58,.16)*g*uGain*2.4;`);
  };
  mat.customProgramCacheKey = () => 'pulse';
  return uni;
}
function strands(parent, curve, n, r, spread, mat, seed) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2 + R() * .5, d = spread * (.8 + R() * .35), pts = [];
    for (let k = 0; k <= 14; k++) {
      const u = k / 14, c = curve.getPointAt(u), T = curve.getTangentAt(u), S = V().crossVectors(T, V(0, 1, 0)).normalize(), U = V().crossVectors(S, T);
      const w = a + u * 1.6 + fbm(u * 3, i, 0) * .8;
      pts.push(c.addScaledVector(S, Math.cos(w) * d).addScaledVector(U, Math.sin(w) * d));
    }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, r * (.6 + R() * .8), 8, false), mat, parent);
  }
}
export function cavity(o = {}) {
  const scene = newScene({ envI: o.envI ?? .12, bg: 0x0a0403 });
  scene.fog = new THREE.FogExp2(0x140604, o.fog ?? .28);
  sun(scene, V(-2, 2.5, 1.5), 0xffd0a0, o.key ?? 2.0, V(), 2.2);
  sun(scene, V(2.5, .5, -2), 0xff7040, 3.0, V(), 1, 0);
  sun(scene, V(.5, -2, 1), 0x7a2a20, .9, V(), 1, 0);
  return scene;
}
/** muscle bundles around the work volume */
function muscleBed(scene, axis = 'z', seed = 7) {
  const R = rng(seed), mat = tissue('muscle', { rough: .5, cc: .3 });
  for (let i = 0; i < 16; i++) {
    const a = -PI * .95 + i / 15 * PI * .9 + (R() - .5) * .2, d = 1.25 + R() * .5, pts = [];
    for (let k = 0; k <= 6; k++) {
      const z = -5 + k * 1.5;
      pts.push(V(Math.cos(a) * d * (1.15) + fbm(k, i, 1) * .2, Math.sin(a) * d + fbm(k, i, 5) * .2 - .1, z));
    }
    const t = new Tube(scene, pts, .27 + R() * .2, mat, { seg: 100, rad: 24, lumps: .12, seed: i });
    if (axis === 'x') t.mesh.rotation.y = PI / 2;
  }
}
function fibrils(scene, n, box, seed) {
  const R = rng(seed), mat = tissue('fascia', { rough: .6, cc: .2 });
  for (let i = 0; i < n; i++) {
    const p = V((R() - .5) * box.x, (R() - .5) * box.y, (R() - .5) * box.z), q = p.clone().add(V((R() - .5) * 1.2, (R() - .2) * .8, (R() - .5) * 1.2));
    if (Math.hypot(p.x, p.y) < .55) continue;
    const m = p.clone().add(q).multiplyScalar(.5).add(V(0, -.18, 0));
    mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, m, q), 20, .006 + R() * .008, 6, false), mat, scene, null, false);
  }
}
/** biconcave red cell */
let rbcGeo;
export function rbc() {
  if (rbcGeo) return rbcGeo;
  const pts = [], N = 22;
  const h = r => .5 * Math.sqrt(Math.max(0, 1 - r * r)) * (.207 + 2.0 * r * r - 1.123 * r ** 4);
  for (let i = 0; i <= N; i++) { const r = Math.sin(i / N * PI / 2); pts.push(new THREE.Vector2(r, -h(r))); }
  for (let i = N - 1; i >= 0; i--) { const r = Math.sin(i / N * PI / 2); pts.push(new THREE.Vector2(r, h(r))); }
  rbcGeo = new THREE.LatheGeometry(pts, 36); rbcGeo.computeVertexNormals(); return rbcGeo;
}

const nervePath = () => [V(-.35, -.1, -5), V(.1, .0, -3), V(-.08, .02, -1.4), V(.02, 0, 0), V(.08, .03, 1.4), V(-.1, 0, 3), V(.2, -.05, 5)];

/* ---------- shots ---------- */
export const SHOTS_B = {
  /* 3 — squeezed blood vessel, red cells queueing behind the pinch */
  vessel(t0, t1) {
    const scene = cavity({ fog: .2 });
    muscleBed(scene); fibrils(scene, 70, V(4, 2.4, 6), 3);
    const curve = new THREE.CatmullRomCurve3([V(.12, -.05, -5), V(-.05, 0, -2), V(0, 0, 0), V(.05, 0, 2), V(-.1, 0, 5)]);
    const wallMat = phys({ color: 0xb02a1e, roughness: .2, clearcoat: 1, clearcoatRoughness: .1, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, bumpMap: fibreTex('vessel').bump, bumpScale: 2 });
    const tube = new Tube(scene, curve, .36, wallMat, { seg: 260, rad: 48, lumps: .04 });
    tube.mesh.castShadow = false; tube.mesh.renderOrder = 3;
    const nerve = new Tube(scene, [V(.95, -.3, -5), V(.82, -.18, -1), V(.72, -.12, 0), V(.82, -.2, 1.5), V(1, -.3, 5)], .17, tissue('nerve'), { lumps: .08 });
    const cell = phys({ color: 0xb8120c, roughness: .35, clearcoat: .6, sheen: .5, sheenColor: new THREE.Color(0xff5030), emissive: 0x200000 });
    const N = 190, inst = new THREE.InstancedMesh(rbc(), cell, N); inst.castShadow = inst.receiveShadow = true; scene.add(inst);
    const R = rng(11), cells = Array.from({ length: N }, (_, i) => ({ s: i / N, a: R() * PI * 2, r: Math.sqrt(R()) * .22, rx: R() * 6, ry: R() * 6 }));
    const clampMat = tissue('muscle');
    const press = new Tube(scene, [V(-1.6, .55, .5), V(-.5, .46, .12), V(0, .42, 0), V(.5, .46, -.12), V(1.6, .6, -.5)], .24, clampMat, { lumps: .1 });
    const camera = cam(42), d = new THREE.Object3D();
    return { scene, camera, frame(t, u) {
      const sq = .25 + .55 * seg(t, t0 - .2, t1 - .2);
      const pinch = z => Math.exp(-z * z / .12) * sq;
      tube.shape((_, c) => [1 - pinch(c.z) * .9, 1 + pinch(c.z) * .25, 0]);
      press.mesh.position.y = .04 - sq * .25;
      cells.forEach((c, i) => {
        // cells advance, then crowd and slow in front of the pinch (at z=0, flowing +z -> -z)
        const speed = .26 * (1 - sq * .8);
        let s = (c.s + (t - t0) * speed * .3) % 1;
        let z = 4 - s * 8; z = z > 0 ? Math.pow(z / 4, 1.35) * 4 : -Math.pow(-z / 4, .8) * 4;
        const k = 1 - pinch(z) * .85, p = curve.getPoint(clamp((z + 5) / 10));
        d.position.set(p.x + Math.cos(c.a) * c.r * (1 + pinch(z) * .2), p.y + Math.sin(c.a) * c.r * k, z);
        d.rotation.set(c.rx + t * .7, c.ry + t * .5, 0); d.scale.setScalar(.105); d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      const k = seg(t, t0 - .25, t1 + .25);
      const rack = seg(t, 4.55, 5.1);
      look(camera, vlerp(V(-2.3, 1.15, 3.5), V(-1.6, .9, 2.8), k), vlerp(V(0, .05, 0), V(.35, -.04, -.1), rack), -.55);
      return { focus: camera.position.distanceTo(vlerp(V(-.05, 0, .25), V(.66, -.05, .1), rack)), aper: 1.1, exposure: 1.15 };
    } };
  },

  /* 4 — orbit the nerve: the real problem */
  orbit(t0, t1) {
    const scene = cavity({ fog: .17, key: 1.6 });
    muscleBed(scene, 'z', 19); fibrils(scene, 90, V(4, 2.4, 7), 5);
    const mat = tissue('nerve', { bump: 3 }); const pu = addPulse(mat);
    const curve = new THREE.CatmullRomCurve3(nervePath());
    new Tube(scene, curve, .26, mat, { seg: 420, rad: 56, lumps: .07 });
    strands(scene, curve, 7, .02, .3, tissue('nerve', { rough: .5 }), 4);
    new Tube(scene, [V(-.95, -.35, -5), V(-.8, -.25, -1), V(-.72, -.3, 1), V(-.95, -.35, 5)], .17, tissue('vessel'), { lumps: .03 });
    strands(scene, curve, 3, .012, .5, tissue('vessel'), 9);
    const key = new THREE.PointLight(0xffc46a, 0, 3, 1.5); key.position.set(.1, .8, .5); scene.add(key);
    const camera = cam(40);
    return { scene, camera, frame(t, u) {
      const lit = seg(t, 5.7, 6.15);
      key.intensity = .25 + lit * 1.6; mat.emissive.setRGB(.11 * lit, .065 * lit, .02 * lit);
      pu.uHead.value = -1;
      const k = seg(t, t0 - .3, t1 + .05);
      const a = lerp(-1.2, -.35, k), r = lerp(4.1, 3.0, k);
      // ends on a level side view with the nerve horizontal: match cut to the cable
      const side = seg(t, t1 - .75, t1);
      const pos = V(Math.sin(a) * r * .9, lerp(1.7, 1.0, k), Math.cos(a) * r).lerp(V(4.3, 1.0, .0), side);
      look(camera, pos, V(0, 0, 0), lerp(-.5, 0, side));
      return { focus: camera.position.distanceTo(V(0, .2, 0)) - .1, aper: .95, exposure: 1.1 };
    } };
  },

  /* 8 — the nerve flattened under the arm's weight; the signal stalls */
  pinch(t0, t1) { return squeezeShot(t0, t1, false); },
  /* 9 — weight lifts, the nerve rounds out and the signal passes */
  release(t0, t1) { return squeezeShot(t0, t1, true); },
};

function squeezeShot(t0, t1, releasing) {
  const scene = cavity({ fog: .18, key: 1.8 });
  const mat = tissue('nerve', { bump: 3 }); const pu = addPulse(mat);
  const curve = new THREE.CatmullRomCurve3([V(-.2, 0, -5), V(0, .02, -2), V(0, 0, 0), V(0, .02, 2), V(.25, 0, 5)]);
  const nerve = new Tube(scene, curve, .27, mat, { seg: 500, rad: 56, lumps: .06 });
  const bed = tissue('fascia', { rough: .55 });
  for (let i = 0; i < 7; i++) new Tube(scene, [V(-1.8 + i * .6, -.68, -5), V(-1.75 + i * .6, -.6, 0), V(-1.8 + i * .6, -.7, 5)], .34, bed, { seg: 80, rad: 20, lumps: .15, seed: i });
  // the weight from above: the arm's bone wrapped in muscle
  const press = new THREE.Group(); scene.add(press);
  const boneMat = phys({ color: 0xcdb394, roughness: .55, clearcoat: .2, bumpMap: fibreTex('fascia').bump, bumpScale: 1.5 });
  new Tube(press, [V(-2.4, .45, .1), V(-.8, .12, .03), V(0, 0, 0), V(.8, .12, -.03), V(2.4, .45, -.1)], .25, boneMat, { lumps: .12 });
  const mm = tissue('muscle');
  for (const [dz, dy, r] of [[-.42, .26, .2], [.45, .3, .18], [0, .42, .24]]) new Tube(press, [V(-2.4, dy + .5, dz * 1.6), V(0, dy, dz), V(2.4, dy + .5, dz * .4)], r, mm, { lumps: .14, seed: dz * 9 });
  fibrils(scene, 60, V(4, 2, 6), 8);
  const camera = cam(42);
  return { scene, camera, frame(t, u) {
    // amount of compression, 0..1
    const c = releasing ? 1 - seg(t, 16.75, 17.45) + Math.sin(clamp((t - 17.3) / .6) * PI * 3) * .05 * (t > 17.3 ? Math.exp(-(t - 17.3) * 4) : 0)
      : seg(t, 12.9, 13.85);
    nerve.shape((_, p) => { const g = Math.exp(-p.z * p.z / .16) * c; return [1 - g * .74, 1 + g * .62, -g * .12]; });
    press.position.y = lerp(.9, .235, c);
    pu.uW.value = .045; pu.uStop.value = 2; pu.uGain.value = 1;
    const zU = .5;
    if (!releasing) {
      // signals travel from the far end; once squeezed they die at the pinch
      const per = .85, ph = ((t - 12.55) % per) / per;
      let head = lerp(.18, .86, ph);
      pu.uStop.value = c > .55 ? zU - .025 : 2;
      pu.uGain.value = 1.1 - .45 * seg(t, 14.6, 15.8);
      pu.uHead.value = c > .55 ? Math.min(head, zU - .04 + .012 * Math.sin(t * 30)) : head;
    } else {
      pu.uStop.value = c > .45 ? zU - .025 : 2;
      pu.uHead.value = c > .45 ? zU - .06 : lerp(.3, .9, clamp(((t - 17.55) % .8) / .7));
    }
    const k = seg(t, t0 - .3, t1 + .3);
    const pos = releasing ? vlerp(V(3.0, .2, 1.0), V(3.2, .55, 2.0), k) : vlerp(V(3.6, .6, 2.0), V(3.0, .16, 1.0), k);
    const flood = releasing ? seg(t, t1 - .35, t1) : 0;
    pos.lerp(V(.7, .2, .2), flood);
    look(camera, pos, V(0, lerp(.05, -.02, c), 0), lerp(.62, .5, k) * (1 - flood));
    return { focus: camera.position.distanceTo(V(.15, -.05, 0)), aper: .85, exposure: .95 };
  } };
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, BGU };
import { wearPyjama } from './pyjama.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const seg = (t, a, b) => ease((t - a) / (b - a));
export const vlerp = (a, b, t) => a.clone().lerp(b, t);
export function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

export function noise3(x, y, z) {
  const h = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = v => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
           l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}
export const fbm = (x, y, z) => noise3(x, y, z) * .6 + noise3(x * 2.3, y * 2.3, z * 2.3) * .28 + noise3(x * 5.1, y * 5.1, z * 5.1) * .12;

/* ---------- assets ---------- */
export const A = { tex: {}, gltf: {}, hdr: {} };
const texLoader = new THREE.TextureLoader();
async function tex(url, srgb = true, flip = false, rep = 0) {
  const t = await texLoader.loadAsync(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.flipY = flip; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
  return t;
}
export async function loadAll(renderer) {
  const M = '/assets/models/', T = M + 'tex/';
  const gl = new GLTFLoader();
  for (const [k, u] of Object.entries({
    man: M + 'man.glb', friend: M + 'friend.glb', anatomy: M + 'anatomy.glb',
    nightstand: '/assets/props/painted_wooden_nightstand/painted_wooden_nightstand.gltf',
    clock: '/assets/props/alarm_clock_01/alarm_clock_01.gltf',
    drawer: '/assets/props/vintage_wooden_drawer_01/vintage_wooden_drawer_01.gltf',
    plant: '/assets/props/potted_plant_04/potted_plant_04.gltf',
    books: '/assets/props/book_encyclopedia_set_01/book_encyclopedia_set_01.gltf',
    lightbulb: '/assets/props/lightbulb_01/lightbulb_01.gltf',
  })) A.gltf[k] = await gl.loadAsync(u);
  const names = {
    skin_man: 'young_lightskinned_male_diffuse', skin_friend: 'young_darkskinned_male_diffuse', eye: 'brown_eye',
    brows: 'eyebrow006', lashes: 'eyelashes02', teeth: 'teeth', tongue: 'tongue01_diffuse',
    hair_man: 'short02_diffuse', hair_friend: 'short04_diffuse', cloth_man: 'male_casualsuit04_diffuse', cloth_friend: 'male_casualsuit02_diffuse',
  };
  for (const [k, f] of Object.entries(names)) A.tex[k] = await tex(T + f + '.png');
  A.tex.cloth_man_n = await tex(T + 'male_casualsuit04_normal.png', false);
  A.tex.cloth_friend_n = await tex(T + 'male_casualsuit02_normal.png', false);
  const P = '/assets/textures/';
  A.tex.linen_n = await tex(P + 'rough_linen_nor.jpg', false, true, 4);
  A.tex.jersey_n = await tex(P + 'cotton_jersey_nor.jpg', false, true, 5);
  A.tex.wood = await tex(P + 'wood_table_001_diff.jpg', true, true, 1);
  A.tex.wood_n = await tex(P + 'wood_table_001_nor.jpg', false, true, 1);
  A.tex.wood_r = await tex(P + 'wood_table_001_rough.jpg', false, true, 1);
  A.tex.wall = await tex(P + 'beige_wall_001_diff.jpg', true, true, 2);
  const pm = new THREE.PMREMGenerator(renderer), rl = new RGBELoader();
  for (const h of ['hotel_room', 'warm_bar']) A.hdr[h] = pm.fromEquirectangular(await rl.loadAsync(`/assets/hdri/${h}.hdr`)).texture;
  A.paths = await (await fetch(M + 'nerve_paths.json')).json();
  A.pdb = await (await fetch('/assets/models/nav_channel.json')).json();

  // skin micro relief (pores and creases) generated once, deterministic
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const c = cv.getContext('2d'), img = c.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, v = 128 + 70 * noise3(x / 5, y / 5, 1) + 50 * noise3(x / 2.2, y / 2.2, 7) - 60 * Math.max(0, .25 - Math.abs(noise3(x / 14, y / 14, 3))) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v, 0, 255); img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  A.tex.pores = new THREE.CanvasTexture(cv); A.tex.pores.wrapS = A.tex.pores.wrapT = THREE.RepeatWrapping; A.tex.pores.repeat.set(14, 14);
}

/* ---------- scene and light ---------- */
export function newScene(o = {}) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(o.bg ?? 0x0d0806);
  s.environment = A.hdr[o.env || 'hotel_room'];
  s.environmentIntensity = o.envI ?? .28;
  return s;
}
export function sun(scene, pos, color, intensity, target = V(), size = 1.2, map = 1024) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(pos); l.target.position.copy(target); scene.add(l, l.target);
  if (map) {
    l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = 5; l.shadow.blurSamples = 8;
    const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = .05; c.far = 14;
    l.shadow.bias = -.0004; l.shadow.normalBias = .006;
  }
  return l;
}
export function windowLight(scene, pos, target, intensity = 60, color = 0xffc98a) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
  c.filter = 'blur(5px)'; c.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) c.fillRect(52 + i * 80, 30 + j * 68, 70, 58);
  const l = new THREE.SpotLight(color, intensity, 12, .55, .6, 1.6);
  l.position.copy(pos); l.target.position.copy(target); l.map = new THREE.CanvasTexture(cv);
  l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.0005;
  scene.add(l, l.target); return l;
}
export function mesh(geo, mat, parent, pos, shadow = true) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.copy(pos);
  m.castShadow = m.receiveShadow = shadow; parent && parent.add(m); return m;
}
export const std = o => new THREE.MeshStandardMaterial(o);
export const phys = o => new THREE.MeshPhysicalMaterial(o);

/* ---------- humans ---------- */
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
export class Human {
  constructor(kind, tint = 0xffffff) {
    this.root = new THREE.Group();
    this.model = cloneSkinned(A.gltf[kind].scene); this.root.add(this.model);
    const k = kind, T = A.tex;
    const mats = {
      body: phys({ map: T['skin_' + k], roughness: .52, bumpMap: T.pores, bumpScale: .6, sheen: .35, sheenColor: new THREE.Color(0x7a2a18), sheenRoughness: .5, specularIntensity: .45 }),
      eyes: phys({ map: T.eye, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, alphaTest: .5 }),
      brows: std({ map: T.brows, transparent: true, depthWrite: false, roughness: .8, color: 0x3a2a20, alphaTest: .02 }),
      lashes: std({ map: T.lashes, transparent: true, depthWrite: false, roughness: .7, color: 0x221812, alphaTest: .05 }),
      teeth: std({ map: T.teeth, roughness: .3, color: 0xb9ab98, alphaTest: .3 }),
      tongue: std({ map: T.tongue, roughness: .45, color: 0xa56a62 }),
      hair: std({ map: T['hair_' + k], alphaTest: .12, side: THREE.DoubleSide, roughness: .62, color: k === 'man' ? 0x8a6a50 : 0x777777 }),
      cloth: phys({ map: T['cloth_' + k], normalMap: T['cloth_' + k + '_n'], roughness: .88, sheen: .4, sheenColor: new THREE.Color(0x6a5040), color: tint, side: THREE.DoubleSide }),
    };
    this.meshes = {}; this.bones = {};
    this.model.traverse(o => {
      if (o.isMesh || o.isSkinnedMesh) {
        const key = Object.keys(mats).find(n => o.name === n) || o.parent.name;
        o.material = mats[key]; o.castShadow = !['brows', 'lashes', 'eyes'].includes(key); o.receiveShadow = key !== 'brows';
        o.frustumCulled = false; this.meshes[key] = o;
      }
      if (o.isBone) this.bones[o.name] = o;
    });
    wearPyjama(this, kind, A.tex.jersey_n);
    // darken the scalp so no pale skin shows through gaps in the hair cards
    const bg = this.meshes.body.geometry.clone(), bp = bg.attributes.position, col = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i), z = bp.getZ(i);
      const s = Math.max(clamp((y - 1.712) / .016), z < .015 ? clamp((y - 1.66) / .02) : 0);
      col.set([1 - .9 * s, 1 - .93 * s, 1 - .95 * s], i * 3);
    }
    bg.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.meshes.body.geometry = bg; mats.body.vertexColors = true;
    this.rest = {}; for (const [n, b] of Object.entries(this.bones)) this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone() };
    this.reset();
  }
  reset() {
    for (const [n, b] of Object.entries(this.bones)) { b.quaternion.copy(this.rest[n].q); b.position.copy(this.rest[n].p); }
    for (const m of Object.values(this.meshes)) if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
    this.root.updateMatrixWorld(true); return this;
  }
  morph(name, v) { for (const [key, m] of Object.entries(this.meshes)) { if (key === 'teeth' || key === 'tongue') continue; const i = m.morphTargetDictionary?.[name]; if (i !== undefined) m.morphTargetInfluences[i] = v; } }
  blink(v) { this.morph('blinkL', v); this.morph('blinkR', v); }
  wp(n) { this.root.updateMatrixWorld(true); return this.bones[n].getWorldPosition(V()); }
  /** direction given in the character's own frame (x = their left, y = head, z = front) */
  dir(x, y, z) { this.root.updateMatrixWorld(true); return V(x, y, z).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion())).normalize(); }
  setWorldQ(b, q) { const p = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); b.quaternion.copy(p.multiply(q)); b.updateMatrixWorld(true); }
  turn(n, axisWorld, angle) {
    if (!angle) return this; this.root.updateMatrixWorld(true);
    const b = this.bones[n], q = new THREE.Quaternion().setFromAxisAngle(axisWorld, angle);
    this.setWorldQ(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))); return this;
  }
  /** pitch (+ = nod down), yaw (+ = to own left), roll, all in character space; split over neck and head */
  head(pitch = 0, yaw = 0, roll = 0) {
    for (const n of ['neck_01', 'head']) {
      this.turn(n, this.dir(0, 1, 0), yaw / 2); this.turn(n, this.dir(1, 0, 0), pitch / 2); this.turn(n, this.dir(0, 0, 1), roll / 2);
    } return this;
  }
  spine(pitch = 0, yaw = 0, roll = 0) {
    for (const n of ['spine_01', 'spine_02', 'spine_03']) {
      this.turn(n, this.dir(1, 0, 0), pitch / 3); this.turn(n, this.dir(0, 1, 0), yaw / 3); this.turn(n, this.dir(0, 0, 1), roll / 3);
    } return this;
  }
  aim(n, child, d) {
    const b = this.bones[n], cur = this.wp(child).sub(this.wp(n)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(cur, d.clone().normalize());
    this.setWorldQ(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))); return this;
  }
  limb(a, b, c, target, pole) {
    const S = this.wp(a), E = this.wp(b), H = this.wp(c), l1 = S.distanceTo(E), l2 = E.distanceTo(H);
    const d = target.clone().sub(S), len = clamp(d.length(), .05, (l1 + l2) * .995); d.normalize();
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const elbow = S.clone().addScaledVector(d, x).addScaledVector(p, h);
    this.aim(a, b, elbow.sub(S));
    this.aim(b, c, S.clone().addScaledVector(d, len).sub(this.wp(b)));
    return this;
  }
  arm(s, target, pole) { return this.limb('upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, target, pole); }
  leg(s, target, pole) { return this.limb('thigh_' + s, 'calf_' + s, 'foot_' + s, target, pole); }
  handFrame(s) {
    const f = this.wp('middle_01_' + s).sub(this.wp('hand_' + s)).normalize();
    const side = this.wp('index_01_' + s).sub(this.wp('pinky_01_' + s)).normalize();
    const n = V().crossVectors(f, side).normalize(); if (s === 'r') n.negate();
    return { f, n };
  }
  hand(s, fingers, palm) {
    const cur = this.handFrame(s);
    const basis = (f, n) => { const z = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, V().crossVectors(z, f), z); };
    const q = new THREE.Quaternion().setFromRotationMatrix(basis(fingers.clone().normalize(), palm.clone().normalize()).multiply(basis(cur.f, cur.n).invert()));
    const b = this.bones['hand_' + s];
    this.setWorldQ(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))); return this;
  }
  /** curl: number or {index,middle,ring,pinky,thumb} */
  fingers(s, curl) {
    const { f, n } = this.handFrame(s), axis = V().crossVectors(f, n).normalize();
    ['index', 'middle', 'ring', 'pinky', 'thumb'].forEach((name, i) => {
      let c = typeof curl === 'number' ? curl + (i === 4 ? 0 : i * .06) : (curl[name] ?? 0);
      if (name === 'thumb') c *= .45;
      for (const j of [1, 2, 3]) this.turn(`${name}_0${j}_${s}`, axis, c * (j === 1 ? .8 : 1));
    }); return this;
  }
  /** world positions of skinned vertices (subsampled) */
  points(keys = ['body', 'cloth'], step = 1) {
    this.root.updateMatrixWorld(true);
    const out = [];
    for (const k of keys) {
      const m = this.meshes[k]; m.skeleton.update(); const n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i += step) out.push(m.getVertexPosition(i, V()).applyMatrix4(m.matrixWorld));
    } return out;
  }
  /** tip of the nose: front-most face vertex near the head, relative to the head bone */
  nose() {
    const head = this.wp('head'), front = this.head_front(), up = this.head_up();
    const m = this.meshes.body; m.skeleton.update();
    if (this.noseIdx === undefined) {
      let best = -1e9; const keep = V();
      for (let i = 0; i < m.geometry.attributes.position.count; i++) {
        const p = keep.fromBufferAttribute(m.geometry.attributes.position, i);
        if (p.y > 1.56 && p.y < 1.66 && Math.abs(p.x) < .012 && p.z > best) { best = p.z; this.noseIdx = i; }
      }
    }
    return m.getVertexPosition(this.noseIdx, V()).applyMatrix4(m.matrixWorld);
  }
  head_q() { this.root.updateMatrixWorld(true); const q = this.bones.head.getWorldQuaternion(new THREE.Quaternion()); if (!this.restHeadQ) { const s = cloneSkinned(A.gltf.man.scene); s.updateMatrixWorld(true); s.traverse(o => { if (o.name === 'head' && o.isBone) this.restHeadQ = o.getWorldQuaternion(new THREE.Quaternion()).invert(); }); } return q.multiply(this.restHeadQ); }
  head_front() { return V(0, 0, 1).applyQuaternion(this.head_q()); }
  head_up() { return V(0, 1, 0).applyQuaternion(this.head_q()); }
  facePoint(y = 1.62, z = .12) { // point given in rest-pose model space, following the head bone
    this.root.updateMatrixWorld(true);
    if (!this.restHeadP) { const s = cloneSkinned(A.gltf.man.scene); s.updateMatrixWorld(true); s.traverse(o => { if (o.name === 'head' && o.isBone) this.restHeadP = o.getWorldPosition(V()); }); }
    return this.wp('head').add(V(0, y, z).sub(this.restHeadP).applyQuaternion(this.head_q()));
  }
}

/* ---------- bedding ---------- */
export const linen = (color = 0xb9a48c) => phys({ color, roughness: .93, normalMap: A.tex.linen_n, normalScale: new THREE.Vector2(.55, .55), sheen: .5, sheenColor: new THREE.Color(0xc8a47c), sheenRoughness: .7 });
export class Sheet {
  constructor(parent, { w = 2.2, d = 2.7, nx = 150, nz = 190, color, center = V(0, 0, .54), wrinkle = .012, hw = .9, zEnd = 1.74 } = {}) {
    const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2); g.translate(center.x, center.y, center.z);
    this.g = g; this.base = g.attributes.position.array.slice();
    for (let i = 0; i < this.base.length; i += 3) {
      const x = this.base[i] - center.x, z = this.base[i + 2];
      this.base[i + 1] += wrinkle * fbm(x * 4, z * 4, 2) + wrinkle * .9 * Math.pow(1 - Math.abs(noise3(x * 7 + z * 2, z * 2.5, 5)), 4);
    }
    for (let i = 0; i < this.base.length; i += 3) {
      const rx = this.base[i] - center.x, ox = Math.abs(rx) - hw, oz = this.base[i + 2] - zEnd;
      if (ox > 0) { this.base[i] = center.x + Math.sign(rx) * (hw + .028 * (1 - Math.exp(-ox * 30))); this.base[i + 1] -= ox; }
      if (oz > 0) { this.base[i + 2] = zEnd + .028 * (1 - Math.exp(-oz * 30)); this.base[i + 1] -= oz; }
    }
    g.attributes.position.array.set(this.base); g.computeVertexNormals();
    this.mesh = mesh(g, linen(color), parent);
  }
  /** push the sheet down where points press into it */
  press(points, radius = .07, soft = .9) {
    const p = this.g.attributes.position.array, cell = radius, grid = new Map();
    for (const q of points) { const k = Math.floor(q.x / cell) + ',' + Math.floor(q.z / cell); const v = grid.get(k); if (v === undefined || q.y < v.y) grid.set(k, q); }
    for (let i = 0; i < p.length; i += 3) {
      const x = this.base[i], y = this.base[i + 1], z = this.base[i + 2];
      let low = y, pull = 0;
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const q = grid.get((cx + a) + ',' + (cz + b)); if (!q) continue;
        const r = Math.hypot(q.x - x, q.z - z) / (radius * 2); if (r >= 1) continue;
        const depth = (y - (q.y - .006)); if (depth > 0) pull = Math.max(pull, depth * (r < .35 ? 1 : 1 - ease((r - .35) / .65) * soft));
      }
      p[i + 1] = low - pull;
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
/** duvet: height field draped over the given points between z0 and z1 */
export function duvet(parent, points, { x0 = -.9, x1 = .9, z0 = .35, z1 = 2.0, color = 0x6e4028, spread = 3, smooth = 14, folds = 1, map = null } = {}) {
  const nx = 90, nz = 100, h = new Float32Array((nx + 1) * (nz + 1)).fill(.012);
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  for (const q of points) {
    const i = Math.round((q.x - x0) / dx), j = Math.round((q.z - z0) / dz);
    for (let a = -spread; a <= spread; a++) for (let b = -spread; b <= spread; b++) {
      const I = i + a, J = j + b; if (I < 0 || J < 0 || I > nx || J > nz) continue;
      const k = J * (nx + 1) + I; h[k] = Math.max(h[k], q.y + .022 - Math.hypot(a * dx, b * dz) * (spread > 3 ? .42 * Math.hypot(a, b) / spread : .25));
    }
  }
  let cur = h;
  for (let it = 0; it < smooth; it++) {
    const nxt = cur.slice();
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
      const k = j * (nx + 1) + i, avg = (cur[k - 1] + cur[k + 1] + cur[k - nx - 1] + cur[k + nx + 1]) / 4;
      nxt[k] = Math.max(avg, h[k] - .004);
    }
    cur = nxt;
  }
  for (let it = 0; it < 16; it++) {
    const nxt = cur.slice();
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
      const k = j * (nx + 1) + i;
      nxt[k] = Math.max((cur[k - 1] + cur[k + 1] + cur[k - nx - 1] + cur[k + nx + 1]) / 4, h[k] - .022);
    }
    cur = nxt;
  }
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k);
    const fold = folds * (.016 * fbm(x * 6, z * 3.5, 9) + .02 * Math.pow(1 - Math.abs(noise3(x * 3 + z * 4, z * 2 - x, 4)), 5));
    const e = clamp(Math.min(x - x0, x1 - x) / .11), side = e * e * (3 - 2 * e);
    p.setY(k, Math.max(h[k] > .013 ? h[k] - .022 : 0, .006 + (cur[k] + fold - .006) * side));
  }
  g.computeVertexNormals();
  const lip = [];
  for (let i = 0; i <= nx; i += 3) lip.push(V(p.getX(i), p.getY(i), z0 + .006));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 90, .016, 10), linen(0xb9b0a0), parent);
  const m = mesh(g, linen(map ? 0xffffff : color), parent); m.material.side = THREE.DoubleSide; if (map) { m.material.map = map; m.material.sheen = .2; } return m;
}
export function pillow(parent, pos, w = .66, d = .4, h = .13, color = 0xcdbba0, dent = null) {
  let g = new THREE.BoxGeometry(2, 2, 2, 44, 12, 30); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = BGU.mergeVertices(g);
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const edge = Math.pow(Math.max(0, 1 - x * x), .45) * Math.pow(Math.max(0, 1 - z * z), .45);
    let Y = y * h / 2 * (.3 + .7 * edge) + .008 * fbm(x * 3, z * 3, y * 2);
    const X = x * w / 2 * (1 - .06 * z * z), Z = z * d / 2 * (1 - .09 * x * x);
    if (h < .2 && y < 0) Y = y * h * (.26 + .08 * edge);
    if (dent && y > 0) Y -= dent * Math.exp(-(X * X / .012 + Z * Z / .012));
    p.setXYZ(i, X, Y, Z); uv[i * 2] = X * 1.6; uv[i * 2 + 1] = (Z + Y) * 1.6;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals();
  return mesh(g, linen(color), parent, pos);
}
export function wall(parent, pos, w = 6, h = 4, color = 0x6b4a34) {
  return mesh(new THREE.PlaneGeometry(w, h), std({ map: A.tex.wall, color, roughness: .95 }), parent, pos);
}
export function prop(name, parent, pos, scale = 1, ry = 0) {
  const g = A.gltf[name].scene.clone(true); g.position.copy(pos); g.scale.setScalar(scale); g.rotation.y = ry;
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); parent.add(g); return g;
}

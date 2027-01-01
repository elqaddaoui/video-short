// Moroccan pyjamas: long sleeves, sfifa braid on collar, placket, cuffs and hems, knotted buttons (aqad).
// The fabric texture is painted from each texel's rest-pose 3D position, so the trim sits exactly on the edges.
import { THREE, V, clamp, lerp, noise3 } from './lib.js';

const STYLE = {
  man: { cloth: [30, 47, 80], trim: [222, 184, 104], knot: [240, 222, 170] },
  friend: { cloth: [94, 30, 40], trim: [224, 188, 112], knot: [242, 224, 176] },
};
const cache = {};

/** paint a size×size texture: color(p, extra) for every texel covered by the geometry's UVs */
function bake(geo, size, base, extra, prepare) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'); c.fillStyle = `rgb(${base})`; c.fillRect(0, 0, size, size);
  const img = c.getImageData(0, 0, size, size), d = img.data;
  const P = geo.attributes.position, U = geo.attributes.uv, I = geo.index.array, p = V();
  for (let t = 0; t < I.length; t += 3) {
    const id = [I[t], I[t + 1], I[t + 2]];
    const [x0, x1, x2] = id.map(i => U.getX(i) * size), [y0, y1, y2] = id.map(i => U.getY(i) * size);
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(den) < 1e-9) continue;
    const pts = id.map(i => V().fromBufferAttribute(P, i));
    const shade = prepare(pts, id);
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2)) - 1); y <= Math.min(size - 1, Math.max(y0, y1, y2) + 1); y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2)) - 1); x <= Math.min(size - 1, Math.max(x0, x1, x2) + 1); x++) {
        const a = ((y1 - y2) * (x + .5 - x2) + (x2 - x1) * (y + .5 - y2)) / den, b = ((y2 - y0) * (x + .5 - x2) + (x0 - x2) * (y + .5 - y2)) / den, g = 1 - a - b;
        if (a < -.04 || b < -.04 || g < -.04) continue;
        p.set(0, 0, 0).addScaledVector(pts[0], a).addScaledVector(pts[1], b).addScaledVector(pts[2], g);
        const col = shade(p, a, b, g), k = (y * size + x) * 4;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2];
      }
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
const stripes = (s, p) => { const k = 1 + .07 * noise3(p.x * 55, p.y * 55, p.z * 55) + .04 * noise3(p.x * 260, p.y * 260, p.z * 260); return s.cloth.map(v => v * k); };
/** braid band: e = distance from the edge in metres, u = running coordinate */
function braid(s, e, u, thin) {
  if (thin) return e < .006 ? s.trim : null;
  if (e < .012) return Math.sin(u * 900 + e * 900) * Math.sin(u * 900 - e * 900) > .2 ? s.knot : s.trim;
  if (e > .017 && e < .0205) return s.trim;
  return null;
}

/** boundary edges of the garment (neck, cuffs, ankles, top hem) */
function edges(geo) {
  const P = geo.attributes.position, I = geo.index.array, key = i => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
  const n = new Map();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = I[t + e], b = I[t + (e + 1) % 3], k = [key(a), key(b)].sort().join('|');
    const v = n.get(k) || { a, b, c: 0 }; v.c++; n.set(k, v);
  }
  return [...n.values()].filter(v => v.c === 1).map(v => [V().fromBufferAttribute(P, v.a), V().fromBufferAttribute(P, v.b)]);
}

function garment(kind, geo) {
  const s = STYLE[kind];
  const seg = edges(geo).filter(([a, b]) => {
    const y = (a.y + b.y) / 2, x = Math.abs(a.x + b.x) / 2;
    if (kind === 'man' && x > .17 && y > 1.0) return false; // short-sleeve ends: the long sleeve continues under them
    return true;
  });
  const line = new THREE.Line3(), q = V();
  return bake(geo, 2048, s.cloth, null, pts => {
    const box = new THREE.Box3().setFromPoints(pts).expandByScalar(.03);
    const near = seg.filter(([a, b]) => box.intersectsBox(new THREE.Box3().setFromPoints([a, b])));
    return p => {
      // placket with knotted buttons
      if (p.z > .03 && p.y > 1.16 && p.y < 1.47) {
        const ax = Math.abs(p.x), m = (p.y % .06) - .03;
        if (Math.hypot(p.x, m) < .0055) return s.knot;
        if (Math.abs(m) < .0018 && ax < .017) return s.knot;
        if ((ax > .017 && ax < .021)) return s.trim;
      }
      let e = 1, u = 0;
      for (const [a, b] of near) {
        line.set(a, b).closestPointToPoint(p, true, q); const d = q.distanceTo(p);
        if (d < e) { e = d; u = q.x + q.y + q.z; }
      }
      return braid(s, e, u, p.y > .8 && p.y < 1.16 && Math.abs(p.x) < .3) || stripes(s, p);
    };
  });
}

/** long sleeves built from the arm skin, pushed out along the normals (man.glb only has a short-sleeved top) */
function sleeves(model, body) {
  const geo = body.geometry, P = geo.attributes.position, N = geo.attributes.normal, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  model.updateMatrixWorld(true);
  const bones = body.skeleton.bones;
  // rest position of each joint in the mesh's bind space
  const joint = name => { const i = bones.findIndex(b => b.name === name); return V().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert()).applyMatrix4(body.bindMatrixInverse); };
  const arm = {};
  for (const s of ['l', 'r']) arm[s] = { sh: joint('upperarm_' + s), el: joint('lowerarm_' + s), wr: joint('hand_' + s) };
  const dist = new Float32Array(P.count).fill(-1), p = V();
  for (let i = 0; i < P.count; i++) {
    let w = 0, side = 'l';
    for (let k = 0; k < 4; k++) {
      const name = bones[SI.getComponent(i, k)]?.name || '';
      if (/^(upperarm|lowerarm)/.test(name)) { w += SW.getComponent(i, k); side = name.slice(-1); }
      if (/^(hand|index|middle|ring|pinky|thumb)/.test(name)) { w += SW.getComponent(i, k) * .6; side = name.slice(-1); }
    }
    if (w < .45) continue;
    p.fromBufferAttribute(P, i);
    const { el, wr } = arm[side], f = wr.clone().sub(el), t = p.clone().sub(el).dot(f) / f.lengthSq();
    const left = (.93 - t) * f.length(); // metres left before the cuff
    if (left >= 0) dist[i] = left;
  }
  const I = geo.index.array, map = new Map(), index = [], src = [];
  for (let t = 0; t < I.length; t += 3) {
    const id = [I[t], I[t + 1], I[t + 2]];
    if (id.some(i => dist[i] < 0)) continue;
    for (const i of id) { if (!map.has(i)) { map.set(i, src.length); src.push(i); } index.push(map.get(i)); }
  }
  const g = new THREE.BufferGeometry(), n = src.length;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), left = new Float32Array(n);
  src.forEach((i, j) => {
    const off = .0058 + .004 * clamp((dist[i] - .26) / .1);
    p.fromBufferAttribute(P, i).addScaledVector(V().fromBufferAttribute(N, i), off);
    pos.set([p.x, p.y, p.z], j * 3); uv.set([geo.attributes.uv.getX(i), geo.attributes.uv.getY(i)], j * 2); left[j] = dist[i];
    for (let k = 0; k < 4; k++) { si[j * 4 + k] = SI.getComponent(i, k); sw[j * 4 + k] = SW.getComponent(i, k); }
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(index); g.computeVertexNormals(); g.userData.left = left; g.userData.arm = arm;
  return g;
}

/** narrow the old short-sleeve ends down onto the long sleeve, so the join has no step */
function taper(P, sleeve) {
  const S = sleeve.attributes.position, p = V();
  for (const { sh, el } of Object.values(sleeve.userData.arm)) {
    const axis = el.clone().sub(sh), len2 = axis.lengthSq();
    const radial = v => { const t = v.clone().sub(sh).dot(axis) / len2, foot = sh.clone().addScaledVector(axis, t); return { t, foot, r: v.distanceTo(foot) }; };
    const all = [];
    for (let k = 0; k < S.count; k++) { p.fromBufferAttribute(S, k); const q = radial(p); if (q.r < .1 && q.t > 0 && q.t < 1) all.push(q); }
    if (!all.length) continue;
    const start = Math.min(...all.map(q => q.t)), ring = all.filter(q => q.t < start + .15);
    const R = ring.reduce((a, q) => a + q.r, 0) / ring.length + .0025;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      if (Math.sign(p.x) !== Math.sign(el.x) || p.y < 1) continue;
      const q = radial(p), w = clamp((q.t - start + .35) / .35);
      if (!w || q.r > .1 || q.r <= R) continue;
      p.sub(q.foot).multiplyScalar(lerp(1, R / q.r, w)).add(q.foot);
      P.setXYZ(i, p.x, p.y, p.z);
    }
  }
}

export function wearPyjama(human, kind, normalMap) {
  const s = STYLE[kind], cloth = human.meshes.cloth, body = human.meshes.body;
  const C = cache[kind] || (cache[kind] = {});
  if (!C.mat) {
    const mk = map => new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(.25, .25), roughness: .74, sheen: .3, sheenRoughness: .5,
      sheenColor: new THREE.Color(`rgb(${s.cloth.map(v => Math.min(255, Math.round(v * 1.9)))})`), side: THREE.DoubleSide });
    C.mat = mk(garment(kind, cloth.geometry));
    // slightly looser than the original fitted clothes
    const g = cloth.geometry.clone(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * .003, P.getY(i) + N.getY(i) * .003, P.getZ(i) + N.getZ(i) * .003);
    C.geo = g;
    if (kind === 'man') {
      C.arm = sleeves(human.model, body);
      taper(P, C.arm);
      const left = C.arm.userData.left;
      C.armMat = mk(bake(C.arm, 1024, s.cloth, null, (pts, id) => (p, a, b, c) => braid(s, left[id[0]] * a + left[id[1]] * b + left[id[2]] * c, p.x + p.z) || stripes(s, p)));
    }
  }
  cloth.geometry = C.geo; cloth.material = C.mat;
  if (C.arm) {
    const m = new THREE.SkinnedMesh(C.arm, C.armMat);
    m.name = 'sleeves'; m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    body.parent.add(m); m.bind(body.skeleton, body.bindMatrix);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; human.meshes.sleeves = m;
  }
}

// Moroccan bedroom: tadelakt walls, zellige, cedar bed, arched mashrabiya window, brass lanterns, Berber rug.
// Every texture is drawn here on a canvas (deterministic, no third-party images).
import { THREE, BGU, A, V, mesh, std, phys, linen, noise3, fbm, rng } from './lib.js';

const PI = Math.PI;
const lambert = o => new THREE.MeshLambertMaterial(o);
export const FLOOR = -.56;
const cache = {};
function canvasTex(key, w, h, draw, { rx = 1, ry = 1, srgb = true } = {}) {
  let base = cache[key];
  if (!base) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h); base = cache[key] = cv;
  }
  const t = new THREE.CanvasTexture(base); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t;
}
function star(c, x, y, r, inner = .54, n = 8, rot = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, q = i % 2 ? r * inner : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath();
}
function mottle(c, w, h, base, amp, scale) {
  const img = c.createImageData(w, h), [r, g, b] = base;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // periodic in x and y so the texture tiles
    const a = x / w * PI * 2, e = y / h * PI * 2, k = scale;
    const v = 1 + amp * (fbm(Math.cos(a) * k, Math.sin(a) * k + Math.cos(e) * k, Math.sin(e) * k) + .25 * noise3(x / 3, y / 3, 2));
    const i = (y * w + x) * 4; img.data[i] = r * v; img.data[i + 1] = g * v; img.data[i + 2] = b * v; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}
export const plaster = (rx = 2, ry = 1.5, color = 0xffffff) => lambert({ map: canvasTex('plaster', 512, 512, (c, w, h) => mottle(c, w, h, [196, 160, 124], .11, 2.4), { rx, ry }), color });
function zelligeTex(rx, ry) {
  return canvasTex('zellige', 512, 512, (c, w) => {
    const R = rng(11), s = w / 4;
    c.fillStyle = '#cfc3ae'; c.fillRect(0, 0, w, w);
    const pick = a => a[Math.floor(R() * a.length)];
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const x = i * s, y = j * s;
      c.lineWidth = 4; c.strokeStyle = '#cfc3ae';
      c.fillStyle = (i % 4 + j % 4) % 2 ? '#1f4e79' : '#17655c'; star(c, x, y, s * .46, .7); c.fill(); c.stroke();
      c.fillStyle = '#c98a2e'; star(c, x, y, s * .17, .6, 8, PI / 8); c.fill(); c.stroke();
      c.fillStyle = '#e9dfca'; star(c, x + s / 2, y + s / 2, s * .34, .72); c.fill(); c.stroke();
      c.fillStyle = '#8e3424'; star(c, x + s / 2, y + s / 2, s * .14, .7, 4); c.fill(); c.stroke();
      for (const [dx, dy] of [[s / 2, 0], [0, s / 2]]) { c.fillStyle = pick(['#1c3f63', '#235a50', '#1c3f63']); star(c, x + dx, y + dy, s * .17, .99, 4); c.fill(); c.stroke(); }
    }
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .5 ? '255,245,225' : '0,0,0'},.07)`; c.fillRect(R() * w, R() * w, 3, 3); }
  }, { rx, ry });
}
export const zellige = (rx, ry) => std({ map: zelligeTex(rx, ry), roughness: .24, color: 0xcfcfcf });
const carveTex = (rx, ry) => canvasTex('carve', 512, 512, (c, w) => {
  const s = w / 2;
  c.fillStyle = '#6b3d20'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(${i % 2 ? '40,18,6' : '160,100,55'},.14)`; c.lineWidth = 2 + (i % 4); c.beginPath(); const y = i * 3.3; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 14 * Math.sin(i), w * .7, y - 10, w, y); c.stroke(); }
  const line = (col, lw, off) => {
    c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'miter';
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
      const x = i * s + off, y = j * s + off;
      star(c, x, y, s * .44, .76); c.stroke(); star(c, x, y, s * .24, .55); c.stroke();
      star(c, x + s / 2, y + s / 2, s * .3, .42, 4, 0); c.stroke();
      c.beginPath(); c.moveTo(x + s * .44, y); c.lineTo(x + s * .56, y); c.moveTo(x, y + s * .44); c.lineTo(x, y + s * .56); c.stroke();
    }
  };
  line('#241006', 13, 0); line('#b9814a', 4, -4);
}, { rx, ry });
export const cedar = (rx = 1, ry = 1) => std({ map: carveTex(rx, ry), roughness: .4 });
const plainCedar = () => std({ color: 0x4a2713, roughness: .36 });
const brass = () => std({ color: 0xc69a4e, metalness: 1, roughness: .28 });

const rugTex = () => canvasTex('rug', 768, 1024, (c, w, h) => {
  const R = rng(7);
  mottle(c, w, h, [214, 202, 180], .09, 14);
  c.strokeStyle = '#2b211b'; c.lineWidth = 9; c.lineCap = 'round';
  const wob = () => (R() - .5) * 9;
  for (let k = -6; k < 12; k++) for (const dir of [1, -1]) {
    c.beginPath();
    for (let i = 0; i <= 24; i++) { const y = i / 24 * h, x = k * 190 + dir * y * .62; c[i ? 'lineTo' : 'moveTo'](x + wob(), y + wob()); }
    c.stroke();
  }
  for (let i = 0; i < 14000; i++) { c.fillStyle = `rgba(${R() < .5 ? '255,250,235' : '90,70,50'},.28)`; c.fillRect(R() * w, R() * h, 2, 5); }
  c.fillStyle = '#8e3424'; c.fillRect(0, 0, w, 34); c.fillRect(0, h - 34, w, 34);
});

/** ivory woven blanket with Berber bands near both ends */
export const blanketTex = () => canvasTex('blanket', 1024, 1024, (c, w, h) => {
  const R = rng(21);
  mottle(c, w, h, [226, 213, 190], .04, 9);
  const band = (y, t, col) => { c.fillStyle = col; c.fillRect(0, y, w, t); };
  for (const y0 of [70, 770]) {
    band(y0, 12, '#1f3a5f'); band(y0 + 22, 46, '#8e2f22'); band(y0 + 78, 8, '#c98a2e'); band(y0 + 96, 12, '#1f3a5f');
    c.fillStyle = '#ecdfc4';
    for (let x = 20; x < w; x += 44) { star(c, x, y0 + 45, 18, .45, 4); c.fill(); }
    c.strokeStyle = '#8e2f22'; c.lineWidth = 6; c.beginPath();
    for (let x = 0; x <= w; x += 24) c[x ? 'lineTo' : 'moveTo'](x, y0 + 124 + (x / 24 % 2) * 20); c.stroke();
  }
  for (let y = 0; y < h; y += 5) { c.fillStyle = `rgba(90,60,40,${.05 + .04 * R()})`; c.fillRect(0, y, w, 2); }
});

const cushionTex = (key, bg, fg) => canvasTex('cushion' + key, 512, 512, (c, w) => {
  mottle(c, w, w, bg, .08, 8);
  c.strokeStyle = fg; c.lineWidth = 8;
  for (const r of [150, 104]) { star(c, w / 2, w / 2, r, .76); c.stroke(); }
  c.fillStyle = fg; star(c, w / 2, w / 2, 48, .5); c.fill();
  c.lineWidth = 6; c.strokeRect(34, 34, w - 68, w - 68); c.setLineDash([12, 12]); c.strokeRect(58, 58, w - 116, w - 116); c.setLineDash([]);
  for (let y = 0; y < w; y += 4) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y, w, 1); }
});

/** plump square cushion, front face toward +z */
export function cushion(parent, pos, size, depth, tex, ry = 0, rx = -.18, rz = 0) {
  let g = new THREE.BoxGeometry(2, 2, 2, 30, 30, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const e = Math.pow(Math.max(0, 1 - x * x), .42) * Math.pow(Math.max(0, 1 - y * y), .42);
    p.setXYZ(i, x * size / 2 * (1 - .07 * (1 - y * y)), y * size / 2 * (1 - .07 * (1 - x * x)), z * depth / 2 * (.12 + .88 * e));
  }
  g.computeVertexNormals();
  const m = mesh(g, phys({ map: tex, roughness: .72, sheen: .6, sheenColor: new THREE.Color(0xffd9a8), sheenRoughness: .4 }), parent, pos);
  m.rotation.set(rx, ry, rz); return m;
}

/** pointed horseshoe arch outline, width w, straight sides of height hs, base at y=0 */
function archShape(w, hs, grow = 0) {
  const r = w / 2 + grow, s = new THREE.Shape(), a0 = -.42;
  const cy = hs;
  s.moveTo(-w / 2 - grow * .8, -grow);
  s.lineTo(w / 2 + grow * .8, -grow);
  s.lineTo(Math.cos(a0) * r, cy + Math.sin(a0) * r);
  s.absarc(0, cy, r, a0, PI * .36, false);
  s.quadraticCurveTo(r * .2, cy + r * 1.04, 0, cy + r * 1.3);
  s.quadraticCurveTo(-r * .2, cy + r * 1.04, Math.cos(PI * .64) * r, cy + Math.sin(PI * .64) * r);
  s.absarc(0, cy, r, PI * .64, PI - a0, false);
  s.lineTo(-w / 2 - grow * .8, -grow);
  return s;
}
const latticeTex = () => canvasTex('lattice', 512, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#152a55'); g.addColorStop(.6, '#3d5f99'); g.addColorStop(1, '#7c8fb0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(w * .66, h * .2, 34, 0, 7); c.fill();
  const R = rng(3); for (let i = 0; i < 90; i++) c.fillRect(R() * w, R() * h * .55, 3, 3);
  c.strokeStyle = '#2a140a'; const s = 128;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 8; j++) {
    const x = i * s, y = j * s;
    c.lineWidth = 11; star(c, x, y, s * .5, .72); c.stroke(); c.lineWidth = 7; star(c, x, y, s * .2, .6); c.stroke();
  }
});
/** arched window with wooden mashrabiya and a carved plaster surround; base centre at pos, facing +z */
export function archWindow(parent, pos, w = .56, hs = .62, ry = 0) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry; parent.add(g);
  const ring = (grow0, grow1, depth, mat, z) => {
    const s = archShape(w, hs, grow1); s.holes.push(new THREE.Path(archShape(w, hs, grow0).getPoints(40)));
    const m = mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 40 }), mat, g, V(0, 0, z), false);
    return m;
  };
  const pane = new THREE.ShapeGeometry(archShape(w, hs), 40);
  const p = pane.attributes.position, uv = pane.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / (hs + w * .7));
  mesh(pane, new THREE.MeshBasicMaterial({ map: latticeTex(), color: 0x8f9bb5 }), g, V(0, 0, .006), false);
  ring(0, .045, .03, plainCedar(), .008);
  ring(.045, .11, .012, cedar(5, 5), .006);
  ring(.11, .135, .02, zellige(8, 8), .006);
  mesh(new THREE.BoxGeometry(w + .3, .045, .09), plainCedar(), g, V(0, -.03, .04), false);
  return g;
}

const pierceTex = () => canvasTex('pierce', 256, 256, (c, w) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, w); c.fillStyle = '#000';
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { star(c, i * 64, j * 64, 23, .45); c.fill(); star(c, i * 64 + 32, j * 64 + 32, 11, .5, 4); c.fill(); }
}, { srgb: false });
/** brass lantern with amber glass; light inside */
export function lantern(parent, pos, s = 1, intensity = .5, chain = 0) {
  const g = new THREE.Group(); g.position.copy(pos); g.scale.setScalar(s); parent.add(g);
  const B = brass(), add = (geo, mat, y) => mesh(geo, mat, g, V(0, y, 0), false);
  add(new THREE.CylinderGeometry(.062, .062, .13, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .78, .28) }), 0);
  const cage = brass(); cage.alphaMap = pierceTex(); cage.alphaMap.repeat.set(4, 1); cage.alphaTest = .5; cage.side = THREE.DoubleSide;
  add(new THREE.CylinderGeometry(.068, .068, .13, 8, 1, true), cage, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; mesh(new THREE.CylinderGeometry(.004, .004, .136, 6), B, g, V(Math.sin(a) * .069, 0, Math.cos(a) * .069), false); }
  for (const y of [-.067, .067]) add(new THREE.CylinderGeometry(.076, .076, .012, 8), B, y);
  add(new THREE.LatheGeometry([[.076, 0], [.07, .02], [.05, .05], [.02, .066], [.012, .085], [.004, .09], [0, .11]].map(a => new THREE.Vector2(...a)), 8), B, .072);
  add(new THREE.CylinderGeometry(.05, .02, .03, 8), B, -.087);
  add(new THREE.SphereGeometry(.013, 12, 8), B, -.11);
  if (chain) add(new THREE.CylinderGeometry(.003, .003, chain, 5), B, .18 + chain / 2);
  if (intensity) { const l = new THREE.PointLight(0xffa450, intensity, 3.2, 1.7); l.position.copy(pos); parent.add(l); }
  return g;
}

/** moonlight through a mashrabiya lattice */
export function latticeLight(scene, pos, target, intensity, color = 0xb7ccff) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512);
  c.filter = 'blur(3px)'; c.fillStyle = '#fff'; c.save(); c.translate(256, 60); c.beginPath();
  c.moveTo(-130, 380); c.lineTo(-130, 130); c.quadraticCurveTo(-130, 40, 0, 0); c.quadraticCurveTo(130, 40, 130, 130); c.lineTo(130, 380); c.closePath(); c.clip();
  c.fillRect(-140, 0, 280, 400); c.strokeStyle = '#000'; c.lineWidth = 13;
  for (let i = -3; i <= 3; i++) for (let j = 0; j <= 6; j++) { star(c, i * 66, j * 66, 31, .72); c.stroke(); }
  c.restore();
  const l = new THREE.SpotLight(color, intensity, 12, .55, .7, 1.6);
  l.position.copy(pos); l.target.position.copy(target); l.map = new THREE.CanvasTexture(cv);
  l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.0005;
  scene.add(l, l.target); return l;
}

const roundBox = (w, h, d, r) => {
  const g = new THREE.BoxGeometry(w, h, d, 24, 6, 32), p = g.attributes.position, n = g.attributes.normal, v = V(), c = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z)));
    v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
};

/** cedar bed: mattress (top at y = -.055), rails, legs, carved arched headboard */
export function bed(parent, bx = 0) {
  const scene = new THREE.Group(); scene.position.x = bx; parent.add(scene);
  mesh(roundBox(1.84, .22, 2.54, .07), linen(0xd8cfc0), scene, V(0, -.165, .49));
  const wood = plainCedar();
  for (const x of [-.945, .945]) {
    mesh(new THREE.BoxGeometry(.07, .17, 2.62), wood, scene, V(x, -.34, .49));
    mesh(new THREE.BoxGeometry(.012, .11, 2.42), cedar(11, .5), scene, V(x + Math.sign(x) * .04, -.34, .49), false);
    for (const z of [-.82, 1.8]) mesh(new THREE.CylinderGeometry(.045, .032, .3, 12), wood, scene, V(x, FLOOR + .13, z));
  }
  mesh(new THREE.BoxGeometry(1.96, .17, .07), wood, scene, V(0, -.34, 1.8));
  // headboard
  const z = -.88, top = new THREE.Shape();
  top.moveTo(-.98, -.5); top.lineTo(.98, -.5); top.lineTo(.98, .3);
  top.bezierCurveTo(.72, .3, .62, .34, .5, .45); top.bezierCurveTo(.34, .62, .14, .56, 0, .7);
  top.bezierCurveTo(-.14, .56, -.34, .62, -.5, .45); top.bezierCurveTo(-.62, .34, -.72, .3, -.98, .3);
  top.closePath();
  const ext = o => ({ depth: o, bevelEnabled: true, bevelSize: .014, bevelThickness: .012, bevelSegments: 3, curveSegments: 24 });
  mesh(new THREE.ExtrudeGeometry(top, ext(.04)), wood, scene, V(0, 0, z));
  const inner = new THREE.ShapeGeometry(top, 24); inner.scale(.9, .86, 1);
  const uv = inner.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.6, uv.getY(i) * 3.6);
  mesh(inner, cedar(1, 1), scene, V(0, .01, z + .056), false).receiveShadow = true;
  for (const x of [-1.0, 1.0]) {
    mesh(new THREE.CylinderGeometry(.04, .045, .98, 8), wood, scene, V(x, -.08, z + .02));
    mesh(new THREE.SphereGeometry(.05, 16, 12), brass(), scene, V(x, .45, z + .02));
  }
}

function table(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, FLOOR, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(.17, .14, .4, 8), cedar(4, 1), g, V(0, .2, 0));
  mesh(new THREE.CylinderGeometry(.22, .22, .025, 40), brass(), g, V(0, .415, 0));
  return g;
}

export function moroccanRoom(scene) {
  const flat = (w, h, mat, pos, ry = 0, rx = 0) => { const m = mesh(new THREE.PlaneGeometry(w, h), mat, scene, pos, false); m.rotation.set(rx, ry, 0); m.receiveShadow = true; return m; };
  // floor tiles and rug
  flat(5, 6, lambert({ map: zelligeTex(9, 11), color: 0x6a5040 }), V(0, FLOOR, 1), 0, -PI / 2);
  flat(3.0, 3.4, lambert({ map: rugTex(), color: 0xd8ccbc }), V(0, FLOOR + .006, .9), 0, -PI / 2);
  // walls: plaster above a zellige dado with a cedar rail
  const walls = [[V(0, 0, -1.12), 0, 4.2], [V(-2.0, 0, 1), PI / 2, 4.6], [V(2.0, 0, 1), -PI / 2, 4.6]];
  for (const [p, ry, w] of walls) {
    const n = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), ry);
    flat(w, 3.4, plaster(w / 1.4, 2.4), V(p.x, FLOOR + 1.7, p.z), ry);
    flat(w, .68, zellige(w / .56, 1.22), V(p.x, FLOOR + .34, p.z).addScaledVector(n, .004), ry);
    for (const [y, h, mat] of [[.7, .04, plainCedar()], [1.98, .03, plainCedar()], [2.2, .03, plainCedar()]]) {
      const m = mesh(new THREE.BoxGeometry(w, h, .035), mat, scene, V(p.x, FLOOR + y, p.z).addScaledVector(n, .014), false); m.rotation.y = ry;
    }
    flat(w, .19, cedar(w / .19, 1), V(p.x, FLOOR + 2.09, p.z).addScaledVector(n, .01), ry);
  }
  // windows: one behind the bed (right of the sleeper's head), one on each side wall
  archWindow(scene, V(.46, .36, -1.11), .5, .5);
  archWindow(scene, V(1.99, .24, -.35), .52, .62, -PI / 2);
  archWindow(scene, V(-1.99, .24, .35), .52, .62, PI / 2);
  // lanterns
  lantern(scene, V(-.52, .84, -.98), 1.05, .45, .9);
  table(scene, 1.28, -.72); lantern(scene, V(1.28, FLOOR + .56, -.72), 1.1, .5);
  table(scene, -1.3, -.72); lantern(scene, V(-1.3, FLOOR + .56, -.72), 1.1, 0);
  lantern(scene, V(1.72, 1.0, .75), 1.2, 0, .8);
}

export const cushionSet = {
  red: () => cushionTex('r', [132, 36, 28], '#e3b866'),
  blue: () => cushionTex('b', [30, 54, 94], '#d9c9a4'),
  saffron: () => cushionTex('s', [186, 124, 36], '#5a1c14'),
};

/** the same wall (tadelakt over zellige) behind the table-top shots */
export function tableWall(scene, pos, ry = 0) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry; scene.add(g);
  mesh(new THREE.PlaneGeometry(5, 3), plaster(3.5, 2.1, 0x9a8878), g, V(0, 1.5, 0), false);
  mesh(new THREE.PlaneGeometry(5, .34), zellige(9, .61), g, V(0, .17, .004), false);
  mesh(new THREE.BoxGeometry(5, .03, .03), plainCedar(), g, V(0, .355, .012), false);
  return g;
}

const trayTex = () => canvasTex('tray', 1024, 1024, (c, w) => {
  const m = w / 2;
  mottle(c, w, w, [150, 112, 56], .1, 7);
  const ink = (col, lw) => { c.strokeStyle = col; c.lineWidth = lw; };
  for (const [col, lw, o] of [['#3d2a12', 7, 0], ['#d8b06a', 2.5, -3]]) {
    ink(col, lw);
    for (const r of [500, 470, 330, 312, 120]) { c.beginPath(); c.arc(m + o, m + o, r, 0, 7); c.stroke(); }
    for (const r of [290, 215]) { star(c, m + o, m + o, r, .76, 12); c.stroke(); }
    star(c, m + o, m + o, 96, .55); c.stroke();
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; star(c, m + o + Math.cos(a) * 400, m + o + Math.sin(a) * 400, 46, .55, 8, a); c.stroke(); }
  }
});
/** cedar table top with an engraved brass tray (siniya), surface at y = 0 */
export function teaTable(scene, x = 0, z = 0) {
  const map = A.tex.wood.clone(), nor = A.tex.wood_n.clone();
  for (const t of [map, nor]) { t.repeat.set(3.5, 3.5); t.needsUpdate = true; }
  const top = mesh(new THREE.PlaneGeometry(3, 3), phys({ map, normalMap: nor, color: 0x4a2c1c, roughness: .55, clearcoat: .15, clearcoatRoughness: .4 }), scene, V(0, -.004, 0));
  top.rotation.x = -PI / 2;
  const disc = mesh(new THREE.CircleGeometry(.34, 72), phys({ map: trayTex(), color: 0x6f6050, metalness: .75, roughness: .55 }), scene, V(x, -.0015, z), false);
  disc.rotation.x = -PI / 2; disc.receiveShadow = true;
  const rim = mesh(new THREE.TorusGeometry(.34, .006, 10, 90), brass(), scene, V(x, .002, z)); rim.rotation.x = -PI / 2;
}

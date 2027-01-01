import { blanketTex } from './room.js';
// Physical objects that pass in front of the lens to carry a cut.
import { THREE, A, V, mesh, std, phys, linen, fbm, noise3, lerp, ease, clamp } from './lib.js';
const cache = {};
function base() {
  const scene = new THREE.Scene(); scene.environment = A.hdr.hotel_room; scene.environmentIntensity = .25;
  const camera = new THREE.PerspectiveCamera(40, 9 / 16, .05, 10); camera.position.set(0, 0, 2); camera.lookAt(0, 0, 0);
  const l = new THREE.DirectionalLight(0xffc58a, 2.6); l.position.set(-2, 1.2, 1.4); scene.add(l);
  const r = new THREE.DirectionalLight(0xff9a55, 1.2); r.position.set(2, -.5, .2); scene.add(r);
  return { scene, camera };
}
// visible area at z=0: height 1.456, width 0.819
const make = {
  sheet() {
    const o = base();
    const g = new THREE.PlaneGeometry(1.9, 2.0, 120, 120), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setXYZ(i, x + .09 * Math.sin(y * 3.1) + .04 * fbm(x * 3, y * 3, 1), y, .11 * Math.sin(x * 9 + y * 2.5) + .06 * fbm(x * 5, y * 2, 3));
    }
    g.computeVertexNormals();
    const m = mesh(g, linen(0x8c857a), o.scene, null, false); m.material.side = THREE.DoubleSide; m.material.map = blanketTex();
    o.set = k => { m.position.set(lerp(-1.55, 1.55, k), 0, .15); m.rotation.z = lerp(.18, -.08, k); };
    return o;
  },
  drawer() {
    const o = base();
    const wood = phys({ map: A.tex.wood, normalMap: A.tex.wood_n, roughnessMap: A.tex.wood_r, color: 0x9a6a45, clearcoat: .25, clearcoatRoughness: .4 });
    const brass = std({ color: 0xb8894a, metalness: 1, roughness: .28 });
    const front = new THREE.Group(); o.scene.add(front);
    const shape = new THREE.Shape(); const w = .98, h = 1.56; shape.moveTo(-w / 2, -h / 2); shape.lineTo(w / 2, -h / 2); shape.lineTo(w / 2, h / 2); shape.lineTo(-w / 2, h / 2);
    mesh(new THREE.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }), wood, front, V(0, 0, -.08), false);
    for (const [fw, fh, x, y] of [[.78, .025, 0, .6], [.78, .025, 0, -.6], [.025, 1.2, -.39, 0], [.025, 1.2, .39, 0]]) mesh(new THREE.BoxGeometry(fw, fh, .035), wood, front, V(x, y, .03), false);
    const profile = [[0, 0], [.028, 0], [.022, .03], [.03, .05], [.058, .07], [.06, .09], [.045, .108], [0, .115]].map(p => new THREE.Vector2(...p));
    const knob = mesh(new THREE.LatheGeometry(profile, 40), brass, front, V(0, 0, .02), false); knob.rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(.066, .008, 12, 48), brass, front, V(0, 0, .03), false);
    o.set = k => { // slides shut from below, holds, opens upward
      const y = k < .45 ? lerp(-1.6, 0, ease(k / .45)) : k < .55 ? 0 : lerp(0, 1.6, ease((k - .55) / .45));
      front.position.set(0, y, .02);
    };
    return o;
  },
};
export function overlayFor(name, k) { cache[name] ||= make[name](); cache[name].set(k); return cache[name]; }

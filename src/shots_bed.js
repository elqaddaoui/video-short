import { moroccanRoom, bed, cushion, cushionSet, latticeLight, blanketTex } from './room.js';
import { THREE, A, V, mesh, std, phys, Human, Sheet, duvet, pillow, wall, prop, linen, newScene, sun, windowLight,
  clamp, lerp, ease, seg, vlerp, fbm, noise3 } from './lib.js';

export const PI = Math.PI;
export const cam = (fov = 36, near = .02, far = 30) => new THREE.PerspectiveCamera(fov, 9 / 16, near, far);
export function look(c, p, t, roll = 0) { c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); c.rotateZ(roll); }
export function lie(h, z = 1.63, x = 0, y = .12, roll = 0) {
  h.root.quaternion.setFromAxisAngle(V(0, 0, 1), roll).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2));
  h.root.position.set(x, y, z);
}
/** the shared room. Lighting: warm lantern key, cool moonlight through the lattice, amber rim, soft sky fill. */
export function bedroom(o = {}) {
  const bx = o.bedX ?? 0;
  const scene = newScene({ envI: o.envI ?? .08, bg: 0x070608 });
  const sheet = new Sheet(scene, { color: o.sheetColor ?? 0xb7ae9f, wrinkle: .0055, center: V(bx, 0, .54) });
  bed(scene, bx); moroccanRoom(scene);
  cushion(scene, V(bx + -.6, .17, -.74), .36, .15, cushionSet.red(), .12);
  cushion(scene, V(bx + .62, .17, -.74), .36, .15, cushionSet.saffron(), -.14);
  cushion(scene, V(bx + .05, .14, -.78), .3, .12, cushionSet.blue(), 0);
  const w = latticeLight(scene, V(-2.0, 2.2, .5), V(.05, 0, .15), (o.win ?? 9) * 1.2);
  sun(scene, V(-1.3, 1.5, .9), 0xffd0a0, .42, V(0, 0, .2), 1.3);   // key
  sun(scene, V(1.4, .9, -.7), 0xff9048, .7, V(0, .1, .2), 1, 0);  // rim
  sun(scene, V(.7, 1.1, 1.7), 0x90a8dc, .18, V(), 1, 0);           // fill
  scene.add(new THREE.HemisphereLight(0x33406a, 0x3a2416, .32));
  return { scene, sheet, window: w };
}
const relaxed = (h, s, c = .35) => h.fingers(s, c);

export const SHOTS_A = {
  /* 1 — a lifeless hand drops beside the sleeper's face; eyes open */
  hook(t0, t1) {
    const { scene, sheet } = bedroom();
    pillow(scene, V(0, .028, -.03), .62, .42, .14, 0xd6cdbd, .045);
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(38);
    const hit = .42;
    return { scene, camera, frame(t, u) {
      h.reset(); lie(h, 1.63, 0, .14);
      h.head(.18, -1.12, .05);
      const open = seg(t, .82, 1.02);
      h.blink(1 - open + (t > 1.45 && t < 1.55 ? 1 : 0)); h.morph('eyesWide', .8 * seg(t, 1.0, 1.35)); h.morph('browsUp', .7 * seg(t, 1.05, 1.4)); h.morph('mouthOpen', .12 * open);
      const fall = clamp(t / hit), bounce = t > hit ? Math.abs(Math.sin((t - hit) * 16)) * Math.exp(-(t - hit) * 9) * .035 : 0;
      const hy = lerp(.46, .045, fall * fall) + bounce;
      h.arm('r', V(-.36, hy + .02, .2), V(-.8, .4, .7));
      h.hand('r', V(-.35, lerp(-.8, -.06, fall * fall), -1), V(.15, lerp(.2, 1, fall), .1));
      relaxed(h, 'r', lerp(.55, .28, fall) + bounce * 6);
      h.arm('l', V(.3, .14, .75), V(1, .2, 0)); relaxed(h, 'l');
      sheet.press(h.points(['body', 'cloth'], 2), .045);
      const shake = t > hit ? Math.exp(-(t - hit) * 14) * Math.sin((t - hit) * 70) * .006 : 0;
      const k = ease(u * .9 + .05);
      const p = vlerp(V(-1.02, .42, .5), V(-.88, .37, .3), k); p.y += shake;
      look(camera, p, vlerp(V(-.22, .22, .06), V(-.1, .23, -.0), k), -.02);
      return { focus: camera.position.distanceTo(vlerp(V(-.36, .07, .12), h.facePoint(), seg(t, .75, 1.15))), aper: .75, exposure: 1.05 };
    } };
  },

  /* 2 — the good hand lifts the dead wrist and lets it flop */
  lift(t0, t1) {
    const { scene, sheet } = bedroom();
    pillow(scene, V(0, .028, -.03), .62, .42, .14, 0xd6cdbd, .045);
    const h = new Human('man'); scene.add(h.root);
    h.reset(); lie(h, 1.63, 0, .14);
    duvet(scene, h.points(['body', 'cloth'], 3).filter(p => Math.abs(p.x) < .2), { z0: .78, spread: 13, smooth: 110, folds: .3, map: blanketTex() });
    const camera = cam(34);
    const rest = V(-.27, .13, .56), up = V(-.1, .44, .5);
    return { scene, camera, frame(t, u) {
      h.reset(); lie(h, 1.63, 0, .14);
      const lift = seg(t, 1.95, 2.55), rel = 2.78;
      const fall = clamp((t - rel) / .24), b = t > rel + .24 ? Math.abs(Math.sin((t - rel - .24) * 14)) * Math.exp(-(t - rel - .24) * 8) * .03 : 0;
      const k = t < rel ? lift : 1 - fall * fall;
      const wr = vlerp(rest, up, k); wr.y += b;
      h.head(.55, -.25, 0); h.morph('browsWorry', .9); h.morph('mouthOpen', .1);
      h.arm('r', wr, V(-1, .1, .2));
      h.hand('r', V(.45, lerp(-.15, -.9, k), .5), V(0, .2, 1).lerp(V(0, 1, 0), 1 - k));
      relaxed(h, 'r', .3 + .2 * k);
      // left hand pinches the dead wrist from above, then opens
      const away = seg(t, rel, rel + .3);
      const lt = wr.clone().add(V(.085, .055, -.005)).add(V(.07 * away, .1 * away, -.05 * away));
      h.arm('l', lt, V(1, .5, -.2));
      h.hand('l', V(-1, -.35, .05), V(-.15, -1, .1));
      h.fingers('l', { index: lerp(.75, .15, away), middle: lerp(.85, .2, away), ring: lerp(.9, .25, away), pinky: lerp(.95, .3, away), thumb: lerp(.7, .1, away) });
      sheet.press(h.points(['body', 'cloth'], 2), .045);
      const k2 = seg(t, t0 - .2, t1 + .2);
      const push = seg(t, t1 - .3, t1 + .25);
      const tgt = vlerp(V(-.12, .26, .5), rest.clone().add(V(0, -.02, 0)), Math.max(seg(t, rel, rel + .35) * .7, push));
      const pos = vlerp(V(-.62, 1.12, 1.12), V(-.78, .98, .86), k2).lerp(rest.clone().add(V(-.14, .2, .1)), push);
      look(camera, pos, tgt);
      return { focus: camera.position.distanceTo(wr), aper: .6, exposure: 1.0 };
    } };
  },

  /* 7 — overhead: he rolls onto his side, both arms reaching out, knees drawn up */
  roll(t0, t1) {
    const { scene, sheet } = bedroom({ win: 7, sheetColor: 0x9d9282 });
    pillow(scene, V(0, .04, -.07), .66, .4, .13, 0xd6cdbd, .04);
    pillow(scene, V(.4, .024, .5), .56, .8, .075, 0xd6cdbd);              // folded duvet under the arms
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(36);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,200,130,.9)'); g.addColorStop(.28, 'rgba(255,60,20,.6)'); g.addColorStop(.6, 'rgba(255,30,0,.08)'); g.addColorStop(.72, 'rgba(255,90,40,.55)'); g.addColorStop(.82, 'rgba(255,30,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(hot);
    sun(scene, V(1.2, 1.6, .9), 0xbfd0f0, .5, V(0, 0, .4), 1, 0);
    return { scene, camera, frame(t) {
      const k = seg(t, t0 + .15, t0 + 1.1), reachK = seg(t, t0 + .1, t0 + 1.15), low = seg(t, t0, t0 + .7);
      const arc = Math.sin(Math.PI * reachK);                    // the top arm swings over the chest, never through it
      const pose = () => { h.reset(); lie(h, 1.6, lerp(.08, -.02, k), lerp(.14, .17, k), -1.36 * k); };
      pose();
      h.head(lerp(0, .2, k), lerp(0, .12, k), lerp(0, -.14, k)); h.blink(seg(t, t0 + .15, t0 + .5)); h.morph('mouthOpen', .03);
      // knees drawn up towards the front of the body
      h.leg('l', vlerp(V(.12, .1, 1.55), V(-.1, .07, 1.28), k), vlerp(V(0, 1, 0), V(1, .05, -.1), k));
      h.leg('r', vlerp(V(-.12, .1, 1.55), V(-.02, .2, 1.18), k), vlerp(V(0, 1, 0), V(1, .25, -.1), k));
      // lower (left) arm reaches out under the pressure of the chest, upper (right) arm crosses over it
      const sl = h.wp('upperarm_l'), sr = h.wp('upperarm_r');
      h.arm('l', vlerp(V(.36, .08, .62), V(sl.x + .47, .095, sl.z - .17), low), vlerp(V(1, .2, 0), V(0, -.3, 1), low));
      h.hand('l', vlerp(V(.1, 0, 1), V(.75, 0, -.66), low), V(0, 1, 0).lerp(V(0, -1, 0), low)); h.fingers('l', .2);
      const rt = vlerp(V(-.36, .08, .62), V(sr.x + .43, .14, sr.z + .14), reachK); rt.y += .42 * arc; rt.z += .06 * arc;
      h.arm('r', rt, vlerp(V(-1, .2, 0), V(0, .3, 1), reachK).add(V(0, .9 * arc, 0)));
      h.hand('r', vlerp(V(-.1, 0, 1), V(1, -.1, -.05), reachK), V(0, -1, .1)); h.fingers('r', .28);
      sheet.press(h.points(['body', 'cloth'], 2).map(p => V(p.x, p.y - .025 * k, p.z)), .06, .75);
      // pressure glow on the arm that carries the weight
      const on = seg(t, 12.0, 12.35), beat = .75 + .25 * Math.sin((t - 12) * 11);
      hot.position.copy(h.wp('upperarm_l')).lerp(h.wp('lowerarm_l'), .55); hot.position.y += .14;
      hot.material.opacity = on * beat; hot.scale.setScalar(.2 * (.85 + .25 * beat));
      const k2 = seg(t, t0 - .3, t1 + .3);
      const tgt = V(lerp(.08, .2, k2), 0, lerp(.42, .36, k2));
      camera.position.set(tgt.x + .02, lerp(2.55, 2.45, k2), tgt.z + .3);
      camera.up.set(0, 0, -1); camera.lookAt(tgt);
      return { focus: camera.position.distanceTo(tgt) - .12, aper: .25, exposure: 1.0 };
    } };
  },
};

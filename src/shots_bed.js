import { THREE, A, V, mesh, std, phys, Human, Sheet, duvet, pillow, wall, prop, linen, newScene, sun, windowLight,
  clamp, lerp, ease, seg, vlerp, fbm, noise3 } from './lib.js';

export const PI = Math.PI;
export const cam = (fov = 36, near = .02, far = 30) => new THREE.PerspectiveCamera(fov, 9 / 16, near, far);
export function look(c, p, t, roll = 0) { c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); c.rotateZ(roll); }
export function lie(h, z = 1.63, x = 0, y = .12, roll = 0) {
  h.root.quaternion.setFromAxisAngle(V(0, 0, 1), roll).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2));
  h.root.position.set(x, y, z);
}
export function bedroom(o = {}) {
  const scene = newScene({ envI: o.envI ?? .09, bg: 0x0b0705 });
  const sheet = new Sheet(scene, { color: o.sheetColor ?? 0x7d6453 });
  wall(scene, V(0, 1, -1.5), 7, 4, 0x4a3022);
  const w = windowLight(scene, V(-2.2, 2.3, .3), V(0, 0, .1), o.win ?? 9);
  sun(scene, V(-1.6, 1.5, .8), 0xffc795, .55, V(0, 0, .2), 1.3);
  sun(scene, V(1.4, .8, -1.2), 0xff8a45, 1.5, V(0, .1, .2), 1, 0);
  sun(scene, V(.6, 1.2, 1.6), 0x7f95c0, .22, V(), 1, 0);
  return { scene, sheet, window: w };
}
const relaxed = (h, s, c = .35) => h.fingers(s, c);

export const SHOTS_A = {
  /* 1 — a lifeless hand drops beside the sleeper's face; eyes open */
  hook(t0, t1) {
    const { scene, sheet } = bedroom();
    pillow(scene, V(0, .045, -.03), .62, .42, .14, 0xa89176, .045);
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
    pillow(scene, V(0, .045, -.03), .62, .42, .14, 0xa89176, .045);
    const h = new Human('man'); scene.add(h.root);
    h.reset(); lie(h, 1.63, 0, .14);
    duvet(scene, h.points(['body', 'cloth'], 3).filter(p => Math.abs(p.x) < .2), { z0: .78 });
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

  /* 7 — overhead: he rolls over onto his arm */
  roll(t0, t1) {
    const { scene, sheet } = bedroom({ win: 8 });
    pillow(scene, V(-.05, .045, -.03), .72, .42, .14, 0xa89176, .045);
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(36);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,190,110,.95)'); g.addColorStop(.3, 'rgba(255,60,20,.75)'); g.addColorStop(.62, 'rgba(255,30,0,.12)'); g.addColorStop(.72, 'rgba(255,90,40,.6)'); g.addColorStop(.82, 'rgba(255,30,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(hot);
    return { scene, camera, frame(t, u) {
      const k = seg(t, t0 + .1, t0 + 1.0);
      h.reset(); lie(h, 1.63, lerp(.14, -.02, k), .14 + .1 * Math.sin(k * PI * .5) * .7, k * 1.38);
      h.head(.2, -.15 * (1 - k), -.1 * k); h.blink(1); 
      // the right forearm slides under his head; the left arm rests along his side, clear of the torso
      const f = h.facePoint(1.57, .1);
      const path = vlerp(V(-.36, .08, .6), V(f.x - .03, .075, f.z + .07), k); path.x -= Math.sin(k * PI) * .14;
      h.arm('r', path, vlerp(V(-1, .2, 0), V(-.5, 0, 1), k));
      h.hand('r', vlerp(V(-.1, 0, 1), V(.45, .05, -1), k), V(0, 1, 0)); h.fingers('r', .2);
      const hip = h.wp('thigh_l');
      h.arm('l', vlerp(V(.36, .1, .66), hip.clone().add(V(-.12, .1, .04)), k), V(.2, 1, .3)); h.fingers('l', .4);
      // the pressure point: a pulsing heat glow where the head weighs on the arm
      const on = seg(t, 12.0, 12.35), beat = .75 + .25 * Math.sin((t - 12) * 11);
      hot.position.copy(h.wp('lowerarm_r')).lerp(h.wp('hand_r'), .9); hot.position.y = .24; hot.material.opacity = on * beat;
      hot.scale.setScalar(.17 * (.85 + .25 * beat));
      h.leg('r', vlerp(V(-.12, .1, 1.62), V(-.22, .1, 1.5), k), vlerp(V(0, 1, 0), V(-1, 0, 0), k));
      h.leg('l', vlerp(V(.12, .1, 1.62), V(-.34, .2, 1.32), k), vlerp(V(0, 1, 0), V(-1, .5, 0), k));
      const pts = h.points(['body', 'cloth'], 2);
      sheet.press(pts.map(p => V(p.x, p.y - .035 * k, p.z)), .06, .75);
      const k2 = seg(t, t0 - .25, t1 + .25);
      look(camera, vlerp(V(-.42, 2.02, 1.0), V(-.3, 1.5, .62), k2), V(-.1, 0, lerp(.42, .3, k2)), 0);
      camera.up.set(0, 0, -1); camera.lookAt(-.1, 0, lerp(.42, .3, k2));
      return { focus: camera.position.y - .18, aper: .35, exposure: 1.0 };
    } };
  },
};

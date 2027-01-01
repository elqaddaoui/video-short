// Tingling hand, bedside, stroke signs, emergency call and the closing joke.
import { THREE, A, V, mesh, std, phys, Human, Sheet, duvet, pillow, wall, prop, linen, newScene, sun, windowLight,
  clamp, lerp, ease, seg, vlerp, fbm, noise3 } from './lib.js';
import { PI, cam, look, lie, bedroom } from './shots_bed.js';

/* ---------- helpers ---------- */
/** seated on the mattress, pelvis at (x, .1, z) */
function sit(h, x, z, ry = 0) {
  h.reset(); h.root.rotation.set(0, ry, 0); h.root.position.set(x, -.84, z);
  const f = h.dir(0, 0, 1), side = h.dir(1, 0, 0);
  for (const [s, k] of [['l', 1], ['r', -1]]) {
    const hip = h.wp('thigh_' + s);
    h.leg(s, hip.clone().addScaledVector(f, .9).addScaledVector(side, k * .1).add(V(0, -.04, 0)), V(k * .3, 1, 0));
  }
}
/** arm expressed relative to its shoulder in the character frame: out (away from body), up, forward */
function reach(h, s, out, up, fwd, pole) {
  const k = s === 'l' ? 1 : -1, sh = h.wp('upperarm_' + s);
  const t = sh.clone().add(h.dir(1, 0, 0).multiplyScalar(out * k)).add(V(0, up, 0)).add(h.dir(0, 0, 1).multiplyScalar(fwd));
  h.arm(s, t, pole || h.dir(k * .6, -.2, -1));
}
const tip = (h, s) => { const a = h.wp('index_02_' + s), b = h.wp('index_03_' + s); return b.add(b.clone().sub(a).normalize().multiplyScalar(.022)); };
const nightGlow = (scene, p, i = .5) => { const l = new THREE.PointLight(0xffa65a, i, 3, 1.8); l.position.copy(p); scene.add(l); return l; };

/* ---------- phone ---------- */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
export function makePhone() {
  const W = .078, H = .162, g = new THREE.Group();
  const shape = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; };
  mesh(new THREE.ExtrudeGeometry(shape(W, H, .012), { depth: .006, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 4, curveSegments: 16 }),
    phys({ color: 0x2a2624, metalness: .85, roughness: .3, clearcoat: .5 }), g, V(0, 0, -.006));
  const cv = document.createElement('canvas'); cv.width = 540; cv.height = 1120; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const scr = new THREE.PlaneGeometry(W - .006, H - .006);
  mesh(scr, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xcccccc }), g, V(0, 0, .0017), false);
  mesh(scr, phys({ color: 0x000000, roughness: .08, transparent: true, opacity: .12 }), g, V(0, 0, .0019), false);
  const keyXY = i => [110 + (i % 3) * 160, 420 + Math.floor(i / 3) * 140];
  g.keyLocal = k => { const [x, y] = k === 'call' ? [270, 990] : k === 'send' ? [450, 990] : keyXY(KEYS.indexOf(k)); return V((x / 540 - .5) * (W - .006), (.5 - y / 1120) * (H - .006), .002); };
  g.keyWorld = k => { g.updateMatrixWorld(true); return g.keyLocal(k).applyMatrix4(g.matrixWorld); };
  const circle = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  g.dial = (typed, active, calling) => {
    c.fillStyle = '#17110e'; c.fillRect(0, 0, 540, 1120);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.fillStyle = '#fff3e2'; c.font = '700 130px Cairo'; c.fillText(typed, 270, 190);
    if (calling) { c.font = '700 44px Cairo'; c.direction = 'rtl'; c.fillStyle = '#ffb05a'; c.fillText('عيّط دغيا، ما تسناش', 270, 300); c.direction = 'ltr'; }
    KEYS.forEach((k, i) => { const [x, y] = keyXY(i); circle(x, y, 60, k === active ? '#d8b48a' : '#3a2c24'); c.fillStyle = k === active ? '#17110e' : '#fff3e2'; c.font = '700 58px Cairo'; c.fillText(k, x, y + 4); });
    circle(270, 990, 70, calling || active === 'call' ? '#57d27a' : '#2f9e54');
    c.strokeStyle = '#fff'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.arc(292, 968, 46, Math.PI * .55, Math.PI * .95); c.stroke();
    tex.needsUpdate = true;
  };
  g.chat = sent => { // a message thread: forwarding this video
    c.fillStyle = '#1b1411'; c.fillRect(0, 0, 540, 1120);
    c.fillStyle = '#2c211b'; c.fillRect(0, 0, 540, 150); circle(80, 76, 44, '#8a6248');
    c.fillStyle = '#5a453a'; c.fillRect(150, 58, 200, 34);
    const y = sent ? 620 : 700;
    c.fillStyle = sent ? '#2f7d5a' : '#3a2c24'; c.fillRect(150, y - 140, 360, 250);
    c.fillStyle = '#0e0a08'; c.fillRect(166, y - 124, 328, 218);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(305, y - 62); c.lineTo(375, y - 16); c.lineTo(305, y + 32); c.fill();
    if (sent) { c.strokeStyle = '#bfe8ff'; c.lineWidth = 8; for (const x of [430, 455]) { c.beginPath(); c.moveTo(x, y + 140); c.lineTo(x + 12, y + 154); c.lineTo(x + 40, y + 122); c.stroke(); } }
    c.fillStyle = '#2c211b'; c.fillRect(30, 950, 340, 84);
    circle(450, 990, 62, '#2f9e54'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(422, 958); c.lineTo(492, 990); c.lineTo(422, 1022); c.lineTo(438, 990); c.fill();
    tex.needsUpdate = true;
  };
  return g;
}

/** drinking glass with water, ripples set per frame */
function waterGlass(parent, pos) {
  const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
  const prof = [[0, .004], [.033, .004], [.035, .008], [.041, .12], [.0385, .122], [.033, .012], [0, .012]].map(p => new THREE.Vector2(...p));
  const glass = mesh(new THREE.LatheGeometry(prof, 56), phys({ color: 0xffffff, transmission: 1, ior: 1.5, thickness: .004, roughness: .03, envMapIntensity: 2.2, side: THREE.DoubleSide }), g); glass.castShadow = false;
  const water = phys({ color: 0xffe9cc, transmission: .96, ior: 1.33, thickness: .05, roughness: .02, envMapIntensity: 1.8 });
  mesh(new THREE.CylinderGeometry(.0362, .0332, .072, 48, 1, true), water, g, V(0, .048, 0), false);
  const top = new THREE.RingGeometry(.0001, .0362, 56, 28); top.rotateX(-PI / 2);
  mesh(top, phys({ color: 0xffe2bd, roughness: .04, metalness: .15, transparent: true, opacity: .6, envMapIntensity: 2.5 }), g, V(0, .084, 0), false);
  const base = top.attributes.position.array.slice();
  const drop = mesh(new THREE.SphereGeometry(.0055, 24, 18), water, g, V(), false);
  g.update = (t, hit) => {
    const fall = (t - (hit - .3)) / .3; drop.visible = fall > 0 && fall < 1;
    drop.position.set(0, lerp(.34, .085, fall * fall), 0); drop.scale.set(1, 1.35, 1);
    const p = top.attributes.position, a = t > hit ? Math.exp(-(t - hit) * 2.4) * .0042 : 0;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(base[i * 3], base[i * 3 + 2]), front = (t - hit) * .09; p.setY(i, a * Math.sin(r * 620 - (t - hit) * 34) * (r < front ? 1 : 0)); }
    p.needsUpdate = true; top.computeVertexNormals();
  };
  return g;
}

export const SHOTS_C = {
  /* 10 — pins and needles: fingers twitch out of sync */
  tingle(t0, t1) {
    const { scene, sheet } = bedroom({ win: 8 });
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(32);
    return { scene, camera, frame(t) {
      h.reset(); lie(h, 1.63, 0, .14); h.blink(1);
      h.arm('r', V(-.46, .06, .5), V(-1, .2, 0)); h.arm('l', V(.3, .1, .7), V(1, .3, 0));
      h.hand('r', V(-.45, .05, 1), V(0, 1, .05));
      const j = (f, s) => .42 + .3 * Math.max(-.6, fbm(t * f, s, .5) * 2.2) ;
      h.fingers('r', { index: j(11, 1), middle: j(13, 4), ring: j(9, 7), pinky: j(14, 10), thumb: j(10, 13) });
      sheet.press(h.points(['body', 'cloth'], 2), .045);
      const c = h.wp('middle_01_r'), k = seg(t, t0 - .25, t1 + .25);
      look(camera, c.clone().add(vlerp(V(-.3, .42, .36), V(-.2, .3, .27), k)), c.clone().add(V(0, .0, .01)), .35);
      return { focus: camera.position.distanceTo(c), aper: 1.0, exposure: 1.1 };
    } };
  },

  /* 12 — "watch out": a drop rings the glass, he sits up and looks */
  drop(t0, t1) {
    const { scene, sheet } = bedroom({ win: 7 });
    const stand = prop('nightstand', scene, V(.52, -.5, .5), 1, 0);
    const glass = waterGlass(scene, V(.45, .116, .66));
    const h = new Human('man'); scene.add(h.root);
    nightGlow(scene, V(.8, .5, .9), .35);
    sit(h, -.12, -.15, .12);
    duvet(scene, h.points(['body', 'cloth'], 3).filter(p => p.y < .3 && p.z > .02), { z0: -.02, x0: -.8, x1: .28, z1: 1.3, spread: 7, smooth: 70, folds: .6 });
    const cool = sun(scene, V(1.5, 1.2, .8), 0x86a8d8, 0, V(), 1, 0);
    const camera = cam(32);
    return { scene, camera, frame(t) {
      sit(h, -.12, -.15, .12);
      const up = seg(t, 21.5, 22.1);
      h.spine(lerp(.12, .02, up)); h.head(lerp(.45, .0, up), lerp(-.2, .12, up)); h.morph('eyesWide', .7 * up); h.morph('browsUp', .5 * up); h.morph('browsWorry', .5 * up);
      for (const s of ['l', 'r']) { reach(h, s, .06, -.46, .2); h.fingers(s, .4); }
      glass.update(t, 21.22);
      cool.intensity = .7 * seg(t, 21.3, 22.1);
      const rack = seg(t, 21.55, 22.0), k = seg(t, t0 - .25, t1 + .3);
      const face = h.facePoint();
      const pos = vlerp(V(.62, .42, 1.34), V(.56, .48, 1.42), k);
      look(camera, pos, vlerp(V(.38, .22, .62), V(.14, .36, .25), rack));
      return { focus: camera.position.distanceTo(vlerp(V(.45, .19, .66), face, rack)), aper: 1.0, exposure: 1.05, tint: [lerp(1, .93, rack), 1, lerp(1, 1.1, rack)] };
    } };
  },

  /* 13 — stroke signs: mouth droops, speech is heavy, one side goes weak */
  face(t0, t1) {
    const { scene } = bedroom({ win: 6 });
    pillow(scene, V(-.2, .25, -.55), .7, .3, .42, 0x8a7460).rotation.x = -.15;
    const h = new Human('man'); scene.add(h.root);
    sit(h, 0, -.15);
    duvet(scene, [...h.points(['body', 'cloth'], 3).filter(p => p.y < .3 && p.z > -.08), ...Array.from({ length: 90 }, (_, i) => V(-.22 + (i % 10) * .049, .17, -.1 + Math.floor(i / 10) * .04))], { z0: -.13, z1: 1.3, spread: 7, smooth: 70, folds: .6 });
    sun(scene, V(-.8, 1.1, 1.6), 0xffd8b4, .75, V(0, .6, 0), 1, 0);
    sun(scene, V(1.6, .9, .4), 0x86a0d0, .5, V(), 1, 0);
    const camera = cam(28);
    return { scene, camera, frame(t) {
      sit(h, 0, -.15);
      const droop = seg(t, 22.85, 23.45), weak = seg(t, 24.85, 25.6);
      h.spine(.02, 0, -.3 * weak); h.head(.02 + .08 * weak, 0, -.14 * weak);
      for (const [s] of [['l'], ['r']]) { reach(h, s, .08, -.46, .18); h.fingers(s, .4); }
      // the affected (left) arm drops dead at the side
      if (weak > 0) { reach(h, 'l', lerp(.08, .16, weak), lerp(-.46, -.56, weak), lerp(.18, .02, weak)); h.fingers('l', .4 - .3 * weak); }
      h.morph('droopL', 1.0 * droop); h.morph('lidDroopL', .7 * droop); h.morph('browDroopL', .9 * droop);
      // slurred, laboured speech
      const talk = seg(t, 23.7, 23.9) * (1 - seg(t, 24.5, 24.75));
      h.morph('mouthOpen', .02 + talk * .35 * clamp(.3 + fbm(t * 6, 1, 1) * .9)); h.morph('purse', talk * clamp(fbm(t * 4.3, 5, 2) * 1.4)); h.morph('wide', talk * clamp(fbm(t * 5.1, 9, 3)));
      h.morph('browsWorry', .6);
      h.blink(Math.max(0, 1 - Math.abs(t - 24.55) / .12));
      const face = h.facePoint(1.6, .12);
      const wide = seg(t, 24.45, 25.15), k = seg(t, t0 - .3, t1);
      const tgt = face.clone().add(V(0, -.02, 0)).lerp(V(.03, .42, -.08), wide);
      const pos = face.clone().add(V(lerp(.12, -.02, k), -.01, lerp(1.0, .78, k))).lerp(V(.12, .66, 2.0), wide);
      const fall = seg(t, t1 - .25, t1 + .2); tgt.y -= fall * .35;
      look(camera, pos, tgt);
      return { focus: camera.position.distanceTo(wide > .5 ? V(0, .55, 0) : face), aper: .65, exposure: 1.08, tint: [.97, 1, 1.05] };
    } };
  },

  /* 14 — minutes pass: the clock, then 1-5-0 */
  call(t0, t1) {
    const scene = newScene({ envI: .16 });
    const wood = phys({ map: A.tex.wood, normalMap: A.tex.wood_n, roughnessMap: A.tex.wood_r, color: 0x7a5036, clearcoat: .25 });
    const top = mesh(new THREE.PlaneGeometry(3, 3), wood, scene); top.rotation.x = -PI / 2;
    wall(scene, V(0, .5, -1.1), 5, 3, 0x452c1f);
    windowLight(scene, V(-1.2, 1.5, .4), V(0, 0, -.1), 7);
    sun(scene, V(-.8, 1.3, .6), 0xffcf9c, .7, V(), .6);
    sun(scene, V(.9, .5, -1), 0xff8a40, 1.8, V(), 1, 0);
    const clock = prop('clock', scene, V(-.075, .067, -.2), 1.15, .22);
    const hands = {}; clock.traverse(o => { if (/hand/.test(o.name)) hands[o.name] = { o, q: o.quaternion.clone() };
      if (o.isMesh && /glass/i.test(o.material.name)) o.visible = false; });
    prop('plant', scene, V(.36, 0, -.55), .8, 1);
    prop('books', scene, V(-.45, 0, -.5), .9, .5);
    const phone = makePhone(); scene.add(phone); phone.position.set(.075, .011, .14); phone.rotation.set(-PI / 2, 0, -.12);
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(32);
    const presses = [[27.35, '1'], [27.62, '5'], [27.88, '0'], [28.14, 'call']];
    return { scene, camera, frame(t) {
      const min = seg(t, 25.9, 26.9) * 5;
      const set = (n, a) => { const x = hands[n]; if (x) { x.o.quaternion.copy(x.q); x.o.rotateX(a); } };
      set('minute_hand', min * PI / 30 * 2); set('second_hand', (t - t0) * PI * 2 / 1.0); set('houd_hand', min * PI / 360);
      let typed = '', active = null;
      for (const [tp, k] of presses) { if (t >= tp && k !== 'call') typed += k; if (Math.abs(t - tp) < .11) active = k; }
      phone.dial(typed, active, t >= 28.14);
      // fingertip path over the keys
      let i = presses.findIndex(p => t < p[0]); if (i < 0) i = presses.length;
      const a = phone.keyWorld(presses[Math.max(0, i - 1)][1]), b = phone.keyWorld(presses[Math.min(i, 3)][1]);
      const tA = i === 0 ? 26.8 : presses[i - 1][0], tB = i < 4 ? presses[i][0] : tA + .4;
      const k = clamp((t - tA) / (tB - tA));
      const target = vlerp(a, b, ease(k)); target.y += Math.sin(k * PI) * .03 + .002;
      const enter = 1 - seg(t, 26.75, 27.25); target.add(V(.2 * enter, .12 * enter, .18 * enter));
      h.reset(); h.root.rotation.set(0, PI, 0); h.root.position.set(0, -1, .7);
      h.arm('r', h.wp('upperarm_r').add(V(.05, -.2, -.4)), V(1, -.3, .2));
      h.hand('r', V(-.35, -.55, -.75), V(-.1, -1, .4));
      h.fingers('r', { index: .12, middle: 1.25, ring: 1.35, pinky: 1.4, thumb: .7 });
      h.root.position.add(target.clone().sub(tip(h, 'r')));
      const rack = seg(t, 26.75, 27.2), m = seg(t, t0 - .3, t1 + .2), end = seg(t, t1 - .3, t1 + .2);
      const pos = vlerp(V(-.12, .23, .56), V(.14, .46, .5), rack).add(V(.02 * m, 0, -.02 * m));
      const tgt = vlerp(V(-.06, .11, -.2), V(.06, .03, .12), rack);
      pos.lerp(V(.085, .2, .17), end); tgt.lerp(phone.keyWorld('5'), end);
      look(camera, pos, tgt);
      return { focus: camera.position.distanceTo(vlerp(V(-.05, .09, -.17), V(.075, .012, .14), rack)), aper: .9, exposure: 1.05 };
    } };
  },

  /* 15 — "oh, I forgot": both hands are dead */
  limp(t0, t1) {
    const { scene } = bedroom({ win: 8 });
    pillow(scene, V(-.2, .25, -.55), .7, .3, .42, 0x8a7460).rotation.x = -.15;
    const h = new Human('man'); scene.add(h.root);
    sit(h, 0, -.15);
    duvet(scene, h.points(['body', 'cloth'], 3).filter(p => p.y < .3 && p.z > .04), { z0: .02, z1: 1.3, spread: 7, smooth: 70, folds: .6 });
    sun(scene, V(-.8, 1.1, 1.6), 0xffd8b4, .7, V(0, .6, 0), 1, 0);
    const camera = cam(32);
    return { scene, camera, frame(t) {
      sit(h, 0, -.15);
      const L = seg(t, 29.25, 29.65), R = seg(t, 29.8, 30.15), out = seg(t, t1 - .2, t1 + .2);
      h.spine(.1 + .25 * out);
      h.head(.38 * L + .3 * out, .42 * (L - R) - .42 * R, 0);
      h.morph('browsWorry', 1); h.morph('browsUp', .6 * (1 - L)); h.morph('eyesWide', .4); h.morph('mouthOpen', .12);
      // both arms swing like dead weights
      const sway = Math.exp(-Math.max(0, t - 28.6) * 1.6) * Math.sin(t * 9) * .06;
      for (const s of ['l', 'r']) {
        reach(h, s, .13, -.5, .16 + sway * (s === 'l' ? 1 : -1));
        h.hand(s, V((s === 'l' ? .1 : -.1), -1, .25), V((s === 'l' ? -1 : 1), 0, .5)); h.fingers(s, .22);
      }
      const k = seg(t, t0 - .25, t1 + .25);
      look(camera, vlerp(V(-.3, .72, 1.75), V(.08, .7, 1.55), k), V(0, .4, -.02));
      return { focus: camera.position.distanceTo(V(0, .5, .05)), aper: .55, exposure: 1.05 };
    } };
  },

  /* 16 — dialling 150 with the nose */
  nose(t0, t1) {
    const scene = newScene({ envI: .17 });
    const wood = phys({ map: A.tex.wood, normalMap: A.tex.wood_n, roughnessMap: A.tex.wood_r, color: 0x7a5036, clearcoat: .25 });
    const top = mesh(new THREE.PlaneGeometry(3, 3), wood, scene); top.rotation.x = -PI / 2;
    wall(scene, V(-1.1, .5, 0), 5, 3, 0x452c1f).rotation.y = PI / 2;
    windowLight(scene, V(.9, 1.3, -1), V(0, .05, 0), 8);
    sun(scene, V(1.1, 1.0, .7), 0xffd0a0, .85, V(), .7);
    sun(scene, V(-.6, .7, -1), 0xff8a40, 1.8, V(), 1, 0);
    nightGlow(scene, V(.5, .25, .4), .25);
    const phone = makePhone(); scene.add(phone); phone.position.set(0, .012, 0); phone.rotation.set(-PI / 2, 0, 0);
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(30);
    const presses = [[31.4, '1'], [31.75, '5'], [32.08, '0'], [32.45, 'call']];
    return { scene, camera, frame(t) {
      let typed = '', active = null;
      for (const [tp, k] of presses) { if (t >= tp && k !== 'call') typed += k; if (Math.abs(t - tp) < .12) active = k; }
      phone.dial(typed, active, t >= 32.45);
      let i = presses.findIndex(p => t < p[0]); if (i < 0) i = 4;
      const a = phone.keyWorld(presses[Math.max(0, i - 1)][1]), b = phone.keyWorld(presses[Math.min(i, 3)][1]);
      const tA = i === 0 ? 30.75 : presses[i - 1][0], tB = i < 4 ? presses[i][0] : tA + .4;
      const k = clamp((t - tA) / (tB - tA));
      const target = vlerp(a, b, ease(k)); target.y += (i === 0 ? (1 - ease(k)) * .16 : Math.sin(k * PI) * .045) + .001;
      h.reset(); h.root.rotation.set(0, PI / 2, 0); h.root.position.set(-.6, -.9, 0);
      h.spine(.75); h.head(.35, 0, 0);
      for (const s of ['l', 'r']) { reach(h, s, .16, -.54, -.02); h.fingers(s, .3); }
      h.blink(.25); h.morph('browsWorry', .7); h.morph('eyesWide', .2);
      h.root.position.add(target.clone().sub(h.nose()));
      const m = seg(t, t0 - .2, t1 + .2);
      look(camera, vlerp(V(.46, .26, .68), V(.36, .31, .58), m), V(-.05, .09, 0));
      return { focus: camera.position.distanceTo(V(0, .03, 0)), aper: .8, exposure: 1.08 };
    } };
  },

  /* 17 — forward it to the one who sleeps on his hands; his phone lights up and he wakes */
  send(t0, t1) {
    const { scene, sheet } = bedroom({ win: 7 });
    const friend = new Human('friend'); scene.add(friend.root);
    pillow(scene, V(.08, .05, -.03), .6, .42, .15, 0xb8a084, .04);
    const sleep = t => {
      const wake = seg(t, 34.72, 34.9);
      friend.reset(); lie(friend, 1.62, 0, .19, -1.3);
      friend.head(.12, .12, -.08); friend.blink(1 - wake); friend.morph('eyesWide', .45 * wake); friend.morph('browsUp', wake); friend.morph('mouthOpen', .03 + .16 * wake);
      const f = friend.facePoint(1.58, .07);
      friend.arm('r', V(f.x + .02, .11, f.z + .06), V(.3, 0, 1)); friend.hand('r', V(-.25, .05, -1), V(0, 1, 0)); friend.fingers('r', .2);
      friend.arm('l', V(f.x + .09, .15, f.z + .09), V(.8, .6, .4)); friend.hand('l', V(-.7, -.15, -.7), V(0, -1, 0)); friend.fingers('l', .3);
    };
    sleep(0);
    sheet.press(friend.points(['body', 'cloth'], 2).map(p => V(p.x, p.y - .02, p.z)), .06, .75);
    duvet(scene, friend.points(['body', 'cloth'], 3).filter(p => p.z > .2), { z0: .3, z1: 1.7, x0: -.7, x1: .7, spread: 7, smooth: 70, folds: .6 });
    const face = friend.facePoint(), front = friend.head_front();
    // warm key on the face, cool moon rim behind
    const key = new THREE.PointLight(0xffc08a, .55, 2.5, 1.6); key.position.copy(face).add(V(.45, .35, .2)); scene.add(key);
    sun(scene, V(-1.2, 1.2, -1), 0x7fa0e0, .65, V(), 1, 0);
    const mine = makePhone(); scene.add(mine); mine.rotation.set(-.75, 0, 0);
    const his = makePhone(); scene.add(his); his.position.set(face.x + .17, .15, face.z + .2); his.rotation.set(-1.42, 0, .5); his.chat(true);
    const screen = new THREE.PointLight(0x9fd0ff, 0, .9, 1.5); screen.position.copy(his.position).add(V(.02, .1, 0)); scene.add(screen);
    const h = new Human('man'); scene.add(h.root);
    const camera = cam(34);
    return { scene, camera, frame(t) {
      sleep(t);
      const sent = t >= 33.62; mine.chat(sent);
      const go = seg(t, 33.72, 34.3), got = seg(t, 34.4, 34.52);
      // my phone and hand, in the foreground, leave the frame with the camera move
      mine.position.set(.0, .62, .95); mine.visible = h.root.visible = go < .55;
      const k = clamp((t - 33.1) / .5);
      const target = mine.keyWorld('send').add(V(.06 * (1 - ease(k)), .04 * (1 - ease(k)) + Math.sin(k * PI) * .012, .05 * (1 - ease(k))));
      h.reset(); h.root.rotation.set(0, PI, 0); h.root.position.set(.1, -.6, 1.6);
      h.arm('r', h.wp('upperarm_r').add(V(0, -.1, -.4)), V(1, -.4, .3));
      h.hand('r', V(-.45, .2, -.85), V(-.2, -.9, -.3));
      h.fingers('r', { index: .15, middle: 1.2, ring: 1.3, pinky: 1.35, thumb: .5 });
      h.root.position.add(target.clone().sub(tip(h, 'r')));
      his.visible = true; screen.intensity = got * (.16 + .05 * Math.sin(t * 30));
      const buzz = got * Math.sin(t * 150) * .003 * Math.exp(-(t - 34.45) * 2.5);
      his.position.x = face.x + .15 + buzz;
      const push = seg(t, 34.2, 35.34);
      const hero = face.clone().addScaledVector(front, lerp(.98, .74, push)).add(V(.06, lerp(.4, .27, push), lerp(.22, .14, push)));
      const pos = mine.position.clone().add(V(.04, .24, .36)).lerp(hero, go);
      const tgt = mine.position.clone().add(V(0, -.005, 0)).lerp(face.clone().add(V(.05, -.04, .05)), go);
      look(camera, pos, tgt, -.55 * go);
      return { focus: camera.position.distanceTo(vlerp(mine.position, face, go)), aper: .7, exposure: 1.15 };
    } };
  },
};

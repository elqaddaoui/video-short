// Cable analogy, body-wide signal path, scrambled signals at the membrane.
import { THREE, A, V, mesh, std, phys, newScene, sun, windowLight, prop, clamp, lerp, ease, seg, vlerp, fbm, rng } from './lib.js';
import { PI, cam, look } from './shots_bed.js';
import { Tube, tissue, addPulse, cavity } from './shots_body.js';

const tube = (parent, pts, r, mat, n = 80, rad = 14) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, rad, false), mat, parent);
function ring(parent, pos, ri, ro, mat) { // annular end face of a cut sheath, facing +x
  const m = mesh(new THREE.RingGeometry(ri, ro, 40), mat, parent, pos); m.rotation.y = PI / 2; return m;
}

export const SHOTS_D = {
  /* 5 — a cut electric cable beside a cut nerve on a workbench */
  cable(t0, t1) {
    const scene = newScene({ envI: .25, env: 'warm_bar' });
    const wood = phys({ map: A.tex.wood, normalMap: A.tex.wood_n, roughnessMap: A.tex.wood_r, color: 0x8a5c3c, clearcoat: .2 });
    const top = mesh(new THREE.PlaneGeometry(4, 4), wood, scene); top.rotation.x = -PI / 2;
    windowLight(scene, V(-1.4, 2, .6), V(0, 0, 0), 9);
    sun(scene, V(-1, 1.6, .7), 0xffd2a0, 1.1, V(), .9);
    sun(scene, V(.6, .6, -1.4), 0xff8a40, 2.2, V(), 1, 0);
    const rubber = phys({ color: 0x1c1a19, roughness: .48, clearcoat: .3 });
    const copper = std({ color: 0xd98a55, metalness: 1, roughness: .26 });
    const R = rng(5);
    // cable (z = -0.13): jacket, three insulated cores, copper strands
    const zc = -.13, yc = .052;
    tube(scene, [V(-1.4, yc, zc - .45), V(-.8, yc, zc - .12), V(-.45, yc, zc), V(-.12, yc, zc)], .05, rubber, 140, 28);
    ring(scene, V(-.12, yc, zc), .02, .05, rubber);
    [[0x6b3a1e, -1], [0x2456a8, 0], [0x8a9a2a, 1]].forEach(([col, k]) => {
      const ins = phys({ color: col, roughness: .35, clearcoat: .6 });
      const end = V(.14, .02 + (k === 0 ? .045 : 0), zc + k * .062);
      tube(scene, [V(-.16, yc + (k === 0 ? .016 : -.012), zc + k * .018), V(-.03, end.y + .012, zc + k * .044), end], .0175, ins);
      for (let i = 0; i < 26; i++) {
        const a = R() * PI * 2, r = Math.sqrt(R()) * .012, o = V(0, Math.sin(a) * r, Math.cos(a) * r);
        tube(scene, [end.clone().add(o).add(V(-.01, 0, 0)), end.clone().add(o).add(V(.04, 0, 0)), end.clone().add(o.multiplyScalar(1.7 + R())).add(V(.075 + R() * .02, -.004, 0))], .0022, copper, 16, 6);
      }
    });
    // nerve (z = +0.14): epineurium, fascicles with perineurium, axons
    const zn = .14, yn = .07;
    const epi = tissue('nerve', { rough: .5 });
    new Tube(scene, [V(-1.4, yn, zn + .4), V(-.8, yn, zn + .12), V(-.4, yn, zn), V(-.08, yn, zn)], .07, epi, { seg: 160, rad: 40, lumps: .06 });
    const face = std({ color: 0xc98a55, roughness: .6, side: THREE.DoubleSide });
    const cap = mesh(new THREE.CircleGeometry(.07, 40), face, scene, V(-.08, yn, zn)); cap.rotation.y = PI / 2;
    const peri = tissue('nerve', { rough: .35, extra: { color: new THREE.Color(0xffe2b0) } });
    const axon = phys({ color: 0xfff0cc, roughness: .3, clearcoat: .7, emissive: 0x2a1a06 });
    [[0, 0, .03, .2], [.04, .018, .022, .14], [-.036, .024, .022, .17], [.014, -.04, .022, .12], [-.03, -.03, .02, .15], [.002, .047, .019, .11]].forEach(([dz, dy, r, len]) => {
      const end = V(-.08 + len, yn + dy * 1.15, zn + dz * 1.4);
      tube(scene, [V(-.12, yn + dy, zn + dz), V(-.04, yn + dy * 1.08, zn + dz * 1.2), end], r, peri, 40, 20);
      const c = mesh(new THREE.CircleGeometry(r, 28), face, scene, end); c.rotation.y = PI / 2;
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, q = Math.sqrt((i + .3) / 9) * r * .72;
        mesh(new THREE.SphereGeometry(r * .17, 10, 8), axon, scene, end.clone().add(V(.001, Math.sin(a) * q, Math.cos(a) * q)));
      }
    });
    // the cable feeds a lamp: it lights when "الضو" is said
    const bulb = prop('lightbulb', scene, V(.04, .04, -.3), 3.2, 0); bulb.rotation.z = -1.25; bulb.rotation.y = .5;
    const glow = [];
    bulb.traverse(o => { if (o.isMesh && /glass/.test(o.material.name)) { o.material = phys({ color: 0xfff2dc, transmission: .92, roughness: .06, thickness: .01, emissive: 0xffa040, emissiveIntensity: 0, transparent: true }); o.castShadow = false; glow.push(o.material); } });
    const lamp = new THREE.PointLight(0xffaa4a, 0, 1.6, 1.6); lamp.position.set(.14, .14, -.3); scene.add(lamp);
    const camera = cam(34);
    return { scene, camera, frame(t) {
      const on = seg(t, 8.0, 8.2);
      glow.forEach(m => m.emissiveIntensity = on * 2.6); lamp.intensity = on * .5;
      const k = seg(t, t0 - .1, t1 - .2), dive = seg(t, t1 - .42, t1 + .2);
      const pos = vlerp(V(.02, 1.9, .1), V(.68, .9, .72), k);
      const tgt = vlerp(V(-.05, .02, 0), V(.02, .03, -.05), k);
      pos.lerp(V(.45, .2, zn + .06), dive); tgt.lerp(V(.02, yn, zn), dive);
      camera.position.copy(pos); camera.up.set(0, 0, -1).lerp(V(0, 1, 0), seg(t, t0, t0 + 1.0)).normalize(); camera.lookAt(tgt);
      return { focus: camera.position.distanceTo(V(.05, .06, .03)), aper: .75, exposure: 1.0 };
    } };
  },

  /* 6 — one impulse: brain -> neck -> arm -> fingers */
  pathway(t0, t1) {
    const scene = newScene({ envI: .3, bg: 0x070403 });
    sun(scene, V(-1.5, 2.2, 1.5), 0xffd2a0, 1.6, V(), 1, 0);
    sun(scene, V(1.5, 1.4, -1.5), 0xff8040, 2.5, V(), 1, 0);
    const G = {}; A.gltf.anatomy.scene.traverse(o => { if (o.isMesh) G[o.name] = o.geometry.clone(); });
    const shell = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 n; varying vec3 v; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(1.,.5,.24)*(pow(f,2.4)*.42+.012),1.); }' });
    const add = (name, mat) => { const m = mesh(G[name], mat, scene, null, false); return m; };
    add('skin', shell);
    add('bones', phys({ color: 0xb89c80, roughness: .6, transparent: true, opacity: .55 }));
    add('nerves', std({ color: 0xffd27a, roughness: .4, emissive: 0x6a3c08 }));
    const brain = add('brain', phys({ color: 0xc9806a, roughness: .42, clearcoat: .5, emissive: 0x000000 }));
    const path = [V(-.038, 1.672, .012), V(-.026, 1.63, -.004), V(-.008, 1.57, -.016), V(-.006, 1.52, -.02), V(-.016, 1.473, -.017), V(-.054, 1.453, -.013)];
    for (const p of A.paths['Median nerve.r'].find(s => s.length > 5)) path.push(V(...p));
    path.push(V(-.2855, .7854, .041), V(-.297, .752, .064));
    const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
    const pmat = std({ color: 0x8a5a20, emissive: 0x3a1e04, roughness: .4 }); const pu = addPulse(pmat);
    const wire = mesh(new THREE.TubeGeometry(curve, 700, .0028, 10, false), pmat, scene, null, false); G.wire = wire.geometry;
    const spark = new THREE.PointLight(0xffa838, 0, .35, 1.6); scene.add(spark);
    // the hand curls when the order arrives
    const bend = ['skin', 'bones', 'nerves', 'wire'].map(n => ({ g: G[n], base: G[n].attributes.position.array.slice() }));
    const curl = a => bend.forEach(({ g, base }) => {
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = base[i], y = base[i + 1], z = base[i + 2];
        p[i] = x; p[i + 1] = y; p[i + 2] = z;
        if (y > .775 || y < .6 || x > -.2) continue;
        const d = .775 - y, th = a * clamp(d / .07), c = Math.cos(th), s = Math.sin(th), dz = z - .045;
        p[i + 1] = .775 - d * c + dz * s; p[i + 2] = .045 + dz * c + d * s;
      }
      g.attributes.position.needsUpdate = true;
    });
    const camera = cam(30);
    return { scene, camera, frame(t) {
      const run = clamp((t - 9.05) / 1.6); const head = run * run * (3 - 2 * run);
      pu.uHead.value = t < 9.0 ? -1 : head * 1.02; pu.uW.value = .035;
      brain.material.emissive.setRGB(1, .45, .12).multiplyScalar(.5 * seg(t, 8.6, 8.95) * (1 - seg(t, 9.3, 9.9)));
      const p = curve.getPointAt(clamp(head)); spark.position.copy(p).add(V(0, 0, .02)); spark.intensity = t > 9 ? .12 : 0;
      curl(1.25 * seg(t, 10.6, 10.95));
      // follow the impulse down the body
      const y = lerp(1.6, p.y, seg(t, 9.0, 9.6));
      const zoomIn = seg(t, 10.2, 10.9);
      const tgt = V(lerp(-.05, p.x * .9, seg(t, 9.0, 9.8)), lerp(y, .755, zoomIn), .02);
      const dist = lerp(lerp(1.0, 1.55, seg(t, 9.0, 9.8)), .52, zoomIn);
      const ang = lerp(.55, -.55, seg(t, t0 - .2, t1 + .3));
      look(camera, tgt.clone().add(V(Math.sin(ang) * dist, .06, Math.cos(ang) * dist)), tgt, 0);
      return { focus: dist, aper: .4, exposure: 1.05 };
    } };
  },

  /* 11 — signals returning out of rhythm: sodium channel (PDB 6AGF) in the membrane */
  scramble(t0, t1) {
    const scene = cavity({ fog: .12, key: 1.5 });
    const ch = A.pdb.atoms, S = .0125, d = new THREE.Object3D(), R = rng(23);
    const prot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), phys({ roughness: .42, clearcoat: .4 }), ch.length);
    ch.forEach((a, i) => {
      d.position.set(a[0] * S, a[2] * S, a[1] * S); d.scale.setScalar(2.5 * S); d.updateMatrix(); prot.setMatrixAt(i, d.matrix);
      prot.setColorAt(i, new THREE.Color(A.pdb.chain[i] === 'A' ? 0xb0603a : 0xd0a060).multiplyScalar(.75 + R() * .4));
    });
    prot.castShadow = prot.receiveShadow = true; scene.add(prot);
    // lipid bilayer: head groups and two tails each
    const cells = [];
    for (let x = -3.4; x <= 3.4; x += .11) for (let z = -5; z <= 2.2; z += .11) {
      const px = x + (R() - .5) * .05, pz = z + (R() - .5) * .05; if (Math.hypot(px, pz) > .66) cells.push([px, pz]);
    }
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(.052, 12, 9), phys({ color: 0xc08a58, roughness: .35, clearcoat: .5 }), cells.length * 2);
    const tails = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .009, .18, 6), std({ color: 0x8a6030, roughness: .7 }), cells.length * 4);
    cells.forEach(([x, z], i) => {
      const w = fbm(x * 1.3, z * 1.3, 2) * .09;
      [1, -1].forEach((s, j) => {
        d.rotation.set(0, 0, 0); d.scale.setScalar(.9 + R() * .25); d.position.set(x, s * .23 + w, z); d.updateMatrix(); heads.setMatrixAt(i * 2 + j, d.matrix);
        for (let k = 0; k < 2; k++) { d.scale.setScalar(1); d.rotation.set((R() - .5) * .3, 0, (R() - .5) * .3); d.position.set(x + (k - .5) * .03, s * .12 + w, z); d.updateMatrix(); tails.setMatrixAt(i * 4 + j * 2 + k, d.matrix); }
      });
    });
    heads.receiveShadow = true; scene.add(heads, tails);
    const ionMat = std({ color: 0xffd9a0, emissive: 0xff8a20, emissiveIntensity: 1.6, roughness: .3 });
    const ions = new THREE.InstancedMesh(new THREE.SphereGeometry(.032, 14, 10), ionMat, 70); scene.add(ions);
    const I = Array.from({ length: 70 }, () => ({ x: (R() - .5) * .5, z: (R() - .5) * .5, ph: R(), sp: .5 + R() * 1.6, ox: (R() - .5) * 2.6, oz: (R() - .5) * 2.2 }));
    // the axon beyond carries the garbled train
    const mat = tissue('nerve'); const pu = addPulse(mat);
    new Tube(scene, [V(-3, .75, -3.2), V(-1, .95, -2.6), V(1, .7, -2.9), V(3, 1.1, -3.4)], .24, mat, { seg: 260, rad: 32, lumps: .08 });
    const flash = new THREE.PointLight(0xff9a30, 0, 2.5, 1.4); flash.position.set(0, .9, .5); scene.add(flash);
    const camera = cam(42);
    return { scene, camera, frame(t) {
      pu.uNoise.value = 1; pu.uTime.value = t; pu.uGain.value = .9;
      I.forEach((q, i) => {
        // bursts at irregular times: ions dive through the pore
        const k = ((t * q.sp + q.ph) % 1), y = lerp(1.25, -.85, k), funnel = seg(Math.abs(y), .0, .9);
        d.rotation.set(0, 0, 0); d.scale.setScalar(.7 + .5 * q.ph);
        d.position.set(lerp(q.x * .25, q.ox, funnel) + fbm(t * 5, i, 1) * .06, y, lerp(q.z * .25, q.oz, funnel) + fbm(t * 5, i, 7) * .06);
        d.updateMatrix(); ions.setMatrixAt(i, d.matrix);
      });
      ions.instanceMatrix.needsUpdate = true;
      flash.intensity = Math.max(0, fbm(t * 9, 3, 1)) * 2.2;
      const k = seg(t, t0 - .25, t1 + .3);
      look(camera, vlerp(V(.25, 1.25, 1.15), V(1.3, 1.55, 3.0), k), vlerp(V(0, .35, 0), V(0, .2, -.45), k), lerp(.12, -.08, k));
      return { focus: camera.position.distanceTo(V(0, .35, .2)), aper: .9, exposure: 1.05 };
    } };
  },
};

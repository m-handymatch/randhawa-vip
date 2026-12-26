// mylocalcircle.us: 3D exercise mannequin for the Health videos & charts panel (Dec 26).
// Draws a matte mannequin with three.js (MIT licence, self-hosted) and moves it through the same
// 2D poses as the SVG figure in portal.js; depth comes from spreading left and right limbs apart.
// The target muscles are red. Nothing is fetched except three.js itself.
import * as THREE from './three.module.min.js';

const S = 1 / 40;                                     // 40 SVG units = 1 metre-ish
const V = (p, z) => new THREE.Vector3((p[0] - 100) * S, (183 - p[1]) * S, z || 0);
const UP = new THREE.Vector3(0, 1, 0);

function mats() {
  const m = (color, rough, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0 }, extra || {}));
  return {
    skin: m(0xEEE8E2, 0.52),
    skinB: m(0xDCD5CE, 0.55),
    shorts: m(0x141414, 0.78),
    red: m(0xE01B1B, 0.42, { emissive: 0x3A0000 }),
    band: m(0x111111, 0.6),
    iron: m(0x2B2F36, 0.35, { metalness: 0.6 }),
    grip: m(0x50565F, 0.5, { metalness: 0.4 }),
    mat: m(0x5EC9B6, 0.92),
  };
}

// a tapered limb between two points: unit cylinder scaled to length, plus a sphere cap at each end
function limb(scene, mat, r1, r2) {   // scene here is the body group
  const g = new THREE.CylinderGeometry(r2, r1, 1, 28, 1, true);
  const cyl = new THREE.Mesh(g, mat), c1 = new THREE.Mesh(new THREE.SphereGeometry(r1, 24, 16), mat), c2 = new THREE.Mesh(new THREE.SphereGeometry(r2, 24, 16), mat);
  [cyl, c1, c2].forEach((x) => { x.castShadow = true; x.receiveShadow = true; scene.add(x); });
  const d = new THREE.Vector3(), q = new THREE.Quaternion();
  return (a, b) => {
    d.subVectors(b, a); const l = Math.max(d.length(), 1e-4);
    cyl.position.copy(a).addScaledVector(d, 0.5); cyl.scale.set(1, l, 1);
    q.setFromUnitVectors(UP, d.normalize()); cyl.quaternion.copy(q);
    c1.position.copy(a); c2.position.copy(b);
  };
}
// an ellipsoid with its own axes: y along `axis`, x along `side`, z across the body
function blob(scene, mat, rx, ry, rz, shadow) {   // scene here is the body group
  const e = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  e.castShadow = shadow !== false; e.receiveShadow = true; scene.add(e);
  const M = new THREE.Matrix4(), x = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
  return (center, axis, side, show) => {
    e.visible = show !== false; if (!e.visible) return;
    x.copy(side).addScaledVector(axis, -side.dot(axis)).normalize();
    z.crossVectors(x, axis).normalize();
    M.makeBasis(x, axis, z); e.quaternion.setFromRotationMatrix(M);
    e.position.copy(center); e.scale.set(rx, ry, rz);
  };
}

export function run(host, opts) {
  const m = opts.move, pose = opts.pose, mus = opts.muscles || [], on = (k) => mus.indexOf(k) >= 0;
  const W = Math.max(host.clientWidth, 120), H = Math.max(host.clientHeight, 120);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'mv3d'; cv.setAttribute('aria-hidden', 'true');

  let scene = new THREE.Scene(), M = mats();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcac4, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2.5, 6, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 0.5, far: 20 });
  scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-4, 3, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  if (m.cat === 'yoga' || m.lying) {
    const mat = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.025, 1.5), m.cat ? M.mat : M.band);
    if (!m.cat) mat.material = new THREE.MeshStandardMaterial({ color: 0x9AA3AE, roughness: 0.9 });
    mat.position.y = 0.0125; mat.receiveShadow = true; scene.add(mat);
  }

  // body: legs and arms on the near side (z > 0) and far side (z < 0); all body meshes live in one group so the camera can frame it
  const HZ = 0.2, SZ = 0.4, world = scene;
  { const g = new THREE.Group(); world.add(g); scene = g; }
  const parts = {
    th: [limb(scene, M.skin, 0.24, 0.165), limb(scene, M.skinB, 0.24, 0.165)],
    sh: [limb(scene, M.skin, 0.165, 0.105), limb(scene, M.skinB, 0.165, 0.105)],
    ft: [limb(scene, M.skin, 0.075, 0.06), limb(scene, M.skinB, 0.075, 0.06)],
    ua: [limb(scene, M.skin, 0.135, 0.105), limb(scene, M.skinB, 0.135, 0.105)],
    fa: [limb(scene, M.skin, 0.1, 0.075), limb(scene, M.skinB, 0.1, 0.075)],
    shorts: [limb(scene, M.shorts, 0.262, 0.235), limb(scene, M.shorts, 0.262, 0.235)],
    band: [limb(scene, M.band, 0.082, 0.082), limb(scene, M.band, 0.082, 0.082)],
    hand: [blob(scene, M.skin, 0.075, 0.11, 0.05), blob(scene, M.skinB, 0.075, 0.11, 0.05)],
    neck: limb(scene, M.skin, 0.1, 0.09),
    chest: blob(scene, M.skin, 0.25, 0.4, 0.42),
    waist: blob(scene, M.skin, 0.21, 0.36, 0.33),
    pelvis: blob(scene, M.shorts, 0.235, 0.24, 0.35),
    head: blob(scene, M.skin, 0.235, 0.29, 0.22),
    delt: [blob(scene, M.skin, 0.15, 0.17, 0.15), blob(scene, M.skinB, 0.15, 0.17, 0.15)],
  };
  // muscles: always drawn for definition (skin tone); the target muscles are red
  const mm = (k, far) => on(k) ? M.red : (far ? M.skinB : M.skin);
  const mb = (k, far, rx, ry, rz) => { const f = on(k) ? (k === 'delt' ? 1.06 : 1.3) : 1; return blob(scene, mm(k, far), rx * f, on(k) ? ry * 1.04 : ry, rz * (f > 1.1 ? 1.12 : f), false); };   // red muscles sit a little prouder
  const R = {
    quad: [mb('quad', 0, 0.12, 0.33, 0.15), mb('quad', 1, 0.12, 0.33, 0.15)],
    ham: [mb('ham', 0, 0.12, 0.31, 0.14), mb('ham', 1, 0.12, 0.31, 0.14)],
    calf: [mb('calf', 0, 0.095, 0.2, 0.1), mb('calf', 1, 0.095, 0.2, 0.1)],
    bi: [mb('bi', 0, 0.075, 0.19, 0.085), mb('bi', 1, 0.075, 0.19, 0.085)],
    tri: [mb('tri', 0, 0.075, 0.21, 0.085), mb('tri', 1, 0.075, 0.21, 0.085)],
    delt: [mb('delt', 0, 0.155, 0.175, 0.155), mb('delt', 1, 0.155, 0.175, 0.155)],
    chest: [mb('chest', 0, 0.11, 0.15, 0.17), mb('chest', 0, 0.11, 0.15, 0.17)],
    abs: mb('abs', 0, 0.09, 0.27, 0.17),
    back: [mb('back', 0, 0.11, 0.26, 0.16), mb('back', 0, 0.11, 0.26, 0.16)],
    lowback: mb('lowback', 0, 0.09, 0.22, 0.22),
    glute: on('glute') ? [blob(scene, M.red, 0.13, 0.18, 0.17, false), blob(scene, M.red, 0.13, 0.18, 0.17, false)] : null,
  };
  let bells = null;
  if (m.weight) bells = [0, 1].map(() => {
    const g = new THREE.Group(), h = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 16), M.grip);
    h.rotation.x = Math.PI / 2; g.add(h);
    [-0.15, 0.15].forEach((z) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), M.iron); d.rotation.x = Math.PI / 2; d.position.z = z; d.castShadow = true; g.add(d); });
    scene.add(g); return g;
  });
  const body = scene; scene = world;

  const tmp = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const lerp = (a, b, t) => new THREE.Vector3().lerpVectors(a, b, t);
  // which way the muscle faces: toward the front (face side) or back, kept perpendicular to the bone
  const sideOf = (a, b, f, front) => { const ax = tmp.subVectors(b, a).normalize().clone(); const s = f.clone().multiplyScalar(front ? 1 : -1); s.addScaledVector(ax, -s.dot(ax)); if (s.lengthSq() < 1e-6) s.set(0, 0, 1); return [ax, s.normalize()]; };
  const muscle = (fn, a, b, t, f, front, off) => { const [ax, s] = sideOf(a, b, f, front); fn(lerp(a, b, t).addScaledVector(s, off), ax, s); };

  function place(p) {
    const hip = V(p.hip), sh = V(p.sh), hd = V(p.head);
    const spine = tmp.subVectors(sh, hip).normalize().clone();
    const face = new THREE.Vector3(spine.y, -spine.x, 0);         // the 2D figure faces right when upright
    const hipZ = [HZ, -HZ], shZ = [SZ, -SZ];
    [p.l1, p.l2].forEach((L, i) => {
      const h = hip.clone().setZ(hipZ[i]), k = V(L.knee, hipZ[i] * 0.9), an = V(L.ankle, hipZ[i] * 0.85), to = V(L.toe, hipZ[i] * 0.85);
      parts.th[i](h, k); parts.sh[i](k, an); parts.ft[i](an, to); parts.shorts[i](h, lerp(h, k, 0.38));
      muscle(R.quad[i], h, k, 0.62, face, true, 0.085);
      muscle(R.ham[i], h, k, 0.56, face, false, 0.085);
      muscle(R.calf[i], k, an, 0.3, face, false, 0.065);
    });
    [p.a1, p.a2].forEach((A, i) => {
      const s = sh.clone().addScaledVector(spine, -0.06).setZ(shZ[i]), e = V(A.elbow, shZ[i] * 1.05), w = V(A.wrist, shZ[i]);
      parts.ua[i](s, e); parts.fa[i](e, w); parts.band[i](lerp(e, w, 0.82), lerp(e, w, 0.92));
      const fdir = tmp.subVectors(w, e).normalize().clone(); parts.hand[i](w.clone().addScaledVector(fdir, 0.09), fdir, face);
      parts.delt[i](s, spine, face, false);
      R.delt[i](s.clone().addScaledVector(face, 0.02).addScaledVector(spine, 0.01), spine, face);
      muscle(R.bi[i], s, e, 0.56, face, true, 0.05);
      muscle(R.tri[i], s, e, 0.55, face, false, 0.05);
      if (bells) bells[i].position.copy(w.clone().addScaledVector(fdir, 0.07)).setZ(shZ[i]);
    });
    const chestC = lerp(hip, sh, 0.68), waistC = lerp(hip, sh, 0.34), pelvC = lerp(hip, sh, 0.06);
    parts.chest(chestC, spine, face); parts.waist(waistC, spine, face); parts.pelvis(pelvC, spine, face);
    parts.neck(sh.clone().addScaledVector(spine, 0.02), lerp(sh, hd, 0.6));
    parts.head(hd.clone().addScaledVector(spine, 0.02), spine, face);
    [0.17, -0.17].forEach((z, i) => {
      R.chest[i](chestC.clone().addScaledVector(face, 0.155).addScaledVector(spine, 0.08).setZ(z), spine, face);
      R.back[i](chestC.clone().addScaledVector(face, -0.13).addScaledVector(spine, -0.02).setZ(z * 1.15), spine, face);
      if (R.glute) R.glute[i](pelvC.clone().addScaledVector(face, -0.12).addScaledVector(spine, -0.02).setZ(z * 0.9), spine, face);
    });
    R.abs(waistC.clone().addScaledVector(face, 0.125).addScaledVector(spine, 0.03), spine, face);
    R.lowback(waistC.clone().addScaledVector(face, -0.115), spine, face);
  }

  // frame the camera on the real body through the whole move, seen from front-right and a little above
  const box = new THREE.Box3(), tb = new THREE.Box3();
  [0, 0.2, 0.4, 0.6, 0.8, 1].forEach((t) => { place(pose(m, t)); body.updateMatrixWorld(true); tb.setFromObject(body); box.union(tb); });
  box.expandByScalar(0.04); box.min.y = Math.min(box.min.y, 0);
  const ctr = box.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 80), dir = new THREE.Vector3(0.42, 0.22, 1).normalize();
  const corners = []; [box.min.x, box.max.x].forEach((x) => [box.min.y, box.max.y].forEach((y) => [box.min.z, box.max.z].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
  const fit = () => {
    let lo = 1, hi = 40;
    for (let k = 0; k < 24; k++) {
      const d = (lo + hi) / 2; cam.position.copy(ctr).addScaledVector(dir, d); cam.lookAt(ctr); cam.updateMatrixWorld(true);
      const ok = corners.every((c) => { const q = c.clone().project(cam); return Math.abs(q.x) < 0.94 && Math.abs(q.y) < 0.95; });
      if (ok) hi = d; else lo = d;
    }
    cam.position.copy(ctr).addScaledVector(dir, hi); cam.lookAt(ctr); cam.updateProjectionMatrix();
  };
  cam.updateProjectionMatrix(); fit(); key.target.position.copy(ctr);

  host.appendChild(cv);
  const ro = window.ResizeObserver ? new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (w > 20 && h > 20) { renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); } }) : null;
  if (ro) ro.observe(host);
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const ease = (ph) => m.hold ? (ph < 0.25 ? 0.5 - 0.5 * Math.cos(ph * 4 * Math.PI) : ph < 0.7 ? 1 : 0.5 + 0.5 * Math.cos((ph - 0.7) / 0.3 * Math.PI)) : 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI);
  let stopped = false;
  const stop = () => { if (stopped) return; stopped = true; if (ro) ro.disconnect(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* already gone */ } };
  if (still) { place(pose(m, 0.6)); renderer.render(scene, cam); const iv = setInterval(() => { if (!cv.isConnected) { clearInterval(iv); stop(); } }, 3000); }
  else (function tick(now) {
    if (!cv.isConnected) return stop();
    place(pose(m, ease(((now - t0) / 1000 / m.tempo) % 1)));
    renderer.render(scene, cam);
    requestAnimationFrame(tick);
  })(t0);
  if (opts.onReady) opts.onReady(cv);
  return stop;
}

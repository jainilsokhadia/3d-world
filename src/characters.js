// Playable riders: original anime-style characters with a two-bone rig (elbows and knees bend to reach the controls).
import * as THREE from 'three';
import { V, ZAX, mesh, bakeColored, INK } from './core.js';

export const CHARACTERS = {
  raju:  { name: 'Raju', blurb: 'Chai-loving gully legend', skin: 0xc68642, top: 0xfff3e0, accent: 0xff9933, pants: 0x3b2f7a, hair: 0x1a1626, iris: 0x4a2c17, shoe: 0xffffff, style: 'mustache' },
  pinky: { name: 'Pinky', blurb: 'Stunt queen, zero fear', skin: 0xf1c27d, top: 0xff5fa2, accent: 0xffffff, pants: 0x2a2540, hair: 0xff7eb6, iris: 0x8a3fd1, shoe: 0xff5fa2, style: 'ponytail', blush: true },
  bunty: { name: 'Bunty', blurb: 'Cap, shades, no chill', skin: 0x8d5524, top: 0xffd23f, accent: 0xff4f6d, pants: 0x4a6fa5, hair: 0x1a1626, iris: 0x2a1a10, shoe: 0x23202e, style: 'cap' },
  golu:  { name: 'Golu', blurb: 'Small size, big jumps', skin: 0xe0ac69, top: 0x7ed957, accent: 0x2a6fd1, pants: 0x6b4a36, hair: 0x2a2238, iris: 0x2e6b3a, shoe: 0xffd23f, style: 'glasses', scale: 0.86, blush: true },
};
export const CHARACTER_ORDER = ['raju', 'pinky', 'bunty', 'golu'];

const UPPER_ARM = 0.3, FOREARM = 0.29, THIGH = 0.42, SHIN = 0.41;
const tmpQ = new THREE.Quaternion();
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); };
const part = (geo, color, x = 0, y = 0, z = 0, outline = true) => { const m = mesh(geo, color, outline ? {} : { outline: false }); m.position.set(x, y, z); return m; };
const sphere = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

// One bone: a tapered tube along +z from 0 to len, a joint ball at the start, and an optional piece at the end.
function segment(len, r0, r1, color, joint, end) {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(r1, r0, len, 12).rotateX(Math.PI / 2).translate(0, 0, len / 2), color));
  if (joint) g.add(part(sphere(r0 * 1.02, 12, 8), joint));
  if (end) g.add(end);
  const baked = bakeColored(g), out = new THREE.Group(); out.add(baked); out.userData.len = len; return out;
}

function buildHead(c) {
  const h = new THREE.Group(), s = c.skin, hair = c.hair;
  h.add(part(sphere(0.15).scale(0.95, 1.04, 1), s));                                    // skull
  h.add(part(sphere(0.11).scale(1, 0.85, 1), s, 0, -0.06, -0.035));                       // soft anime chin
  for (const sx of [-1, 1]) h.add(part(sphere(0.035, 10, 8).scale(0.5, 1, 0.8), s, sx * 0.145, -0.005, 0.01));   // ears
  h.add(part(sphere(0.018, 8, 6).scale(1, 0.8, 1.2), shade(s, 0.9), 0, -0.025, -0.152, false));                  // nose
  for (const sx of [-1, 1]) {   // big anime eyes: white, coloured iris, pupil, two shines
    const x = sx * 0.056;
    h.add(part(sphere(0.036, 14, 10).scale(1, 1.3, 0.35), 0xffffff, x, 0.012, -0.131, false));
    h.add(part(sphere(0.026, 12, 10).scale(1, 1.35, 0.35), c.iris, x, 0.008, -0.139, false));
    h.add(part(sphere(0.013, 10, 8).scale(1, 1.3, 0.35), INK, x, 0.006, -0.144, false));
    h.add(part(sphere(0.008, 6, 6), 0xffffff, x + 0.01 * sx, 0.024, -0.147, false));
    h.add(part(sphere(0.004, 6, 6), 0xffffff, x - 0.008 * sx, -0.006, -0.147, false));
    const brow = part(new THREE.BoxGeometry(0.05, 0.011, 0.012), hair, x, 0.068, -0.137, false); brow.rotation.z = sx * -0.15; h.add(brow);
    if (c.blush) h.add(part(sphere(0.022, 8, 6).scale(1.3, 0.6, 0.3), 0xff8fa8, sx * 0.09, -0.042, -0.118, false));
  }
  h.add(part(new THREE.BoxGeometry(0.042, 0.009, 0.01), 0x7a2e2e, 0, -0.079, -0.142, false));   // mouth
  // hair: a cap over the top, a fuller back, and anime spikes along the fringe
  const cap = part(new THREE.SphereGeometry(0.162, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.018, 0.01); cap.rotation.x = 0.22; h.add(cap);
  h.add(part(sphere(0.152).scale(1, 0.92, 0.82), hair, 0, -0.005, 0.045));
  const spike = (x, y, z, rx, rz, len, r) => { const m = part(new THREE.ConeGeometry(r, len, 6).translate(0, len / 2, 0), hair, x, y, z); m.rotation.set(rx, 0, rz); h.add(m); };
  if (c.style !== 'cap') for (let i = -2; i <= 2; i++) spike(i * 0.05, 0.1 - Math.abs(i) * 0.012, -0.1, -1.0 - Math.abs(i) * 0.1, -i * 0.25, 0.1, 0.04);   // fringe
  if (c.style === 'mustache' || c.style === 'glasses') for (let i = -1; i <= 1; i++) spike(i * 0.07, 0.14, 0.03, -0.2, -i * 0.5, 0.12, 0.05);         // crown spikes
  if (c.style === 'mustache') for (const sx of [-1, 1]) { const m = part(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8).rotateZ(Math.PI / 2), hair, sx * 0.03, -0.052, -0.148, false); m.rotation.z = sx * 0.25; h.add(m); }
  if (c.style === 'ponytail') {
    h.add(part(sphere(0.07), hair, 0, 0.04, 0.16));
    const tail = part(new THREE.ConeGeometry(0.06, 0.32, 8).rotateX(Math.PI).translate(0, -0.16, 0), hair, 0, 0.03, 0.2); tail.rotation.x = -0.5; h.add(tail);
    h.add(part(new THREE.TorusGeometry(0.05, 0.014, 6, 12), c.accent, 0, 0.04, 0.19, false));
    for (const sx of [-1, 1]) { const m = part(new THREE.ConeGeometry(0.04, 0.2, 6).rotateX(Math.PI).translate(0, -0.1, 0), hair, sx * 0.13, 0.02, -0.05); m.rotation.z = sx * 0.12; h.add(m); }
  }
  if (c.style === 'cap') {
    h.add(part(new THREE.SphereGeometry(0.168, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), c.accent, 0, 0.03, 0));
    const visor = part(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16, 1, false, Math.PI / 2, Math.PI), c.accent, 0, 0.045, -0.11); visor.rotation.x = 0.12; h.add(visor);
    h.add(part(new THREE.BoxGeometry(0.2, 0.05, 0.02), 0x1b1530, 0, 0.012, -0.152, false));   // shades
  }
  if (c.style === 'glasses') {
    for (const sx of [-1, 1]) h.add(part(new THREE.TorusGeometry(0.036, 0.007, 6, 16), INK, sx * 0.056, 0.01, -0.152, false));
    h.add(part(new THREE.BoxGeometry(0.03, 0.007, 0.007), INK, 0, 0.015, -0.155, false));
  }
  return h;
}

export function buildRider(id, outfit = null) {
  const c = { ...CHARACTERS[id], ...(outfit || {}) }, root = new THREE.Group();
  root.scale.setScalar(c.scale || 1);
  const torso = new THREE.Group(); root.add(torso);
  const t = new THREE.Group();   // torso, head and style pieces, baked into one mesh (hip at the origin)
  t.add(part(new THREE.CylinderGeometry(0.15, 0.14, 0.16, 14).scale(1, 1, 0.72), c.pants, 0, 0.02, 0));               // pelvis
  t.add(part(new THREE.CylinderGeometry(0.152, 0.152, 0.035, 14).scale(1, 1, 0.74), 0x2a2238, 0, 0.1, 0, false));   // belt
  t.add(part(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 16).scale(1, 1, 0.66), c.top, 0, 0.32, 0));                // chest
  t.add(part(sphere(0.2, 16, 8).scale(1, 0.35, 0.66), c.top, 0, 0.52, 0));                                           // shoulder line
  for (const sx of [-1, 1]) t.add(part(sphere(0.075), c.top, sx * 0.2, 0.46, 0));
  t.add(part(new THREE.TorusGeometry(0.068, 0.02, 6, 16).rotateX(Math.PI / 2), c.accent, 0, 0.57, 0, false));      // collar
  t.add(part(new THREE.BoxGeometry(0.33, 0.045, 0.02), c.accent, 0, 0.36, -0.132, false));                         // chest stripe
  t.add(part(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10), c.skin, 0, 0.6, 0));                                // neck
  torso.add(bakeColored(t));
  const head = new THREE.Group(); head.position.set(0, 0.66, -0.01); torso.add(head);   // separate, so the rider keeps looking ahead
  const face = bakeColored(buildHead(c)); face.position.y = 0.09; head.add(face);

  const handEnd = () => { const g = new THREE.Group(); g.add(part(sphere(0.05, 10, 8).scale(0.85, 0.7, 1.2), c.skin)); g.add(part(sphere(0.022, 8, 6), c.skin, 0.04, 0.01, -0.01)); g.position.z = FOREARM + 0.035; return g; };
  const shoe = () => {
    const g = new THREE.Group();
    g.add(part(new THREE.CapsuleGeometry(0.05, 0.13, 4, 10).rotateX(Math.PI / 2).scale(1.05, 0.85, 1), c.shoe, 0, 0.01, -0.045));
    g.add(part(new THREE.BoxGeometry(0.11, 0.025, 0.24), 0xf4f1ea, 0, -0.032, -0.045, false));   // sole
    g.add(part(new THREE.BoxGeometry(0.112, 0.02, 0.08), c.accent, 0, 0.01, -0.02, false));      // stripe
    const out = new THREE.Group(); out.add(bakeColored(g)); return out;
  };
  const mk = (upper, lower, r0, r1, r2, colA, colB, end) => ({ a: segment(upper, r0, r1, colA, colA), b: segment(lower, r1, r2, colB, colA, end ? end() : null) });
  const arms = [0, 1].map(() => mk(UPPER_ARM, FOREARM, 0.058, 0.05, 0.042, c.top, c.skin, handEnd));
  const legs = [0, 1].map(() => mk(THIGH, SHIN, 0.08, 0.066, 0.052, c.pants, c.pants, null));
  const feet = [shoe(), shoe()];
  for (const l of [...arms, ...legs]) root.add(l.a, l.b);
  root.add(...feet);
  const rig = { root, torso, armL: arms[0].a, armR: arms[1].a, legL: legs[0].a, legR: legs[1].a, def: c, pose: null };

  rig.setPose = (pose) => { rig.pose = pose; };
  // two-bone reach: the joint goes where both bones keep their length, bending towards `pole`
  const solve = (S, T, a, b, pole) => {
    const d = T.clone().sub(S); let L = d.length(); const dir = d.normalize();
    const stretch = L > (a + b) * 0.999 ? L / ((a + b) * 0.999) : 1;
    const aa = a * stretch, bb = b * stretch; L = Math.max(Math.abs(aa - bb) + 0.01, Math.min(L, (aa + bb) * 0.999));
    const x = (aa * aa - bb * bb + L * L) / (2 * L), hgt = Math.sqrt(Math.max(0, aa * aa - x * x));
    const p = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize();
    return { E: S.clone().addScaledVector(dir, x).addScaledVector(p, hgt), stretch };
  };
  const aim = (g, from, to, stretch) => {
    g.position.copy(from);
    g.quaternion.copy(tmpQ.setFromUnitVectors(ZAX, to.clone().sub(from).normalize()));
    g.scale.set(1, 1, stretch);
  };
  const limb2 = (l, S, T, a, b, pole) => { const { E, stretch } = solve(S, T, a, b, pole); aim(l.a, S, E, stretch); aim(l.b, E, T, stretch); };

  // anim: { punch, kick, nohand, superman } each 0..1
  rig.update = (anim = {}) => {
    const p = rig.pose; if (!p) return;
    const inv = 1 / (c.scale || 1);
    const lean = p.lean + (anim.superman || 0) * 0.6 - (anim.nohand || 0) * 0.2 + (p.seated ? 0 : (anim.tuck || 0) * 0.12);   // tuck in on the gas, sit up on the brakes
    torso.position.copy(p.hip).multiplyScalar(inv); torso.rotation.set(-lean, 0, 0);
    head.rotation.x = lean * 0.75;
    const local = (x, y, z) => V(x, y, z).applyEuler(torso.rotation).add(torso.position);
    const sL = local(-0.2, 0.47, 0), sR = local(0.2, 0.47, 0);
    const hL = p.handL.clone().multiplyScalar(inv), hR = p.handR.clone().multiplyScalar(inv);
    if (p.wheel && anim.wheel) {   // hands stay on the steering wheel as it turns
      const ax = V(0, 0, 1).applyAxisAngle(V(1, 0, 0), p.wheel.tilt), c = p.wheel.c.clone().multiplyScalar(inv), a = Math.max(-1.1, Math.min(1.1, anim.wheel));
      hL.sub(c).applyAxisAngle(ax, a).add(c); hR.sub(c).applyAxisAngle(ax, a).add(c);
    }
    const up = anim.nohand || 0, punch = anim.punch || 0;
    if (up) { hL.lerp(sL.clone().add(V(-0.25, 0.5, 0.05)), up); hR.lerp(sR.clone().add(V(0.25, 0.5, 0.05)), up); }
    if (punch) hR.lerp(sR.clone().add(V(0.15, 0.02, -0.6)), punch);
    limb2(arms[0], sL, hL, UPPER_ARM, FOREARM, V(-0.7, -0.6, 0.45));
    limb2(arms[1], sR, hR, UPPER_ARM, FOREARM, V(0.7, -0.6, 0.45));
    const pL = local(-0.1, -0.02, 0.02), pR = local(0.1, -0.02, 0.02);
    const fL = p.footL.clone().multiplyScalar(inv), fR = p.footR.clone().multiplyScalar(inv);
    if (p.crank && anim.crankA !== undefined) {   // feet ride the pedals round
      const t = anim.crankA, r = p.crank.r, c = p.crank.c.clone().multiplyScalar(inv);
      fL.copy(c).add(V(-0.13, -r * Math.sin(t), r * Math.cos(t)).multiplyScalar(inv)); fR.copy(c).add(V(0.13, r * Math.sin(t), -r * Math.cos(t)).multiplyScalar(inv));
    }
    if (anim.shift) fL.y += anim.shift * 0.08 * inv;   // left foot flicks the gear lever
    const sup = anim.superman || 0, kick = anim.kick || 0;
    if (sup) { fL.lerp(pL.clone().add(V(-0.12, 0.25, 0.8)), sup); fR.lerp(pR.clone().add(V(0.12, 0.25, 0.8)), sup); }
    if (kick) fR.lerp(pR.clone().add(V(0.75, -0.25, -0.2)), kick);
    limb2(legs[0], pL, fL.clone().add(V(0, 0.05, 0.03)), THIGH, SHIN, V(-0.25, 0.25, -1));
    limb2(legs[1], pR, fR.clone().add(V(0, 0.05, 0.03)), THIGH, SHIN, V(0.25, 0.25, -1));
    feet[0].position.copy(fL); feet[1].position.copy(fR);
    feet[0].rotation.set(sup * -1.2, 0, 0); feet[1].rotation.set(sup * -1.2 + kick * -0.8, kick * 0.6, 0);
  };
  return rig;
}

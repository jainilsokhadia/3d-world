// Playable riders: original characters with a simple pose rig (arms and legs aim at the controls).
import * as THREE from 'three';
import { V, ZAX, toon, glow, mesh, box, cyl, ball, limb, bakeColored, INK } from './core.js';

export const CHARACTERS = {
  raju:  { name: 'Raju', blurb: 'Chai-loving gully legend', skin: 0xc68642, top: 0xfff3e0, accent: 0xff9933, pants: 0x3b2f7a, hair: 0x1a1626, style: 'mustache' },
  pinky: { name: 'Pinky', blurb: 'Stunt queen, zero fear', skin: 0xf1c27d, top: 0xff5fa2, accent: 0xffffff, pants: 0x2a2540, hair: 0xff7eb6, style: 'ponytail' },
  bunty: { name: 'Bunty', blurb: 'Cap, shades, no chill', skin: 0x8d5524, top: 0xffd23f, accent: 0xff4f6d, pants: 0x4a6fa5, hair: 0x1a1626, style: 'cap' },
  golu:  { name: 'Golu', blurb: 'Small size, big jumps', skin: 0xe0ac69, top: 0x7ed957, accent: 0x2a6fd1, pants: 0x6b4a36, hair: 0x2a2238, style: 'glasses', scale: 0.86 },
};
export const CHARACTER_ORDER = ['raju', 'pinky', 'bunty', 'golu'];

const ARM_LEN = 0.56, LEG_LEN = 0.78;
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();

export function buildRider(id, outfit = null) {
  const c = { ...CHARACTERS[id], ...(outfit || {}) }, root = new THREE.Group();
  const torso = new THREE.Group(); root.add(torso);
  // torso, head and style pieces, baked into one mesh
  const t = new THREE.Group();
  t.add(limb(V(0, 0, 0), V(0, 0.44, 0), 0.17, toon(c.top)));
  t.add(limb(V(-0.12, 0.38, -0.12), V(0.12, 0.38, -0.12), 0.03, toon(c.accent), false));
  t.add(limb(V(0, 0.44, 0), V(0, 0.54, 0), 0.06, toon(c.skin), false));
  t.add(ball(0.15, c.skin, 0, 0.68, 0));
  for (const sx of [-0.055, 0.055]) {
    const eye = mesh(new THREE.SphereGeometry(0.032, 8, 8), toon(INK), { outline: false }); eye.scale.set(1, 1.45, 0.6); eye.position.set(sx, 0.69, -0.135); t.add(eye);
    const shine = mesh(new THREE.SphereGeometry(0.011, 6, 6), glow(0xffffff), { outline: false }); shine.position.set(sx + 0.01, 0.71, -0.155); t.add(shine);
  }
  const hairCap = mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), c.hair); hairCap.position.set(0, 0.7, 0.01); hairCap.rotation.x = 0.2; t.add(hairCap);
  if (c.style === 'mustache') { t.add(box(0.12, 0.025, 0.03, c.hair, 0, 0.62, -0.145, false)); t.add(limb(V(-0.17, 0.42, -0.05), V(0.17, 0.42, -0.05), 0.05, toon(c.accent), false)); }
  if (c.style === 'ponytail') { t.add(ball(0.08, c.hair, 0, 0.72, 0.17)); t.add(limb(V(0, 0.7, 0.2), V(0, 0.5, 0.3), 0.05, toon(c.hair), false)); }
  if (c.style === 'cap') { t.add(mesh(new THREE.SphereGeometry(0.165, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), c.accent).translateY(0.72)); t.add(box(0.2, 0.02, 0.14, c.accent, 0, 0.74, -0.18, false)); t.add(box(0.2, 0.05, 0.03, 0x1b1530, 0, 0.69, -0.15, false)); }
  if (c.style === 'glasses') { for (const sx of [-0.055, 0.055]) t.add(mesh(new THREE.TorusGeometry(0.035, 0.008, 4, 12), INK, { outline: false }).translateX(sx).translateY(0.69).translateZ(-0.15)); }
  torso.add(bakeColored(t));
  // limbs: groups whose +z axis points at a target, scaled to reach it
  const mkLimb = (len, r, colorA, colorB, end) => {
    const g = new THREE.Group(), seg = new THREE.Group();
    seg.add(mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8).rotateX(Math.PI / 2).translate(0, 0, len / 2), colorA));
    seg.add(end);
    g.add(bakeColored(seg)); g.userData.len = len; return g;
  };
  const armL = mkLimb(ARM_LEN, 0.05, c.top, c.skin, ball(0.055, c.skin, 0, 0, ARM_LEN));
  const armR = mkLimb(ARM_LEN, 0.05, c.top, c.skin, ball(0.055, c.skin, 0, 0, ARM_LEN));
  const legL = mkLimb(LEG_LEN, 0.065, c.pants, c.pants, box(0.11, 0.08, 0.2, 0xffffff, 0, -0.02, LEG_LEN));
  const legR = mkLimb(LEG_LEN, 0.065, c.pants, c.pants, box(0.11, 0.08, 0.2, 0xffffff, 0, -0.02, LEG_LEN));
  root.add(armL, armR, legL, legR);
  root.scale.setScalar(c.scale || 1);
  const rig = { root, torso, armL, armR, legL, legR, def: c, pose: null };

  rig.setPose = (pose) => { rig.pose = pose; };
  // anim: { punch, kick, nohand, superman, crash } each 0..1
  rig.update = (anim = {}) => {
    const p = rig.pose; if (!p) return;
    const s = c.scale || 1, inv = 1 / s;
    const lean = p.lean + (anim.superman || 0) * 0.6 - (anim.nohand || 0) * 0.2;
    torso.position.copy(p.hip).multiplyScalar(inv); torso.rotation.set(-lean, 0, 0);
    const shoulder = (sx) => tmpV.set(sx, 0.42, 0).applyEuler(torso.rotation).add(torso.position).clone();
    const hipPt = (sx) => V(sx, 0, 0.02).applyEuler(torso.rotation).add(torso.position);
    const aim = (limbG, from, target) => {
      limbG.position.copy(from);
      const d = target.clone().sub(from), len = d.length();
      limbG.quaternion.copy(tmpQ.setFromUnitVectors(ZAX, d.normalize()));
      limbG.scale.set(1, 1, Math.max(0.3, len / limbG.userData.len));
    };
    const sL = shoulder(-0.2), sR = shoulder(0.2);
    let hL = p.handL.clone().multiplyScalar(inv), hR = p.handR.clone().multiplyScalar(inv);
    const up = anim.nohand || 0, punch = anim.punch || 0;
    if (up) { hL.lerp(sL.clone().add(V(-0.25, 0.5, 0.05)), up); hR.lerp(sR.clone().add(V(0.25, 0.5, 0.05)), up); }
    if (punch) hR.lerp(sR.clone().add(V(0.15, 0.02, -0.62)), punch);
    aim(rig.armL, sL, hL); aim(rig.armR, sR, hR);
    const pL = hipPt(-0.11), pR = hipPt(0.11);
    let fL = p.footL.clone().multiplyScalar(inv), fR = p.footR.clone().multiplyScalar(inv);
    const sup = anim.superman || 0, kick = anim.kick || 0;
    if (sup) { fL.lerp(pL.clone().add(V(-0.12, 0.25, 0.8)), sup); fR.lerp(pR.clone().add(V(0.12, 0.25, 0.8)), sup); }
    if (kick) fR.lerp(pR.clone().add(V(0.75, -0.25, -0.2)), kick);
    aim(rig.legL, pL, fL); aim(rig.legR, pR, fR);
  };
  return rig;
}

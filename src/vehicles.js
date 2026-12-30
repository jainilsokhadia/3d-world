// Rideable vehicles and traffic models. Generic Indian-street lookalikes with made-up names, no real brands.
import * as THREE from 'three';
import { V, pick, toon, glow, mesh, box, cyl, ball, limb, outlineThin, outlineMid, bakeGroupColored, bakeColored, canvasTex, texMat } from './core.js';

// kind: two (two-wheelers), riksha, car, jcb. tricks: what the stunt buttons do for this ride.
export const VEHICLES = {
  walk:    { name: 'On foot', blurb: 'Walk, run, punch, jump into any ride you find', kind: 'foot', max: 4.2, boost: 8.5, accel: 18, turn: 3.6, hop: 4.6, radius: 0.35, special: 'nohand', stunt: 'none', hit: 'punch' },
  bmx:     { name: 'BMX', blurb: 'Flips, whips, grinds', kind: 'two', max: 15, boost: 22, accel: 10, turn: 2.6, hop: 6.6, radius: 0.45, grind: true, special: 'whip', stunt: 'manual', hit: 'punch' },
  cycle:   { name: 'Desi Cycle', blurb: 'Heavy, steady, no-hander king', kind: 'two', max: 12, boost: 17, accel: 8, turn: 2.4, hop: 5.2, radius: 0.5, grind: true, special: 'nohand', stunt: 'manual', hit: 'punch' },
  moto:    { name: 'Thunder Bike', blurb: 'Fast, wheelies, superman', kind: 'two', max: 30, boost: 40, accel: 14, turn: 2.0, hop: 5.0, radius: 0.6, special: 'superman', stunt: 'manual', stoppie: true, hit: 'punch' },
  thumper: { name: 'Dhak-Dhak 350', blurb: 'Heavy desi thumper, salutes and donuts', kind: 'two', max: 26, boost: 34, accel: 10, turn: 1.9, hop: 4.6, radius: 0.65, special: 'salute', stunt: 'manual', stoppie: true, hit: 'punch', thump: true },
  scooter: { name: 'Rani Scooter', blurb: 'Zippy, selfie no-hander', kind: 'two', max: 22, boost: 28, accel: 11, turn: 2.4, hop: 4.4, radius: 0.55, special: 'nohand', stunt: 'manual', hit: 'punch' },
  riksha:  { name: 'Tuk-Tuk Riksha', blurb: 'Two-wheel tilts, barrel rolls', kind: 'riksha', max: 20, boost: 26, accel: 9, turn: 2.1, hop: 3.8, radius: 1.1, special: 'roll', stunt: 'tilt', hit: 'horn' },
  car800:  { name: 'Chhotu 800', blurb: 'Small, light, drifts easy', kind: 'car', max: 30, boost: 40, accel: 11, turn: 1.9, hop: 4.2, radius: 1.4, special: 'roll', stunt: 'drift', hit: 'horn' },
  lord:    { name: 'Lord Tinku', blurb: 'The legend. Barrel rolls', kind: 'car', max: 33, boost: 44, accel: 12, turn: 1.9, hop: 4.2, radius: 1.5, special: 'roll', stunt: 'drift', hit: 'horn' },
  dabba:   { name: 'Dabba-R', blurb: 'Tall box, two-wheel tilts', kind: 'car', max: 28, boost: 38, accel: 10, turn: 1.8, hop: 4.0, radius: 1.5, special: 'roll', stunt: 'drift', hit: 'horn' },
  tempo:   { name: 'Bhaari Tempo', blurb: 'Heavy, horn OK please', kind: 'car', max: 24, boost: 30, accel: 7, turn: 1.6, hop: 3.4, radius: 1.9, special: 'roll', stunt: 'drift', hit: 'horn' },
  boat:    { name: 'Lehar Jet', blurb: 'Water, roads, anywhere: jumps, rolls, whirlpools', kind: 'boat', max: 24, boost: 32, accel: 11, turn: 2.0, hop: 5.6, radius: 0.85, special: 'roll', stunt: 'surf', hit: 'horn' },
  yacht:   { name: 'Sagar Yacht', blurb: 'Big, smooth, flybridge views. Goes anywhere', kind: 'boat', max: 20, boost: 27, accel: 6, turn: 1.0, hop: 3.2, radius: 1.7, special: 'spin', stunt: 'surf', hit: 'horn' },
  cruise:  { name: 'Maharani Cruise', blurb: 'A whole cruise ship. Slow, huge, unstoppable', kind: 'boat', max: 14, boost: 19, accel: 3.5, turn: 0.55, hop: 1.6, radius: 3.4, special: 'spin', stunt: 'surf', hit: 'horn' },
  bus:     { name: 'City Bus', blurb: 'Grabbed off the road', kind: 'car', max: 19, boost: 24, accel: 5, turn: 1.3, hop: 2.4, radius: 2.0, special: 'roll', stunt: 'drift', hit: 'horn' },
  truck:   { name: 'Truck', blurb: 'Grabbed off the road', kind: 'car', max: 21, boost: 26, accel: 5.5, turn: 1.4, hop: 2.6, radius: 2.0, special: 'roll', stunt: 'drift', hit: 'horn' },
  heli:    { name: 'Udan Khatola Heli', blurb: 'Hover anywhere, climb, drop and land anywhere', kind: 'air', heli: true, max: 30, boost: 42, accel: 8, turn: 1.6, hop: 0, radius: 2.4, special: 'spin', stunt: 'none', hit: 'horn' },
  jet:     { name: 'Toofan Jet', blurb: 'Fast stunt jet. Takes off from the airport runway', kind: 'air', max: 85, boost: 120, accel: 14, turn: 1.1, vrot: 38, vstall: 28, climb: 24, hop: 0, radius: 3, special: 'roll', stunt: 'none', hit: 'horn' },
  airliner: { name: 'Aasmaan Airliner', blurb: 'A big passenger jet. Needs the long runway', kind: 'air', max: 78, boost: 92, accel: 5, turn: 0.45, vrot: 55, vstall: 40, climb: 11, hop: 0, radius: 6, special: 'roll', stunt: 'none', hit: 'horn' },
  jcb:     { name: 'Khudai Machine', blurb: 'Digs, scoops, spins in place', kind: 'jcb', max: 12, boost: 16, accel: 6, turn: 1.8, hop: 5.5, radius: 2.1, special: 'spin', stunt: 'arm', hit: 'dig' },
};
export const VEHICLE_ORDER = ['walk', 'bmx', 'cycle', 'moto', 'thumper', 'scooter', 'riksha', 'car800', 'lord', 'dabba', 'tempo', 'jcb', 'boat', 'yacht', 'cruise', 'heli', 'jet', 'airliner'];

const glass = new THREE.MeshToonMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.45, depthWrite: false });
const hornTex = canvasTex(256, 96, (x, w, h) => {
  x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#c0392b'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '40px "Bangers", "Arial Black", sans-serif'; x.fillStyle = '#1b1530'; x.fillText('HORN OK PLEASE', w / 2, h / 2 + 2);
});
const hornMat = texMat(hornTex, THREE.DoubleSide);

// ---------- wheels ----------
function bikeWheel(r, w, tire = 0x23203a, rim = 0xe6ecff, spokes = 8, sk = 0.01) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(r, w, 8, 26).rotateY(Math.PI / 2), tire));
  g.add(mesh(new THREE.TorusGeometry(r - w, 0.015, 6, 24).rotateY(Math.PI / 2), rim, { outline: false }));
  for (let i = 0; i < spokes / 2; i++) { const s = mesh(new THREE.BoxGeometry(sk, (r - w) * 2, sk * 1.2), rim, { outline: false }); s.rotation.x = i * Math.PI / (spokes / 2); g.add(s); }
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8).rotateZ(Math.PI / 2), 0x2a2540, { outline: false }));
  const baked = bakeColored(g); const out = new THREE.Group(); out.add(baked); out.userData.r = r; out.userData.kind = 'bike'; return out;
}
function carWheel(r, w, hub = 0xcfd6e6) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), 0x23203a));
  g.add(mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 12).rotateZ(Math.PI / 2), hub, { outline: false }));
  for (let i = 0; i < 3; i++) { const s = mesh(new THREE.BoxGeometry(w + 0.04, Math.max(0.05, r * 0.16), r * 1.1), 0x8a90a6, { outline: false }); s.rotation.x = i * Math.PI / 3; g.add(s); }
  const baked = bakeColored(g); const out = new THREE.Group(); out.add(baked); out.userData.r = r; out.userData.kind = 'car'; return out;
}
// pedals that turn with the rider's feet (kept separate from the baked frame so they can spin)
function crankSet(BB, r, CH) {
  const c = new THREE.Group(); c.position.copy(BB);
  c.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12).rotateZ(Math.PI / 2), 0xb8bcc8, { outline: false }));   // chainring
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.x = sx * 0.07; c.add(arm);
    arm.add(limb(V(0, 0, 0), V(0, 0, sx * r), 0.014, CH, false));
    arm.add(box(0.1, 0.025, 0.07, 0x2a2540, sx * 0.05, 0, sx * r, false));
  }
  return c;
}
function steeringWheel(C, R = 0.17, tilt = -0.45) {
  const tiltG = new THREE.Group(); tiltG.position.copy(C); tiltG.rotation.x = tilt;
  const spin = new THREE.Group(); tiltG.add(spin);
  spin.add(mesh(new THREE.TorusGeometry(R, 0.022, 6, 20), 0x23202e, { outline: false }));
  for (let i = 0; i < 3; i++) { const sp = mesh(new THREE.BoxGeometry(0.02, R, 0.02), 0x5a6080, { outline: false }); sp.position.set(Math.sin(i * 2.09) * R / 2, Math.cos(i * 2.09) * R / 2, 0); sp.rotation.z = -i * 2.09; spin.add(sp); }
  spin.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10).rotateX(Math.PI / 2), 0xff3d7f, { outline: false }));
  return { tiltG, spin, tilt };
}
function finish(model) { model.statics.forEach((grp) => bakeGroupColored(grp)); return model; }

// Every builder returns: group (y=0 at ground, forward is -z), wheels, pivots used by tricks, and the rider pose.
// pose: hip, lean, hands and feet in vehicle space (null rider when the driver sits hidden).
const BUILDERS = {
  bmx(color = 0xff3d7f) {
    const group = new THREE.Group(), HT = V(0, 0, -0.41);
    const framePivot = new THREE.Group(); framePivot.position.copy(HT); group.add(framePivot);
    const frame = new THREE.Group(); frame.position.copy(HT).negate(); framePivot.add(frame);
    const frontPivot = new THREE.Group(); frontPivot.position.copy(HT); group.add(frontPivot);
    const front = new THREE.Group(); front.position.copy(HT).negate(); frontPivot.add(front);
    const R = V(0, 0.34, 0.5), BB = V(0, 0.3, 0.06), S = V(0, 0.74, 0.3), H1 = V(0, 0.84, -0.38), H2 = V(0, 0.64, -0.43), F = V(0, 0.34, -0.52), FR = toon(color), CH = toon(0xe6ecff);
    for (const sx of [-0.06, 0.06]) { frame.add(limb(R.clone().setX(sx), BB.clone().setX(sx * 0.6), 0.024, FR)); frame.add(limb(R.clone().setX(sx), S.clone().setX(sx * 0.3), 0.022, FR)); front.add(limb(H2.clone().setX(sx), F.clone().setX(sx), 0.024, FR)); }
    frame.add(limb(BB, S, 0.03, FR)); frame.add(limb(S, H1, 0.032, FR)); frame.add(limb(BB, H2, 0.034, FR)); frame.add(limb(H2, H1, 0.042, FR));
    frame.add(limb(S, V(0, 0.8, 0.33), 0.018, CH, false)); frame.add(box(0.12, 0.05, 0.26, 0x2a2540, 0, 0.82, 0.36));
    const crank = crankSet(BB, 0.17, CH); frame.add(crank);
    for (const sx of [-0.14, 0.14]) frame.add(limb(V(sx * 0.4, 0.34, 0.5), V(sx, 0.34, 0.5), 0.03, CH));
    front.add(limb(H1, V(0, 0.94, -0.36), 0.03, CH)); front.add(limb(V(-0.3, 1.04, -0.34), V(0.3, 1.04, -0.34), 0.017, CH));
    for (const sx of [-1, 1]) { front.add(limb(V(sx * 0.06, 0.93, -0.36), V(sx * 0.22, 1.04, -0.34), 0.016, CH)); front.add(limb(V(sx * 0.24, 1.04, -0.34), V(sx * 0.34, 1.04, -0.34), 0.028, toon(0x2a2540))); }
    const rw = bikeWheel(0.3, 0.045, 0x23203a, 0xffe14d); rw.position.copy(R); frame.add(rw);
    const fw = bikeWheel(0.3, 0.045, 0x23203a, 0xffe14d); fw.position.copy(F); front.add(fw);
    return finish({ group, wheels: [rw, fw], framePivot, frontPivot, crank, statics: [frame, front], height: 1.0, length: 1.3,
      pose: { crank: { c: BB.clone(), r: 0.17 }, hip: V(0, 1.0, 0.16), lean: 0.45, handL: V(-0.28, 1.05, -0.34), handR: V(0.28, 1.05, -0.34), footL: V(-0.12, 0.34, 0.23), footR: V(0.12, 0.34, -0.11), stand: true } });
  },
  cycle(color = 0x23202e) {
    const group = new THREE.Group(), HT = V(0, 0, -0.5);
    const frame = new THREE.Group(); group.add(frame);
    const frontPivot = new THREE.Group(); frontPivot.position.copy(HT); group.add(frontPivot);
    const front = new THREE.Group(); front.position.copy(HT).negate(); frontPivot.add(front);
    const R = V(0, 0.4, 0.55), BB = V(0, 0.32, 0.02), S = V(0, 0.95, 0.25), H1 = V(0, 1.0, -0.48), H2 = V(0, 0.8, -0.52), F = V(0, 0.4, -0.64), FR = toon(color), CH = toon(0xe6ecff);
    for (const sx of [-0.06, 0.06]) { frame.add(limb(R.clone().setX(sx), BB.clone().setX(sx * 0.6), 0.02, FR)); frame.add(limb(R.clone().setX(sx), S.clone().setX(sx * 0.3), 0.02, FR)); front.add(limb(H2.clone().setX(sx), F.clone().setX(sx), 0.02, FR)); }
    frame.add(limb(BB, S, 0.026, FR)); frame.add(limb(S, H1, 0.026, FR)); frame.add(limb(BB, H2, 0.028, FR)); frame.add(limb(H2, H1, 0.032, FR));
    frame.add(box(0.36, 0.03, 0.4, 0x3b3550, 0, 0.98, 0.62)); frame.add(limb(V(0, 0.78, 0.45), V(0, 0.98, 0.45), 0.012, CH, false));   // rear carrier
    frame.add(box(0.16, 0.08, 0.28, 0x6b4a36, 0, 1.0, 0.24));
    frame.add(mesh(new THREE.TorusGeometry(0.46, 0.02, 4, 20, Math.PI * 0.6).rotateY(Math.PI / 2).rotateX(-Math.PI * 0.05), CH, { outline: false }).translateY(0.4).translateZ(0.55));
    front.add(limb(H1, V(0, 1.12, -0.46), 0.024, CH)); front.add(limb(V(-0.32, 1.14, -0.3), V(0.32, 1.14, -0.3), 0.018, CH));
    for (const sx of [-1, 1]) front.add(limb(V(sx * 0.02, 1.12, -0.46), V(sx * 0.3, 1.14, -0.3), 0.016, CH));
    front.add(ball(0.04, 0xffe14d, 0.22, 1.18, -0.32));   // bell
    const crank = crankSet(BB, 0.17, CH); frame.add(crank);
    const rw = bikeWheel(0.38, 0.03, 0x23203a, 0xe6ecff, 12); rw.position.copy(R); frame.add(rw);
    const fw = bikeWheel(0.38, 0.03, 0x23203a, 0xe6ecff, 12); fw.position.copy(F); front.add(fw);
    return finish({ group, wheels: [rw, fw], frontPivot, crank, statics: [frame, front], height: 1.2, length: 1.6,
      pose: { crank: { c: BB.clone(), r: 0.17 }, hip: V(0, 1.04, 0.24), lean: 0.2, handL: V(-0.3, 1.14, -0.3), handR: V(0.3, 1.14, -0.3), footL: V(-0.14, 0.42, 0.1), footR: V(0.14, 0.22, -0.05) } });
  },
  // classic heavy thumper: rounded chrome-trim tank, round lamp, tall bars, long chrome exhaust (original design, no badges)
  thumper(color = 0x1b1b24) {
    const group = new THREE.Group(), HT = V(0, 0, -0.66);
    const body = new THREE.Group(); group.add(body);
    const frontPivot = new THREE.Group(); frontPivot.position.copy(HT); group.add(frontPivot);
    const front = new THREE.Group(); front.position.copy(HT).negate(); frontPivot.add(front);
    const CH = toon(0xe6ecff);
    const tank = ball(0.26, color, 0, 0.92, -0.28); tank.scale.set(0.85, 0.62, 1.35); body.add(tank);
    body.add(box(0.05, 0.03, 0.52, 0xffd23f, 0.2, 0.95, -0.28, false)); body.add(box(0.05, 0.03, 0.52, 0xffd23f, -0.2, 0.95, -0.28, false));   // gold pinstripes
    body.add(box(0.32, 0.1, 0.42, 0x3b2a20, 0, 0.9, 0.18));             // sprung rider seat
    body.add(box(0.28, 0.08, 0.32, 0x3b2a20, 0, 0.86, 0.6));            // pillion seat
    body.add(box(0.3, 0.36, 0.4, 0x23202e, 0, 0.52, -0.05));            // engine block
    for (let i = 0; i < 4; i++) body.add(box(0.34, 0.025, 0.3, 0xcfd6e6, 0, 0.62 + i * 0.06, -0.12, false));   // chrome fins
    body.add(limb(V(0.16, 0.42, -0.1), V(0.2, 0.36, 1.05), 0.055, CH)); body.add(cyl(0.07, 0.05, 0.22, 0xe6ecff, 0.2, 0.36, 1.12).rotateX(Math.PI / 2));   // long exhaust, fishtail
    body.add(box(0.3, 0.06, 0.62, color, 0, 0.7, 0.85)); body.add(box(0.16, 0.08, 0.06, 0xff4040, 0, 0.78, 1.15));   // rear fender, tail lamp
    body.add(box(0.12, 0.3, 0.32, 0x23202e, 0.2, 0.68, 0.45)); body.add(box(0.12, 0.3, 0.32, 0x23202e, -0.2, 0.68, 0.45));   // side boxes
    for (const sx of [-0.13, 0.13]) body.add(limb(V(sx, 0.4, 0.82), V(sx * 0.7, 0.82, 0.2), 0.03, CH));
    front.add(limb(V(-0.08, 1.1, -0.62), V(-0.08, 0.36, -1.0), 0.035, CH)); front.add(limb(V(0.08, 1.1, -0.62), V(0.08, 0.36, -1.0), 0.035, CH));
    front.add(limb(V(-0.4, 1.2, -0.5), V(0.4, 1.2, -0.5), 0.022, CH));   // tall wide bars
    for (const sx of [-1, 1]) { front.add(limb(V(sx * 0.08, 1.1, -0.62), V(sx * 0.3, 1.2, -0.52), 0.02, CH)); front.add(limb(V(sx * 0.36, 1.2, -0.5), V(sx * 0.46, 1.2, -0.5), 0.03, toon(0x23202e))); }
    front.add(cyl(0.14, 0.14, 0.12, 0xe6ecff, 0, 1.0, -0.78).rotateX(Math.PI / 2)); front.add(cyl(0.11, 0.11, 0.13, 0xfffbe6, 0, 1.0, -0.79, 12, false).rotateX(Math.PI / 2));   // round lamp
    front.add(box(0.24, 0.06, 0.5, color, 0, 0.7, -1.0));               // deep front fender
    const rw = carWheel(0.34, 0.16); rw.position.set(0, 0.34, 0.86); body.add(rw);
    const fw = carWheel(0.34, 0.12); fw.position.set(0, 0.34, -1.02); front.add(fw);
    return finish({ group, wheels: [rw, fw], frontPivot, exhaust: V(0.2, 0.36, 1.24), statics: [body, front], height: 1.25, length: 2.25,
      pose: { hip: V(0, 1.0, 0.2), lean: 0.12, handL: V(-0.4, 1.2, -0.5), handR: V(0.4, 1.2, -0.5), footL: V(-0.22, 0.42, -0.25), footR: V(0.22, 0.42, -0.25) } });
  },
  moto(color = 0xc0392b) {
    const group = new THREE.Group(), HT = V(0, 0, -0.62);
    const body = new THREE.Group(); group.add(body);
    const frontPivot = new THREE.Group(); frontPivot.position.copy(HT); group.add(frontPivot);
    const front = new THREE.Group(); front.position.copy(HT).negate(); frontPivot.add(front);
    body.add(box(0.36, 0.28, 0.6, color, 0, 0.88, -0.25));               // tank
    body.add(box(0.3, 0.12, 0.6, 0x23202e, 0, 0.86, 0.3));              // seat
    body.add(box(0.34, 0.34, 0.42, 0x5a6080, 0, 0.55, -0.05));          // engine
    body.add(limb(V(0.18, 0.45, 0.1), V(0.2, 0.55, 0.8), 0.05, toon(0xcfd6e6)));   // exhaust
    body.add(box(0.28, 0.08, 0.5, color, 0, 0.74, 0.75)); body.add(box(0.2, 0.08, 0.08, 0xff4040, 0, 0.78, 1.0));
    for (const sx of [-0.12, 0.12]) body.add(limb(V(sx, 0.45, 0.82), V(sx * 0.6, 0.7, 0.1), 0.03, toon(0x5a6080)));
    front.add(limb(V(0, 1.02, -0.6), V(0, 0.45, -0.95), 0.04, toon(0xcfd6e6)));
    front.add(limb(V(-0.36, 1.06, -0.55), V(0.36, 1.06, -0.55), 0.02, toon(0x23202e)));
    front.add(cyl(0.11, 0.11, 0.1, 0xe6ecff, 0, 0.95, -0.72).rotateX(Math.PI / 2)); front.add(cyl(0.085, 0.085, 0.11, 0xfffbe6, 0, 0.95, -0.73, 12, false).rotateX(Math.PI / 2));
    front.add(box(0.2, 0.05, 0.4, color, 0, 0.72, -0.95));
    const rw = carWheel(0.32, 0.18); rw.position.set(0, 0.32, 0.82); body.add(rw);
    const fw = carWheel(0.32, 0.14); fw.position.set(0, 0.32, -0.98); front.add(fw);
    return finish({ group, wheels: [rw, fw], frontPivot, exhaust: V(0.2, 0.55, 0.85), statics: [body, front], height: 1.1, length: 2.1,
      pose: { hip: V(0, 0.98, 0.25), lean: 0.55, handL: V(-0.34, 1.06, -0.55), handR: V(0.34, 1.06, -0.55), footL: V(-0.2, 0.45, 0.1), footR: V(0.2, 0.45, 0.1) } });
  },
  scooter(color = 0x2ec4ff) {
    const group = new THREE.Group(), HT = V(0, 0, -0.52);
    const body = new THREE.Group(); group.add(body);
    const frontPivot = new THREE.Group(); frontPivot.position.copy(HT); group.add(frontPivot);
    const front = new THREE.Group(); front.position.copy(HT).negate(); frontPivot.add(front);
    body.add(box(0.42, 0.06, 0.6, 0x2a2540, 0, 0.3, -0.05));            // floorboard
    body.add(box(0.46, 0.85, 0.12, color, 0, 0.72, -0.42));             // front shield
    body.add(box(0.44, 0.45, 0.7, color, 0, 0.55, 0.45));               // rear body
    body.add(box(0.34, 0.1, 0.62, 0x23202e, 0, 0.83, 0.42));            // seat
    body.add(box(0.12, 0.06, 0.06, 0xff4040, 0, 0.62, 0.81));
    front.add(limb(V(0, 1.05, -0.47), V(0, 0.25, -0.62), 0.035, toon(0x5a6080)));
    front.add(box(0.56, 0.12, 0.12, color, 0, 1.08, -0.47)); front.add(box(0.14, 0.1, 0.04, 0xfffbe6, 0, 1.06, -0.54, false));
    front.add(box(0.2, 0.05, 0.36, color, 0, 0.42, -0.62));
    const rw = carWheel(0.22, 0.14); rw.position.set(0, 0.22, 0.55); body.add(rw);
    const fw = carWheel(0.22, 0.12); fw.position.set(0, 0.22, -0.62); front.add(fw);
    return finish({ group, wheels: [rw, fw], frontPivot, exhaust: V(0.18, 0.32, 0.7), statics: [body, front], height: 1.1, length: 1.7,
      pose: { hip: V(0, 0.92, 0.3), lean: 0.05, handL: V(-0.26, 1.08, -0.47), handR: V(0.26, 1.08, -0.47), footL: V(-0.12, 0.33, -0.15), footR: V(0.12, 0.33, -0.15) } });
  },
  riksha(color = 0x2e9e5b) {
    const group = new THREE.Group();
    const body = new THREE.Group(); group.add(body);
    const frontPivot = new THREE.Group(); frontPivot.position.set(0, 0, -1.2); group.add(frontPivot);
    body.add(box(1.3, 0.55, 1.6, color, 0, 0.55, 0.35));                // passenger tub
    body.add(box(0.8, 0.5, 0.9, color, 0, 0.5, -0.85));                 // front fascia
    body.add(box(0.5, 0.25, 0.08, 0xfffbe6, 0, 0.82, -1.31, false));
    body.add(box(1.36, 0.08, 2.5, 0xffd23f, 0, 1.85, -0.05));           // canopy roof
    body.add(mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0xffd23f).translateY(1.2).translateZ(1.15));
    for (const [x, z] of [[-0.62, -0.75], [0.62, -0.75], [-0.62, 1.12], [0.62, 1.12]]) body.add(cyl(0.03, 0.03, 1.2, 0x2a2540, x, 1.25, z, 6, false));
    body.add(box(0.7, 0.12, 0.4, 0x23202e, 0, 0.88, -0.35)); body.add(box(1.1, 0.14, 0.5, 0x23202e, 0, 0.88, 0.75)); body.add(box(1.1, 0.5, 0.1, 0x23202e, 0, 1.1, 1.05));
    body.add(box(0.06, 0.5, 0.5, 0xffd23f, -0.66, 0.6, 0.2, false)); body.add(box(0.06, 0.5, 0.5, 0xffd23f, 0.66, 0.6, 0.2, false));
    const fw = carWheel(0.24, 0.14); fw.position.set(0, 0.24, 0); frontPivot.add(fw);
    frontPivot.add(limb(V(0, 1.15, 0.1), V(0, 0.24, 0), 0.03, toon(0x5a6080), false));
    frontPivot.add(limb(V(-0.32, 1.12, 0.3), V(0.32, 1.12, 0.3), 0.02, toon(0x23202e)));
    const rl = carWheel(0.26, 0.16); rl.position.set(-0.6, 0.26, 0.75); body.add(rl);
    const rr = carWheel(0.26, 0.16); rr.position.set(0.6, 0.26, 0.75); body.add(rr);
    return finish({ group, wheels: [fw, rl, rr], frontPivot, statics: [body], height: 1.9, length: 2.6, width: 1.4,
      pose: { hip: V(0, 0.98, -0.35), lean: 0.05, handL: V(-0.3, 1.12, -0.9), handR: V(0.3, 1.12, -0.9), footL: V(-0.15, 0.32, -0.8), footR: V(0.15, 0.32, -0.8) } });
  },
  car800(color = 0xffffff) { return car({ len: 3.4, wid: 1.45, bodyH: 0.62, cabH: 0.6, cabLen: 1.7, cabZ: 0.15, color }); },
  lord(color = 0xc0392b) { return car({ len: 3.6, wid: 1.5, bodyH: 0.6, cabH: 0.62, cabLen: 1.9, cabZ: 0.2, color, spoiler: true }); },
  dabba(color = 0x2a6fd1) { return car({ len: 3.6, wid: 1.5, bodyH: 0.62, cabH: 0.95, cabLen: 2.3, cabZ: 0.3, color }); },
  tempo(color = 0xff9f1c) {
    const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    body.add(box(1.8, 0.35, 4.6, 0x3b3550, 0, 0.55, 0.2));                // chassis
    body.add(box(1.8, 1.3, 1.4, color, 0, 1.35, -1.6));                   // cabin
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.05), glass); ws.position.set(0, 1.65, -2.31); ws.userData.keep = true; body.add(ws);
    body.add(box(1.84, 0.12, 1.44, 0x2e9e5b, 0, 2.05, -1.6, false));
    body.add(box(1.8, 0.1, 3.0, 0x6b4a36, 0, 0.78, 0.75));                // bed
    for (const sx of [-0.88, 0.88]) body.add(box(0.06, 0.7, 3.0, 0xffd23f, sx, 1.15, 0.75));
    body.add(box(1.8, 0.7, 0.06, 0xffd23f, 0, 1.15, 2.25));
    for (const sx of [-0.92, 0.92]) for (let k = 0; k < 5; k++) body.add(box(0.02, 0.18, 0.4, k % 2 ? 0xc0392b : 0x2e9e5b, sx, 1.15, -0.3 + k * 0.55, false));
    body.add(box(0.5, 0.2, 0.06, 0xfffbe6, -0.6, 0.95, -2.31, false)); body.add(box(0.5, 0.2, 0.06, 0xfffbe6, 0.6, 0.95, -2.31, false));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), hornMat); sign.position.set(0, 1.15, 2.29); sign.userData.keep = true; body.add(sign);
    const wheels = [];
    for (const [x, z] of [[-0.85, -1.5], [0.85, -1.5], [-0.85, 1.4], [0.85, 1.4]]) { const w = carWheel(0.4, 0.28); w.position.set(x, 0.4, z); w.userData.front = z < 0; body.add(w); wheels.push(w); }
    const TW = V(0.35, 1.38, -1.98), tsw = steeringWheel(TW, 0.2, -0.6); body.add(tsw.tiltG);
    return finish({ group, wheels, statics: [body], steerWheel: tsw, exhaust: V(0.7, 0.4, 2.45), height: 2.1, length: 4.8, width: 1.9, driver: V(0, 1.2, -1.6),
      pose: { wheel: { c: TW, tilt: tsw.tilt }, hip: V(0.35, 1.05, -1.5), lean: 0.05, handL: V(0.15, 1.35, -2.0), handR: V(0.55, 1.35, -2.0), footL: V(0.25, 0.75, -2.0), footR: V(0.45, 0.75, -2.0), seated: true } });
  },
  jcb(color = 0xffc21a) {
    const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    body.add(box(2.0, 0.9, 3.2, color, 0, 1.2, 0.2));
    body.add(box(1.6, 0.6, 1.4, color, 0, 1.95, -0.9));
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), glass); cab.position.set(0, 2.4, 0.5); cab.userData.keep = true; body.add(cab);
    for (const [x, z] of [[-0.75, -0.25], [0.75, -0.25], [-0.75, 1.25], [0.75, 1.25]]) body.add(box(0.1, 1.3, 0.1, 0x23202e, x, 2.4, z, false));
    body.add(box(1.6, 0.12, 1.6, color, 0, 3.1, 0.5));
    body.add(cyl(0.06, 0.06, 0.8, 0x3b3550, 0.7, 2.6, -1.2, 6, false));
    // front loader arm and bucket
    const loader = new THREE.Group(); loader.position.set(0, 1.4, -0.8); body.add(loader);
    for (const sx of [-0.85, 0.85]) loader.add(limb(V(sx, 0, 0), V(sx, -0.6, -1.8), 0.1, toon(color)));
    loader.add(box(2.2, 0.7, 0.7, 0x5a6080, 0, -0.8, -2.1));
    // rear backhoe: boom, stick, bucket
    const boom = new THREE.Group(); boom.position.set(0, 1.6, 1.8); body.add(boom);
    boom.add(limb(V(0, 0, 0), V(0, 1.6, 1.6), 0.14, toon(color)));
    const stick = new THREE.Group(); stick.position.set(0, 1.6, 1.6); boom.add(stick);
    stick.add(limb(V(0, 0, 0), V(0, -1.6, 0.8), 0.1, toon(color)));
    stick.add(box(0.6, 0.5, 0.5, 0x5a6080, 0, -1.8, 0.9));
    const wheels = [];
    for (const [x, z, r] of [[-1.0, -0.9, 0.5], [1.0, -0.9, 0.5], [-1.0, 1.0, 0.75], [1.0, 1.0, 0.75]]) { const w = carWheel(r, 0.45); w.position.set(x, r, z); w.userData.front = z < 0; body.add(w); wheels.push(w); }
    return finish({ group, wheels, statics: [body, loader, boom, stick], loader, boom, stick, height: 3.2, length: 4.5, width: 2.2,
      pose: { hip: V(0, 2.05, 0.6), lean: 0.05, handL: V(-0.3, 2.3, 0.0), handR: V(0.3, 2.3, 0.0), footL: V(-0.2, 1.75, 0.0), footR: V(0.2, 1.75, 0.0), seated: true } });
  },
  // traffic-only
  bus(color = 0xd9332b) {
    const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    body.add(box(2.4, 2.2, 10, color, 0, 1.6, 0)); body.add(box(2.42, 0.4, 10.02, 0xfff3e0, 0, 2.2, 0, false));
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.7, 9.2), glass); win.position.set(0, 2.2, 0); win.userData.keep = true; body.add(win);
    body.add(box(2.42, 0.3, 10.02, 0x23202e, 0, 0.6, 0, false));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.6), hornMat); sign.position.set(0, 1.4, 5.02); sign.userData.keep = true; body.add(sign);
    const wheels = [];
    for (const [x, z] of [[-1.1, -3.4], [1.1, -3.4], [-1.1, 3.4], [1.1, 3.4]]) { const w = carWheel(0.5, 0.35); w.position.set(x, 0.5, z); body.add(w); wheels.push(w); }
    return finish({ group, wheels, statics: [body], height: 2.8, length: 10, width: 2.4, driver: V(0.7, 1.9, -4.3) });
  },
  truck(color = 0xff7a1a) {
    const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    body.add(box(2.3, 2.1, 1.8, color, 0, 1.75, -3.0)); body.add(box(2.34, 0.5, 1.84, 0x2e9e5b, 0, 2.95, -3.0, false));
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 0.05), glass); ws.position.set(0, 2.2, -3.92); ws.userData.keep = true; body.add(ws);
    body.add(box(2.4, 2.4, 5.2, 0x40c4b0, 0, 2.0, 0.8));
    for (let k = 0; k < 6; k++) body.add(box(2.42, 0.18, 0.5, [0xff4f6d, 0xffd23f, 0x2e9e5b][k % 3], 0, 1.0, -1.4 + k * 0.85, false));
    body.add(box(2.3, 0.3, 7.2, 0x3b3550, 0, 0.65, -0.2));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.7), hornMat); sign.position.set(0, 1.8, 3.42); sign.userData.keep = true; body.add(sign);
    const wheels = [];
    for (const [x, z] of [[-1.05, -2.8], [1.05, -2.8], [-1.05, 2.2], [1.05, 2.2]]) { const w = carWheel(0.5, 0.35); w.position.set(x, 0.5, z); body.add(w); wheels.push(w); }
    return finish({ group, wheels, statics: [body], height: 3.2, length: 7.4, width: 2.4, driver: V(0.6, 2.1, -3.0) });
  },
};

function car({ len, wid, bodyH, cabH, cabLen, cabZ, color, spoiler }) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const y0 = 0.32;
  body.add(box(wid, bodyH, len, color, 0, y0 + bodyH / 2, 0));
  const cabY = y0 + bodyH + cabH / 2;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.14, cabH, cabLen), glass); cab.position.set(0, cabY, cabZ); cab.userData.keep = true; body.add(cab);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) body.add(box(0.07, cabH, 0.08, color, x * (wid / 2 - 0.1), cabY, cabZ + z * (cabLen / 2 - 0.04), false));
  body.add(box(wid - 0.1, 0.07, cabLen + 0.04, color, 0, y0 + bodyH + cabH + 0.03, cabZ));
  body.add(box(wid + 0.04, 0.18, 0.12, 0xb8bcc8, 0, y0 + 0.12, -len / 2 - 0.02, false)); body.add(box(wid + 0.04, 0.18, 0.12, 0xb8bcc8, 0, y0 + 0.12, len / 2 + 0.02, false));
  for (const sx of [-1, 1]) { body.add(box(0.3, 0.14, 0.04, 0xfffbe6, sx * (wid / 2 - 0.25), y0 + bodyH * 0.65, -len / 2 - 0.02, false)); body.add(box(0.26, 0.12, 0.04, 0xff3030, sx * (wid / 2 - 0.22), y0 + bodyH * 0.65, len / 2 + 0.02, false)); }
  if (spoiler) body.add(box(wid - 0.2, 0.06, 0.3, 0x23202e, 0, y0 + bodyH + cabH + 0.15, cabZ + cabLen / 2 + 0.05, false));
  const wheels = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = carWheel(0.3, 0.22); w.position.set(x * (wid / 2 - 0.02), 0.3, z * (len / 2 - 0.62)); w.userData.front = z < 0; body.add(w); wheels.push(w); }
  const WC = V(-0.32, y0 + bodyH + 0.22, cabZ - 0.5), sw = steeringWheel(WC); body.add(sw.tiltG);
  return finish({ group, wheels, statics: [body], steerWheel: sw, exhaust: V(wid / 2 - 0.3, y0 + 0.08, len / 2 + 0.05), height: y0 + bodyH + cabH, length: len, width: wid, driver: V(-0.32, y0 + bodyH + 0.1, cabZ - 0.1),
    pose: { wheel: { c: WC, tilt: sw.tilt }, hip: V(-0.32, y0 + bodyH - 0.05, cabZ + 0.15), lean: 0.1, handL: V(-0.49, y0 + bodyH + 0.24, cabZ - 0.46), handR: V(-0.15, y0 + bodyH + 0.24, cabZ - 0.46), footL: V(-0.42, y0 + 0.2, cabZ - 0.7), footR: V(-0.22, y0 + 0.2, cabZ - 0.7), seated: true } });
}

// Jet boat: pointed hull that sits a little under the water line.
BUILDERS.boat = function boat(color = 0xff4f8b) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const outline = (pts) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]); sh.closePath(); return sh; };
  const hullShape = outline([[-0.5, -1.15], [0.5, -1.15], [0.56, -0.2], [0.42, 0.6], [0.16, 1.15], [0, 1.32], [-0.16, 1.15], [-0.42, 0.6], [-0.56, -0.2]]);
  const slab = (sh, depth, y, c, bevel = 0.06) => { const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, y, 0); return mesh(g, c); };
  body.add(slab(hullShape, 0.22, -0.16, 0xf4f1ea));                               // white hull
  const deckShape = outline([[-0.44, -1.08], [0.44, -1.08], [0.5, -0.2], [0.36, 0.55], [0.12, 1.05], [0, 1.18], [-0.12, 1.05], [-0.36, 0.55], [-0.5, -0.2]]);
  body.add(slab(deckShape, 0.16, 0.1, color, 0.04));                               // coloured deck
  body.add(box(1.1, 0.05, 0.08, 0x1b1530, 0, 0.12, 0.2, false));                  // rub strip
  body.add(box(0.36, 0.16, 0.9, 0x23202e, 0, 0.42, 0.25));                         // seat
  body.add(box(0.4, 0.26, 0.42, color, 0, 0.46, -0.45));                           // console
  const ws = mesh(new THREE.BoxGeometry(0.44, 0.24, 0.03), glass, { outline: false }); ws.position.set(0, 0.66, -0.62); ws.rotation.x = -0.5; body.add(ws);
  body.add(limb(V(-0.34, 0.74, -0.42), V(0.34, 0.74, -0.42), 0.022, toon(0x23202e)));   // handlebar
  body.add(limb(V(0, 0.55, -0.45), V(0, 0.74, -0.42), 0.03, toon(0x5a6080), false));
  for (const sx of [-0.27, 0.27]) body.add(box(0.2, 0.04, 0.55, 0x2a2540, sx, 0.24, 0.05, false));   // footwells
  body.add(box(0.5, 0.06, 0.12, 0xffd23f, 0, 0.3, -0.95, false));                  // nose stripe
  body.add(cyl(0.07, 0.09, 0.16, 0x5a6080, 0, 0.05, 1.2, 10, false).rotateX(Math.PI / 2));   // jet nozzle
  return finish({ group, wheels: [], statics: [body], height: 0.9, length: 2.5, width: 1.1, boat: true,
    pose: { hip: V(0, 0.78, 0.22), lean: 0.38, handL: V(-0.32, 0.8, -0.42), handR: V(0.32, 0.8, -0.42), footL: V(-0.27, 0.28, 0.0), footR: V(0.27, 0.28, 0.0) } });
};

export function buildVehicle(type, color) {
  const m = BUILDERS[type](color);
  m.type = type;
  return m;
}
// A tiny baked driver for traffic: head and shoulders only.
export function driverBust(skin, shirt, hair) {
  const g = new THREE.Group();
  g.add(box(0.42, 0.4, 0.26, shirt, 0, 0.2, 0));
  g.add(ball(0.15, skin, 0, 0.55, 0));
  g.add(mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), hair).translateY(0.58));
  return bakeColored(g);
}
export const TRAFFIC_TYPES = [
  ['car800', [0xffffff, 0xe8e0d0, 0xc0392b, 0x2a6fd1]], ['lord', [0xc0392b, 0xffffff, 0x9aa3ad, 0xffd23f]], ['dabba', [0x2a6fd1, 0xffffff, 0x2e9e5b, 0x9aa3ad]],
  ['riksha', [0x2e9e5b]], ['scooter', [0x2ec4ff, 0xff5fa2, 0xffffff, 0xffd23f]], ['moto', [0xc0392b, 0x23202e, 0x2a6fd1]], ['thumper', [0x1b1b24, 0x1f5f3a, 0x7a1010]], ['tempo', [0xff9f1c, 0x40c4b0]],
  ['bus', [0xd9332b, 0x2a6fd1]], ['truck', [0xff7a1a, 0xc0392b, 0x2e9e5b]],
];
export const TRAFFIC_WEIGHTS = [5, 5, 4, 6, 4, 3, 3, 2, 1, 1];
export { pick };

// a pointed hull outline (nose towards -z), scaled to a length and width
function hullShape(len, wid, nose = 0.32) {
  const L = len / 2, Wd = wid / 2, sh = new THREE.Shape();
  sh.moveTo(-Wd * 0.92, -L); sh.lineTo(Wd * 0.92, -L); sh.lineTo(Wd, -L * 0.3); sh.lineTo(Wd * 0.9, L * (1 - nose * 1.4));
  sh.quadraticCurveTo(Wd * 0.55, L * (1 - nose * 0.35), 0, L); sh.quadraticCurveTo(-Wd * 0.55, L * (1 - nose * 0.35), -Wd * 0.9, L * (1 - nose * 1.4)); sh.lineTo(-Wd, -L * 0.3); sh.closePath();
  return sh;
}
const slabOf = (sh, depth, y, c, bevel = 0.08) => mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, y, 0), c);
// a row of dark windows along one side of a deck
function windowRow(body, len, x, y, z, h, n, c = 0x1f3550, side = 1) {
  for (let i = 0; i < n; i++) body.add(box(0.04, h, len / n * 0.7, c, x + side * 0.02, y, z - len / 2 + (i + 0.5) * len / n, false));
}

// On foot: no vehicle, just the hero. The legs and arms are moved by the game as you walk.
BUILDERS.walk = function walk() {
  return finish({ group: new THREE.Group(), wheels: [], statics: [], height: 1.7, length: 0.6, width: 0.5, foot: true,
    pose: { walk: true, hip: V(0, 0.86, 0), lean: 0.03, handL: V(-0.27, 0.52, 0.02), handR: V(0.27, 0.52, 0.02), footL: V(-0.1, 0.05, 0), footR: V(0.1, 0.05, 0) } });
};

// Yacht: sleek white hull with a blue stripe, a cabin with dark glass, a flybridge where you stand at the wheel.
BUILDERS.yacht = function yacht(color = 0x1f6fff) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const LEN = 11, WID = 3.4;
  body.add(slabOf(hullShape(LEN, WID), 1.3, -0.55, 0xf7f6f2, 0.12));
  body.add(slabOf(hullShape(LEN * 0.995, WID * 1.01), 0.18, 0.25, color, 0.03));          // stripe
  body.add(slabOf(hullShape(LEN * 0.94, WID * 0.9), 0.12, 0.78, 0xc8955a, 0.03));       // teak deck
  body.add(box(2.7, 1.3, 4.8, 0xf7f6f2, 0, 1.5, 0.6));                                     // cabin
  for (const sx of [-1, 1]) windowRow(body, 4.2, sx * 1.35, 1.6, 0.6, 0.55, 4, 0x1f3550, sx);
  const ws = mesh(new THREE.BoxGeometry(2.5, 0.7, 0.05), glass, { outline: false }); ws.position.set(0, 1.75, -1.85); ws.rotation.x = -0.6; body.add(ws);
  body.add(box(2.9, 0.12, 5.4, 0xf7f6f2, 0, 2.2, 0.8));                                    // flybridge floor
  body.add(box(1.0, 0.9, 0.6, 0xf7f6f2, 0, 2.7, -0.9));                                    // helm console
  body.add(box(2.4, 0.5, 0.7, 0x2a2540, 0, 2.5, 1.2));                                     // sofa
  for (const sx of [-1, 1]) { body.add(limb(V(sx * 1.3, 2.9, -1.8), V(sx * 1.2, 3.9, 0.4), 0.06, toon(0xd8dce6))); }   // radar arch
  body.add(limb(V(-1.2, 3.9, 0.4), V(1.2, 3.9, 0.4), 0.06, toon(0xd8dce6))); body.add(box(0.7, 0.12, 0.25, 0x23202e, 0, 4.0, 0.4, false));
  for (const sx of [-1, 1]) body.add(limb(V(sx * 1.45, 1.2, -3.6), V(sx * 0.5, 1.2, -5.0), 0.035, toon(0xd8dce6), false));   // bow rails
  body.add(box(WID * 0.8, 0.12, 1.2, 0xc8955a, 0, 0.35, 5.8, false));                     // swim platform
  const wheel = mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 16), 0x23202e, { outline: false }); wheel.position.set(0, 3.25, -0.62); wheel.rotation.x = -0.4; body.add(wheel);
  return finish({ group, wheels: [], statics: [body], height: 4.2, length: LEN, width: WID, boat: true,
    pose: { hip: V(0, 3.25, 0.05), lean: 0.08, handL: V(-0.22, 3.3, -0.56), handR: V(0.22, 3.3, -0.56), footL: V(-0.18, 2.3, -0.05), footR: V(0.18, 2.3, 0.05), stand: true } });
};

// Cruise ship: tall white decks with rows of windows, lifeboats, a pool on top and a red funnel. You steer from the bridge wing.
BUILDERS.cruise = function cruise(color = 0x16326b) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const LEN = 32, WID = 7;
  body.add(slabOf(hullShape(LEN, WID, 0.22), 2.2, -0.8, color, 0.15));                        // dark lower hull
  body.add(slabOf(hullShape(LEN * 0.99, WID * 0.99, 0.22), 1.6, 1.4, 0xf7f6f2, 0.1));        // white upper hull
  body.add(slabOf(hullShape(LEN * 0.995, WID * 1.0, 0.22), 0.16, 1.35, 0xd9332b, 0.02));     // red waterline stripe
  for (const sx of [-1, 1]) windowRow(body, LEN * 0.7, sx * WID / 2 * 0.98, 2.3, 1.5, 0.35, 18, 0x1f3550, sx);   // portholes
  const decks = [[6.4, 22, 3.0], [6.0, 19, 5.3], [5.4, 15, 7.6], [4.6, 10, 9.9]];
  decks.forEach(([w, l, y], i) => {
    body.add(box(w, 2.2, l, 0xf7f6f2, 0, y + 1.1, 1.5 + i * 0.6));
    for (const sx of [-1, 1]) { windowRow(body, l * 0.92, sx * w / 2, y + 1.2, 1.5 + i * 0.6, 0.8, Math.round(l / 1.6), i === 0 ? 0x2a6fd1 : 0x1f3550, sx); body.add(box(0.06, 0.08, l, 0x9aa3ad, sx * (w / 2 + 0.06), y + 2.15, 1.5 + i * 0.6, false)); }
    body.add(box(w * 0.9, 0.7, 0.06, 0x1f3550, 0, y + 1.2, 1.5 + i * 0.6 - l / 2 - 0.02, false));   // front windows
  });
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) body.add(box(0.7, 0.7, 2.2, 0xff7a1a, sx * 3.35, 4.1, -5 + k * 3.2));   // lifeboats
  body.add(box(3.2, 0.3, 5, 0x35b6ff, 0, 12.3, 3.5, false));                                    // pool
  const fun = cyl(1.1, 1.4, 4.2, 0xd9332b, 0, 14.0, 6.5, 12); body.add(fun); body.add(cyl(1.12, 1.12, 0.7, 0x1b1530, 0, 15.8, 6.5, 12, false));   // funnel
  body.add(box(7.6, 0.3, 2.4, 0xf7f6f2, 0, 12.25, -3.4));                                        // bridge with wings
  body.add(box(7.6, 0.8, 0.06, 0x1f3550, 0, 11.6, -4.62, false));
  body.add(limb(V(0, 12.4, -3.6), V(0, 15.5, -3.0), 0.08, toon(0xd8dce6))); body.add(box(1.6, 0.12, 0.3, 0xd8dce6, 0, 15.2, -3.0, false));   // mast
  for (const sx of [-1, 1]) body.add(limb(V(sx * 2.5, 3.0, -11), V(sx * 0.4, 3.0, -15.6), 0.05, toon(0xd8dce6), false));   // bow rails
  for (let k = 0; k < 8; k++) body.add(box(0.5, 0.25, 0.08, [0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957][k % 4], 0, 14.2 - k * 0.5, -1.6 - k * 1.4, false));   // dressing flags
  const wheel = mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 16), 0x23202e, { outline: false }); wheel.position.set(2.8, 13.35, -4.0); wheel.rotation.x = -0.4; body.add(wheel);
  body.add(box(0.8, 0.9, 0.5, 0xf7f6f2, 2.8, 12.85, -4.3));
  return finish({ group, wheels: [], statics: [body], height: 16, length: LEN, width: WID, boat: true, big: true,
    pose: { hip: V(2.8, 13.4, -3.4), lean: 0.05, handL: V(2.58, 13.4, -3.95), handR: V(3.02, 13.4, -3.95), footL: V(2.6, 12.42, -3.4), footR: V(3.0, 12.42, -3.3), stand: true } });
};

// ---------- aircraft ----------
// Helicopter: rounded cabin with a bubble windscreen, tail boom, skids, and rotors that really spin.
BUILDERS.heli = function heli(color = 0xff3d7f) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  body.add(mesh(new THREE.SphereGeometry(1.4, 16, 10).scale(1, 0.9, 1.5), color).translateY(1.6));
  const bubble = mesh(new THREE.SphereGeometry(1.15, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1.1), glass, { outline: false }); bubble.rotation.x = -Math.PI / 2.4; bubble.position.set(0, 1.75, -0.9); body.add(bubble);
  body.add(limb(V(0, 1.8, 1.6), V(0, 2.2, 6.6), 0.26, toon(color)));                  // tail boom
  body.add(box(0.12, 1.4, 1.0, color, 0, 2.8, 6.6)); body.add(box(1.8, 0.08, 0.6, color, 0, 2.2, 6.3, false));   // fin and stabiliser
  for (const sx of [-0.85, 0.85]) { body.add(limb(V(sx, 0.08, -1.6), V(sx, 0.08, 1.6), 0.07, toon(0x23202e))); body.add(limb(V(sx, 0.08, -0.8), V(sx * 0.7, 1.0, -0.6), 0.05, toon(0x23202e), false)); body.add(limb(V(sx, 0.08, 0.8), V(sx * 0.7, 1.0, 0.7), 0.05, toon(0x23202e), false)); }
  body.add(cyl(0.18, 0.18, 0.5, 0x5a6080, 0, 3.0, 0.1, 8));                             // mast
  body.add(box(0.9, 0.45, 1.4, 0x3b3550, 0, 2.75, 0.4));                                  // engine hump
  const rotor = new THREE.Group(); rotor.position.set(0, 3.3, 0.1); group.add(rotor);
  for (let i = 0; i < 4; i++) { const bl = box(0.36, 0.05, 5.4, 0x23202e, 0, 0, 2.7, false); const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(bl); rotor.add(arm); }
  rotor.add(cyl(0.25, 0.25, 0.2, 0xb8bcc8, 0, 0, 0, 8, false));
  const tail = new THREE.Group(); tail.position.set(0.22, 2.3, 6.7); group.add(tail);
  for (let i = 0; i < 2; i++) { const b = box(0.04, 1.3, 0.14, 0x23202e, 0, 0, 0, false); b.rotation.x = i * Math.PI / 2; tail.add(b); }
  return finish({ group, wheels: [], statics: [body], rotor, tailRotor: tail, height: 3.6, length: 9, width: 2.6, air: true,
    pose: { hip: V(0, 1.35, -0.5), lean: 0.05, handL: V(-0.2, 1.3, -1.0), handR: V(0.2, 1.3, -1.0), footL: V(-0.18, 0.75, -1.35), footR: V(0.18, 0.75, -1.35), seated: true } });
};
// Stunt jet: slim fuselage, delta wings, twin fins, bubble canopy, and an afterburner that lights up on boost.
BUILDERS.jet = function jet(color = 0x2a6fd1) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  body.add(mesh(new THREE.CylinderGeometry(0.75, 0.95, 9, 14).rotateX(Math.PI / 2), color).translateY(1.6).translateZ(0.5));
  body.add(mesh(new THREE.ConeGeometry(0.75, 3.2, 14).rotateX(-Math.PI / 2), color).translateY(1.6).translateZ(-5.6));
  const nose = mesh(new THREE.ConeGeometry(0.25, 0.8, 10).rotateX(-Math.PI / 2), 0x23202e); nose.position.set(0, 1.6, -7.4); body.add(nose);
  const canopy = mesh(new THREE.SphereGeometry(0.62, 12, 8).scale(1, 0.75, 2.2), glass, { outline: false }); canopy.position.set(0, 2.25, -2.6); body.add(canopy);
  const wing = new THREE.Shape(); wing.moveTo(0, -1.5); wing.lineTo(4.6, 2.6); wing.lineTo(4.6, 3.4); wing.lineTo(0, 3.6); wing.closePath();
  for (const sx of [-1, 1]) { const w = mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.12, bevelEnabled: false }).rotateX(Math.PI / 2).scale(sx, 1, 1), color); w.position.set(sx * 0.6, 1.45, 0); body.add(w); }
  for (const sx of [-0.55, 0.55]) { const f = box(0.1, 1.9, 1.7, color, sx, 2.6, 4.3); f.rotation.z = sx > 0 ? -0.25 : 0.25; body.add(f); }
  for (const sx of [-1, 1]) body.add(box(2.4, 0.08, 1.0, color, sx * 1.5, 1.55, 4.6, false));
  body.add(box(1.2, 0.12, 9, 0xffffff, 0, 2.15, 0.5, false));                             // stripe
  body.add(cyl(0.7, 0.7, 0.4, 0x23202e, 0, 1.6, 5.1, 12).rotateX(Math.PI / 2));           // nozzle
  for (const [x, z] of [[0, -4.2], [-1.3, 1.2], [1.3, 1.2]]) { body.add(limb(V(x, 1.2, z), V(x, 0.35, z), 0.06, toon(0x9aa3ad), false)); body.add(cyl(0.3, 0.3, 0.2, 0x23202e, x, 0.3, z, 10).rotateZ(Math.PI / 2)); }
  return finish({ group, wheels: [], statics: [body], exhaust: V(0, 1.6, 5.4), height: 3.4, length: 13, width: 9.5, air: true,
    pose: { hip: V(0, 1.95, -2.3), lean: 0.12, handL: V(-0.18, 1.9, -2.9), handR: V(0.18, 1.9, -2.9), footL: V(-0.18, 1.55, -3.6), footR: V(0.18, 1.55, -3.6), seated: true } });
};
// Airliner: a long white fuselage with rows of windows, swept wings, two engines and a tall tail in its own made-up colours.
BUILDERS.airliner = function airliner(color = 0xff9933) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const R = 2.5, L = 34, Y = 3.6;
  body.add(mesh(new THREE.CylinderGeometry(R, R, L, 18).rotateX(Math.PI / 2), 0xf7f6f2).translateY(Y));
  body.add(mesh(new THREE.SphereGeometry(R, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.5), 0xf7f6f2).translateY(Y).translateZ(-L / 2));
  body.add(mesh(new THREE.ConeGeometry(R, 7, 18).rotateX(Math.PI / 2), 0xf7f6f2).translateY(Y + 0.6).translateZ(L / 2 + 3.5));
  for (const sx of [-1, 1]) { windowRow(body, L * 0.86, sx * R * 0.99, Y + 0.6, -0.8, 0.45, 30, 0x1f3550, sx); body.add(box(0.04, 0.5, L * 0.9, color, sx * R * 1.0, Y - 0.5, 0, false)); body.add(box(0.04, 0.18, L * 0.9, 0x2e9e5b, sx * R * 0.99, Y - 0.9, 0, false)); }
  body.add(box(2.6, 0.5, 0.05, 0x1f3550, 0, Y + 1.0, -L / 2 - 3.4, false));                // cockpit windows
  const wing = new THREE.Shape(); wing.moveTo(0, -3.2); wing.lineTo(17, 4.5); wing.lineTo(17, 6); wing.lineTo(0, 4.2); wing.closePath();
  for (const sx of [-1, 1]) { const w = mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.3, bevelEnabled: false }).rotateX(Math.PI / 2).scale(sx, 1, 1), 0xdfe3ea); w.position.set(sx * 1.8, Y - 1.2, -1); body.add(w);
    const eng = cyl(1.0, 1.0, 4.2, 0xb8bcc8, sx * 6.5, Y - 2.6, -2.4, 14); eng.rotation.x = Math.PI / 2; body.add(eng); body.add(cyl(0.7, 0.7, 0.1, 0x23202e, sx * 6.5, Y - 2.6, -4.55, 12).rotateX(Math.PI / 2)); }
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(5.5, 0); fin.lineTo(7.5, 7.5); fin.lineTo(4.8, 7.5); fin.closePath();
  const f = mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.3, bevelEnabled: false }).rotateY(-Math.PI / 2), color); f.position.set(0.15, Y + 1.8, L / 2 - 1); body.add(f);
  for (const sx of [-1, 1]) body.add(box(6.5, 0.2, 2.6, 0xdfe3ea, sx * 3.6, Y + 0.6, L / 2 + 3.2, false));
  for (const [x, z] of [[0, -L / 2 + 1], [-3, 1.5], [3, 1.5]]) { body.add(limb(V(x, Y - 1.5, z), V(x, 0.6, z), 0.15, toon(0x9aa3ad), false)); for (const dx of [-0.35, 0.35]) body.add(cyl(0.6, 0.6, 0.35, 0x23202e, x + dx, 0.6, z, 12).rotateZ(Math.PI / 2)); }
  body.add(box(0.3, 0.3, 0.3, 0xff3030, -20, Y - 1.2, 4.8, false)); body.add(box(0.3, 0.3, 0.3, 0x2ecc40, 20, Y - 1.2, 4.8, false));   // nav lights
  return finish({ group, wheels: [], statics: [body], exhaust: V(6.5, Y - 2.6, -0.3), height: 12, length: 44, width: 36, air: true, big: true,
    pose: { hip: V(-0.6, Y + 0.3, -L / 2 - 1.8), lean: 0.05, handL: V(-0.8, Y + 0.3, -L / 2 - 2.4), handR: V(-0.4, Y + 0.3, -L / 2 - 2.4), footL: V(-0.75, Y - 0.35, -L / 2 - 2.6), footR: V(-0.45, Y - 0.35, -L / 2 - 2.6), seated: true } });
};

// One-metre wheels for traffic: every traffic wheel of a kind is an instance of these, so they can all roll for a couple of draw calls.
export function unitWheel(kind) {
  const out = kind === 'bike' ? bikeWheel(1, 0.15, 0x23203a, 0xe6ecff, 6, 0.06) : carWheel(1, 0.7);
  const m = out.children[0], ink = m.children.find((c) => c.userData.ink);
  return { geo: m.geometry, ink: ink ? ink.geometry : null };
}

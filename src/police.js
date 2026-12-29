// Traffic police: they whistle when they see you break the rules, a jeep chases you, and you choose to pay, offer chai-paani, or run.
import * as THREE from 'three';
import { V, rand, pick, clamp, damp, angleDiff, box, cyl, ball, mesh, bakeColored, glow } from './core.js';
import { RX, RZ } from './world.js';
import { lang } from './npc.js';

const LINES = {
  whistle: ['Oye! Ruk! Challan katega!', 'Peeeep! Side mein laga!', 'Abey ruk, licence dikha!', 'Wrong side?! Ruk zara!'],
  speed: ['Itni speed? Ruk jaa!', 'Formula 1 nahi hai yeh, ruk!'],
  hitped: ['Logon ko thok raha hai? Ruk!', 'Accident karke bhaagega? Ruk!'],
  hitcop: ['Police pe haath?! Ab toh gaya tu!', 'Wardi pe chadha diya! Ruk!'],
  pay: ['Shaabaash. Agli baar line mein chalna.', 'Receipt le, aur dhyan se chala.'],
  bribeOk: ['Chalo theek hai, chai-paani ho gaya. Nikal.', 'Hmm... iss baar chhod raha hu.'],
  bribeNo: ['Rishwat?! Double challan katega!', 'Mujhe khareedega? Double fine!'],
  escape: ['Bach gaya saala!', 'Kal milta hu tujhe!'],
};
const REASONS = { wrong: 'wrong-side riding', speed: 'over-speeding', hitped: 'hitting people', hitcop: 'hitting a police officer' };
const FINES = { wrong: 50, speed: 40, hitped: 80, hitcop: 120 };

function cop() {
  const g = new THREE.Group();
  g.add(box(0.2, 0.86, 0.22, 0xc9a96e, -0.13, 0.43, 0)); g.add(box(0.2, 0.86, 0.22, 0xc9a96e, 0.13, 0.43, 0));   // khaki trousers
  g.add(box(0.5, 0.62, 0.3, 0xffffff, 0, 1.18, 0)); g.add(box(0.52, 0.06, 0.32, 0x3b2a20, 0, 0.9, 0, false));    // white shirt, belt
  g.add(ball(0.16, pick([0xc68642, 0x8d5524, 0xe0ac69]), 0, 1.68, 0));
  g.add(cyl(0.18, 0.17, 0.12, 0xffffff, 0, 1.84, 0)); g.add(box(0.3, 0.03, 0.2, 0x23202e, 0, 1.79, -0.14, false));   // white cap
  g.add(box(0.12, 0.55, 0.12, 0xffffff, -0.3, 1.15, 0)); g.add(box(0.12, 0.55, 0.12, 0xffffff, 0.3, 1.25, -0.2));
  g.add(cyl(0.025, 0.025, 0.7, 0x7a5236, 0.34, 1.0, -0.4, 6, false));   // lathi
  return bakeColored(g);
}
function jeep() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  b.add(box(1.9, 0.9, 4.0, 0xf2f2f2, 0, 0.95, 0)); b.add(box(1.9, 0.8, 2.0, 0x2a5fb8, 0, 1.8, 0.4));
  b.add(box(1.92, 0.22, 4.02, 0x2a5fb8, 0, 0.9, 0, false));
  b.add(box(1.7, 0.5, 0.05, 0xbfe6ff, 0, 1.8, -0.62, false));
  for (const [x, z] of [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]]) b.add(cyl(0.42, 0.42, 0.3, 0x23202e, x, 0.42, z, 12).rotateZ(Math.PI / 2));
  const m = bakeColored(g); m.material = m.material.clone(); const out = new THREE.Group(); out.add(m);
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.3), glow(0xff2a2a)); red.position.set(-0.35, 2.3, 0.4);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.3), glow(0x2a6bff)); blue.position.set(0.35, 2.3, 0.4);
  out.add(red, blue); out.userData = { red, blue, body: m };
  return out;
}

export function createPolice(scene, W, ui, audio, player, crowd, progress, onDialog) {
  // a few officers stand at the junctions
  const officers = [];
  for (const [x0, iz] of [[-150, 1], [250, 1], [-150, 2], [250, 2], [-450, 1], [550, 2]]) {   // junctions away from the river
    const x = x0 + 11, z = RZ[iz] + 11, m = cop(); m.position.set(x, 0, z); m.rotation.y = rand(0, Math.PI * 2); m.castShadow = true; scene.add(m);
    officers.push({ m, pos: V(x, 0, z), cd: 0, down: 0 });
  }
  const J = jeep(); J.visible = false; scene.add(J);
  const P = { officers, jeep: J, wanted: null, chase: 0, caught: 0, far: 0, stun: 0, cd: 0, wrongT: 0, sirenT: 0, dialog: false, jeepPos: V(), jeepHead: 0, jeepSpeed: 0 };
  const badge = document.getElementById('wanted');

  function nearestOfficer(range) {
    let best = null, bd = range;
    for (const o of officers) { const d = o.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  function offend(kind, o) {
    if (P.wanted || P.cd > 0 || !player.enabled) return;
    P.wanted = kind; P.chase = 0; P.far = 0; P.caught = 0;
    audio.whistle();
    ui.say(pick(kind === 'wrong' ? LINES.whistle : LINES[kind] || LINES.whistle), o.pos, 'rude');
    // the jeep comes in from behind, out of sight
    P.jeepPos.copy(player.pos).addScaledVector(player.dir, -45); P.jeepPos.y = 0;
    if (W.blockedSolid(P.jeepPos.x, P.jeepPos.z, 1.5)) P.jeepPos.copy(o.pos);
    P.jeepHead = player.heading; P.jeepSpeed = 10; J.visible = true;
    badge.hidden = false; badge.innerHTML = `🚨 WANTED · ${REASONS[kind]}`;
  }
  P.reportHitPed = () => { const o = nearestOfficer(30); if (o) offend('hitped', o); };

  function wrongSide() {
    const sp = player.speed; if (Math.abs(sp) < 6 || (player.stats && player.stats.kind === 'foot')) return false;
    const d = player.dir.clone().multiplyScalar(Math.sign(sp)), x = player.pos.x, z = player.pos.z;
    for (const r of RX) if (Math.abs(x - r) < 8.5 && Math.abs(d.z) > 0.7) return (x < r && d.z > 0) || (x > r && d.z < 0);   // north-south road
    for (const r of RZ) if (Math.abs(z - r) < 8.5 && Math.abs(d.x) > 0.7) return (z < r && d.x < 0) || (z > r && d.x > 0);   // east-west road
    return false;
  }
  function clear() { P.wanted = null; P.side = 0; J.visible = false; badge.hidden = true; P.cd = 12; if (audio.sirenOff) audio.sirenOff(); }
  const CHASE_MAX = 30;   // the police give up after about 30 seconds
  // the challan: pay, offer chai-paani, or run
  P.choose = (c) => {
    const kind = P.wanted, fine = FINES[kind] || 50;
    P.dialog = false; onDialog(null);
    if (c === 'pay') { progress.add(-fine); ui.say(pick(LINES.pay), P.jeepPos, 'talk'); ui.flash(`CHALLAN PAID ₹${fine}`, 'info'); clear(); }
    else if (c === 'bribe') {
      if (Math.random() < 0.5) { progress.add(-Math.round(fine * 0.4)); ui.say(pick(LINES.bribeOk), P.jeepPos, 'talk'); ui.flash(`CHAI-PAANI ₹${Math.round(fine * 0.4)}`, 'info'); }
      else { progress.add(-fine * 2); ui.say(pick(LINES.bribeNo), P.jeepPos, 'rude'); ui.flash(`DOUBLE CHALLAN ₹${fine * 2}`, 'bad'); }
      clear();
    } else { P.stun = 2.5; P.chase = 0; ui.flash('BHAAG!', 'bad'); }
  };
  // fade the jeep when it sits between the camera and you, so you never lose sight of your rider
  const camLine = (cam) => {
    const body = J.userData.body; if (!cam || !body) return;
    const ax = cam.position.x, az = cam.position.z, bx = player.pos.x, bz = player.pos.z, vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
    const u = clamp(((P.jeepPos.x - ax) * vx + (P.jeepPos.z - az) * vz) / L2, 0, 1), px = ax + vx * u, pz = az + vz * u;
    const near = Math.hypot(P.jeepPos.x - px, P.jeepPos.z - pz) < 3.2 && u > 0.05 && u < 1.05;
    const op = damp(body.material.opacity, near ? 0.28 : 1, 10, 1 / 60);
    body.material.opacity = op; body.material.transparent = op < 0.99; body.material.depthWrite = op >= 0.99;
    body.children.forEach((c) => { c.visible = op > 0.9; });
  };
  P.update = (dt, cam) => {
    P.cd -= dt;
    const t = performance.now() / 1000;
    // officers: whistle at wrong-side riding or speeding when they can see you; get knocked like anyone
    for (const o of officers) {
      o.cd -= dt;
      if (o.down > 0) { o.down -= dt; o.m.rotation.x = -Math.PI / 2 * clamp(o.down, 0, 1); continue; }
      o.m.rotation.x = 0;
      const d = o.pos.distanceTo(player.pos);
      if (d < 25) o.m.rotation.y = Math.atan2(o.pos.x - player.pos.x, o.pos.z - player.pos.z);
      if (d < player.radius + 0.8 && Math.abs(player.speed) > 2.5 && player.enabled) { o.down = 2.5; offend('hitcop', o); player.onHitPed(o); ui.impact(false); }
    }
    if (!P.wanted && player.enabled && !P.dialog) {
      const o = nearestOfficer(45);
      if (o) {
        P.wrongT = wrongSide() ? P.wrongT + dt : 0;
        if (P.wrongT > 1.2) offend('wrong', o);
        else if (Math.abs(player.speed) > 24 && o.pos.distanceTo(player.pos) < 30) offend('speed', o);
      } else P.wrongT = 0;
    }
    if (!P.wanted) { if (audio.sirenOff) audio.sirenOff(); return; }
    if (P.dialog) { if (audio.sirenLevel) audio.sirenLevel(0.15, dt); return; }
    // the chase
    P.chase += dt; P.stun -= dt; P.sirenT -= dt;
    if (audio.sirenOn) { audio.sirenOn(); audio.sirenLevel(clamp(1 - P.jeepPos.distanceTo(player.pos) / 160, 0.12, 1), dt); }
    else if (P.sirenT <= 0) { audio.siren(); P.sirenT = 0.9; }
    const left = Math.max(0, Math.ceil(CHASE_MAX - P.chase)); if (left !== P.shownLeft) { P.shownLeft = left; badge.innerHTML = `🚨 WANTED · ${REASONS[P.wanted]} · ${left}s`; }
    J.userData.red.visible = Math.floor(t * 6) % 2 === 0; J.userData.blue.visible = !J.userData.red.visible;
    const dx = player.pos.x - P.jeepPos.x, dz = player.pos.z - P.jeepPos.z, d = Math.hypot(dx, dz);
    // close behind a moving rider, the jeep pulls alongside (off the camera's line) instead of sitting right on your tail
    let tx = player.pos.x, tz = player.pos.z;
    if (d < 16 && Math.abs(player.speed) > 7) { const side = P.side || (P.side = Math.random() < 0.5 ? -1 : 1); tx += player.dir.z * 3.8 * side - player.dir.x * 2; tz += -player.dir.x * 3.8 * side - player.dir.z * 2; }
    const want = Math.atan2(-(tx - P.jeepPos.x), -(tz - P.jeepPos.z));
    P.jeepHead += clamp(angleDiff(want, P.jeepHead), -2.4 * dt, 2.4 * dt);
    const top = P.stun > 0 ? 0 : Math.min(30, Math.max(18, Math.abs(player.speed) + 3));
    P.jeepSpeed = damp(P.jeepSpeed, d < 6 ? Math.abs(player.speed) : top, 2, dt);
    const fx = -Math.sin(P.jeepHead), fz = -Math.cos(P.jeepHead), nx = P.jeepPos.x + fx * P.jeepSpeed * dt, nz = P.jeepPos.z + fz * P.jeepSpeed * dt;
    if (!W.blockedSolid(nx, P.jeepPos.z, 1.2) && !W.inWater(nx, P.jeepPos.z)) P.jeepPos.x = nx; else P.jeepHead += 0.8 * dt;
    if (!W.blockedSolid(P.jeepPos.x, nz, 1.2) && !W.inWater(P.jeepPos.x, nz)) P.jeepPos.z = nz; else P.jeepHead += 0.8 * dt;
    J.position.set(P.jeepPos.x, W.heightAt(P.jeepPos.x, P.jeepPos.z, 1), P.jeepPos.z); J.rotation.y = P.jeepHead;
    camLine(cam);
    // caught when the jeep is on you and you're slow
    const afloat = W.inWater(player.pos.x, player.pos.z);   // the jeep can't follow you onto the water
    if (d < 5.5 && !afloat && Math.abs(player.speed) < 7 && P.stun <= 0) { P.caught += dt; if (P.caught > 0.8) { P.dialog = true; player.speed = 0; onDialog({ reason: REASONS[P.wanted], fine: FINES[P.wanted] || 50 }); } } else P.caught = 0;
    // escape: stay far away for a while, or outlast the chase
    if (d > 90 || (afloat && d > 12)) { P.far += dt; if (P.far > 6) { ui.say(pick(LINES.escape), P.jeepPos, 'rude'); ui.flash('BACH GAYA! +₹30', 'info'); progress.add(30); clear(); } } else P.far = 0;
    if (P.chase > CHASE_MAX && P.wanted) { ui.say(pick(LINES.escape), P.jeepPos, 'rude'); ui.flash('POLICE NE CHHOD DIYA', 'info'); clear(); }
  };
  void lang; void mesh;
  return P;
}

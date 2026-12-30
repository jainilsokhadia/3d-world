// Kite flying (patang). At Patang Maidan the sky is full of other people's kites on long strings; press K (or the
// kite button) on foot to send your own up anywhere. Tug to climb, let out string to go higher and further, swoop
// into a rival's string to cut it: KAI PO CHE!
import * as THREE from 'three';
import { V, rand, pick, clamp, damp } from './core.js';

const COLORS = [0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957, 0x9b5de5, 0xff9933, 0xffffff, 0xff5fa2, 0x40c4b0];
export const KITE_TYPES = {
  basic: { name: 'Desi patang', price: 0, color: 0xff4f6d, manja: 1 },
  fighter: { name: 'Fighter kite', price: 150, color: 0x2ec4ff, manja: 1.5 },
  golden: { name: 'Golden kite', price: 400, color: 0xffc83d, manja: 2.2 },
};
export const KITE_ORDER = ['basic', 'fighter', 'golden'];

function kiteGeometry() {   // a diamond with a cross spar and a little tail
  const g = new THREE.BufferGeometry();
  const v = [0, 0.75, 0, -0.55, 0, 0, 0, -0.75, 0, 0.55, 0, 0, /* tail */ -0.12, -0.75, 0, 0.12, -0.75, 0, 0, -1.2, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]); g.computeVertexNormals();
  return g;
}

export function createKites(scene, W, ui, audio, onCut) {
  const K = { active: false, zone: null, rivals: [], cutT: 0 };
  const geo = kiteGeometry();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: true });
  const MAX = 110, big = V(1.7, 1.7, 1.7);
  const inst = new THREE.InstancedMesh(geo, mat, MAX); inst.frustumCulled = false; inst.count = 0; scene.add(inst);
  const strings = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: true }));
  const sPos = new Float32Array((MAX + 1) * 6); strings.geometry.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); strings.frustumCulled = false; scene.add(strings);
  const mine = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff4f6d, side: THREE.DoubleSide, fog: true })); mine.visible = false; mine.scale.setScalar(2.2); scene.add(mine);
  const myString = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, fog: true })); myString.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3)); myString.frustumCulled = false; myString.visible = false; scene.add(myString);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff7ad9, transparent: true, opacity: 0.8, fog: true })); trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)); trail.frustumCulled = false; trail.visible = false; scene.add(trail);
  const trailPts = [];
  const c = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), tmp = V(), tmp2 = V();
  const wind = V(1, 0, 0.35).normalize(), windR = V(-wind.z, 0, wind.x);
  // a rival kite: hangs downwind of its flyer and wanders about
  const rival = (anchor) => ({ anchor, len: rand(28, 60), el: rand(0.55, 1.05), az: rand(-0.7, 0.7), ph: rand(0, 6), sp: rand(0.25, 0.6), col: pick(COLORS), pos: V(), cut: false, t: 0, fall: V() });
  const place = (out, anchor, len, el, az) => out.copy(anchor).addScaledVector(wind, Math.cos(el) * Math.cos(az) * len).addScaledVector(windR, Math.cos(el) * Math.sin(az) * len).add(tmp2.set(0, Math.sin(el) * len, 0));
  // the kite ground's flyers each get one
  for (const z of W.kiteZones || []) z.kites = z.flyers.slice(0, MAX - 6).map((f) => rival(f));

  const P = { pos: V(), prev: V(), len: 8, el: 0.6, az: 0, swoop: 0, speed: 0, hand: V(), falling: 0, type: 'basic' };
  K.start = (player, type = 'basic') => {
    if (K.active) return;
    K.active = true; K.fresh = true; P.type = KITE_TYPES[type] ? type : 'basic'; P.len = 22; P.el = 0.5; P.az = 0; P.swoop = 0; P.falling = 0;
    mine.material.color.setHex(KITE_TYPES[P.type].color); mine.visible = true;
    P.hand.copy(player.pos).add(tmp.set(0, 1.9, 0)); place(P.pos, P.hand, P.len, P.el, P.az); P.prev.copy(P.pos);
    // away from the kite ground, a few neighbours come out to fight you from the rooftops
    K.local = [];
    if (!K.zoneNear(player.pos)) for (let k = 0; k < 4; k++) { const a = player.pos.clone().add(tmp.set(rand(-40, 40), rand(8, 14), rand(-40, 40))); K.local.push(rival(a)); }
    ui.setKiteLabels(true); ui.flash('PATANG UDAO!', 'info'); if (audio.whoosh) audio.whoosh();
  };
  K.stop = () => { K.active = false; K.camPos = null; myString.visible = false; trail.visible = false; trailPts.length = 0; ui.setKiteInfo && ui.setKiteInfo(''); mine.visible = false; K.local = []; ui.setKiteLabels(false); };
  K.zoneNear = (pos) => (W.kiteZones || []).find((z) => Math.hypot(pos.x - z.cx, pos.z - z.cz) < z.r + 40);

  const segDist = (p, a, b) => { tmp.copy(b).sub(a); const L2 = tmp.lengthSq() || 1; const t = clamp(tmp2.copy(p).sub(a).dot(tmp) / L2, 0, 1); return tmp2.copy(a).addScaledVector(tmp, t).distanceTo(p); };

  // returns true while you're flying (the game then keeps you standing, facing your kite)
  K.update = (dt, player, inp) => {
    const t = performance.now() / 1000;
    K.zone = K.zoneNear(player.pos);
    const list = [];
    const near = (z) => Math.hypot(player.pos.x - z.cx, player.pos.z - z.cz) < 520;
    for (const z of W.kiteZones || []) if (near(z)) list.push(...z.kites);
    if (K.active) list.push(...K.local);
    // rivals drift about; cut ones flutter away downwind and fall
    let n = 0, s = 0;
    for (const r of list) {
      if (n >= MAX) break;
      r.t += dt;
      if (r.cut) { r.pos.addScaledVector(r.fall, dt); r.fall.y = Math.max(-3, r.fall.y - dt * 0.8); if (r.t > 14) { r.cut = false; r.t = 0; r.len = rand(28, 60); } }
      else { r.az = Math.sin(t * r.sp + r.ph) * 0.8; r.el = 0.75 + Math.sin(t * r.sp * 0.7 + r.ph * 2) * 0.25; place(r.pos, r.anchor, r.len, r.el, r.az); r.pos.y += Math.sin(t * 2.3 + r.ph) * 0.4; }
      m4.compose(r.pos, q.setFromAxisAngle(tmp.set(0, 1, 0), Math.atan2(wind.x, wind.z) + Math.sin(t * 3 + r.ph) * 0.3), big); inst.setMatrixAt(n, m4); inst.setColorAt(n, c.setHex(r.col));
      if (!r.cut) { sPos.set([r.anchor.x, r.anchor.y, r.anchor.z, r.pos.x, r.pos.y - 0.6, r.pos.z], s * 6); s++; }
      n++;
    }
    inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    if (!K.active) { strings.geometry.setDrawRange(0, s * 2); strings.geometry.attributes.position.needsUpdate = true; return false; }

    // your kite: three clearly different moves
    //  TUG (hold): short sharp pulls, the kite jerks up and climbs, string goes taut
    //  DHEEL (hold): string pays out fast, the kite drifts further downwind and a little lower, string sags
    //  SWOOP (tap): a hard dive to the side you're steering, fast enough to cut a string, with a trail
    //  stick: swings the kite left and right across the sky
    P.hand.copy(player.pos).add(tmp.set(0, 1.9, 0));
    const steer = inp.point ? clamp(inp.point.x * 1.4, -1, 1) : inp.steer || 0;
    if (P.falling > 0) {
      P.falling -= dt; P.pos.addScaledVector(wind, dt * 4); P.pos.y -= dt * 3; P.tension = 0;
      if (P.falling <= 0) K.stop();
    } else {
      const tug = inp.up ? 1 : 0, letOut = inp.down ? 1 : 0;
      if (inp.pressed.trick && P.swoop <= 0) { P.swoop = 0.9; P.swoopDir = steer > 0.1 ? 1 : steer < -0.1 ? -1 : (P.az >= 0 ? -1 : 1); if (audio.whoosh) audio.whoosh(); ui.flash('SWOOP!', 'info'); }
      P.swoop = Math.max(0, P.swoop - dt);
      if (tug) { P.jerk = (P.jerk || 0) - dt; if (P.jerk <= 0) { P.jerk = 0.35; P.kick = 1; if (audio.whoosh && Math.random() < 0.4) audio.whoosh(); } } else P.jerk = 0;
      P.kick = Math.max(0, (P.kick || 0) - dt * 3.5);
      // string length: tugging reels a little in, dheel lets it fly out
      P.len = clamp(P.len + (letOut ? 22 : 0) * dt - (tug ? 4 : 0) * dt + 0.6 * dt, 8, 90);
      // height: tug climbs hard in jerks; dheel lets it sink a bit as it runs away; a swoop dives right down
      const targetEl = P.swoop > 0 ? 0.12 : clamp(0.62 + tug * 0.6 + P.kick * 0.25 - letOut * 0.22, 0.25, 1.38);
      P.el = damp(P.el, targetEl, P.swoop > 0 ? 7 : tug ? 3 : 1.4, dt);
      // side to side: the stick swings it across the sky; a swoop throws it hard to one side
      const azT = P.swoop > 0 ? clamp(P.az + P.swoopDir * 1.2, -1.15, 1.15) : clamp(steer * 1.1, -1.1, 1.1);
      P.az = damp(P.az, azT, P.swoop > 0 ? 6 : 2.2, dt);
      P.tension = tug ? 1 : letOut ? 0.15 : P.swoop > 0 ? 0.9 : 0.55;
      P.prev.copy(P.pos); place(P.pos, P.hand, P.len, P.el, P.az);
      P.pos.y += Math.sin(t * 2.7) * 0.5 * (1 - P.tension) + P.kick * 0.8;
      if (letOut) { P.pos.x += Math.sin(t * 5.3) * 0.6; P.pos.z += Math.cos(t * 4.1) * 0.6; }   // a loose kite wobbles
      P.speed = P.pos.distanceTo(P.prev) / Math.max(dt, 1e-3);
      if (!K.fresh && (inp.pressed.door || inp.pressed.kite)) { K.stop(); ui.flash('PATANG UTAAR LI', 'info'); return false; }
      K.fresh = false;
      // cutting: sweep your kite through a rival's string fast enough (a swoop always is)
      const power = KITE_TYPES[P.type].manja;
      for (const r of list) {
        if (r.cut) continue;
        if (segDist(P.pos, r.anchor, r.pos) < 1.6 + power * 0.5 && (P.swoop > 0 || P.speed > 9 / power)) {
          r.cut = true; r.t = 0; r.fall.copy(wind).multiplyScalar(3).setY(-0.5);
          ui.flash(pick(['KAI PO CHE!', 'KAAT DIYA!', 'LAPET!']), 'info'); if (audio.cheer) audio.cheer(); onCut(r);
        } else if (P.tension < 0.3 && segDist(r.pos, P.hand, P.pos) < 1.2 && Math.random() < dt * 0.5 / power) {
          P.falling = 2.5; ui.flash('PATANG KAT GAYI! DHEEL ZYADA HO GAYI', 'bad'); break;
        }
      }
    }
    // the kite banks with its swing and noses down in a swoop
    mine.position.copy(P.pos); mine.rotation.set(P.swoop > 0 ? 0.9 : -0.2 - (P.kick || 0) * 0.4, Math.atan2(wind.x, wind.z) + Math.PI, -P.az * 0.6 + (P.swoop > 0 ? P.swoopDir * 0.8 : 0) + Math.sin(t * 3) * 0.15);
    // your string: straight when taut, sagging when slack
    const sp = myString.geometry.attributes.position.array, N = 16, sag = (1 - (P.tension ?? 0.5)) * Math.min(P.len, 60) * 0.18;
    for (let k = 0; k <= N; k++) { const u = k / N; tmp.copy(P.hand).lerp(P.pos, u); tmp.y -= Math.sin(u * Math.PI) * sag; sp[k * 3] = tmp.x; sp[k * 3 + 1] = tmp.y; sp[k * 3 + 2] = tmp.z; }
    myString.geometry.attributes.position.needsUpdate = true; myString.visible = P.falling <= 0;
    myString.material.color.setHex(P.tension > 0.9 ? 0xffe066 : 0xffffff);
    // swoop trail
    trailPts.unshift(P.pos.clone()); if (trailPts.length > 24) trailPts.pop();
    const tp = trail.geometry.attributes.position.array; trailPts.forEach((v, k) => { tp[k * 3] = v.x; tp[k * 3 + 1] = v.y; tp[k * 3 + 2] = v.z; });
    trail.geometry.setDrawRange(0, trailPts.length); trail.geometry.attributes.position.needsUpdate = true; trail.visible = P.swoop > 0;
    // readout: how much string is out, how high, how tight
    ui.setKiteInfo && ui.setKiteInfo(`🪁 Dor ${Math.round(P.len)} m · Height ${Math.round(P.pos.y - player.pos.y)} m · ${P.tension > 0.9 ? 'TIGHT' : P.tension < 0.3 ? 'LOOSE' : 'OK'}`);
    strings.geometry.setDrawRange(0, s * 2); strings.geometry.attributes.position.needsUpdate = true;
    return K.active;
  };
  // the camera stands behind you, looking up at your kite
  K.camera = (camera, player) => {   // behind you, facing downwind, so swinging the kite moves it across the screen
    const want = tmp2.copy(player.pos).addScaledVector(wind, -9).add(tmp.set(0, 2.6, 0));
    if (!K.camPos) K.camPos = camera.position.clone();
    K.camPos.lerp(want, 0.1); camera.position.copy(K.camPos);
    const look = tmp2.copy(player.pos).addScaledVector(wind, 25); look.y = player.pos.y + 2 + clamp(P.pos.y - player.pos.y, 0, 60) * 0.45;
    look.addScaledVector(windR, Math.sin(P.az) * 6); camera.lookAt(look);
    tmp.copy(P.pos).sub(player.pos).setY(0); return Math.atan2(-tmp.x, -tmp.z);   // the way to face
  };
  K.kitePos = P.pos;
  return K;
}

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
    K.active = true; K.fresh = true; P.type = KITE_TYPES[type] ? type : 'basic'; P.len = 8; P.el = 0.5; P.az = 0; P.swoop = 0; P.falling = 0;
    mine.material.color.setHex(KITE_TYPES[P.type].color); mine.visible = true;
    P.hand.copy(player.pos).add(tmp.set(0, 1.9, 0)); place(P.pos, P.hand, P.len, P.el, P.az); P.prev.copy(P.pos);
    // away from the kite ground, a few neighbours come out to fight you from the rooftops
    K.local = [];
    if (!K.zoneNear(player.pos)) for (let k = 0; k < 4; k++) { const a = player.pos.clone().add(tmp.set(rand(-40, 40), rand(8, 14), rand(-40, 40))); K.local.push(rival(a)); }
    ui.setKiteLabels(true); ui.flash('PATANG UDAO!', 'info'); if (audio.whoosh) audio.whoosh();
  };
  K.stop = () => { K.active = false; K.camPos = null; mine.visible = false; K.local = []; ui.setKiteLabels(false); };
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

    // your kite
    P.hand.copy(player.pos).add(tmp.set(0, 1.9, 0));
    if (P.falling > 0) {
      P.falling -= dt; P.pos.addScaledVector(wind, dt * 4); P.pos.y -= dt * 3;
      if (P.falling <= 0) K.stop();
    } else {
      const tug = inp.up ? 1 : 0, letOut = inp.down ? 1 : 0;
      if (inp.pressed.trick && P.swoop <= 0) { P.swoop = 1.1; if (audio.whoosh) audio.whoosh(); }
      P.swoop = Math.max(0, P.swoop - dt);
      P.len = clamp(P.len + (letOut * 14 - tug * 2.5 + 1.2) * dt, 8, 85);
      const targetEl = P.swoop > 0 ? 0.25 : clamp(0.55 + tug * 0.55 - letOut * 0.15, 0.3, 1.35);
      P.el = damp(P.el, targetEl, P.swoop > 0 ? 5 : 1.6, dt);
      P.az = clamp(P.az + inp.steer * dt * (1.1 + tug * 0.8), -1.3, 1.3);
      P.prev.copy(P.pos); place(P.pos, P.hand, P.len, P.el, P.az); P.pos.y += Math.sin(t * 2.7) * 0.5 * (1 - tug);
      P.speed = P.pos.distanceTo(P.prev) / Math.max(dt, 1e-3);
      if (!K.fresh && (inp.pressed.door || inp.pressed.kite)) { K.stop(); ui.flash('PATANG UTAAR LI', 'info'); return false; }
      K.fresh = false;
      // cutting: sweep your kite through a rival's string fast enough
      const power = KITE_TYPES[P.type].manja;
      for (const r of list) {
        if (r.cut) continue;
        if (segDist(P.pos, r.anchor, r.pos) < 1.4 + power * 0.4 && P.speed > 7 / power) {
          r.cut = true; r.t = 0; r.fall.copy(wind).multiplyScalar(3).setY(-0.5);
          ui.flash(pick(['KAI PO CHE!', 'KAAT DIYA!', 'LAPET!']), 'info'); if (audio.cheer) audio.cheer(); onCut(r);
        } else if (P.speed < 4 && segDist(r.pos, P.hand, P.pos) < 1.2 && Math.random() < dt * 0.35 / power) {
          P.falling = 2.5; ui.flash('PATANG KAT GAYI! KAI PO CHE (unke liye)', 'bad'); break;
        }
      }
    }
    m4.compose(P.pos, q.setFromAxisAngle(tmp.set(0, 1, 0), Math.atan2(wind.x, wind.z) + P.az * 0.5), one); mine.position.copy(P.pos); mine.quaternion.copy(q);
    if (P.falling <= 0) { sPos.set([P.hand.x, P.hand.y, P.hand.z, P.pos.x, P.pos.y - 0.8, P.pos.z], s * 6); s++; }
    strings.geometry.setDrawRange(0, s * 2); strings.geometry.attributes.position.needsUpdate = true;
    return K.active;
  };
  // the camera stands behind you, looking up at your kite
  K.camera = (camera, player) => {
    tmp.copy(P.pos).sub(player.pos).setY(0); const d = tmp.length() || 1; tmp.multiplyScalar(1 / d);
    const want = tmp2.copy(player.pos).addScaledVector(tmp, -9).add(V(0, 2.4, 0));
    if (!K.camPos) K.camPos = camera.position.clone();
    K.camPos.lerp(want, 0.12); camera.position.copy(K.camPos);
    const look = tmp2.copy(player.pos).lerp(P.pos, 0.4); look.y = Math.min(look.y, player.pos.y + 2 + Math.hypot(look.x - camera.position.x, look.z - camera.position.z) * 0.32); camera.lookAt(look);   // keep you in view at the bottom
    return Math.atan2(-tmp.x, -tmp.z);   // the way to face
  };
  K.kitePos = P.pos;
  return K;
}

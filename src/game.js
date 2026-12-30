// The player's ride: arcade physics, stunts, combos and the chase camera.
import * as THREE from 'three';
import { V, rand, pick, clamp, damp, angleDiff, bakeWhole } from './core.js';
import { VEHICLES, buildVehicle } from './vehicles.js';
import { buildRider, CHARACTERS } from './characters.js';
import { OUTFITS } from './progress.js';
import { line } from './npc.js';
import { createDamage } from './damage.js';
import { STUNT_COMBOS } from './stunts.js';

const TAU = Math.PI * 2, G = 24;
const nearestMul = (a, m) => Math.round(a / m) * m;

// Named combos: the first one whose tricks are all in the chain wins.
const COMBO_NAMES = [
  { need: ['roll', 'spin', 'flip'], name: 'LORD TINKU SPECIAL' },
  { need: ['roll', 'flip'], name: 'RIKSHA ROCKET', ride: ['riksha'] },
  { need: ['roll', 'spin'], name: 'CHHOTU MAGIC' },
  { need: ['whip', 'flip', 'spin'], name: 'GULLY TORNADO' },
  { need: ['flip', 'spin'], name: 'DESI TWISTER' },
  { need: ['nohand', 'flip'], name: 'JUGAAD JUGGLER' },
  { need: ['superman', 'flip'], name: 'SHAKTIMAAN DIVE' },
  { need: ['salute', 'flip'], name: 'RAJA KI SAWARI' },
  { need: ['donut', 'manual'], name: 'DHUAAN DHUAAN' },
  { need: ['manual', 'grind'], name: 'CUTTING CHAI GRIND' },
  { need: ['grind', 'spin'], name: 'RAILWAY PLATFORM' },
  { need: ['tilt', 'pivot'], name: 'AUTO WALA ATTITUDE' },
  { need: ['drift', 'pivot'], name: 'HANDBRAKE HERO' },
  { need: ['khudai', 'arm'], name: 'KHUDAI KAAND' },
  { need: ['drift', 'drift'], name: 'TOKYO NAHI, TILAK NAGAR' },
  { need: ['surf', 'roll'], name: 'SAMUNDAR KA SIKANDAR', ride: ['boat'] },
  { need: ['whirl', 'surf'], name: 'BHANWAR BAAZ', ride: ['boat'] },
  { need: ['surf', 'flip'], name: 'LEHRON PE LATTU', ride: ['boat'] },
];

export function createPlayer(scene, W, ui, crowd, traffic, animals, audio) {
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root);
  const airG = new THREE.Group(); airG.rotation.order = 'YXZ'; root.add(airG);
  const chuteG = new THREE.Group(); chuteG.visible = false; root.add(chuteG);
  const canopy = new THREE.Group(), wing = new THREE.Group(); chuteG.add(canopy, wing);
  { const cm = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.36), new THREE.MeshToonMaterial({ color: 0xff4f6d, side: THREE.DoubleSide }));
    cm.position.y = 3.2; cm.scale.set(1, 0.7, 1); canopy.add(cm);
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(3.22, 16, 8, 0, Math.PI * 2, Math.PI * 0.18, Math.PI * 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); stripe.position.y = 3.2; stripe.scale.set(1, 0.7, 1); canopy.add(stripe);
    const lm = new THREE.LineBasicMaterial({ color: 0x1b1530 }); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; canopy.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 1.5, 0), V(Math.cos(a) * 2.9, 4.6, Math.sin(a) * 2.9)]), lm)); }
    const wm = new THREE.Mesh(new THREE.ConeGeometry(4.2, 0.2, 3).rotateX(Math.PI / 2).scale(1, 1, 0.55), new THREE.MeshToonMaterial({ color: 0x2ec4ff })); wm.position.set(0, 2.6, 0.3); wm.rotation.z = Math.PI; wing.add(wm);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0x1b1530 })); bar.position.set(0, 1.9, -0.3); wing.add(bar); }
  const airIn = new THREE.Group(); airG.add(airIn);
  const pitchG = new THREE.Group(); airIn.add(pitchG);
  const pitchIn = new THREE.Group(); pitchG.add(pitchIn);
  const tiltG = new THREE.Group(); pitchIn.add(tiltG);
  const tiltIn = new THREE.Group(); tiltG.add(tiltIn);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a2150, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(shadow);
  // boost aura: soft glowing puffs that trail the ride, anime style
  // a soft round puff, so boost trails and boat foam are clouds, not squares
  const puff = (() => {
    const n = 64, d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2), a = Math.max(0, 1 - r) ** 1.6, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(a * 255); }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  })();
  const auraMat = new THREE.SpriteMaterial({ map: puff, color: 0xff7ad9, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const aura = []; for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(auraMat.clone()); sp.visible = false; scene.add(sp); aura.push({ sp, t: 0 }); }
  let auraI = 0, auraT = 0;
  // white foam puffs behind a boat
  const foamMat = new THREE.SpriteMaterial({ map: puff, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const foam = []; for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(foamMat.clone()); sp.visible = false; scene.add(sp); foam.push({ sp, t: 0 }); }
  let foamI = 0, foamT = 0;
  const isBoat = () => P.stats.kind === 'boat';
  // a boat needs water under the whole hull; everything else needs dry land
  const fits = () => true;   // every ride goes everywhere: boats on roads, cars on water (only aircraft leave the ground)
  const isAir = () => P.stats.kind === 'air';
  const fitSpawnLand = (sp) => (isBoat() && !W.inWaterR(sp.pos.x, sp.pos.z, 1.2) ? W.nearestWater(sp.pos) || sp : sp);   // a boat picked at a place on land starts at the nearest water (it can still drive anywhere)

  const P = {
    type: 'bmx', charId: 'raju', stats: VEHICLES.bmx, model: null, rig: null,
    pos: V(), heading: 0, vHead: 0, speed: 0, vy: 0, grounded: true, groundVy: 0,
    spin: 0, flip: 0, roll: 0, whip: 0, pitch: 0, tilt: 0, lean: 0, pivotT: 0, pivotDir: 1,
    radius: 0.45, dir: V(0, 0, -1), crashed: false, crashT: 0, safe: V(), safeHeading: 0, safeT: 0,
    grind: null, manualT: 0, driftT: 0, tiltT: 0, armT: 0, anim: { punch: 0, kick: 0, nohand: 0, superman: 0 },
    punchT: 0, kickT: 0, nohandT: 0, superT: 0, hitAlt: false, specialT: 0, airT: 0, airTricks: [],
    extraTargets: [], score: 0, chain: [], chainPts: 0, chainT: 0, enabled: false, hornT: 0, digT: 0, shake: 0,
  };

  function setRide(type, charId, outfit = P.outfit, color) {
    P.outfit = outfit || 'classic';
    if (P.model) tiltIn.remove(P.model.group);
    if (P.rig) tiltIn.remove(P.rig.root);
    P.type = type; P.charId = charId; P.stats = VEHICLES[type];
    const up = type !== 'walk' && P.progress && P.progress.upgrade ? P.progress.upgrade(type) : null;   // bought upgrades: engine and grip
    if (up && (up.eng || up.grip)) { const b = VEHICLES[type], e = 1 + 0.07 * (up.eng || 0); P.stats = { ...b, max: b.max * e, boost: b.boost * e, accel: b.accel * (1 + 0.1 * (up.eng || 0)), turn: b.turn * (1 + 0.08 * (up.grip || 0)) }; }
    P.radius = P.stats.radius;
    if (color === undefined && type !== 'walk' && P.progress && P.progress.paint != null) color = P.progress.paint;   // your paint job
    const m = buildVehicle(type, color); P.model = m; P.rideColor = color;
    m.group.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
    tiltIn.add(m.group);
    const rig = buildRider(charId, OUTFITS[P.outfit]); rig.setPose(m.pose); P.rig = rig;
    rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    tiltIn.add(rig.root);
    const hc = (m.height || 1) * 0.5; airG.position.y = hc; airIn.position.y = -hc;
    {   // how far the nose and tail stick out, so long rides stop at a wall with their bumper, not their middle
      const bb = new THREE.Box3(), tb = new THREE.Box3(), inv = new THREE.Matrix4(); m.group.updateMatrixWorld(true); inv.copy(m.group.matrixWorld).invert();
      m.group.traverse((o) => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); tb.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); bb.union(tb); });
      P.halfF = bb.isEmpty() ? P.radius : Math.max(P.radius, -bb.min.z); P.halfB = bb.isEmpty() ? P.radius : Math.max(P.radius, bb.max.z);
      if (P.stats.kind === 'foot' || P.stats.kind === 'two') P.halfF = P.halfB = P.radius;
    }
    P.dmg = 0; P.dmgPuff = 0;
    // engines: gears, nitro flame out of the exhaust
    P.motor = !!m.exhaust && P.stats.kind !== 'air'; P.thr = 0; P.flyT = 0; P.gear = 1; P.shiftT = 0; P.crankA = 0; P.wheelA = 0; P.barA = 0; P.lift = 0;
    P.flame = null;
    if (m.exhaust) {
      const fl = new THREE.Group(); fl.position.copy(m.exhaust); fl.visible = false;
      const cone = (r, l, c, o) => { const g = new THREE.ConeGeometry(r, l, 10, 1, true); g.translate(0, -l / 2, 0); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); };
      fl.add(cone(0.11, 0.9, 0x3d8bff, 0.75)); fl.add(cone(0.06, 0.55, 0xd8f4ff, 0.9));
      m.group.add(fl); P.flame = fl;
    }
    shadow.scale.set((m.width || 0.7) * 0.9 + 0.3, 1, (m.length || 1.4) * 0.6);
    P.chute = null; chuteG.visible = false; P.freefall = false;
    ui.setRideLabels(P.stats, P.type); if (ui.playing && ui.rideHint) ui.rideHint(P.stats);
    resetTricks();
    if (P.placed && !fits(P.pos.x, P.pos.z, P.radius)) spawn({ pos: P.pos.clone(), heading: P.heading });   // swapped between boat and land
  }
  function resetTricks() {
    P.auto = null; P.seq = [];
    Object.assign(P, { spin: 0, flip: 0, roll: 0, whip: 0, pitch: 0, tilt: 0, lean: 0, grind: null, pivotT: 0, specialT: 0, airTricks: [] });
    if (P.model && P.model.framePivot) P.model.framePivot.rotation.set(0, 0, 0);
  }
  // planes start on the runway; helicopters can start anywhere on land
  const fitSpawn = (sp) => (isAir() && !P.stats.heli && W.airSpots ? (P.type === 'airliner' ? W.airSpots.runway : W.airSpots.runway2 || W.airSpots.runway) : fitSpawnLand(sp));
  function spawn(sp) {
    sp = fitSpawn(sp); P.placed = true;
    P.pos.copy(sp.pos); P.pos.y = W.heightAt(sp.pos.x, sp.pos.z, 50);
    P.heading = P.vHead = sp.heading; P.speed = 0; P.vy = 0; P.grounded = true; P.crashed = false;
    P.safe.copy(P.pos); P.safeHeading = P.heading; resetTricks();
    cam.yawOff = 0; cam.init = false;
  }
  function respawn(msg) {
    if (msg) ui.flash(msg, 'bad');
    breakChain(false);
    spawn({ pos: P.safe, heading: P.safeHeading });
  }
  function crash(msg) {
    P.chute = null; chuteG.visible = false;
    if (P.crashed) return;
    P.crashed = true; P.crashT = 0; P.speed *= 0.3; P.shake = 0.6; breakChain(false);
    ui.flash(msg || pick(['DHADAAM!', 'GIR GAYA!', 'BHAI SAMBHAL!', 'MOYE MOYE']), 'bad');
    audio.thud();
  }

  // ---------------- tricks and combos ----------------
  function addTrick(id, label, pts) {
    P.chain.push(id); P.chainPts += pts; P.chainT = 2.5;
    ui.trick(label, pts, P.chain.length);
  }
  function breakChain(bank = true) {
    if (!P.chain.length) return;
    if (bank) {
      const mult = P.chain.length, total = Math.round(P.chainPts * mult);
      let name = null;
      for (const c of COMBO_NAMES) {
        if (c.ride && !c.ride.includes(P.type)) continue;
        const pool = [...P.chain]; if (c.need.every((n) => { const i = pool.indexOf(n); if (i < 0) return false; pool.splice(i, 1); return true; })) { name = c.name; break; }
      }
      P.score += total + (name ? 500 : 0);
      if (P.progress) { P.progress.add(total / 10 + (name ? 50 : 0)); P.progress.combo(total + (name ? 500 : 0)); }
      if (P.onBank) P.onBank(total + (name ? 500 : 0));
      if (mult > 1 || name) ui.combo(name, total + (name ? 500 : 0), mult);
      if (name) ui.impact(true);
      ui.setScore(P.score);
    } else if (P.chain.length > 1) ui.flash('COMBO GAYA', 'bad');
    P.chain = []; P.chainPts = 0; P.chainT = 0;
  }

  // ---------------- hitting people ----------------
  P.onHitPed = (p) => {
    P.score += 25; ui.setScore(P.score); audio.thud(); ui.impact(false);
    if (P.stats.kind === 'two' && Math.abs(P.speed) > 12) crash('THOK DIYA!');
    else P.speed *= P.stats.kind === 'two' ? 0.6 : 0.85;
  };
  P.onShoved = () => { P.speed *= 0.4; P.shake = 0.4; P.vy = Math.max(P.vy, 2); if (P.stats.kind === 'two') crash('DHAKKA MILA!'); };
  function hitAction() {
    const hit = P.stats.hit;
    if (hit === 'punch') {
      P.hitAlt = !P.hitAlt;
      if (P.hitAlt) P.punchT = 0.35; else P.kickT = 0.4;
      audio.whoosh();
      const reach = 1.8 + P.radius, side = V(P.dir.z, 0, -P.dir.x);
      for (const p of crowd.peds) {
        if (p.off || p.state === 'down') continue;
        const dx = p.pos.x - P.pos.x, dz = p.pos.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d < reach && Math.abs(p.pos.y - P.pos.y) < 1.5) { const dir = V(dx, 0, dz).normalize(); crowd.knock(p, dir, 6 + Math.abs(P.speed) * 0.3); ui.impact(false); P.score += 15; ui.setScore(P.score); void side; addTrick('hit', P.hitAlt ? 'DHISHOOM' : 'LAAT', 40); return; }
      }
      for (const t of P.extraTargets) {   // cricketers, umpires and pavilion people
        if (t.down) continue;
        const dx = t.pos.x - P.pos.x, dz = t.pos.z - P.pos.z;
        if (Math.hypot(dx, dz) < reach && Math.abs(t.pos.y - P.pos.y) < 1.5 && t.knock(V(dx, 0, dz).normalize(), 6 + Math.abs(P.speed) * 0.3)) { ui.impact(false); P.score += 15; ui.setScore(P.score); addTrick('hit', P.hitAlt ? 'DHISHOOM' : 'LAAT', 40); return; }
      }
    } else if (hit === 'horn') {
      honk();
    } else if (hit === 'dig') {
      if (P.digT > 0) return; P.digT = 1.0; audio.thud();
      const f = P.pos.clone().addScaledVector(P.dir, 3);
      for (const p of crowd.peds) { if (p.off) continue; const d = p.pos.distanceTo(f); if (d < 3.5) { crowd.knock(p, V(p.pos.x - P.pos.x, 0, p.pos.z - P.pos.z).normalize(), 9); P.score += 20; } }
      for (const t of P.extraTargets) { if (!t.down && Math.hypot(t.pos.x - f.x, t.pos.z - f.z) < 3.5 && t.knock(V(t.pos.x - P.pos.x, 0, t.pos.z - P.pos.z).normalize(), 9)) P.score += 20; }
      addTrick('khudai', 'KHUDAI', 60); ui.setScore(P.score);
    }
  }
  // every ride has a horn: a bell on the cycles, beeps on scooters, a big blast on the ships. People jump out of the way.
  const HORN = { bmx: 'bell', cycle: 'bell', scooter: 'beep', moto: 'beep', thumper: 'thump', riksha: 'toot', tempo: 'truck', jcb: 'jcb', boat: 'toot', yacht: 'yacht', cruise: 'ship', heli: 'chime', jet: 'chime', airliner: 'chime', bus: 'truck', truck: 'truck', walk: 'whistle' };
  const HORN_TEXT = { bell: 'TRING TRING!', beep: 'PEEP PEEP!', thump: 'POOOM!', toot: 'PON PON!', truck: 'HORN OK PLEASE!', jcb: 'BAAP RE BAAP!', yacht: 'HOOONK!', ship: 'BHOOOOOOM!', chime: 'DING DONG!', whistle: 'SEETI!', car: 'PAAN PAAN!' };
  function honk() {
    if (P.hornT > 0) return;
    const k = HORN[P.type] || 'car'; P.hornT = k === 'ship' ? 1.6 : 0.5;
    if (audio.honk) audio.honk(k); else audio.horn();
    crowd.scare(P.pos, k === 'ship' ? 40 : k === 'bell' ? 10 : 18); ui.flash(HORN_TEXT[k] || 'PEEP PEEP!', 'info');
  }
  P.honk = honk;

  // ---------------- getting in and out ----------------
  // Every vehicle you leave stays parked where you left it, and random ones are parked around the world.
  const parked = [];
  P.parked = parked;
  function park(type, pos, heading, color) {
    const m = buildVehicle(type, color), g = bakeWhole(m.group);
    g.position.set(pos.x, 0, pos.z); g.rotation.y = heading; scene.add(g);
    const post = { x: pos.x, z: pos.z, r: Math.max(0.5, VEHICLES[type].radius * 0.85), top: (m.height || 1.5) };
    W.posts.push(post);
    const pk = { type, color, pos: V(pos.x, 0, pos.z), heading, g, post, len: m.length || 2 };
    parked.push(pk); return pk;
  }
  function unpark(pk) {
    scene.remove(pk.g); const i = W.posts.indexOf(pk.post); if (i >= 0) W.posts.splice(i, 1);
    parked.splice(parked.indexOf(pk), 1);
  }
  P.park = park;
  function door() {
    if (P.crashed) return;
    if (P.type === 'walk') { if (P.grounded) enterNearest(); return; }
    if (isAir() && !P.grounded && P.pos.y - W.heightAt(P.pos.x, P.pos.z, P.pos.y) > 6) { bailOut(); return; }
    if (Math.abs(P.speed) > 4 || !P.grounded) { ui.flash('PEHLE ROKO, PHIR UTRO!', 'info'); return; }
    // step out on the left, or the right if that side is blocked
    const left = V(-P.dir.z, 0, P.dir.x), w = (P.model.width || 0.8) / 2 + 0.9;
    let spot = null;
    for (const sd of [1, -1, 0]) {
      const c = sd ? P.pos.clone().addScaledVector(left, sd * w) : P.pos.clone().addScaledVector(P.dir, -((P.model.length || 2) / 2 + 0.9));
      if (!W.inWater(c.x, c.z) && !W.blocked(c.x, c.z, P.pos.y, 0.35)) { spot = c; break; }
    }
    if (!spot) { ui.flash(isBoat() ? 'PAANI MEIN UTROGE? KINAARE CHALO' : 'YAHAN JAGAH NAHI', 'info'); return; }
    park(P.type, P.pos, P.heading, P.rideColor);
    const head = P.heading; setRide('walk', P.charId);
    P.pos.copy(spot); P.pos.y = W.heightAt(spot.x, spot.z, P.pos.y + 0.5); P.heading = P.vHead = head; P.speed = 0; P.vy = 0; P.grounded = true;
    P.safe.copy(P.pos); P.safeHeading = head; cam.init = false;
    ui.flash('BAHAR AA GAYE', 'info'); audio.thud();
  }
  // Jump out mid-air: the empty aircraft flies on and goes down, you fall free until you open a parachute or a glider.
  const wrecks = [];
  function bailOut() {
    const w = bakeWhole(P.model.group); w.position.copy(P.pos); w.rotation.set(0, P.heading, 0); scene.add(w);
    wrecks.push({ o: w, vx: -Math.sin(P.heading) * P.speed, vz: -Math.cos(P.heading) * P.speed, vy: P.vy, t: 0 });
    const pos = P.pos.clone(), head = P.heading, sp = P.speed;
    setRide('walk', P.charId);
    P.pos.copy(pos); P.pos.y -= 1.5; P.heading = P.vHead = head; P.speed = Math.min(sp * 0.3, 8); P.vy = 0; P.grounded = false; P.airT = 0; P.airTricks = []; P.chute = null;
    ui.flash(ui.isTouch ? 'BAIL OUT! CHUTE DABAO!' : 'BAIL OUT! SPACE: PARACHUTE', 'info'); audio.whoosh();
  }
  function updateWrecks(dt) {
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const k = wrecks[i]; k.t += dt; k.vy -= 9.8 * 0.5 * dt;
      k.o.position.x += k.vx * dt; k.o.position.z += k.vz * dt; k.o.position.y += k.vy * dt; k.o.rotation.z += dt * 0.4; k.o.rotation.x = Math.max(-0.6, k.o.rotation.x - dt * 0.15);
      const gh = W.heightAt(k.o.position.x, k.o.position.z, k.o.position.y);
      if (k.o.position.y <= gh || k.t > 14) { if (Math.hypot(k.o.position.x - P.pos.x, k.o.position.z - P.pos.z) < 400) { audio.thud(); P.shake = Math.max(P.shake, 0.3); } scene.remove(k.o); wrecks.splice(i, 1); }
    }
  }
  P.updateWrecks = updateWrecks;
  P.damage = createDamage(scene, W);
  function openChute(kind) {
    if (P.chute === kind) return;
    P.chute = kind; P.vy = Math.max(P.vy, kind === 'glider' ? -3 : -7); chuteG.visible = true; canopy.visible = kind !== 'glider'; wing.visible = kind === 'glider';
    ui.flash(kind === 'glider' ? 'GLIDER!' : 'PARACHUTE!', 'info'); audio.whoosh();
  }
  // how far you are from a vehicle's body (its footprint as a rotated rectangle), not from its middle
  const bodyDist = (pos, heading, len, wid) => {
    const dx = P.pos.x - pos.x, dz = P.pos.z - pos.z, fx = -Math.sin(heading), fz = -Math.cos(heading);
    const along = Math.abs(dx * fx + dz * fz) - len / 2, across = Math.abs(-dx * fz + dz * fx) - wid / 2;
    return Math.hypot(Math.max(along, 0), Math.max(across, 0));
  };
  const sizeOf = (type, len) => { const v = VEHICLES[type] || {}; const L = len || (v.radius || 1) * 2.4; return [L, v.kind === 'air' && !v.heli ? Math.min(L * 0.12, 6) : Math.max((v.radius || 0.8) * 1.4, Math.min(L * 0.42, 6))]; };
  function enterNearest() {
    let best = null, bd = 1e9; const R = 2.6;   // within a couple of metres of any part of it
    for (const pk of parked) { const [L, Wd] = sizeOf(pk.type, pk.len); const d = bodyDist(pk.pos, pk.heading, L, Wd); if (d < R && d < bd) { bd = d; best = { pk }; } }
    for (const gp of W.gatePlanes || []) { if (gp.taken) continue; const d = bodyDist(gp.pos, gp.heading, gp.len, 5.2); if (d < R + 1 && d < bd) { bd = d; best = { gp }; } }
    for (const lc of W.lotCars || []) { if (lc.taken) continue; const [L, Wd] = sizeOf(lc.type, lc.len); const d = bodyDist(lc.pos, lc.heading, L, Wd); if (d < R && d < bd) { bd = d; best = { lc }; } }
    for (const c of traffic.cars) {   // grab one from traffic, like it or not
      if (c.off || !VEHICLES[c.type]) continue;
      const [L, Wd] = sizeOf(c.type, c.len || (c.m && c.m.length)); const d = bodyDist(c.pos, c.heading, L, Wd); if (d < R && d < bd && c.speed < 9) { bd = d; best = { car: c }; }
    }
    if (!best) { ui.flash('KOI GAADI PAAS NAHI', 'info'); return; }
    let type, pos, heading, color;
    if (best.pk) { ({ type, pos, heading, color } = best.pk); unpark(best.pk); }
    else if (best.lc) { ({ type, pos, heading, color } = best.lc); W.takeLotCar(best.lc); }
    else if (best.gp) { ({ type, pos, heading, color } = best.gp); best.gp.taken = true; best.gp.obj.visible = false; best.gp.obj.userData.farCulled = false; const i = W.solids.indexOf(best.gp.sol); if (i >= 0) W.solids.splice(i, 1); }
    else {
      const c = best.car; type = c.type; pos = c.pos.clone(); heading = c.heading; color = c.color;
      c.off = true; c.stolen = true; c.m.group.visible = false;
      ui.say(pick(['Arre meri gaadi!', 'Chor! Chor!', 'Bhai ye kya kar raha hai?!', 'Police ko bulaata hu!']), pos.clone().add(V(0, 2.4, 0)), 'rude');
    }
    setRide(type, P.charId, P.outfit, color);
    P.pos.set(pos.x, W.heightAt(pos.x, pos.z, 2), pos.z); P.heading = P.vHead = heading; P.speed = 0; P.vy = 0; P.grounded = true;
    P.safe.copy(P.pos); P.safeHeading = heading; cam.init = false;
    ui.flash(VEHICLES[type].name.toUpperCase(), 'info'); audio.thud();
  }
  P.door = door;
  // random parked rides around the world: on the roadsides, and boats on the river and at the beach
  P.parkRandom = (n = 30) => {
    const land = ['bmx', 'cycle', 'moto', 'thumper', 'scooter', 'riksha', 'car800', 'lord', 'dabba', 'tempo', 'jcb', 'car800', 'scooter', 'moto'];
    const cols = [0xffffff, 0xc0392b, 0x2a6fd1, 0xffd23f, 0x2e9e5b, 0x23202e, 0xff7a1a, 0x9b5de5];
    const RXs = W.road.nodes.map((nd) => nd.x).filter((v, i, a) => a.indexOf(v) === i), RZs = W.road.nodes.map((nd) => nd.z).filter((v, i, a) => a.indexOf(v) === i);
    let tries = 0, made = 0;
    while (made < n && tries++ < n * 30) {
      const type = pick(land), along = Math.random() < 0.5, sd = Math.random() < 0.5 ? -1 : 1, off = 9 + 3 + VEHICLES[type].radius;
      const x = along ? pick(RXs) + sd * off : rand(-760, 860), z = along ? rand(-460, 460) : pick(RZs) + sd * off;
      const heading = along ? (sd > 0 ? 0 : Math.PI) : (sd > 0 ? Math.PI / 2 : -Math.PI / 2);
      const r = VEHICLES[type].radius + 0.8;
      if (W.inWater(x, z) || W.blocked(x, z, 0, r) || W.heightAt(x, z, 0) > 0.05 || parked.some((pk) => Math.hypot(pk.pos.x - x, pk.pos.z - z) < 12)) continue;
      park(type, V(x, 0, z), heading, pick(cols)); made++;
    }
    for (const [type, x, z, h] of [['boat', 166, -300, 0], ['yacht', 232, 60, Math.PI], ['boat', 166, 330, 0], ['boat', -200, 640, Math.PI], ['yacht', 120, 650, Math.PI / 2], ['cruise', 680, 820, Math.PI / 2]]) {
      if (W.inWaterR(x, z, VEHICLES[type].radius + 0.5)) park(type, V(x, 0, z), h, pick(cols));
    }
    // aircraft waiting at the airport
    for (const [type, x, z, h] of [['heli', -480, 800, -Math.PI / 2], ['jet', -600, 860, -Math.PI / 2], ['heli', 60, 520, 0]]) if (!W.blocked(x, z, 0, 2)) park(type, V(x, 0, z), h, pick(cols));
    // a few right on the beach
    for (const [type, x, z, h] of [['moto', -260, 500, Math.PI / 2], ['scooter', 300, 505, -Math.PI / 2], ['riksha', 620, 495, Math.PI / 2]]) if (!W.blocked(x, z, 0, 1.5)) park(type, V(x, 0, z), h, pick(cols));
  };
  // only parked rides near you are drawn
  let parkCull = 0;
  P.cullParked = (dt, from) => { parkCull -= dt; if (parkCull > 0) return; parkCull = 0.5; for (const pk of parked) pk.g.visible = (pk.pos.x - from.x) ** 2 + (pk.pos.z - from.z) ** 2 < 180 * 180; };
  function trickAction() {
    const s = P.stats;
    if (s.kind === 'foot') {   // on foot the trick is a backflip: no bikes, no handbrakes
      if (P.climb || P.crouch || (P.specialT > 0)) return;
      if (P.grounded) { P.vy = 11; P.grounded = false; P.airT = 0; P.airTricks = []; }
      P.specialT = 0.8; P.specialKind = 'backflip'; audio.whoosh(); return;
    }
    if (s.kind === 'air') {
      if (P.grounded) { ui.flash(s.heli ? 'PEHLE UDO, PHIR GHUMO!' : 'ROLL HAWA MEIN HOTA HAI', 'info'); return; }
      if (P.specialT > 0) return;
      P.specialT = s.heli ? 1.0 : 1.1; P.specialKind = s.special; P.rollDir = (P.steerLast || 0) > 0 ? -1 : 1; audio.whoosh(); ui.flash(s.heli ? 'GHOOMAR!' : 'BARREL ROLL!', 'info'); return;
    }
    if (!P.grounded && !P.grind) {
      if (P.specialT > 0) return;
      P.specialT = s.special === 'whip' ? 0.45 : s.special === 'roll' ? 0.7 : s.special === 'spin' ? 0.8 : 0.9;
      P.specialKind = s.special;
      if (s.special === 'nohand') P.nohandT = 0.9;
      if (s.special === 'superman') P.superT = 0.9;
      if (s.special === 'salute') { P.nohandT = 0.9; P.superT = 0.9; }
      P.airTricks.push(s.special);
      audio.whoosh();
    } else if (P.grounded) {
      // ground: a quick 180 pivot (JCB does a full spin on the spot)
      if (P.pivotT > 0) return;
      const full = s.kind === 'jcb' || P.type === 'thumper' || s.kind === 'boat'; P.pivotT = full ? 1.0 : 0.45; P.pivotDur = P.pivotT; P.pivotDir = P.steerLast >= 0 ? -1 : 1; P.pivotTotal = full ? TAU : Math.PI;
      P.pivotDone = 0; audio.skid();
    }
  }

  // ---------------- climbing (on foot) ----------------
  // Walk into a wall, a ledge or a stack while holding forward and you climb it; at the top you pull yourself up and can walk on it.
  const ray = new THREE.Raycaster(); let rayCands = null;
  function topAt(x, z, from) {   // the height of whatever is solid at (x, z), looking down from above
    if (!rayCands) { rayCands = []; scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.userData.ink && o.visible && !(o.material && (o.material.transparent || o.material.side === THREE.BackSide))) { let q = o, mine = false; while (q) { if (q === root) { mine = true; break; } q = q.parent; } if (!mine) rayCands.push(o); } }); }
    ray.set(V(x, from + 80, z), V(0, -1, 0)); ray.far = 80 + from + 1;
    const hit = ray.intersectObjects(rayCands, false).find((h) => h.point.y > from + 0.4);
    return hit ? hit.point.y : null;
  }
  function tryClimb() {
    const fx = -Math.sin(P.heading), fz = -Math.cos(P.heading), ax = P.pos.x + fx * (P.radius + 0.6), az = P.pos.z + fz * (P.radius + 0.6), y = P.pos.y;
    let top = null, solidHit = null;
    const rf = W.roofAt(ax, az, 0.9); if (rf && rf.top > y + 0.5) top = rf.top;   // a house: climb to its roof
    if (top === null) for (const b of W.boxes) { if (b.top <= y + 0.3) continue; const dx = ax - b.cx, dz = az - b.cz, u = dx * b.ux + dz * b.uz, v = -dx * b.uz + dz * b.ux; if (Math.abs(u) < b.hu && Math.abs(v) < b.hv) top = Math.max(top || 0, b.top); }
    if (top === null) for (const sd of W.solids) {
      if (ax <= sd.minX || ax >= sd.maxX || az <= sd.minZ || az >= sd.maxZ) continue;
      if (sd.vehicle) { if (!(P.boardHint > 0)) { ui.flash(ui.isTouch ? '🚪 DABAO, ANDAR BAITHO' : 'V DABAO, ANDAR BAITHO', 'info'); P.boardHint = 3; } break; }   // a car or a plane: get in, don't climb it
      if (sd.top === undefined) { const t = topAt(clamp(ax + fx * 0.4, sd.minX + 0.05, sd.maxX - 0.05), clamp(az + fz * 0.4, sd.minZ + 0.05, sd.maxZ - 0.05), 0); sd.top = t === null ? -1 : t; }
      if (sd.top > y + 0.5) { top = sd.top; solidHit = sd; } break;
    }
    if (top === null || top - y < 0.6 || top - y > 60) return false;
    if (solidHit && !solidHit.roof) { solidHit.roof = true; W.boxes.push({ cx: (solidHit.minX + solidHit.maxX) / 2, cz: (solidHit.minZ + solidHit.maxZ) / 2, ux: 1, uz: 0, hu: (solidHit.maxX - solidHit.minX) / 2, hv: (solidHit.maxZ - solidHit.minZ) / 2, top }); }   // now you can stand on it
    P.climb = { top, fx, fz, t: 0 }; P.speed = 0; P.vy = 0; P.grounded = false;
    if (top - y > 1.6) ui.flash(pick(['SPIDER-BHAI!', 'CHADH JA!', 'UPAR CHAL!']), 'info');
    return true;
  }
  function climbStep(dt, inp) {
    const c = P.climb; c.t += dt;
    P.speed = 0; P.vy = 0; P.grounded = false; P.heading = P.vHead = Math.atan2(-c.fx, -c.fz);
    if (inp.pressed.jump || (inp.throttle < 0 && P.pos.y <= W.heightAt(P.pos.x, P.pos.z, P.pos.y) + 0.05)) {   // let go, or climbed back down to the ground
      P.climb = null; P.pos.x -= c.fx * 0.5; P.pos.z -= c.fz * 0.5; P.vy = inp.pressed.jump ? 3 : 0; P.airT = 0; P.airTricks = []; return;
    }
    const rate = (c.top - P.pos.y < 1.6 ? 4 : 2.6) * (inp.boost ? 1.5 : 1);
    if (inp.throttle > 0 || c.top - P.pos.y < 1.6) P.pos.y += rate * dt;   // short ledges you just vault
    else if (inp.throttle < 0 || inp.down) P.pos.y = Math.max(W.heightAt(P.pos.x, P.pos.z, P.pos.y), P.pos.y - 3.2 * dt);
    if (P.pos.y >= c.top - 0.05) {   // pull up onto the top
      P.climb = null; P.pos.y = c.top; P.pos.x += c.fx * (P.radius + 0.7); P.pos.z += c.fz * (P.radius + 0.7); P.grounded = true; P.vy = 0; P.speed = 1;
      if (c.top > 3) addTrick('climb', 'CLIMB', Math.round(20 + c.top * 4));
    }
  }

  // ---------------- physics step ----------------
  const fwd = V(), tmp = V();
  function step(dt, inp) {
    const s = P.stats, kind = s.kind;
    P.wrapT = (P.wrapT || 0) - dt; P.boardHint = (P.boardHint || 0) - dt; P.shoreT = (P.shoreT || 0) - dt; P.hornT -= dt; P.digT -= dt; P.punchT -= dt; P.kickT -= dt; P.nohandT -= dt; P.superT -= dt;
    if (P.crashed) {
      P.crashT += dt; P.speed = damp(P.speed, 0, 3, dt);
      airG.rotation.z = damp(airG.rotation.z, kind === 'two' ? 1.4 : 0.4, 6, dt);
      if (P.crashT > 1.6) { P.crashed = false; airG.rotation.set(0, 0, 0); resetTricks(); P.vy = 0; P.pos.y = W.heightAt(P.pos.x, P.pos.z, P.pos.y + 1); }
      moveXZ(dt);
      return;
    }
    const freefall = kind === 'foot' && !P.grounded && !P.climb && P.pos.y - W.heightAt(P.pos.x, P.pos.z, P.pos.y) > 4;
    if (freefall !== P.freefall) { P.freefall = freefall; ui.setFallLabels && ui.setFallLabels(freefall, P.stats); if (freefall && !P.chute) ui.hint(ui.isTouch ? 'Falling! Tap CHUTE for a parachute or GLIDER to glide.' : 'Falling! Space opens a parachute, Q a glider.'); }
    if (freefall && inp.pressed.jump) openChute('chute');
    if (inp.pressed.trick) { if (freefall) openChute('glider'); else trickAction(); }
    if (inp.pressed.hit) hitAction();
    if (inp.pressed.horn) honk();
    if (inp.pressed.door) { door(); if (P.stats.kind !== kind) return; }
    comboInput(inp, kind);   // got out or bailed out: next frame runs with the new ride
    if (kind === 'air') { flight(dt, inp); if (P.grounded) unstick(dt, inp); finishStep(dt); return; }
    P.thrIn = inp.throttle;
    P.crouch = kind === 'foot' && !P.climb && !!inp.down && P.grounded;
    if (kind === 'foot' && P.climb) { climbStep(dt, inp); finishStep(dt); return; }
    if (inp.pressed.respawn) { respawn(); return; }
    P.steerLast = inp.steer || P.steerLast || 0;

    if (s.thump) { P.thumpT = (P.thumpT || 0) - dt; if (P.thumpT <= 0) { audio.thump(); P.thumpT = 0.32 - clamp(Math.abs(P.speed) / s.max, 0, 1) * 0.2 - (inp.throttle > 0 ? 0.04 : 0); } }
    const boosting = inp.boost && inp.throttle > 0;
    const top = (boosting && !P.crouch ? s.boost : s.max) * (kind === 'foot' && P.wasWet ? 0.45 : 1) * (P.crouch ? 0.45 : 1);   // swimming and crouching are slower than walking
    // gears: the engine shifts up as you speed up, with a short dip in pull while it changes
    if (P.motor) {
      const g = Math.min(5, 1 + Math.floor(clamp(Math.abs(P.speed) / s.max, 0, 0.999) * 5));
      if (g !== P.gear) { if (g > P.gear && inp.throttle > 0 && P.speed > 0) { P.shiftT = 0.24; P.shiftPuff = true; } P.gear = g; }
      if (P.shiftT > 0) P.shiftT -= dt;
      if (boosting && !P.nitroOn && Math.abs(P.speed) > s.max * 0.6) ui.flash('NITRO!', 'good');
      P.nitroOn = boosting;
    }
    // throttle and brake
    if (P.grounded || P.grind) {
      if (inp.throttle > 0) { if (P.speed < top) P.speed = Math.min(top, P.speed + s.accel * inp.throttle * dt * (boosting ? 1.6 : 1) * (P.shiftT > 0 ? 0.35 : 1)); else P.speed = damp(P.speed, top, 1.5, dt); }
      else if (inp.throttle < 0) { if (P.speed > 0.5) P.speed = Math.max(0, P.speed - 26 * dt); else P.speed = Math.max(-Math.min(s.max * 0.3, 6.5), P.speed - s.accel * 0.6 * dt); }
      else P.speed = damp(P.speed, 0, kind === 'two' ? 0.35 : kind === 'foot' ? 8 : 0.6, dt);
    }
    // steering
    const sp = Math.abs(P.speed), sgn = P.speed >= 0 ? 1 : -1;
    const stuntHeld = inp.stunt && P.grounded && !P.grind;
    const drifting = stuntHeld && kind === 'car' && sp > 7;
    const carLike = kind === 'car' || kind === 'riksha';
    P.wheelA = damp(P.wheelA, clamp(inp.steer, -1, 1) * 0.55 / (1 + sp / 12), 7, dt);   // less lock at speed, like a real car
    if (P.grounded && !P.grind && carLike && !drifting && P.pivotT <= 0) {
      // front wheels steer and the car follows them: no turning on the spot, reversing swings the nose the other way
      const wb = (P.model.length || 3.4) * 0.62, lim = s.turn;
      P.heading -= clamp(P.speed * Math.tan(P.wheelA) / wb, -lim, lim) * dt;
    } else if (P.grounded && !P.grind && kind === 'foot') {
      P.heading -= inp.steer * s.turn * dt;   // on foot you can turn on the spot
    } else if (P.grounded && !P.grind) {
      let rate = s.turn * clamp(sp / 5, kind === 'jcb' ? 0.35 : Math.abs(inp.steer) > 0.1 ? 0.45 : 0, 1) * (sp > 20 ? 0.8 : 1);   // you can always turn a little, even when stopped against a wall
      if (drifting) rate *= 1.7;
      P.heading -= inp.steer * rate * dt * (sp < 1 ? 1 : sgn);
    }
    // ground pivot trick
    if (P.pivotT > 0) {
      const d = P.pivotTotal / P.pivotDur * dt;
      P.heading += d * P.pivotDir; P.vHead += d * P.pivotDir; P.pivotDone += d; P.pivotT -= dt;
      if (P.pivotT <= 0) { if (P.pivotTotal < TAU) P.speed = -P.speed * 0.6; if (P.type === 'thumper') addTrick('donut', 'DHUAAN DONUT', 110); else if (kind === 'boat') { addTrick('whirl', 'BHANWAR SPIN', 110); audio.splash(); } else addTrick('pivot', kind === 'jcb' ? 'KHUDAI SPIN' : kind === 'two' ? '180 GHUMAO' : 'HANDBRAKE 180', 80); }
    }
    // grip: the direction of travel catches up with the nose
    P.vHead += angleDiff(P.heading, P.vHead) * Math.min(1, dt * (drifting ? 1.6 : kind === 'car' ? 10 : 30));
    const slip = Math.abs(angleDiff(P.heading, P.vHead));
    if (drifting && slip > 0.25) { P.driftT += dt; P.chainT = Math.max(P.chainT, 0.6); if (P.driftT > 0.8) { P.driftT = 0; addTrick('drift', 'DRIFT', Math.round(40 + slip * 60)); audio.skid(); } }
    else P.driftT = 0;

    // stunt hold: manual, tilt, arm
    const two = kind === 'two';
    if (stuntHeld && two && sp > 2) {
      if (s.stoppie && inp.throttle < 0) { P.pitch = damp(P.pitch, -0.45, 6, dt); P.stoppie = true; }
      else { P.pitch = damp(P.pitch, 0.5, 5, dt); P.stoppie = false; }
      P.manualT += dt; P.chainT = Math.max(P.chainT, 0.6);
      if (P.manualT > 1) { P.manualT = 0; addTrick('manual', P.stoppie ? 'STOPPIE' : kind === 'two' && P.type !== 'bmx' && P.type !== 'cycle' ? 'WHEELIE' : 'MANUAL', 60); }
    } else if (stuntHeld && kind === 'boat' && sp > 4) {
      P.pitch = damp(P.pitch, 0.3, 4, dt); P.surfT = (P.surfT || 0) + dt; P.chainT = Math.max(P.chainT, 0.6);
      if (P.surfT > 1) { P.surfT = 0; addTrick('surf', 'LEHRON KA RAJA', 70); }
    } else if (stuntHeld && kind === 'riksha' && sp > 4) {
      P.tilt = damp(P.tilt, (P.steerLast >= 0 ? 1 : -1) * 0.42, 5, dt); P.tiltT += dt; P.chainT = Math.max(P.chainT, 0.6);
      if (P.tiltT > 1) { P.tiltT = 0; addTrick('tilt', 'DO PAHIYA', 80); }
    } else if (stuntHeld && kind === 'jcb') {
      P.pitch = damp(P.pitch, 0.3, 3, dt); P.armT += dt;
      if (P.armT > 1.2) { P.armT = 0; addTrick('arm', 'BUCKET WHEELIE', 70); }
    } else {
      P.pitch = damp(P.pitch, 0, 7, dt); P.tilt = damp(P.tilt, 0, 7, dt); P.manualT = 0; P.tiltT = 0; P.armT = 0; P.surfT = 0;
    }
    if (inp.pressed.jump && (P.grounded || P.grind)) {
      P.vy = s.hop + (sp > 8 ? 1 : 0); P.grounded = false; P.airT = 0; P.airTricks = [];
      if (P.grind) { P.grind = null; }
      audio.whoosh();
    }

    // grind on rails
    if (P.grind) {
      const r = P.grind;
      P.grindS += P.speed * P.grindDir * dt;
      if (P.grindS < 0 || P.grindS > r.len) { P.grind = null; P.grounded = false; P.vy = 2; addTrick('grind', 'RAIL GRIND', Math.round(40 + P.grindT * 60)); }
      else {
        P.pos.set(r.ax + r.dx * P.grindS, r.top, r.az + r.dz * P.grindS); P.grindT += dt; P.chainT = Math.max(P.chainT, 0.6);
        P.speed = Math.max(P.speed, 6);
        P.lean = Math.sin(performance.now() * 0.01) * 0.08; return finishStep(dt);
      }
    }

    moveXZ(dt);
    // vertical
    const gh = W.heightAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.grounded) {
      if (gh < P.pos.y - 0.4) { P.grounded = false; P.vy = Math.max(0, P.groundVy); P.airT = 0; P.airTricks = []; }
      else { const ny = gh > P.pos.y ? gh : damp(P.pos.y, gh, 30, dt); P.groundVy = (ny - P.pos.y) / dt; P.pos.y = ny; }   // climb at once (steep ramps), settle down softly
    }
    if (!P.grounded && kind === 'foot' && P.chute) {
      const glide = P.chute === 'glider';
      P.airT += dt; P.vy = Math.max(P.vy - G * 0.5 * dt, glide ? -2.4 - Math.max(0, -inp.throttle) * 3 : -3.6);
      P.pos.y += P.vy * dt;
      P.speed = damp(P.speed, glide ? 13 + Math.max(0, inp.throttle) * 6 : clamp(inp.throttle, -0.4, 1) * 6, 1.2, dt);
      P.heading -= inp.steer * (glide ? 0.9 : 1.6) * dt; P.vHead = P.heading;
      P.roll = damp(P.roll, glide ? -inp.steer * 0.5 : 0, 3, dt);
      if (P.pos.y <= gh) { P.chute = null; chuteG.visible = false; P.roll = 0; P.vy = Math.max(P.vy, -4); land(gh); ui.flash('SOFT LANDING!', 'info'); }
    } else if (!P.grounded) {
      P.airT += dt; P.vy -= G * dt; P.pos.y += P.vy * dt;
      airControl(dt, inp);
      // catch a rail
      if (s.grind && P.vy < 0) for (const r of W.rails) {
        if (Math.abs(P.pos.y - r.top) > 0.5) continue;
        const ax = P.pos.x - r.ax, az = P.pos.z - r.az, t = ax * r.dx + az * r.dz;
        if (t < 0.3 || t > r.len - 0.3) continue;
        if (Math.abs(ax * r.dz - az * r.dx) > 0.7) continue;
        const along = P.dir.x * r.dx + P.dir.z * r.dz; if (Math.abs(along) < 0.55) continue;
        landTricks(); P.grind = r; P.grindS = t; P.grindDir = along > 0 ? 1 : -1; P.grindT = 0; P.vy = 0; P.grounded = true;
        P.heading = Math.atan2(-r.dx * P.grindDir, -r.dz * P.grindDir); P.vHead = P.heading; ui.flash('GRIND!', 'info'); audio.grind();
        break;
      }
      if (!P.grind && P.pos.y <= gh) land(gh);
    }
    // bounce pads in the Fun Zone throw you high into the air
    if (P.grounded && !P.grind && P.pos.y < 0.8 && W.pads) for (const pd of W.pads) {
      if ((P.pos.x - pd.x) ** 2 + (P.pos.z - pd.z) ** 2 < pd.r * pd.r) { P.vy = 17; P.grounded = false; P.airT = 0; P.airTricks = []; ui.flash('BOING!', 'info'); audio.whoosh(); break; }
    }
    { // cars, bikes and rikshas skim over water like a jet ski; on foot you swim
      const wetNow = kind !== 'boat' && P.grounded && P.pos.y < 0.6 && W.inWater(P.pos.x, P.pos.z);
      if (wetNow && !P.wasWet) { audio.splash(); ui.flash(kind === 'foot' ? pick(['TAIRAKI!', 'SWIMMING POOL BANA DIYA!']) : pick(['PAANI PE GAADI!', 'JUGAAD SUBMARINE!', 'GAADI NE TAIRNA SEEKH LIYA!']), 'info'); }
      P.wasWet = wetNow;
    }
    // traffic and animals
    for (const c of traffic.cars) {
      if (c.off) continue;
      const dx = c.pos.x - P.pos.x, dz = c.pos.z - P.pos.z, rr = P.radius + c.radius + 0.4;
      if (dx * dx + dz * dz > rr * rr || P.pos.y > 2.2) continue;
      const rel = Math.abs(P.speed - c.speed * Math.cos(c.heading - P.heading));
      const n = V(dx, 0, dz).normalize();
      P.pos.addScaledVector(n, -0.5); c.spinV = (Math.random() < 0.5 ? -1 : 1) * Math.min(6, rel * 0.4); c.wait = 2;
      ui.say(line('traffic', c.mood), c.pos.clone().add(V(0, 2.4, 0)), c.mood === 'rude' ? 'rude' : 'talk', c.mood);
      if ((kind === 'two' && rel > 9) || (kind === 'foot' && rel > 5)) crash(kind === 'foot' ? 'GAADI NE UDA DIYA!' : 'GAADI SE THOK!'); else { P.speed *= -0.3; P.shake = 0.4; audio.thud(); }
    }
    for (const a of animals.list) {
      const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, rr = P.radius + a.radius;
      if (dx * dx + dz * dz > rr * rr || P.pos.y > a.pos.y + 1.6) continue;
      P.pos.addScaledVector(V(dx, 0, dz).normalize(), -0.4);
      if (kind === 'two' && Math.abs(P.speed) > 8) crash(a.kind === 'cow' ? 'GAI KA RIGHT OF WAY HAI!' : 'UNT SE PANGA!'); else P.speed *= -0.25;
    }
    finishStep(dt);
  }
  // Move, then push out of anything solid: sliding along walls and poles instead of sticking to them.
  function moveXZ(dt) {
    fwd.set(-Math.sin(P.vHead), 0, -Math.cos(P.vHead));
    const mx = fwd.x * P.speed * dt, mz = fwd.z * P.speed * dt, nx = P.pos.x + mx, nz = P.pos.z + mz;
    const wr = W.wrap(nx, nz, isBoat(), P.radius);
    if (wr) {   // round the globe and back in from the other side; the camera comes along, so you don't notice
      shiftCam(wr.x - nx, wr.z - nz); P.pos.x = wr.x; P.pos.z = wr.z; P.safe.copy(P.pos); P.safeHeading = P.heading;
      return;
    }
    const r = W.pushOut(nx, nz, P.pos.y, P.radius);
    let post = W.lastPost;
    let cx = r.x - nx, cz = r.z - nz;
    P.pos.x = r.x; P.pos.z = r.z;
    {   // long rides: the bumper at the front (or back, reversing) has to stay out of walls too
      const ext = P.speed >= 0 ? P.halfF - P.radius : -(P.halfB - P.radius);
      if (Math.abs(ext) > 0.3) {
        const bx = -Math.sin(P.heading), bz = -Math.cos(P.heading), sx = P.pos.x + bx * ext, sz = P.pos.z + bz * ext;
        const rn = W.pushOut(sx, sz, P.pos.y, P.radius * 0.85);
        if (rn.x !== sx || rn.z !== sz) { P.pos.x += rn.x - sx; P.pos.z += rn.z - sz; cx += rn.x - sx; cz += rn.z - sz; post = post || W.lastPost; }
      }
    }
    const c = Math.hypot(cx, cz), m = Math.hypot(mx, mz);
    if (c > 1e-4 && m > 1e-4) {
      const head = -(cx * mx + cz * mz) / (c * m);   // 1 means straight into it
      const impact = Math.abs(P.speed) * Math.max(0, head), kind = P.stats.kind;
      if (kind !== 'foot' && kind !== 'two' && impact > 5) {
        if (post && post.brk && P.damage.knock(post, mx / m, mz / m, impact)) {   // lamp post or tree goes down, you plough on
          P.pos.x = nx; P.pos.z = nz; P.speed *= 0.6; P.shake = Math.max(P.shake, Math.min(0.7, impact / 30)); audio.thud();
          ui.flash(post.brk.kind === 'tree' ? pick(['PED GIRA DIYA!', 'PED KA KATAL!']) : pick(['KHAMBA GIRA!', 'BIJLI GAYI!']), 'bad');
          P.dmg = Math.min(1, P.dmg + impact / 120); return;
        }
        if (!post) {   // a wall: it cracks and spits chunks, you bounce back as hard as you hit it
          const nxn = cx / c, nzn = cz / c, hx = P.pos.x - nxn * (P.radius + (P.speed >= 0 ? P.halfF - P.radius : P.halfB - P.radius) * Math.max(0, head)), hz = P.pos.z - nzn * (P.radius + (P.speed >= 0 ? P.halfF - P.radius : P.halfB - P.radius) * Math.max(0, head));
          P.damage.hitWall(hx, P.pos.y + Math.min(2.2, 0.7 + (P.model.height || 1) * 0.45), hz, nxn, nzn, impact);
          P.speed *= -Math.min(0.45, 0.12 + impact * 0.012); P.shake = Math.max(P.shake, Math.min(1, impact / 28)); audio.thud(); ui.impact && ui.impact(impact > 18);
          P.dmg = Math.min(1, P.dmg + impact / 70);
          if (impact > 12) ui.flash(impact > 26 ? pick(['DHADAAM! DEEWAR TOD DI!', 'BULLDOZER BAN GAYA!']) : pick(['THOK DIYA!', 'DENT PAD GAYA!', 'NUKSAAN HO GAYA!']), 'bad');
          return;
        }
      }
      if (head > 0.8) {
        if (Math.abs(P.speed) > 14 && P.grounded && P.stats.kind === 'two') crash('DEEWAR SE PYAAR!');
        if (P.stats.kind === 'foot' && P.thrIn > 0 && P.speed > 0 && !P.crouch && !P.wasWet && tryClimb()) return;
        if (Math.abs(P.speed) > 3) { P.speed *= -0.25; P.shake = Math.max(P.shake, 0.25); } else P.speed *= 0.5;
      } else P.speed *= 1 - 2.5 * Math.max(0, head) * dt;   // glancing: slide along it
    }
  }
  // Fallback: if you hold the throttle and go nowhere for 2 seconds, hop to the nearest free spot.
  const lastPos = V();
  function unstick(dt, inp) {
    if (!P.grounded || P.crashed || P.grind || Math.abs(inp.throttle) < 0.3 || lastPos.distanceTo(P.pos) > 3) { P.stuckT = 0; P.stuckCheck = 0; lastPos.copy(P.pos); return; }
    P.stuckCheck = (P.stuckCheck || 0) + dt;
    if (P.stuckCheck < 0.5) return;
    const moved = Math.hypot(P.pos.x - lastPos.x, P.pos.z - lastPos.z); P.stuckCheck = 0; lastPos.copy(P.pos);
    P.stuckT = moved < 0.25 ? (P.stuckT || 0) + 0.5 : 0;
    if (P.stuckT < 2) return;
    P.stuckT = 0;
    for (let rr = 1; rr <= 8; rr += 1) for (let a = 0; a < 12; a++) {
      const th = a / 12 * Math.PI * 2 + P.heading, x = P.pos.x - Math.sin(th) * rr, z = P.pos.z - Math.cos(th) * rr;
      if (W.blocked(x, z, P.pos.y, P.radius + 0.3) || !fits(x, z, P.radius + 0.3)) continue;
      P.pos.x = x; P.pos.z = z; P.pos.y = W.heightAt(x, z, P.pos.y + 0.5); P.speed = 0; ui.flash('NIKAL GAYE!', 'info'); return;
    }
    respawn('WAPAS SAFE JAGAH');
  }
  // ---------------- flying ----------------
  // Helicopter: W/S fly forward and back, A/D turn, Jump climbs, Stunt drops. Planes: W/S open and close the throttle,
  // A/D bank and turn, Jump pulls up (once you're fast enough to take off), Stunt pushes the nose down.
  function flight(dt, inp) {
    const s = P.stats, heli = !!s.heli;
    const gh = W.heightAt(P.pos.x, P.pos.z, P.pos.y + 0.5), low = P.pos.y - gh < 0.15;
    const climb = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
    const boosting = inp.boost && (heli ? inp.throttle > 0 : P.thr > 0.6);
    if (heli) {
      const tgt = inp.throttle > 0 ? (boosting ? s.boost : s.max) * inp.throttle : inp.throttle * s.max * 0.35;
      P.speed = damp(P.speed, low && climb <= 0 ? 0 : tgt, 1.1, dt);
      P.vy = damp(P.vy, climb * 9, 3, dt);
      P.heading -= inp.steer * s.turn * dt;
      if (!(P.specialT > 0)) P.roll = damp(P.roll, -inp.steer * 0.25, 4, dt); P.pitch = damp(P.pitch, -P.speed / s.max * 0.28 + (inp.throttle < 0 ? 0.12 : 0), 3, dt);
    } else {
      P.thr = clamp(P.thr + inp.throttle * 0.45 * dt, 0, 1);
      const tgt = P.thr * (boosting ? s.boost : s.max);
      if (low && inp.throttle < 0 && P.speed < 0.6) { P.thr = 0; P.speed = Math.max(-7, P.speed - 5 * dt); }   // stopped on the ground: back up (pushback)
      else if (low && inp.throttle >= 0 && P.speed < 0) P.speed = Math.min(0, P.speed + 8 * dt);
      else {
        P.speed += clamp(tgt - P.speed, -s.accel * 0.6 * dt, s.accel * dt * (boosting ? 1.5 : 1));
        if (low && inp.throttle < 0) P.speed = Math.max(0, P.speed - 14 * dt);   // wheel brakes on the ground
      }
      const fly = P.speed > s.vrot;
      if (low) {
        const sp = Math.abs(P.speed), tiller = Math.abs(inp.steer) > 0.1 ? 0.35 : 0;   // the nose wheel turns you slowly even when stopped
        P.heading -= inp.steer * s.turn * 0.6 * Math.max(tiller, clamp(sp / 8, 0, 1)) * (P.speed < -0.1 ? -1 : 1) * dt;
        P.vy = fly && climb > 0 ? 3 : 0;
        if (P.speed > s.vrot * 0.85 && !fly && !(P.rotHint > 0)) { ui.flash(ui.isTouch ? 'UP DABAO, UDO!' : 'SPACE DABAO, UDO!', 'info'); P.rotHint = 4; }
      } else {
        if (P.speed < s.vstall) P.vy -= 9.8 * 0.7 * dt;                                  // too slow: it sinks
        else P.vy = damp(P.vy, climb * s.climb, 1.4, dt);
        P.heading -= inp.steer * s.turn * clamp(P.speed / s.vrot, 0.4, 1.2) * dt;
      }
      P.rotHint = (P.rotHint || 0) - dt;
      if (!(P.specialT > 0)) P.roll = damp(P.roll, low ? 0 : -inp.steer * 0.7, 3, dt);
      P.pitch = damp(P.pitch, low ? 0 : clamp(Math.atan2(P.vy, Math.max(P.speed, 5)), -0.45, 0.55), 3, dt);
    }
    // the trick button in the air: a full barrel roll (planes) or a pirouette (helicopter)
    if (P.specialT > 0) {
      const dur = heli ? 1.0 : 1.1, k = Math.min(dt, P.specialT) / dur;
      if (P.specialKind === 'spin') P.spin += TAU * k; else P.roll += TAU * k * (P.rollDir || 1);
      P.specialT -= dt;
      if (P.specialT <= 0) { P.roll -= nearestMul(P.roll, TAU); P.spin -= nearestMul(P.spin, TAU); P.airTricks = []; addTrick(P.specialKind, P.specialKind === 'spin' ? 'HELI PIROUETTE' : 'BARREL ROLL', heli ? 150 : 200); }
    }
    P.vHead = P.heading;
    // move: low down you still bump into things; high up you clear the rooftops
    fwd.set(-Math.sin(P.heading), 0, -Math.cos(P.heading));
    let nx = P.pos.x + fwd.x * P.speed * dt, nz = P.pos.z + fwd.z * P.speed * dt;
    const wr = W.wrap(nx, nz, 'air', P.radius);
    if (wr) { shiftCam(wr.x - nx, wr.z - nz); nx = wr.x; nz = wr.z; }
    if (P.pos.y - gh < 6) {
      const r = W.pushOut(nx, nz, P.pos.y, P.radius), hit = Math.hypot(r.x - nx, r.z - nz) > 0.05;
      if (hit && Math.abs(P.speed) > 12 && !low) crash('DHADAAM! PLANE THOK GAYA');
      else if (hit && low) { P.speed = damp(P.speed, 0, 6, dt); P.thr = Math.min(P.thr, 0.15); }   // nose against something on the ground: it stops, so you can turn or back away
      nx = r.x; nz = r.z;
    }
    P.pos.x = nx; P.pos.z = nz;
    P.pos.y = Math.min(450, P.pos.y + P.vy * dt);
    const g2 = W.heightAt(P.pos.x, P.pos.z, P.pos.y + 0.5);
    if (P.pos.y <= g2) {
      if (W.inWater(P.pos.x, P.pos.z) && !P.grounded && P.flyT > 2) { audio.splash(); ui.flash('SPLASHDOWN!', 'info'); }   // aircraft can land on water too
      const hard = P.vy < -9 || (!heli && Math.abs(P.roll) > 0.5);
      if (!P.grounded && P.flyT > 2) { if (hard) { P.speed *= 0.2; P.shake = 0.8; audio.thud(); ui.flash('CRASH LANDING!', 'bad'); } else { ui.flash(heli ? 'TOUCHDOWN!' : 'SAFE LANDING!', 'info'); addTrick('land', heli ? 'TOUCHDOWN' : 'SAFE LANDING', Math.round(80 + P.flyT * 5)); audio.thud(); } }
      P.pos.y = g2; P.vy = Math.max(0, P.vy); P.grounded = true; P.flyT = 0;
    } else { P.grounded = false; P.flyT += dt; if (P.flyT > 1 && !(P.tookOff)) { P.tookOff = true; ui.flash(heli ? 'UDAAN!' : 'TAKE OFF!', 'info'); } }
    if (P.grounded) P.tookOff = false;
  }
  function airControl(dt, inp) {
    const s = P.stats;
    // A jump is just a jump: steering turns you gently, forward or back only tilts the ride (no automatic flips).
    if (Math.abs(inp.steer) > 0.2) P.heading -= inp.steer * 1.4 * dt;
    autoSpin(dt); const combo = P.auto && P.auto.t > 0;
    if ((P.specialKind !== 'spin' || !(P.specialT > 0)) && !(combo && P.auto.spin)) P.spin = damp(P.spin, nearestMul(P.spin, Math.PI), 4, dt);
    const tilt = s.kind === 'jcb' ? 0 : -clamp(inp.pitch, -1, 1) * 0.42;
    if (P.specialKind !== 'backflip' && !(combo && P.auto.flip)) P.flip = damp(P.flip, nearestMul(P.flip, TAU) + tilt, 6, dt);
    if (P.specialT > 0) {
      const k = P.specialKind, dur = k === 'whip' ? 0.45 : k === 'roll' ? 0.7 : k === 'spin' || k === 'backflip' ? 0.8 : 0.9;
      if (k === 'backflip') P.flip = Math.min(TAU, P.flip + TAU / dur * dt);
      if (k === 'whip' && P.model.framePivot) P.whip += TAU / dur * dt;
      if (k === 'roll') P.roll += TAU / dur * dt;
      if (k === 'spin') P.spin += TAU * 1.0 / dur * dt * (P.steerLast >= 0 ? -1 : 1);
      P.specialT -= dt;
      if (P.specialT <= 0) { P.whip = 0; P.roll = nearestMul(P.roll, TAU); }
    } else if (!(combo && P.auto.roll)) P.roll = damp(P.roll, nearestMul(P.roll, TAU), 5, dt);
  }
  // ---- stunt combos: read short button sequences, then spin the ride through the move in the air ----
  function comboInput(inp, kind) {
    const list = STUNT_COMBOS[kind]; if (!list) return;
    const tok = [];
    if (inp.pressed.trick) tok.push('T'); if (inp.pressed.jump) tok.push('J');
    if (inp.stunt && !P.lastStunt) tok.push('S'); P.lastStunt = inp.stunt;
    const sx = inp.steer || 0, th = inp.throttle || 0, lx = P.lastSx || 0, lt = P.lastTh || 0;
    if (sx < -0.6 && lx > -0.3) tok.push('L'); if (sx > 0.6 && lx < 0.3) tok.push('R'); P.lastSx = sx;
    if (th > 0.6 && lt < 0.3) tok.push('U'); if (th < -0.6 && lt > -0.3) tok.push('D'); P.lastTh = th;
    if (inp.boost && !P.lastBoost) tok.push('B'); P.lastBoost = inp.boost;
    if (!tok.length) return;
    const now = performance.now() / 1000; P.seq = (P.seq || []).filter((e) => now - e.t < 1.4);
    for (const k of tok) {
      P.seq.push({ k, t: now });
      if (P.auto) continue;
      for (const c of list) {
        const n = c.seq.length; if (P.seq.length < n) continue;
        const tail = P.seq.slice(-n).map((e) => e.k);
        if (tail.every((k2, i) => k2 === c.seq[i])) {
          const air = !P.grounded || tail[0] === 'J';
          if (!air) continue;
          const fx = c.fx || {}, dur = 0.8;
          P.auto = { ...fx, t: dur, dur, name: c.name, pts: c.pts };
          if (P.grounded) { P.vy = Math.max(P.vy, fx.lift || 7); P.grounded = false; } else if (fx.lift) P.vy = Math.max(P.vy, fx.lift);
          if (fx.superman) { P.superT = 0.9; P.nohandT = 0.9; } if (fx.kick) P.kickT = 0.5;
          P.seq = []; ui.flash(c.name, 'info'); break;
        }
      }
    }
  }
  function autoSpin(dt) {   // turns the ride through a combo's spin, flip and roll while it's in the air
    const a = P.auto; if (!a || P.grounded || a.t <= 0) return;
    const k = Math.min(dt, a.t) / a.dur; a.t -= dt;
    if (a.spin) P.spin += a.spin * TAU * k; if (a.flip) P.flip += a.flip * TAU * k; if (a.roll) P.roll += a.roll * TAU * k;
  }
  P.autoSpin = autoSpin;
  function landTricks() {
    if (P.auto) { const a = P.auto; P.auto = null; if (a.t <= 0.05) addTrick('combo', a.name, a.pts); }
    const spins = Math.round(Math.abs(nearestMul(P.spin, Math.PI)) / Math.PI);
    const flips = Math.round(Math.abs(nearestMul(P.flip, TAU)) / TAU);
    const fRoll = Math.round(Math.abs(nearestMul(P.roll, TAU)) / TAU);
    const NAMES = { whip: 'TAILWHIP', nohand: 'NO HANDER', superman: 'SUPERMAN', salute: 'DHAK-DHAK SALUTE', roll: 'BARREL ROLL', spin: 'KHUDAI TORNADO' };
    if (spins) addTrick('spin', `${spins * 180}`, 60 * spins);
    if (flips) addTrick('flip', P.flip < 0 ? (flips > 1 ? `${flips}x FRONTFLIP` : 'FRONTFLIP') : (flips > 1 ? `${flips}x BACKFLIP` : 'BACKFLIP'), 180 * flips);
    for (const t of P.airTricks) if (t !== 'roll' || fRoll) addTrick(t, NAMES[t], t === 'roll' ? 200 : t === 'spin' ? 150 : 120);
    if (P.airT > 1.2 && !spins && !flips && !P.airTricks.length) addTrick('air', 'BIG AIR', Math.round(P.airT * 40));
    P.airTricks = [];
    // land facing the way you spun to
    const sp = nearestMul(P.spin, Math.PI);
    P.heading += sp; P.vHead = P.heading;
    if (Math.round(sp / Math.PI) % 2) P.speed = -P.speed * 0.8;
    P.spin = 0; P.flip = 0; P.roll = 0; P.whip = 0; P.specialT = 0; P.specialKind = null;
  }
  function land(gh) {
    const flipErr = Math.abs(P.flip - nearestMul(P.flip, TAU)), rollErr = Math.abs(P.roll - nearestMul(P.roll, TAU)), spinErr = Math.abs(P.spin - nearestMul(P.spin, Math.PI));
    const hard = P.vy < -26;
    P.pos.y = gh; P.grounded = true; P.groundVy = 0;
    if (P.stats.kind === 'foot' && P.vy < -30) { P.spin = P.flip = P.roll = P.whip = 0; P.airTricks = []; crash('PARACHUTE KHOLNA THA!'); }
    else if (flipErr > 0.75 || rollErr > 0.75 || spinErr > 0.9 || P.specialT > 0.15 || (hard && P.stats.kind === 'two')) { P.spin = P.flip = P.roll = P.whip = 0; P.airTricks = []; crash(); }
    else { landTricks(); if (P.vy < -10) { P.shake = 0.2; audio.thud(); } }
    P.vy = 0;
  }
  function finishStep(dt) {
    fwd.set(-Math.sin(P.heading), 0, -Math.cos(P.heading)); P.dir.copy(fwd);
    if (P.chainT > 0 && P.grounded) { P.chainT -= dt; if (P.chainT <= 0) breakChain(true); }
    if (P.grounded && !P.grind && !P.crashed) { P.safeT += dt; if (P.safeT > 1 && Math.abs(P.speed) < 25 && fits(P.pos.x, P.pos.z, P.radius + 0.5)) { P.safeT = 0; P.safe.copy(P.pos); P.safeHeading = P.heading; } }
  }

  // ---------------- visuals ----------------
  function visuals(dt, inp) {
    const m = P.model, s = P.stats;
    root.position.copy(P.pos); root.rotation.y = P.heading;
    airG.rotation.y = P.spin; airG.rotation.x = P.flip; if (!P.crashed) airG.rotation.z = P.roll;
    // wheelie pivots at the back wheel, stoppie at the front
    // engines: the nose lifts a little as you pull away or change gear and dips when you brake
    const two0 = s.kind === 'two';
    let liftT = 0;
    if (P.motor && P.grounded && !P.crashed) liftT = (inp.throttle > 0 && P.speed > 0 && P.speed < s.max * 0.7 ? 0.035 : inp.throttle < 0 && P.speed > 2 ? -0.03 : 0) + (P.shiftT > 0 ? (two0 ? 0.07 : 0.025) : 0);
    P.lift = damp(P.lift, liftT, 9, dt);
    const ptc = P.pitch + P.lift;
    const half = (m.length || 1.3) * 0.38, pv = ptc >= 0 ? half : -half;
    pitchG.position.z = pv; pitchIn.position.z = -pv; pitchG.rotation.x = ptc;
    // lean into turns on two wheels; two-wheel tilt on autos and cars
    const two = s.kind === 'two' || s.kind === 'boat';
    const leanT = two && P.grounded ? -P.steerLast * clamp(Math.abs(P.speed) / 12, 0, 1) * 0.35 * (Math.abs(inp.steer) > 0.1 ? 1 : 0) : 0;
    P.lean = damp(P.lean, leanT, 8, dt);
    const tw = (m.width || 1) * 0.5, side = P.tilt >= 0 ? tw : -tw;
    tiltG.position.x = two ? 0 : side; tiltIn.position.x = two ? 0 : -side; tiltG.rotation.z = two ? P.lean : P.tilt;
    if (m.framePivot) m.framePivot.rotation.y = P.whip;
    P.barA = damp(P.barA, clamp(inp.steer, -1, 1) * -0.35, 10, dt);
    if (m.frontPivot) m.frontPivot.rotation.y = P.barA;
    // wheels roll about their axle, front wheels steer (steer first, then roll, so they don't wobble)
    for (const w of m.wheels) { w.rotation.order = 'YXZ'; w.rotation.x -= P.speed / (w.userData.r || 0.3) * dt; if (w.userData.front !== undefined) w.rotation.y = w.userData.front ? -P.wheelA : 0; }
    // pedals turn while you pedal and stop when you coast
    if (m.crank) { if (inp.throttle > 0 && P.grounded && P.speed > -0.2) P.crankA -= Math.max(2.5, P.speed / 0.34 / 2.4) * dt; m.crank.rotation.x = P.crankA; }
    if (m.steerWheel) m.steerWheel.spin.rotation.z = -P.wheelA * 2.6;
    if (m.rotor) { P.rotorW = damp(P.rotorW || 0, P.grounded && Math.abs(P.speed) < 0.5 && !inp.up ? 8 : 34, 1.5, dt); m.rotor.rotation.y += P.rotorW * dt; m.tailRotor.rotation.x += P.rotorW * 1.6 * dt; }
    if (P.flame) {
      const on = !!(inp.boost && inp.throttle > 0 && Math.abs(P.speed) > s.max * 0.8 && !P.crashed);
      P.flame.visible = on; if (on) P.flame.scale.set(1, 1, rand(0.75, 1.35));
    }
    if (m.loader) m.loader.rotation.x = damp(m.loader.rotation.x, P.digT > 0.5 ? 0.5 : inp.stunt ? -0.6 : 0, 6, dt);
    if (m.boom) m.boom.rotation.x = Math.sin(performance.now() * 0.0015) * 0.1 + (P.digT > 0 ? -0.4 : 0);
    // on foot: legs stride, arms swing, a little bounce; faster means a run
    if (m.pose && m.pose.walk) {
      const p = m.pose, sc = (CHARACTERS[P.charId] || {}).scale || 1, sp = Math.abs(P.speed), amp = clamp(sp / 4, 0, 1.4), run = clamp((sp - 4.5) / 3.5, 0, 1);
      P.walkPh = (P.walkPh || 0) + sp * dt * (2.6 - run * 0.6) * Math.sign(P.speed || 1);
      const ph = P.walkPh, stride = 0.28 + run * 0.12, lift = 0.1 + run * 0.12;
      if (P.grounded) {
        p.footL.set(-0.1, 0.05 + Math.max(0, Math.sin(ph)) * lift * amp, -Math.cos(ph) * stride * amp).multiplyScalar(sc);
        p.footR.set(0.1, 0.05 + Math.max(0, -Math.sin(ph)) * lift * amp, Math.cos(ph) * stride * amp).multiplyScalar(sc);
      } else { p.footL.set(-0.1, 0.3, 0.1).multiplyScalar(sc); p.footR.set(0.1, 0.25, -0.15).multiplyScalar(sc); }
      p.handL.set(-0.27, 0.52 + run * 0.12, Math.cos(ph) * (0.2 + run * 0.15) * amp).multiplyScalar(sc);
      p.handR.set(0.27, 0.52 + run * 0.12, -Math.cos(ph) * (0.2 + run * 0.15) * amp).multiplyScalar(sc);
      p.hip.set(0, 0.86 - Math.abs(Math.sin(ph)) * 0.035 * amp - run * 0.03, 0).multiplyScalar(sc);
      p.lean = 0.03 + run * 0.18;
      if (P.climb) {   // hand over hand up the wall, feet pushing
        const cp = (P.climbPh = (P.climbPh || 0) + dt * (Math.abs(P.thrIn) > 0.1 ? 7 : 0)), a = Math.sin(cp);
        p.handL.set(-0.22, 1.3 + a * 0.18, -0.32).multiplyScalar(sc); p.handR.set(0.22, 1.3 - a * 0.18, -0.32).multiplyScalar(sc);
        p.footL.set(-0.12, 0.25 - a * 0.15, -0.22).multiplyScalar(sc); p.footR.set(0.12, 0.25 + a * 0.15, -0.22).multiplyScalar(sc);
        p.hip.set(0, 0.86, 0.05).multiplyScalar(sc); p.lean = -0.12;
      } else if (P.crouch) {   // low and sneaky
        p.hip.y = (0.5 - Math.abs(Math.sin(ph)) * 0.02 * amp) * sc; p.lean = 0.42;
        p.handL.set(-0.3, 0.42, -0.12 + Math.cos(ph) * 0.1 * amp).multiplyScalar(sc); p.handR.set(0.3, 0.42, -0.12 - Math.cos(ph) * 0.1 * amp).multiplyScalar(sc);
        p.footL.z *= 0.6; p.footR.z *= 0.6; p.footL.x = -0.17 * sc; p.footR.x = 0.17 * sc;
      }
    }
    // rider animation
    const A = P.anim;
    A.crankA = m.crank ? P.crankA : undefined; A.wheel = m.steerWheel ? -P.wheelA * 2.6 : 0;
    A.tuck = damp(A.tuck || 0, P.motor || m.crank ? (inp.throttle > 0 ? 1 : inp.throttle < 0 && P.speed > 1 ? -1 : 0) : 0, 5, dt);
    A.shift = damp(A.shift || 0, P.shiftT > 0 && two0 ? 1 : 0, 20, dt);
    if (P.shiftPuff) {   // a little smoke puff from the exhaust on each gear change
      P.shiftPuff = false; const a = aura[auraI++ % aura.length]; a.t = 0.45; a.sp.visible = true;
      a.sp.position.copy(m.exhaust).applyMatrix4(m.group.matrixWorld); a.sp.material.color.setHex(0x9aa0b4);
    }
    A.punch = damp(A.punch, P.punchT > 0 ? 1 : 0, 18, dt); A.kick = damp(A.kick, P.kickT > 0 ? 1 : 0, 16, dt);
    A.nohand = damp(A.nohand, P.nohandT > 0 ? 1 : 0, 12, dt); A.superman = damp(A.superman, P.superT > 0 ? 1 : 0, 10, dt);
    P.rig.update(A);
    auraT -= dt;
    P.dmg = Math.max(0, (P.dmg || 0) - dt * 0.015);
    if (P.dmg > 0.45 && s.kind !== 'foot' && (P.dmgPuff -= dt) <= 0) {   // a battered ride smokes from the bonnet until it heals
      P.dmgPuff = 0.22 - P.dmg * 0.12; const a = aura[auraI++ % aura.length]; a.t = 0.6; a.sp.visible = true;
      a.sp.position.set(0, (m.height || 1) * 0.9, -(P.halfF || 1) * 0.6).applyMatrix4(m.group.matrixWorld); a.sp.material.color.setHex(0x7c7c88);
    }
    if (inp.boost && inp.throttle > 0 && s.kind !== 'foot' && Math.abs(P.speed) > s.max * 0.9 && auraT <= 0) {
      auraT = 0.05; const a = aura[auraI++ % aura.length]; a.t = 0.45; a.sp.visible = true;
      if (m.exhaust) a.sp.position.copy(m.exhaust).applyMatrix4(m.group.matrixWorld).addScaledVector(P.dir, -0.6).add(V(rand(-0.15, 0.15), rand(-0.1, 0.15), rand(-0.15, 0.15)));
      else a.sp.position.copy(P.pos).addScaledVector(P.dir, -(m.length || 1.3) * 0.6).add(V(rand(-0.3, 0.3), (m.height || 1) * 0.6, rand(-0.3, 0.3)));
      a.sp.material.color.setHex(pick([0xff7ad9, 0x7ae0ff, 0xffe07a]));
    }
    for (const a of aura) { if (a.t <= 0) continue; a.t -= dt; a.sp.material.opacity = Math.max(0, a.t / 0.45) * 0.55; a.sp.scale.setScalar(1 + (0.45 - a.t) * 4); if (a.t <= 0) a.sp.visible = false; }
    if (s.kind === 'boat') {
      const t = performance.now() * 0.001;
      const wet = W.inWater(P.pos.x, P.pos.z);
      if (P.grounded && wet) { root.position.y += Math.sin(t * 2.3) * 0.05 * (m.big ? 0.5 : 1) + 0.02; tiltG.rotation.z += Math.sin(t * 1.7) * 0.03 * (m.big ? 0.3 : 1); }
      if (P.grounded && !wet && Math.abs(P.speed) > 3 && !P.wasDry) ui.flash(pick(['SADAK PE NAAV!', 'JUGAAD JAHAAZ!', 'ROAD PE BOAT!']), 'info');
      P.wasDry = P.grounded && !wet;
      foamT -= dt;
      if (P.grounded && wet && Math.abs(P.speed) > 3 && foamT <= 0) {
        foamT = 0.035; const f = foam[foamI++ % foam.length]; f.t = 0.9; f.sp.visible = true;
        f.sp.position.copy(P.pos).addScaledVector(P.dir, -(m.length || 2.4) * 0.5).add(V(rand(-0.35, 0.35), 0.2, rand(-0.35, 0.35)));
        f.big = (0.6 + Math.abs(P.speed) / s.max * 0.9) * (m.big ? 3 : (m.length || 2.5) > 6 ? 1.8 : 1);
        if (m.big || (m.length || 2.5) > 6) f.sp.position.add(V(rand(-1, 1) * (m.width || 1) * 0.4, 0, 0));
      }
    }
    else if (s.kind !== 'air' && P.grounded && P.pos.y < 0.6 && W.inWater(P.pos.x, P.pos.z)) {
      const t = performance.now() * 0.001;
      if (s.kind === 'foot') root.position.y -= 1.05;   // swimming: head and shoulders above the water
      else { root.position.y += 0.12 + Math.sin(t * 3.1) * 0.06; tiltG.rotation.z += Math.sin(t * 2.2) * 0.04; }
      foamT -= dt;
      if (Math.abs(P.speed) > 2 && foamT <= 0) {
        foamT = 0.045; const f = foam[foamI++ % foam.length]; f.t = 0.8; f.sp.visible = true;
        f.sp.position.copy(P.pos).addScaledVector(P.dir, -(m.length || 1.6) * 0.5).add(V(rand(-0.3, 0.3), 0.15, rand(-0.3, 0.3)));
        f.big = 0.5 + Math.abs(P.speed) / s.max * 0.8;
      }
    }
    for (const f of foam) { if (f.t <= 0) continue; f.t -= dt; f.sp.material.opacity = Math.max(0, f.t / 0.9) * 0.7; f.sp.scale.setScalar(f.big * (0.6 + (0.9 - f.t) * 2.2)); if (f.t <= 0) f.sp.visible = false; }
    const gh = W.heightAt(P.pos.x, P.pos.z, P.pos.y + 0.2);
    shadow.position.set(P.pos.x, gh + 0.06, P.pos.z); shadow.rotation.y = P.heading; shadow.material.opacity = 0.35 * clamp(1 - (P.pos.y - gh) / 10, 0.2, 1);
  }

  // ---------------- camera ----------------
  const cam = { yawOff: 0, pitchOff: 0, dist: 1, init: false, pos: V(), look: V() };
  function shiftCam(dx, dz) { cam.pos.x += dx; cam.pos.z += dz; cam.look.x += dx; cam.look.z += dz; }
  function camera(camObj, dt, inp) {
    const m = P.model, h = (m.height || 1) * (P.crouch ? 0.6 : 1), big = Math.max(1, (m.length || 1.3) / 2);
    if (Math.abs(inp.lookX) > 0) { cam.yawOff -= inp.lookX * 0.006; cam.lookIdle = 0; } else { cam.lookIdle = (cam.lookIdle || 0) + dt; if (cam.lookIdle > 1.2) cam.yawOff = damp(cam.yawOff, 0, 2, dt); }
    if (Math.abs(inp.lookY) > 0) cam.pitchOff = clamp(cam.pitchOff + inp.lookY * 0.004, -0.3, 0.6);
    cam.dist = clamp(cam.dist * (1 + (inp.zoom || 0) * 0.001), 0.6, 2.2);
    const yaw = P.heading + cam.yawOff + (P.grounded ? 0 : 0) , d = (4.6 + big * 1.8 + Math.abs(P.speed) * 0.06) * cam.dist, up = (1.8 + h * 0.9 + cam.pitchOff * 5) * cam.dist;
    const tgt = V(P.pos.x + Math.sin(yaw) * d, P.pos.y + up, P.pos.z + Math.cos(yaw) * d);
    // keep the camera out of the ground and buildings a little
    const gh = W.heightAt(tgt.x, tgt.z, tgt.y); if (tgt.y < gh + 1.2) tgt.y = gh + 1.2;
    const look = V(P.pos.x, P.pos.y + h * 0.8 + 0.4, P.pos.z).addScaledVector(P.dir, 2 + Math.abs(P.speed) * 0.05);
    if (!cam.init) { cam.pos.copy(tgt); cam.look.copy(look); cam.init = true; }
    cam.pos.x = damp(cam.pos.x, tgt.x, 7, dt); cam.pos.z = damp(cam.pos.z, tgt.z, 7, dt); cam.pos.y = damp(cam.pos.y, tgt.y, 5, dt);
    cam.look.lerp(look, 1 - Math.exp(-12 * dt));
    camObj.position.copy(cam.pos);
    if (P.shake > 0) { P.shake -= dt; camObj.position.add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(P.shake * 0.5)); }
    camObj.lookAt(cam.look);
    const fov = 62 + clamp((Math.abs(P.speed) - 14) * 0.5, 0, 12);
    if (Math.abs(camObj.fov - fov) > 0.2) { camObj.fov = damp(camObj.fov, fov, 3, dt); camObj.updateProjectionMatrix(); }
  }

  let acc = 0;
  // Phone "point to go": push the stick the way you want to ride, relative to the screen. The ride turns to face it.
  // The reference direction is locked when the thumb lands, so the ride settles on that heading instead of circling.
  function pointControl(inp, dt) {
    const pt = inp.point; if (!pt) return inp;
    if (P.stats.kind === 'air') return { ...inp, steer: clamp(pt.x * 1.3, -1, 1), throttle: pt.mag < 0.2 ? 0 : clamp(-pt.y * 1.3, -1, 1), boost: pt.mag > 0.97 && -pt.y > 0.7, pitch: 0 };   // flying: stick up/down is the throttle
    if (inp.pointStart || P.pointRef === undefined) { P.pointRef = P.heading + cam.yawOff; P.pointAng = undefined; }
    if (pt.mag < 0.2) return { ...inp, steer: 0, throttle: 0 };
    const off = Math.atan2(pt.x, -pt.y);   // 0 = up the screen, +90 degrees = right
    // swing the thumb to a new direction and it's read against what the screen shows now
    if (P.pointAng === undefined) P.pointAng = off;
    else if (Math.abs(angleDiff(off, P.pointAng)) > 0.6) { P.pointRef = P.heading + cam.yawOff; P.pointAng = off; }
    if (!P.grounded && !P.grind) return { ...inp, steer: clamp(pt.x * 1.3, -1, 1), pitch: clamp(-pt.y * 1.3, -1, 1), throttle: 0 };
    // pulling the stick back (towards you): brake, then reverse straight back. Left or right steers the tail.
    if (Math.abs(off) > 2.45) { P.pointRef = P.heading + cam.yawOff; P.pointAng = off; return { ...inp, steer: clamp(pt.x * 1.2, -1, 1), throttle: -clamp(pt.mag * 1.25, 0, 1), boost: false, pitch: 0 }; }
    if (Math.abs(off) < 0.4) P.pointRef += angleDiff(P.heading, P.pointRef) * Math.min(1, dt * 1.5);   // pushing ahead: follow the camera
    const want = P.pointRef - off, diff = angleDiff(want, P.heading);
    const behind = Math.abs(diff) > 2.4 && Math.abs(off) < 2.0;
    return { ...inp, steer: clamp(-diff * 2.4, -1, 1), throttle: behind && P.speed > 7 ? -1 : clamp(pt.mag * 1.25, 0, 1), boost: pt.mag > 0.97 && !behind, pitch: 0 };
  }
  P.update = (dt, rawInp, camObj) => {
    const inp = pointControl(rawInp, dt);
    if (!P.enabled) { visuals(dt, inp); camera(camObj, dt, inp); return; }
    unstick(dt, inp);
    acc += Math.min(dt, 0.1);
    let first = true;
    while (acc >= 1 / 120) { step(1 / 120, first ? inp : { ...inp, pressed: {} }); first = false; acc -= 1 / 120; }
    visuals(dt, inp); camera(camObj, dt, inp);
    ui.setSpeed(Math.abs(P.speed) * 3.6, P.chainT > 0 ? P.chain.length : 0, P.chainT / 2.5, P.motor ? (P.speed < -0.5 ? 'R' : Math.abs(P.speed) < 0.5 ? 'N' : String(P.gear)) : '');
  };
  P.setRide = setRide; P.spawn = spawn; P.respawn = respawn; P.crash = crash; P.root = root; P.cam = cam;
  return P;
}

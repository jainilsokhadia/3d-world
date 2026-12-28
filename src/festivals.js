// Festivals: Holi colours, a Ganpati procession, Uttarayan kites and Diwali lights. Auto picks one by date, or choose in Settings.
import * as THREE from 'three';
import { V, rand, pick, clamp, box, cyl, ball, bakeColored, glow } from './core.js';

export const FESTIVALS = ['auto', 'none', 'holi', 'ganpati', 'uttarayan', 'diwali'];
export const FEST_NAMES = { auto: 'Auto (by date)', none: 'None', holi: 'Holi', ganpati: 'Ganpati', uttarayan: 'Uttarayan', diwali: 'Diwali' };
// Approximate dates (month is 1-12). Festivals follow the lunar calendar, so these are close, not exact.
const DATES = {
  2026: { holi: [3, 3, 5], ganpati: [9, 14, 24], diwali: [11, 7, 10] },
  2027: { holi: [3, 21, 23], ganpati: [9, 4, 14], diwali: [10, 28, 31] },
  2028: { holi: [3, 10, 12], ganpati: [8, 22, 31], diwali: [10, 16, 19] },
};
export function festivalByDate(d) {
  const m = d.getMonth() + 1, day = d.getDate(), y = DATES[d.getFullYear()];
  if (m === 1 && day >= 13 && day <= 15) return 'uttarayan';
  if (y) for (const [k, [mm, a, b]] of Object.entries(y)) if (m === mm && day >= a && day <= b) return k;
  return 'none';
}

export function createFestivals(scene, W, ui, audio, player, crowd, kites) {
  const F = { mode: 'auto', current: 'none' };
  const COLS = [0xff3d7f, 0xffd23f, 0x2ec4ff, 0x7ed957, 0x9b5de5, 0xff9933];

  // shared burst particles: colour powder for Holi, fireworks for Diwali
  const N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  pts.frustumCulled = false; scene.add(pts);
  let pi = 0; const c3 = new THREE.Color();
  function burst(at, color, n, speed, up, size = 0.9, drag = 1.5) {
    pts.material.size = size;
    c3.setHex(color);
    for (let k = 0; k < n; k++) { const i = pi++ % N, th = Math.random() * Math.PI * 2, ph = Math.acos(rand(-1, 1)), s = rand(0.4, 1) * speed;
      pos.set([at.x, at.y, at.z], i * 3); vel.set([Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * up + rand(0, 2), Math.sin(ph) * Math.sin(th) * s], i * 3); col.set([c3.r, c3.g, c3.b], i * 3); life[i] = rand(0.9, 1.6); }
    F.drag = drag;
  }
  function stepParticles(dt) {
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
      life[i] -= dt; vel[i * 3 + 1] -= (F.current === 'diwali' ? 6 : 9) * dt;
      for (let k = 0; k < 3; k++) { vel[i * 3 + k] *= 1 - (F.drag || 1.5) * dt; pos[i * 3 + k] += vel[i * 3 + k] * dt; }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }

  // ---------- Ganpati procession: a decorated float with dhol players and dancers ----------
  const proc = new THREE.Group(); proc.visible = false; scene.add(proc);
  {
    const fl = new THREE.Group();
    fl.add(box(3, 1.0, 6, 0xff8a1a, 0, 0.8, 0)); fl.add(box(3.1, 0.25, 6.1, 0xffd23f, 0, 1.35, 0, false));
    for (const [x, z] of [[-1.3, -2.6], [1.3, -2.6], [-1.3, 2.6], [1.3, 2.6]]) fl.add(cyl(0.08, 0.08, 3, 0xffd23f, x, 2.8, z, 6, false));
    fl.add(box(3.2, 0.3, 6.2, 0xff3d7f, 0, 4.4, 0));                    // canopy
    for (let i = 0; i < 12; i++) fl.add(ball(0.18, i % 2 ? 0xff9933 : 0xffd23f, -1.5 + (i % 6) * 0.6, 4.1, i < 6 ? -3.05 : 3.05, false));   // marigold garlands
    fl.add(cyl(1.0, 1.2, 0.6, 0xffd23f, 0, 1.75, 0));                    // a draped, flower-covered shrine (kept abstract)
    fl.add(ball(1.0, 0xff6a2a, 0, 2.9, 0)); fl.add(box(2.2, 0.2, 2.2, 0xff9933, 0, 2.05, 0, false));
    for (const [x, z] of [[-1, -1.8], [1, -1.8], [-1, 1.8], [1, 1.8]]) fl.add(cyl(0.45, 0.45, 0.3, 0x23202e, x * 1.3, 0.45, z * 1.4, 10).rotateZ(Math.PI / 2));
    proc.add(bakeColored(fl));
  }
  const walkers = [];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), drum = i < 5;
    g.add(box(0.2, 0.86, 0.22, 0xfff3e0, -0.13, 0.43, 0)); g.add(box(0.2, 0.86, 0.22, 0xfff3e0, 0.13, 0.43, 0));
    g.add(box(0.5, 0.62, 0.3, drum ? 0xffffff : pick([0xff9933, 0xff3d7f, 0xffd23f, 0x7ed957]), 0, 1.18, 0));
    g.add(ball(0.16, pick([0xc68642, 0x8d5524, 0xe0ac69]), 0, 1.68, 0)); g.add(box(0.36, 0.08, 0.36, 0xff9933, 0, 1.84, 0, false));   // saffron cap
    if (drum) g.add(cyl(0.3, 0.3, 0.6, 0xc0392b, 0, 1.0, -0.3, 12).rotateZ(Math.PI / 2));
    const m = bakeColored(g), h = new THREE.Group(); h.add(m); proc.add(h);
    walkers.push({ h, drum, off: V(i < 5 ? -2 + i : rand(-3, 3), 0, i < 5 ? -6 : rand(4, 12)), ph: rand(0, 6) });
  }
  const route = [[-150 + 6, -150 + 6], [150 - 6, -150 + 6], [150 - 6, 150 - 6], [-150 + 6, 150 - 6]].map(([x, z]) => V(x, 0, z));
  const pr = { i: 0, pos: route[0].clone(), head: 0, chant: 3, drum: 0 };

  // ---------- Diwali: diyas along the streets and fireworks ----------
  const DIYA = Math.min(600, W.lamps.spots.length * 4);
  const diyas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 4), glow(0xffb02e), DIYA);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < DIYA; i++) { const s = W.lamps.spots[i % W.lamps.spots.length]; diyas.setMatrixAt(i, m4.makeTranslation(s.x + rand(-6, 6), 0.2, s.z + rand(-6, 6))); }
  diyas.visible = false; diyas.frustumCulled = false; scene.add(diyas);
  // rangoli: colourful circles near the start spots
  const rangoli = new THREE.Group(); rangoli.visible = false; scene.add(rangoli);
  for (const sp of Object.values(W.spawns)) for (let r = 0; r < 4; r++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6 + r * 0.6, 1.1 + r * 0.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLS[(r + 2) % COLS.length], depthWrite: false }));
    ring.position.set(sp.pos.x + 6, 0.08 + r * 0.001, sp.pos.z + 6); rangoli.add(ring);
  }

  // Holi colours for the crowd's clothes
  let tinted = false;
  function setCurrent(f) {
    if (f === F.current) return;
    F.current = f;
    proc.visible = f === 'ganpati'; diyas.visible = f === 'diwali'; rangoli.visible = f === 'diwali';
    if (f === 'holi' && !tinted) { crowd.tint(COLS); tinted = true; } else if (f !== 'holi' && tinted) { crowd.untint(); tinted = false; }
    kites.festival(f === 'uttarayan');
    ui.setFestival(f);
    if (f !== 'none') ui.flash({ holi: 'HOLI HAI!', ganpati: 'GANPATI UTSAV!', uttarayan: 'UTTARAYAN! KAI PO CHE!', diwali: 'HAPPY DIWALI!' }[f], 'info');
  }
  let t = 0, holiT = 0, fwT = 0, kiteT = 5;
  F.update = (dt, env) => {
    t += dt;
    setCurrent(F.mode === 'auto' ? festivalByDate(new Date()) : F.mode);
    const f = F.current;
    if (f === 'holi') {
      holiT -= dt;
      if (holiT <= 0) { holiT = rand(0.6, 1.4); const p = pick(crowd.peds.filter((q) => !q.off && q.pos.distanceTo(player.pos) < 40)); if (p) { burst(p.pos.clone().add(V(0, 1.5, 0)), pick(COLS), 70, 6, 0.6, 0.8); if (Math.random() < 0.25) ui.say(pick(['Holi hai!', 'Bura na mano, Holi hai!', 'Rang barse!', 'Gulaal lagao!']), p.pos, 'talk'); } }
    }
    if (f === 'diwali') {
      fwT -= dt;
      if (fwT <= 0) { fwT = env.dark > 0.4 ? rand(0.4, 1.0) : rand(1.5, 3); const at = player.pos.clone().add(V(rand(-80, 80), rand(35, 70), rand(-80, 80))); burst(at, pick([0xffd23f, 0xff3d7f, 0x7ed957, 0x2ec4ff, 0xffffff]), 110, 16, 1, 1.5, 0.9); if (player.pos.distanceTo(at) < 120) audio.pop(); }
    }
    if (f === 'uttarayan') {
      kiteT -= dt;
      if (kiteT <= 0) { kiteT = rand(5, 9); const z = W.zoneAt(player.pos.x, player.pos.z); if (z && z.name === 'amdavad') ui.say(pick(['Kai po che!', 'Lapet! Lapet!', 'Patang kaat di!', 'Dheel de, dheel!']), player.pos.clone().add(V(rand(-15, 15), 6, rand(-15, 15))), 'talk'); }
    }
    if (f === 'ganpati') {
      // the procession walks a loop around the central district
      const tgt = route[(pr.i + 1) % 4], dx = tgt.x - pr.pos.x, dz = tgt.z - pr.pos.z, d = Math.hypot(dx, dz);
      if (d < 1) pr.i = (pr.i + 1) % 4; else { pr.pos.x += dx / d * 1.3 * dt; pr.pos.z += dz / d * 1.3 * dt; pr.head = Math.atan2(-dx, -dz); }
      proc.position.copy(pr.pos); proc.rotation.y = pr.head;
      walkers.forEach((w) => { w.h.position.copy(w.off); w.h.position.y = Math.abs(Math.sin(t * (w.drum ? 6 : 4) + w.ph)) * 0.3; w.h.rotation.y = w.drum ? 0 : Math.sin(t * 2 + w.ph) * 0.8; });
      const dp = pr.pos.distanceTo(player.pos);
      pr.chant -= dt; if (pr.chant <= 0 && dp < 60) { pr.chant = rand(3, 5); ui.say(pick(['Ganpati Bappa Morya!', 'Mangal Murti Morya!', 'Dhol baja!', 'Naacho!']), pr.pos.clone().add(V(rand(-2, 2), 2, rand(-2, 2))), 'talk'); }
      pr.drum -= dt; if (pr.drum <= 0 && dp < 50) { pr.drum = 0.45; audio.dhol(); }
      // riding into the procession just stops you; nobody gets knocked here
      if (dp < 9 && player.enabled) { const n = V(player.pos.x - pr.pos.x, 0, player.pos.z - pr.pos.z).normalize(); player.pos.addScaledVector(n, 0.3); if (Math.abs(player.speed) > 3) { player.speed *= 0.3; ui.say('Bhai, julus hai, aaram se!', pr.pos.clone().add(V(0, 2, 0)), 'talk'); } }
    }
    pts.visible = f === 'holi' || f === 'diwali';
    if (pts.visible) stepParticles(dt);
  };
  // Holi: a hit leaves a cloud of colour
  F.onHit = (at) => { if (F.current === 'holi') burst(at.clone().add(V(0, 1.2, 0)), pick(COLS), 120, 8, 0.7, 1.0); };
  F.procession = pr; F.setMode = (m) => { F.mode = m; };
  return F;
}

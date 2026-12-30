// The south side: twelve new districts in two rows below the old city. Each one is an original take on a kind
// of Indian place: an Amdavad pol, a haveli bazaar with a step tank, a Goan quarter, a chawl colony, an art deco
// drive, glass towers under a metro line, river ghats, a kite ground, a Mughal-style garden, a Kerala backwater,
// a hill-station mall road and an old mill compound turned skate park.
import * as THREE from 'three';
import { V, rand, randi, pick, toon, box, cyl, ball, mesh, limb, canvasTex, gradientMap } from './core.js';

export function buildExpansion(h) {
  const { W, scene, district, house, solid, post, loop, tree, ramp, deck, rail, poster, signBoard, signAt, person, waterMat, segPlane, tileUV, ARCH, treeSpots, T, IN } = h;

  // a grid of blocks with buildings, lanes, trees and walkers, leaving out whatever `skip` wants open
  function blocks(g, cx, cz, { step = 50, size = 38, hMin = 7, hMax = 16, skip = () => false, split = 0.5, style = null, walkers = 2, trees = 0.5 } = {}) {
    const n = Math.floor((IN * 2) / step), off = ((n - 1) * step) / 2;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const bx = cx - off + a * step, bz = cz - off + b * step;
      if (skip(bx - cx, bz - cz)) continue;
      const I = size / 2;
      solid(bx - I, bx + I, bz - I, bz + I);
      const r = Math.random(), lots = r < split * 0.6 ? [[-I, I, -I, I]] : r < split ? [[-I, 0, -I, I], [0, I, -I, I]] : [[-I, 0, -I, 0], [0, I, -I, 0], [-I, 0, 0, I], [0, I, 0, I]];
      for (const [x0, x1, z0, z1] of lots) house(g, bx + (x0 + x1) / 2, bz + (z0 + z1) / 2, x1 - x0 - 1.2, z1 - z0 - 1.2, rand(hMin, hMax), undefined, true, style);
      if (Math.random() < 0.5) poster(g, bx + rand(-6, 6), rand(2.6, 4), bz - I - 0.06, Math.PI, 4, 3);
      if (Math.random() < trees) for (const t of [-I * 0.6, I * 0.6]) tree(bx + t, bz + I + 2.5);
      loop(bx - I - 2.2, bz - I - 2.2, bx + I + 2.2, bz + I + 2.2, walkers);
    }
  }
  const water = (g, x0, z0, x1, z1, color = 0x5ec8e8) => {
    const w = x1 - x0, d = z1 - z0, m = new THREE.Mesh(tileUV(segPlane(w, d), w, d, 20).rotateX(-Math.PI / 2), waterMat(color));
    m.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2); scene.add(m); W.water.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 }); return m;
  };
  const stone = (g, w, hh, d, color, x, y, z) => { g.add(box(w, hh, d, color, x, y + hh / 2, z)); };
  const crowd = (g, x0, z0, x1, z1, n, rot = null) => { for (let k = 0; k < n; k++) person(g, rand(x0, x1), rand(z0, z1), rot == null ? rand(0, 6.28) : rot + rand(-0.6, 0.6)); };
  const hill = (g, x, z, half, hh, color = 0x6fb24a, snow = false) => {   // a green hill you can ride up (same shape as the pyramids)
    const m = new THREE.Mesh(new THREE.ConeGeometry(half * Math.SQRT2, hh, 4, 1).rotateY(Math.PI / 4), toon(color)); m.position.set(x, hh / 2, z); g.add(m);
    if (snow) { const s = new THREE.Mesh(new THREE.ConeGeometry(half * Math.SQRT2 * 0.3, hh * 0.3, 4, 1).rotateY(Math.PI / 4), toon(0xffffff)); s.position.set(x, hh * 0.85 + 0.05, z); g.add(s); }
    W.pyrs.push({ x, z, half, h: hh });
  };
  const pine = (g, x, z, s = 1) => { g.add(cyl(0.2 * s, 0.25 * s, 2 * s, 0x6b4a36, x, s, z, 6, false)); for (let k = 0; k < 3; k++) g.add(mesh(new THREE.ConeGeometry((1.8 - k * 0.45) * s, 2.2 * s, 8), 0x2f7d4a).translateX(x).translateY((2.2 + k * 1.3) * s).translateZ(z)); post(x, z, 0.4 * s, 6 * s); };
  const cypress = (g, x, z) => { g.add(mesh(new THREE.ConeGeometry(0.9, 6.5, 8).translate(0, 3.6, 0), 0x2f7d4a).translateX(x).translateZ(z)); post(x, z, 0.5, 6); };
  const lamp = (g, x, z) => { g.add(cyl(0.08, 0.1, 3.4, 0x2a2540, x, 1.7, z, 6, false)); g.add(ball(0.28, 0xfff1c0, x, 3.5, z, false)); post(x, z, 0.2, 3.5); };
  const bench = (g, x, z, rot) => { const b = box(2, 0.12, 0.6, 0x9a6a3e, x, 0.5, z, false); b.rotation.y = rot; g.add(b); };
  const flags = (g, ax, az, bx, bz, y) => {   // a string of festival bunting
    g.add(limb(V(ax, y, az), V(bx, y, bz), 0.02, toon(0x3b3550), false));
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.2);
    for (let k = 1; k < n; k++) { const t = k / n, f = mesh(new THREE.ConeGeometry(0.35, 0.6, 3).rotateX(Math.PI), pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957, 0xff9933, 0x9b5de5]), { outline: false }); f.position.set(ax + (bx - ax) * t, y - 0.35, az + (bz - az) * t); g.add(f); }
  };
  W.kiteZones = [];

  // ================= row j = -2 =================
  // Pol Gali: carved wooden pol houses packed along lanes, a gated entrance and a chabutro bird feeder in the chowk
  district('polgali', -2, -2, 0xe2d2bc, (g, cx, cz) => {
    blocks(g, cx, cz, { step: 38, size: 30, hMin: 7, hMax: 11, split: 0.2, skip: (x, z) => Math.abs(x) < 24 && Math.abs(z) < 44, walkers: 3 });
    // chabutro: a tall carved column with a little house on top for the birds
    g.add(box(6, 0.8, 6, 0xd8c3a5, cx, 0.4, cz)); g.add(cyl(0.5, 0.6, 6, 0x2f9e6b, cx, 3.8, cz, 8));
    g.add(box(3.2, 0.25, 3.2, 0xf4ece2, cx, 6.9, cz, false)); g.add(box(2.2, 1.6, 2.2, 0x2f9e6b, cx, 7.8, cz)); ARCH.hip(g, cx, cz, 2.2, 2.2, 8.6, 1.4, ARCH.tileTex());
    for (let k = 0; k < 8; k++) g.add(ball(0.18, pick([0x9aa3ad, 0xffffff, 0x6b6b80]), cx + rand(-2.6, 2.6), 0.95, cz + rand(-2.6, 2.6), false));   // pigeons
    solid(cx - 3, cx + 3, cz - 3, cz + 3);
    // the pol gate on the south side, with a little guard room over the arch
    const gz = cz + 34;
    for (const s of [-1, 1]) { stone(g, 4, 9, 4, 0xc9a57a, cx + s * 6, 0, gz); solid(cx + s * 6 - 2, cx + s * 6 + 2, gz - 2, gz + 2); }
    g.add(box(16, 3, 4, 0xc9a57a, cx, 10.5, gz)); g.add(box(10, 2.6, 3.4, 0x6b3f22, cx, 13.3, gz)); ARCH.gable(g, cx, gz, 11, 4, 14.6, 2, ARCH.tileTex());
    signAt(g, 'Khadia ni Pol', cx, 8.2, gz + 2.06, 0, 6, 1.4, { bg: '#7a2e12', fg: '#ffd23f', style: 'hi' });
    flags(g, cx - 24, cz - 24, cx + 24, cz - 24, 6); flags(g, cx - 24, cz + 24, cx + 24, cz + 24, 6);
    crowd(g, cx - 14, cz - 14, cx + 14, cz + 14, 6);
    loop(cx - 22, cz - 22, cx + 22, cz + 22, 4);
    W.spawns.polgali = { name: 'Pol Gali chabutro', pos: V(cx, 0, cz + 22), heading: 0 };
  }, 'Pol Gali');

  // Sona Bazaar: golden havelis with jharokhas round a stepped tank
  district('sonabazaar', -1, -2, 0xe8c993, (g, cx, cz) => {
    blocks(g, cx, cz, { step: 58, size: 44, hMin: 9, hMax: 15, split: 0.6, skip: (x, z) => Math.abs(x) < 50 && Math.abs(z) < 50, walkers: 2, trees: 0.2 });
    // step tank: water in the middle, stone steps rising round it
    water(g, cx - 10, cz - 10, cx + 10, cz + 10, 0x3fa7a0);
    for (let k = 0; k < 4; k++) {
      const r = 10 + k * 3 + 1.5, top = 0.8 + k * 0.8, col = k % 2 ? 0xd9a35a : 0xe8c07e;
      deck(g, cx, cz - r, r + 1.5, 1.5, top, col); deck(g, cx, cz + r, r + 1.5, 1.5, top, col);
      deck(g, cx - r, cz, 1.5, r - 1.5, top, col); deck(g, cx + r, cz, 1.5, r - 1.5, top, col);
    }
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ARCH.chhatri(g, cx + a * 22, 3.2, cz + b * 22, 1.4, 0xe2b46a);
    ramp(g, cx, cz + 34, 0, -1, 8, 6, 3.2, 0xd9a35a);   // ride up onto the tank rim
    for (let k = 0; k < 6; k++) { const x = cx - 40 + k * 16; g.add(box(4, 2.4, 3, pick([0xff9933, 0xd9332b, 0x2f9bd6]), x, 1.2, cz + 44)); post(x, cz + 44, 2, 2.4); person(g, x, cz + 42, Math.PI); }   // bazaar stalls
    signBoard(g, cx + 30, cz + 40, 0, 'SONA BAZAAR', 'Havelis, jharokhas and a step tank');
    loop(cx - 34, cz - 34, cx + 34, cz + 34, 4);
    W.spawns.sonabazaar = { name: 'Sona Bazaar step tank', pos: V(cx, 0, cz + 40), heading: 0 };
  }, 'Sona Bazaar');

  // Rang Mohalla: a Goan quarter of bright villas, white trim and balcaos, round a white church on a stepped plaza
  district('rangmohalla', 0, -2, 0xe9dcc0, (g, cx, cz) => {
    blocks(g, cx, cz, { step: 46, size: 34, hMin: 4, hMax: 9, split: 0.3, skip: (x, z) => Math.abs(x) < 40 && z < 30 && z > -60, walkers: 3, trees: 0.8 });
    const chz = cz - 30;
    deck(g, cx, chz + 14, 22, 6, 0.6, 0xf4f1ea); deck(g, cx, chz + 12, 18, 6, 1.2, 0xf4f1ea); deck(g, cx, chz + 4, 14, 8, 1.8, 0xf4f1ea);
    stone(g, 18, 14, 22, 0xffffff, cx, 1.8, chz - 12); solid(cx - 9, cx + 9, chz - 23, chz - 1);
    for (const s of [-1, 1]) { stone(g, 5, 22, 5, 0xffffff, cx + s * 9.5, 1.8, chz - 2); ARCH.hip(g, cx + s * 9.5, chz - 2, 4, 4, 23.8, 3, toon(0xd9d4cc)); solid(cx + s * 9.5 - 2.5, cx + s * 9.5 + 2.5, chz - 4.5, chz + 0.5); }
    const s = new THREE.Shape(); s.moveTo(-7, 0); s.lineTo(7, 0); s.lineTo(0, 6); s.closePath();
    const pg = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false }); const pm = new THREE.Mesh(pg, toon(0xffffff)); pm.position.set(cx, 15.8, chz - 1.2); g.add(pm);
    g.add(box(0.4, 2.6, 0.4, 0xffd23f, cx, 23, chz - 1, false)); g.add(box(1.6, 0.4, 0.4, 0xffd23f, cx, 23.4, chz - 1, false));
    g.add(box(3, 5, 0.3, 0x6b3f22, cx, 4.3, chz - 0.9, false)); g.add(ball(1.4, 0x9fd0ea, cx, 11, chz - 0.9, false));
    for (let k = 0; k < 10; k++) { const x = cx + rand(-36, 36), z = cz + rand(10, 28); if (Math.abs(x - cx) > 6) bench(g, x, z, rand(0, 3)); }
    for (let k = -3; k <= 3; k++) lamp(g, cx + k * 10, cz + 30);
    flags(g, cx - 36, cz + 32, cx + 36, cz + 32, 5.5);
    crowd(g, cx - 20, chz + 22, cx + 20, chz + 40, 8);
    loop(cx - 38, chz + 20, cx + 38, cz + 34, 5);
    W.spawns.rangmohalla = { name: 'Rang Mohalla church square', pos: V(cx, 0, cz + 40), heading: 0 };
  }, 'Rang Mohalla');

  // Chawl Nagar: long chawls with open corridors and laundry round a courtyard with a festival pandal
  district('chawlnagar', 1, -2, 0xd8cdb8, (g, cx, cz) => {
    const rows = [-100, -60, 60, 100];
    for (const z of rows) for (const x of [-90, -30, 30, 90]) { house(g, cx + x, cz + z, 50, 14, rand(8, 13), undefined, true, 'chawl'); solid(cx + x - 25, cx + x + 25, cz + z - 7, cz + z + 7); loop(cx + x - 27, cz + z - 10, cx + x + 27, cz + z + 10, 2); }
    // the pandal: a bright canopy on poles with a stage
    const pw = 36, pd = 24;
    for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) g.add(cyl(0.25, 0.25, 7, 0xffd23f, cx + a * pw / 2, 3.5, cz + b * pd / 2, 8));
    const can = new THREE.Mesh(new THREE.ConeGeometry(pw * 0.75, 4, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, pd / pw), new THREE.MeshToonMaterial({ map: canvasTex(128, 32, (x) => { for (let k = 0; k < 8; k++) { x.fillStyle = ['#ff4f6d', '#ffd23f', '#ff9933', '#2ec4ff'][k % 4]; x.fillRect(k * 16, 0, 16, 32); } }, true), gradientMap, side: THREE.DoubleSide }));
    can.position.set(cx, 9, cz); g.add(can);
    deck(g, cx, cz - 6, 8, 3, 1.2, 0xc0392b);
    for (const a of [-1, 1]) flags(g, cx - 60, cz + a * 30, cx + 60, cz + a * 30, 7);
    for (let k = 0; k < 4; k++) { const x = cx + rand(-30, 30), z = cz + rand(-26, 26); g.add(box(1.2, 0.8, 1.2, 0x9a6a3e, x, 0.4, z, false)); }   // carrom tables
    crowd(g, cx - 14, cz - 2, cx + 14, cz + 10, 14, Math.PI);
    loop(cx - 40, cz - 30, cx + 40, cz + 30, 5);
    W.spawns.chawlnagar = { name: 'Chawl Nagar pandal', pos: V(cx, 0, cz + 40), heading: 0 };
  }, 'Chawl Nagar');

  // Deco Drive: art deco blocks with rounded corners along a palm boulevard, and a round picture house
  district('decodrive', 2, -2, 0xe8e0d0, (g, cx, cz) => {
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      const x = cx + side * 70, z = cz - 100 + k * 50; house(g, x, z, 34, 36, rand(14, 22), undefined, true, 'deco'); solid(x - 17, x + 17, z - 18, z + 18); loop(x - 20, z - 21, x + 20, z + 21, 2);
      treeSpots.palm.push({ x: cx + side * 30, z: z + 12, post: post(cx + side * 30, z + 12, 0.45, 6) });
    }
    g.add(box(40, 0.12, 280, 0xd9d1c4, cx, 0.06, cz, false));   // the promenade down the middle
    for (let k = -6; k <= 6; k++) { lamp(g, cx - 8, cz + k * 20); bench(g, cx + 8, cz + k * 20, 0); }
    // round picture house
    const tx = cx, tz = cz - 130 + 18;
    g.add(cyl(9, 9, 12, 0xf7c9b0, tx, 6, tz, 24)); for (let f = 1; f < 4; f++) g.add(cyl(9.3, 9.3, 0.3, 0xffffff, tx, f * 3, tz, 24, false));
    g.add(box(1, 10, 6, 0xffffff, tx, 17, tz)); signAt(g, 'Sitara Talkies', tx, 13.5, tz + 9.2, 0, 10, 2.2, { bg: '#2a4b63', fg: '#ffd23f', style: 'en' });
    solid(tx - 9, tx + 9, tz - 9, tz + 9);
    ramp(g, cx, cz + 60, 0, -1, 10, 8, 2, 0xf7c9b0); ramp(g, cx, cz - 40, 0, 1, 10, 8, 2, 0xbfe3d6);
    loop(cx - 16, cz - 120, cx + 16, cz + 120, 6);
    W.spawns.decodrive = { name: 'Deco Drive promenade', pos: V(cx, 0, cz + 100), heading: 0 };
  }, 'Deco Drive');

  // Cyber Towers: glass towers round a plaza, with a raised metro line you can ride along
  district('cyber', 3, -2, 0xd4d8de, (g, cx, cz) => {
    for (const [x, z] of [[-90, -90], [-30, -100], [40, -95], [100, -80], [-95, 0], [100, 10], [-90, 90], [-20, 100], [50, 95], [105, 95]]) {
      const w = rand(22, 30), d = rand(22, 30); house(g, cx + x, cz + z, w, d, rand(16, 34), undefined, true, pick(['glass', 'glass', 'modern'])); solid(cx + x - w / 2 - 0.6, cx + x + w / 2 + 0.6, cz + z - d / 2 - 0.6, cz + z + d / 2 + 0.6); loop(cx + x - w / 2 - 3, cz + z - d / 2 - 3, cx + x + w / 2 + 3, cz + z + d / 2 + 3, 2);
    }
    g.add(box(110, 0.12, 80, 0xe8eef5, cx, 0.06, cz, false));   // plaza
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.9, 10, 32), toon(0xff5fa2)); ring.position.set(cx, 7.5, cz); g.add(ring); post(cx, cz, 1.2, 14);
    for (let k = 0; k < 6; k++) g.add(box(10, 0.5, 2, 0x9fd0ea, cx - 30 + k * 12, 0.25, cz + 30, false));   // water strips
    // metro viaduct: a deck 8 m up running east-west, ramps at both ends
    const vz = cz - 40, H = 8;
    for (let x = -110; x <= 110; x += 22) { g.add(cyl(1, 1.2, H, 0xbfc4d6, cx + x, H / 2, vz, 10)); post(cx + x, vz, 1.3); }
    deck(g, cx, vz, 120, 4, H, 0xd9dde3);
    for (const sx of [-1, 1]) ramp(g, cx + sx * (120 + 20), vz, -sx, 0, 40, 8, H, 0xbfc4d6);
    for (let x = -100; x <= 100; x += 50) g.add(box(18, 3.2, 3.2, 0xffffff, cx + x, H + 1.7, vz - 2.4, false));   // a parked metro train along one track
    crowd(g, cx - 40, cz - 20, cx + 40, cz + 20, 10);
    loop(cx - 50, cz - 30, cx + 50, cz + 34, 6);
    W.spawns.cyber = { name: 'Cyber Towers plaza', pos: V(cx, 0, cz + 20), heading: 0 };
  }, 'Cyber Towers');

  // ================= row j = -3 =================
  // Ghat Kinara: a big lake with stone ghats stepping down to it, small temples with tall spires, and boats
  district('ghats', -2, -3, 0xd7c9ae, (g, cx, cz) => {
    const LZ0 = cz - 125, LZ1 = cz - 10;
    water(g, cx - IN, LZ0, cx + IN, LZ1, 0x4aa8c8);
    for (let k = 0; k < 5; k++) { const top = 0.6 + k * 0.6; deck(g, cx, LZ1 + 1.5 + k * 3, IN, 1.5, top, k % 2 ? 0xd9b98a : 0xe6cfa6); }   // the ghat steps
    ramp(g, cx, LZ1 + 21, 0, -1, 12, 24, 3, 0xd9b98a); ramp(g, cx - 60, LZ1 + 21, 0, -1, 12, 16, 3, 0xd9b98a); ramp(g, cx + 60, LZ1 + 21, 0, -1, 12, 16, 3, 0xd9b98a);   // ways down to the water
    const spire = (x, z, s) => {   // a shikhara: square sanctum and a tall ribbed spire
      stone(g, 6 * s, 5 * s, 6 * s, 0xf0e2c8, x, 0, z); solid(x - 3 * s, x + 3 * s, z - 3 * s, z + 3 * s);
      for (let k = 0; k < 6; k++) g.add(mesh(new THREE.CylinderGeometry((2.6 - k * 0.4) * s, (2.9 - k * 0.4) * s, 1.6 * s, 8), 0xe8a95a).translateX(x).translateY((5.8 + k * 1.5) * s).translateZ(z));
      g.add(ball(0.6 * s, 0xffd23f, x, 15 * s, z)); g.add(limb(V(x, 15 * s, z), V(x, 18 * s, z), 0.05, toon(0x6b3f22), false));
      const fl = mesh(new THREE.PlaneGeometry(1.4, 0.9), 0xff9933, { outline: false }); fl.position.set(x + 0.7, 17.5 * s, z); g.add(fl);
    };
    for (const k of [-90, -30, 30, 90]) spire(cx + k, LZ1 + 22, k % 60 ? 1 : 1.3);
    for (let k = -4; k <= 4; k++) { const x = cx + k * 26; g.add(cyl(1.6, 1.6, 0.2, 0xff4f6d, x, 3.2, LZ1 + 6, 10, false)); g.add(cyl(0.05, 0.05, 2.6, 0xffffff, x, 1.9, LZ1 + 6, 5, false)); }   // ghat umbrellas
    blocks(g, cx, cz, { step: 46, size: 34, hMin: 7, hMax: 13, split: 0.4, skip: (x, z) => z < 55, walkers: 2, style: null });
    for (let k = 0; k < 6; k++) { const x = cx + rand(-110, 110), z = rand(LZ0 + 10, LZ1 - 10); const hull = box(6, 0.8, 1.8, pick([0x9a3b2b, 0x2f7d5b, 0x3a5fa8]), x, 0.4, z); g.add(hull); }
    crowd(g, cx - 110, LZ1 + 2, cx + 110, LZ1 + 14, 16, Math.PI);
    loop(cx - 120, LZ1 + 4, cx + 120, LZ1 + 30, 6);
    W.boatSpots.ghats = { name: 'Ghat Kinara lake', pos: V(cx, 0, (LZ0 + LZ1) / 2), heading: Math.PI / 2 };
    W.spawns.ghats = { name: 'Ghat Kinara', pos: V(cx, 0, LZ1 + 42), heading: 0 };
  }, 'Ghat Kinara');

  // Patang Maidan: the kite ground. Rooftops and an open ground packed with people flying kites, kite stalls
  district('patang', -1, -3, 0xb9d87a, (g, cx, cz) => {
    // terraces round the ground: flat roofs crowded with kite flyers
    const terr = [];
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      const x = cx - 100 + k * 50, z = cz + side * 108, w = 34, d = 22, hh = rand(6, 10);
      house(g, x, z, w, d, hh, undefined, false, pick(['classic', 'chawl', 'pol'])); solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
      terr.push([x, z, w, d, hh]);
    }
    g.add(box(200, 0.1, 150, 0xa8cf68, cx, 0.05, cz, false));
    for (let k = 0; k < 8; k++) {   // kite stalls: frames hung with kites and spools of manja
      const x = cx - 90 + k * 26, z = cz + 70;
      g.add(box(5, 0.2, 3, 0x9a6a3e, x, 2.6, z, false)); for (const s of [-1, 1]) g.add(cyl(0.08, 0.08, 2.6, 0x6b4a36, x + s * 2.4, 1.3, z, 5, false));
      for (let q = 0; q < 6; q++) { const kt = mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateZ(Math.PI / 4), pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957, 0x9b5de5, 0xff9933, 0xffffff]), { outline: false }); kt.position.set(x - 2 + q * 0.8, 2, z - 1.55); kt.rotation.y = Math.PI; g.add(kt); }
      g.add(cyl(0.3, 0.3, 0.5, 0xd9332b, x, 0.95, z, 10, false)); person(g, x, z + 1.6, 0); post(x, z, 2.6, 2.8);
    }
    signBoard(g, cx, cz + 84, Math.PI, 'PATANG MAIDAN', 'Fly a kite: KAI PO CHE!');
    // the flyers: people on the ground and up on the terraces, each with a kite up in the sky
    const flyers = [];
    for (let k = 0; k < 46; k++) { const x = cx + rand(-90, 90), z = cz + rand(-60, 55); person(g, x, z, Math.PI); flyers.push(V(x, 1.7, z)); }
    for (const [x, z, w, d, hh] of terr) for (let k = 0; k < 4; k++) { const px = x + rand(-w / 2 + 2, w / 2 - 2), pz = z + rand(-d / 2 + 2, d / 2 - 2); const p = person(g, px, pz, Math.PI); p.position.y = hh + 0.6; flyers.push(V(px, hh + 2.3, pz)); }
    W.kiteZones.push({ name: 'Patang Maidan', cx, cz, r: 150, flyers });
    loop(cx - 95, cz - 65, cx + 95, cz + 60, 8);
    W.spawns.patang = { name: 'Patang Maidan (kite ground)', pos: V(cx, 0, cz + 50), heading: Math.PI };
  }, 'Patang Maidan');

  // Shahi Bagh: a walled garden split into four by water channels, with a white domed pavilion in the middle
  district('shahibagh', 0, -3, 0x8fcf62, (g, cx, cz) => {
    const R = 110;
    for (const [x0, x1, z0, z1] of [[-R, R, -R - 2, -R + 2], [-R, R, R - 2, R + 2], [-R - 2, -R + 2, -R, R], [R - 2, R + 2, -R, R]]) { if (z0 > 0 && Math.abs(x0) < 20) continue; g.add(box(x1 - x0, 4, z1 - z0, 0xd9654b, cx + (x0 + x1) / 2, 2, cz + (z0 + z1) / 2)); }
    for (const s of [-1, 1]) { solid(cx - R - 2, cx + R + 2, cz + s * R - 2, cz + s * R + 2); }
    solid(cx - R - 2, cx - R + 2, cz - R, cz + R); solid(cx + R - 2, cx + R + 2, cz - R, cz + R);
    // gateway on the south wall
    for (const s of [-1, 1]) stone(g, 5, 12, 5, 0xd9654b, cx + s * 9, 0, cz + R);
    g.add(box(23, 4, 5, 0xd9654b, cx, 14, cz + R)); for (const s of [-1, 1]) ARCH.chhatri(g, cx + s * 9, 16, cz + R, 1.1, 0xf4ece2);
    // the channels and fountains
    water(g, cx - 2, cz - R + 6, cx + 2, cz - 22, 0x5ec8e8); water(g, cx - 2, cz + 22, cx + 2, cz + R - 6, 0x5ec8e8);
    water(g, cx - R + 6, cz - 2, cx - 22, cz + 2, 0x5ec8e8); water(g, cx + 22, cz - 2, cx + R - 6, cz + 2, 0x5ec8e8);
    for (let k = -3; k <= 3; k++) if (k) { g.add(cyl(0.25, 0.3, 1.2, 0xffffff, cx, 0.6, cz + k * 26, 8, false)); g.add(cyl(0.25, 0.3, 1.2, 0xffffff, cx + k * 26, 0.6, cz, 8, false)); }
    for (let k = -4; k <= 4; k++) if (Math.abs(k) > 0) for (const s of [-1, 1]) { cypress(g, cx + s * 6, cz + k * 22); cypress(g, cx + k * 22, cz + s * 6); }
    // the pavilion: octagonal base, onion dome, four corner kiosks
    deck(g, cx, cz, 18, 18, 1.5, 0xf4f1ea);
    g.add(cyl(11, 11, 11, 0xffffff, cx, 7, cz, 8)); solid(cx - 11, cx + 11, cz - 11, cz + 11);
    g.add(cyl(11.6, 11.6, 0.6, 0xe8e2d6, cx, 12.6, cz, 8, false));
    const dm = mesh(new THREE.SphereGeometry(8, 20, 14).scale(1, 1.15, 1), 0xffffff); dm.position.set(cx, 18, cz); g.add(dm);
    g.add(mesh(new THREE.ConeGeometry(1.6, 4, 12), 0xffffff).translateX(cx).translateY(27).translateZ(cz)); g.add(cyl(0.12, 0.12, 3, 0xd9a85c, cx, 30, cz, 6, false));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ARCH.chhatri(g, cx + a * 13, 1.5, cz + b * 13, 1.6, 0xffffff);
    for (let k = 0; k < 12; k++) bench(g, cx + rand(-90, 90), cz + rand(-90, 90), rand(0, 3));
    crowd(g, cx - 60, cz + 30, cx + 60, cz + 90, 12);
    loop(cx - 30, cz - 30, cx + 30, cz + 30, 6); loop(cx - 95, cz - 95, cx + 95, cz + 95, 4);
    W.spawns.shahibagh = { name: 'Shahi Bagh gateway', pos: V(cx, 0, cz + R + 18), heading: 0 };
  }, 'Shahi Bagh');

  // Kerala Kinara: a backwater canal with houseboats, Kerala homes under big tiled roofs, coconut palms everywhere
  district('kerala', 1, -3, 0x9fd27a, (g, cx, cz) => {
    const CZ0 = cz - 22, CZ1 = cz + 22;
    water(g, cx - IN, CZ0, cx + IN, CZ1, 0x3f9f86);
    for (let k = 0; k < 5; k++) {   // houseboats: a long hull with a woven barrel roof
      const x = cx - 100 + k * 50, z = cz + rand(-10, 10);
      g.add(box(18, 1.4, 4.6, 0x6b3f22, x, 0.8, z));
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 13, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshToonMaterial({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#d9b46a'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#a5843e'; c.lineWidth = 2; for (let q = 0; q < 64; q += 6) { c.beginPath(); c.moveTo(q, 0); c.lineTo(q + 6, 64); c.stroke(); } }, true), gradientMap, side: THREE.DoubleSide }));
      roof.rotation.y = Math.PI / 2; roof.position.set(x, 1.6, z); g.add(roof);
    }
    deck(g, cx + 40, cz, 3, 26, 1.2, 0x9a6a3e, 1, 0);   // footbridge across the canal
    for (const side of [-1, 1]) for (let k = 0; k < 7; k++) {
      const x = cx - 105 + k * 35, z = cz + side * rand(55, 75), w = rand(12, 16), d = rand(10, 13);
      house(g, x, z, w, d, 6, undefined, true, 'kerala'); solid(x - w / 2 - 1.2, x + w / 2 + 1.2, z - d / 2 - 1.2, z + d / 2 + 1.2);
      for (let q = 0; q < 3; q++) treeSpots.palm.push({ x: x + rand(-14, 14), z: z + side * rand(12, 24), post: null });
    }
    for (let k = 0; k < 30; k++) { const x = cx + rand(-IN, IN), z = cz + (Math.random() < 0.5 ? -1 : 1) * rand(26, 40); treeSpots.palm.push({ x, z, post: post(x, z, 0.45, 6) }); }
    for (const side of [-1, 1]) loop(cx - 120, cz + side * 30, cx + 120, cz + side * 46, 4);
    W.boatSpots.kerala = { name: 'Kerala backwater', pos: V(cx - 60, 0, cz), heading: -Math.PI / 2 };
    W.spawns.kerala = { name: 'Kerala Kinara', pos: V(cx, 0, cz + 34), heading: 0 };
  }, 'Kerala Kinara');

  // Pahadi Mall Road: a hill-station street of cottages, a church spire and a clock tower, with hills behind
  district('pahadi', 2, -3, 0xa9cf86, (g, cx, cz) => {
    for (const [x, z, half, hh] of [[-80, -90, 42, 26], [0, -105, 34, 20], [80, -90, 40, 30]]) hill(g, cx + x, cz + z, half, hh, 0x5f9f48, hh > 25);
    for (const side of [-1, 1]) for (let k = 0; k < 7; k++) {
      const x = cx - 105 + k * 35, z = cz + 10 + side * 26, w = rand(12, 18), d = rand(10, 14);
      house(g, x, z, w, d, rand(5, 11), undefined, true, 'cottage'); solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    }
    g.add(box(240, 0.12, 22, 0xc9c2b8, cx, 0.06, cz + 10, false));   // mall road: no cars, just walkers
    for (let k = -5; k <= 5; k++) lamp(g, cx + k * 22, cz + 18);
    // clock tower
    const tx = cx - 20, tz = cz + 60; stone(g, 6, 18, 6, 0xd9cdb8, tx, 0, tz); solid(tx - 3, tx + 3, tz - 3, tz + 3);
    const face = new THREE.Mesh(new THREE.CircleGeometry(2, 24), new THREE.MeshToonMaterial({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.strokeStyle = '#1b1530'; c.lineWidth = 3; for (let q = 0; q < 12; q++) { const a = q / 12 * 6.28; c.beginPath(); c.moveTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); c.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); c.stroke(); } c.beginPath(); c.moveTo(32, 32); c.lineTo(32, 12); c.moveTo(32, 32); c.lineTo(46, 36); c.stroke(); }), gradientMap }));
    face.position.set(tx, 14, tz + 3.05); g.add(face);
    ARCH.hip(g, tx, tz, 6, 6, 18, 5, toon(0x2f7d5b));
    // church with a spire
    const chx = cx + 60, chz = cz + 70;
    house(g, chx, chz, 14, 24, 9, 0xf1e6d2, true, 'cottage'); solid(chx - 7, chx + 7, chz - 12, chz + 12);
    stone(g, 5, 16, 5, 0xf1e6d2, chx, 0, chz - 14); g.add(mesh(new THREE.ConeGeometry(3.4, 10, 4).rotateY(Math.PI / 4), 0x3a5fa8).translateX(chx).translateY(21).translateZ(chz - 14)); solid(chx - 2.5, chx + 2.5, chz - 16.5, chz - 11.5);
    for (let k = 0; k < 40; k++) { const x = cx + rand(-IN, IN), z = cz + rand(-120, -40); if (!W.pyrAt(x, z, 2)) pine(g, x, z, rand(0.9, 1.4)); }
    for (let k = 0; k < 16; k++) pine(g, cx + rand(-IN, IN), cz + rand(90, 125), rand(0.8, 1.2));
    crowd(g, cx - 100, cz + 4, cx + 100, cz + 16, 18);
    loop(cx - 115, cz + 2, cx + 115, cz + 18, 8);
    W.spawns.pahadi = { name: 'Pahadi Mall Road', pos: V(cx, 0, cz + 10), heading: -Math.PI / 2 };
  }, 'Pahadi Mall Road');

  // Mill Compound: old textile mill sheds with sawtooth roofs and tall chimneys, now cafes and a big skate park
  district('mill', 3, -3, 0xcab9a2, (g, cx, cz) => {
    const brick = 0xa5523a;
    for (const [x, z, w, d] of [[-80, -80, 60, 34], [-80, 80, 60, 34], [80, -85, 50, 30]]) {
      stone(g, w, 7, d, brick, cx + x, 0, cz + z); solid(cx + x - w / 2, cx + x + w / 2, cz + z - d / 2, cz + z + d / 2);
      for (let k = 0; k < w / 6; k++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(6, 0); s.lineTo(6, 3); s.closePath(); const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); const m = new THREE.Mesh(geo, toon(k % 2 ? 0x9aa3ad : 0x8e96a0)); m.position.set(cx + x - w / 2 + k * 6, 7, cz + z - d / 2); g.add(m); }
      g.add(box(w * 0.6, 2.4, 0.2, 0x2a4b63, cx + x, 2.4, cz + z + d / 2 + 0.11, false));
    }
    for (const [x, z, hh] of [[-40, -110, 34], [-120, 30, 28], [110, -40, 40]]) { g.add(cyl(2, 3, hh, brick, cx + x, hh / 2, cz + z, 12)); g.add(cyl(2.3, 2.3, 1, 0x3a2a22, cx + x, hh, cz + z, 12, false)); post(cx + x, cz + z, 3.2); }
    signAt(g, 'Mill Compound', cx - 80, 5, cz - 62.9, 0, 12, 2, { bg: '#1b1530', fg: '#ff9933', style: 'en' });
    // the skate park: bowls made of ramps, a funbox, ledges and rails
    const sx = cx + 40, sz = cz + 40;
    g.add(box(110, 0.12, 100, 0xc8ccd6, sx, 0.06, sz, false));
    ramp(g, sx - 48, sz, 1, 0, 8, 30, 3.5, 0x5bc0eb); ramp(g, sx + 48, sz, -1, 0, 8, 30, 3.5, 0x5bc0eb);   // quarter pipes facing each other
    ramp(g, sx, sz - 42, 0, 1, 8, 40, 3, 0xff5fa2); ramp(g, sx, sz + 42, 0, -1, 8, 40, 3, 0xff5fa2);
    deck(g, sx, sz, 5, 4, 1.2, 0x9b5de5); ramp(g, sx - 9, sz, -1, 0, 8, 8, 1.2, 0xffd23f); ramp(g, sx + 9, sz, 1, 0, 8, 8, 1.2, 0xffd23f);
    for (const k of [-20, 20]) { deck(g, sx + k, sz - 20, 6, 1, 0.6, 0x9aa3ad); rail(g, sx + k - 6, sz + 22, sx + k + 6, sz + 22, 0.8); }
    ramp(g, sx - 25, sz + 20, 0, -1, 6, 6, 1.8, 0x7ed957); ramp(g, sx + 25, sz - 30, 0, 1, 6, 6, 2.2, 0x7ed957);
    for (let k = 0; k < 6; k++) { const x = cx - 110 + k * 12, z = cz + 20; g.add(cyl(0.9, 0.9, 0.08, 0xffffff, x, 1, z, 10, false)); g.add(cyl(0.08, 0.08, 1, 0x2a2540, x, 0.5, z, 5, false)); post(x, z, 0.9, 1); }   // cafe tables
    crowd(g, sx - 50, sz + 52, sx + 50, sz + 58, 14, Math.PI);
    loop(sx - 55, sz - 50, sx + 55, sz + 50, 4);
    W.spawns.mill = { name: 'Mill Compound skate park', pos: V(sx, 0, sz + 30), heading: 0 };
  }, 'Mill Compound');
}

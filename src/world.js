// The map: nine districts inspired by Indian places, joined by a road grid.
// Every landmark here is an original low-poly take, not a copy of the real building.
import * as THREE from 'three';
import { V, rand, randi, pick, clamp, hex, INK, toon, glow, lineMat, texMat, canvasTex, mesh, box, cyl, ball, limb,
  outlineThin, outlineMid, outlineThick, bakeWorld, gradientMap, groundDetail, asphaltTex, waterNormal, tileUV } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const T = 300;                 // district size
export const ROADS = [-450, -150, 150, 450];
export const ROAD_W = 18;
export const LIM = 470;

export const POSTER_LINES = [
  'JUGAAD\nZINDABAD', 'CHILL\nMAAR', 'KYA SCENE\nHAI BHAI?', 'EK NUMBER\nSTUNT!', 'PURA SYSTEM\nHILA DIYA', 'TENSION\nNAHI LENE KA',
  'AUKAAT MEIN\nREH', 'OVERACTING\nKE PAISE KAAT', 'BHAI KYA KAR\nRAHA HAI TU?', 'SAB MOH MAYA\nHAI', 'HORN\nOK PLEASE',
  'MOYE\nMOYE', 'PAISA HI\nPAISA HOGA', 'SASTA\nNASHA', 'KHATARNAK\nRIDER', 'CHAI PE\nCHARCHA', 'BAS KAR\nPAGLE', 'JALWA HAI\nHAMARA',
];

export function buildWorld(scene, { shadows = true } = {}) {
  const W = { solids: [], boxes: [], ramps: [], rails: [], posts: [], water: [], pyrs: [], loops: [], spawns: {}, boatSpots: {}, zones: [], anim: [] };

  // ---------- helpers ----------
  const pyrH = (p, x, z) => { const m = Math.max(Math.abs(x - p.x), Math.abs(z - p.z)); return m >= p.half ? -1 : p.h * (1 - m / p.half); };
  W.pyrAt = (x, z, pad = 0) => W.pyrs.some((p) => Math.abs(x - p.x) < p.half + pad && Math.abs(z - p.z) < p.half + pad);
  const solid = (minX, maxX, minZ, maxZ) => W.solids.push({ minX, maxX, minZ, maxZ });
  const post = (x, z, r = 0.4, top = 99) => W.posts.push({ x, z, r, top });
  const loop = (minX, minZ, maxX, maxZ, w = 1) => W.loops.push({ corners: [V(minX, 0, minZ), V(maxX, 0, minZ), V(maxX, 0, maxZ), V(minX, 0, maxZ)], w });
  const edges = (g, geo, obj) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lineMat()); l.position.copy(obj.position); l.rotation.copy(obj.rotation); g.add(l); };

  // ramp rising along (dx,dz), centred at (cx,cz)
  function ramp(g, cx, cz, dx, dz, L, Wd, h, color = 0xff9f1c, ink = true) {
    const len = Math.hypot(dx, dz); dx /= len; dz /= len;
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(L, 0); shape.lineTo(L, h); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: Wd, bevelEnabled: false }).translate(-L / 2, 0, -Wd / 2);
    const m = new THREE.Mesh(geo, toon(color)); m.position.set(cx, 0, cz); m.rotation.y = Math.atan2(-dz, dx); g.add(m);
    if (ink) edges(g, geo, m);
    W.ramps.push({ cx, cz, ux: dx, uz: dz, L, Wd, h });
    return m;
  }
  // box you can hop onto (rotated by the direction (dx,dz))
  function deck(g, cx, cz, hu, hv, top, color = 0x9b5de5, dx = 1, dz = 0) {
    const len = Math.hypot(dx, dz); dx /= len; dz /= len;
    const geo = new THREE.BoxGeometry(hu * 2, top, hv * 2);
    const m = new THREE.Mesh(geo, toon(color)); m.position.set(cx, top / 2, cz); m.rotation.y = Math.atan2(-dz, dx); g.add(m); edges(g, geo, m);
    W.boxes.push({ cx, cz, ux: dx, uz: dz, hu, hv, top });
    return m;
  }
  // sandstone pyramid you can ride up: height falls off with the larger of |dx|, |dz|
  const pyrTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e2b56c'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) {
      x.fillStyle = r % 2 ? 'rgba(160,110,50,0.18)' : 'rgba(255,240,200,0.16)'; x.fillRect(0, r * 16, w, 16);
      x.fillStyle = 'rgba(110,70,30,0.45)'; x.fillRect(0, r * 16 + 14, w, 2);
      for (let q = 0; q < 5; q++) x.fillRect(((q * 29 + r * 13) % w), r * 16, 2, 14);
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,245,215' : '120,80,40'},0.15)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, true);
  function pyramid(g, x, z, half, h) {
    const t = pyrTex.clone(); t.needsUpdate = true; t.repeat.set(half / 3, h / 2.2);
    const m = new THREE.Mesh(new THREE.ConeGeometry(half * Math.SQRT2, h, 4, 1, true).rotateY(Math.PI / 4), new THREE.MeshToonMaterial({ map: t, gradientMap }));
    m.position.set(x, h / 2, z); g.add(m); edges(g, m.geometry, m);
    g.add(box(1.6, 1.6, 0.4, 0x3a2a1a, x, 0.8, z - half * 0.98, false));    // little doorway
    W.pyrs.push({ x, z, half, h });
  }
  function signBoard(g, x, z, rot, title, sub) {
    const t = canvasTex(256, 128, (c, w, h) => {
      c.fillStyle = '#7a4a24'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7e3b5'; c.fillRect(8, 8, w - 16, h - 16);
      c.textAlign = 'center'; c.fillStyle = '#7a2e12'; c.font = '30px "Bangers", "Arial Black", sans-serif'; c.fillText(title, w / 2, 58);
      c.fillStyle = '#4a3020'; c.font = '17px sans-serif'; c.fillText(sub, w / 2, 92);
    });
    const sg = new THREE.Group(); sg.position.set(x, 0, z); sg.rotation.y = rot;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), texMat(t, THREE.DoubleSide)); b.position.y = 3; sg.add(b);
    for (const sx of [-2.2, 2.2]) sg.add(cyl(0.12, 0.12, 3, 0x7a4a24, sx, 1.5, 0, 6, false));
    g.add(sg); post(x, z, 0.4);
  }
  // water that catches the sun: ripples from a normal map that drift over time
  const waterMats = [];
  function waterMat(color, map = null) {
    const nm = waterNormal.clone(); nm.needsUpdate = true;
    const m = new THREE.MeshPhongMaterial({ color, map, specular: 0xfff4e0, shininess: 90, normalMap: nm, normalScale: new THREE.Vector2(0.7, 0.7) });
    waterMats.push(m); return m;
  }
  W.anim.push((dt) => { for (const m of waterMats) { m.normalMap.offset.x += dt * 0.02; m.normalMap.offset.y += dt * 0.035; } });
  W.waterMats = waterMats;
  // floating kicker for boats: a jump ramp with orange and white floats and a pair of buoys
  function seaKicker(g, x, z, dx, dz, L = 9, Wd = 5, h = 2.2) {
    ramp(g, x, z, dx, dz, L, Wd, h, 0xff9f1c);
    const px = -dz, pz = dx;
    for (const s of [-1, 1]) {
      const bx = x - dx * (L / 2 + 6) + px * s * (Wd / 2 + 1.5), bz = z - dz * (L / 2 + 6) + pz * s * (Wd / 2 + 1.5);
      g.add(cyl(0.45, 0.6, 1.2, s < 0 ? 0xff4f6d : 0xffffff, bx, 0.4, bz, 10)); g.add(ball(0.18, 0xffd23f, bx, 1.15, bz, false));
    }
  }
  function rail(g, ax, az, bx, bz, top) {
    const a = V(ax, top, az), b = V(bx, top, bz);
    g.add(limb(a, b, 0.06, toon(0xe8eeff), outlineMid));
    const len = a.distanceTo(b), n = Math.max(2, Math.round(len / 2.5) + 1);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), p = V(ax + (bx - ax) * t, 0, az + (bz - az) * t); g.add(limb(p, p.clone().setY(top), 0.05, toon(0x3b3550), false)); }
    W.rails.push({ ax, az, top, len, dx: (bx - ax) / len, dz: (bz - az) / len });
  }
  const groundMats = new Map();
  const groundMat = (color) => { if (!groundMats.has(color)) groundMats.set(color, new THREE.MeshToonMaterial({ color, map: groundDetail, gradientMap })); return groundMats.get(color); };
  function ground(g, cx, cz, w, d, color, y = 0.01) {
    const m = new THREE.Mesh(tileUV(new THREE.PlaneGeometry(w, d), w, d, 7).rotateX(-Math.PI / 2), groundMat(color)); m.position.set(cx, y, cz); m.material.userData.noShadow = true; g.add(m); return m;
  }

  // ---------- textures ----------
  const facadeCache = new Map();
  function facade(wall) {
    if (facadeCache.has(wall)) return facadeCache.get(wall);
    const shutter = pick(['#2e9e5b', '#2a6fd1', '#c0392b', '#8e44ad', '#16a085']);
    const t = canvasTex(256, 256, (x) => {
      x.fillStyle = hex(wall); x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(27,21,48,0.14)'; for (let r = 0; r < 4; r++) x.fillRect(0, r * 64 + 60, 256, 4);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        const ox = q * 64 + 14, oy = r * 64 + 12;
        x.fillStyle = '#1b1530'; x.beginPath(); x.moveTo(ox - 2, oy + 42); x.lineTo(ox - 2, oy + 12); x.arc(ox + 18, oy + 12, 20, Math.PI, 0); x.lineTo(ox + 38, oy + 42); x.fill();
        const g = x.createLinearGradient(0, oy, 0, oy + 40); g.addColorStop(0, '#e3f6ff'); g.addColorStop(1, '#6db8ff');
        x.fillStyle = g; x.beginPath(); x.moveTo(ox + 1, oy + 40); x.lineTo(ox + 1, oy + 12); x.arc(ox + 18, oy + 12, 17, Math.PI, 0); x.lineTo(ox + 35, oy + 40); x.fill();
        x.fillStyle = shutter; x.fillRect(ox - 9, oy + 8, 8, 34); x.fillRect(ox + 37, oy + 8, 8, 34);
        x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(ox + 6, oy + 14, 4, 18);
      }
    }, true);
    const m = new THREE.MeshToonMaterial({ map: t, gradientMap }); facadeCache.set(wall, m); return m;
  }
  const posterMats = POSTER_LINES.map((line, i) => {
    const bg = ['#ff4f6d', '#2ec4ff', '#ffb627', '#7ed957', '#9b5de5', '#ff7a3d', '#f15bb5', '#00bbf9'][i % 8];
    const draw = (x, w, h) => {
      x.fillStyle = bg; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.18)'; for (let k = 0; k < 12; k++) { x.beginPath(); x.moveTo(w / 2, h / 2); x.arc(w / 2, h / 2, w, k * 0.52, k * 0.52 + 0.26); x.fill(); }
      x.strokeStyle = '#1b1530'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const lines = line.split('\n'); x.font = `${lines.some((l) => l.length > 9) ? 44 : 56}px "Bangers", "Arial Black", sans-serif`;
      lines.forEach((l, k) => { const y = h / 2 + (k - (lines.length - 1) / 2) * 58; x.lineWidth = 10; x.strokeStyle = '#1b1530'; x.strokeText(l, w / 2, y); x.fillStyle = '#fff'; x.fillText(l, w / 2, y); });
    };
    return texMat(canvasTex(320, 240, draw), THREE.DoubleSide);
  });
  W.posterMats = posterMats;
  function poster(g, x, y, z, rotY, w = 4.8, h = 3.6) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pick(posterMats)); p.position.set(x, y, z); p.rotation.y = rotY; g.add(p); return p;
  }
  const TEX_M = 12;
  function boxGeoUV(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const [su, sv] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h];
      for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * su / TEX_M, uv.getY(k) * sv / TEX_M); }
    }
    return g;
  }
  const PALETTE = [0xff9933, 0x40c4b0, 0xff6fa5, 0xffd23f, 0xb6e35a, 0xb39ddb, 0xfff3e0, 0x5ab9ff, 0xff7a5c];
  function house(g, cx, cz, w, d, h, wall = pick(PALETTE), extras = true) {
    const geo = boxGeoUV(w, h, d);
    const m = new THREE.Mesh(geo, facade(wall)); m.position.set(cx, h / 2, cz); g.add(m); edges(g, geo, m);
    g.add(box(w + 0.4, 0.6, d + 0.4, 0xf4ece2, cx, h + 0.3, cz, false));
    if (!extras) return h;
    if (Math.random() < 0.7) g.add(cyl(1, 1, 1.8, 0x23202e, cx + rand(-w / 4, w / 4), h + 1.5, cz + rand(-d / 4, d / 4), 12, outlineMid));   // water tank
    if (Math.random() < 0.4) g.add(cyl(0.9, 0.2, 0.3, 0xe8eeff, cx - w / 3, h + 1, cz + d / 3, 10, false));                           // dish
    if (h > 7 && Math.random() < 0.7) {     // balconies on one side
      const side = randi(0, 3), floors = Math.floor(h / 4);
      for (let f = 1; f < floors; f++) {
        const y = f * 4 - 0.4;
        const [bx, bz, bw, bd] = side === 0 ? [cx, cz - d / 2 - 0.6, w * 0.6, 1.2] : side === 1 ? [cx, cz + d / 2 + 0.6, w * 0.6, 1.2] : side === 2 ? [cx - w / 2 - 0.6, cz, 1.2, d * 0.6] : [cx + w / 2 + 0.6, cz, 1.2, d * 0.6];
        g.add(box(bw, 0.25, bd, 0xf4ece2, bx, y, bz)); g.add(box(bw, 0.8, bd, pick([0x2e9e5b, 0x2a6fd1, 0xc0392b]), bx, y + 0.55, bz, false));
      }
    }
    return h;
  }
  const treeSpots = { neem: [], gulmohar: [], palm: [] };
  const tree = (x, z, type = Math.random() < 0.7 ? 'neem' : 'gulmohar') => { treeSpots[type].push({ x, z }); post(x, z, 0.5, 3); };

  // ---------- road grid ----------
  const roadG = new THREE.Group();
  const asphalt = new THREE.MeshToonMaterial({ color: 0xbfc4d6, map: asphaltTex, gradientMap });
  {
    const span = LIM * 2;
    for (const r of ROADS) {
      const along = new THREE.Mesh(tileUV(new THREE.BoxGeometry(ROAD_W, 0.04, span), ROAD_W, span, 9), asphalt); along.position.set(r, 0.02, 0); roadG.add(along);
      const across = new THREE.Mesh(tileUV(new THREE.BoxGeometry(span, 0.04, ROAD_W), span, ROAD_W, 9), asphalt); across.position.set(0, 0.021, r); roadG.add(across);
      for (const s of [-1, 1]) {   // white edge lines and kerbs
        roadG.add(box(0.25, 0.05, span, 0xffffff, r + s * (ROAD_W / 2 - 0.6), 0.03, 0, false));
        roadG.add(box(span, 0.05, 0.25, 0xffffff, 0, 0.031, r + s * (ROAD_W / 2 - 0.6), false));
      }
    }
    // yellow centre dashes, instanced
    const m4 = new THREE.Matrix4(), dash = [];
    for (const r of ROADS) for (let t = -LIM; t <= LIM; t += 7) {
      if (ROADS.some((q) => Math.abs(t - q) < ROAD_W / 2 + 1)) continue;
      dash.push(m4.clone().makeTranslation(r, 0.06, t)); dash.push(m4.clone().makeRotationY(Math.PI / 2).setPosition(t, 0.06, r));
    }
    const d = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 3).rotateX(-Math.PI / 2), glow(0xffd23f), dash.length);
    dash.forEach((m, i) => d.setMatrixAt(i, m)); scene.add(d);
    // street lamps along the main roads, instanced
    const lamps = [];
    for (const r of ROADS) for (let t = -LIM + 20; t <= LIM - 20; t += 45) {
      if (ROADS.some((q) => Math.abs(t - q) < 14)) continue;
      lamps.push([r - ROAD_W / 2 - 1, t, 1], [r + ROAD_W / 2 + 1, t, -1], [t, r - ROAD_W / 2 - 1, 2], [t, r + ROAD_W / 2 + 1, -2]);
    }
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7, 6).translate(0, 3.5, 0);
    const headGeo = new THREE.BoxGeometry(2.2, 0.2, 0.5).translate(1.0, 6.9, 0);
    const poles = new THREE.InstancedMesh(poleGeo, toon(0x5a6080), lamps.length), heads = new THREE.InstancedMesh(headGeo, new THREE.MeshToonMaterial({ color: 0xfffbe6, gradientMap, emissive: 0xffd27a, emissiveIntensity: 0 }), lamps.length);
    lamps.forEach(([x, z, dir], i) => {
      const rot = dir === 1 ? 0 : dir === -1 ? Math.PI : dir === 2 ? -Math.PI / 2 : Math.PI / 2;
      m4.makeRotationY(rot).setPosition(x, 0, z); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); post(x, z, 0.35, 7);
    });
    poles.castShadow = true; scene.add(poles, heads);
    W.lamps = { heads, spots: lamps.map(([x, z, dir]) => { const rot = dir === 1 ? 0 : dir === -1 ? Math.PI : dir === 2 ? -Math.PI / 2 : Math.PI / 2; return { x: x + Math.cos(rot) * 1.6, z: z - Math.sin(rot) * 1.6 }; }) };
  }
  // road graph for traffic: intersections of the grid
  const nodes = [];
  for (const x of ROADS) for (const z of ROADS) nodes.push({ x, z, adj: [] });
  const nodeAt = (x, z) => nodes.find((n) => n.x === x && n.z === z);
  for (const n of nodes) for (const m of nodes) {
    if (n === m) continue;
    const same = (n.x === m.x && Math.abs(ROADS.indexOf(n.z) - ROADS.indexOf(m.z)) === 1) || (n.z === m.z && Math.abs(ROADS.indexOf(n.x) - ROADS.indexOf(m.x)) === 1);
    if (same) n.adj.push(m);
  }
  W.road = { nodes, nodeAt };
  bakeWorld(roadG, scene, shadows);

  // ---------- districts ----------
  const district = (name, i, j, groundColor, fn, label) => {
    const g = new THREE.Group(), cx = i * T, cz = j * T;
    ground(g, cx, cz, T - ROAD_W, T - ROAD_W, groundColor);
    W.zones.push({ name, label, color: groundColor, cx, cz, minX: cx - T / 2, maxX: cx + T / 2, minZ: cz - T / 2, maxZ: cz + T / 2 });
    fn(g, cx, cz);
    bakeWorld(g, scene, shadows);
  };
  const IN = T / 2 - ROAD_W / 2 - 2;   // usable half-size inside a district

  // Amdavad: old-city lanes, colourful houses, the stunt plaza in the middle
  district('amdavad', 0, 0, 0xe6d6c2, (g, cx, cz) => {
    const step = 56, B = 44;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const bx = cx + a * step, bz = cz + b * step;
      g.add(box(B, 0.12, B, 0xd9c7b0, bx, 0.06, bz, false));
      loop(bx - B / 2 - 1.5, bz - B / 2 - 1.5, bx + B / 2 + 1.5, bz + B / 2 + 1.5, Math.abs(a) <= 1 && Math.abs(b) <= 1 ? 3 : 2);
      if (a === 0 && b === 0) continue;
      const I = B / 2 - 3; solid(bx - I, bx + I, bz - I, bz + I);
      const split = Math.random();
      const lots = split < 0.3 ? [[-I, I, -I, I]] : split < 0.65 ? [[-I, 0, -I, I], [0, I, -I, I]] : [[-I, 0, -I, 0], [0, I, -I, 0], [-I, 0, 0, I], [0, I, 0, I]];
      for (const [x0, x1, z0, z1] of lots) house(g, bx + (x0 + x1) / 2, bz + (z0 + z1) / 2, x1 - x0 - 0.6, z1 - z0 - 0.6, rand(7, 20));
      for (const [px, pz, r] of [[0, -I - 0.05, Math.PI], [0, I + 0.05, 0], [I + 0.05, 0, Math.PI / 2], [-I - 0.05, 0, -Math.PI / 2]]) if (Math.random() < 0.6) poster(g, bx + px + (pz ? rand(-8, 8) : 0), rand(2.6, 4.2), bz + pz + (px ? rand(-8, 8) : 0), r);
      for (const t of [-14, 14]) if (Math.random() < 0.5) tree(bx + t, bz - B / 2 + 1.2);
    }
    // stunt plaza
    g.add(box(B - 1, 0.14, B - 1, 0xf6eee4, cx, 0.07, cz, false));
    ramp(g, cx, cz + 9, 0, -1, 4, 5, 1.6, 0xff5fa2);             // entry kicker
    ramp(g, cx, cz - 17, 0, -1, 3, 10, 1.3, 0x2ec4b6);           // north kicker
    deck(g, cx - 10, cz, 2, 4, 1.2);                              // funbox
    ramp(g, cx - 6, cz, 1, 0, 4, 8, 1.2, 0xff9f1c); ramp(g, cx - 13.5, cz, -1, 0, 3, 8, 1.2, 0xff9f1c);
    deck(g, cx + 10.5, cz, 2.5, 2, 0.6, 0x5bc0eb);                // ledge
    ramp(g, cx + 8, cz + 7, 0, 1, 4, 4, 1.4, 0x7ed957);
    deck(g, cx - 10.5, cz + 10.5, 2.5, 2.5, 0.45, 0xfde74c);      // manual pad
    rail(g, cx + 10.5, cz - 12, cx + 10.5, cz - 5, 0.85);
    rail(g, cx + 4, cz + 12.5, cx + 13, cz + 12.5, 0.85);
    rail(g, cx - 10, cz - 26, cx + 10, cz - 26, 0.75);
    poster(g, cx, 4, cz - 21.4, 0, 8, 5);
    W.spawns.amdavad = { name: 'Amdavad pol (stunt plaza)', pos: V(cx, 0, cz + 28), heading: 0 };
  }, 'Amdavad');

  // Dharavi-inspired: tight clusters of colourful shacks, tin and tarp roofs, a gully cricket ground
  district('dharavi', 1, 0, 0xcbb79c, (g, cx, cz) => {
    const step = 29, C = 22;
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const bx = cx + a * step, bz = cz + b * step;
      if (Math.abs(a) <= 0 && Math.abs(b) <= 1) continue;   // open ground in the middle
      solid(bx - C / 2, bx + C / 2, bz - C / 2, bz + C / 2);
      let x0 = -C / 2;
      while (x0 < C / 2 - 2) {
        const w = Math.min(rand(4, 8), C / 2 - x0); let z0 = -C / 2;
        while (z0 < C / 2 - 2) {
          const d = Math.min(rand(4, 8), C / 2 - z0), h = rand(3, 7.5), sx = bx + x0 + w / 2, sz = bz + z0 + d / 2;
          g.add(box(w - 0.2, h, d - 0.2, pick([0xff9933, 0x40c4b0, 0xff6fa5, 0xffd23f, 0x5ab9ff, 0xb6e35a, 0xe8d5b5, 0xc97b5a]), sx, h / 2, sz));
          const roof = box(w + 0.3, 0.2, d + 0.3, Math.random() < 0.35 ? 0x2e7dd1 : 0x9aa3ad, sx, h + 0.2, sz, false); roof.rotation.z = rand(-0.12, 0.12); g.add(roof);
          if (Math.random() < 0.3) g.add(box(0.05, 1.8, 1, 0x2a2540, sx + (w / 2 - 0.05) * (Math.random() < 0.5 ? 1 : -1), 0.9, sz, false));
          z0 += d;
        }
        x0 += w;
      }
      if (Math.random() < 0.35) poster(g, bx, 2.4, bz - C / 2 - 0.05, Math.PI, 3.2, 2.4);
      if (Math.random() < 0.4) {   // washing line across the lane
        const y = 3.4, z = bz + C / 2 + 3.5;
        g.add(limb(V(bx - 8, y, z), V(bx + 8, y, z), 0.02, toon(0x3b3550), false));
        for (let k = -6; k <= 6; k += 2) g.add(box(1.2, 1.4, 0.03, pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0xffffff, 0x7ed957]), bx + k, y - 0.75, z, false));
      }
      if (Math.random() < 0.5) loop(bx - C / 2 - 2, bz - C / 2 - 2, bx + C / 2 + 2, bz + C / 2 + 2, 1);
    }
    // gully cricket ground with plank ramps
    g.add(box(18, 0.1, 50, 0xb8a07a, cx, 0.05, cz, false));
    ramp(g, cx - 4, cz + 8, 0, -1, 4, 4, 1.2, 0xc69c6d); ramp(g, cx + 4, cz - 10, 0, 1, 4, 4, 1.4, 0xc69c6d);
    g.add(cyl(0.05, 0.05, 0.8, 0xfff3e0, cx - 0.2, 0.4, cz - 20, 6, false)); g.add(cyl(0.05, 0.05, 0.8, 0xfff3e0, cx + 0.2, 0.4, cz - 20, 6, false));
    loop(cx - 12, cz - 28, cx + 12, cz + 28, 3);
    W.spawns.dharavi = { name: 'Dharavi gully ground', pos: V(cx, 0, cz + 18), heading: 0 };
  }, 'Dharavi');

  // Jantar Mantar-inspired: red stone instruments on green lawns; the big gnomon is a mega ramp
  district('jantar', -1, 0, 0x8fd16a, (g, cx, cz) => {
    const RED = 0xd9654b, TRIM = 0xf4ece2;
    g.add(box(60, 0.1, 140, 0xe8c9a0, cx, 0.05, cz, false));   // sandstone court
    ramp(g, cx, cz - 20, 0, -1, 40, 8, 22, RED);                  // giant gnomon: ride up it
    g.add(box(8.4, 0.6, 40.4, TRIM, cx, 0.3, cz - 20, false));
    for (const s of [-1, 1]) {                                     // quadrant walls either side
      const wall = new THREE.Mesh(new THREE.TorusGeometry(16, 1.2, 6, 24, Math.PI), toon(RED)); wall.rotation.y = s * Math.PI / 2; wall.position.set(cx + s * 9, 0, cz - 30); g.add(wall);
      solid(cx + s * 9 - 1.5, cx + s * 9 + 1.5, cz - 46, cz - 14);
    }
    for (const [ox, oz] of [[-60, 60], [60, 60]]) {               // circular instruments with pillars
      const rx = cx + ox, rz = cz + oz;
      g.add(cyl(14, 14, 0.5, TRIM, rx, 0.25, rz, 32, false));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, px = rx + Math.cos(a) * 12, pz = rz + Math.sin(a) * 12; g.add(cyl(0.8, 0.9, 7, RED, px, 3.5, pz, 8)); post(px, pz, 1.0); }
      g.add(cyl(1.4, 1.6, 6, TRIM, rx, 3, rz, 12)); post(rx, rz, 1.7);
      loop(rx - 18, rz - 18, rx + 18, rz + 18, 2);
    }
    for (const [ox, oz] of [[-70, -60], [70, -60]]) {             // sunken bowls
      g.add(new THREE.Mesh(new THREE.TorusGeometry(10, 0.9, 6, 28), toon(RED)).rotateX(Math.PI / 2).translateX(cx + ox).translateY(cz + oz).translateZ(-0.6));
    }
    ramp(g, cx - 40, cz + 10, 1, 0, 5, 6, 1.6, 0xff9f1c); ramp(g, cx + 40, cz + 10, -1, 0, 5, 6, 1.6, 0xff9f1c);
    for (let k = -4; k <= 4; k++) { tree(cx - 110, cz + k * 28); tree(cx + 110, cz + k * 28); }
    loop(cx - 32, cz - 72, cx + 32, cz + 72, 3);
    poster(g, cx + 30.5, 3, cz + 60, Math.PI / 2, 6, 4.5);
    W.spawns.jantar = { name: 'Jantar Mantar mega ramp', pos: V(cx, 0, cz + 30), heading: 0 };
  }, 'Jantar Mantar');

  // India Gate-inspired: a big stone arch over a long boulevard, lawns and fountains
  district('indiagate', 0, -1, 0x7ccf5a, (g, cx, cz) => {
    const STONE = 0xe8c9a0, DARK = 0xc9a77a;
    g.add(box(34, 0.12, T - ROAD_W, 0xf0d9c0, cx, 0.06, cz, false));   // boulevard
    for (const s of [-1, 1]) {                                           // arch piers
      g.add(box(7, 26, 12, STONE, cx + s * 8.5, 13, cz)); solid(cx + s * 8.5 - 3.6, cx + s * 8.5 + 3.6, cz - 6.1, cz + 6.1);
      g.add(box(7.6, 1.4, 12.6, DARK, cx + s * 8.5, 1, cz, false));
    }
    g.add(box(24, 5, 12, STONE, cx, 28.5, cz)); g.add(box(25.5, 1, 13.5, DARK, cx, 26.5, cz, false));
    g.add(box(20, 4, 9, STONE, cx, 33, cz)); g.add(box(21, 0.8, 10, DARK, cx, 35.4, cz, false));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(STONE)); dome.position.set(cx, 35.8, cz); dome.scale.y = 0.55; g.add(dome);
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 12.2, 20, 1, false, 0, Math.PI), toon(STONE)); archTop.rotation.set(Math.PI / 2, 0, Math.PI / 2); archTop.position.set(cx, 21, cz); g.add(archTop);
    // canopy further up the boulevard
    const cz2 = cz - 70;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.add(cyl(0.6, 0.7, 10, STONE, cx + a * 4, 5, cz2 + b * 4, 10)); post(cx + a * 4, cz2 + b * 4, 0.8); }
    g.add(box(10, 1.4, 10, STONE, cx, 10.7, cz2)); const cd = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(STONE)); cd.position.set(cx, 11.4, cz2); g.add(cd);
    // fountains and lawns
    for (const [ox, oz] of [[-45, 50], [45, 50], [-45, -50], [45, -50]]) {
      g.add(cyl(9, 9, 0.6, 0xf4ece2, cx + ox, 0.3, cz + oz, 28)); g.add(cyl(8.2, 8.2, 0.62, 0x4fc3ff, cx + ox, 0.32, cz + oz, 28, false));
      g.add(cyl(0.5, 0.8, 3, 0xf4ece2, cx + ox, 1.5, cz + oz, 10)); post(cx + ox, cz + oz, 8.6, 0.6);
      loop(cx + ox - 12, cz + oz - 12, cx + ox + 12, cz + oz + 12, 2);
    }
    for (let k = -5; k <= 5; k++) for (const s of [-1, 1]) tree(cx + s * 22, cz + k * 24, 'neem');
    for (const [ox, oz] of [[-24, 30], [24, -30]]) { g.add(box(2, 1.4, 1.2, 0xffffff, cx + ox, 1.1, cz + oz)); g.add(box(2.2, 0.15, 1.4, 0xff4f6d, cx + ox, 2.6, cz + oz, false)); g.add(cyl(0.04, 0.04, 1.2, 0x3b3550, cx + ox, 2, cz + oz, 5, false)); post(cx + ox, cz + oz, 1.1); }
    ramp(g, cx - 12, cz + 60, 0, -1, 5, 6, 1.6, 0xff5fa2); ramp(g, cx + 12, cz - 110, 0, 1, 5, 6, 1.8, 0x2ec4b6);
    loop(cx - 18, cz - 130, cx + 18, cz + 130, 4);
    W.spawns.indiagate = { name: 'India Gate boulevard', pos: V(cx, 0, cz + 120), heading: 0 };
  }, 'India Gate');

  // Motera-inspired stadium: an oval bowl of stands you can ride up and launch out of
  district('motera', 1, -1, 0xcfc5b4, (g, cx, cz) => {
    const a = 110, b = 88, segs = 28;
    const field = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), toon(0x5cc94a)); field.scale.set(a - 20, 1, b - 20); field.position.set(cx, 0.05, cz); g.add(field);
    g.add(box(4, 0.08, 22, 0xd9b77a, cx, 0.1, cz, false));
    for (let k = 0; k < segs; k++) {
      const phi = (k + 0.5) / segs * Math.PI * 2;
      if ([0, 7, 14, 21].includes(k)) continue;   // four entrances
      const r = 0.86, px = cx + Math.cos(phi) * a * r, pz = cz + Math.sin(phi) * b * r;
      const nx = Math.cos(phi) / a, nz = Math.sin(phi) / b;
      ramp(g, px, pz, nx, nz, 22, 2 * Math.PI * ((a + b) / 2) / segs + 3, 11, k % 2 ? 0x2a6fd1 : 0x5ab9ff, false);
      // roof canopy on poles over the top rim
      const rx = cx + Math.cos(phi) * (a + 2), rz = cz + Math.sin(phi) * (b + 2);
      g.add(cyl(0.4, 0.4, 18, 0xe8eeff, rx, 9, rz, 6, false)); post(rx, rz, 0.6);
      const roof = box(14, 0.5, 26, 0xffffff, rx - Math.cos(phi) * 6, 18, rz - Math.sin(phi) * 6, false); roof.rotation.y = -phi; g.add(roof);
    }
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {   // floodlights
      const x = cx + ox * (a + 14), z = cz + oz * (b + 10);
      g.add(cyl(0.7, 1.1, 40, 0xb0b6c8, x, 20, z, 8)); g.add(box(8, 5, 1.2, 0xfffbe6, x, 41, z)); post(x, z, 1.2);
    }
    loop(cx - a - 20, cz - b - 18, cx + a + 20, cz + b + 18, 3);
    poster(g, cx, 3, cz + b + 0.6, 0, 10, 6);
    W.stadium = { cx, cz, a, b, segs };
    W.spawns.motera = { name: 'Motera stadium pitch', pos: V(cx, 0, cz + 20), heading: 0 };
  }, 'Motera Stadium');

  // Statue of Unity-inspired: a giant bronze statue across a river, reached by a bridge
  district('unity', -1, -1, 0x86cf62, (g, cx, cz) => {
    const RZ0 = cz - 30, RZ1 = cz + 30, BX0 = cx + 55, BX1 = cx + 85;
    const water = new THREE.Mesh(tileUV(new THREE.PlaneGeometry(T - ROAD_W - 4, RZ1 - RZ0), T, RZ1 - RZ0, 14).rotateX(-Math.PI / 2), waterMat(0x2a9fe0)); water.position.set(cx, 0.08, (RZ0 + RZ1) / 2); scene.add(water);
    W.water.push({ minX: cx - IN, maxX: BX0, minZ: RZ0, maxZ: RZ1 }, { minX: BX1, maxX: cx + IN, minZ: RZ0, maxZ: RZ1 });
    g.add(box(BX1 - BX0, 0.5, RZ1 - RZ0 + 10, 0xd8d0c4, (BX0 + BX1) / 2, 0.25, cz, false));   // bridge deck
    for (const s of [BX0, BX1]) { rail(g, s + (s === BX0 ? 0.8 : -0.8), RZ0 - 5, s + (s === BX0 ? 0.8 : -0.8), RZ1 + 5, 1.0); }
    // dam wall at the east end
    g.add(box(6, 9, RZ1 - RZ0 + 8, 0xd8d0c4, cx + IN - 3, 4.5, cz)); solid(cx + IN - 6, cx + IN, RZ0 - 4, RZ1 + 4);
    // statue on a stepped base, north of the river
    const sx = cx, sz = cz - 90, BRONZE = 0x9a8f62;
    deck(g, sx, sz, 18, 18, 3, 0xd8d0c4);
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) ramp(g, sx + dx * 22.5, sz + dz * 22.5, -dx, -dz, 9, 8, 3, 0xc9c0b2);
    g.add(box(16, 10, 16, 0xbfb6a6, sx, 8, sz)); solid(sx - 8.2, sx + 8.2, sz - 8.2, sz + 8.2);
    const fig = new THREE.Group();
    fig.add(cyl(4.2, 6.5, 30, BRONZE, 0, 15, 0, 16, outlineThick));               // long robe
    fig.add(cyl(5, 4.2, 16, BRONZE, 0, 38, 0, 16, outlineThick));                 // torso
    const shawl = box(10.5, 14, 6, 0x8a7f55, 0, 38, 0.6, outlineThick); shawl.rotation.z = 0.15; fig.add(shawl);
    fig.add(limb(V(-5, 44, 0), V(-6.5, 26, 1.5), 1.5, toon(BRONZE), outlineThick));   // arms
    fig.add(limb(V(5, 44, 0), V(6.5, 27, 2), 1.5, toon(BRONZE), outlineThick));
    fig.add(cyl(1.6, 1.8, 3, BRONZE, 0, 47.5, 0, 12, outlineThick));
    fig.add(ball(3.6, BRONZE, 0, 51.5, 0, outlineThick));
    fig.position.set(sx, 13, sz); g.add(fig);
    // hills
    ramp(g, cx - 90, cz - 100, 1, 0, 30, 30, 8, 0x6fbf4e, false); ramp(g, cx - 55, cz - 100, -1, 0, 10, 30, 8, 0x6fbf4e, false);
    ramp(g, cx + 70, cz + 100, 0, 1, 26, 26, 7, 0x6fbf4e, false); ramp(g, cx + 70, cz + 121, 0, -1, 16, 26, 7, 0x6fbf4e, false);
    for (let k = 0; k < 26; k++) tree(cx + rand(-IN, IN), pick([cz + rand(40, IN), cz - rand(40, 60)]), 'neem');
    loop(sx - 26, sz - 26, sx + 26, sz + 26, 3); loop(BX0 - 6, cz - 40, BX1 + 6, cz + 40, 1);
    seaKicker(g, cx - 70, cz, -1, 0, 8, 5, 1.8);
    W.boatSpots.unity = { name: 'Narmada river', pos: V(cx + 20, 0, cz), heading: Math.PI / 2 };
    W.spawns.unity = { name: 'Statue of Unity bridge', pos: V((BX0 + BX1) / 2, 0, cz + 60), heading: 0 };
  }, 'Statue of Unity');

  // Goa beach: sand, palms, shacks, umbrellas, a pier into the sea
  district('goa', 0, 1, 0xf2dca0, (g, cx, cz) => {
    const SEA = cz + 70;
    const waterTex = canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = '#35b6ff'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 5;
      for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = 0; i <= w; i += 8) x.lineTo(i, k * 43 + 18 + Math.sin(i / 10) * 5); x.stroke(); }
    }, true);
    waterTex.repeat.set(0.6, 0.6);
    const sea = new THREE.Mesh(tileUV(new THREE.PlaneGeometry(T - ROAD_W, cz + IN - SEA), T - ROAD_W, cz + IN - SEA, 14).rotateX(-Math.PI / 2), waterMat(0xffffff, waterTex)); sea.position.set(cx, 0.08, (SEA + cz + IN) / 2);
    scene.add(sea); W.anim.push((dt) => { waterTex.offset.y += dt * 0.08; });
    W.water.push({ minX: cx - IN, maxX: cx + IN, minZ: SEA, maxZ: cz + IN + 2 });
    g.add(box(T - ROAD_W, 0.06, 6, 0xffffff, cx, 0.03, SEA - 2, false));   // surf line
    deck(g, cx + 60, SEA + 22, 26, 2.5, 0.8, 0xb07a4a, 0, 1);                // pier out to sea
    ramp(g, cx + 60, SEA - 7, 0, 1, 6, 5, 0.8, 0xb07a4a);
    for (let k = 0; k < 7; k++) { const x = cx - 110 + k * 32, z = SEA - 40;   // shacks
      g.add(box(10, 4, 7, pick([0xff9933, 0x40c4b0, 0xff6fa5, 0xffd23f]), x, 2, z)); solid(x - 5.2, x + 5.2, z - 3.7, z + 3.7);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 3, 4), toon(0xc9a45a)); roof.rotation.y = Math.PI / 4; roof.position.set(x, 5.5, z); g.add(roof);
      poster(g, x, 2.4, z + 3.6, 0, 4, 3);
      for (let f = 0; f < 4; f++) g.add(box(0.8, 0.5, 0.02, pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957]), x - 4 + f * 2.6, 4.6, z + 3.9, false));
    }
    for (let k = 0; k < 16; k++) {   // umbrellas and loungers
      const x = cx + rand(-120, 120), z = SEA - rand(6, 26);
      g.add(cyl(0.06, 0.06, 2.6, 0xffffff, x, 1.3, z, 5, false)); g.add(mesh(new THREE.ConeGeometry(2, 0.8, 8), pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0xff9f1c])).translateX(x).translateY(2.8).translateZ(z));
      g.add(box(0.9, 0.3, 2, 0xffffff, x + 1.6, 0.3, z, false)); post(x, z, 0.25);
    }
    for (let k = 0; k < 40; k++) treeSpots.palm.push({ x: cx + rand(-IN, IN), z: cz + rand(-IN, SEA - cz - 30) });
    treeSpots.palm.forEach((p) => post(p.x, p.z, 0.45, 6));
    ramp(g, cx - 40, SEA - 15, 0, 1, 6, 6, 1.4, 0xe7c27c, false); ramp(g, cx + 10, SEA - 50, 0, -1, 6, 6, 1.6, 0xe7c27c, false);
    loop(cx - 120, SEA - 30, cx + 120, SEA - 8, 4); loop(cx - 120, SEA - 60, cx + 120, SEA - 46, 2);
    // boat jumps out at sea
    seaKicker(g, cx - 60, SEA + 32, 1, 0); seaKicker(g, cx + 5, SEA + 45, -1, 0, 10, 6, 2.8); seaKicker(g, cx - 110, SEA + 50, 0, -1, 8, 5, 2);
    seaKicker(g, cx + 100, SEA + 35, 0, 1, 9, 5, 2.4);
    W.boatSpots.goa = { name: 'Goa sea', pos: V(cx - 20, 0, SEA + 22), heading: Math.PI / 2 };
    W.spawns.goa = { name: 'Goa beach', pos: V(cx, 0, SEA - 30), heading: Math.PI };
  }, 'Goa Beach');

  // Jaisalmer-inspired: golden desert dunes and a sandstone fort on a plateau
  district('jaisalmer', -1, 1, 0xeac27c, (g, cx, cz) => {
    const GOLD = 0xd9a85c, LIGHT = 0xf0c987;
    // a few pyramids, because why should Egypt have all the fun
    const PYRS = [[cx + 78, cz - 42, 26, 15], [cx + 118, cz - 90, 14, 8], [cx + 36, cz - 98, 12, 7]];
    for (const [x, z, half, h] of PYRS) pyramid(g, x, z, half, h);
    // dunes as pairs of ramps, kept clear of the pyramids
    for (let k = 0; k < 14; k++) {
      let x = cx + rand(-110, 110), z = cz + rand(-120, -10);
      for (let tries = 0; tries < 12 && W.pyrAt(x, z, 22); tries++) { x = cx + rand(-110, 10); z = cz + rand(-120, -10); }
      if (W.pyrAt(x, z, 22)) continue;
      const L = rand(10, 18), w = rand(10, 18), h = rand(2, 4.5), a = rand(0, Math.PI * 2);
      const dx = Math.cos(a), dz = Math.sin(a);
      ramp(g, x - dx * L / 2, z - dz * L / 2, dx, dz, L, w, h, LIGHT, false); ramp(g, x + dx * L * 0.35, z + dz * L * 0.35, -dx, -dz, L * 0.7, w, h, 0xe3b470, false);
    }
    // fort plateau with a ramp up to the gate
    const fx = cx - 20, fz = cz + 70, PW = 70, PD = 54;
    deck(g, fx, fz, PW / 2, PD / 2, 6, GOLD);
    ramp(g, fx, fz - PD / 2 - 15, 0, 1, 30, 10, 6, LIGHT);
    for (const [ox, oz, w, d] of [[-PW / 2 + 1.5, 0, 3, PD], [PW / 2 - 1.5, 0, 3, PD], [0, PD / 2 - 1.5, PW, 3], [-PW / 4 - 4, -PD / 2 + 1.5, PW / 2 - 8, 3], [PW / 4 + 4, -PD / 2 + 1.5, PW / 2 - 8, 3]]) {
      deck(g, fx + ox, fz + oz, w / 2, d / 2, 10, GOLD);
      for (let t = -0.5; t <= 0.5; t += 0.1) { const along = w > d ? [fx + ox + t * w, fz + oz] : [fx + ox, fz + oz + t * d]; g.add(box(1.2, 1, 1.2, LIGHT, along[0], 10.5, along[1], false)); }
    }
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = fx + ox * PW / 2, z = fz + oz * PD / 2; g.add(cyl(4, 4.5, 14, GOLD, x, 7, z, 12)); post(x, z, 4.6); }
    for (let k = 0; k < 5; k++) house(g, fx - 24 + k * 12, fz + 8, 9, 10, rand(5, 9), LIGHT, false);
    solid(fx - 30, fx + 30, fz + 2.5, fz + 13.5);
    signBoard(g, cx + 50, cz - 70, -0.6, 'JAISALMER KE PYRAMID', 'Made in India · no camel parking');
    // a few desert huts and cacti-like shrubs
    for (let k = 0; k < 6; k++) { let x = cx + 60 + rand(-40, 40), z = cz + rand(-110, 120); if (W.pyrAt(x, z, 8)) z = cz + rand(20, 120); g.add(cyl(3, 3, 3, 0xd9b38a, x, 1.5, z, 10)); g.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 10), 0xb88b4a).translateX(x).translateY(4.3).translateZ(z)); post(x, z, 3.2); }
    poster(g, fx, 3, fz - PD / 2 - 0.1, Math.PI, 7, 5);
    loop(fx - 40, fz - 45, fx + 40, fz - 32, 2); loop(cx + 20, cz + 10, cx + 110, cz + 120, 1);
    W.spawns.jaisalmer = { name: 'Jaisalmer dunes', pos: V(cx, 0, cz - 130), heading: Math.PI };
  }, 'Jaisalmer');

  // construction site: dirt mounds, pipes, a half-built frame, and a crowd watching the digging
  district('site', 1, 1, 0xc49a6c, (g, cx, cz) => {
    for (let k = 0; k < 8; k++) { const x = cx + rand(-100, 100), z = cz + rand(-100, 40), L = rand(8, 14), h = rand(2, 5);
      ramp(g, x - L / 2, z, 1, 0, L, 10, h, 0x9c6b42, false); ramp(g, x + L * 0.4, z, -1, 0, L * 0.8, 10, h, 0x8a5c38, false); }
    for (let k = 0; k < 10; k++) { const x = cx + rand(-110, 110), z = cz + rand(-110, 110); const p = cyl(1.4, 1.4, 4, 0xb8bcc8, x, 1.4, z, 14); p.rotation.z = Math.PI / 2; g.add(p); post(x, z, 1.6, 2.8); }
    const fx = cx + 60, fz = cz + 80;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) g.add(box(1, 18, 1, 0xb0b6c8, fx - 15 + a * 10, 9, fz - 10 + b * 10));
    for (let f = 1; f <= 3; f++) g.add(box(32, 0.6, 22, 0xc8ccd6, fx, f * 6, fz, false));
    solid(fx - 16, fx + 16, fz - 11, fz + 11);
    for (let k = 0; k < 30; k++) { const x = cx + rand(-120, 120), z = cz + rand(-120, 120); g.add(mesh(new THREE.ConeGeometry(0.3, 0.8, 8), 0xff7a1a, { outline: false }).translateX(x).translateY(0.4).translateZ(z)); }
    g.add(box(30, 0.1, 30, 0x7a5232, cx - 50, 0.05, cz + 60, false));   // the pit everyone watches
    poster(g, cx - 50, 3, cz + 44, 0, 8, 5);
    loop(cx - 68, cz + 42, cx - 32, cz + 78, 5);
    W.spawns.site = { name: 'Construction site', pos: V(cx, 0, cz - 120), heading: Math.PI };
  }, 'Construction Site');

  // ---------- trees, instanced per type ----------
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), p = V();
    const make = (spots, trunkGeo, crownGeo, crownColor, trunkColor) => {
      if (!spots.length) return;
      const tr = new THREE.InstancedMesh(trunkGeo, toon(trunkColor), spots.length), cr = new THREE.InstancedMesh(crownGeo, new THREE.MeshToonMaterial({ color: crownColor, gradientMap }), spots.length), ink = new THREE.InstancedMesh(crownGeo, outlineMid, spots.length);
      spots.forEach((t, i) => { const k = rand(0.85, 1.25); m4.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(V(0, 1, 0), rand(0, 6)), s.set(k, k, k)); tr.setMatrixAt(i, m4); cr.setMatrixAt(i, m4); ink.setMatrixAt(i, m4); });
      tr.castShadow = cr.castShadow = true; scene.add(tr, cr, ink);
      return cr;
    };
    W.crowns = {};
    // a crown made of a few overlapping puffs, so trees look soft instead of like one ball
    const fluffy = (r, flat, y, wide = 1) => mergeGeometries([
      new THREE.IcosahedronGeometry(r, 1).scale(wide, flat, wide).translate(0, y, 0),
      new THREE.IcosahedronGeometry(r * 0.62, 1).scale(wide, flat, wide).translate(r * 0.75 * wide, y - r * 0.15, r * 0.2),
      new THREE.IcosahedronGeometry(r * 0.58, 1).scale(wide, flat, wide).translate(-r * 0.6 * wide, y - r * 0.1, -r * 0.45),
      new THREE.IcosahedronGeometry(r * 0.55, 1).scale(wide, flat, wide).translate(r * 0.1, y + r * 0.55 * flat, -r * 0.3),
    ].map((g) => g.index ? g.toNonIndexed() : g), false);
    W.crowns.neem = make(treeSpots.neem, new THREE.CylinderGeometry(0.2, 0.3, 3, 6).translate(0, 1.5, 0), fluffy(2.4, 0.8, 4.6), 0x5fbf3a, 0x7a5236);
    W.crowns.gulmohar = make(treeSpots.gulmohar, new THREE.CylinderGeometry(0.2, 0.3, 3, 6).translate(0, 1.5, 0), fluffy(2.6, 0.6, 4.4, 1.2), 0xff5a2e, 0x7a5236);
    // palms: a leaning trunk and drooping leaves
    const trunk = new THREE.CylinderGeometry(0.22, 0.32, 8, 6).translate(0, 4, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.12, 0, 0, 0));
    const leaves = new THREE.ConeGeometry(3.6, 1.6, 7).rotateX(Math.PI).translate(0.9, 8.4, 0);
    W.crowns.palm = make(treeSpots.palm, trunk, leaves, 0x3fae49, 0xa07a4a);
    W.treeSpots = treeSpots;
  }

  // ---------- collision queries ----------
  const STEP = 0.25, CLIMB = 0.35, PCLIMB = 1.2;   // pyramids are steep, so riding up them gets more slack
  function rampH(r, x, z) {
    const dx = x - r.cx, dz = z - r.cz, u = dx * r.ux + dz * r.uz, v = -dx * r.uz + dz * r.ux;
    if (u < -r.L / 2 || u > r.L / 2 || v < -r.Wd / 2 || v > r.Wd / 2) return -1;
    return r.h * (u + r.L / 2) / r.L;
  }
  function inBox(b, x, z, pad = 0) {
    const dx = x - b.cx, dz = z - b.cz, u = dx * b.ux + dz * b.uz, v = -dx * b.uz + dz * b.ux;
    return Math.abs(u) < b.hu + pad && Math.abs(v) < b.hv + pad;
  }
  W.heightAt = (x, z, y) => {
    let h = 0;
    for (const b of W.boxes) if (b.top <= y + STEP && inBox(b, x, z)) h = Math.max(h, b.top);
    for (const r of W.ramps) { const rh = rampH(r, x, z); if (rh >= 0 && rh <= y + CLIMB) h = Math.max(h, rh); }
    for (const p of W.pyrs) { const ph = pyrH(p, x, z); if (ph >= 0 && ph <= y + PCLIMB) h = Math.max(h, ph); }
    return h;
  };
  W.blockedSolid = (x, z, pad) => {
    if (Math.abs(x) > LIM || Math.abs(z) > LIM) return true;
    for (const s of W.solids) if (x > s.minX - pad && x < s.maxX + pad && z > s.minZ - pad && z < s.maxZ + pad) return true;
    return false;
  };
  W.blocked = (x, z, y, rad = 0.45) => {
    if (W.blockedSolid(x, z, rad)) return true;
    for (const b of W.boxes) if (b.top > y + STEP && inBox(b, x, z, 0.2)) return true;
    for (const r of W.ramps) { const rh = rampH(r, x, z); if (rh > y + CLIMB) return true; }
    for (const p of W.pyrs) if (pyrH(p, x, z) > y + PCLIMB) return true;
    for (const p of W.posts) { if (y > p.top) continue; const dx = x - p.x, dz = z - p.z, rr = p.r + rad * 0.6; if (dx * dx + dz * dz < rr * rr) return true; }
    return false;
  };
  // Pushes a circle (x, z, radius) out of anything solid at height y, so a rider can never stay stuck inside.
  W.pushOut = (x, z, y, rad = 0.45) => {
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      x = clamp(x, -LIM + rad, LIM - rad); z = clamp(z, -LIM + rad, LIM - rad);
      for (const s of W.solids) {
        if (x <= s.minX - rad || x >= s.maxX + rad || z <= s.minZ - rad || z >= s.maxZ + rad) continue;
        const dl = x - (s.minX - rad), dr = s.maxX + rad - x, dn = z - (s.minZ - rad), ds = s.maxZ + rad - z, m = Math.min(dl, dr, dn, ds);
        if (m === dl) x -= dl; else if (m === dr) x += dr; else if (m === dn) z -= dn; else z += ds; moved = true;
      }
      const rect = (cx, cz, ux, uz, hu, hv, low) => {
        const dx = x - cx, dz = z - cz, u = dx * ux + dz * uz, v = -dx * uz + dz * ux;
        if (Math.abs(u) >= hu + rad || Math.abs(v) >= hv + rad) return;
        const pu = hu + rad - Math.abs(u), pv = hv + rad - Math.abs(v);
        let nu = u, nv = v;
        if (pu < pv) nu = Math.sign(u || 1) * (hu + rad); else nv = Math.sign(v || 1) * (hv + rad);
        if (low && pu < pv && u < 0) return;   // the low end of a ramp is the way in
        x = cx + nu * ux - nv * uz; z = cz + nu * uz + nv * ux; moved = true;
      };
      for (const b of W.boxes) if (b.top > y + STEP) rect(b.cx, b.cz, b.ux, b.uz, b.hu, b.hv, false);
      for (const r of W.ramps) { const rh = rampH(r, x, z); if (rh > y + CLIMB) rect(r.cx, r.cz, r.ux, r.uz, r.L / 2, r.Wd / 2, false); }
      for (const p of W.pyrs) {   // flew into the side: out to the slope at your height
        if (pyrH(p, x, z) <= y + PCLIMB) continue;
        const dx = x - p.x, dz = z - p.z, edge = p.half * (1 - Math.max(0, y) / p.h) + 0.02;
        if (Math.abs(dx) >= Math.abs(dz)) x = p.x + Math.sign(dx || 1) * edge; else z = p.z + Math.sign(dz || 1) * edge; moved = true;
      }
      for (const p of W.posts) {
        if (y > p.top) continue;
        const dx = x - p.x, dz = z - p.z, rr = p.r + rad * 0.6, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.001, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
        x = p.x + nx * (rr + 0.01); z = p.z + nz * (rr + 0.01); moved = true;
      }
      if (!moved) break;
    }
    return { x, z };
  };
  W.inWater = (x, z) => W.water.some((w) => x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ);
  W.inWaterR = (x, z, r) => W.inWater(x - r, z) && W.inWater(x + r, z) && W.inWater(x, z - r) && W.inWater(x, z + r);
  const nearest = (list, pos) => list.reduce((b, s) => (!b || Math.hypot(s.pos.x - pos.x, s.pos.z - pos.z) < Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) ? s : b), null);
  W.nearestWater = (pos) => nearest(Object.values(W.boatSpots), pos);
  W.nearestLand = (pos) => nearest(Object.values(W.spawns), pos);
  W.blockedWalk = (x, z, pad) => W.blockedSolid(x, z, pad) || W.pyrAt(x, z, pad);
  W.zoneAt = (x, z) => W.zones.find((zn) => x >= zn.minX && x < zn.maxX && z >= zn.minZ && z < zn.maxZ);
  return W;
}

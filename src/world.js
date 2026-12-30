// The map: nine districts inspired by Indian places, joined by a road grid.
// Every landmark here is an original low-poly take, not a copy of the real building.
import * as THREE from 'three';
import { V, rand, randi, pick, clamp, hex, INK, toon, glow, lineMat, texMat, canvasTex, mesh, box, cyl, ball, limb,
  outlineThin, outlineMid, outlineThick, bakeWorld, bakeColored, bakeWhole, gradientMap, groundDetail, asphaltTex, waterNormal, tileUV } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildVehicle } from './vehicles.js';
import { createSignAtlas, jp, JP_FONT, styleAt } from './signs.js';
import { makeArchitecture } from './architecture.js';
import { buildExpansion } from './expansion.js';

export const T = 300;                 // district size
export const RX = [-750, -450, -150, 150, 250, 550, 850, 1150];   // 1150 bounds Roz Nagar, the everyday east side   // north-south roads; 150 and 250 run along both banks of the river
export const RIVER = { x0: 161, x1: 239 };   // the river through the city, between the Amdavad and stadium columns
export const RZ = [-1050, -750, -450, -150, 150, 450];   // east-west roads; the two southern ones bound the new south side
export const ROADS = RZ;
export const ROAD_W = 18;
export const LIMX = 1170, LIMZ = 470;   // LIMZ is the city's south and north edge
export const XMIN = -770, XMAX = 1170, ZMIN = -1070, ZCITY = 470, SEA_Z = 600, ZMAX = 1000;   // the beach runs from the last road to SEA_Z, then open sea
const SHIFT = (i) => (i >= 1 ? 100 : 0);   // districts east of the river sit 100 m further east
export const LIM = LIMZ;

export const POSTER_LINES = [
  'JUGAAD\nZINDABAD', 'CHILL\nMAAR', 'KYA SCENE\nHAI BHAI?', 'EK NUMBER\nSTUNT!', 'PURA SYSTEM\nHILA DIYA', 'TENSION\nNAHI LENE KA',
  'AUKAAT MEIN\nREH', 'OVERACTING\nKE PAISE KAAT', 'BHAI KYA KAR\nRAHA HAI TU?', 'SAB MOH MAYA\nHAI', 'HORN\nOK PLEASE',
  'MOYE\nMOYE', 'PAISA HI\nPAISA HOGA', 'SASTA\nNASHA', 'KHATARNAK\nRIDER', 'CHAI PE\nCHARCHA', 'BAS KAR\nPAGLE', 'JALWA HAI\nHAMARA',
];

export const POSTER_HINDI = ['जुगाड़\nज़िंदाबाद', 'चिल\nमार', 'क्या सीन\nहै भाई?', 'एक नंबर\nस्टंट!', 'पूरा सिस्टम\nहिला दिया', 'टेंशन\nनहीं लेने का', 'औकात में\nरह', 'ओवरएक्टिंग के\nपैसे काट', 'भाई क्या कर\nरहा है तू?',
  'सब मोह माया\nहै', 'हॉर्न\nओके प्लीज़', 'मोये\nमोये', 'पैसा ही\nपैसा होगा', 'सस्ता\nनशा', 'खतरनाक\nराइडर', 'चाय पे\nचर्चा', 'बस कर\nपगले', 'जलवा है\nहमारा'];

export function buildWorld(scene, { shadows = true } = {}) {
  const before = new Set(scene.children);
  const W = { solids: [], boxes: [], roofs: [], ramps: [], rails: [], posts: [], water: [], pyrs: [], loops: [], spawns: {}, boatSpots: {}, zones: [], anim: [] };

  // ---------- helpers ----------
  const pyrH = (p, x, z) => { const m = Math.max(Math.abs(x - p.x), Math.abs(z - p.z)); return m >= p.half ? -1 : p.h * (1 - m / p.half); };
  W.pyrAt = (x, z, pad = 0) => W.pyrs.some((p) => Math.abs(x - p.x) < p.half + pad && Math.abs(z - p.z) < p.half + pad);
  const solid = (minX, maxX, minZ, maxZ) => W.solids.push({ minX, maxX, minZ, maxZ });
  const post = (x, z, r = 0.4, top = 99) => { const o = { x, z, r, top }; W.posts.push(o); return o; };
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
  const segPlane = (w, d) => new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / 50)), Math.max(1, Math.ceil(d / 50)));   // enough vertices to follow the round world
  const groundMats = new Map();
  const groundMat = (color) => { if (!groundMats.has(color)) groundMats.set(color, new THREE.MeshToonMaterial({ color, map: groundDetail, gradientMap })); return groundMats.get(color); };
  function ground(g, cx, cz, w, d, color, y = 0.01) {
    const m = new THREE.Mesh(tileUV(segPlane(w, d), w, d, 7).rotateX(-Math.PI / 2), groundMat(color)); m.position.set(cx, y, cz); m.material.userData.noShadow = true; g.add(m); return m;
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
      const lines = line.split('\n');
      if (styleAt(i) === 'hi') {   // posters follow the sign mix: 45% Japanese-style, the rest Hindi or English
        const hl = POSTER_HINDI[i].split('\n'), longest = Math.max(...hl.map((l) => l.length));
        x.font = `800 ${Math.min(62, Math.floor(270 / Math.max(1, longest) * 1.6))}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
        hl.forEach((l, k) => { const y = h / 2 - 14 + (k - (hl.length - 1) / 2) * 62; x.lineWidth = 10; x.strokeStyle = '#1b1530'; x.strokeText(l, w / 2, y); x.fillStyle = '#fff'; x.fillText(l, w / 2, y); });
        x.font = '24px "Bangers", "Arial Black", sans-serif'; x.fillStyle = '#1b1530'; x.fillRect(w / 2 - 120, h - 46, 240, 30); x.fillStyle = '#fff'; x.fillText(lines.join(' '), w / 2, h - 30);
        return;
      }
      if (styleAt(i) === 'jp') {   // Japanese-style English, with the plain words in small type under it
        const jl = lines.map((l) => jp(l)), longest = Math.max(...jl.map((l) => l.length));
        x.font = `${Math.min(56, Math.floor(270 / Math.max(1, longest) * 1.05))}px ${JP_FONT}`;
        jl.forEach((l, k) => { const y = h / 2 - 18 + (k - (jl.length - 1) / 2) * 60; x.lineWidth = 10; x.strokeStyle = '#1b1530'; x.strokeText(l, w / 2, y); x.fillStyle = '#fff'; x.fillText(l, w / 2, y); });
        x.font = '24px "Bangers", "Arial Black", sans-serif'; x.fillStyle = '#1b1530'; x.fillRect(w / 2 - 120, h - 52, 240, 30); x.fillStyle = '#fff'; x.fillText(lines.join(' '), w / 2, h - 36);
        return;
      }
      x.font = `${lines.some((l) => l.length > 9) ? 44 : 56}px "Bangers", "Arial Black", sans-serif`;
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
  const ARCH = makeArchitecture({ W, boxGeoUV, edges });
  W.arch = ARCH;
  function house(g, cx, cz, w, d, h, wall = pick(PALETTE), extras = true, style = null) {
    const built = ARCH.build(g, cx, cz, w, d, h, wall, style);
    if (built != null) return built;
    const geo = boxGeoUV(w, h, d);
    const m = new THREE.Mesh(geo, facade(wall)); m.position.set(cx, h / 2, cz); g.add(m); edges(g, geo, m);
    g.add(box(w + 0.4, 0.6, d + 0.4, 0xf4ece2, cx, h + 0.3, cz, false));
    W.roofs.push({ minX: cx - w / 2 - 0.2, maxX: cx + w / 2 + 0.2, minZ: cz - d / 2 - 0.2, maxZ: cz + d / 2 + 0.2, top: h + 0.6 });   // a roof you can climb up to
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
  const tree = (x, z, type = Math.random() < 0.7 ? 'neem' : 'gulmohar') => { treeSpots[type].push({ x, z, post: post(x, z, 0.5, 3) }); };

  // ---------- road grid ----------
  const roadG = new THREE.Group();
  const asphalt = new THREE.MeshToonMaterial({ color: 0xbfc4d6, map: asphaltTex, gradientMap });
  {
    const spanX = XMAX - XMIN, spanZ = LIMZ - ZMIN, midX = (XMIN + XMAX) / 2, midZ = (LIMZ + ZMIN) / 2;
    for (const r of RX) {   // north-south
      const along = new THREE.Mesh(tileUV(new THREE.BoxGeometry(ROAD_W, 0.04, spanZ), ROAD_W, spanZ, 9), asphalt); along.position.set(r, 0.02, midZ); roadG.add(along);
      for (const s of [-1, 1]) roadG.add(box(0.25, 0.05, spanZ, 0xffffff, r + s * (ROAD_W / 2 - 0.6), 0.03, midZ, false));
    }
    for (const r of RZ) {   // east-west
      const across = new THREE.Mesh(tileUV(new THREE.BoxGeometry(spanX, 0.04, ROAD_W), spanX, ROAD_W, 9), asphalt); across.position.set(midX, 0.021, r); roadG.add(across);
      for (const s of [-1, 1]) roadG.add(box(spanX, 0.05, 0.25, 0xffffff, midX, 0.031, r + s * (ROAD_W / 2 - 0.6), false));
    }
    // yellow centre dashes, instanced
    const m4 = new THREE.Matrix4(), dash = [];
    for (const r of RX) for (let t = ZMIN; t <= LIMZ; t += 7) { if (!RZ.some((q) => Math.abs(t - q) < ROAD_W / 2 + 1)) dash.push(m4.clone().makeTranslation(r, 0.06, t)); }
    for (const r of RZ) for (let t = XMIN; t <= XMAX; t += 7) { if (!RX.some((q) => Math.abs(t - q) < ROAD_W / 2 + 1)) dash.push(m4.clone().makeRotationY(Math.PI / 2).setPosition(t, 0.06, r)); }
    const d = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 3).rotateX(-Math.PI / 2), glow(0xffd23f), dash.length);
    dash.forEach((m, i) => d.setMatrixAt(i, m)); scene.add(d);
    // street lamps along the main roads, instanced
    const lamps = [];
    for (const r of RX) for (let t = ZMIN + 20; t <= LIMZ - 20; t += 45) { if (!RZ.some((q) => Math.abs(t - q) < 14)) lamps.push([r - ROAD_W / 2 - 1, t, 1], [r + ROAD_W / 2 + 1, t, -1]); }
    for (const r of RZ) for (let t = XMIN + 20; t <= XMAX - 20; t += 45) { if (!RX.some((q) => Math.abs(t - q) < 14) && !(t > RIVER.x0 - 2 && t < RIVER.x1 + 2)) lamps.push([t, r - ROAD_W / 2 - 1, 2], [t, r + ROAD_W / 2 + 1, -2]); }
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7, 6).translate(0, 3.5, 0);
    const headGeo = new THREE.BoxGeometry(2.2, 0.2, 0.5).translate(1.0, 6.9, 0);
    const poles = new THREE.InstancedMesh(poleGeo, toon(0x5a6080), lamps.length), heads = new THREE.InstancedMesh(headGeo, new THREE.MeshToonMaterial({ color: 0xfffbe6, gradientMap, emissive: 0xffd27a, emissiveIntensity: 0 }), lamps.length);
    lamps.forEach(([x, z, dir], i) => {
      const rot = dir === 1 ? 0 : dir === -1 ? Math.PI : dir === 2 ? -Math.PI / 2 : Math.PI / 2;
      m4.makeRotationY(rot).setPosition(x, 0, z); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); post(x, z, 0.35, 7).brk = { kind: 'lamp', meshes: [poles, heads], i };
    });
    poles.castShadow = true; scene.add(poles, heads);
    W.lamps = { heads, spots: lamps.map(([x, z, dir]) => { const rot = dir === 1 ? 0 : dir === -1 ? Math.PI : dir === 2 ? -Math.PI / 2 : Math.PI / 2; return { x: x + Math.cos(rot) * 1.6, z: z - Math.sin(rot) * 1.6 }; }) };
  }
  // road graph for traffic: intersections of the grid
  const nodes = [];
  for (const x of RX) for (const z of RZ) nodes.push({ x, z, adj: [] });
  const nodeAt = (x, z) => nodes.find((n) => n.x === x && n.z === z);
  for (const n of nodes) for (const m of nodes) {
    if (n === m) continue;
    const same = (n.x === m.x && Math.abs(RZ.indexOf(n.z) - RZ.indexOf(m.z)) === 1) || (n.z === m.z && Math.abs(RX.indexOf(n.x) - RX.indexOf(m.x)) === 1);
    if (same) n.adj.push(m);
  }
  W.road = { nodes, nodeAt };
  bakeWorld(roadG, scene, shadows);

  // ---------- districts ----------
  const DIST_MIX = {
    amdavad: [['pol', 75], ['classic', 25]], jaisalmer: [['haveli', 1]], goa: [['goan', 1]],
    mall: [['glass', 40], ['deco', 35], ['modern', 25]], fashion: [['deco', 45], ['modern', 30], ['classic', 25]], food: [['deco', 30], ['chawl', 30], ['classic', 40]],
    hospital: [['modern', 50], ['colonial', 30], ['glass', 20]], station: [['colonial', 70], ['deco', 30]], roznagar: [['chawl', 45], ['classic', 30], ['modern', 25]],
    indiagate: [['colonial', 1]], school: [['colonial', 50], ['modern', 50]],
    polgali: [['pol', 1]], sonabazaar: [['haveli', 1]], rangmohalla: [['goan', 1]], ghats: [['haveli', 40], ['pol', 30], ['classic', 30]],
  };
  const district = (name, i, j, groundColor, fn, label) => {
    const g = new THREE.Group(), cx = i * T + SHIFT(i), cz = j * T;
    ARCH.mix = DIST_MIX[name] || null;
    ground(g, cx, cz, T - ROAD_W, T - ROAD_W, groundColor);
    W.zones.push({ name, label, color: groundColor, cx, cz, minX: cx - T / 2, maxX: cx + T / 2, minZ: cz - T / 2, maxZ: cz + T / 2 });
    fn(g, cx, cz);
    ARCH.mix = null;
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
    const water = new THREE.Mesh(tileUV(segPlane(T - ROAD_W - 4, RZ1 - RZ0), T, RZ1 - RZ0, 14).rotateX(-Math.PI / 2), waterMat(0x2a9fe0)); water.position.set(cx, 0.08, (RZ0 + RZ1) / 2); scene.add(water);
    W.water.push({ minX: cx - T / 2 + ROAD_W / 2 - 0.5, maxX: BX0, minZ: RZ0, maxZ: RZ1 }, { minX: BX1, maxX: cx + IN, minZ: RZ0, maxZ: RZ1 });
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
    const sea = new THREE.Mesh(tileUV(segPlane(T - ROAD_W, cz + IN - SEA), T - ROAD_W, cz + IN - SEA, 14).rotateX(-Math.PI / 2), waterMat(0xffffff, waterTex)); sea.position.set(cx, 0.08, (SEA + cz + IN) / 2);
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

  // =====================================================================
  // The wider city: six new districts east and west of the old map
  // =====================================================================
  const SIGNS = createSignAtlas(); W.signs = SIGNS;
  W.shops = []; W.pads = [];
  const shop = (x, z, name, lines, r = 7) => W.shops.push({ x, z, name, lines, r, cd: 0 });
  const signAt = (g, text, x, y, z, rotY, w = 4, h = 2, opts) => { const m = SIGNS.board(text, w, h, opts); m.position.set(x, y, z); m.rotation.y = rotY; g.add(m); return m; };
  // a small baked person for shopkeepers, guards and stall owners
  const SKINS2 = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
  function person(g, x, z, rotY, shirt = pick(PALETTE), apron = null) {
    const p = new THREE.Group(), skin = pick(SKINS2);
    p.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8).translate(-0.1, 0.43, 0), 0x2a2540), mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8).translate(0.1, 0.43, 0), 0x2a2540));
    p.add(mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.6, 10).scale(1, 1, 0.65).translate(0, 1.15, 0), shirt));
    if (apron) p.add(mesh(new THREE.BoxGeometry(0.3, 0.5, 0.02).translate(0, 1.05, -0.15), apron, { outline: false }));
    for (const sx of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.55, 8).translate(0, -0.27, 0), shirt); a.position.set(sx * 0.27, 1.42, 0); a.rotation.x = -0.5; a.rotation.z = sx * 0.12; p.add(a); }
    p.add(mesh(new THREE.SphereGeometry(0.15, 12, 10), skin).translateY(1.62));
    p.add(mesh(new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), pick([0x1a1626, 0x2a2238, 0x3b2a20])).translateY(1.65));
    for (const sx of [-0.05, 0.05]) p.add(mesh(new THREE.SphereGeometry(0.025, 6, 6).scale(1, 1.4, 0.6), INK, { outline: false }).translateX(sx).translateY(1.64).translateZ(-0.14));
    const b = bakeColored(p); b.position.set(x, 0, z); b.rotation.y = rotY; g.add(b); post(x, z, 0.35, 2);
    return b;
  }
  // parked cars: baked lookalikes in rows; each one is solid
  const parkedModels = ['car800', 'lord', 'dabba', 'car800', 'lord'].map((t, i) => ({ t, c: [0xff4f6d, 0x2ec4ff, 0xffffff, 0xffd23f, 0x7ed957][i] }));
  // cars in car parks: drawn as instances (one set per model), so each one can be taken: press the door next to it
  const lotModels = parkedModels.map((pm) => { const v = buildVehicle(pm.t, pm.c); return { ...pm, v, baked: bakeWhole(v.group), list: [] }; });
  W.lotCars = []; W.gatePlanes = [];
  function parked(g, x, z, rotY) {
    const lm = pick(lotModels), v = lm.v; void g;
    const L = (v.length || 3.6) / 2 + 0.2, Wd = (v.width || 1.6) / 2 + 0.2, along = Math.abs(Math.sin(rotY)) > 0.5;
    const sol = { minX: x - (along ? L : Wd), maxX: x + (along ? L : Wd), minZ: z - (along ? Wd : L), maxZ: z + (along ? Wd : L), vehicle: true }; W.solids.push(sol);
    const car = { type: lm.t, color: lm.c, pos: V(x, 0, z), heading: rotY, len: v.length || 3.6, sol, lm, k: lm.list.length, taken: false };
    lm.list.push(car); W.lotCars.push(car);
  }
  function buildLotCars() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), up = V(0, 1, 0);
    for (const lm of lotModels) {
      if (!lm.list.length) continue;
      lm.meshes = [];
      lm.baked.updateMatrixWorld(true);
      lm.baked.traverse((o) => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, lm.list.length); im.userData.local = o.matrixWorld.clone();
        lm.list.forEach((c, k) => { m4.compose(c.pos, q.setFromAxisAngle(up, c.heading), one).multiply(im.userData.local); im.setMatrixAt(k, m4); });
        im.userData.noCull = true; im.computeBoundingSphere(); im.castShadow = !o.userData.ink && !o.material.transparent; scene.add(im); lm.meshes.push(im);
      });
    }
  }
  W.takeLotCar = (car) => {   // the car leaves the car park with you
    car.taken = true; const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const im of car.lm.meshes || []) { im.setMatrixAt(car.k, zero); im.instanceMatrix.needsUpdate = true; }
    const i = W.solids.indexOf(car.sol); if (i >= 0) W.solids.splice(i, 1);
  };
  function stall(g, x, z, rotY, name, color, lines, apron = 0xffffff) {
    const fx = -Math.sin(rotY), fz = -Math.cos(rotY);   // the way the counter faces
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rotY;
    c.add(box(3.4, 1.1, 1.2, color, 0, 0.55, 0));                                   // counter
    c.add(box(3.4, 0.08, 1.4, 0xf4ece2, 0, 1.14, 0, false));
    for (const sx of [-1.6, 1.6]) c.add(cyl(0.06, 0.06, 2.6, 0xd8d0c4, sx, 1.3, 0.55, 6, false));
    const roof = box(3.9, 0.12, 2.2, color, 0, 2.65, -0.1); roof.rotation.x = 0.18; c.add(roof);
    for (let k = 0; k < 4; k++) c.add(box(0.95, 0.3, 0.05, k % 2 ? 0xffffff : color, -1.45 + k * 0.97, 2.4, -1.15, false));   // striped flap
    for (let k = 0; k < 3; k++) c.add(cyl(0.22, 0.2, 0.25, pick([0xc0392b, 0xffd23f, 0x7ed957, 0xff9933]), -1 + k, 1.3, -0.1, 10, false));   // pots and trays
    g.add(c); solid(x - 2, x + 2, z - 2, z + 2);
    const SB = ['#ff3d7f', '#2ec4ff', '#ff9933', '#7ed957', '#9b5de5'], hsh = [...name].reduce((h, ch) => h + ch.charCodeAt(0), 0);
    signAt(g, name, x + fx * 0.75, 3.35, z + fz * 0.75, rotY + Math.PI, 3.2, 1.6, { bg: SB[hsh % SB.length] });
    person(g, x - fx * 1.1, z - fz * 1.1, rotY, pick(PALETTE), apron);
    shop(x + fx * 2.5, z + fz * 2.5, name, lines);
  }
  function plainBox(g, w, h, d, color, x, z, y0 = 0) { const geo = boxGeoUV(w, h, d), m = new THREE.Mesh(geo, facade(color)); m.position.set(x, y0 + h / 2, z); g.add(m); edges(g, geo, m); solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2); W.roofs.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: y0 + h }); return m; }
  function paint(g, w, d, color, x, z, y = 0.03) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), toon(color)); m.position.set(x, y, z); m.material.userData.noShadow = true; g.add(m); return m; }
  function bench(g, x, z, rotY) { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rotY; b.add(box(1.8, 0.1, 0.5, 0xb07a4a, 0, 0.5, 0, false)); b.add(box(1.8, 0.5, 0.08, 0xb07a4a, 0, 0.8, 0.22, false)); for (const sx of [-0.8, 0.8]) b.add(box(0.08, 0.5, 0.5, 0x3b3550, sx, 0.25, 0, false)); g.add(b); post(x, z, 0.6, 1); }
  function bunting(g, ax, az, bx, bz, y) {   // flags strung across a street
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.2);
    g.add(limb(V(ax, y, az), V(bx, y, bz), 0.02, toon(0xffffff), false));
    for (let k = 1; k < n; k++) { const t = k / n, f = mesh(new THREE.ConeGeometry(0.28, 0.55, 3).rotateX(Math.PI), pick([0xff3d7f, 0xffd23f, 0x2ec4ff, 0x7ed957, 0xff9933]), { outline: false }); f.position.set(ax + (bx - ax) * t, y - 0.3 - Math.sin(t * Math.PI) * 0.6, az + (bz - az) * t); f.rotation.y = Math.atan2(bx - ax, bz - az); g.add(f); }
  }

  // City Mall: a big glass mall, a busy car park, a multi-level parking deck to jump off, shoppers coming and going
  district('mall', 2, -1, 0xd9d4cc, (g, cx, cz) => {
    const mz = cz - 75, MW = 130, MD = 56, MH = 22;
    plainBox(g, MW, MH, MD, 0xbfe3ff, cx, mz);
    g.add(box(MW + 2, 1, MD + 2, 0xf4ece2, cx, MH + 0.5, mz, false));
    const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), new THREE.MeshToonMaterial({ color: 0x7fd3ff, gradientMap, emissive: 0x2a6fd1, emissiveIntensity: 0.25 })); glassFront.position.set(cx, 7, mz + MD / 2 + 0.06); g.add(glassFront);
    for (let k = -5; k <= 5; k++) g.add(box(0.3, 12, 0.3, 0xffffff, cx + k * 6, 7, mz + MD / 2 + 0.2, false));
    g.add(box(30, 0.6, 8, 0xff3d7f, cx, 6.5, mz + MD / 2 + 4)); for (const sx of [-14, 14]) g.add(cyl(0.3, 0.3, 6.2, 0xf4ece2, cx + sx, 3.1, mz + MD / 2 + 7.5, 8)), post(cx + sx, mz + MD / 2 + 7.5, 0.4, 7);   // entrance canopy
    signAt(g, 'City Mall', cx, MH - 4, mz + MD / 2 + 0.3, 0, 26, 9, { bg: '#ff3d7f', style: 'jp' });
    signAt(g, 'Cinema', cx - 48, 15, mz + MD / 2 + 0.3, 0, 12, 5, { bg: '#1b1530', fg: '#ffd23f', style: 'en' });
    signAt(g, 'Food Court', cx + 48, 15, mz + MD / 2 + 0.3, 0, 12, 5, { bg: '#ff9933', style: 'jp' });
    signAt(g, 'Big Sale', cx - 30, 3, mz + MD / 2 + 0.3, 0, 6, 3, { bg: '#ffd23f', fg: '#ff3d7f' }); signAt(g, 'Shoes', cx + 30, 3, mz + MD / 2 + 0.3, 0, 6, 3, { bg: '#2ec4ff' });
    person(g, cx - 6, mz + MD / 2 + 3, Math.PI, 0x2a2540); person(g, cx + 6, mz + MD / 2 + 3, Math.PI, 0x2a2540);   // guards
    shop(cx, mz + MD / 2 + 6, 'Mall guard', ['Bag check karwao, madam!', 'Bhai, cycle andar allowed nahi hai', 'Sale third floor pe hai', 'Gaadi parking mein lagao!']);
    // car park: painted bays, rows of cars, a pay booth
    const pz0 = cz - 30, pz1 = cz + 60;
    paint(g, 220, pz1 - pz0, 0x55596b, cx, (pz0 + pz1) / 2, 0.04);
    for (let row = 0; row < 4; row++) {
      const z = pz0 + 12 + row * 22;
      for (let k = -9; k <= 9; k++) {
        paint(g, 0.2, 5, 0xffffff, cx + k * 4.2 - 2.1, z, 0.06);
        if (Math.random() < 0.62) parked(g, cx + k * 4.2, z, row % 2 ? Math.PI : 0);
      }
    }
    signAt(g, 'Parking', cx - 104, 4, pz0 + 2, Math.PI / 2, 5, 2.5, { bg: '#2a6fd1' });
    plainBox(g, 4, 3, 3, 0xffd23f, cx - 100, pz1 - 6); person(g, cx - 97.5, pz1 - 6, -Math.PI / 2, 0x2a6fd1);
    shop(cx - 95, pz1 - 6, 'Parking booth', ['Parking ke 40 rupaye, bhai', 'Ticket sambhal ke rakhna', 'Bike idhar side lagao']);
    // multi-level parking deck with ramps: ride up and fly off the top
    const dx0 = cx + 85, dz0 = cz + 20;
    deck(g, dx0, dz0, 16, 20, 5, 0x8a90a6); deck(g, dx0, dz0 - 6, 16, 14, 10, 0x9aa0b6);
    ramp(g, dx0 - 28, dz0 + 10, 1, 0, 24, 8, 5, 0xc9c0b2);
    ramp(g, dx0 - 4, dz0 + 33, 0, -1, 26, 8, 5, 0xc9c0b2);
    ramp(g, dx0 + 8, dz0 + 26, 0, -1, 36, 7, 10, 0xb0a898);   // a long one straight up to the top level
    signAt(g, 'Parking', dx0 - 16.1, 8, dz0, -Math.PI / 2, 6, 3, { bg: '#2a6fd1' });
    // a fountain plaza with benches and an ice cream cart
    g.add(cyl(6, 6.5, 0.8, 0xd8d0c4, cx, 0.4, cz + 75, 24)); const fw = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.1, 24), waterMat(0x4fc3ff)); fw.position.set(cx, 0.82, cz + 75); scene.add(fw);
    g.add(cyl(0.5, 0.8, 3, 0xf4ece2, cx, 1.5, cz + 75, 12)); post(cx, cz + 75, 6.6, 0.8);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; bench(g, cx + Math.cos(a) * 11, cz + 75 + Math.sin(a) * 11, -a + Math.PI / 2); }
    stall(g, cx + 30, cz + 90, Math.PI / 2, 'Ice Cream', 0xff9ec7, ['Kulfi ya cone, bhaiya?', 'Mango flavour khatam, sorry', 'Do scoop lo, ek free!']);
    stall(g, cx - 30, cz + 90, -Math.PI / 2, 'Coffee', 0x8a5a3a, ['Cold coffee extra cream?', 'Cappuccino 180 ka hai, mall hai bhai', 'Naam kya likhu cup pe?']);
    for (let k = 0; k < 10; k++) tree(cx - 120 + k * 26, cz + 120);
    loop(cx - 30, pz0 - 2, cx + 30, mz + MD / 2 + 9, 6); loop(cx - 100, pz0 + 5, cx + 100, pz1 - 4, 3); loop(cx - 20, cz + 64, cx + 20, cz + 98, 3);
    W.spawns.mall = { name: 'City Mall', pos: V(cx - 62, 0, cz + 110), heading: 0 };
  }, 'City Mall');

  // Food Street: a long lane of stalls, plastic chairs, and hungry crowds
  district('food', 2, 0, 0xd8cfc0, (g, cx, cz) => {
    const FOOD = [
      ['Pav Bhaji', 0xff9933, ['Garma garam pav bhaji, butter extra!', 'Do pav aur do, bhai?', 'Amul maar ke banaya hai']],
      ['Pani Puri', 0x7ed957, ['Teekha ya meetha, bhaiya?', 'Ek aur sukha puri free!', 'Paani mein pudina daala hai']],
      ['Vada Pav', 0xffd23f, ['Mumbai ka asli vada pav!', 'Chutney teekhi hai, sambhal ke', 'Ek vada pav, ek cutting?']],
      ['Dosa', 0xc9a45a, ['Masala dosa ya mysore?', 'Sambhar refill free hai', 'Ghee roast special aaj']],
      ['Chai', 0x8a5a3a, ['Cutting chai, das rupaye!', 'Adrak waali ya elaichi?', 'Bun maska bhi le lo']],
      ['Chaat', 0xff6fa5, ['Dahi puri mast hai aaj', 'Sev extra daal du?', 'Papdi chaat, full plate']],
      ['Momos', 0xffffff, ['Steam ya fried?', 'Red chutney bahut teekhi hai', 'Tandoori momos try karo']],
      ['Biryani', 0xe0a030, ['Handi biryani, ekdum fresh', 'Raita free hai', 'Leg piece khatam ho gaya, sorry']],
      ['Kulfi', 0xff9ec7, ['Matka kulfi, ekdum thandi', 'Kesar pista ya malai?', 'Falooda bhi milega']],
      ['Juice', 0x40c4b0, ['Ganne ka juice, nimbu daal ke?', 'Mosambi fresh hai', 'Glass ya bottle?']],
      ['Pizza', 0xff4f6d, ['Desi pizza, paneer tikka topping', 'Cheese burst extra 50', 'Ek slice bhi milta hai']],
      ['Gola', 0x5ab9ff, ['Kala khatta ya rose?', 'Malai gola special!', 'Jaldi khao, pighal jayega']],
    ];
    const SL = 20;   // stall spacing along the lane
    for (let k = 0; k < 24; k++) {   // stalls on both sides of the lane, every 20 metres
      const side = k % 2 ? 1 : -1, x = cx - 115 + Math.floor(k / 2) * SL, z = cz + side * 9, [name, col, lines] = FOOD[(k * 5) % FOOD.length];
      stall(g, x, z, side > 0 ? 0 : Math.PI, name, col, lines);
    }
    paint(g, 250, 14, 0xb9b2aa, cx, cz, 0.04);   // the lane
    for (let k = 0; k < 7; k++) { const x = cx - 105 + k * 35, z = cz + (k % 2 ? 2.5 : -2.5); g.add(cyl(0.9, 0.9, 0.06, 0xc0392b, x, 0.8, z, 12, false)); g.add(cyl(0.08, 0.1, 0.8, 0xc0392b, x, 0.4, z, 6, false)); for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2; g.add(box(0.45, 0.45, 0.45, 0xc0392b, x + Math.cos(a) * 1.4, 0.23, z + Math.sin(a) * 1.4, false)); } post(x, z, 1.6, 1); }
    for (let k = 0; k < 7; k++) {   // restaurants and homes right behind the stalls
      for (const side of [-1, 1]) { const x = cx - 108 + k * 36, z = cz + side * 34; house(g, x, z, 30, 24, rand(8, 14)); solid(x - 15, x + 15, z - 12, z + 12); signAt(g, pick(['Restaurant', 'Dhaba', 'Sweets', 'Bakery', 'Thali', 'Cafe', 'Biryani House']), x, 7, z - side * 12.1, side > 0 ? Math.PI : 0, 10, 4.5, { bg: pick(['#ff3d7f', '#ff9933', '#9b5de5', '#2e9e5b']) }); }
    }
    const gate = new THREE.Group(); gate.position.set(cx - 128, 0, cz); g.add(gate);
    for (const sz of [-8, 8]) { gate.add(box(1.2, 8, 1.2, 0xff9933, 0, 4, sz)); post(cx - 128, cz + sz, 0.9, 9); }
    gate.add(box(1.4, 2.2, 18, 0xff9933, 0, 8.6, 0)); signAt(g, 'Food Street', cx - 128.8, 8.6, cz, -Math.PI / 2, 14, 3.4, { bg: '#ffd23f', fg: '#ff3d7f', style: 'hi' });
    for (let k = 0; k < 12; k++) bunting(g, cx - 110 + k * 20, cz - 12, cx - 110 + k * 20, cz + 12, 5.6);
    loop(cx - 125, cz - 5, cx + 125, cz + 5, 10); loop(cx - 125, cz + 48, cx + 125, cz + 58, 2); loop(cx - 125, cz - 58, cx + 125, cz - 48, 2);
    W.spawns.food = { name: 'Food Street', pos: V(cx - 140, 0, cz), heading: -Math.PI / 2 };
  }, 'Food Street');

  // Fashion Street: racks of clothes, mannequins, SALE banners and boutiques
  district('fashion', 2, 1, 0xe6d0d8, (g, cx, cz) => {
    const CLOTH = [0xff3d7f, 0x2ec4ff, 0xffd23f, 0x7ed957, 0x9b5de5, 0xff9933, 0xffffff, 0x1b1530, 0xc0392b];
    const SHOPS = [['Jeans', ['Slim fit ya baggy?', 'Original hai bhai, 100%!', 'Last piece hai, le lo']], ['Sarees', ['Banarasi silk, madam!', 'Shaadi ke liye perfect', 'Ye colour aap pe jachega']],
      ['Kurtas', ['Festive collection aa gaya', 'Size M khatam, L try karo', 'Do lo, discount dunga']], ['Shoes', ['Sports ya formal?', 'Size bataiye', 'Ye wala bahut bik raha hai']],
      ['T-Shirts', ['Teen sau ka teen!', 'Anime print bhi hai', 'Oversize trend mein hai']], ['Bags', ['Leather jaisa dikhta hai', 'Bolo kitne mein loge?', 'Final 500, aur kam nahi']],
      ['Jewellery', ['Oxidised jhumke dekho', 'Matching set bhi hai', 'Ye bilkul gold jaisa lagta hai']], ['Sale', ['Flat 50% off!', 'Sab kuch 199 mein!', 'Aaj last day hai sale ka']]];
    for (let k = 0; k < 16; k++) {
      const side = k % 2 ? 1 : -1, z = cz - 115 + Math.floor(k / 2) * 30, x = cx + side * 10, [name, lines] = SHOPS[k % SHOPS.length];
      const rot = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      stall(g, x, z, rot, name, pick(CLOTH), lines, null);
      for (let r = 0; r < 2; r++) {   // a clothes rack beside each stall
        const rz = z + (r ? 4 : -4), rx = x - side * 0.5; g.add(limb(V(rx - 0.0, 1.8, rz - 1.2), V(rx, 1.8, rz + 1.2), 0.03, toon(0xd8d0c4), false));
        for (let h = 0; h < 6; h++) g.add(box(0.5, 0.9, 0.06, pick(CLOTH), rx, 1.3, rz - 1 + h * 0.4, false));
        post(rx, rz, 1.3, 2);
      }
    }
    for (let k = 0; k < 6; k++) {   // mannequins in a row
      const z = cz - 100 + k * 40, x = cx + (k % 2 ? 22 : -22), c = pick(CLOTH), m = new THREE.Group();
      m.add(mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.2, 10).translate(0, 1.2, 0), c)); m.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), 0xf4ece2).translateY(2)); m.add(cyl(0.04, 0.3, 0.6, 0x3b3550, 0, 0.3, 0, 8, false));
      m.position.set(x, 0, z); g.add(m); post(x, z, 0.4, 2.2);
    }
    paint(g, 14, 260, 0xd9c7d0, cx, cz, 0.04);
    for (let k = 0; k < 7; k++) { bunting(g, cx - 14, cz - 110 + k * 36, cx + 14, cz - 110 + k * 36, 6); }
    for (let k = 0; k < 6; k++) {   // boutiques behind the stalls
      for (const side of [-1, 1]) { const x = cx + side * 60, z = cz - 110 + k * 44; house(g, x, z, 34, 28, rand(9, 16)); solid(x - 17, x + 17, z - 14, z + 14); signAt(g, pick(['Boutique', 'Fashion', 'Style', 'Trends', 'Desi Look', 'Sale']), x - side * 17.1, 6, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, 10, 4.5, { bg: pick(['#ff3d7f', '#9b5de5', '#2ec4ff', '#ffd23f']) }); }
    }
    signAt(g, 'Fashion Street', cx, 11, cz - 128, 0, 16, 4, { bg: '#9b5de5', style: 'jp' });
    for (const sx of [-9, 9]) { g.add(box(1.2, 11, 1.2, 0x9b5de5, cx + sx, 5.5, cz - 128)); post(cx + sx, cz - 128, 0.9, 12); }
    loop(cx - 4, cz - 125, cx + 4, cz + 125, 9); loop(cx - 30, cz - 125, cx - 24, cz + 125, 2); loop(cx + 24, cz - 125, cx + 30, cz + 125, 2);
    W.spawns.fashion = { name: 'Fashion Street', pos: V(cx, 0, cz - 140), heading: Math.PI };
  }, 'Fashion Street');

  // Hospital: white wings with red crosses, an ambulance at Emergency, a rooftop helipad you can ride up to
  district('hospital', -2, -1, 0xcfe3d4, (g, cx, cz) => {
    const hz = cz - 50;
    plainBox(g, 90, 18, 26, 0xf4f6fb, cx, hz); plainBox(g, 24, 26, 60, 0xf4f6fb, cx - 45, hz + 5); plainBox(g, 24, 26, 60, 0xf4f6fb, cx + 45, hz + 5);
    for (const [x, y, z] of [[cx, 21, hz + 13.2], [cx - 45, 29, hz + 35.2], [cx + 45, 29, hz + 35.2]]) { g.add(box(5, 1.4, 0.4, 0xe0202e, x, y, z, false)); g.add(box(1.4, 5, 0.4, 0xe0202e, x, y, z, false)); }
    signAt(g, 'Hospital', cx, 15, hz + 13.3, 0, 22, 6, { bg: '#ffffff', fg: '#e0202e', style: 'hi' });
    signAt(g, 'Emergency', cx + 20, 6, hz + 13.3, 0, 10, 3.5, { bg: '#e0202e', style: 'en' });
    signAt(g, 'Pharmacy', cx - 20, 6, hz + 13.3, 0, 10, 3.5, { bg: '#2e9e5b' });
    g.add(box(16, 0.5, 9, 0xe0202e, cx + 20, 4.5, hz + 18)); for (const sx of [-7, 7]) { g.add(cyl(0.25, 0.25, 4.4, 0xffffff, cx + 20 + sx, 2.2, hz + 22, 8, false)); post(cx + 20 + sx, hz + 22, 0.4, 5); }
    // the ambulance: a white van with a red stripe and a blinking light bar
    const amb = buildVehicle('dabba', 0xffffff), ab = bakeWhole(amb.group); ab.position.set(cx + 20, 0, hz + 24); ab.rotation.y = Math.PI / 2; g.add(ab); solid(cx + 17.5, cx + 22.5, hz + 22.6, hz + 25.4);
    g.add(box(0.05, 0.4, 3.6, 0xe0202e, cx + 20 - 0.85, 1.1, hz + 24, false)); g.add(box(0.05, 0.4, 3.6, 0xe0202e, cx + 20 + 0.85, 1.1, hz + 24, false));
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.4), new THREE.MeshBasicMaterial({ color: 0xff2030 })), blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.4), new THREE.MeshBasicMaterial({ color: 0x2e6bff }));
    red.position.set(cx + 20, 2.25, hz + 24.4); blue.position.set(cx + 20, 2.25, hz + 23.6); scene.add(red, blue);
    W.anim.push(() => { const on = Math.floor(performance.now() / 250) % 2 === 0; red.visible = on; blue.visible = !on; });
    person(g, cx + 15, hz + 22, Math.PI / 2, 0xffffff); person(g, cx - 18, hz + 16, 0, 0x5ab9ff);
    shop(cx + 16, hz + 26, 'Ward boy', ['Ambulance ke saamne gaadi mat lagao!', 'Emergency idhar se, bhai', 'Dheere chalao, yahan log bimaar hain']);
    shop(cx - 20, hz + 18, 'Pharmacy', ['Parchi dikhao, dawai milegi', 'Generic wala sasta hai', 'Bandage bhi chahiye? Stunt karte ho na']);
    // helipad deck with ramps
    const px = cx, pz = cz + 55; deck(g, px, pz, 14, 14, 4, 0x8a90a6); paint(g, 20, 20, 0x5a6080, px, pz, 4.03);
    for (const [w, d, x, z] of [[1.2, 10, px - 3, pz], [1.2, 10, px + 3, pz], [6, 1.2, px, pz]]) paint(g, w, d, 0xffffff, x, z, 4.05);
    ramp(g, px - 24, pz, 1, 0, 20, 8, 4, 0xc9c0b2); ramp(g, px + 24, pz, -1, 0, 20, 8, 4, 0xc9c0b2);
    for (let k = 0; k < 12; k++) { tree(cx - 120 + k * 22, cz + 110); if (k % 3 === 0) bench(g, cx - 110 + k * 22, cz + 100, Math.PI); }
    // a medical college and staff quarters, so the campus feels lived in
    for (let k = 0; k < 4; k++) { const z = cz - 105 + k * 42; house(g, cx + 108, z, 26, 30, rand(10, 16), pick([0xf4ece2, 0xb6e35a, 0x5ab9ff])); solid(cx + 95, cx + 121, z - 15, z + 15); house(g, cx - 108, z, 26, 30, rand(10, 16), pick([0xfff3e0, 0xffd23f, 0xb39ddb])); solid(cx - 121, cx - 95, z - 15, z + 15); }
    signAt(g, 'Medical College', cx + 94.9, 6, cz - 63, -Math.PI / 2, 10, 4, { bg: '#2a6fd1', style: 'en' }); signAt(g, 'Staff Quarters', cx - 94.9, 6, cz - 63, Math.PI / 2, 10, 4, { bg: '#2e9e5b', style: 'hi' });
    for (let k = 0; k < 10; k++) { tree(cx - 85, cz - 10 + k * 10); tree(cx + 85, cz - 10 + k * 10); }
    stall(g, cx - 40, cz + 20, Math.PI / 2, 'Chai', 0x8a5a3a, ['Mareez ke saath aaye ho? Chai pi lo', 'Visiting hours chaar baje se', 'Biscuit bhi hai, parle-G']);
    stall(g, cx - 40, cz + 36, Math.PI / 2, 'Juice', 0x40c4b0, ['Mausambi juice, mareez ke liye best', 'Nariyal paani bhi hai', 'Taaza hai, abhi nikala']);
    for (let k = 0; k < 8; k++) parked(g, cx - 60 + k * 5, cz + 10, 0);
    loop(cx - 50, hz + 16, cx + 50, cz + 30, 5); loop(cx - 120, cz + 90, cx + 120, cz + 105, 2);
    W.spawns.hospital = { name: 'City Hospital', pos: V(cx - 80, 0, cz + 80), heading: 0 };
  }, 'City Hospital');

  // Fun Game Zone: Ferris wheel, carousel, bounce pads, a skate bowl and game stalls
  district('funzone', -2, 0, 0xe9dcc8, (g, cx, cz) => {
    // Ferris wheel (animated, so it lives outside the baked group)
    const fx = cx - 70, fz = cz - 60, R = 18, wheel = new THREE.Group(); wheel.position.set(fx, R + 4, fz); scene.add(wheel);
    const rimM = toon(0xff3d7f), spokeM = toon(0xffffff);
    wheel.add(mesh(new THREE.TorusGeometry(R, 0.35, 8, 48), rimM)); wheel.add(mesh(new THREE.TorusGeometry(R * 0.55, 0.25, 8, 36), toon(0xffd23f)));
    const cabins = [];
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2; wheel.add(limb(V(0, 0, 0), V(Math.cos(a) * R, Math.sin(a) * R, 0), 0.12, spokeM, false));
      const cab = new THREE.Group(); cab.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); wheel.add(cab);
      cab.add(mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8).translate(0, -1.4, 0), pick([0x2ec4ff, 0x7ed957, 0xffd23f, 0xff9933, 0x9b5de5]))); cab.add(cyl(0.05, 0.05, 0.7, 0x3b3550, 0, -0.35, 0, 6, false)); cabins.push(cab);
    }
    for (const sz of [-2.5, 2.5]) for (const sx of [-1, 1]) { g.add(limb(V(fx, R + 4, fz + sz), V(fx + sx * 9, 0, fz + sz), 0.45, toon(0xf4ece2))); post(fx + sx * 9, fz + sz, 0.6, 99); }
    W.anim.push((dt) => { wheel.rotation.z += dt * 0.12; for (const c of cabins) c.rotation.z = -wheel.rotation.z; });
    signAt(g, 'Ferris Wheel', fx, 3, fz + 12, 0, 8, 3, { bg: '#ff3d7f' });
    shop(fx, fz + 10, 'Ride operator', ['Ticket 50 ka, upar se pura sheher dikhta hai!', 'Bacche aage, bade peeche', 'Daro mat, ekdum safe hai']);
    // carousel
    const kx = cx + 40, kz = cz - 60, caro = new THREE.Group(); caro.position.set(kx, 0, kz); scene.add(caro);
    caro.add(mesh(new THREE.CylinderGeometry(9, 9, 0.6, 32).translate(0, 0.3, 0), toon(0xffd23f)));
    caro.add(mesh(new THREE.ConeGeometry(10, 3.5, 24).translate(0, 7.2, 0), toon(0xff3d7f))); caro.add(cyl(0.6, 0.6, 6, 0xffffff, 0, 3.3, 0, 12));
    const horses = [];
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, hgrp = new THREE.Group(); hgrp.position.set(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5); hgrp.rotation.y = -a; caro.add(hgrp); hgrp.add(cyl(0.06, 0.06, 5.5, 0xd8d0c4, 0, 3, 0, 6, false)); const body = mesh(new THREE.BoxGeometry(0.5, 0.7, 1.8), pick([0xffffff, 0x2ec4ff, 0x9b5de5, 0x7ed957])); body.position.y = 1.6; hgrp.add(body); hgrp.add(mesh(new THREE.BoxGeometry(0.4, 0.8, 0.5), 0xffffff).translateY(2.1).translateZ(-0.9)); horses.push({ body, k }); }
    post(kx, kz, 9.3);
    W.anim.push((dt) => { caro.rotation.y += dt * 0.5; const t = performance.now() * 0.002; for (const h of horses) h.body.position.y = 1.6 + Math.sin(t + h.k) * 0.35; });
    signAt(g, 'Carousel', kx, 3, kz + 11, 0, 7, 3, { bg: '#2ec4ff' });
    // bounce pads: ride onto one and it throws you into the air
    for (let k = 0; k < 6; k++) { const x = cx - 80 + k * 18, z = cz + 20; g.add(cyl(2.2, 2.4, 0.4, k % 2 ? 0xff3d7f : 0x2ec4ff, x, 0.2, z, 20)); g.add(cyl(1.8, 1.8, 0.05, 0x1b1530, x, 0.42, z, 20, false)); W.pads.push({ x, z, r: 2.2 }); }
    signAt(g, 'Bounce Pads', cx - 35, 3.2, cz + 8, 0, 8, 3, { bg: '#7ed957' });
    // skate bowl: four ramps facing in, plus a quarter pipe pair
    const bx = cx + 70, bz = cz + 40;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ramp(g, bx - dx * 16, bz - dz * 16, -dx, -dz, 12, 20, 3.5, 0x9aa0b6);
    ramp(g, bx - 60, bz + 60, 1, 0, 10, 10, 3, 0xff9f1c); ramp(g, bx - 30, bz + 60, -1, 0, 10, 10, 3, 0xff9f1c);
    rail(g, bx - 52, bz + 75, bx - 38, bz + 75, 1);
    signAt(g, 'Skate Bowl', bx, 4.5, bz - 25, 0, 8, 3, { bg: '#9b5de5' });
    // game stalls
    const GAMES = [['Ring Toss', ['Teen ring, ek inaam pakka!', 'Bottle pe daalo, teddy le jao']], ['Balloon Shoot', ['Paanch goli, das balloon!', 'Nishana lagao, hero!']], ['Lucky Draw', ['Aaj kismat chamkegi!', 'Ek ticket, bees rupaye']], ['Gola', ['Rainbow gola special!', 'Ek dum thanda!']], ['Popcorn', ['Caramel ya salted?', 'Bada wala lo, sasta padega']], ['Cotton Candy', ['Pink ya blue?', 'Bachhe khush ho jayenge']]];
    GAMES.forEach(([n, l], k) => stall(g, cx - 110 + k * 22, cz + 90, 0, n, pick([0xff3d7f, 0xffd23f, 0x2ec4ff, 0x9b5de5, 0x7ed957]), l));
    // drop tower: a ring of seats that climbs and falls
    const tx = cx - 5, tz = cz - 70; g.add(cyl(1.4, 1.8, 40, 0xb39ddb, tx, 20, tz, 16)); g.add(cyl(3, 3, 1.2, 0xff3d7f, tx, 40.6, tz, 16)); post(tx, tz, 4);
    const ringT = new THREE.Group(); ringT.position.set(tx, 4, tz); scene.add(ringT); ringT.add(mesh(new THREE.TorusGeometry(3.2, 0.7, 8, 24).rotateX(Math.PI / 2), toon(0xffd23f)));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; ringT.add(mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), toon(pick([0x2ec4ff, 0x7ed957, 0xff9933]))).translateX(Math.cos(a) * 3.6).translateZ(Math.sin(a) * 3.6).translateY(-0.6)); }
    W.anim.push(() => { const t = (performance.now() * 0.001) % 9; ringT.position.y = t < 6 ? 4 + (t / 6) * 30 : t < 6.6 ? 34 : Math.max(4, 34 - ((t - 6.6) / 0.6) ** 2 * 30); });
    signAt(g, 'Drop Tower', tx, 3, tz + 5, 0, 7, 3, { bg: '#b39ddb' });
    // bumper cars: an arena with little cars that chase around
    const ax = cx - 60, az = cz + 50; for (const [w, d, x, z] of [[30, 0.8, ax, az - 10], [30, 0.8, ax, az + 10], [0.8, 20, ax - 15, az], [0.8, 20, ax + 15, az]]) { g.add(box(w, 1, d, 0xffd23f, x, 0.5, z)); }
    paint(g, 29, 19, 0x5a6080, ax, az, 0.05); solid(ax - 15.4, ax + 15.4, az - 10.4, az + 10.4);
    const bumpers = []; for (let k = 0; k < 7; k++) { const c = mesh(new THREE.BoxGeometry(1.6, 0.7, 2), toon(pick([0xff3d7f, 0x2ec4ff, 0x7ed957, 0xff9933, 0x9b5de5]))); c.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4), toon(0x3b3550)).translateY(1.4)); scene.add(c); bumpers.push({ c, k }); }
    W.anim.push(() => { const t = performance.now() * 0.0006; for (const b of bumpers) { const a = t * (1 + b.k * 0.13) + b.k * 0.9; b.c.position.set(ax + Math.cos(a) * (6 + (b.k % 3) * 3), 0.5, az + Math.sin(a * 1.3) * 6); b.c.rotation.y = -a; } });
    signAt(g, 'Bumper Cars', ax, 4, az - 10.6, 0, 9, 3.4, { bg: '#ff9933' });
    // the Sky Ramp: one huge kicker for massive air
    ramp(g, cx + 30, cz + 5, 0, -1, 30, 10, 11, 0xff3d7f); signAt(g, 'Sky Ramp', cx + 30, 3, cz + 21, 0, 7, 3, { bg: '#ffd23f', fg: '#ff3d7f' });
    // tents, lawns and paths so it feels like a fair
    for (let k = 0; k < 8; k++) { const x = cx - 120 + k * 32, z = cz - 115; g.add(mesh(new THREE.ConeGeometry(5, 5, 8), pick([0xff3d7f, 0xffd23f, 0x2ec4ff, 0x9b5de5, 0xff9933])).translateX(x).translateY(4.5).translateZ(z)); g.add(cyl(4.6, 4.6, 2.2, 0xffffff, x, 1.1, z, 8)); solid(x - 4.6, x + 4.6, z - 4.6, z + 4.6); }
    for (const [x, z, w, d] of [[cx, cz - 20, 240, 8], [cx, cz + 70, 240, 8], [cx - 30, cz, 8, 230]]) paint(g, w, d, 0xd8c3e8, x, z, 0.04);
    for (let k = 0; k < 16; k++) tree(cx - 125 + k * 16.5, cz - 98);
    // entry arch
    for (const sx of [-10, 10]) { g.add(box(1.4, 10, 1.4, 0xff3d7f, cx + sx, 5, cz + 128)); post(cx + sx, cz + 128, 1, 11); }
    g.add(box(22, 2.4, 1.6, 0xffd23f, cx, 10.4, cz + 128)); signAt(g, 'Fun Zone', cx, 10.4, cz + 128.85, 0, 16, 3.6, { bg: '#ff3d7f', fg: '#ffd23f', style: 'jp' });
    loop(cx - 110, cz + 70, cx + 110, cz + 110, 5); loop(fx - 20, fz + 14, kx + 20, fz + 26, 4); loop(cx - 100, cz + 30, cx + 40, cz + 50, 2);
    W.spawns.funzone = { name: 'Fun Game Zone', pos: V(cx, 0, cz + 112), heading: 0 };
  }, 'Fun Game Zone');

  // City Park and lake: jogging track, playground, swan boats, and room for the jet boat
  district('park', -2, 1, 0x8fd15e, (g, cx, cz) => {
    const LX0 = cx - 85, LX1 = cx + 85, LZ0 = cz - 75, LZ1 = cz + 45;
    const lake = new THREE.Mesh(tileUV(segPlane(LX1 - LX0, LZ1 - LZ0), LX1 - LX0, LZ1 - LZ0, 14).rotateX(-Math.PI / 2), waterMat(0x2a9fe0)); lake.position.set(cx, 0.08, (LZ0 + LZ1) / 2); scene.add(lake);
    W.water.push({ minX: LX0, maxX: LX1, minZ: LZ0, maxZ: LZ1 });
    paint(g, LX1 - LX0 + 30, LZ1 - LZ0 + 30, 0xc98a5a, cx, (LZ0 + LZ1) / 2, 0.03);   // jogging track
    paint(g, LX1 - LX0 + 10, LZ1 - LZ0 + 10, 0xd9c7a0, cx, (LZ0 + LZ1) / 2, 0.05);   // sandy edge
    // an island with a little pavilion
    deck(g, cx + 30, cz - 20, 9, 9, 0.6, 0x6fbf4e); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.add(cyl(0.25, 0.25, 4, 0xf4ece2, cx + 30 + sx * 4, 2.6, cz - 20 + sz * 4, 8)); post(cx + 30 + sx * 4, cz - 20 + sz * 4, 0.4, 5); }
    g.add(mesh(new THREE.ConeGeometry(6.5, 2.5, 4).rotateY(Math.PI / 4), 0xff7a5c).translateX(cx + 30).translateY(5.8).translateZ(cz - 20));
    // swan boats that bob on the water
    const swans = new THREE.Group(); scene.add(swans);
    for (let k = 0; k < 5; k++) { const s = new THREE.Group(); s.position.set(cx - 60 + k * 22, 0.2, cz + 20 - (k % 2) * 30); s.add(mesh(new THREE.BoxGeometry(1.8, 0.7, 2.6), 0xffffff)); s.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.4, 8).translate(0, 0.7, 0), 0xffffff).translateZ(-1.2).translateY(0.3)); s.add(mesh(new THREE.ConeGeometry(0.12, 0.35, 6).rotateX(-Math.PI / 2), 0xff9933).translateZ(-1.45).translateY(1.65)); s.userData.k = k; swans.add(s); }
    W.anim.push(() => { const t = performance.now() * 0.0015; swans.children.forEach((s) => { s.position.y = 0.2 + Math.sin(t + s.userData.k) * 0.08; s.rotation.z = Math.sin(t * 0.8 + s.userData.k) * 0.05; }); });
    seaKicker(g, cx - 40, cz - 30, 1, 0, 8, 5, 1.8);
    W.boatSpots.park = { name: 'City Park lake', pos: V(cx - 65, 0, cz - 55), heading: -Math.PI / 2 };
    // playground: a slide, swings and a see-saw
    const py = cz + 90, px = cx - 60;
    ramp(g, px, py, 0, -1, 6, 2, 2.5, 0xff3d7f); deck(g, px, py - 4, 1.2, 1.2, 2.5, 0xffd23f);
    for (let k = 0; k < 3; k++) { const x = px + 20 + k * 3; g.add(limb(V(x - 1.2, 0, py), V(x - 1.2, 3, py), 0.08, toon(0x2a6fd1), false)); g.add(limb(V(x + 1.2, 0, py), V(x + 1.2, 3, py), 0.08, toon(0x2a6fd1), false)); g.add(limb(V(x - 1.2, 3, py), V(x + 1.2, 3, py), 0.08, toon(0x2a6fd1), false)); g.add(box(0.8, 0.08, 0.4, 0xffd23f, x, 0.8, py, false)); post(x, py, 1.4, 3); }
    g.add(box(5, 0.2, 0.5, 0xff9933, px + 40, 0.6, py, false)); g.add(box(0.4, 0.6, 0.4, 0x3b3550, px + 40, 0.3, py, false)); post(px + 40, py, 0.8, 1);
    signAt(g, 'Playground', px + 15, 3, py - 8, 0, 8, 3, { bg: '#7ed957' });
    stall(g, cx + 70, cz + 95, 0, 'Bhutta', 0xffd23f, ['Garam bhutta, nimbu masala laga ke!', 'Bees rupaye ka ek', 'Koyle pe seka hai']);
    stall(g, cx + 95, cz + 95, 0, 'Balloons', 0xff9ec7, ['Gubbare le lo, gubbare!', 'Dil wala ya heart wala?', 'Hawa mein udne wala bhi hai']);
    signAt(g, 'City Park', cx, 5, cz - 125, 0, 12, 3.6, { bg: '#2e9e5b', style: 'jp' });
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, x = cx + Math.cos(a) * 115, z = cz - 15 + Math.sin(a) * 92; if (Math.abs(z - (cz + 90)) > 14) tree(x, z); }
    for (let k = 0; k < 10; k++) bench(g, cx - 90 + k * 20, LZ1 + 22, Math.PI);
    loop(LX0 - 12, LZ0 - 12, LX1 + 12, LZ1 + 12, 6); loop(px - 10, py - 12, px + 50, py + 10, 3);
    W.spawns.park = { name: 'City Park', pos: V(cx, 0, cz + 70), heading: Math.PI };
  }, 'City Park');

  // ---------- Roz Nagar: a new column of everyday places on the east side ----------
  // Railway junction, bus depot and petrol pump
  district('station', 3, -1, 0xd6d0c4, (g, cx, cz) => {
    const tx = cx + 70;   // the railway runs north to south
    for (const ox of [-3, 3]) {
      for (const sx of [-0.75, 0.75]) g.add(box(0.12, 0.16, 276, 0x8a8f9c, tx + ox + sx, 0.1, cz, false));
      for (let z = cz - 137; z <= cz + 137; z += 1.6) g.add(box(2.4, 0.08, 0.32, 0x6b4a36, tx + ox, 0.05, z, false));
    }
    deck(g, tx - 9, cz, 3.5, 90, 1.0, 0xc9c0b2);                                  // platform
    ramp(g, tx - 9, cz - 94, 0, -1, 8, 7, 1.0, 0xc9c0b2); ramp(g, tx - 9, cz + 94, 0, 1, 8, 7, 1.0, 0xc9c0b2);
    g.add(box(0.4, 0.06, 180, 0xffd23f, tx - 5.8, 1.04, cz, false));             // the yellow line
    for (let z = cz - 80; z <= cz + 80; z += 16) { g.add(cyl(0.18, 0.18, 4.2, 0x5a6080, tx - 11, 3.1, z, 8, false)); post(tx - 11, z, 0.3, 5.2); }
    g.add(box(8, 0.3, 170, 0xd9332b, tx - 9, 5.3, cz, false));                   // platform roof
    for (let k = 0; k < 9; k++) { const z = cz - 70 + k * 17; if (k % 2) person(g, tx - 9 + rand(-1.5, 1.5), z, Math.PI / 2, pick(PALETTE)); bench(g, tx - 11.5, z + 6, -Math.PI / 2); }
    // a train waiting at the platform: engine and four coaches
    { const z0 = cz - 60, col = 0x2a6fd1;
      g.add(box(3, 3.6, 16, 0xd9332b, tx - 3, 2.3, z0)); g.add(box(3.1, 0.5, 16.2, 0xffd23f, tx - 3, 1.2, z0, false));
      for (let c = 0; c < 4; c++) { const z = z0 + 18 + c * 21; g.add(box(3, 3.4, 20, col, tx - 3, 2.2, z)); g.add(box(3.1, 0.35, 20.2, 0xffd23f, tx - 3, 3.2, z, false));
        for (let w = 0; w < 8; w++) g.add(box(0.05, 0.8, 1.4, 0xbfe6ff, tx - 4.53, 2.6, z - 8 + w * 2.3, false)); }
      solid(tx - 4.6, tx - 1.4, z0 - 8, z0 + 18 + 3 * 21 + 10); signAt(g, 'Roz Express', tx - 4.56, 3.4, z0, -Math.PI / 2, 6, 1.2, { bg: '#ffd23f', fg: '#1b1530', style: 'en' }); }
    // the station building, ticket window and a chai stall on the platform
    plainBox(g, 22, 9, 60, 0xf2d4a8, tx - 26, cz); g.add(box(23, 1.2, 61, 0xd9332b, tx - 26, 9.6, cz, false));
    signAt(g, 'Roz Nagar Junction', tx - 37.1, 7, cz, -Math.PI / 2, 18, 3, { bg: '#ffd23f', fg: '#1b1530', style: 'hi' });
    signAt(g, 'Tickets', tx - 37.1, 3.2, cz - 14, -Math.PI / 2, 6, 1.6, { bg: '#2a6fd1', style: 'en' });
    shop(tx - 39, cz - 14, 'Ticket window', ['Kahan jaana hai? Line mein aao', 'General ya sleeper?', 'Train das minute late hai, as usual']);
    stall(g, tx - 9, cz + 30, -Math.PI / 2, 'Chai', 0x8a5a3a, ['Chai garam! Chai garam!', 'Samosa bhi le lo, train lambi hai', 'Kulhad wali chai, das rupaye']);
    // bus depot: a long shelter, buses lined up, people waiting
    const bx = cx - 70, bz = cz - 70;
    g.add(box(40, 0.3, 6, 0x2e9e5b, bx, 3.6, bz - 10, false)); for (const sx of [-18, -6, 6, 18]) { g.add(cyl(0.15, 0.15, 3.5, 0x5a6080, bx + sx, 1.75, bz - 8, 6, false)); post(bx + sx, bz - 8, 0.3, 3.6); }
    for (let k = 0; k < 4; k++) { bench(g, bx - 15 + k * 10, bz - 11.5, 0); if (k % 2 === 0) person(g, bx - 13 + k * 10, bz - 11, 0, pick(PALETTE)); }
    for (let k = 0; k < 3; k++) { const v = buildVehicle('bus', pick([0xd9332b, 0x2e9e5b, 0xff9933])), b = bakeWhole(v.group), z = bz + 8 + k * 12; b.position.set(bx, 0, z); b.rotation.y = Math.PI / 2; g.add(b); solid(bx - 6.2, bx + 6.2, z - 1.6, z + 1.6); }
    signAt(g, 'Bus Depot', bx, 5.4, bz - 13.1, 0, 12, 2.4, { bg: '#2e9e5b', style: 'en' });
    shop(bx, bz - 10, 'Conductor', ['Station, market, school! Aao aao!', 'Chhutta do, bhai, chhutta!', 'Peeche jagah hai, aage badho']);
    // petrol pump: canopy, three pumps, an attendant
    const fx = cx - 70, fz = cz + 75;
    g.add(box(30, 1.2, 18, 0xffffff, fx, 6, fz)); g.add(box(30.2, 0.5, 18.2, 0x2e9e5b, fx, 5.3, fz, false));
    for (const [sx, sz] of [[-12, -6], [12, -6], [-12, 6], [12, 6]]) { g.add(cyl(0.35, 0.35, 5.4, 0xd8dce6, fx + sx, 2.7, fz + sz, 8)); post(fx + sx, fz + sz, 0.5, 6); }
    for (const sx of [-7, 0, 7]) { g.add(box(1.4, 2, 0.9, 0x2e9e5b, fx + sx, 1, fz)); g.add(box(1.2, 0.6, 0.05, 0x1b1530, fx + sx, 1.5, fz + 0.48, false)); solid(fx + sx - 0.7, fx + sx + 0.7, fz - 0.45, fz + 0.45); }
    signAt(g, 'Fuel', fx, 6, fz + 9.15, 0, 10, 1.6, { bg: '#2e9e5b', style: 'en' });
    person(g, fx + 3, fz + 2, 0, 0x2e9e5b); shop(fx + 3, fz + 2, 'Pump attendant', ['Kitne ka daalu? Full tank?', 'Meter zero dekh lo, sir', 'Hawa bhi check kar du?']);
    parked(g, fx - 3.5, fz + 3, 0);
    for (let k = 0; k < 10; k++) { tree(cx - 130, cz - 120 + k * 26); }
    loop(tx - 12, cz - 85, tx - 7, cz + 85, 4); loop(bx - 22, bz - 14, bx + 22, bz - 6, 3); loop(cx - 120, cz - 130, cx + 30, cz + 130, 2);
    W.spawns.station = { name: 'Roz Nagar Junction', pos: V(cx - 20, 0, cz + 110), heading: 0 };
  }, 'Roz Nagar Junction');

  // Market square: vegetable carts, a grocer, chemist, barber, bank and ATM, post office, tailor
  district('roznagar', 3, 0, 0xddd2bf, (g, cx, cz) => {
    paint(g, 120, 70, 0xcfc4b2, cx, cz, 0.04);   // the square
    const VEG = [['Tamatar', 0xe0302e, ['Tamatar sasta hua hai aaj!', 'Kilo ka chaalis', 'Lal lal tamatar, ekdum fresh']], ['Aloo Pyaaz', 0xc9a45a, ['Aloo pyaaz, saath mein lo', 'Pyaaz ka bhaav mat poochho', 'Do kilo pe dhaniya free']],
      ['Bhindi', 0x5aa83a, ['Bhindi taaza hai, todke dekho', 'Paav kilo bhi milega', 'Aaj ki aayi hai, subah ki']], ['Phal', 0xffb627, ['Kele, aam, papita, sab hai', 'Chakh ke dekho, meetha hai', 'Darjan ka saath']],
      ['Dhaniya Mirchi', 0x2e9e5b, ['Dhaniya mirchi free nahi hai, madam!', 'Chalo, thoda daal deta hoon', 'Hari mirchi teekhi hai']], ['Nariyal', 0x8a5a3a, ['Puja ke liye ya khaane ke liye?', 'Bada wala tees ka', 'Paani wala bhi hai']]];
    for (let k = 0; k < 12; k++) {   // handcarts heaped with vegetables, in two rows
      const [nm, col, lines] = VEG[k % VEG.length], x = cx - 50 + (k % 6) * 20, z = cz + (k < 6 ? -14 : 14), rot = k < 6 ? 0 : Math.PI;
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rot;
      c.add(box(3, 0.25, 1.6, 0x8a5a3a, 0, 0.9, 0)); for (const sx of [-1.1, 1.1]) c.add(cyl(0.45, 0.45, 0.12, 0x3b2a20, sx, 0.45, 0.8, 12, false), cyl(0.45, 0.45, 0.12, 0x3b2a20, sx, 0.45, -0.8, 12, false));
      for (let p = 0; p < 9; p++) c.add(ball(0.22, col, -1.1 + (p % 3) * 1.1 + rand(-0.15, 0.15), 1.15 + Math.floor(p / 3) * 0.15, -0.45 + Math.floor(p / 3) * 0.45));
      c.add(cyl(1.6, 1.6, 0.05, pick([0xff4f6d, 0x2ec4ff, 0xffd23f]), 0, 2.6, 0, 12, false)); c.add(cyl(0.04, 0.04, 1.6, 0xffffff, 0, 1.8, 0, 6, false));
      g.add(c); post(x, z, 1.6, 2.6); person(g, x, z + (k < 6 ? -1.6 : 1.6), rot + Math.PI, pick(PALETTE)); shop(x, z, nm, lines, 6);
    }
    signAt(g, 'Sabzi Mandi', cx, 6, cz - 36, 0, 14, 3, { bg: '#2e9e5b', style: 'hi' }); g.add(box(0.4, 6, 0.4, 0x5a6080, cx - 6, 3, cz - 36.3)); g.add(box(0.4, 6, 0.4, 0x5a6080, cx + 6, 3, cz - 36.3));
    // shops round the square, with roofs you can climb to
    const SHOPS = [['Kirana Store', '#ff9933', 'Grocer', ['Atta, daal, chawal, sab milega', 'Udhaar aaj nahi, kal', 'Maggi ka naya flavour aaya hai']],
      ['Medical Store', '#2e9e5b', 'Chemist', ['Parchi hai? Dikhao', 'Band-aid lo, stunt karte ho na', 'Generic sasta padega']],
      ['Bank', '#2a6fd1', 'Bank guard', ['Lunch ke baad aana, sir', 'Token le lo, line mein raho', 'ATM bagal mein hai']],
      ['ATM', '#2a6fd1', 'ATM queue', ['ATM mein paisa nahi hai, bhai', 'Card ulta daala tune', 'Ek aadmi ek baar, please']],
      ['Post Office', '#d9332b', 'Postman', ['Chitthi aayi hai, chitthi aayi hai!', 'Speed post kal pahunchega', 'Pin code galat likha hai']],
      ['Hair Salon', '#9b5de5', 'Barber', ['Baal chhote ya side se?', 'Fauji cut ya hero cut?', 'Champi free hai aaj']],
      ['Tailor', '#ff3d7f', 'Darzi', ['Naap de do, parson tak ready', 'Shaadi ka order hai, late hoga', 'Fitting dheeli ya tight?']],
      ['Mobile Repair', '#ffd23f', 'Repair wala', ['Screen toot gayi? Ho jayega', 'Battery phool gayi hai, badlo', 'Ek ghanta lagega']],
      ['Sweets', '#ff9933', 'Halwai', ['Garam jalebi, abhi nikali!', 'Kaju katli taaza hai', 'Aadha kilo pack kar du?']],
      ['Hardware', '#5a6080', 'Hardware wala', ['Pipe, paint, keel, sab hai', 'Kaunsa size chahiye?', 'Bijli ka saamaan bhi milega']]];
    SHOPS.forEach(([nm, bg, who, lines], k) => {
      const north = k < 5, x = cx - 100 + (k % 5) * 50, z = cz + (north ? -70 : 70), d = 22;
      house(g, x, z, 40, d, rand(7, 12)); solid(x - 20, x + 20, z - d / 2, z + d / 2);
      const fz = z + (north ? d / 2 + 0.12 : -d / 2 - 0.12); signAt(g, nm, x, 5.2, fz, north ? 0 : Math.PI, 12, 2.6, { bg });
      shop(x, fz + (north ? 2 : -2), who, lines);
      if (nm === 'Post Office') { g.add(cyl(0.45, 0.45, 1.3, 0xd9332b, x + 8, 0.65, fz + 2)); g.add(ball(0.46, 0xd9332b, x + 8, 1.3, fz + 2)); post(x + 8, fz + 2, 0.6, 1.8); }
      if (nm === 'ATM') g.add(box(1.2, 2.2, 0.6, 0x5a6080, x + 6, 1.1, fz + 0.4));
      if (nm === 'Hair Salon') { g.add(cyl(0.18, 0.18, 1.6, 0xffffff, x - 7, 2.2, fz + 0.3, 10, false)); g.add(cyl(0.19, 0.19, 0.25, 0xd9332b, x - 7, 2.4, fz + 0.3, 10, false)); g.add(cyl(0.19, 0.19, 0.25, 0x2a6fd1, x - 7, 1.9, fz + 0.3, 10, false)); }
    });
    stall(g, cx + 70, cz, -Math.PI / 2, 'Chai', 0x8a5a3a, ['Cutting chai aur bun maska?', 'Akhbaar padh lo, free hai', 'Aaj kya khabar hai, bhai?']);
    stall(g, cx - 70, cz, Math.PI / 2, 'Paan', 0x2e9e5b, ['Meetha paan ya saada?', 'Gulkand extra daal du?', 'Thook ke mat jaana yahan']);
    for (let k = 0; k < 6; k++) { tree(cx - 125, cz - 40 + k * 16); tree(cx + 125, cz - 40 + k * 16); }
    for (let k = 0; k < 8; k++) bunting(g, cx - 56 + k * 16, cz - 30, cx - 56 + k * 16, cz + 30, 5);
    for (let k = 0; k < 6; k++) parked(g, cx + 30 + k * 6, cz + 44, 0);
    loop(cx - 60, cz - 25, cx + 60, cz + 25, 12); loop(cx - 120, cz - 52, cx + 120, cz - 46, 3); loop(cx - 120, cz + 46, cx + 120, cz + 52, 3);
    W.spawns.roznagar = { name: 'Roz Nagar Market', pos: V(cx, 0, cz + 38), heading: 0 };
  }, 'Roz Nagar Market');

  // School, police station, single-screen cinema, a park with swings and an open gym, a water tank
  district('school', 3, 1, 0xa8d878, (g, cx, cz) => {
    // school: a long yellow block, a gate and a playground with goalposts
    const sx = cx - 60, sz = cz - 80;
    plainBox(g, 70, 12, 18, 0xffd23f, sx, sz); for (let f = 0; f < 2; f++) for (let w = 0; w < 10; w++) g.add(box(3, 2, 0.1, 0x7fd3ff, sx - 30 + w * 6.6, 3 + f * 5, sz + 9.06, false));
    signAt(g, 'Roz Nagar School', sx, 10, sz + 9.12, 0, 22, 2.8, { bg: '#2a6fd1', style: 'en' });
    paint(g, 70, 50, 0xc9a86a, sx, sz + 42, 0.04);
    for (const gz of [sz + 20, sz + 64]) { g.add(box(6, 0.2, 0.2, 0xffffff, sx, 2.4, gz, false)); for (const s of [-3, 3]) { g.add(cyl(0.1, 0.1, 2.4, 0xffffff, sx + s, 1.2, gz, 6, false)); post(sx + s, gz, 0.2, 2.4); } }
    g.add(ball(0.3, 0xffffff, sx + 4, 0.3, sz + 40)); for (let k = 0; k < 8; k++) person(g, sx - 20 + k * 6, sz + 30 + (k % 3) * 9, rand(0, 6), pick([0xffffff, 0x2a6fd1]));
    shop(sx, sz + 14, 'Teacher', ['Ghanti baj gayi, class mein chalo!', 'Homework kahan hai?', 'Ground mein cycle mat chalao!']);
    // police station with a jeep outside
    const px = cx + 70, pz = cz - 90;
    plainBox(g, 34, 10, 20, 0xe8e2d6, px, pz); g.add(box(35, 1, 21, 0xd9332b, px, 10.5, pz, false));
    signAt(g, 'Police Station', px, 8, pz + 10.12, 0, 16, 2.4, { bg: '#d9332b', style: 'hi' });
    { const v = buildVehicle('dabba', 0xffffff), b = bakeWhole(v.group); b.position.set(px - 8, 0, pz + 16); b.rotation.y = Math.PI / 2; g.add(b); solid(px - 10.5, px - 5.5, pz + 14.6, pz + 17.4); g.add(box(1.2, 0.25, 0.5, 0xd9332b, px - 8, 2.2, pz + 16, false)); }
    person(g, px + 4, pz + 13, 0, 0xc8a24a); shop(px + 4, pz + 13, 'Havaldar', ['Helmet kahan hai tera?', 'Report likhwani hai? Andar aao', 'Seedha chal, warna challan']);
    // single-screen cinema with a big poster and a ticket queue
    const kx = cx - 60, kz = cz + 75;
    plainBox(g, 40, 16, 26, 0xc0392b, kx, kz); signAt(g, 'Roz Talkies', kx, 13, kz - 13.12, Math.PI, 18, 3, { bg: '#ffd23f', fg: '#c0392b', style: 'jp' });
    poster(g, kx, 7, kz - 13.15, Math.PI, 14, 6);
    for (let k = 0; k < 6; k++) person(g, kx - 10 + k * 1.2, kz - 16, 0, pick(PALETTE));
    shop(kx - 10, kz - 16, 'Ticket queue', ['Housefull hai bhai, black mein lo', 'First day first show!', 'Interval mein samosa pakka']);
    // park: swings, see-saw, a slide, an open gym and benches
    const qx = cx + 60, qz = cz + 60;
    paint(g, 60, 60, 0x8fd15e, qx, qz, 0.03);
    for (let k = 0; k < 3; k++) { const x = qx - 20 + k * 3; g.add(limb(V(x - 1, 0, qz - 20), V(x - 1, 3, qz - 20), 0.08, toon(0x5a6080), false)); g.add(limb(V(x + 1, 0, qz - 20), V(x + 1, 3, qz - 20), 0.08, toon(0x5a6080), false)); g.add(box(2.2, 0.1, 0.1, 0x5a6080, x, 3, qz - 20, false)); g.add(box(0.6, 0.06, 0.3, 0xff4f6d, x, 0.6, qz - 20, false)); }
    { const s = box(5, 0.15, 0.4, 0xffd23f, qx, 0.7, qz - 10, false); s.rotation.z = 0.2; g.add(s); g.add(box(0.3, 0.6, 0.3, 0x5a6080, qx, 0.3, qz - 10, false)); }
    ramp(g, qx + 15, qz - 15, 1, 0, 6, 2, 2.4, 0xff4f6d); deck(g, qx + 10.5, qz - 15, 1.5, 1.2, 2.4, 0x2ec4ff);
    for (let k = 0; k < 4; k++) { const x = qx - 20 + k * 6; g.add(box(0.12, 2.4, 0.12, 0x5a6080, x - 1, 1.2, qz + 12, false)); g.add(box(0.12, 2.4, 0.12, 0x5a6080, x + 1, 1.2, qz + 12, false)); g.add(box(2, 0.1, 0.1, 0xff9933, x, 2.3, qz + 12, false)); post(x, qz + 12, 1.1, 2.4); }
    signAt(g, 'Open Gym', qx - 11, 3.4, qz + 11.9, Math.PI, 6, 1.4, { bg: '#ff9933', style: 'en' });
    for (let k = 0; k < 5; k++) bench(g, qx - 20 + k * 10, qz + 25, Math.PI);
    for (let k = 0; k < 8; k++) tree(qx - 28 + k * 8, qz + 30);
    person(g, qx - 16, qz + 13, 0, 0xffffff); shop(qx - 16, qz + 13, 'Uncle at the gym', ['Subah ki walk zaroori hai, beta', 'Das pull-up karke dikhao', 'Yoga karo, stunt kam']);
    // water tank on legs and a mobile tower
    { const wx = cx + 20, wz = cz - 20; for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { g.add(limb(V(wx + a, 0, wz + b), V(wx + a * 0.6, 18, wz + b * 0.6), 0.25, toon(0xbdb3a3), false)); post(wx + a, wz + b, 0.4, 18); } g.add(cyl(5, 5, 7, 0xe8e2d6, wx, 21.5, wz, 16)); g.add(cyl(5.2, 5.2, 0.6, 0x2a6fd1, wx, 25.2, wz, 16, false)); }
    { const mx = cx - 120, mz = cz - 20; for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) g.add(limb(V(mx + a, 0, mz + b), V(mx + a * 0.2, 34, mz + b * 0.2), 0.08, toon(0x9aa3ad), false)); post(mx, mz, 2, 34); for (let k = 0; k < 3; k++) g.add(box(0.5, 1.6, 0.3, 0xffffff, mx + (k - 1) * 0.9, 30, mz + 0.5, false)); g.add(ball(0.3, 0xff3030, mx, 34.4, mz)); }
    loop(sx - 30, sz + 18, sx + 30, sz + 66, 6); loop(qx - 28, qz - 28, qx + 28, qz + 28, 6); loop(cx - 120, cz - 130, cx + 120, cz + 130, 3);
    W.spawns.school = { name: 'Roz Nagar School and Park', pos: V(cx, 0, cz + 20), heading: 0 };
  }, 'Roz Nagar School');

  // ---------- the south side: twelve more districts ----------
  buildExpansion({ W, scene, district, house, solid, post, loop, tree, ramp, deck, rail, poster, signBoard, signAt, person, waterMat, segPlane, tileUV, ARCH, treeSpots, T, IN });

  buildLotCars();

  // ---------- the river through the city ----------
  const solidOnly = (grp) => { grp.children.filter((c) => c.userData.keep).forEach((c) => grp.remove(c)); return grp; };   // parked decor drops its see-through glass (saves draw calls)
  const coastG = new THREE.Group();   // river and beach bake together, to keep draw calls down
  {
    const g = coastG, x0 = RIVER.x0, x1 = RIVER.x1, mx = (x0 + x1) / 2, w = x1 - x0, riverGeos = [];
    const riverTex = canvasTex(128, 128, (x, cw, ch) => {
      x.fillStyle = '#2f9fe8'; x.fillRect(0, 0, cw, ch);
      x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 3;
      for (let k = 0; k < 6; k++) { const cx0 = (k * 47) % cw; x.beginPath(); x.moveTo(cx0, k * 21); x.lineTo(cx0 + 6, k * 21 + 14); x.stroke(); }
    }, true);
    riverTex.repeat.set(2, 1); W.anim.push((dt) => { riverTex.offset.y -= dt * 0.12; });   // flowing south to the sea
    const rMat = waterMat(0xffffff, riverTex);
    // water between the bridges (each east-west road crosses on a bridge)
    const cuts = [ZMIN]; for (const r of RZ) cuts.push(r - ROAD_W / 2 - 0.5, r + ROAD_W / 2 + 0.5); cuts.push(SEA_Z + 2);
    for (let k = 0; k < cuts.length; k += 2) {
      const z0 = cuts[k], z1 = cuts[k + 1], len = z1 - z0;
      riverGeos.push(tileUV(segPlane(w, len), w, len, 40).rotateX(-Math.PI / 2).translate(mx, 0.08, (z0 + z1) / 2));
      W.water.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
      for (const bx of [x0 - 0.5, x1 + 0.5]) g.add(box(1.0, 0.35, len, 0xbdb3a3, bx, 0.17, (z0 + z1) / 2, false));   // stone banks
    }
    scene.add(new THREE.Mesh(mergeGeometries(riverGeos, false), rMat));
    // bridges: grindable railings, arches over the water and lamp-lit piers
    for (const r of RZ) {
      for (const sd of [-1, 1]) {
        const z = r + sd * (ROAD_W / 2 + 0.4);
        rail(g, x0 - 1, z, x1 + 1, z, 1.0);
        g.add(box(w + 2, 0.5, 0.6, 0xd8d0c4, mx, 0.25, z));
        const arch = mesh(new THREE.TorusGeometry(w / 2 - 4, 0.7, 6, 18, Math.PI), 0xc9a45a); arch.position.set(mx, 0.2, z); g.add(arch);
      }
      for (const bx of [x0 - 1.5, x1 + 1.5]) for (const sd of [-1, 1]) { g.add(cyl(0.7, 0.9, 3.2, 0xd8d0c4, bx, 1.6, r + sd * (ROAD_W / 2 + 0.4), 8)); post(bx, r + sd * (ROAD_W / 2 + 0.4), 0.9, 3.2); }
    }
    // boats moored along the banks, kicker ramps on the water
    for (let k = 0; k < 6; k++) { const z = -400 + k * 140 + rand(-20, 20); if (RZ.some((r) => Math.abs(z - r) < 25)) continue; const bm = buildVehicle('boat', pick([0xff4f8b, 0x2ec4ff, 0xffd23f])), bb = solidOnly(bakeWhole(bm.group)); bb.position.set(k % 2 ? x0 + 3 : x1 - 3, 0, z); bb.rotation.y = rand(-0.2, 0.2); g.add(bb); }
    seaKicker(g, mx, -300, 0, -1, 9, 6, 2.2); seaKicker(g, mx, 0, 0, 1, 9, 6, 2.2); seaKicker(g, mx, 300, 0, -1, 10, 6, 2.6);
    W.boatSpots.river = { name: 'City river', pos: V(mx, 0, 60), heading: Math.PI };
    W.zones.push({ name: 'river', label: 'City River', color: 0x3aa8ff, cx: mx, cz: 0, minX: x0 - 2, maxX: x1 + 2, minZ: ZMIN, maxZ: ZCITY });
  }

  // ---------- Sunset Beach and the open sea ----------
  {
    const g = coastG, B0 = RZ[RZ.length - 1] + ROAD_W / 2, B1 = SEA_Z, bz = (B0 + B1) / 2, midX = (XMIN + XMAX) / 2;
    // sand on both sides of the river mouth, a darker wet strip and a surf line
    for (const [a0, a1] of [[XMIN, RIVER.x0], [RIVER.x1, XMAX]]) { ground(g, (a0 + a1) / 2, bz, a1 - a0, B1 - B0, 0xf2dca0); g.add(box(a1 - a0, 0.03, 10, 0xd8bf86, (a0 + a1) / 2, 0.02, B1 - 5, false)); }
    g.add(box(XMAX - XMIN, 0.06, 2.5, 0xffffff, midX, 0.09, B1 + 1, false));
    const seaTex = canvasTex(128, 128, (x, cw, ch) => {
      x.fillStyle = '#35b6ff'; x.fillRect(0, 0, cw, ch);
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 4;
      for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = 0; i <= cw; i += 8) x.lineTo(i, k * 43 + 18 + Math.sin(i / 10) * 5); x.stroke(); }
    }, true);
    seaTex.repeat.set(0.5, 0.5); W.anim.push((dt) => { seaTex.offset.y += dt * 0.05; });
    const SW = XMAX - XMIN, SD = ZMAX - B1;   // exactly the world's sea, so its copies round the globe meet edge to edge
    const sea = new THREE.Mesh(tileUV(segPlane(SW, SD), SW, SD, 16).rotateX(-Math.PI / 2), waterMat(0xffffff, seaTex)); sea.position.set(midX, -0.03, B1 + SD / 2); scene.add(sea);   // just under the land, so the airport island sits on top
    // the sea wraps round the airport island; a causeway road joins it to the beach
    const AX0 = -700, AX1 = 1120, AZ0 = 680, AZ1 = 960, CW0 = -162, CW1 = -138;
    W.water.push({ minX: XMIN, maxX: CW0, minZ: B1, maxZ: AZ0 }, { minX: CW1, maxX: XMAX, minZ: B1, maxZ: AZ0 }, { minX: AX1, maxX: XMAX, minZ: AZ0, maxZ: ZMAX },
      { minX: XMIN, maxX: AX0, minZ: AZ0, maxZ: ZMAX }, { minX: AX0, maxX: AX1, minZ: AZ1, maxZ: ZMAX });
    W.airportRect = { minX: AX0, maxX: AX1, minZ: AZ0, maxZ: AZ1 }; W.causeway = { minX: CW0, maxX: CW1, minZ: B1 - 2, maxZ: AZ0 + 2 };
    // shacks and food stalls along the back of the beach
    const shackC = [0xff9933, 0x40c4b0, 0xff6fa5, 0xffd23f, 0x9b5de5];
    for (let k = 0; k < 14; k++) {
      const x = XMIN + 60 + k * 108; if (x > RIVER.x0 - 12 && x < RIVER.x1 + 12) continue; const z = B0 + 18;
      g.add(box(10, 4, 7, shackC[k % 5], x, 2, z)); solid(x - 5.2, x + 5.2, z - 3.7, z + 3.7);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 3, 4), toon(0xc9a45a)); roof.rotation.y = Math.PI / 4; roof.position.set(x, 5.5, z); g.add(roof);
      for (let f = 0; f < 4; f++) g.add(box(0.8, 0.5, 0.02, pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0x7ed957]), x - 4 + f * 2.6, 4.6, z + 3.9, false));
    }
    const STALLS = [['Coconut', 0x7ed957, ['Nariyal paani, ekdum thanda!', 'Malai wala chahiye?', 'Pachas ka ek']], ['Bhel Puri', 0xffb627, ['Bhel, sev puri, sab hai!', 'Teekha ya meetha?', 'Beach pe bhel nahi khaaya toh kya khaaya']],
      ['Ice Gola', 0xff4f6d, ['Kala khatta ya rose?', 'Gola le lo, garmi bhagao!', 'Double syrup, extra maza']], ['Chai', 0x8a5a3a, ['Cutting chai, sunset ke saath', 'Adrak wali hai', 'Ek aur?']],
      ['Kulfi', 0x9b5de5, ['Matka kulfi, malai wali!', 'Pista ya kesar?', 'Pighalne se pehle kha lo']], ['Bhutta', 0xffd23f, ['Garam bhutta, nimbu masala!', 'Koyle pe seka', 'Ek do, ek free nahi hai']]];
    STALLS.forEach(([nm, c, lines], k) => { const x = XMIN + 110 + k * 260; if (x > RIVER.x0 - 15 && x < RIVER.x1 + 15) return; stall(g, x, B0 + 40, Math.PI, nm, c, lines); });
    // umbrellas, loungers and palms
    for (let k = 0; k < 70; k++) {
      const x = rand(XMIN + 20, XMAX - 20), z = rand(B0 + 55, B1 - 18); if (x > RIVER.x0 - 8 && x < RIVER.x1 + 8) continue;
      g.add(cyl(0.06, 0.06, 2.6, 0xffffff, x, 1.3, z, 5, false)); g.add(mesh(new THREE.ConeGeometry(2, 0.8, 8), pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0xff9f1c, 0x7ed957])).translateX(x).translateY(2.8).translateZ(z));
      g.add(box(0.9, 0.3, 2, 0xffffff, x + 1.6, 0.3, z, false)); post(x, z, 0.25);
    }
    for (let k = 0; k < 90; k++) { const x = rand(XMIN + 10, XMAX - 10), z = rand(B0 + 4, B0 + 50); if (x > RIVER.x0 - 10 && x < RIVER.x1 + 10) continue; treeSpots.palm.push({ x, z, post: post(x, z, 0.45, 6) }); }
    // beach volleyball courts, a game going on
    for (const vx of [XMIN + 200, 520]) {
      const vz = B0 + 80;
      g.add(box(16, 0.04, 9, 0xe9cf8f, vx, 0.03, vz, false));
      for (const sd of [-1, 1]) { g.add(cyl(0.1, 0.1, 2.6, 0xffffff, vx, 1.3, vz + sd * 4.8, 6)); post(vx, vz + sd * 4.8, 0.2, 2.6); }
      g.add(box(0.05, 0.9, 9.6, 0x23202e, vx, 2.0, vz, false)); g.add(box(0.07, 0.1, 9.6, 0xffffff, vx, 2.45, vz, false));
      for (const [px, pz] of [[-5, -2], [-4, 2.5], [5, 1.5], [3.5, -2.5]]) person(g, vx + px, vz + pz, px < 0 ? -Math.PI / 2 : Math.PI / 2, pick([0xff4f6d, 0x2ec4ff, 0xffd23f, 0x7ed957]));
      signAt(g, 'Volleyball', vx, 4, vz - 6, 0, 5, 2, { bg: '#ff9933', style: 'en' });
    }
    // lifeguard towers
    for (const lx of [XMIN + 330, -60, 420, 760]) { const lz = B1 - 30; deck(g, lx, lz, 1.6, 1.6, 3, 0xff4f6d); ramp(g, lx, lz + 4.3, 0, -1, 5, 2, 3, 0xffffff); g.add(box(3.4, 0.2, 3.4, 0xffd23f, lx, 5.2, lz, false)); }
    // sand ramps for stunts
    ramp(g, -500, B0 + 95, 1, 0, 8, 6, 2, 0xe7c27c, false); ramp(g, 60, B0 + 70, -1, 0, 8, 6, 2.4, 0xe7c27c, false); ramp(g, 700, B0 + 100, 0, 1, 7, 6, 1.8, 0xe7c27c, false);
    // the jetty, with a cruise ship tied up and yachts at anchor
    deck(g, 400, B1 + 40, 4, 40, 1.1, 0xb07a4a, 0, 1); ramp(g, 400, B1 - 6, 0, 1, 6, 8, 1.1, 0xb07a4a);
    { const cs = buildVehicle('cruise'), cb = solidOnly(bakeWhole(cs.group)); cb.position.set(420, 0, B1 + 60); cb.rotation.y = Math.PI / 2; g.add(cb); solid(404, 436, B1 + 56.5, B1 + 63.5); }
    for (const [yx, yz, ry] of [[-250, B1 + 50, 0.4], [1000, B1 + 45, -0.8], [620, B1 + 50, 1.9]]) { const ym = buildVehicle('yacht', pick([0x1f6fff, 0xd9332b, 0x2e9e5b])), yb = solidOnly(bakeWhole(ym.group)); yb.position.set(yx, 0, yz); yb.rotation.y = ry; g.add(yb); solid(yx - 2.5, yx + 2.5, yz - 2.5, yz + 2.5); }
    // a lighthouse on a little island, buoys and jumps out at sea
    { const ix = 880, iz = B1 + 42; deck(g, ix, iz, 14, 14, 1.2, 0xe9cf8f); g.add(cyl(2.6, 3.4, 18, 0xffffff, ix, 10, iz, 12)); g.add(cyl(2.7, 2.7, 3, 0xd9332b, ix, 8, iz, 12, false)); g.add(cyl(2.7, 2.7, 3, 0xd9332b, ix, 14, iz, 12, false)); g.add(cyl(1.8, 1.8, 2, 0xffe27a, ix, 20, iz, 10)); solid(ix - 3.4, ix + 3.4, iz - 3.4, iz + 3.4); for (let k = 0; k < 6; k++) treeSpots.palm.push({ x: ix + rand(-11, 11), z: iz + rand(-11, 11) }); }
    for (let k = 0, n = 0; k < 200 && n < 22; k++) { const bx = rand(XMIN + 20, XMAX - 20), bzz = rand(B1 + 20, ZMAX - 20); const inW = (x, z) => W.water.some((w) => x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ); if (!inW(bx, bzz) || !inW(bx, bzz - 30)) continue; n++; g.add(cyl(0.5, 0.7, 1.4, pick([0xff4f6d, 0xffd23f, 0xffffff]), bx, 0.5, bzz, 10)); post(bx, bzz, 0.7, 1.4); }
    seaKicker(g, -300, B1 + 40, 1, 0); seaKicker(g, 0, B1 + 45, -1, 0, 10, 6, 2.8); seaKicker(g, 300, B1 + 40, 1, 0); seaKicker(g, -600, B1 + 40, -1, 0, 9, 5, 2.4);
    seaKicker(g, 700, B1 + 40, 1, 0, 12, 7, 3.2); seaKicker(g, 1060, B1 + 40, -1, 0, 10, 6, 2.6); seaKicker(g, 540, B1 + 45, -1, 0, 12, 7, 3.4);

    // ---------- Aasmaan International Airport, on its own island ----------
    {
      const ax = (AX0 + AX1) / 2, az = (AZ0 + AZ1) / 2, RWZ = 920, TWZ = 862, TX0 = -420, TX1 = -60, TZ0 = 705, TZ1 = 775, tcx = (TX0 + TX1) / 2;
      const asphaltM = new THREE.MeshToonMaterial({ color: 0x8e93a6, map: asphaltTex, gradientMap });
      ground(g, ax, az, AX1 - AX0, AZ1 - AZ0, 0x9cc77a, 0.015);                            // grass
      g.add(box(AX1 - AX0 + 4, 1.2, AZ1 - AZ0 + 4, 0xbdb3a3, ax, -0.6, az, false));   // sea wall around the island
      g.add(box(CW1 - CW0, 0.05, AZ0 - B1 + 4, 0x8e93a6, (CW0 + CW1) / 2, 0.04, (B1 + AZ0) / 2, false));   // causeway road
      for (const sx of [CW0 - 0.4, CW1 + 0.4]) rail(g, sx, B1 + 2, sx, AZ0 - 2, 0.9);
      const signB = (text, x, y, z, rot, w, h, opts) => { const b = box(w + 0.3, h + 0.3, 0.12, 0x1b1530, x - Math.sin(rot) * 0.1, y, z - Math.cos(rot) * 0.1, false); b.rotation.y = rot; g.add(b); return signAt(g, text, x, y, z, rot, w, h, opts); };
      const FRONT = [-335, -245, -155], BACK = [-365, -285, -205, -125];   // terminal door centres, each exactly one 10 m glass bay
      // a painted arrow for someone heading at ang (game heading: 0 is towards -z)
      const chev = (x, z, ang, color, y = 0.075) => { const fx = -Math.sin(ang), fz = -Math.cos(ang); for (const sd of [-1, 1]) { const a = ang + sd * 0.6, b = box(0.6, 0.03, 3.2, color, 0, y, 0, false); b.rotation.y = a; b.position.set(x + Math.sin(a) * 1.3 + fx * 0.2, y, z + Math.cos(a) * 1.3 + fz * 0.2); g.add(b); } };
      // automatic glass doors: two panels that slide apart when you come near and close behind you
      const doorMat = new THREE.MeshToonMaterial({ color: 0x8fd0f0, transparent: true, opacity: 0.4, gradientMap }), doorRail = toon(0x5a6080), dGeo = new THREE.BoxGeometry(4.9, 4.2, 0.12);
      const frameOf = (sd) => mergeGeometries([new THREE.BoxGeometry(4.9, 0.18, 0.2).translate(0, 2.0, 0), new THREE.BoxGeometry(4.9, 0.18, 0.2).translate(0, -2.0, 0), new THREE.BoxGeometry(0.16, 4.2, 0.2).translate(-2.37, 0, 0), new THREE.BoxGeometry(0.16, 4.2, 0.2).translate(2.37, 0, 0), new THREE.BoxGeometry(0.12, 1.3, 0.26).translate(-sd * 2.1, 0, 0)]);
      const frameL = frameOf(-1), frameR = frameOf(1);
      const autoDoor = (x, z) => {
        const panels = [-1, 1].map((sd) => { const p = new THREE.Group(); p.add(new THREE.Mesh(dGeo, doorMat)); const h = new THREE.Mesh(sd < 0 ? frameL : frameR, doorRail); p.add(h); p.position.set(x + sd * 2.5, 2.1, z + 0.25 * sd); scene.add(p); return p; });
        let open = 0;
        W.doors.push({ x, z, get open() { return open; } });
        W.anim.push((dt, pp) => {
          const near = pp && Math.abs(pp.x - x) < 9 && Math.abs(pp.z - z) < 12 && pp.y < 6, far = !pp || Math.abs(pp.x - x) + Math.abs(pp.z - z) > 220;
          for (const p of panels) p.visible = !far; if (far) return;
          open = Math.min(1, Math.max(0, open + (near ? 1 : -1) * dt * (near ? 2.6 : 1.2)));
          panels[0].position.x = x - 2.5 - open * 4.7; panels[1].position.x = x + 2.5 + open * 4.7;
        });
      };
      W.doors = [];
      const slab = (x0, x1, z0, z1, color, y = 0.03) => g.add(box(x1 - x0, 0.04, z1 - z0, color, (x0 + x1) / 2, y, (z0 + z1) / 2, false));
      slab(-680, -20, 680, 705, 0x8e93a6);                       // drop-off road and car park
      for (let k = 0; k < 16; k++) slab(-660 + k * 38, -656 + k * 38, 684, 702, 0xffffff, 0.05);
      slab(-680, 480, TZ1, 850, 0xc9cbd1);                       // apron
      { const gz = AZ0 + 5; for (const px of [CW0 - 3, CW1 + 3]) { g.add(box(0.8, 8, 0.8, 0x5a6080, px, 4, gz)); solid(px - 0.5, px + 0.5, gz - 0.5, gz + 0.5); } g.add(box(CW1 - CW0 + 7, 1, 0.6, 0x5a6080, (CW0 + CW1) / 2, 8, gz));
        signAt(g, 'City · Beach', (CW0 + CW1) / 2, 6.6, gz + 0.35, 0, 18, 2.6, { bg: '#2e9e5b', style: 'en' }); signAt(g, 'Aasmaan Airport', (CW0 + CW1) / 2, 6.6, gz - 0.35, Math.PI, 18, 2.6, { bg: '#2a6fd1', style: 'en' }); }   // gantry over the causeway
      for (let x = -330; x < -170; x += 20) chev(x, 692, -Math.PI / 2, 0xffffff); for (let x = -40; x > -130; x -= 20) chev(x, 692, Math.PI / 2, 0xffffff);   // arrows to the causeway
      for (let z = 698; z > 676; z -= 7) chev((CW0 + CW1) / 2, z, 0, 0x2e9e5b);
      const RW0 = -690, RW1 = 1100, RWW = 66, RWC = (RW0 + RW1) / 2;   // runway: 1.8 km long, 66 m wide
      const rw = new THREE.Mesh(tileUV(new THREE.BoxGeometry(RW1 - RW0, 0.05, RWW), RW1 - RW0, RWW, 12), asphaltM); rw.position.set(RWC, 0.045, RWZ); g.add(rw);
      const tw = new THREE.Mesh(tileUV(new THREE.BoxGeometry(RW1 - RW0 - 20, 0.05, 24), RW1 - RW0 - 20, 24, 12), asphaltM); tw.position.set(RWC, 0.044, TWZ); g.add(tw);
      for (const x of [-640, -300, 100, 500, 900, 1060]) slab(x - 12, x + 12, 850, RWZ - RWW / 2 + 1, 0x8e93a6, 0.046);   // taxiway links
      for (let x = RW0 + 50; x < RW1 - 50; x += 30) slab(x, x + 16, RWZ - 0.5, RWZ + 0.5, 0xffffff, 0.07);    // centre line
      for (const x of [RW0 + 150, RW1 - 170]) for (const sd of [-1, 1]) slab(x, x + 40, RWZ + sd * 11 - 3, RWZ + sd * 11 + 3, 0xffffff, 0.07);   // touchdown zone marks
      for (const sd of [-1, 1]) slab(RW0 + 5, RW1 - 5, RWZ + sd * (RWW / 2 - 1.2) - 0.4, RWZ + sd * (RWW / 2 - 1.2) + 0.4, 0xffffff, 0.07);   // side stripes
      for (const end of [RW0 + 8, RW1 - 38]) for (let k = 0; k < 12; k++) slab(end, end + 30, RWZ - 29 + k * 5.2, RWZ - 26.4 + k * 5.2, 0xffffff, 0.07);   // threshold stripes
      for (let x = RW0; x <= RW1; x += 40) for (const sd of [-1, 1]) g.add(box(0.5, 0.5, 0.5, sd > 0 ? 0xfff2b0 : 0xffffff, x, 0.25, RWZ + sd * (RWW / 2 + 1), false));   // edge lights
      for (let x = RW0 + 10; x <= RW1 - 10; x += 30) g.add(box(0.35, 0.3, 0.35, 0x2ec4ff, x, 0.15, TWZ + 12.5, false));   // blue taxiway lights
      // terminal: glass front, check-in, security, shops, gates; you can ride or walk in through the doors
      const tGlass = new THREE.MeshToonMaterial({ color: 0x6fb8e8, transparent: true, opacity: 0.18, depthWrite: false, gradientMap });
      const pane = (w, h, x, y, z, rotY = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.15), tGlass); m.position.set(x, y, z); m.rotation.y = rotY; m.userData.keep = true; g.add(m); };
      ground(g, tcx, (TZ0 + TZ1) / 2, TX1 - TX0, TZ1 - TZ0, 0xece6dc, 0.06);
      const roof = box(TX1 - TX0 + 8, 1.2, TZ1 - TZ0 + 10, 0xf4f1ea, tcx, 13.5, (TZ0 + TZ1) / 2); g.add(roof);
      g.add(box(TX1 - TX0, 0.1, TZ1 - TZ0, 0x7d6f62, tcx, 12.85, (TZ0 + TZ1) / 2, false));   // warm wooden ceiling inside
      for (let x = TX0 + 10; x < TX1; x += 20) g.add(box(1.2, 0.08, TZ1 - TZ0 - 8, 0xfff6d8, x, 12.78, (TZ0 + TZ1) / 2, false));   // light strips
      // the hall is laid out front to back: entrance lobby, check-in, security, food court, then the gates and the doors out to the planes
      for (const x of [-380, -290, -200, -110]) { g.add(box(3, 1, 3, 0xb07a4a, x, 0.5, TZ0 + 8)); solid(x - 1.5, x + 1.5, TZ0 + 6.5, TZ0 + 9.5); treeSpots.palm.push({ x, z: TZ0 + 8 }); }   // planters between the doors
      for (const d of FRONT) for (let z = TZ0 + 4; z < TZ0 + 30; z += 7) chev(d, z, 0, 0x2e9e5b);   // green arrows inside: this way out
      for (const d of BACK) for (let z = TZ1 - 4; z > TZ1 - 16; z -= 6) chev(d, z, Math.PI, 0x2a6fd1);          // blue arrows: this way to the planes
      // hanging signs, one face for each direction
      for (const d of FRONT) { g.add(limb(V(d, 10.4, TZ0 + 32), V(d, 12.8, TZ0 + 32), 0.05, toon(0x5a6080), false)); signAt(g, 'Gates', d, 9.4, TZ0 + 31.95, Math.PI, 8, 2, { bg: '#2a6fd1', style: 'en' }); signAt(g, 'Exit · City', d, 9.4, TZ0 + 32.05, 0, 8, 2, { bg: '#2e9e5b', style: 'en' }); }
      for (const d of BACK) signB('To Planes', d, 9.4, TZ1 - 0.6, Math.PI, 8, 2, { bg: '#2a6fd1', style: 'en' });
      { const ix = -110, iz = TZ0 + 22; g.add(cyl(3, 3, 1.1, 0x2a6fd1, ix, 0.55, iz, 16)); post(ix, iz, 3.1, 1.2); person(g, ix, iz + 1, Math.PI, 0xffffff); signB('Info', ix, 4, iz, Math.PI, 4, 1.6, { bg: '#2a6fd1', style: 'en' }); }
      for (let k = 0; k < 6; k++) { const x = -305 + k * 9, z = TZ0 + 43; g.add(box(2.4, 0.9, 2.4, 0xe8e2d6, x, 0.45, z)); solid(x - 1.2, x + 1.2, z - 1.2, z + 1.2); for (const sd of [-1, 1]) g.add(box(0.6, 0.5, 0.6, 0xff9933, x + sd * 1.7, 0.25, z, false)); if (k % 2) person(g, x + 1.7, z + 0.8, Math.PI, pick([0xff4f6d, 0x7ed957, 0x2ec4ff])); }
      signB('Food Court', -282, 5, TZ0 + 39, Math.PI, 9, 2, { bg: '#ff9933', style: 'hi' });
      for (let x = TX0; x <= TX1; x += 20) for (const z of [TZ0, TZ1]) g.add(cyl(0.5, 0.5, 13, 0xd8dce6, x, 6.5, z, 8, false));
      // glass walls front and back, one 10 m bay at a time; door bays get a frame, glass above and sliding doors that open as you come near
      for (const [zw, list] of [[TZ0, FRONT], [TZ1, BACK]]) for (let x = TX0; x < TX1; x += 10) {
        const mid = x + 5;
        if (list.some((d) => Math.abs(mid - d) < 1)) { pane(10, 8.2, mid, 8.5, zw); g.add(box(10.4, 0.4, 0.7, 0x2a6fd1, mid, 4.4, zw)); for (const sd of [-1, 1]) g.add(box(0.35, 4.4, 0.7, 0x2a6fd1, mid + sd * 5, 2.2, zw, false)); autoDoor(mid, zw); continue; }
        pane(10, 12.6, mid, 6.4, zw); solid(x, x + 10, zw - 0.5, zw + 0.5);
      }
      for (const x of [TX0, TX1]) { g.add(box(1, 12.6, TZ1 - TZ0, 0xe8e2d6, x, 6.3, (TZ0 + TZ1) / 2)); solid(x - 0.5, x + 0.5, TZ0, TZ1); }
      signB('Aasmaan Airport', tcx, 16.5, TZ0 - 3, Math.PI, 40, 6, { bg: '#2a6fd1', style: 'jp' });
      for (const d of FRONT) signB('Departures', d, 11, TZ0 - 0.6, Math.PI, 9, 2.2, { bg: '#1b1530', fg: '#ffd23f', style: 'en' });
      // check-in hall
      for (let k = 0; k < 8; k++) {
        const x = TX0 + 22 + k * 11, z = TZ0 + 22;
        g.add(box(6, 1.1, 1.4, 0xd8dce6, x, 0.55, z)); g.add(box(6.2, 0.1, 1.6, 0x2a6fd1, x, 1.15, z, false)); solid(x - 3, x + 3, z - 0.7, z + 0.7);
        g.add(box(1.6, 0.4, 1.0, 0x23202e, x + 2, 0.2, z - 1.4, false));   // bag belt
        person(g, x - 1, z + 1.2, Math.PI, 0x2a6fd1); if (k % 2 === 0) { person(g, x - 1, z - 2.4, 0, pick([0xff4f6d, 0x7ed957, 0xffd23f, 0xffffff])); g.add(box(0.5, 0.7, 0.3, pick([0x23202e, 0x9b5de5, 0xff7a1a]), x - 0.2, 0.35, z - 2.7, false)); }
      }
      signB('Check-in', TX0 + 60, 6, TZ0 + 22, Math.PI, 10, 2.2, { bg: '#2a6fd1', style: 'hi' });
      g.add(box(16, 3, 0.4, 0x1b1530, TX0 + 60, 8.5, TZ0 + 18)); for (let r = 0; r < 5; r++) g.add(box(14, 0.25, 0.05, r % 2 ? 0xffd23f : 0x7ed957, TX0 + 60, 9.6 - r * 0.5, TZ0 + 17.75, false));   // departures board
      // security
      for (let k = 0; k < 4; k++) {
        const x = -230 + k * 14, z = TZ0 + 40;
        g.add(limb(V(x - 1, 0, z), V(x - 1, 2.3, z), 0.12, toon(0xb8bcc8), false)); g.add(limb(V(x + 1, 0, z), V(x + 1, 2.3, z), 0.12, toon(0xb8bcc8), false)); g.add(limb(V(x - 1, 2.3, z), V(x + 1, 2.3, z), 0.12, toon(0xb8bcc8), false));
        g.add(box(1.2, 1.1, 3.4, 0x5a6080, x + 4, 0.55, z)); g.add(box(1.0, 0.05, 6, 0x23202e, x + 4, 0.75, z, false)); solid(x + 3.4, x + 4.6, z - 1.7, z + 1.7);
        person(g, x + 2.2, z + 1.5, -Math.PI / 2, 0x1f3a6b); post(x - 1, z, 0.2, 2.4); post(x + 1, z, 0.2, 2.4);
      }
      signB('Security', -207, 5.5, TZ0 + 36, Math.PI, 10, 2.2, { bg: '#d9332b', style: 'en' });
      // shops along the east side
      for (const [nm, c, z] of [['Duty Free', '#9b5de5', TZ0 + 14], ['Chai', '#8a5a3a', TZ0 + 30], ['Books', '#2e9e5b', TZ0 + 46], ['Coffee', '#6b4a36', TZ0 + 60]]) {
        const x = TX1 - 10; g.add(box(12, 4, 10, 0xf4f1ea, x, 2, z)); solid(x - 6, x + 6, z - 5, z + 5); signAt(g, nm, x - 6.1, 4.8, z, -Math.PI / 2, 6, 2, { bg: c });
        person(g, x - 7, z, -Math.PI / 2, 0xffffff);
      }
      // gates: seats, gate signs, pilots and crew heading out
      for (let k = 0; k < 4; k++) {
        const gx = TX0 + 40 + k * 80, gz = TZ1 - 10;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) g.add(box(0.8, 0.5, 0.8, 0x2a6fd1, gx - 6 + c * 1.1, 0.25, gz - 6 + r * 2.4, false));
        signAt(g, 'Gate ' + (k + 1), gx, 6, TZ1 - 1, Math.PI, 6, 2, { bg: '#1b1530', fg: '#ffd23f', style: 'en' });
        person(g, gx + 8, gz - 2, Math.PI / 2, 0xffffff); person(g, gx + 9, gz - 2.5, Math.PI / 2, 0xffffff);   // pilots
        person(g, gx - 9, gz, 0, 0xd9332b);   // cabin crew
      }
      loop(TX0 + 15, TZ0 + 8, TX1 - 25, TZ0 + 30, 6); loop(TX0 + 15, TZ0 + 48, TX1 - 25, TZ1 - 18, 6); loop(-680, 682, -40, 703, 2);
      // jet bridges and airliners at the gates, ground crew, carts, a fuel truck and a marshaller
      for (let k = 0; k < 4; k++) {
        const gx = TX0 + 40 + k * 80, pz = TZ1 + 46;
        if (k !== 2) {
          const col = pick([0xff9933, 0x2a6fd1, 0xd9332b]), pm = buildVehicle('airliner', col), pb = solidOnly(bakeWhole(pm.group)); pb.position.set(gx + 3, 0, pz); scene.add(pb);
          const sol = { minX: gx + 0.4, maxX: gx + 5.6, minZ: pz - 20, maxZ: pz + 20, vehicle: true }; W.solids.push(sol);
          W.gatePlanes.push({ type: 'airliner', color: col, pos: V(gx + 3, 0, pz), heading: 0, len: 40, sol, obj: pb, taken: false });   // you can board these: walk up to one and press the door
          g.add(box(3, 3, 22, 0xd8dce6, gx - 1.5, 4.6, TZ1 + 11)); g.add(box(3.2, 0.3, 22.2, 0x9aa3ad, gx - 1.5, 6.2, TZ1 + 11, false));
          for (const zz of [TZ1 + 8, TZ1 + 18]) { g.add(limb(V(gx - 1.5, 0, zz), V(gx - 1.5, 3.1, zz), 0.25, toon(0x5a6080), false)); post(gx - 1.5, zz, 0.4, 3.2); }
          for (let c = 0; c < 4; c++) { const cx2 = gx + 12 + c * 2.8, cz2 = pz - 4; g.add(box(1.6, 0.9, 2.2, c ? 0xb8bcc8 : 0xffd23f, cx2, 0.6, cz2)); }
          person(g, gx + 10, pz - 7, Math.PI / 2, 0xff7a1a); person(g, gx + 8, pz + 6, 0, 0xff7a1a);
        } else {
          // empty stand with a marshaller waving you in
          const mx = gx + 3, mz = pz - 10; person(g, mx, mz, Math.PI, 0xff7a1a);
          g.add(limb(V(mx - 0.4, 1.3, mz), V(mx - 0.7, 2.2, mz), 0.06, toon(0xff3030), false)); g.add(limb(V(mx + 0.4, 1.3, mz), V(mx + 0.7, 2.2, mz), 0.06, toon(0xff3030), false));
          for (let z = TZ1 + 6; z < pz + 30; z += 4) slab(gx + 2.8, gx + 3.2, z, z + 2, 0xffd23f, 0.06);
        }
      }
      { const fx = 20, fz = TZ1 + 30; g.add(box(2.4, 2.4, 6.5, 0xffffff, fx, 1.6, fz)); g.add(box(2.4, 1.8, 2, 0x2e9e5b, fx, 1.3, fz - 4.2)); solid(fx - 1.2, fx + 1.2, fz - 5.2, fz + 3.3); }   // fuel truck
      { const sx2 = -20, sz2 = TZ1 + 30; ramp(g, sx2, sz2, 0, -1, 7, 2.2, 3.2, 0xffffff); }   // passenger stairs you can ride up
      // control tower
      { const cx2 = -560, cz2 = 745; g.add(cyl(3.2, 4.2, 34, 0xe8e2d6, cx2, 17, cz2, 14)); g.add(cyl(7, 5, 5, 0xe8e2d6, cx2, 36.5, cz2, 14)); const cab = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 6.6, 3.6, 14), tGlass); cab.position.set(cx2, 40.8, cz2); cab.userData.keep = true; g.add(cab); g.add(cyl(7.6, 7.6, 0.8, 0x2a6fd1, cx2, 43, cz2, 14)); g.add(limb(V(cx2, 43, cz2), V(cx2, 48, cz2), 0.15, toon(0xd9332b), false)); solid(cx2 - 4.2, cx2 + 4.2, cz2 - 4.2, cz2 + 4.2); }
      // hangars, with a jet and a helicopter parked inside
      for (const [hx, hz] of [[160, 740], [300, 740]]) {
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 46, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.62, 1), new THREE.MeshToonMaterial({ color: 0xb8bcc8, side: THREE.DoubleSide, gradientMap }));
        shell.position.set(hx, 0, hz); g.add(shell);   // curved roof, open to the taxiway
        g.add(box(60, 18, 1, 0x9aa3ad, hx, 9, hz - 23)); signAt(g, 'Hangar', hx, 15, hz + 23.2, 0, 10, 2.6, { bg: '#2a6fd1', style: 'en' }); solid(hx - 30, hx + 30, hz - 23.5, hz - 22.5); solid(hx - 30.5, hx - 29.5, hz - 23, hz + 23); solid(hx + 29.5, hx + 30.5, hz - 23, hz + 23);
      }
      { const jm = buildVehicle('jet', 0xd9332b), jb = solidOnly(bakeWhole(jm.group)); jb.position.set(160, 0, 742); jb.rotation.y = Math.PI; g.add(jb); }
      { const hm = buildVehicle('heli', 0x2e9e5b), hb = solidOnly(bakeWhole(hm.group)); hb.position.set(300, 0, 742); g.add(hb); }
      // helipad, windsock, fire station
      { const hx = -460, hz = 800; g.add(cyl(9, 9, 0.08, 0x5a6080, hx, 0.08, hz, 24, false)); g.add(box(1.2, 0.1, 9, 0xffffff, hx - 2.5, 0.14, hz, false)); g.add(box(1.2, 0.1, 9, 0xffffff, hx + 2.5, 0.14, hz, false)); g.add(box(5, 0.1, 1.2, 0xffffff, hx, 0.14, hz, false)); }
      g.add(limb(V(380, 0, 880), V(380, 6, 880), 0.1, toon(0xd8dce6), false)); { const sock = mesh(new THREE.ConeGeometry(0.6, 3, 10, 1, true).rotateZ(Math.PI / 2), 0xff7a1a); sock.position.set(381.5, 5.8, 880); g.add(sock); } post(380, 880, 0.3, 6);
      { const fx = -620, fz = 820; g.add(box(18, 7, 14, 0xd9332b, fx, 3.5, fz)); solid(fx - 9, fx + 9, fz - 7, fz + 7); signAt(g, 'Fire Station', fx, 5, fz + 7.1, 0, 8, 2, { bg: '#d9332b', style: 'en' }); }
      W.indoors = [{ minX: TX0, maxX: TX1, minZ: TZ0, maxZ: TZ1 }, { minX: 130, maxX: 190, minZ: 717, maxZ: 763 }, { minX: 270, maxX: 330, minZ: 717, maxZ: 763 }];
      W.indoorAt = (x, z) => W.indoors.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ);
      W.mapRects = [{ minX: RW0, maxX: RW1, minZ: RWZ - RWW / 2, maxZ: RWZ + RWW / 2, color: '#5b5f72' }, { minX: RW0 + 10, maxX: RW1 - 10, minZ: TWZ - 12, maxZ: TWZ + 12, color: '#6e7387' }, { minX: -680, maxX: 480, minZ: TZ1, maxZ: 850, color: '#b8bcc6' }, { minX: TX0, maxX: TX1, minZ: TZ0, maxZ: TZ1, color: '#e8e2d6' }, { minX: W.causeway.minX, maxX: W.causeway.maxX, minZ: W.causeway.minZ, maxZ: W.causeway.maxZ, color: '#5b5f72' }];
      W.airSpots = { runway: { name: 'Runway 09', pos: V(RW0 + 40, 0, RWZ), heading: -Math.PI / 2 }, runway2: { name: 'Runway 09', pos: V(RW0 + 80, 0, RWZ), heading: -Math.PI / 2 } };
      W.spawns.airport = { name: 'Aasmaan Airport', pos: V(-240, 0, 690), heading: Math.PI };
      W.spawns.helipad = { name: 'Airport helipad', pos: V(-460, 0, 800), heading: -Math.PI / 2 };
      W.zones.push({ name: 'airport', label: 'Aasmaan Airport', color: 0xcfd3db, cx: ax, cz: az, minX: AX0, maxX: AX1, minZ: AZ0, maxZ: AZ1 });
    }
    loop(XMIN + 40, B0 + 60, RIVER.x0 - 20, B1 - 25, 5); loop(RIVER.x1 + 20, B0 + 60, XMAX - 40, B1 - 25, 4); loop(XMIN + 40, B0 + 28, XMAX - 40, B0 + 48, 3);
    W.zones.push({ name: 'beach', label: 'Sunset Beach', color: 0xf2dca0, cx: midX, cz: bz, minX: XMIN, maxX: XMAX, minZ: B0, maxZ: B1 });
    W.zones.push({ name: 'sea', label: 'Arabian Sea', color: 0x3aa8ff, cx: midX, cz: (B1 + ZMAX) / 2, minX: XMIN, maxX: XMAX, minZ: B1, maxZ: ZMAX });
    W.spawns.beach = { name: 'Sunset Beach', pos: V(-300, 0, B0 + 62), heading: Math.PI };
    W.boatSpots.beach = { name: 'Arabian Sea', pos: V(-60, 0, B1 + 40), heading: Math.PI };
    bakeWorld(g, scene, shadows);
  }

  // ---------- trees, instanced per type ----------
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), p = V();
    const make = (spots, trunkGeo, crownGeo, crownColor, trunkColor) => {
      if (!spots.length) return;
      const tr = new THREE.InstancedMesh(trunkGeo, toon(trunkColor), spots.length), cr = new THREE.InstancedMesh(crownGeo, new THREE.MeshToonMaterial({ color: crownColor, gradientMap }), spots.length), ink = new THREE.InstancedMesh(crownGeo, outlineMid, spots.length);
      spots.forEach((t, i) => { const k = rand(0.85, 1.25); m4.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(V(0, 1, 0), rand(0, 6)), s.set(k, k, k)); tr.setMatrixAt(i, m4); cr.setMatrixAt(i, m4); ink.setMatrixAt(i, m4); if (t.post) t.post.brk = { kind: 'tree', meshes: [tr, cr, ink], i }; });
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

  // ---------- the world repeats round the globe ----------
  // Copies of the city sit beyond each edge (sharing the same geometry), so riding off one side you see the other side
  // coming up ahead, and crossing over is seamless. A copy only draws when you're near its edge.
  {
    const WW = XMAX - XMIN, WH = ZMAX - ZMIN, D = 760;
    const mine = scene.children.filter((o) => !before.has(o));
    const boxes = mine.map((o) => new THREE.Box3().setFromObject(o));
    W.ghosts = [];
    for (const gx of [-1, 0, 1]) for (const gz of [-1, 0, 1]) {
      if (!gx && !gz) continue;
      const grp = new THREE.Group(); grp.position.set(gx * WW, 0, gz * WH); grp.visible = false;
      const items = [];
      mine.forEach((o, i) => {   // only what lies near the edge that this copy shows
        const b = boxes[i], wanted = (gx > 0 ? b.min.x < XMIN + D : gx < 0 ? b.max.x > XMAX - D : true) && (gz > 0 ? b.min.z < ZMIN + D : gz < 0 ? b.max.z > ZMAX - D : true);
        if (wanted) { const c = o.clone(); grp.add(c); items.push({ c, b: b.clone().translate(new THREE.Vector3(gx * WW, 0, gz * WH)) }); }
      });
      scene.add(grp); W.ghosts.push({ grp, gx, gz, items });
    }
    // a copy, and each piece of it, only draws when it's within sight (the fog distance) of the camera
    let tick = 0;
    W.updateGhosts = (cx, cz, sight = 600) => {
      if ((tick = (tick + 1) % 6) !== 0) return;
      const R = Math.min(D, sight + 60);
      for (const g of W.ghosts) {
        const on = (g.gx > 0 ? cx > XMAX - R : g.gx < 0 ? cx < XMIN + R : true) && (g.gz > 0 ? cz > ZMAX - R : g.gz < 0 ? cz < ZMIN + R : true);
        g.grp.visible = on; if (!on) continue;
        for (const it of g.items) { const dx = Math.max(it.b.min.x - cx, 0, cx - it.b.max.x), dz = Math.max(it.b.min.z - cz, 0, cz - it.b.max.z); it.c.visible = dx * dx + dz * dz < R * R; }
      }
      // the real city too: districts past the fog aren't drawn at all (they'd only be fog-coloured anyway)
      for (let i = 0; i < mine.length; i++) {
        if (mine[i].userData.noCull) continue;
        const o = mine[i], b = boxes[i], dx = Math.max(b.min.x - cx, 0, cx - b.max.x), dz = Math.max(b.min.z - cz, 0, cz - b.max.z), far = dx * dx + dz * dz > R * R;
        if (far && o.visible) { o.visible = false; o.userData.farCulled = true; } else if (!far && o.userData.farCulled) { o.visible = true; o.userData.farCulled = false; }
      }
    };
  }

  // ---------- collision queries ----------
  const EDGE = 12;   // how far past the edge you can go before the wrap takes you round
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
    if (y > 0.3) for (const r of W.roofs) if (r.top <= y + STEP && x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) h = Math.max(h, r.top);
    return h;
  };
  W.roofAt = (x, z, pad = 0) => { let best = null; for (const r of W.roofs) if (x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad && (!best || r.top > best.top)) best = r; return best; };
  W.blockedSolid = (x, z, pad) => {
    if (x < XMIN - EDGE || x > XMAX + EDGE || z < ZMIN - EDGE || z > ZMAX + EDGE) return true;
    for (const s of W.solids) if (x > s.minX - pad && x < s.maxX + pad && z > s.minZ - pad && z < s.maxZ + pad) return true;
    return false;
  };
  const overRoof = (sd, y) => (sd.roof && y >= sd.top - STEP) || (sd.roofed && y > 0.3);   // up on the roofs, the houses themselves are the walls   // once someone has climbed a wall, its top is a place to stand
  W.blocked = (x, z, y, rad = 0.45) => {
    if (x < XMIN - EDGE || x > XMAX + EDGE || z < ZMIN - EDGE || z > ZMAX + EDGE) return true;
    for (const sd of W.solids) if (!overRoof(sd, y) && x > sd.minX - rad && x < sd.maxX + rad && z > sd.minZ - rad && z < sd.maxZ + rad) return true;
    if (y > 0.3) for (const r of W.roofs) if (r.top > y + STEP && x > r.minX - rad && x < r.maxX + rad && z > r.minZ - rad && z < r.maxZ + rad) return true;
    for (const b of W.boxes) if (b.top > y + STEP && inBox(b, x, z, 0.2)) return true;
    for (const r of W.ramps) { const rh = rampH(r, x, z); if (rh > y + CLIMB) return true; }
    for (const p of W.pyrs) if (pyrH(p, x, z) > y + PCLIMB) return true;
    for (const p of W.posts) { if (y > p.top) continue; const dx = x - p.x, dz = z - p.z, rr = p.r + rad * 0.6; if (dx * dx + dz * dz < rr * rr) return true; }
    return false;
  };
  // Pushes a circle (x, z, radius) out of anything solid at height y, so a rider can never stay stuck inside.
  W.pushOut = (x, z, y, rad = 0.45) => {
    W.lastPost = null;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      x = clamp(x, XMIN - EDGE + rad, XMAX + EDGE - rad); z = clamp(z, ZMIN - EDGE + rad, ZMAX + EDGE - rad);
      for (const s of W.solids) {
        if (overRoof(s, y)) continue;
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
      if (y > 0.3) for (const r of W.roofs) if (r.top > y + STEP) rect((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2, 1, 0, (r.maxX - r.minX) / 2, (r.maxZ - r.minZ) / 2, false);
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
        W.lastPost = p;
        const d = Math.sqrt(d2) || 0.001, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
        x = p.x + nx * (rr + 0.01); z = p.z + nz * (rr + 0.01); moved = true;
      }
      if (!moved) break;
    }
    return { x, z };
  };
  W.inWater = (x, z) => W.water.some((w) => x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ);
  W.inWaterR = (x, z, r) => W.inWater(x - r, z) && W.inWater(x + r, z) && W.inWater(x, z - r) && W.inWater(x, z + r);
  // water rides can also drive on the roads and the beach
  W.onRoad = (x, z) => (W.causeway && x > W.causeway.minX && x < W.causeway.maxX && z > W.causeway.minZ && z < W.causeway.maxZ) || onGrid(x, z);
  const onGrid = (x, z) => (z > ZMIN && z < ZCITY && RX.some((r) => Math.abs(x - r) < ROAD_W / 2)) || (x > XMIN && x < XMAX && RZ.some((r) => Math.abs(z - r) < ROAD_W / 2));
  W.onBeach = (x, z) => z > RZ[RZ.length - 1] + ROAD_W / 2 - 0.5 && z < SEA_Z + 1 && x > XMIN && x < XMAX;
  // The world wraps round like a globe: ride off one edge and you come back in at the other.
  // Going north from the city you arrive on the beach (or, on the water, at the far side of the sea).
  W.wrap = (x, z, boat, rad = 0.5) => {
    const WW = XMAX - XMIN, WH = ZMAX - ZMIN; let nx = x, nz = z, hit = false; void rad;
    if (x < XMIN) { nx = x + WW; hit = true; } else if (x > XMAX) { nx = x - WW; hit = true; }
    if (z < ZMIN) { nz = z + WH; hit = true; } else if (z > ZMAX) { nz = z - WH; hit = true; }
    if (!hit) return null;
    if (boat === 'air') return { x: nx, z: nz };   // aircraft wrap anywhere
    if (W.blockedSolid(nx, nz, 0.3)) return null;   // every ride can cross land or water, so only buildings stop the wrap
    return { x: nx, z: nz };
  };
  W.boatOK = (x, z) => W.inWater(x, z) || W.onRoad(x, z) || W.onBeach(x, z);
  W.boatOKR = (x, z, r) => W.boatOK(x, z) && W.boatOK(x - r, z) && W.boatOK(x + r, z) && W.boatOK(x, z - r) && W.boatOK(x, z + r);
  const nearest = (list, pos) => list.reduce((b, s) => (!b || Math.hypot(s.pos.x - pos.x, s.pos.z - pos.z) < Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) ? s : b), null);
  W.nearestWater = (pos) => nearest(Object.values(W.boatSpots), pos);
  W.nearestLand = (pos) => nearest(Object.values(W.spawns), pos);
  W.blockedWalk = (x, z, pad) => W.blockedSolid(x, z, pad) || W.pyrAt(x, z, pad);
  W.zoneAt = (x, z) => W.zones.find((zn) => x >= zn.minX && x < zn.maxX && z >= zn.minZ && z < zn.maxZ);
  // which walls belong to houses with roofs (up there, the houses' own outlines take over from the block's wall)
  for (const sd of W.solids) sd.roofed = W.roofs.some((r) => { const x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2; return x > sd.minX && x < sd.maxX && z > sd.minZ && z < sd.maxZ && r.maxX - r.minX <= sd.maxX - sd.minX + 1.5 && r.maxZ - r.minZ <= sd.maxZ - sd.minZ + 1.5; });
  return W;
}

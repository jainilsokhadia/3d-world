// Painted anime faces and clothing patterns. A face is drawn on a canvas and laid over the front of the head as a
// thin decal that follows the head's shape, so heroes and passers-by get real eyes, brows, noses and mouths.
import * as THREE from 'three';
import { canvasTex, gradientMap } from './core.js';

// ---------- decal geometry: a grid laid over the front of the skull + chin ellipsoids ----------
// heads: { skull: [rx, ry, rz], chin: { c: [x, y, z], r: [rx, ry, rz] }, front: -1 | 1, x0, x1, y0, y1 }
export function faceGeometry({ skull, chin, front, x0 = -0.13, x1 = 0.13, y0 = -0.17, y1 = 0.115 }, N = 22) {
  const pos = [], uv = [], idx = [], ok = [];
  const surf = (x, y) => {   // the most forward point of skull or chin at (x, y)
    let best = null;
    const tryE = (cx, cy, cz, rx, ry, rz) => {
      const k = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; if (k <= 0) return;
      const z = cz + front * rz * Math.sqrt(k); if (best === null || front * z > front * best) best = z;
    };
    tryE(0, 0, 0, ...skull); if (chin) tryE(...chin.c, ...chin.r);
    return best;
  };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = i / N, v = j / N, x = x0 + (x1 - x0) * u, y = y1 - (y1 - y0) * v, z = surf(x, y);
    ok.push(z !== null); pos.push(x, y, z === null ? 0 : z + front * 0.0035);
    uv.push(front > 0 ? u : 1 - u, 1 - v);
  }
  // pull points just outside the head onto it, so edge triangles don't vanish
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const k = j * (N + 1) + i; if (ok[k]) continue;
    const x = pos[k * 3], y = pos[k * 3 + 1];
    for (let s = 0.98; s > 0.3; s -= 0.04) { const z = surf(x * s, y * s); if (z !== null) { pos[k * 3] = x * s; pos[k * 3 + 1] = y * s; pos[k * 3 + 2] = z + front * 0.0035; ok[k] = true; break; } }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    if (!(ok[a] && ok[b] && ok[c] && ok[d])) continue;
    if (front > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- drawing one face into a square (ox, oy, S) ----------
// The square maps x0..x1 / y1..y0 of the head; eyes sit at u = 0.5 ± 0.215, v ≈ 0.38, mouth v ≈ 0.69.
const col = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
export function drawFace(x, ox, oy, S, f) {
  const P = (u, v) => [ox + u * S, oy + v * S];
  const L = S / 128;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  const ink = col(f.ink || '#1b1530'), hair = col(f.hair || '#1b1530');
  // cheeks: soft blush hatching
  if (f.blush) for (const s of [-1, 1]) { x.strokeStyle = col(f.blushCol || '#ff7f9a'); x.lineWidth = 2.2 * L; for (let k = 0; k < 3; k++) { const [a, b] = P(0.5 + s * 0.3 + (k - 1) * 0.035, 0.53); x.beginPath(); x.moveTo(a - 2 * L, b + 5 * L); x.lineTo(a + 2 * L, b - 5 * L); x.stroke(); } }
  if (f.freckles) { x.fillStyle = '#9a5a3a'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const [a, b] = P(0.5 + s * (0.2 + (k % 2) * 0.05 + k * 0.02), 0.5 + (k % 2) * 0.03); x.beginPath(); x.arc(a, b, 1.4 * L, 0, 7); x.fill(); } }
  // eyes
  for (const s of [-1, 1]) {
    const [cx, cy] = P(0.5 + s * 0.215, 0.38 + (f.eyeY || 0));
    const w = (f.eyeW || 0.175) * S / 2, h = (f.eyeH || 0.15) * S / 2, shape = f.eye || 'round';
    if (f.closed) { x.strokeStyle = ink; x.lineWidth = 3 * L; x.beginPath(); x.arc(cx, cy - h * 0.2, w * 0.9, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); continue; }
    // the white, shaped
    x.fillStyle = '#ffffff'; x.beginPath();
    if (shape === 'almond') { x.moveTo(cx - w, cy); x.quadraticCurveTo(cx, cy - h * 1.5, cx + w, cy - h * 0.2 * s); x.quadraticCurveTo(cx, cy + h * 1.2, cx - w, cy); }
    else if (shape === 'sleepy') { x.moveTo(cx - w, cy - h * 0.1); x.lineTo(cx + w, cy - h * 0.1); x.quadraticCurveTo(cx, cy + h * 1.5, cx - w, cy - h * 0.1); }
    else if (shape === 'narrow') { x.ellipse(cx, cy, w, h * 0.55, 0, 0, 7); }
    else x.ellipse(cx, cy, w, h, 0, 0, 7);
    x.fill();
    // iris with a darker top, pupil and two shines
    x.save(); x.clip();
    const ir = Math.min(w, h * 1.1) * (f.iris === 'small' ? 0.55 : 0.78), iy = cy + h * 0.08;
    const gI = x.createLinearGradient(0, iy - ir, 0, iy + ir); gI.addColorStop(0, '#120d1e'); gI.addColorStop(0.45, col(f.irisCol || '#5a3a20')); gI.addColorStop(1, col(f.irisLight || f.irisCol || '#8a5a30'));
    x.fillStyle = gI; x.beginPath(); x.ellipse(cx + (f.look || 0) * w * 0.2, iy, ir * 0.88, ir * 1.05, 0, 0, 7); x.fill();
    x.fillStyle = '#120d1e'; x.beginPath(); x.ellipse(cx + (f.look || 0) * w * 0.2, iy + ir * 0.05, ir * 0.42, ir * 0.55, 0, 0, 7); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx + ir * 0.35, iy - ir * 0.45, ir * 0.28, ir * 0.34, 0, 0, 7); x.fill();
    x.beginPath(); x.arc(cx - ir * 0.35, iy + ir * 0.45, ir * 0.13, 0, 7); x.fill();
    x.restore();
    // upper lid: a thick line, with a flick at the outer corner
    x.strokeStyle = ink; x.lineWidth = (f.lashes ? 6 : 4.8) * L; x.beginPath();
    if (shape === 'sleepy') { x.moveTo(cx - w * 1.05, cy - h * 0.12); x.lineTo(cx + w * 1.05, cy - h * 0.12); }
    else { x.moveTo(cx - w * 1.05, cy - h * 0.2); x.quadraticCurveTo(cx, cy - h * (shape === 'narrow' ? 0.9 : 1.35), cx + w * 1.05, cy - h * 0.2); }
    x.stroke();
    if (f.lashes) { x.lineWidth = 2.6 * L; for (let k = 0; k < 3; k++) { x.beginPath(); const ex = cx + s * w * (0.95 - k * 0.12), ey = cy - h * (0.35 + k * 0.32); x.moveTo(ex, ey); x.lineTo(ex + s * 7 * L, ey - 4 * L); x.stroke(); } }
    x.lineWidth = 2 * L; x.beginPath(); x.moveTo(cx - w * 0.7, cy + h * 0.95); x.quadraticCurveTo(cx, cy + h * 1.25, cx + w * 0.7, cy + h * 0.95); x.stroke();   // lower lid
    if (f.age) { x.lineWidth = 1.2 * L; x.strokeStyle = 'rgba(80,50,40,.9)'; for (let k = 0; k < 2; k++) { x.beginPath(); x.moveTo(cx + s * w * 1.15, cy + k * 4 * L); x.lineTo(cx + s * (w * 1.15 + 6 * L), cy - 2 * L + k * 6 * L); x.stroke(); } }
    // brows
    x.strokeStyle = hair; x.lineWidth = (f.brow === 'thick' ? 7 : f.brow === 'thin' ? 3 : 4.6) * L;
    const by = cy - h * 1.75 - (f.browUp || 0) * S;
    x.beginPath();
    if (f.brow === 'angry') { x.moveTo(cx - s * w * 0.9 + 0, by - 3 * L); x.lineTo(cx + s * w * 0.9, by + 4 * L * -1); x.moveTo(cx - w * 0.9 * s, by - 3 * L); }
    x.moveTo(cx - w * 0.95, by + (f.brow === 'arched' ? 3 * L : 0) + (f.brow === 'angry' ? s * 4 * L : 0));
    x.quadraticCurveTo(cx, by - (f.brow === 'arched' ? 7 * L : 3 * L), cx + w * 0.95, by + (f.brow === 'arched' ? 3 * L : 0) - (f.brow === 'angry' ? s * 4 * L : 0));
    x.stroke();
  }
  // nose
  x.strokeStyle = col(f.noseCol || 'rgba(120,60,40,.9)'); x.lineWidth = 3 * L;
  { const [a, b] = P(0.5, 0.52); x.beginPath(); x.moveTo(a - 3 * L, b + 3 * L); x.quadraticCurveTo(a + 2 * L, b + 5 * L, a + 4 * L, b + 1 * L); x.stroke(); }
  if (f.bindi) { const [a, b] = P(0.5, 0.235); x.fillStyle = '#d81e3a'; x.beginPath(); x.arc(a, b, 3.4 * L, 0, 7); x.fill(); }
  if (f.tilak) { const [a, b] = P(0.5, 0.2); x.fillStyle = '#ff7a1a'; x.fillRect(a - 1.6 * L, b - 8 * L, 3.2 * L, 12 * L); }
  // mustache and beard
  if (f.stache) { const [a, b] = P(0.5, 0.635); x.fillStyle = hair; x.beginPath(); x.moveTo(a, b - 2 * L); x.quadraticCurveTo(a - 12 * L, b - 6 * L, a - 18 * L, b + 4 * L); x.quadraticCurveTo(a - 9 * L, b + 1 * L, a, b + 2 * L); x.quadraticCurveTo(a + 9 * L, b + 1 * L, a + 18 * L, b + 4 * L); x.quadraticCurveTo(a + 12 * L, b - 6 * L, a, b - 2 * L); x.fill(); }
  if (f.beard) { const [a, b] = P(0.5, 0.82); x.fillStyle = col(f.beardCol || hair); x.beginPath(); x.moveTo(a - 30 * L, b - 22 * L); x.quadraticCurveTo(a - 28 * L, b + 14 * L, a, b + 16 * L); x.quadraticCurveTo(a + 28 * L, b + 14 * L, a + 30 * L, b - 22 * L); x.quadraticCurveTo(a + 18 * L, b - 2 * L, a + 10 * L, b - 10 * L); x.lineTo(a - 10 * L, b - 10 * L); x.quadraticCurveTo(a - 18 * L, b - 2 * L, a - 30 * L, b - 22 * L); x.fill(); }
  if (f.goatee) { const [a, b] = P(0.5, 0.82); x.fillStyle = hair; x.beginPath(); x.moveTo(a - 6 * L, b - 4 * L); x.lineTo(a + 6 * L, b - 4 * L); x.lineTo(a, b + 9 * L); x.fill(); }
  if (f.stubble) { x.fillStyle = 'rgba(40,30,40,.55)'; for (let k = 0; k < 60; k++) { const t = Math.random() * Math.PI, r = 0.13 + Math.random() * 0.12; const [a, b] = P(0.5 + Math.cos(t) * r, 0.66 + Math.sin(t) * r * 0.8); x.fillRect(a, b, 1.3 * L, 1.3 * L); } }
  // mouth
  const [mx, my] = P(0.5 + (f.mouthX || 0), 0.69);
  x.strokeStyle = ink; x.lineWidth = 3.4 * L; x.fillStyle = '#7a1f2a';
  switch (f.mouth || 'smile') {
    case 'grin': x.beginPath(); x.moveTo(mx - 13 * L, my - 2 * L); x.quadraticCurveTo(mx, my + 16 * L, mx + 13 * L, my - 2 * L); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillRect(mx - 10 * L, my - 1 * L, 20 * L, 4 * L); break;
    case 'open': x.beginPath(); x.ellipse(mx, my + 3 * L, 7 * L, 8 * L, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#ff7f8a'; x.beginPath(); x.ellipse(mx, my + 7 * L, 4.5 * L, 3 * L, 0, 0, 7); x.fill(); break;
    case 'line': x.beginPath(); x.moveTo(mx - 8 * L, my + 2 * L); x.lineTo(mx + 8 * L, my + 2 * L); x.stroke(); break;
    case 'smirk': x.beginPath(); x.moveTo(mx - 9 * L, my + 3 * L); x.quadraticCurveTo(mx + 2 * L, my + 6 * L, mx + 11 * L, my - 3 * L); x.stroke(); break;
    case 'frown': x.beginPath(); x.moveTo(mx - 9 * L, my + 5 * L); x.quadraticCurveTo(mx, my - 2 * L, mx + 9 * L, my + 5 * L); x.stroke(); break;
    case 'cat': x.beginPath(); x.moveTo(mx - 9 * L, my); x.quadraticCurveTo(mx - 4 * L, my + 6 * L, mx, my + 1 * L); x.quadraticCurveTo(mx + 4 * L, my + 6 * L, mx + 9 * L, my); x.stroke(); break;
    case 'gap': x.beginPath(); x.moveTo(mx - 12 * L, my - 1 * L); x.quadraticCurveTo(mx, my + 14 * L, mx + 12 * L, my - 1 * L); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillRect(mx - 8 * L, my, 6.5 * L, 4 * L); x.fillRect(mx + 1.5 * L, my, 6.5 * L, 4 * L); break;
    default: x.beginPath(); x.moveTo(mx - 10 * L, my); x.quadraticCurveTo(mx, my + 9 * L, mx + 10 * L, my); x.stroke();
  }
  if (f.lips) { x.fillStyle = col(f.lips); x.beginPath(); x.ellipse(mx, my + 5.5 * L, 6.5 * L, 2.4 * L, 0, 0, 7); x.fill(); }
  x.restore();
}

// ---------- the heroes' faces ----------
export const HERO_FACES = {
  raju: { eye: 'round', irisCol: '#6a3a18', irisLight: '#c07a3a', brow: 'thick', mouth: 'grin', stache: true, hair: '#1a1626', stubble: true },
  pinky: { eye: 'almond', irisCol: '#8a3fd1', irisLight: '#d6a2ff', brow: 'arched', mouth: 'cat', lashes: true, bindi: true, blush: true, lips: '#e0456e', hair: '#c2477e' },
  bunty: { eye: 'narrow', irisCol: '#3a2412', brow: 'angry', mouth: 'smirk', goatee: true, hair: '#1a1626', mouthX: 0.02 },
  golu: { eye: 'round', eyeW: 0.19, eyeH: 0.17, irisCol: '#2e6b3a', irisLight: '#7ed98a', brow: 'thin', mouth: 'gap', freckles: true, blush: true, hair: '#2a2238' },
};
const heroCache = new Map();
export function heroFaceMaterial(id) {
  if (heroCache.has(id)) return heroCache.get(id);
  const f = HERO_FACES[id] || HERO_FACES.raju;
  const t = canvasTex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); drawFace(x, 0, 0, 256, f); });
  const m = new THREE.MeshToonMaterial({ map: t, gradientMap, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  heroCache.set(id, m); return m;
}

// ---------- 16 faces for the crowd, in one 4 x 4 atlas ----------
const NPC_FACES = [
  { eye: 'round', mouth: 'smile', brow: 'normal' }, { eye: 'almond', mouth: 'cat', brow: 'arched', lashes: true, bindi: true, lips: '#c23a5a' },
  { eye: 'narrow', mouth: 'line', brow: 'thick', stache: true }, { eye: 'round', mouth: 'open', brow: 'arched', blush: true },
  { eye: 'sleepy', mouth: 'smirk', brow: 'thin', stubble: true }, { eye: 'almond', mouth: 'smile', brow: 'thin', lashes: true, lips: '#d9566e' },
  { eye: 'round', mouth: 'frown', brow: 'angry', beard: true, beardCol: '#2a2238' }, { eye: 'narrow', mouth: 'smile', brow: 'normal', age: true, stache: true, hair: '#d9d9e2' },
  { eye: 'round', mouth: 'grin', brow: 'normal', freckles: true }, { eye: 'almond', mouth: 'open', brow: 'arched', lashes: true, bindi: true, blush: true },
  { eye: 'sleepy', mouth: 'line', brow: 'thick', beard: true, beardCol: '#d9d9e2', age: true, hair: '#d9d9e2' }, { eye: 'round', mouth: 'cat', brow: 'thin', blush: true },
  { eye: 'narrow', mouth: 'smirk', brow: 'angry', goatee: true }, { eye: 'almond', mouth: 'smile', brow: 'arched', lashes: true, age: true, tilak: true },
  { eye: 'round', mouth: 'gap', brow: 'normal', freckles: true, blush: true }, { eye: 'sleepy', mouth: 'smile', brow: 'normal', stache: true, tilak: true },
];
export const NPC_FACE_COUNT = NPC_FACES.length;
export const NPC_FACE_FEMININE = [1, 3, 5, 9, 11, 13];   // faces drawn with lashes or bindi, matched to long hair or a saree
let npcAtlas = null;
export function npcFaceAtlas() {
  if (npcAtlas) return npcAtlas;
  const irises = ['#5a3a20', '#3a2412', '#6a4a2a', '#2e4a6b', '#4a3a20', '#2e5a3a'];
  npcAtlas = canvasTex(512, 512, (x) => {
    x.clearRect(0, 0, 512, 512);
    NPC_FACES.forEach((f, i) => drawFace(x, (i % 4) * 128, Math.floor(i / 4) * 128, 128, { irisCol: irises[i % irises.length], ...f }));
  });
  return npcAtlas;
}

// ---------- clothing patterns for the crowd: a 4 x 4 atlas of grey designs tinted by each person's colour ----------
// tops 0-7: plain, stripes, checks, pinstripe, kurta (placket and embroidered hem), polo, printed tee, polka dots
// bottoms 8-11 (for skirts, sarees and lungis): border saree, checked lungi, plain, floral
let clothAtlas = null;
export const CLOTH = { plain: 0, stripes: 1, checks: 2, pin: 3, kurta: 4, polo: 5, tee: 6, dots: 7, saree: 8, lungi: 9, skirt: 10, floral: 11 };
export function clothPatternAtlas() {
  if (clothAtlas) return clothAtlas;
  clothAtlas = canvasTex(512, 512, (x) => {
    const tile = (i, fn) => { const ox = (i % 4) * 128, oy = Math.floor(i / 4) * 128; x.save(); x.beginPath(); x.rect(ox, oy, 128, 128); x.clip(); x.translate(ox, oy); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); fn(); x.restore(); };
    const dark = 'rgba(30,25,45,.42)', light = 'rgba(255,255,255,.9)';
    tile(0, () => { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, 100, 128, 28); });
    tile(1, () => { x.fillStyle = dark; for (let k = 0; k < 128; k += 16) x.fillRect(0, k, 128, 7); });
    tile(2, () => { x.fillStyle = 'rgba(30,25,45,.28)'; for (let k = 0; k < 128; k += 20) { x.fillRect(k, 0, 8, 128); x.fillRect(0, k, 128, 8); } });
    tile(3, () => { x.fillStyle = dark; for (let k = 0; k < 128; k += 8) x.fillRect(k, 0, 2, 128); });
    tile(4, () => {   // kurta: front placket with buttons, embroidered hem and neckline (front is the tile's middle)
      x.fillStyle = 'rgba(200,150,40,.9)'; x.fillRect(0, 108, 128, 12); x.fillRect(56, 0, 16, 40);
      x.fillStyle = '#7a3a12'; for (let k = 0; k < 16; k++) { x.beginPath(); x.arc(k * 8 + 4, 114, 2.4, 0, 7); x.fill(); } for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(64, 6 + k * 9, 2.4, 0, 7); x.fill(); }
    });
    tile(5, () => { x.fillStyle = dark; x.fillRect(48, 0, 32, 10); x.fillRect(60, 10, 8, 26); x.fillStyle = '#ffffff'; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(64, 14 + k * 8, 2, 0, 7); x.fill(); } x.fillStyle = 'rgba(30,25,45,.25)'; x.fillRect(0, 118, 128, 10); });
    tile(6, () => {   // printed tee: an original sun-and-wave motif on the chest
      x.fillStyle = '#ff9933'; x.beginPath(); x.arc(64, 44, 16, 0, 7); x.fill();
      x.strokeStyle = '#2a6fd1'; x.lineWidth = 5; x.beginPath(); for (let k = 0; k <= 48; k += 4) x.lineTo(40 + k, 66 + Math.sin(k / 4) * 4); x.stroke();
      x.fillStyle = '#1b1530'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.fillText('DESI', 64, 88);
    });
    tile(7, () => { x.fillStyle = dark; for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) { x.beginPath(); x.arc(q * 16 + (r % 2) * 8 + 4, r * 16 + 8, 3.2, 0, 7); x.fill(); } });
    tile(8, () => { x.fillStyle = 'rgba(210,160,30,.95)'; x.fillRect(0, 100, 128, 28); x.fillStyle = '#a0201e'; for (let k = 0; k < 16; k++) { x.beginPath(); x.moveTo(k * 8, 104); x.lineTo(k * 8 + 4, 112); x.lineTo(k * 8 + 8, 104); x.fill(); } x.fillStyle = 'rgba(210,160,30,.7)'; for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) { x.beginPath(); x.arc(q * 22 + 10 + (r % 2) * 11, r * 22 + 12, 2.6, 0, 7); x.fill(); } });
    tile(9, () => { x.fillStyle = 'rgba(30,25,45,.35)'; for (let k = 0; k < 128; k += 24) { x.fillRect(k, 0, 10, 128); x.fillRect(0, k, 128, 10); } x.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 128; k += 24) x.fillRect(k + 14, 0, 2, 128); });
    tile(10, () => { x.fillStyle = 'rgba(30,25,45,.18)'; x.fillRect(0, 112, 128, 16); });
    tile(11, () => { for (let k = 0; k < 14; k++) { const fx = (k * 37) % 120 + 6, fy = (k * 53) % 118 + 6; x.fillStyle = ['#ff4f6d', '#ffd23f', '#ffffff'][k % 3]; for (let p = 0; p < 5; p++) { x.beginPath(); x.arc(fx + Math.cos(p * 1.26) * 4, fy + Math.sin(p * 1.26) * 4, 3, 0, 7); x.fill(); } x.fillStyle = '#7a3a12'; x.beginPath(); x.arc(fx, fy, 2, 0, 7); x.fill(); } });
    void light;
  });
  return clothAtlas;
}

// ---------- hero shirt textures: full colour, one per hero (and outfit colours) ----------
const shirtCache = new Map();
export function heroShirtMaterial(id, top, accent) {
  const key = id + top + '/' + accent; if (shirtCache.has(key)) return shirtCache.get(key);
  const T = col(top), A = col(accent);
  const t = canvasTex(256, 128, (x) => {
    x.fillStyle = T; x.fillRect(0, 0, 256, 128);
    const F = 128;   // the front of the chest is the middle of the texture
    if (id === 'raju') {   // kurta: placket with buttons, embroidered hem
      x.fillStyle = 'rgba(0,0,0,.06)'; for (let k = 0; k < 256; k += 6) x.fillRect(k, 0, 2, 128);
      x.fillStyle = A; x.fillRect(F - 9, 0, 18, 60); x.fillRect(0, 108, 256, 14);
      x.fillStyle = '#fff3e0'; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(F, 8 + k * 14, 3.5, 0, 7); x.fill(); }
      x.fillStyle = '#7a2e12'; for (let k = 0; k < 32; k++) { x.beginPath(); x.moveTo(k * 8, 110); x.lineTo(k * 8 + 4, 118); x.lineTo(k * 8 + 8, 110); x.fill(); }
    } else if (id === 'pinky') {   // jacket: zip, panels, a star patch
      x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, 70, 128); x.fillRect(186, 0, 70, 128);
      x.fillStyle = '#1b1530'; x.fillRect(F - 2, 0, 4, 128); for (let k = 0; k < 128; k += 6) x.fillRect(F - 5, k, 10, 2);
      x.fillStyle = A; x.save(); x.translate(F + 34, 46); x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 16, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.restore();
      x.fillStyle = '#fff'; x.fillRect(F - 46, 70, 22, 16); x.fillStyle = '#2ec4ff'; x.fillRect(F - 44, 72, 18, 12);
    } else if (id === 'bunty') {   // graphic tee: an original lightning badge and a chain
      x.fillStyle = A; x.beginPath(); x.arc(F, 54, 30, 0, 7); x.fill();
      x.fillStyle = '#ffd23f'; x.beginPath(); x.moveTo(F + 6, 28); x.lineTo(F - 12, 58); x.lineTo(F, 58); x.lineTo(F - 6, 82); x.lineTo(F + 14, 48); x.lineTo(F + 2, 48); x.closePath(); x.fill();
      x.fillStyle = '#1b1530'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('NO CHILL', F, 106);
      x.strokeStyle = '#ffd23f'; x.lineWidth = 3; x.beginPath(); x.arc(F, -10, 34, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
    } else {   // golu: checked shirt with a pocket and buttons
      x.fillStyle = 'rgba(30,25,45,.22)'; for (let k = 0; k < 256; k += 18) { x.fillRect(k, 0, 7, 128); x.fillRect(0, k / 2, 256, 4); }
      x.fillStyle = A; x.globalAlpha = 0.35; for (let k = 9; k < 256; k += 36) x.fillRect(k, 0, 3, 128); x.globalAlpha = 1;
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(F - 2, 0, 4, 128); x.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(F + 6, 10 + k * 22, 3, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(30,25,45,.5)'; x.lineWidth = 2; x.strokeRect(F + 18, 30, 26, 24);
    }
  });
  const m = new THREE.MeshToonMaterial({ map: t, gradientMap }); shirtCache.set(key, m); return m;
}

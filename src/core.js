// Shared helpers: math, cel-shaded materials, ink outlines and geometry baking.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A round world: everything that takes part in the fog bends down with its distance from the camera, so the ground
// curves away to the horizon like a small planet. The depth pass for shadows and the sky stay flat.
export const CURVE_R = 5200;   // the planet's radius in metres, as it looks
{
  const pv = THREE.ShaderChunk.project_vertex, flat = 'mvPosition = modelViewMatrix * mvPosition;';
  if (pv.includes(flat) && !pv.includes('cwP')) THREE.ShaderChunk.project_vertex = pv.replace(flat, `
#if defined( USE_FOG ) && !defined( DEPTH_PACKING ) && !defined( NO_CURVE )
	vec4 cwP = modelMatrix * mvPosition; vec2 cwD = cwP.xz - cameraPosition.xz; cwP.y -= dot( cwD, cwD ) * ${(1 / (2 * CURVE_R)).toFixed(8)};
	mvPosition = viewMatrix * cwP;
#else
	${flat}
#endif`);
}
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0), ZAX = V(0, 0, 1);
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
export const hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const angleDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const INK = 0x1b1530;

export const gradientMap = (() => {
  // four soft steps: still anime, but rounder shading than the old three hard bands
  const d = new Uint8Array([138, 138, 138, 255, 184, 184, 184, 255, 226, 226, 226, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const cache = new Map();
export function toon(color, opts = {}) {
  const key = `t${color}-${opts.side || 0}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshToonMaterial({ color, gradientMap, side: opts.side ?? THREE.FrontSide }));
  return cache.get(key);
}
export function glow(color) {
  const key = `g${color}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  return cache.get(key);
}
export function lineMat(color = INK) {
  const key = `l${color}`;
  if (!cache.has(key)) cache.set(key, new THREE.LineBasicMaterial({ color }));
  return cache.get(key);
}
export function texMat(tex, side = THREE.FrontSide) { return new THREE.MeshToonMaterial({ map: tex, gradientMap, side }); }
export function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData = { canvas: c, draw };
  return t;
}
export function redraw(t) { const c = t.userData.canvas; t.userData.draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; }

function makeOutline(width) {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${width.toFixed(3)};`); };
  m.customProgramCacheKey = () => 'ink' + width;
  return m;
}
export const outlineThin = makeOutline(0.022);
export const outlineMid = makeOutline(0.05);
export const outlineThick = makeOutline(0.12);

export function mesh(geo, mat, opts = {}) {
  const { outline = outlineThin } = opts;
  const m = new THREE.Mesh(geo, typeof mat === 'number' ? toon(mat) : mat);
  if (outline) { const o = new THREE.Mesh(geo, outline); o.userData.ink = true; m.add(o); }
  return m;
}
export function box(w, h, d, color, x = 0, y = 0, z = 0, outline = outlineThin) { return mesh(new THREE.BoxGeometry(w, h, d), color, { outline }).translateX(x).translateY(y).translateZ(z); }
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 12, outline = outlineThin) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, { outline }).translateX(x).translateY(y).translateZ(z); }
export function ball(r, color, x = 0, y = 0, z = 0, outline = outlineThin) { return mesh(new THREE.SphereGeometry(r, 14, 10), color, { outline }).translateX(x).translateY(y).translateZ(z); }
export function limb(a, b, r, mat, outline = outlineThin, seg = 10) {
  const dir = b.clone().sub(a); const len = dir.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, seg), mat, { outline });
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

// ---- baking: merges static parts into a few draw calls ----
const tmpColor = new THREE.Color();
export function prepGeo(geo, matrix, isLine, color) {
  let g = geo.clone();
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(matrix);
  const keep = isLine ? ['position'] : color === 'keep' ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
  if (color === 'keep') color = undefined;
  for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
  if (!isLine && !g.attributes.normal) g.computeVertexNormals();
  if (!isLine && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (color !== undefined) {
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    tmpColor.set(color); for (let i = 0; i < n; i++) { arr[i * 3] = tmpColor.r; arr[i * 3 + 1] = tmpColor.g; arr[i * 3 + 2] = tmpColor.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  g.morphAttributes = {};
  return tessellate(g, isLine);
}
// The round world bends vertices, so long flat pieces (roads, the runway, big ground) get cut into shorter ones
// that can follow the curve. Small pieces pass through untouched.
const TESS = 60;
export function tessellate(g, isLine = false, maxLen = TESS) {
  const pos = g.attributes.position, n = pos.count, P = pos.array, M2 = maxLen * maxLen;
  const d2 = (i, j) => { const dx = P[i * 3] - P[j * 3], dy = P[i * 3 + 1] - P[j * 3 + 1], dz = P[i * 3 + 2] - P[j * 3 + 2]; return dx * dx + dy * dy + dz * dz; };
  let need = false;
  if (isLine) { for (let i = 0; i + 1 < n && !need; i += 2) need = d2(i, i + 1) > M2; }
  else for (let i = 0; i + 2 < n && !need; i += 3) need = d2(i, i + 1) > M2 || d2(i + 1, i + 2) > M2 || d2(i, i + 2) > M2;
  if (!need) return g;
  const names = Object.keys(g.attributes), attrs = names.map((k) => g.attributes[k]), out = names.map(() => []);
  const vert = (i) => attrs.map((a) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)));
  const mid = (a, b) => a.map((v, k) => v.map((x, j) => (x + b[k][j]) / 2));
  const len2 = (a, b) => { const p = a[names.indexOf('position')], q = b[names.indexOf('position')]; return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; };
  const emit = (v) => v.forEach((arr, k) => { for (const x of arr) out[k].push(x); });
  const seg = (a, b, depth) => { if (depth < 8 && len2(a, b) > M2) { const m = mid(a, b); seg(a, m, depth + 1); seg(m, b, depth + 1); } else { emit(a); emit(b); } };
  const tri = (a, b, c, depth) => {
    const ab = len2(a, b), bc = len2(b, c), ca = len2(c, a), m = Math.max(ab, bc, ca);
    if (depth >= 10 || m <= M2) { emit(a); emit(b); emit(c); return; }
    if (m === ab) { const x = mid(a, b); tri(a, x, c, depth + 1); tri(x, b, c, depth + 1); }
    else if (m === bc) { const x = mid(b, c); tri(a, b, x, depth + 1); tri(a, x, c, depth + 1); }
    else { const x = mid(c, a); tri(a, b, x, depth + 1); tri(x, b, c, depth + 1); }
  };
  if (isLine) for (let i = 0; i + 1 < n; i += 2) seg(vert(i), vert(i + 1), 0);
  else for (let i = 0; i + 2 < n; i += 3) {
    if (d2(i, i + 1) <= M2 && d2(i + 1, i + 2) <= M2 && d2(i, i + 2) <= M2) { emit(vert(i)); emit(vert(i + 1)); emit(vert(i + 2)); }
    else tri(vert(i), vert(i + 1), vert(i + 2), 0);
  }
  const ng = new THREE.BufferGeometry();
  names.forEach((k, i) => ng.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[i]), attrs[i].itemSize)));
  return ng;
}
// plain coloured toon meshes all go into one vertex-coloured bucket: a whole district of colours in one draw
const plainToon = (m) => m.isMeshToonMaterial && !m.map && !m.vertexColors && !m.transparent && m.side === THREE.FrontSide && m.emissive.getHex() === 0 && m.gradientMap === gradientMap;
function addToBucket(buckets, obj, matrix) {
  const isLine = !!obj.isLineSegments, mat = obj.material;
  if (!isLine && (plainToon(mat) || mat === vcMat)) {
    const ns = !!mat.userData?.noShadow, key = ns ? 'VCn' : 'VCs';
    if (!buckets.has(key)) buckets.set(key, { mat: vcMat, isLine: false, geos: [], cast: !ns });
    buckets.get(key).geos.push(prepGeo(obj.geometry, matrix, false, mat === vcMat ? 'keep' : mat.color.getHex()));
    return;
  }
  const key = mat.uuid + (isLine ? 'L' : 'M');
  if (!buckets.has(key)) buckets.set(key, { mat, isLine, geos: [], cast: !mat.userData?.noShadow });
  buckets.get(key).geos.push(prepGeo(obj.geometry, matrix, isLine, mat.vertexColors ? 'keep' : undefined));
}
function buildBuckets(buckets, target, shadows) {
  const out = [];
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    const o = b.isLine ? new THREE.LineSegments(merged, b.mat) : new THREE.Mesh(merged, b.mat);
    if (!b.isLine && shadows && b.mat.isMeshToonMaterial) { o.castShadow = b.cast; o.receiveShadow = true; }
    target.add(o); out.push(o);
  }
  return out;
}
// Bakes everything under root (world space) into merged meshes added to target.
export function bakeWorld(root, target, shadows = true) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => { if ((o.isMesh && !o.isInstancedMesh) || o.isLineSegments) addToBucket(buckets, o, o.matrixWorld); });
  return buildBuckets(buckets, target, shadows);
}
// Bakes the direct mesh children of a group (keeps sub-groups, which may animate).
export function bakeChildren(group) {
  const buckets = new Map(), gone = [];
  for (const c of group.children) {
    if (!c.isMesh) continue;
    c.updateMatrix(); addToBucket(buckets, c, c.matrix);
    for (const cc of c.children) if (cc.isMesh) { cc.updateMatrix(); addToBucket(buckets, cc, c.matrix.clone().multiply(cc.matrix)); }
    gone.push(c);
  }
  gone.forEach((c) => group.remove(c));
  return buildBuckets(buckets, group, false);
}
// Bakes a whole group into ONE vertex-coloured mesh plus one outline: two draw calls for a full vehicle.
export const vcMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
export function bakeColored(group, outline = outlineThin) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), geos = [], inkGeos = [];
  const m4 = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh || o.userData.ink || o.userData.keep) return;
    m4.multiplyMatrices(inv, o.matrixWorld);
    const col = o.material.vertexColors && o.geometry.attributes.color ? 'keep' : o.material.color ? o.material.color.getHex() : 0xffffff;
    geos.push(prepGeo(o.geometry, m4, false, col));
    if (o.children.some((c) => c.userData.ink)) inkGeos.push(prepGeo(o.geometry, m4, false));
  });
  const merged = mergeGeometries(geos, false);
  const m = new THREE.Mesh(merged, vcMat);
  if (outline && inkGeos.length) { const o = new THREE.Mesh(mergeGeometries(inkGeos, false), outline); o.userData.ink = true; m.add(o); }
  return m;
}
// Replaces the static (non-group) children of a group with a single coloured mesh.
export function bakeGroupColored(group) {
  const statics = group.children.filter((c) => c.isMesh && !c.userData.keep);
  if (!statics.length) return;
  const tmp = new THREE.Group(); tmp.matrixAutoUpdate = false;
  statics.forEach((c) => { group.remove(c); tmp.add(c); });
  const baked = bakeColored(tmp);
  group.add(baked);
}
// Bakes a whole model (wheels and all) into one coloured mesh + outline, keeping see-through parts as they are.
export function bakeWhole(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), kept = [];
  // see-through parts sharing a material (windows, signs) are merged into one mesh each
  const byMat = new Map();
  group.traverse((o) => { if (o.isMesh && o.userData.keep) { const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(g); } });
  for (const [mat, gs] of byMat) {
    let geo = gs[0];
    if (gs.length > 1) { const norm = gs.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }); geo = mergeGeometries(norm, false) || gs[0]; }
    const k = new THREE.Mesh(geo, mat); k.userData.keep = true; kept.push(k);
  }
  const out = new THREE.Group(); out.add(bakeColored(group)); kept.forEach((k) => out.add(k));
  return out;
}

// ---------- surface detail, all made in code (no downloads) ----------
// tileable value noise in 0..1, sized n x n
export function tileNoise(n, cells, seed = 1) {
  let a = seed * 9301 + 49297; const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  const g = []; for (let i = 0; i < cells * cells; i++) g.push(rnd());
  const at = (x, y) => g[((y + cells) % cells) * cells + ((x + cells) % cells)], sm = (t) => t * t * (3 - 2 * t);
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * cells, fy = y / n * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    out[y * n + x] = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
  }
  return out;
}
function dataTex(n, fill, srgb = true) {
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const [r, g, b] = fill(i % n, Math.floor(i / n)); d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// soft blotches and grit, multiplied over a ground colour
export const groundDetail = (() => {
  const n = 128, a = tileNoise(n, 8, 3), b = tileNoise(n, 32, 7), c = tileNoise(n, 64, 11);
  return dataTex(n, (x, y) => { const i = y * n + x, v = 196 + a[i] * 40 + b[i] * 14 + (c[i] > 0.82 ? -18 : 0); return [v, v, v * 0.98]; });
})();
// asphalt: dark grit with lighter specks and the odd patch
export const asphaltTex = (() => {
  const n = 256, a = tileNoise(n, 6, 5), b = tileNoise(n, 128, 13), c = tileNoise(n, 12, 17);
  return dataTex(n, (x, y) => { const i = y * n + x; let v = 112 + b[i] * 12 + a[i] * 14; if (b[i] > 0.9) v += 16; if (c[i] > 0.8) v -= 8; return [v, v + 2, v + 7]; });
})();
// rippling water: a normal map from two layers of noise
export const waterNormal = (() => {
  const n = 128, a = tileNoise(n, 8, 19), b = tileNoise(n, 16, 23);
  const h = (x, y) => { const i = ((y + n) % n) * n + ((x + n) % n); return a[i] * 0.7 + b[i] * 0.5; };
  return dataTex(n, (x, y) => { const dx = (h(x + 1, y) - h(x - 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6, l = Math.hypot(dx, dy, 1); return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; }, false);
})();
// scale a geometry's UVs so a texture tiles every `tile` metres
export function tileUV(geo, w, d, tile = 6) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile); return geo; }

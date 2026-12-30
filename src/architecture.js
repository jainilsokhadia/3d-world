// Building styles seen around India, as original low-poly takes: Amdavad pol houses with carved wooden
// balconies and tiled roofs, golden sandstone havelis with jharokha bay windows, bright Goan villas with
// white trim and a balcao porch, Bombay art deco with rounded corners, glass towers, long chawls with
// open corridors, colonial blocks with colonnades, and modern homes with cantilevers.
import * as THREE from 'three';
import { rand, pick, randi, hex, canvasTex, toon, box, cyl, mesh, gradientMap } from './core.js';

export const STYLES = ['classic', 'pol', 'haveli', 'goan', 'deco', 'glass', 'chawl', 'colonial', 'modern', 'kerala', 'cottage'];
const WALLS = {
  pol: [0xf2c46d, 0x7fc8c2, 0xe98b7b, 0xb7a6e0, 0xf3e3c3, 0x9fd38a],
  haveli: [0xe2b46a, 0xd9a35a, 0xe8c07e],
  goan: [0x2f9bd6, 0xf2c230, 0xe2547a, 0x3fae7a, 0xe8792e, 0x8a5fd1],
  deco: [0xf6e7c8, 0xbfe3d6, 0xf7c9b0, 0xe8d8f0, 0xfff1d6],
  glass: [0x5aa9e6, 0x4fc3b8, 0x7f8fd9],
  chawl: [0xe9d9b0, 0xc9dbe8, 0xf0c8a8, 0xd8e6c2],
  colonial: [0xf4ead2, 0xf1dca0, 0xe9e2d8, 0xd7c6a8],
  modern: [0xf2f2ee, 0xd9dde3, 0xe8dccb],
  kerala: [0xf4ead2, 0xe8d8b8, 0xf2e2c4],
  cottage: [0xfaf6ee, 0xf1e6d2, 0xe9eef2],
};
const WOOD = 0x6b3f22, TILE = 0xb8553a, SAND = 0xe8c07e;

export function makeArchitecture({ W, boxGeoUV, edges, facadeClassic }) {
  const mats = new Map();
  const M = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
  // One material per style, shared by every colour: the texture's light neutral greys are "wall" (marked in its
  // alpha) and take each building's own colour from its vertex colours; windows, wood and trim keep their colours.
  // So a whole district of one style is a single draw call.
  const markWall = (x) => {
    if (!x.getImageData) return;
    const id = x.getImageData(0, 0, 256, 256), d = id && id.data; if (!d || !x.putImageData) return;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i + 3] = Math.max(r, g, b) - Math.min(r, g, b) < 5 && r > 95 ? 255 : 140; }
    x.putImageData(id, 0, 0);
  };
  const tintShader = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 facT = texture2D( map, vMapUv ); float wallK = smoothstep( 0.62, 0.95, facT.a ); diffuseColor.rgb *= facT.rgb * mix( vec3( 1.0 ), vColor.rgb, wallK );')
      .replace('#include <color_fragment>', '');
  };
  const tex = (key, draw) => M('t' + key, () => { const m = new THREE.MeshToonMaterial({ map: canvasTex(256, 256, (x, w, h) => { draw(x, w, h); markWall(x); }, true), gradientMap, vertexColors: true }); m.onBeforeCompile = tintShader; m.userData.facade = true; return m; });
  const tint = (geo, wall) => { const c = new THREE.Color(wall), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const shade = (c, k) => { const o = new THREE.Color(c).multiplyScalar(k); return '#' + o.getHexString(); };

  // ---------- facade textures: one tile is 12 m square, 4 floors by 4 bays ----------
  const FAC = {
    pol: (wall) => tex('pol', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        x.fillStyle = '#5a321b'; x.fillRect(0, y + 54, 256, 10);                                   // carved wooden floor band
        x.fillStyle = '#8a5530'; for (let k = 0; k < 32; k++) { x.beginPath(); x.arc(k * 8 + 4, y + 59, 2.6, 0, 7); x.fill(); }
        for (let q = 0; q < 4; q++) {
          const ox = q * 64 + 16, oy = y + 10;
          x.fillStyle = '#5a321b'; x.fillRect(ox - 4, oy - 4, 40, 44);                              // wooden frame
          x.fillStyle = '#3a2416'; x.fillRect(ox, oy, 32, 36);
          x.fillStyle = '#7fb6d9'; x.fillRect(ox + 3, oy + 3, 12, 30); x.fillRect(ox + 17, oy + 3, 12, 30);
          x.fillStyle = '#5a321b'; for (let b = 0; b < 4; b++) x.fillRect(ox + 3, oy + 6 + b * 8, 26, 2);   // wooden bars
          x.fillStyle = '#8a5530'; x.beginPath(); x.moveTo(ox - 6, oy - 4); x.lineTo(ox + 16, oy - 12); x.lineTo(ox + 38, oy - 4); x.fill();   // carved hood
        }
      }
    }),
    haveli: (wall) => tex('haveli', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      x.strokeStyle = shade(0xffffff, 0.85); x.lineWidth = 1; for (let k = 0; k < 256; k += 8) { x.beginPath(); x.moveTo(0, k); x.lineTo(256, k); x.stroke(); }   // stone courses
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        const ox = q * 64 + 12, oy = r * 64 + 8;
        x.fillStyle = shade(0xffffff, 0.7); x.beginPath(); x.moveTo(ox, oy + 48); x.lineTo(ox, oy + 18);    // cusped arch
        for (let c = 0; c < 3; c++) x.arc(ox + 7 + c * 13, oy + 18 - (c === 1 ? 6 : 0), 7, Math.PI, 0);
        x.lineTo(ox + 40, oy + 48); x.fill();
        x.fillStyle = '#4a2f1c'; x.fillRect(ox + 4, oy + 22, 32, 26);
        x.strokeStyle = shade(0xffffff, 1.1); x.lineWidth = 1.5;                                             // jali lattice
        for (let k = -26; k < 32; k += 6) { x.beginPath(); x.moveTo(ox + 4 + k, oy + 22); x.lineTo(ox + 30 + k, oy + 48); x.moveTo(ox + 30 + k, oy + 22); x.lineTo(ox + 4 + k, oy + 48); x.stroke(); }
        x.fillStyle = shade(0xffffff, 0.8); x.fillRect(ox - 4, oy + 50, 48, 5);
      }
      x.clearRect(0, 0, 0, 0);
    }),
    goan: (wall) => tex('goan', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++) {
        x.fillStyle = '#fafff0'; x.fillRect(0, r * 64 + 58, 256, 6);                                   // white cornice line
        for (let q = 0; q < 4; q++) {
          const ox = q * 64 + 14, oy = r * 64 + 8;
          x.fillStyle = '#fafff0'; x.fillRect(q * 64, r * 64, 5, 58);                                   // pilaster
          x.beginPath(); x.moveTo(ox - 5, oy + 48); x.lineTo(ox - 5, oy + 14); x.arc(ox + 18, oy + 14, 23, Math.PI, 0); x.lineTo(ox + 41, oy + 48); x.fill();   // moulding
          x.fillStyle = '#e9f1ec'; x.beginPath(); x.moveTo(ox, oy + 46); x.lineTo(ox, oy + 14); x.arc(ox + 18, oy + 14, 18, Math.PI, 0); x.lineTo(ox + 36, oy + 46); x.fill();
          x.strokeStyle = '#b9c7c0'; x.lineWidth = 1.5;                                               // shell panes
          for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(ox, oy + 14 + k * 8); x.lineTo(ox + 36, oy + 14 + k * 8); x.stroke(); }
          for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(ox + k * 9, oy + 4); x.lineTo(ox + k * 9, oy + 46); x.stroke(); }
        }
      }
    }),
    deco: (wall) => tex('deco', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        x.fillStyle = shade(0xffffff, 0.82); x.fillRect(0, y + 4, 256, 6);                               // eyebrow shades
        x.fillStyle = '#2a4b63'; x.fillRect(0, y + 14, 256, 30);                                     // ribbon windows
        x.fillStyle = '#9fd0ea'; for (let q = 0; q < 8; q++) x.fillRect(q * 32 + 3, y + 17, 26, 24);
        x.fillStyle = 'rgba(255,255,255,.55)'; for (let q = 0; q < 8; q++) x.fillRect(q * 32 + 6, y + 19, 4, 18);
        x.fillStyle = shade(0xffffff, 0.9); for (let k = 0; k < 3; k++) x.fillRect(0, y + 50 + k * 4, 256, 1.5);   // incised lines
      }
    }),
    glass: (wall) => tex('glass', (x) => {
      const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, shade(0xffffff, 1.25)); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, shade(0xffffff, 0.6));
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(30, 0); x.lineTo(90, 0); x.lineTo(10, 256); x.lineTo(-50, 256); x.fill();
      x.fillStyle = '#263241'; for (let k = 0; k <= 256; k += 16) x.fillRect(k - 1, 0, 2, 256); for (let k = 0; k <= 256; k += 64) x.fillRect(0, k - 2, 256, 4);
    }),
    chawl: (wall) => tex('chawl', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(60,50,40,.10)'; for (let k = 0; k < 40; k++) x.fillRect(rand(0, 256), rand(0, 256), rand(6, 30), rand(3, 12));   // weathering
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        const ox = q * 64, oy = r * 64;
        x.fillStyle = pick(['#2f7d5b', '#2a5fa1', '#8c3b2a', '#6a4fa0']); x.fillRect(ox + 8, oy + 14, 18, 40);   // door
        x.fillStyle = '#1b1530'; x.fillRect(ox + 34, oy + 18, 20, 20);                               // window with bars
        x.fillStyle = '#9ecbe8'; x.fillRect(ox + 36, oy + 20, 16, 16); x.fillStyle = '#1b1530'; for (let b = 0; b < 4; b++) x.fillRect(ox + 38 + b * 4, oy + 18, 1.5, 20);
        x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(ox, oy + 58, 64, 6);
      }
    }),
    colonial: (wall) => tex('col', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++) {
        x.fillStyle = '#fffaf0'; x.fillRect(0, r * 64 + 56, 256, 8);
        for (let q = 0; q < 4; q++) {
          const ox = q * 64 + 18, oy = r * 64 + 6;
          x.fillStyle = '#fffaf0'; x.fillRect(ox - 6, oy, 40, 6); x.fillRect(ox - 4, oy + 46, 36, 4);   // cornice and sill
          x.fillStyle = '#2e6b4a'; x.fillRect(ox, oy + 8, 28, 38);                                          // louvred shutters
          x.fillStyle = '#244f38'; for (let k = 0; k < 9; k++) x.fillRect(ox, oy + 10 + k * 4, 28, 1.5);
          x.fillStyle = '#1b1530'; x.fillRect(ox + 13, oy + 8, 2, 38);
        }
      }
    }),
    modern: (wall) => tex('mod', (x) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        x.fillStyle = '#33414f'; x.fillRect(10, y + 10, 110, 44); x.fillRect(150, y + 10, 60, 44);
        x.fillStyle = '#8fc3e3'; x.fillRect(13, y + 13, 104, 38); x.fillRect(153, y + 13, 54, 38);
        x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(20, y + 15, 6, 30); x.fillRect(160, y + 15, 5, 30);
        x.fillStyle = '#a5754a'; for (let k = 0; k < 8; k++) x.fillRect(214 + k * 5, y + 6, 3, 52);            // timber slats
      }
    }),
  };
  W.facadeStyle = (style, wall) => (FAC[style] || FAC.pol)(wall);

  const tileTex = () => M('tile', () => new THREE.MeshToonMaterial({ map: canvasTex(128, 128, (x) => {
    x.fillStyle = hex(TILE); x.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 8; r++) { x.fillStyle = 'rgba(60,20,10,.45)'; x.fillRect(0, r * 16 + 13, 128, 3); x.fillStyle = 'rgba(255,190,150,.25)'; for (let k = 0; k < 8; k++) x.fillRect(k * 16 + (r % 2) * 8, r * 16, 2, 13); }
  }, true), gradientMap }));
  const tinTex = () => M('tin', () => new THREE.MeshToonMaterial({ map: canvasTex(64, 64, (x) => {
    x.fillStyle = '#9aa3ad'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(40,50,60,.35)'; for (let k = 0; k < 64; k += 6) x.fillRect(k, 0, 2, 64);
    x.fillStyle = 'rgba(160,90,40,.35)'; for (let k = 0; k < 6; k++) x.fillRect(rand(0, 64), rand(0, 64), rand(4, 14), rand(4, 14));
  }, true), gradientMap }));
  const carved = () => M('carved', () => new THREE.MeshToonMaterial({ map: canvasTex(128, 32, (x) => {
    x.fillStyle = '#6b3f22'; x.fillRect(0, 0, 128, 32);
    x.fillStyle = '#4a2814'; for (let k = 0; k < 16; k++) { x.beginPath(); x.ellipse(k * 8 + 4, 16, 3, 9, 0, 0, 7); x.fill(); }
    x.fillStyle = '#9a6a3e'; x.fillRect(0, 0, 128, 3); x.fillRect(0, 29, 128, 3);
  }, true), gradientMap }));

  // ---------- small shape helpers ----------
  const tbox = (g, w, h, d, mat, x, y, z, ink = true, wall = 0xffffff) => {   // a textured box with world-scale UVs, tinted to its wall colour
    const geo = boxGeoUV(w, h, d); if (mat.vertexColors) tint(geo, wall); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); if (ink) edges(g, geo, m); return m;
  };
  const gable = (g, x, z, w, d, y, rh, mat) => {   // tiled pitched roof along the longer side
    const along = w >= d, span = (along ? d : w) + 0.9, len = (along ? w : d) + 0.9;
    const s = new THREE.Shape(); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(0, rh); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (along) m.rotation.y = Math.PI / 2; g.add(m); edges(g, geo, m); return m;
  };
  const hip = (g, x, z, w, d, y, rh, mat) => {
    const geo = new THREE.ConeGeometry(1, rh, 4, 1).rotateY(Math.PI / 4).translate(0, rh / 2, 0).scale((w + 1.2) / Math.SQRT2, 1, (d + 1.2) / Math.SQRT2);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); edges(g, geo, m); return m;
  };
  const dome = (g, x, y, z, r, color) => { g.add(mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color).translateX(x).translateY(y).translateZ(z)); g.add(cyl(0.06, 0.12, r * 0.8, 0xd9a85c, x, y + r + r * 0.3, z, 6, false)); };
  const chhatri = (g, x, y, z, s, stone) => {
    g.add(box(2.2 * s, 0.25, 2.2 * s, stone, x, y + 0.12, z, false));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cyl(0.1 * s, 0.1 * s, 1.6 * s, stone, x + a * 0.85 * s, y + 0.25 + 0.8 * s, z + b * 0.85 * s, 6, false));
    g.add(box(2.5 * s, 0.22, 2.5 * s, stone, x, y + 1.95 * s, z, false)); dome(g, x, y + 2.05 * s, z, 1.05 * s, stone);
  };
  const roofRec = (cx, cz, w, d, top) => W.roofs.push({ minX: cx - w / 2 - 0.2, maxX: cx + w / 2 + 0.2, minZ: cz - d / 2 - 0.2, maxZ: cz + d / 2 + 0.2, top });
  const sides = (cx, cz, w, d) => [[cx, cz - d / 2, 0, -1, w], [cx, cz + d / 2, 0, 1, w], [cx - w / 2, cz, -1, 0, d], [cx + w / 2, cz, 1, 0, d]];

  // ---------- the styles ----------
  const B = {
    pol(g, cx, cz, w, d, h, wall) {
      h = Math.min(h, 12); const fl = Math.max(2, Math.round(h / 3.6)); h = fl * 3.6;
      tbox(g, w, h, d, FAC.pol(wall), cx, h / 2, cz, true, wall);
      for (const [sx, sz, nx, nz, len] of sides(cx, cz, w, d)) {   // carved wooden balcony band on every upper floor
        if (len < 5) continue;
        for (let f = 1; f < fl; f++) {
          const y = f * 3.6 - 0.2, bw = len * 0.82, bx = sx + nx * 0.55, bz = sz + nz * 0.55;
          const plate = new THREE.Mesh(new THREE.BoxGeometry(nx ? 1.1 : bw, 0.18, nx ? bw : 1.1), toon(WOOD)); plate.position.set(bx, y, bz); g.add(plate);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(nx ? 0.12 : bw, 0.9, nx ? bw : 0.12), carved()); rail.position.set(sx + nx * 1.05, y + 0.55, sz + nz * 1.05); g.add(rail);
          for (let k = -1; k <= 1; k += 2) { const br = box(0.18, 0.7, 0.18, WOOD, bx + (nx ? 0 : k * bw * 0.4), y - 0.4, bz + (nx ? k * bw * 0.4 : 0), false); g.add(br); }   // brackets
        }
      }
      gable(g, cx, cz, w, d, h, Math.min(3.2, Math.min(w, d) * 0.35), tileTex());
      g.add(box(Math.min(w, 6), 0.6, 1.4, 0xd8c3a5, cx, 0.3, cz - d / 2 - 0.7, false));   // otla: the sitting platform out front
      roofRec(cx, cz, w, d, h + 0.6); return h;
    },
    haveli(g, cx, cz, w, d, h, wall) {
      h = Math.max(7, Math.min(h, 16)); const fl = Math.round(h / 3.4); h = fl * 3.4;
      tbox(g, w, h, d, FAC.haveli(wall), cx, h / 2, cz, true, wall);
      g.add(box(w + 0.5, 0.35, d + 0.5, 0xc98f48, cx, 3.4, cz, false));   // plinth string course
      for (const [sx, sz, nx, nz, len] of sides(cx, cz, w, d)) {   // jharokhas: carved bay windows with little domes
        const n = Math.max(1, Math.floor(len / 6));
        for (let k = 0; k < n; k++) for (let f = 1; f < fl; f++) {
          if ((k + f) % 2) continue;
          const t = (k + 0.5) / n - 0.5, x = sx + (nx ? 0 : t * len) + nx * 0.6, z = sz + (nz ? 0 : t * len) + nz * 0.6, y = f * 3.4 + 0.6;
          g.add(box(nx ? 1.2 : 2.2, 1.9, nx ? 2.2 : 1.2, wall, x, y + 0.95, z));
          g.add(box(nx ? 1.25 : 2.25, 0.5, nx ? 2.25 : 1.25, 0x4a2f1c, x + nx * 0.02, y + 1.2, z + nz * 0.02, false));
          g.add(box(nx ? 1.6 : 2.6, 0.2, nx ? 2.6 : 1.6, 0xc98f48, x, y + 2.0, z, false));
          dome(g, x, y + 2.1, z, 0.7, wall);
          g.add(box(nx ? 1.3 : 2.3, 0.3, nx ? 2.3 : 1.3, 0xc98f48, x, y - 0.15, z, false));
        }
      }
      for (let k = -w / 2 + 0.6; k <= w / 2 - 0.6; k += 1.6) for (const s of [-1, 1]) g.add(box(0.7, 0.8, 0.5, wall, cx + k, h + 0.4, cz + s * (d / 2 - 0.25), false));   // kangura parapet
      for (const [a, b] of [[-1, -1], [1, 1]]) chhatri(g, cx + a * (w / 2 - 1.6), h, cz + b * (d / 2 - 1.6), 1, wall);
      roofRec(cx, cz, w, d, h + 0.2); return h;
    },
    goan(g, cx, cz, w, d, h, wall) {
      const fl = h > 7 ? 2 : 1; h = fl * 4.2;
      g.add(box(w + 0.6, 0.9, d + 0.6, 0xf4f1ea, cx, 0.45, cz, false));   // raised plinth
      tbox(g, w, h, d, FAC.goan(wall), cx, 0.9 + h / 2, cz, true, wall);
      g.add(box(w + 0.3, 0.35, d + 0.3, 0xffffff, cx, 0.9 + h, cz, false));
      hip(g, cx, cz, w, d, 0.9 + h + 0.15, Math.min(4, Math.max(w, d) * 0.28), tileTex());
      // the balcao: a porch with columns, seats and steps facing the street
      const pz = cz - d / 2 - 1.6, pw = Math.min(w * 0.6, 7);
      g.add(box(pw, 0.9, 3.2, 0xf4f1ea, cx, 0.45, pz, false));
      for (const k of [-1, 1]) { g.add(cyl(0.22, 0.26, 3.1, 0xffffff, cx + k * (pw / 2 - 0.3), 0.9 + 1.55, pz - 1.3, 10)); g.add(box(pw * 0.35, 0.5, 0.5, 0xffffff, cx + k * pw * 0.28, 1.15, pz - 1.3, false)); }
      const pr = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.6, 0.25, 3.8), tileTex()); pr.position.set(cx, 4.15, pz + 0.2); pr.rotation.x = -0.12; g.add(pr);
      for (let s = 0; s < 3; s++) g.add(box(pw * 0.45, 0.3, 0.45, 0xf4f1ea, cx, 0.15 + s * 0.3, pz - 1.9 - (2 - s) * 0.45, false));
      roofRec(cx, cz, w, d, 0.9 + h + 0.4); return 0.9 + h;
    },
    deco(g, cx, cz, w, d, h, wall) {
      h = Math.max(12, h); const mat = FAC.deco(wall);
      tbox(g, w, h, d, mat, cx, h / 2, cz, true, wall);
      const r = Math.min(w, d) * 0.22;   // the rounded corner that makes it deco
      const corner = new THREE.Mesh(tint(new THREE.CylinderGeometry(r, r, h + 1.2, 20, 1), wall), mat); corner.position.set(cx + w / 2 - r * 0.6, (h + 1.2) / 2, cz - d / 2 + r * 0.6); g.add(corner);
      for (let f = 1; f < h / 3; f++) g.add(cyl(r + 0.35, r + 0.35, 0.18, 0xffffff, corner.position.x, f * 3, corner.position.z, 20, false));
      const tw = w * 0.5, td = d * 0.5;   // stepped top with a fin
      tbox(g, tw, 3, td, mat, cx - w * 0.1, h + 1.5, cz, true, wall); tbox(g, tw * 0.6, 2, td * 0.6, mat, cx - w * 0.1, h + 4, cz, true, wall);
      g.add(box(0.5, 6, 2.2, 0xffffff, cx - w * 0.1, h + 5.5, cz - td * 0.3));
      g.add(cyl(0.05, 0.05, 3, 0x9aa3ad, cx - w * 0.1, h + 10, cz - td * 0.3, 5, false));
      roofRec(cx, cz, w, d, h); return h;
    },
    glass(g, cx, cz, w, d, h, wall) {
      h = Math.max(22, h * 1.8); const mat = FAC.glass(wall);
      const t1 = h * 0.55, t2 = h * 0.3, t3 = h * 0.15;
      tbox(g, w, t1, d, mat, cx, t1 / 2, cz, true, wall);
      g.add(box(w + 0.4, 0.5, d + 0.4, 0xe8eef5, cx, t1, cz, false));
      tbox(g, w * 0.78, t2, d * 0.78, mat, cx, t1 + t2 / 2, cz, true, wall);
      g.add(box(w * 0.78 + 0.4, 0.5, d * 0.78 + 0.4, 0xe8eef5, cx, t1 + t2, cz, false));
      tbox(g, w * 0.5, t3, d * 0.5, mat, cx, t1 + t2 + t3 / 2, cz, true, wall);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.3, 4, 0.3, 0xe8eef5, cx + a * w * 0.25, h + 2, cz + b * d * 0.25, false));   // crown frame
      g.add(box(w * 0.5 + 0.3, 0.3, d * 0.5 + 0.3, 0xe8eef5, cx, h + 4, cz, false));
      g.add(box(w + 1.2, 4.5, d + 1.2, 0x2a3a4c, cx, 2.25, cz, false));   // lobby base
      roofRec(cx, cz, w, d, t1 + 0.5); return h;
    },
    chawl(g, cx, cz, w, d, h, wall) {
      const fl = Math.max(2, Math.min(4, Math.round(h / 3.3))); h = fl * 3.3;
      const along = w >= d, mat = FAC.chawl(wall);
      tbox(g, w, h, d, mat, cx, h / 2, cz, true, wall);
      const len = along ? w : d;
      for (const s of [-1, 1]) for (let f = 1; f < fl; f++) {   // open corridor on both long sides, with railings and laundry
        const y = f * 3.3, ox = along ? 0 : s * (w / 2 + 0.75), oz = along ? s * (d / 2 + 0.75) : 0;
        g.add(box(along ? len : 1.5, 0.2, along ? 1.5 : len, 0xbfb7a6, cx + ox, y - 0.1, cz + oz, false));
        const rl = new THREE.Mesh(new THREE.BoxGeometry(along ? len : 0.08, 0.9, along ? 0.08 : len), toon(pick([0x2e7d6b, 0x3a5fa8, 0x9a3b2b]))); rl.position.set(cx + ox * 1.45, y + 0.45, cz + oz * 1.45); g.add(rl);
        for (let k = 0; k < len / 3; k++) if (Math.random() < 0.45) { const t = (k + 0.5) / (len / 3) - 0.5; g.add(box(along ? 0.8 : 0.03, 0.7, along ? 0.03 : 0.8, pick([0xff4f6d, 0xffd23f, 0x2ec4ff, 0xffffff, 0x7ed957, 0xff9933]), cx + ox * 1.45 + (along ? t * len : 0), y + 0.35, cz + oz * 1.45 + (along ? 0 : t * len), false)); }
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(along ? w + 1 : w + 3.4, 0.15, along ? d + 3.4 : d + 1), tinTex()); roof.position.set(cx, h + 0.5, cz); if (along) roof.rotation.x = 0.08; else roof.rotation.z = 0.08; g.add(roof);
      roofRec(cx, cz, w, d, h + 0.3); return h;
    },
    colonial(g, cx, cz, w, d, h, wall) {
      const fl = Math.max(2, Math.min(4, Math.round(h / 4))); h = fl * 4;
      tbox(g, w, h, d, FAC.colonial(wall), cx, h / 2, cz, true, wall);
      g.add(box(w + 0.8, 0.6, d + 0.8, 0xfffaf0, cx, h + 0.3, cz, false));   // cornice
      for (let k = -w / 2 + 0.5; k <= w / 2 - 0.4; k += 1.1) g.add(box(0.3, 0.7, 0.3, 0xfffaf0, cx + k, h + 0.95, cz - d / 2 - 0.1, false));   // balustrade
      const cw = w * 0.9, n = Math.max(3, Math.round(cw / 3));   // colonnade along the front
      g.add(box(cw, 0.5, 3, 0xfffaf0, cx, 4.2, cz - d / 2 - 1.5, false));
      for (let k = 0; k <= n; k++) g.add(cyl(0.3, 0.34, 4, 0xfffaf0, cx - cw / 2 + 0.4 + (cw - 0.8) * k / n, 2, cz - d / 2 - 2.6, 10));
      const s = new THREE.Shape(); s.moveTo(-w * 0.2, 0); s.lineTo(w * 0.2, 0); s.lineTo(0, 2.2); s.closePath();   // pediment
      const pg = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }); const pm = new THREE.Mesh(pg, toon(0xfffaf0)); pm.position.set(cx, h + 0.6, cz - d / 2 - 0.3); g.add(pm); edges(g, pg, pm);
      roofRec(cx, cz, w, d, h + 0.6); return h;
    },
    modern(g, cx, cz, w, d, h, wall) {
      h = Math.max(7, Math.min(h, 13)); const mat = FAC.modern(wall);
      const lh = h * 0.5;
      tbox(g, w * 0.8, lh, d * 0.85, mat, cx - w * 0.1, lh / 2, cz, true, wall);
      tbox(g, w, h - lh, d * 0.7, mat, cx + w * 0.08, lh + (h - lh) / 2, cz - d * 0.1, true, wall);   // cantilevered upper box
      g.add(box(w * 0.5, 0.25, d * 0.35, 0x5fbf3a, cx - w * 0.15, h + 0.12, cz + d * 0.2, false));   // roof garden
      g.add(box(w * 0.3, lh * 0.9, 0.3, 0xa5754a, cx - w * 0.35, lh * 0.45, cz - d * 0.43, false));   // timber screen
      g.add(box(0.15, 1, w * 0.4 > 0 ? d * 0.7 : 1, 0x9fd0ea, cx + w * 0.55, lh + 1.2, cz - d * 0.1, false));
      roofRec(cx, cz, w, d, h); return h;
    },
    kerala(g, cx, cz, w, d, h, wall) {   // low walls, a big steep tiled roof with gable vents, and a verandah all round
      const wh = 3.2;
      g.add(box(w + 2.4, 0.6, d + 2.4, 0xb8a58a, cx, 0.3, cz, false));
      tbox(g, w, wh, d, FAC.colonial(wall), cx, 0.6 + wh / 2, cz, true, wall);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) g.add(cyl(0.16, 0.16, wh, 0x6b3f22, cx + a * (w / 2 + 0.9), 0.6 + wh / 2, cz + b * (d / 2 + 0.9), 8, false));
      hip(g, cx, cz, w + 2.2, d + 2.2, 0.6 + wh, Math.max(w, d) * 0.42, tileTex());
      const v = new THREE.Mesh(new THREE.CircleGeometry(1.1, 3), toon(0x6b3f22)); v.position.set(cx, 0.6 + wh + Math.max(w, d) * 0.2, cz - (d / 2 + 1.6) * 0.55); v.rotation.z = Math.PI / 2; g.add(v);   // gable vent
      roofRec(cx, cz, w, d, 0.6 + wh); return 0.6 + wh;
    },
    cottage(g, cx, cz, w, d, h, wall) {   // hill-station cottage: white walls, timber frame, steep tin or tile roof, chimney
      const fl = h > 8 ? 2 : 1; h = fl * 3.6;
      tbox(g, w, h, d, tex('cottage', (x) => {
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
        x.fillStyle = '#5a3a24'; for (let k = 0; k < 256; k += 64) { x.fillRect(k, 0, 6, 256); } for (let r = 0; r < 4; r++) { x.fillRect(0, r * 64 + 58, 256, 6); x.save(); x.translate(r * 64, 0); x.restore(); }
        for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const ox = q * 64 + 18, oy = r * 64 + 12; x.fillStyle = '#fff'; x.fillRect(ox - 3, oy - 3, 34, 40); x.fillStyle = '#8fc3e3'; x.fillRect(ox, oy, 28, 34); x.fillStyle = '#fff'; x.fillRect(ox + 13, oy, 2, 34); x.fillRect(ox, oy + 16, 28, 2); }
      }), cx, h / 2, cz, true, wall);
      gable(g, cx, cz, w, d, h, Math.min(w, d) * 0.7, M('roof' + (wall & 3), () => toon(pick([0x2f7d5b, 0xb8553a, 0x9a3b2b, 0x3a5fa8]))));
      g.add(box(0.9, 2.4, 0.9, 0x8a4a32, cx + w * 0.3, h + Math.min(w, d) * 0.45, cz + d * 0.2));
      roofRec(cx, cz, w, d, h + 0.3); return h;
    },
  };

  // the generic building: picks a style (the district's mix or the city mix) and builds it in the w x d footprint
  const MIX = [['classic', 22], ['pol', 10], ['colonial', 12], ['deco', 14], ['modern', 12], ['chawl', 10], ['goan', 6], ['haveli', 6], ['glass', 8]];
  const choose = (mix) => { const tot = mix.reduce((a, [, w]) => a + w, 0); let r = Math.random() * tot; for (const [s, wgt] of mix) { r -= wgt; if (r <= 0) return s; } return mix[0][0]; };
  const A = {
    mix: null,
    build(g, cx, cz, w, d, h, wall, style) {
      style = style || choose(A.mix || MIX);
      if (style === 'classic' || !B[style] || w < 4 || d < 4) return null;
      if (style === 'glass' && (w < 10 || d < 10)) style = 'deco';
      const col = wall != null && style === 'classic' ? wall : pick(WALLS[style]);
      return B[style](g, cx, cz, w, d, h, col);
    },
    styles: B, gable, hip, chhatri, dome, tileTex, tinTex, carved, tbox,
  };
  return A;
}

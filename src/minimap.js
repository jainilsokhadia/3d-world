// The map: a small corner map that turns with you, a full map you can open, or tucked away to a button.
// Drawn on a 2D canvas from the world's own layout, so it costs almost nothing to show.
import * as THREE from 'three';
import { XMIN, XMAX, ZMIN, ZMAX, ZCITY, RX, RZ, ROAD_W } from './world.js';

const hexCss = (c) => '#' + c.toString(16).padStart(6, '0');

export function createMinimap(W, ui) {
  const $ = (id) => document.getElementById(id);
  const box = $('mapBox'), mini = $('miniMap'), big = $('bigMap'), full = $('mapFull');
  const NW = 1280, S = NW / (XMAX - XMIN), NH = Math.round((ZMAX - ZMIN) * S);   // base map: whole world, pixels per metre
  const toX = (x) => (x - XMIN) * S, toY = (z) => (z - ZMIN) * S;
  const base = document.createElement('canvas'); base.width = NW; base.height = NH;
  const g = base.getContext('2d');
  // ---- the static layer, drawn once ----
  if (g && g.fillRect) {
    g.fillStyle = '#9fd07a'; g.fillRect(0, 0, NW, NH);
    for (const zn of W.zones) { g.fillStyle = hexCss(zn.color ?? 0xcccccc); g.fillRect(toX(zn.minX), toY(zn.minZ), (zn.maxX - zn.minX) * S, (zn.maxZ - zn.minZ) * S); }
    g.fillStyle = '#3aa8ff'; for (const w of W.water) g.fillRect(toX(w.minX), toY(w.minZ), (w.maxX - w.minX) * S, (w.maxZ - w.minZ) * S);
    g.fillStyle = '#5b5f72';
    const CH = toY(ZCITY);   // north-south roads stop at the beach
    for (const r of RX) g.fillRect(toX(r - ROAD_W / 2), 0, ROAD_W * S, CH); for (const r of RZ) g.fillRect(0, toY(r - ROAD_W / 2), NW, ROAD_W * S);
    g.strokeStyle = 'rgba(255, 210, 63, .8)'; g.lineWidth = 1; g.setLineDash && g.setLineDash([4, 4]);
    for (const r of RX) { g.beginPath(); g.moveTo(toX(r), 0); g.lineTo(toX(r), CH); g.stroke(); } for (const r of RZ) { g.beginPath(); g.moveTo(0, toY(r)); g.lineTo(NW, toY(r)); g.stroke(); }
    g.setLineDash && g.setLineDash([]);
    const rect = (cx, cz, ux, uz, hu, hv, fill) => {
      g.save(); g.translate(toX(cx), toY(cz)); g.rotate(Math.atan2(uz, ux)); g.fillStyle = fill; g.fillRect(-hu * S, -hv * S, hu * 2 * S, hv * 2 * S); g.restore();
    };
    for (const r of W.mapRects || []) { g.fillStyle = r.color; g.fillRect(toX(r.minX), toY(r.minZ), (r.maxX - r.minX) * S, (r.maxZ - r.minZ) * S); }
    for (const b of W.boxes) rect(b.cx, b.cz, b.ux, b.uz, b.hu, b.hv, b.top > 2 ? '#8a7aa8' : '#b9a6d6');
    for (const r of W.ramps) rect(r.cx, r.cz, r.ux, r.uz, r.L / 2, r.Wd / 2, '#ffb347');
    g.fillStyle = '#6b5a8a'; for (const s of W.solids) g.fillRect(toX(s.minX), toY(s.minZ), (s.maxX - s.minX) * S, (s.maxZ - s.minZ) * S);
    for (const p of W.pyrs) {
      g.fillStyle = '#d9a85c'; g.fillRect(toX(p.x - p.half), toY(p.z - p.half), p.half * 2 * S, p.half * 2 * S);
      g.strokeStyle = '#8a5a24'; g.lineWidth = 1; g.beginPath(); g.moveTo(toX(p.x - p.half), toY(p.z - p.half)); g.lineTo(toX(p.x + p.half), toY(p.z + p.half)); g.moveTo(toX(p.x + p.half), toY(p.z - p.half)); g.lineTo(toX(p.x - p.half), toY(p.z + p.half)); g.stroke();
    }
    g.strokeStyle = 'rgba(27, 21, 48, .5)'; g.lineWidth = 2; g.strokeRect(1, 1, NW - 2, NH - 2);
  }

  const M = { mode: ['mini', 'max', 'off'].includes(ui.sel.map) ? ui.sel.map : 'mini', t: 0 };
  const setMode = (m) => {
    M.mode = m; ui.sel.map = m === 'max' ? 'mini' : m; ui.save();
    box.classList.toggle('off', m === 'off'); full.hidden = m !== 'max';
    if (m === 'max' && !M.pushed && typeof history !== 'undefined' && history.pushState) { try { history.pushState({ map: 1 }, ''); M.pushed = true; } catch (e) { /* not allowed here */ } }
    if (m !== 'max' && M.pushed) { M.pushed = false; if (!M.fromBack && typeof history !== 'undefined') try { history.back(); } catch (e) { /* fine */ } }
    if (m === 'max') { showPick && showPick(null); if (M.view === 'map') { view.follow = true; drawBig(); } }
  };
  $('mapMin').onclick = (e) => { e.stopPropagation(); setMode('off'); };
  $('mapMax').onclick = (e) => { e.stopPropagation(); setMode('max'); };
  $('mapOpen').onclick = (e) => { e.stopPropagation(); setMode('mini'); };
  $('mapClose').onclick = () => setMode('mini'); $('mapX').onclick = () => setMode('mini');
  full.addEventListener('click', (e) => { if (e.target === full) setMode('mini'); });   // tap outside the panel to close
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && M.mode === 'max') { e.stopImmediatePropagation(); setMode('mini'); } }, true);
  // the phone's Back button closes the map instead of leaving the page
  window.addEventListener('popstate', () => { if (M.mode === 'max') { M.fromBack = true; setMode('mini'); M.fromBack = false; } });
  mini.onclick = () => { if (!ui.arranging) setMode('max'); };
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && ui.playing) setMode(M.mode === 'mini' ? 'max' : M.mode === 'max' ? 'off' : 'mini'); });
  M.setMode = setMode;

  let player = null, missions = null, police = null;
  M.attach = (p, mi, po) => { player = p; missions = mi; police = po; };
  const target = () => {
    const m = missions && missions.active; if (!m) return null;
    if (m.type === 'chai') return { x: m.dest.x, z: m.dest.z, label: m.destName };
    if (m.type === 'chase' && m.car) return { x: m.car.pos.x, z: m.car.pos.z, label: 'Riksha' };
    return null;
  };
  const fit = (c, cssW, cssH) => { const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cssW * dpr), h = Math.round(cssH * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return dpr; };
  const arrow = (x, ctx, px, py, ang, size, fill) => {
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.fillStyle = fill; ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.7, size * 0.75); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.7, size * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  const dot = (ctx, px, py, r, fill) => { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b1530'; ctx.stroke(); };
  // the corner map: centred on you, turning so the way you face is up
  function drawMini() {
    const css = mini.clientWidth || 130, dpr = fit(mini, css, css), ctx = mini.getContext('2d'); if (!ctx || !ctx.save || !player) return;
    const R = mini.width / 2, view = 130, zoom = R / (view * S);   // metres from centre to edge
    ctx.clearRect(0, 0, mini.width, mini.height);
    ctx.save(); ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#9fd07a'; ctx.fillRect(0, 0, mini.width, mini.height);
    ctx.translate(R, R); ctx.rotate(player.heading); ctx.scale(zoom, zoom); ctx.translate(-toX(player.pos.x), -toY(player.pos.z));
    ctx.drawImage(base, 0, 0);
    const k = 1 / zoom;
    for (const gv of (missions && !missions.active ? missions.givers : [])) dot(ctx, toX(gv.at.x), toY(gv.at.z), 5 * dpr * k, '#ffd23f');
    for (const s of Object.values(W.boatSpots)) dot(ctx, toX(s.pos.x), toY(s.pos.z), 4 * dpr * k, '#ffffff');
    if (police && police.wanted) dot(ctx, toX(police.jeepPos.x), toY(police.jeepPos.z), 6 * dpr * k, Math.floor(M.t * 4) % 2 ? '#ff3d3d' : '#2e6bff');
    const tg = target();
    ctx.restore();
    // a mission marker sits at the edge, pointing the way, when it's off the map
    if (tg) {
      const dx = tg.x - player.pos.x, dz = tg.z - player.pos.z, c = Math.cos(player.heading), s = Math.sin(player.heading);
      let mx = (dx * c - dz * s) * zoom * S, my = (dx * s + dz * c) * zoom * S; const d = Math.hypot(mx, my), lim = R - 10 * dpr;
      if (d > lim) { mx *= lim / d; my *= lim / d; }
      dot(ctx, R + mx, R + my, 7 * dpr, '#ff3d7f');
    }
    arrow(0, ctx, R, R, 0, 9 * dpr, '#ffffff');
    ctx.fillStyle = '#1b1530'; ctx.font = `${12 * dpr}px "Bangers", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const nx = R + Math.sin(-player.heading) * (R - 10 * dpr) * -1, ny = R - Math.cos(-player.heading) * (R - 10 * dpr);
    ctx.beginPath(); ctx.arc(nx, ny, 8 * dpr, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.fillStyle = '#ff3d7f'; ctx.fillText('N', nx, ny + 1);
  }
  // the full map: a round window onto the world, north up. Drag to look around, pinch or scroll to zoom, tap a place to go.
  // The world is round, so the map wraps: keep dragging east and you come back round from the west.
  const WW = XMAX - XMIN, WH = ZMAX - ZMIN;
  const view = { cx: 0, cz: 0, r: 650, follow: true };
  const wrapX = (x) => ((x - XMIN) % WW + WW) % WW + XMIN, wrapZ = (z) => ((z - ZMIN) % WH + WH) % WH + ZMIN;
  const places = () => Object.entries(W.spawns).map(([id, s]) => ({ id, name: s.name, x: s.pos.x, z: s.pos.z }));
  let pick = null;
  const showPick = (p) => { pick = p; $('mapPick').hidden = !p; if (p) $('mapPickName').textContent = p.name; };
  $('mapGo').onclick = () => { if (pick && player && W.spawns[pick.id]) { player.spawn(W.spawns[pick.id]); showPick(null); setMode('mini'); } };
  // nearest copy of a world point to the view centre, so wrapped things show on the right side
  const near = (x, z) => { let dx = x - view.cx, dz = z - view.cz; dx -= Math.round(dx / WW) * WW; dz -= Math.round(dz / WH) * WH; return [dx, dz]; };
  let bigPx = 0;
  function drawBig() {
    if (!player) return;
    if (view.follow) { view.cx = player.pos.x; view.cz = player.pos.z; }
    const css = Math.min(window.innerWidth * 0.86, window.innerHeight * 0.62, 640), dpr = fit(big, css, css), ctx = big.getContext('2d'); if (!ctx || !ctx.save) return;
    big.style.width = big.style.height = css + 'px'; bigPx = css;
    const R = big.width / 2, k = R / view.r;   // pixels per metre
    ctx.clearRect(0, 0, big.width, big.height);
    ctx.save(); ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#3aa8ff'; ctx.fillRect(0, 0, big.width, big.height);
    ctx.save(); ctx.translate(R, R); ctx.scale(k / S, k / S); ctx.translate(-toX(view.cx), -toY(view.cz));
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) ctx.drawImage(base, ox * NW, oz * NH);   // the world repeats round the globe
    ctx.restore();
    const P2 = (x, z) => { const [dx, dz] = near(x, z); return [R + dx * k, R + dz * k]; };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (view.r < 1100) for (const zn of W.zones) {
      const [px, py] = P2(zn.cx, zn.cz - Math.min(112, (zn.maxZ - zn.minZ) * 0.35)); if (px < 0 || py < 0 || px > big.width || py > big.height) continue;
      ctx.font = `${13 * dpr}px "Bangers", Impact, sans-serif`;
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#1b1530'; ctx.strokeText(zn.label || zn.name, px, py); ctx.fillStyle = '#fff'; ctx.fillText(zn.label || zn.name, px, py);
    }
    for (const p of places()) { const [px, py] = P2(p.x, p.z); dot(ctx, px, py, (pick && pick.id === p.id ? 8 : 5) * dpr, pick && pick.id === p.id ? '#2e9e5b' : '#ffffff'); }
    for (const gv of (missions && !missions.active ? missions.givers : [])) { const [px, py] = P2(gv.at.x, gv.at.z); dot(ctx, px, py, 5 * dpr, '#ffd23f'); }
    if (police && police.wanted) { const [px, py] = P2(police.jeepPos.x, police.jeepPos.z); dot(ctx, px, py, 7 * dpr, '#ff3d3d'); }
    const tg = target(); if (tg) { const [px, py] = P2(tg.x, tg.z); dot(ctx, px, py, 8 * dpr, '#ff3d7f'); }
    const [mx, my] = P2(player.pos.x, player.pos.z); arrow(0, ctx, mx, my, -player.heading, 11 * dpr, '#ffffff');
    ctx.restore();
    // a compass rose on the rim
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(R, 14 * dpr, 10 * dpr, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff3d7f'; ctx.font = `${13 * dpr}px "Bangers", Impact, sans-serif`; ctx.fillText('N', R, 15 * dpr);
  }
  // drag, pinch and scroll on the round map
  { const ptrs = new Map(); let moved = 0, pinch0 = 0, r0 = 0;
    const zoom = (f) => { view.r = Math.min(2400, Math.max(120, view.r * f)); if (M.mode === 'max') drawBig(); };
    big.addEventListener('pointerdown', (e) => { big.setPointerCapture && big.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = view.r; } });
    big.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 > 0 && d > 0) { view.r = Math.min(2400, Math.max(120, r0 * pinch0 / d)); moved += 10; } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      const mpp = view.r / (bigPx / 2 || 1); view.follow = false; view.cx = wrapX(view.cx - dx * mpp); view.cz = wrapZ(view.cz - dy * mpp); drawBig();
    });
    const up = (e) => {
      const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
      if (p && moved < 6 && ptrs.size === 0) {   // a tap: pick the nearest place
        const rect = big.getBoundingClientRect(), mpp = view.r / (bigPx / 2 || 1), x = view.cx + (e.clientX - rect.left - bigPx / 2) * mpp, z = view.cz + (e.clientY - rect.top - bigPx / 2) * mpp;
        let best = null, bd = 22 * mpp; for (const q of places()) { const [dx, dz] = near(q.x, q.z); const d = Math.hypot(view.cx + dx - x, view.cz + dz - z); if (d < bd) { bd = d; best = q; } }
        showPick(best); drawBig();
      }
    };
    big.addEventListener('pointerup', up); big.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
    big.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    $('mapZoomIn').onclick = () => (M.view === 'globe' ? globeZoom(0.85) : zoom(1 / 1.3));
    $('mapZoomOut').onclick = () => (M.view === 'globe' ? globeZoom(1.18) : zoom(1.3));
    $('mapMe').onclick = () => { if (M.view === 'globe') globeFace(); else { view.follow = true; drawBig(); } };
  }

  // ---- the globe: the whole world wrapped round a ball you can spin ----
  M.view = 'map';
  let G = null;
  const LAT = 70 / 90;   // the map covers 70 degrees either side of the equator; ice caps beyond
  const dirOf = (x, z, r = 1) => { const u = (wrapX(x) - XMIN) / WW, v = 0.5 + ((wrapZ(z) - ZMIN) / WH - 0.5) * LAT, phi = u * Math.PI * 2, th = v * Math.PI; return new THREE.Vector3(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r); };
  function globeInit() {
    const cv = $('globe'); let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 0, 5.4);
    // texture: the world map in the middle band, sea and ice towards the poles
    const tc = document.createElement('canvas'); tc.width = 2048; tc.height = 1024; const t = tc.getContext('2d');
    if (t && t.fillRect) {
      t.fillStyle = '#3aa8ff'; t.fillRect(0, 0, 2048, 1024);
      const top = 1024 * (1 - LAT) / 2, hgt = 1024 * LAT; t.drawImage(base, 0, top, 2048, hgt);
      t.fillStyle = '#f4f8ff'; t.fillRect(0, 0, 2048, 34); t.fillRect(0, 990, 2048, 34);
      for (let k = 0; k < 40; k++) { t.beginPath(); t.arc(Math.random() * 2048, 34, 10 + Math.random() * 18, 0, Math.PI * 2); t.fill(); t.beginPath(); t.arc(Math.random() * 2048, 990, 10 + Math.random() * 18, 0, Math.PI * 2); t.fill(); }
    }
    const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshBasicMaterial({ map: tex }));
    const group = new THREE.Group(); group.add(ball); scene.add(group);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.08, 48, 32), new THREE.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.18, side: THREE.BackSide })); scene.add(glow);
    const dotGeo = new THREE.SphereGeometry(0.014, 10, 8), placeMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), meMat = new THREE.MeshBasicMaterial({ color: 0xff3d7f });
    const pins = places().map((p) => { const m = new THREE.Mesh(dotGeo, placeMat); m.position.copy(dirOf(p.x, p.z, 1.006)); group.add(m); const el = document.createElement('span'); el.textContent = p.name; el.onclick = () => showPick(p); $('globeLabels').appendChild(el); return { p, m, el }; });
    const me = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), meMat); group.add(me);
    const meEl = document.createElement('span'); meEl.className = 'me'; meEl.textContent = 'You'; $('globeLabels').appendChild(meEl);
    return { renderer, scene, cam, group, pins, me, meEl, rotY: 0, rotX: 0, vy: 0, vx: 0, idle: 0, dist: 5.4 };
  }
  function globeFace() {   // turn the globe so you're in the middle
    if (!G || !player) return;
    const u = (wrapX(player.pos.x) - XMIN) / WW, v = 0.5 + ((wrapZ(player.pos.z) - ZMIN) / WH - 0.5) * LAT;
    G.rotY = Math.PI / 2 - u * Math.PI * 2; G.rotX = Math.PI / 2 - v * Math.PI; G.vy = G.vx = 0;
  }
  const globeZoom = (f) => { if (G) G.dist = Math.min(7, Math.max(2.1, G.dist * f)); };
  { const ptrs = new Map(); let moved = 0, pinch0 = 0, d0 = 0; const cv = $('globe');
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (G) { G.idle = 0; G.vx = G.vy = 0; } if (ptrs.size === 2 && G) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); d0 = G.dist; } });
    cv.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p || !G) return;
      if (ptrs.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 > 0 && d > 0) G.dist = Math.min(7, Math.max(2.1, d0 * pinch0 / d)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      const s2 = 0.006 * G.dist / 4.2; G.rotY += dx * s2; G.rotX = Math.max(-1.3, Math.min(1.3, G.rotX + dy * s2)); G.vy = dx * s2 * 30; G.vx = dy * s2 * 30; G.idle = 0;
    });
    const up = (e) => { ptrs.delete(e.pointerId); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); globeZoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  }
  function drawGlobe(dt) {
    if (!G) { G = globeInit(); if (!G) { setView('map'); return; } globeFace(); }
    const css = Math.min(window.innerWidth * 0.86, window.innerHeight * 0.62, 640), cv = $('globe');
    if (cv.style.width !== css + 'px') { cv.style.width = cv.style.height = css + 'px'; G.renderer.setSize(css, css, false); }
    G.idle += dt;
    if (G.idle > 2.5) G.rotY += dt * 0.12;   // spins gently on its own when you leave it
    else { G.rotY += G.vy * dt; G.rotX = Math.max(-1.3, Math.min(1.3, G.rotX + G.vx * dt)); G.vy *= Math.exp(-3 * dt); G.vx *= Math.exp(-3 * dt); }
    G.group.rotation.set(G.rotX, G.rotY, 0); G.cam.position.set(0, 0, G.dist); G.cam.lookAt(0, 0, 0);
    if (player) { G.me.position.copy(dirOf(player.pos.x, player.pos.z, 1.01)); G.me.scale.setScalar(1 + Math.sin(M.t * 6) * 0.25); }
    G.group.updateMatrixWorld(true);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), place = (obj, el) => {
      obj.getWorldPosition(v); n.copy(v).normalize(); const facing = n.dot(G.cam.position.clone().sub(v).normalize());
      if (facing < 0.2) { el.style.display = 'none'; return; }
      v.project(G.cam); el.style.display = ''; el.style.left = ((v.x + 1) / 2 * css) + 'px'; el.style.top = ((1 - v.y) / 2 * css) + 'px'; el.style.opacity = Math.min(1, (facing - 0.2) * 4);
    };
    for (const pn of G.pins) { place(pn.m, pn.el); pn.el.style.outline = pick && pick.id === pn.p.id ? '3px solid #2e9e5b' : ''; }
    place(G.me, G.meEl);
    G.renderer.render(G.scene, G.cam);
  }
  const setView = (vw) => {
    M.view = vw; document.querySelectorAll('.mapTabs button').forEach((b) => b.classList.toggle('on', b.dataset.mv === vw));
    big.hidden = vw !== 'map'; $('globeWrap').hidden = vw !== 'globe';
    $('mapHint').textContent = vw === 'globe' ? 'Drag to spin the globe, pinch or scroll to zoom. Tap a place to go there.' : 'Drag to look around, pinch or scroll to zoom. Tap a place to go there.';
    if (vw === 'globe' && G) globeFace();
    if (vw === 'map') { view.follow = true; drawBig(); }
  };
  document.querySelectorAll('.mapTabs button').forEach((b) => { b.onclick = () => setView(b.dataset.mv); });
  M.setView = setView;
  M.update = (dt) => {
    M.t += dt; M.acc = (M.acc || 0) + dt;
    if (M.acc < 1 / 20) return; M.acc = 0;
    if (M.mode === 'mini' && !box.classList.contains('off')) drawMini();
    else if (M.mode === 'max' && M.view === 'map') drawBig();
  };
  M.frame = (dt) => { if (M.mode === 'max' && M.view === 'globe') drawGlobe(dt); };   // the globe turns smoothly, every frame
  setMode(M.mode === 'max' ? 'mini' : M.mode);
  return M;
}

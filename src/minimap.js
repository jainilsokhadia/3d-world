// The map: a small corner map that turns with you, a full map you can open, or tucked away to a button.
// Drawn on a 2D canvas from the world's own layout, so it costs almost nothing to show.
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
    if (m === 'max') drawBig();
  };
  $('mapMin').onclick = (e) => { e.stopPropagation(); setMode('off'); };
  $('mapMax').onclick = (e) => { e.stopPropagation(); setMode('max'); };
  $('mapOpen').onclick = (e) => { e.stopPropagation(); setMode('mini'); };
  $('mapClose').onclick = () => setMode('mini');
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
  // the full map: north up, every district named, you as an arrow
  function drawBig() {
    if (!player) return;
    const css = Math.min(window.innerWidth * 0.92, (window.innerHeight * 0.74) * NW / NH, 960), cssH = css * NH / NW, dpr = fit(big, css, cssH), ctx = big.getContext('2d'); if (!ctx || !ctx.save) return;
    big.style.width = css + 'px'; big.style.height = cssH + 'px';
    const k = big.width / NW;
    ctx.clearRect(0, 0, big.width, big.height); ctx.drawImage(base, 0, 0, big.width, big.height);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const zn of W.zones) {
      const px = toX(zn.cx) * k, py = toY(zn.cz - 112) * k;
      ctx.font = `${13 * dpr}px "Bangers", Impact, sans-serif`;
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#1b1530'; ctx.strokeText(zn.label || zn.name, px, py); ctx.fillStyle = '#fff'; ctx.fillText(zn.label || zn.name, px, py);
    }
    for (const gv of (missions && !missions.active ? missions.givers : [])) dot(ctx, toX(gv.at.x) * k, toY(gv.at.z) * k, 5 * dpr, '#ffd23f');
    for (const s of Object.values(W.boatSpots)) dot(ctx, toX(s.pos.x) * k, toY(s.pos.z) * k, 5 * dpr, '#ffffff');
    if (police && police.wanted) dot(ctx, toX(police.jeepPos.x) * k, toY(police.jeepPos.z) * k, 7 * dpr, '#ff3d3d');
    const tg = target(); if (tg) dot(ctx, toX(tg.x) * k, toY(tg.z) * k, 8 * dpr, '#ff3d7f');
    arrow(0, ctx, toX(player.pos.x) * k, toY(player.pos.z) * k, -player.heading, 11 * dpr, '#ffffff');
  }
  M.update = (dt) => {
    M.t += dt; M.acc = (M.acc || 0) + dt;
    if (M.acc < 1 / 20) return; M.acc = 0;
    if (M.mode === 'mini' && !box.classList.contains('off')) drawMini();
    else if (M.mode === 'max') drawBig();
  };
  setMode(M.mode === 'max' ? 'mini' : M.mode);
  return M;
}

// Menus, HUD, speech bubbles and input (keyboard, mouse, floating touch joystick).
import * as THREE from 'three';
import { VEHICLES, VEHICLE_ORDER } from './vehicles.js';
import { CHARACTERS, CHARACTER_ORDER } from './characters.js';
import { clamp, hex } from './core.js';
import { OUTFITS, OUTFIT_ORDER } from './progress.js';
import { FESTIVALS, FEST_NAMES } from './festivals.js';

const $ = (id) => document.getElementById(id);
const ICON = { bmx: '🚲', cycle: '🚲', moto: '🏍️', thumper: '🏍️', scooter: '🛵', riksha: '🛺', car800: '🚗', lord: '🚗', dabba: '🚙', tempo: '🚚', jcb: '🚜', boat: '🚤' };
const STUNT_LABEL = { manual: 'WHEELIE', tilt: 'TILT', drift: 'DRIFT', arm: 'ARM', surf: 'CARVE' };
const TRICK_LABEL = { whip: 'WHIP', nohand: 'NO HAND', superman: 'SUPER', salute: 'SALUTE', roll: 'ROLL', spin: 'SPIN' };
const HIT_LABEL = { punch: 'HIT', horn: 'HORN', dig: 'DIG' };

export function createUI(host) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
  if (isTouch) document.body.classList.add('touch');
  const store = (() => { try { return JSON.parse(window.localStorage.getItem('desi-world') || '{}'); } catch (e) { return {}; } })();
  const save = () => { try { window.localStorage.setItem('desi-world', JSON.stringify(sel)); } catch (e) { /* private mode */ } };
  const sel = { char: CHARACTERS[store.char] ? store.char : 'raju', ride: VEHICLES[store.ride] ? store.ride : 'bmx', spot: store.spot || 'amdavad', quality: store.quality || 'auto', fps: !!store.fps, strong: store.strong !== false,
    outfit: store.outfit || 'classic', steer: store.steer || 'point', time: store.time || 'live', season: store.season || 'live', fest: store.fest || 'auto' };
  const prog = host.progress;

  // ---------------- start screen ----------------
  // kind: 'ride' or 'outfit' for things you unlock with coins
  let buyArmed = null;
  function cards(el, order, get, key, onPick, kind) {
    el.innerHTML = '';
    for (const id of order) {
      const d = get(id), b = document.createElement('button');
      const locked = kind && !(kind === 'ride' ? prog.ownsRide(id) : prog.ownsOutfit(id)), price = kind ? prog.price(kind, id) : 0;
      b.className = 'card' + (sel[key] === id ? ' on' : '') + (locked ? ' locked' : ''); b.dataset.id = id;
      b.innerHTML = d.html + (locked ? `<em>🔒 ₹${price}</em>` : '');
      b.onclick = () => {
        if (locked) {
          if (prog.coins < price) { b.querySelector('em').textContent = `Need ₹${price - prog.coins} more`; return; }
          if (buyArmed !== b) { buyArmed = b; b.querySelector('em').textContent = `Tap again: buy for ₹${price}`; return; }
          prog.buy(kind, id); buyArmed = null; buildAll();
        }
        sel[key] = id; save(); el.querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c.dataset.id === id)); if (onPick) onPick(id);
      };
      el.appendChild(b);
    }
  }
  const charCard = (id) => { const c = CHARACTERS[id]; return { html: `<span class="face" style="background:${hex(c.skin)};border-color:${hex(c.top)}"><i style="background:${hex(c.hair)}"></i></span><b>${c.name}</b><small>${c.blurb}</small>` }; };
  const rideCard = (id) => { const v = VEHICLES[id]; return { html: `<span class="ico">${ICON[id]}</span><b>${v.name}</b><small>${v.blurb}</small>` }; };
  const outfitCard = (id) => { const o = OUTFITS[id], c = CHARACTERS[sel.char]; return { html: `<span class="swatch" style="background:${hex(o.top || c.top)};border-color:${hex(o.accent || c.accent)}"></span><b>${o.name}</b>` }; };
  let spots = {};
  const spotCard = (id) => ({ html: `<b>${spots[id].name}</b>` });
  const qCard = (id) => ({ html: `<b>${{ auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' }[id]}</b><small>${{ auto: 'Adjusts to your screen', high: 'Shadows, bloom, sharp', medium: 'Balanced', low: 'Fastest' }[id]}</small>` });
  const TIME_NAMES = { live: ['🕒 Live', 'Your clock'], morning: ['🌅 Morning', 'Rush hour'], noon: ['☀️ Noon', 'Busy'], evening: ['🌇 Evening', 'Busiest'], night: ['🌙 Night', 'Quieter'], midnight: ['🌌 Midnight', 'Empty roads'] };
  const SEASON_NAMES = { live: ['📅 Live', 'Your date'], winter: ['❄️ Winter', 'Misty mornings'], spring: ['🌸 Spring', 'Sakura blossoms'], summer: ['☀️ Summer', 'Hot and bright'], monsoon: ['🌧️ Monsoon', 'Rain and puddles'], autumn: ['🍂 Autumn', 'Falling leaves'] };
  const tCard = (id) => ({ html: `<b>${TIME_NAMES[id][0]}</b><small>${TIME_NAMES[id][1]}</small>` });
  const sCard = (id) => ({ html: `<b>${SEASON_NAMES[id][0]}</b><small>${SEASON_NAMES[id][1]}</small>` });
  const fCard = (id) => ({ html: `<b>${FEST_NAMES[id]}</b>` });
  function buildAll() {
    for (const pre of ['s', 'p']) {
      const live = pre === 'p';
      cards($(pre + 'Chars'), CHARACTER_ORDER, charCard, 'char', () => { buildAll(); if (live) host.changeRide(sel); });
      cards($(pre + 'Outfits'), OUTFIT_ORDER, outfitCard, 'outfit', live ? () => host.changeRide(sel) : null, 'outfit');
      cards($(pre + 'Rides'), VEHICLE_ORDER, rideCard, 'ride', live ? () => host.changeRide(sel) : null, 'ride');
      cards($(pre + 'Spots'), Object.keys(spots), spotCard, 'spot', live ? () => host.teleport(sel.spot) : null);
      cards($(pre + 'Qual'), ['auto', 'high', 'medium', 'low'], qCard, 'quality', (q) => { host.setQuality(q); syncCards(); });
      cards($(pre + 'Time'), Object.keys(TIME_NAMES), tCard, 'time', (m) => { host.setTime(m); syncCards(); });
      cards($(pre + 'Season'), Object.keys(SEASON_NAMES), sCard, 'season', (m) => { host.setSeason(m); syncCards(); });
    }
    cards($('pFest'), FESTIVALS, fCard, 'fest', (m) => host.setFest(m));
    const b = prog.best; $('best').textContent = `Best combo ${b.combo.toLocaleString('en-IN')} · Best score ${b.run.toLocaleString('en-IN')} · Missions done ${prog.missions} · Coins ₹${prog.coins}`;
    $('pBest').textContent = $('best').textContent;
  }
  function buildMenus(spawnList) {
    spots = spawnList;
    if (!spots[sel.spot]) sel.spot = Object.keys(spots)[0];
    if (!prog.ownsRide(sel.ride)) sel.ride = 'bmx';
    if (!prog.ownsOutfit(sel.outfit)) sel.outfit = 'classic';
    buildAll();
  }
  function syncCards() {
    for (const [k, ids] of [['char', ['sChars', 'pChars']], ['ride', ['sRides', 'pRides']], ['spot', ['sSpots', 'pSpots']], ['quality', ['sQual', 'pQual']], ['time', ['sTime', 'pTime']], ['season', ['sSeason', 'pSeason']], ['outfit', ['sOutfits', 'pOutfits']]]) {
      for (const id of ids) $(id).querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c.dataset.id === sel[k]));
    }
  }
  $('playBtn').onclick = () => { $('start').hidden = true; state.playing = true; state.paused = false; syncCards(); host.play(sel); };

  // ---------------- pause menu ----------------
  function setTab(name) {
    document.querySelectorAll('#pause .tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('#pause .tab').forEach((t) => { t.hidden = t.dataset.tab !== name; });
  }
  document.querySelectorAll('#pause .tabs button').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
  function pause() { if (!state.playing || state.paused) return; state.paused = true; buildAll(); syncCards(); setTab('play'); $('pause').hidden = false; host.paused(true); }
  function resume() { if (!state.paused) return; state.paused = false; $('pause').hidden = true; host.paused(false); }
  $('pauseBtn').onclick = pause;
  $('resumeBtn').onclick = resume;
  $('restartBtn').onclick = () => { resume(); host.restart(); };
  $('menuBtn').onclick = () => { state.paused = false; state.playing = false; $('pause').hidden = true; $('start').hidden = false; syncCards(); host.toMenu(); };
  const steerBtns = () => document.querySelectorAll('#steerRow button').forEach((b) => b.classList.toggle('on', b.dataset.s === sel.steer));
  document.querySelectorAll('#steerRow button').forEach((b) => { b.onclick = () => { sel.steer = b.dataset.s; save(); steerBtns(); }; }); steerBtns();
  $('respawnBtn').onclick = () => { if (ui.playing) pressed.respawn = true; };
  $('quitMissionBtn').onclick = () => { resume(); host.quitMission(); };
  $('locBtn').onclick = () => { $('locMsg').textContent = 'Asking your browser...'; host.useLocation().then((m) => { $('locMsg').textContent = m; }); };
  document.querySelectorAll('#challan button').forEach((b) => { b.onclick = () => host.challan(b.dataset.c); });
  $('matchBtn').onclick = () => { resume(); host.watchMatch(); };
  $('benchBtn').onclick = () => { resume(); host.bench(); };
  $('fpsToggle').checked = sel.fps; $('fps').hidden = !sel.fps;
  $('fpsToggle').onchange = () => { sel.fps = $('fpsToggle').checked; save(); $('fps').hidden = !sel.fps; };
  $('strongToggle').checked = sel.strong; host.setStrong(sel.strong);
  $('strongToggle').onchange = () => { sel.strong = $('strongToggle').checked; save(); host.setStrong(sel.strong); };
  $('ctrlKeys').hidden = isTouch; $('ctrlTouch').hidden = !isTouch;

  // ---------------- HUD ----------------
  const trickEl = $('trick'), comboEl = $('combo'), flashEl = $('flash');
  let trickTimer = 0, comboTimer = 0, flashTimer = 0;
  const ui = {
    isTouch, sel, buildMenus,
    setScore(s) { $('score').textContent = s.toLocaleString('en-IN'); },
    setSpeed(kmh, chain, frac) {
      $('speed').textContent = Math.round(kmh);
      $('chainBar').style.transform = `scaleX(${clamp(frac, 0, 1)})`; $('chainBar').parentElement.style.opacity = chain ? 1 : 0;
    },
    setFps(t) { $('fps').textContent = t; },
    setZone(label) { const z = $('zone'); if (z.textContent === label) return; z.textContent = label; z.classList.remove('show'); void z.offsetWidth; z.classList.add('show'); },
    trick(label, pts, n) { trickEl.innerHTML = `${label}<small>+${pts}${n > 1 ? `  x${n}` : ''}</small>`; trickEl.classList.remove('show'); void trickEl.offsetWidth; trickEl.classList.add('show'); trickTimer = 1.3; },
    combo(name, pts, mult) { comboEl.innerHTML = `${name ? `<b>${name}</b>` : 'COMBO'}<small>${pts.toLocaleString('en-IN')} pts · x${mult}</small>`; comboEl.classList.remove('show'); void comboEl.offsetWidth; comboEl.classList.add('show'); comboTimer = 2.2; },
    flash(text, kind = 'info') { flashEl.textContent = text; flashEl.className = 'comic show ' + kind; flashTimer = 1.4; },
    setRideLabels(stats) {
      $('bStunt').textContent = STUNT_LABEL[stats.stunt] || 'STUNT';
      $('bTrick').textContent = TRICK_LABEL[stats.special] || 'TRICK';
      $('bHit').textContent = HIT_LABEL[stats.hit] || 'HIT';
    },
    impact(big) { const el = $('impact'); el.className = big ? 'big' : ''; void el.offsetWidth; el.classList.add('go'); },
    setCoins(n) { $('coins').textContent = '₹ ' + n.toLocaleString('en-IN'); if (spots && Object.keys(spots).length && !state.playing) buildAll(); },
    setSeason(sname) { state.season = sname; }, setFestival(f) { state.fest = f; },
    setClock(d, env) {
      const icon = { winter: '❄️', spring: '🌸', summer: '☀️', monsoon: '🌧️', autumn: '🍂' }[env.season] || '';
      let t = `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} ${icon}`;
      if (env.timeMode !== 'live') t += ` · in game: ${env.timeMode}`;
      if (state.fest && state.fest !== 'none') t += ` · ${FEST_NAMES[state.fest]}`;
      $('clock').textContent = t;
    },
    challan(d) {
      const el = $('challan'); el.hidden = !d;
      if (d) $('challanText').innerHTML = `<b>CHALLAN</b><br>₹${d.fine} for ${d.reason}.<br>Pay up, try some chai-paani, or run for it?`;
    },
    say, updateBubbles, input: null, hint(t) { const h = $('hint'); h.hidden = !t; h.textContent = t || ''; },
    tick(dt) {
      if (trickTimer > 0 && (trickTimer -= dt) <= 0) trickEl.classList.remove('show');
      if (comboTimer > 0 && (comboTimer -= dt) <= 0) comboEl.classList.remove('show');
      if (flashTimer > 0 && (flashTimer -= dt) <= 0) flashEl.classList.remove('show');
    },
    get playing() { return state.playing && !state.paused; }, pause, resume, setTab,
  };
  const state = { playing: false, paused: false };

  // ---------------- speech bubbles ----------------
  const bubbles = [], layer = $('bubbles'), tmp = new THREE.Vector3();
  function say(text, pos, kind = 'talk', tone = null) {
    if (!state.playing) return;
    if (bubbles.length >= 5) { const old = bubbles.shift(); old.el.remove(); }
    const el = document.createElement('div'); el.className = 'bubble ' + kind; el.textContent = text; layer.appendChild(el);
    bubbles.push({ el, pos: pos.clone().add(new THREE.Vector3(0, 2.1, 0)), t: 3.2 });
    if (tone && host.onLine) host.onLine(tone, pos);
  }
  // Bubbles that land on the same spot stack: the newer one sits above the older, each fades on its own timer.
  const placed = [];
  function updateBubbles(camera, dt) {
    placed.length = 0;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.t -= dt;
      if (b.t <= 0) { b.el.remove(); bubbles.splice(i, 1); }
    }
    for (const b of bubbles) {   // oldest first, so newer ones are pushed above
      tmp.copy(b.pos).project(camera);
      const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2 && camera.position.distanceTo(b.pos) < 60;
      b.el.style.display = vis ? '' : 'none';
      b.el.style.opacity = Math.min(1, b.t * 2);
      if (!vis) continue;
      const w = b.el.offsetWidth || 140, h = b.el.offsetHeight || 30;
      const x = (tmp.x * 0.5 + 0.5) * window.innerWidth;
      let bottom = (-tmp.y * 0.5 + 0.5) * window.innerHeight;
      for (let moved = true, n = 0; moved && n < 8; n++) {
        moved = false;
        for (const o of placed) {
          if (Math.abs(x - o.x) < (w + o.w) / 2 + 4 && bottom > o.bottom - o.h - 6 && bottom - h < o.bottom + 6) { bottom = o.bottom - o.h - 8; moved = true; }
        }
      }
      placed.push({ x, bottom, w, h });
      b.y = bottom;
      b.el.style.transform = `translate(${x}px, ${bottom}px) translate(-50%, -100%)`;
    }
  }

  // ---------------- input ----------------
  const keys = new Set(), pressed = {};
  const inp = { throttle: 0, steer: 0, pitch: 0, boost: false, stunt: false, pressed, lookX: 0, lookY: 0, zoom: 0 };
  const KEYMAP = { Space: 'jump', KeyQ: 'trick', KeyF: 'hit', KeyG: 'hit', KeyR: 'respawn' };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state.paused) resume(); else pause(); e.preventDefault(); return; }
    if (!ui.playing) return;
    if (!e.repeat && KEYMAP[e.code]) pressed[KEYMAP[e.code]] = true;
    if (!e.repeat && e.code === 'KeyB') host.bench();
    if (!e.repeat && e.code === 'KeyO') host.cycleQuality();
    keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // mouse drag to look, wheel to zoom
  let drag = null;
  const canvasArea = $('look');
  canvasArea.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    drag = { x: e.clientX, y: e.clientY }; canvasArea.setPointerCapture?.(e.pointerId);
  });
  canvasArea.addEventListener('pointermove', (e) => { if (!drag || e.pointerType === 'touch') return; look.x += e.clientX - drag.x; look.y += e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; });
  canvasArea.addEventListener('pointerup', () => { drag = null; });
  canvasArea.addEventListener('wheel', (e) => { look.zoom += e.deltaY; }, { passive: true });
  const look = { x: 0, y: 0, zoom: 0 };

  // touch: a see-through stick appears wherever a thumb lands in the lower 40% of the screen; drags above that turn the camera
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, camTouch = { id: null, x: 0, y: 0 };
  const stick = $('stick'), knob = $('knob'), R = () => Math.min(72, Math.max(56, window.innerWidth * 0.15));
  const touchZone = $('look');
  touchZone.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !ui.playing) return;
    if (e.clientY > window.innerHeight * 0.6 && joy.id === null) {
      joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; joy.fresh = true;
      stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); knob.style.transform = 'translate(-50%, -50%)';
    } else if (camTouch.id === null) { camTouch.id = e.pointerId; camTouch.x = e.clientX; camTouch.y = e.clientY; }
    touchZone.setPointerCapture?.(e.pointerId);
  });
  touchZone.addEventListener('pointermove', (e) => {
    if (e.pointerId === joy.id) {
      let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const r = R(), d = Math.hypot(dx, dy);
      if (d > r) { // the stick follows the thumb if it slides past the edge
        joy.ox += dx - dx / d * r; joy.oy += dy - dy / d * r; dx = dx / d * r; dy = dy / d * r;
        stick.style.left = joy.ox + 'px'; stick.style.top = joy.oy + 'px';
      }
      joy.x = dx / r; joy.y = dy / r; knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (e.pointerId === camTouch.id) { look.x += (e.clientX - camTouch.x) * 1.4; look.y += (e.clientY - camTouch.y) * 1.4; camTouch.x = e.clientX; camTouch.y = e.clientY; }
  });
  const endTouch = (e) => {
    if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.classList.remove('on'); }
    if (e.pointerId === camTouch.id) camTouch.id = null;
  };
  touchZone.addEventListener('pointerup', endTouch); touchZone.addEventListener('pointercancel', endTouch);
  const holds = {};
  document.querySelectorAll('#btns button').forEach((b) => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); if (b.dataset.hold) holds[k] = true; else pressed[k] = true; });
    const up = () => { b.classList.remove('on'); holds[k] = false; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });

  ui.readInput = () => {
    const k = (...c) => c.some((x) => keys.has(x));
    let thr = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    let st = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let boost = k('ShiftLeft', 'ShiftRight');
    inp.point = null; inp.pointStart = false;
    if (joy.id !== null && sel.steer === 'point') {
      inp.point = { x: joy.x, y: joy.y, mag: Math.min(1, Math.hypot(joy.x, joy.y)) }; inp.pointStart = !!joy.fresh; joy.fresh = false;
    } else if (joy.id !== null) {
      const jx = Math.abs(joy.x) < 0.12 ? 0 : joy.x, jy = Math.abs(joy.y) < 0.15 ? 0 : -joy.y;
      st = clamp(st + jx * 1.15, -1, 1); thr = clamp(thr + jy * 1.2, -1, 1);
      if (-joy.y > 0.92) boost = true;
    }
    inp.throttle = thr; inp.steer = st; inp.pitch = thr; inp.boost = boost;
    inp.stunt = k('KeyE') || !!holds.stunt;
    inp.lookX = look.x; inp.lookY = look.y; inp.zoom = look.zoom; look.x = look.y = look.zoom = 0;
    return inp;
  };
  ui.clearPressed = () => { for (const key in pressed) delete pressed[key]; };
  ui.joy = joy; ui.keys = keys; ui.pressed = pressed; ui.holds = holds; ui.state = state;
  return ui;
}

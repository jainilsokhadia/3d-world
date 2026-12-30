// Menus, HUD, speech bubbles and input (keyboard, mouse, floating touch joystick).
import * as THREE from 'three';
import { VEHICLES, VEHICLE_ORDER } from './vehicles.js';
import { CHARACTERS, CHARACTER_ORDER } from './characters.js';
import { clamp, hex } from './core.js';
import { OUTFITS, OUTFIT_ORDER, UPGRADE_PRICES, PAINTS, PAINT_PRICE, SNACK } from './progress.js';
import { KITE_TYPES, KITE_ORDER } from './kites.js';
import { STUNT_COMBOS, KEY_NAMES } from './stunts.js';
import { FESTIVALS, FEST_NAMES } from './festivals.js';

const $ = (id) => document.getElementById(id);
const ICON = { walk: '🚶', bus: '🚌', truck: '🚛', bmx: '🚲', cycle: '🚲', moto: '🏍️', thumper: '🏍️', scooter: '🛵', riksha: '🛺', car800: '🚗', lord: '🚗', dabba: '🚙', tempo: '🚚', jcb: '🚜', boat: '🚤', yacht: '🛥️', cruise: '🛳️', heli: '🚁', jet: '🛩️', airliner: '✈️' };
const STUNT_LABEL = { none: '—', manual: 'WHEELIE', tilt: 'TILT', drift: 'DRIFT', arm: 'ARM', surf: 'CARVE' };
const TRICK_LABEL = { whip: 'WHIP', nohand: 'NO HAND', superman: 'SUPER', salute: 'SALUTE', roll: 'ROLL', spin: 'SPIN' };
const HIT_LABEL = { punch: 'HIT', horn: 'HORN', dig: 'DIG' };

export function createUI(host) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
  if (isTouch) document.body.classList.add('touch');
  const store = (() => { try { return JSON.parse(window.localStorage.getItem('desi-world') || '{}'); } catch (e) { return {}; } })();
  const save = () => { try { window.localStorage.setItem('desi-world', JSON.stringify(sel)); } catch (e) { /* private mode */ } };
  const sel = { char: CHARACTERS[store.char] ? store.char : 'raju', ride: VEHICLES[store.ride] ? store.ride : 'bmx', spot: store.spot || 'amdavad', quality: store.quality || 'auto', fpsOn: !!store.fpsOn, strong: store.strong !== false,
    outfit: store.outfit || 'classic', steer: store.steer || 'point', time: store.time || 'live', season: store.season || 'live', fest: store.fest || 'auto',
    joyMode: store.joyMode === 'fixed' ? 'fixed' : 'float', joySens: +store.joySens || 1, joySize: +store.joySize || 1, btnSize: +store.btnSize || 1,
    joyPos: Array.isArray(store.joyPos) ? store.joyPos : [0.2, 0.8], map: store.map || 'mini', layout: store.layout && typeof store.layout === 'object' ? store.layout : {} };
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
    buildShop();
  }
  // the shop: upgrades for the ride you're on, paint jobs, kites
  function buildShop() {
    if (!$('shopGarage')) return;
    $('shopCoins').textContent = `You have ₹${prog.coins.toLocaleString('en-IN')}` + (prog.snackT > 0 ? ` · double coins for ${Math.ceil(prog.snackT)} s` : '');
    const ride = host.currentRide ? host.currentRide() : sel.ride, v = VEHICLES[ride];
    const g = $('shopGarage'); g.innerHTML = '';
    if (!v || v.kind === 'foot') { $('shopGarageH').textContent = 'Garage'; g.innerHTML = '<div class="note">Get into a ride to upgrade it.</div>'; }
    else {
      $('shopGarageH').textContent = `Garage: ${v.name}`;
      const u = prog.upgrade(ride);
      for (const [part, label, what] of [['eng', 'Engine', 'More top speed and pickup'], ['grip', 'Grip', 'Sharper turns']]) {
        const lvl = u[part] || 0, b = document.createElement('button'); b.className = 'card';
        const price = UPGRADE_PRICES[lvl];
        b.innerHTML = `<b>${label} ${'★'.repeat(lvl)}${'☆'.repeat(UPGRADE_PRICES.length - lvl)}</b><small>${what}</small><em>${price ? '₹' + price : 'Maxed out'}</em>`;
        b.onclick = () => { if (!price) return; if (prog.buyUpgrade(ride, part)) { host.refreshRide && host.refreshRide(); buildAll(); } else b.querySelector('em').textContent = `Need ₹${price - prog.coins} more`; };
        g.appendChild(b);
      }
    }
    const pr = $('shopPaint'); pr.innerHTML = '';
    for (const col of [null, ...PAINTS]) {
      const b = document.createElement('button'); b.className = 'swatchBtn' + (prog.paint === col ? ' on' : '');
      b.style.background = col === null ? 'repeating-linear-gradient(45deg,#fff 0 6px,#ddd 6px 12px)' : hex(col);
      b.title = col === null ? 'Factory colours' : 'Paint'; b.innerHTML = `<i>${col === null || prog.paints.includes(col) ? '' : '₹' + PAINT_PRICE}</i>`;
      b.onclick = () => { if (prog.pickPaint(col)) { host.refreshRide && host.refreshRide(); buildAll(); } };
      pr.appendChild(b);
    }
    const kr = $('shopKites'); kr.innerHTML = '';
    for (const id of KITE_ORDER) {
      const k = KITE_TYPES[id], owned = prog.kites.includes(id), b = document.createElement('button'); b.className = 'card' + (prog.kite === id ? ' on' : '');
      b.innerHTML = `<span class="swatch" style="background:${hex(k.color)};transform:rotate(45deg)"></span><b>${k.name}</b><small>Manja strength ${'★'.repeat(Math.round(k.manja * 1.4))}</small><em>${owned ? (prog.kite === id ? 'Flying this' : 'Use') : '₹' + k.price}</em>`;
      b.onclick = () => { if (prog.pickKite(id, k.price)) buildAll(); else b.querySelector('em').textContent = `Need ₹${k.price - prog.coins} more`; };
      kr.appendChild(b);
    }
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
    document.querySelectorAll('#pause .tabs:not(.subTabs) button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('#pause .tab').forEach((t) => { t.hidden = t.dataset.tab !== name; });
  }
  document.querySelectorAll('#pause .tabs:not(.subTabs) button').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
  function pause() { if (!state.playing || state.paused) return; state.paused = true; $('quitMissionBtn').hidden = !(host.missionActive && host.missionActive()); buildAll(); syncCards(); ctlTouch = isTouch; renderCtl(); setTab('play'); $('pause').hidden = false; host.paused(true); }
  function resume() { if (!state.paused) return; state.paused = false; $('pause').hidden = true; host.paused(false); }
  $('pauseBtn').onclick = pause;
  $('resumeBtn').onclick = resume;
  $('pauseX').onclick = resume; $('pauseX').addEventListener('pointerup', (e) => { e.preventDefault(); resume(); });
  $('restartBtn').onclick = () => { resume(); host.restart(); };
  $('menuBtn').onclick = () => { state.paused = false; state.playing = false; $('pause').hidden = true; $('start').hidden = false; syncCards(); host.toMenu(); };
  const steerBtns = () => document.querySelectorAll('#steerRow button').forEach((b) => b.classList.toggle('on', b.dataset.s === sel.steer));
  document.querySelectorAll('#steerRow button').forEach((b) => { b.onclick = () => { sel.steer = b.dataset.s; save(); steerBtns(); }; }); steerBtns();
  // phone controls: floating or fixed stick, sensitivity, sizes, and a layout you drag into place
  const CTLS = ['bTrick', 'bStunt', 'bHit', 'bJump', 'respawnBtn', 'hornBtn', 'doorBtn', 'pauseBtn', 'mapBox'];
  function applyControls() {
    const root = document.documentElement.style; root.setProperty('--bs', sel.btnSize); root.setProperty('--js', sel.joySize);
    document.body.classList.toggle('joyFixed', sel.joyMode === 'fixed');
    for (const id of CTLS) {
      const el = $(id), at = sel.layout[id]; if (!el) continue;
      el.classList.toggle('ctl-placed', !!at);
      el.style.left = at ? at[0] * 100 + 'vw' : ''; el.style.top = at ? at[1] * 100 + 'vh' : '';
    }
    if (sel.joyMode === 'fixed' && joy.id === null) { stick.style.left = sel.joyPos[0] * 100 + 'vw'; stick.style.top = sel.joyPos[1] * 100 + 'vh'; }
    document.querySelectorAll('#joyRow button').forEach((b) => b.classList.toggle('on', b.dataset.j === sel.joyMode));
    $('joySens').value = sel.joySens; $('joySensV').textContent = Math.round(sel.joySens * 100) + '%'; $('joySize').value = sel.joySize; $('btnSize').value = sel.btnSize;
  }
  document.querySelectorAll('#joyRow button').forEach((b) => { b.onclick = () => { sel.joyMode = b.dataset.j; save(); applyControls(); }; });
  for (const [id, key] of [['joySens', 'joySens'], ['joySize', 'joySize'], ['btnSize', 'btnSize']]) $(id).oninput = () => { sel[key] = +$(id).value; save(); applyControls(); };
  $('layoutReset').onclick = () => { sel.layout = {}; sel.joyPos = [0.2, 0.8]; sel.joySens = 1; sel.joySize = 1; sel.btnSize = 1; save(); applyControls(); };
  // arranging: the pause menu steps aside and every control can be dragged
  let dragCtl = null;
  $('arrangeBtn').onclick = () => {
    ui.arranging = true; $('pause').hidden = true; $('arrange').hidden = false; document.body.classList.add('arranging');
    stick.style.left = sel.joyPos[0] * 100 + 'vw'; stick.style.top = sel.joyPos[1] * 100 + 'vh';
  };
  $('arrangeDone').onclick = () => { ui.arranging = false; dragCtl = null; $('arrange').hidden = true; $('pause').hidden = false; document.body.classList.remove('arranging'); save(); applyControls(); };
  window.addEventListener('pointerdown', (e) => {
    if (!ui.arranging) return;
    const el = e.target.closest && e.target.closest('#stick, #btns button, #respawnBtn, #hornBtn, #doorBtn, #pauseBtn, #mapBox'); if (!el) return;
    e.preventDefault(); e.stopPropagation(); dragCtl = { el, id: el.id, pid: e.pointerId };
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!dragCtl || e.pointerId !== dragCtl.pid) return;
    const fx = clamp(e.clientX / window.innerWidth, 0.04, 0.96), fy = clamp(e.clientY / window.innerHeight, 0.06, 0.96);
    if (dragCtl.id === 'stick') { sel.joyPos = [fx, fy]; stick.style.left = fx * 100 + 'vw'; stick.style.top = fy * 100 + 'vh'; }
    else { sel.layout[dragCtl.id] = [fx, fy]; dragCtl.el.classList.add('ctl-placed'); dragCtl.el.style.left = fx * 100 + 'vw'; dragCtl.el.style.top = fy * 100 + 'vh'; }
  }, true);
  const dropCtl = (e) => { if (dragCtl && e.pointerId === dragCtl.pid) { dragCtl = null; save(); } };
  window.addEventListener('pointerup', dropCtl, true); window.addEventListener('pointercancel', dropCtl, true);
  window.addEventListener('click', (e) => { if (ui.arranging && e.target.closest && e.target.closest('#btns button, #respawnBtn, #hornBtn, #doorBtn, #pauseBtn, #mapBox')) { e.preventDefault(); e.stopPropagation(); } }, true);
  $('respawnBtn').onclick = () => { if (ui.playing) pressed.respawn = true; };
  $('doorBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (ui.playing) pressed.door = true; });
  $('hornBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (ui.playing) pressed.horn = true; });
  $('quitMissionBtn').onclick = () => { resume(); host.quitMission(); };
  $('locBtn').onclick = () => { $('locMsg').textContent = 'Asking your browser...'; host.useLocation().then((m) => { $('locMsg').textContent = m; }); };
  document.querySelectorAll('#challan button').forEach((b) => { b.onclick = () => host.challan(b.dataset.c); });
  $('kiteHud').onclick = (e) => { e.stopPropagation(); pressed.kite = true; };
  $('snackHud').onclick = (e) => { e.stopPropagation(); host.buySnack && host.buySnack(); };
  $('matchHud').onclick = (e) => { e.stopPropagation(); $('matchHud').hidden = true; host.watchMatch(); };
  $('benchBtn').onclick = () => { resume(); host.bench(); };
  $('fpsToggle').checked = sel.fpsOn; $('fps').hidden = !sel.fpsOn;
  $('fpsToggle').onchange = () => { sel.fpsOn = $('fpsToggle').checked; save(); $('fps').hidden = !sel.fpsOn; };
  $('strongToggle').checked = sel.strong; host.setStrong(sel.strong);
  $('strongToggle').onchange = () => { sel.strong = $('strongToggle').checked; save(); host.setStrong(sel.strong); };
  // Controls: one tab for phones and tablets, one for computers. Opens on the one for this device.
  // Controls: only what the ride you're on right now does, for the device you're holding (with a switch to see the other)
  let ctlStats = null, ctlType = 'walk', ctlTouch = isTouch;
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function ctlRows(s, touch) {
    const k = s.kind, heli = !!s.heli, T = (a, b) => (touch ? a : b);
    const stunt = STUNT_LABEL[s.stunt], trick = TRICK_LABEL[s.special], hit = HIT_LABEL[s.hit];
    const stick = sel.steer === 'classic' ? 'Up to go, down to brake and reverse, sideways to turn. Push to the edge to boost' : 'Push the way you want to go and the ride turns and goes there. Pull straight back to brake, then reverse. Push to the edge to boost';
    const groups = [], tips = [];
    const move = [], moves = [], always = [];
    if (k === 'air' && heli) {
      move.push([T('Stick up / down', 'W / S'), T('Lower screen: push up to fly forward, pull back to slow and back up', 'Fly forward / slow down and back up')], [T('Stick sideways', 'A / D'), 'Turn left and right']);
      move.push([T('UP', 'Space'), 'Climb'], [T('DOWN', 'E or C'), 'Go down and land anywhere'], [T('Stick edge', 'Shift'), 'Fly fast']);
      moves.push([T(trick, 'Q'), 'Spin in the air']);
      tips.push('Lift straight off from anywhere. Let go of UP and you hover.');
      moves.push([T('🚪', 'V or Enter'), 'Jump out mid-air, then open a parachute or glider']);
    } else if (k === 'air') {
      move.push([T('Stick up / down', 'W / S'), T('Lower screen: push up for more power, pull back for less (and brakes on the ground)', 'More power / less power (brakes on the ground)')], [T('Stick sideways', 'A / D'), 'Taxi on the ground, bank and turn in the air']);
      move.push([T('UP', 'Space'), 'Pull up. Once you\'re fast enough on the runway, this takes off'], [T('DOWN', 'E or C'), 'Nose down to come in and land'], [T('Stick edge', 'Shift'), 'Afterburner']);
      moves.push([T(trick, 'Q'), s.special === 'roll' ? 'Barrel roll' : 'Trick']);
      tips.push('Take off: full power down the runway, then hold UP when the screen says so. Too slow in the air and you sink. Stopped on the ground, pull back to back up.');
      moves.push([T('🚪', 'V or Enter'), 'Jump out mid-air, then open a parachute or glider']);
    } else if (k === 'foot') {
      move.push([T('Stick', 'W / S'), T('Lower screen: walk where you point. Push further to run', 'Walk forward / back')], ...(touch ? [] : [['A / D', 'Turn'], ['Shift', 'Run']]));
      move.push([T('JUMP', 'Space'), 'Jump. While climbing: let go']);
      move.push([T('CROUCH (hold)', 'C, Ctrl or E (hold)'), 'Crouch and sneak: lower, slower, quieter']);
      moves.push([T('Stick into a wall', 'W into a wall'), 'Climb walls, ledges and buildings. At the top you pull yourself up']);
      moves.push([T('Stick back', 'S'), 'Climb back down']);
      moves.push([T('CHUTE', 'Space'), 'Falling from high up: open a parachute'], [T('GLIDER', 'Q'), 'Falling from high up: fly a glider, stick to steer']);
      moves.push([T('FLIP', 'Q'), 'Backflip']);
      moves.push([T(hit, 'F'), 'Punch and kick']);
      tips.push('Walk into a wall and keep going to climb it. Walk into water and you swim.');
    } else {
      const boat = k === 'boat';
      move.push(...(touch ? [['Stick', stick]] : [['W / ↑', 'Go. In the air: lean forward'], ['S / ↓', 'Brake, then reverse. In the air: lean back'], ['A D / ← →', 'Steer. In the air: spin'], ['Shift', 'Boost']]));
      move.push([T('JUMP', 'Space'), k === 'two' ? 'Jump, bunny hop, hop off a rail' : boat ? 'Jump off the waves' : 'Jump']);
      if (s.stunt !== 'none') moves.push([T(stunt, 'E (hold)'), { manual: 'Wheelie. With brake: stoppie', tilt: 'Ride on two wheels', drift: 'Drift: hold while turning', arm: 'Lift the digger arm', surf: 'Carve hard through turns' }[s.stunt] || 'Stunt']);
      moves.push([T(trick, 'Q'), { whip: 'Tailwhip in the air. On the ground: 180', nohand: 'No-hander in the air. On the ground: 180', superman: 'Superman in the air. On the ground: 180', salute: 'Salute in the air', roll: 'Barrel roll in the air. On the ground: 180', spin: boat ? 'Whirlpool spin' : 'Spin on the spot' }[s.special] || 'Trick']);
      if (s.hit === 'punch') moves.push([T(hit, 'F'), 'Hit and kick people as you ride past']);
      if (s.hit === 'dig') moves.push([T(hit, 'F'), 'Dig']);
      tips.push(boat ? 'Boats go everywhere: sea, river, roads, sand and grass.' : 'It drives on water too, like a jet ski.');
      if (k === 'two' || k === 'riksha' || k === 'car') tips.push('Chain tricks within 2.5 seconds for a multiplier.');
    }
    always.push([T('📯', 'H'), 'Horn'], [T('🚪', 'V or Enter'), k === 'foot' ? 'Get into the nearest ride (parked, or grab one from traffic)' : k === 'air' ? 'Get out on the ground, or jump out in the air and open a parachute' : 'Get out and walk']);
    always.push([T('Upper screen', 'Mouse'), T('Drag to look around', 'Drag to look, wheel to zoom')], [T('Map', 'M'), T('Tap for the full map, – to tuck it away', 'Map: small, full, hidden')], [T('⟲', 'R'), 'Back to your last safe spot'], [T('⏸', 'Esc or P'), 'Pause']);
    groups.push([k === 'air' ? 'Fly' : k === 'foot' ? 'Walk' : k === 'boat' ? 'Sail' : 'Drive', move]); if (moves.length) groups.push(['Moves', moves]);
    // stunt combos: press the buttons one after another, quickly (within about a second)
    const combos = STUNT_COMBOS[k];
    if (combos) {
      const tl = { T: k === 'foot' ? 'FLIP' : trick, J: 'JUMP', S: k === 'foot' ? 'CROUCH' : stunt, L: 'Stick ←', R: 'Stick →', U: 'Stick ↑', D: 'Stick ↓', B: 'Shift' };
      const rows = [], keyOnly = [];
      for (const c of combos) {
        const name = `${c.name}: ${c.what}`;
        if (touch && c.keys) { keyOnly.push(c.name); continue; }
        rows.push([c.seq.map((t) => (touch ? tl[t] : KEY_NAMES[t])).join(' → '), name + (c.keys ? ' (keyboard only)' : '') + (c.seq[0] === 'J' ? '' : '. Do it in the air')]);
      }
      if (keyOnly.length) rows.push(['💻', `On a keyboard there's more: ${keyOnly.join(', ')}`]);
      groups.push(['Stunt combos (press in order, quickly)', rows]);
    }
    if (k === 'foot') groups.push(['Kite', [[T('🪁 KITE', 'K'), 'Fly a kite. Best at Patang Maidan'], [T('Stick ← →', 'A / D'), 'Swing the kite left and right across the sky'], [T('TUG (hold)', 'Space (hold)'), 'Sharp pulls: the kite jerks up and climbs, string goes tight'], [T('DHEEL (hold)', 'E (hold)'), 'Let out string: it flies further away, string goes loose (loose string can get cut)'], [T('SWOOP', 'Q'), 'A fast dive to the side you steer. Dive through a rival kite\'s string to cut it: KAI PO CHE!'], [T('🚪', 'V or K'), 'Reel it in']]]);
    groups.push(['Anytime', always]);
    return { groups, tips };
  }
  function renderCtl() {
    const s = ctlStats || VEHICLES[sel.ride] || VEHICLES.bmx, type = ctlStats ? ctlType : sel.ride;
    $('ctlHead').innerHTML = `<span class="ic">${ICON[type] || '🚲'}</span><div>${esc(s.name)}<small>${ctlTouch ? '📱 Phone and tablet controls' : '💻 Keyboard and mouse controls'}</small></div>`;
    const { groups, tips } = ctlRows(s, ctlTouch);
    $('ctlBody').innerHTML = tips.map((t) => `<div class="ctlTip">${esc(t)}</div>`).join('') + groups.map(([h, rows]) => `<div class="ctlGroup"><h5>${h}</h5>${rows.map(([kk, t]) => `<div class="ctlRow"><kbd>${esc(kk)}</kbd><span>${esc(t)}</span></div>`).join('')}</div>`).join('');
    $('ctlOther').textContent = ctlTouch ? '💻 Show keyboard keys instead' : '📱 Show phone controls instead';
  }
  $('ctlOther').onclick = () => { ctlTouch = !ctlTouch; renderCtl(); };


  // ---------------- HUD ----------------
  const trickEl = $('trick'), comboEl = $('combo'), flashEl = $('flash');
  let trickTimer = 0, comboTimer = 0, flashTimer = 0;
  const ui = {
    isTouch, sel, buildMenus,
    setScore(s) { $('score').textContent = s.toLocaleString('en-IN'); },
    setSpeed(kmh, chain, frac, gear = '') {
      $('speed').textContent = Math.round(kmh);
      const g = $('gear'); if (g && g.textContent !== gear) { g.textContent = gear; g.hidden = !gear; g.classList.remove('pop'); void g.offsetWidth; if (gear && gear !== 'N') g.classList.add('pop'); }
      $('chainBar').style.transform = `scaleX(${clamp(frac, 0, 1)})`; $('chainBar').parentElement.style.opacity = chain ? 1 : 0;
    },
    setFps(t) { $('fps').textContent = t; },
    setZone(label) { const z = $('zone'); if (z.textContent === label) return; z.textContent = label; z.classList.remove('show'); void z.offsetWidth; z.classList.add('show'); },
    trick(label, pts, n) { trickEl.innerHTML = `${label}<small>+${pts}${n > 1 ? `  x${n}` : ''}</small>`; trickEl.classList.remove('show'); void trickEl.offsetWidth; trickEl.classList.add('show'); trickTimer = 1.3; },
    combo(name, pts, mult) { comboEl.innerHTML = `${name ? `<b>${name}</b>` : 'COMBO'}<small>${pts.toLocaleString('en-IN')} pts · x${mult}</small>`; comboEl.classList.remove('show'); void comboEl.offsetWidth; comboEl.classList.add('show'); comboTimer = 2.2; },
    flash(text, kind = 'info') { flashEl.textContent = text; flashEl.className = 'comic show ' + kind; flashTimer = 1.4; },
    setFallLabels(on, stats) {   // falling free: the jump button opens a parachute, the trick button a glider
      if (on) { $('bJump').textContent = 'CHUTE'; $('bTrick').textContent = 'GLIDER'; } else this.setRideLabels(stats);
    },
    setRideLabels(stats, type) {
      ctlStats = stats; if (type) ctlType = type;
      const air = stats.kind === 'air';
      $('bJump').textContent = air ? 'UP' : 'JUMP';
      $('bStunt').textContent = air ? 'DOWN' : stats.kind === 'foot' ? 'CROUCH' : STUNT_LABEL[stats.stunt] || 'STUNT';
      $('bTrick').textContent = stats.kind === 'foot' ? 'FLIP' : TRICK_LABEL[stats.special] || 'TRICK';
      $('bHit').textContent = HIT_LABEL[stats.hit] || 'HIT';
    },
    setKiteInfo(t) { const el = $('kiteInfo'); el.hidden = !t; if (t && el.textContent !== t) el.textContent = t; },
    setSnackBtn(on) { const el = $('snackHud'); if (el.hidden === !on) return; el.hidden = !on; },
    setKiteBtn(on) { const el = $('kiteHud'); if (el.hidden === !on) return; el.hidden = !on; },
    setKiteLabels(on) {   // flying a kite: jump tugs, crouch lets out string, trick swoops
      if (on) { $('bJump').textContent = 'TUG'; $('bStunt').textContent = 'DHEEL'; $('bTrick').textContent = 'SWOOP'; } else { $('bJump').textContent = 'JUMP'; $('bStunt').textContent = 'CROUCH'; $('bTrick').textContent = 'FLIP'; }
      if (on) { this.hint(this.isTouch ? 'Stick swings the kite left and right. Hold TUG: it jerks up and climbs. Hold DHEEL: more string, it flies further. Tap SWOOP: a dive that cuts rival strings. 🚪 reels in.' : 'A / D swing the kite. Hold Space: tug, it climbs. Hold E: let out string. Q: swoop dive that cuts strings. V or K reels in.'); clearTimeout(this._kh); this._kh = setTimeout(() => this.hint(''), 9000); }
    },
    setMatchBtn(on) { const el = $('matchHud'); if (el.hidden === !on) return; el.hidden = !on; },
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
    // a short line on how to drive what you just got on, worded for the buttons or keys you actually have
    rideHint(st) {
      if (!st) return;
      const k = st.kind, T = isTouch, stunt = STUNT_LABEL[st.stunt], trick = TRICK_LABEL[st.special] || 'TRICK';
      let t;
      if (k === 'foot') t = T ? 'Stick to walk, push further to run. Walk into a wall to climb, hold CROUCH to sneak, FLIP for a backflip, and 🚪 gets you into a ride.' : 'W A S D to walk, Shift to run. Walk into a wall to climb, hold C to crouch, Q for a backflip, and V gets you into a ride.';
      else if (k === 'air' && st.heli) t = T ? 'Stick to fly and turn. Hold UP to climb, DOWN to come down and land anywhere. 🚪 in the air jumps out with a parachute.' : 'W S to fly, A D to turn. Hold Space to climb, C to come down and land anywhere. V in the air jumps out with a parachute.';
      else if (k === 'air') t = T ? 'Push the stick up for power down the runway, then hold UP to take off. Pull the stick back to slow down, or to back up when stopped. 🚪 in the air jumps out.' : 'Hold W for power down the runway, then hold Space to take off. S slows down, or backs up when stopped. V in the air jumps out.';
      else if (k === 'boat') t = T ? `Stick to steer and go, on water, roads, anywhere. JUMP off the waves, hold ${stunt}, tap ${trick}.` : `W to go, A D to steer, on water, roads, anywhere. Space to jump, hold E to ${stunt.toLowerCase()}, Q for ${trick.toLowerCase()}.`;
      else t = T ? `Stick to ride, push to the edge for boost, pull back to brake and reverse. JUMP to jump${st.stunt !== 'none' ? `, hold ${stunt}` : ''}, tap ${trick}.` : `W to go, S to brake and reverse, Shift for boost. Space to jump${st.stunt !== 'none' ? `, hold E to ${stunt.toLowerCase()}` : ''}, Q for ${trick.toLowerCase()}.`;
      const h = $('hint'), tok = (h.tok = (h.tok || 0) + 1); h.hidden = false; h.textContent = t;
      setTimeout(() => { if (h.tok === tok) { h.hidden = true; h.textContent = ''; } }, 7000);
    },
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
  const KEYMAP = { Space: 'jump', KeyQ: 'trick', KeyF: 'hit', KeyG: 'hit', KeyR: 'respawn', KeyH: 'horn', KeyV: 'door', Enter: 'door', KeyK: 'kite' };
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
  const stick = $('stick'), knob = $('knob'), R = () => Math.min(72, Math.max(56, window.innerWidth * 0.15)) * sel.joySize;
  const reach = () => R() / sel.joySens;   // higher sensitivity: less thumb travel for full speed
  const touchZone = $('look');
  function moveJoy(px, py) {
    let dx = px - joy.ox, dy = py - joy.oy; const r = R(), d = Math.hypot(dx, dy);
    if (d > r) {   // floating: the stick follows the thumb past the edge; fixed: it stays put
      if (sel.joyMode !== 'fixed') { joy.ox += dx - dx / d * r; joy.oy += dy - dy / d * r; stick.style.left = joy.ox + 'px'; stick.style.top = joy.oy + 'px'; }
      dx = dx / d * r; dy = dy / d * r;
    }
    const k = reach(); joy.x = clamp(dx / k, -1, 1); joy.y = clamp(dy / k, -1, 1);
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
  touchZone.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !ui.playing) return;
    const fixed = sel.joyMode === 'fixed', cx = sel.joyPos[0] * window.innerWidth, cy = sel.joyPos[1] * window.innerHeight;
    if (fixed && joy.id === null && Math.hypot(e.clientX - cx, e.clientY - cy) < R() * 1.7) {
      joy.id = e.pointerId; joy.ox = cx; joy.oy = cy; joy.x = joy.y = 0; joy.fresh = true; stick.classList.add('on'); moveJoy(e.clientX, e.clientY);
    } else if (!fixed && e.clientY > window.innerHeight * 0.6 && joy.id === null) {
      joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; joy.fresh = true;
      stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); knob.style.transform = 'translate(-50%, -50%)';
    } else if (camTouch.id === null) { camTouch.id = e.pointerId; camTouch.x = e.clientX; camTouch.y = e.clientY; }
    touchZone.setPointerCapture?.(e.pointerId);
  });
  touchZone.addEventListener('pointermove', (e) => {
    if (e.pointerId === joy.id) moveJoy(e.clientX, e.clientY);
    else if (e.pointerId === camTouch.id) { look.x += (e.clientX - camTouch.x) * 1.4; look.y += (e.clientY - camTouch.y) * 1.4; camTouch.x = e.clientX; camTouch.y = e.clientY; }
  });
  const endTouch = (e) => {
    if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.classList.remove('on'); knob.style.transform = 'translate(-50%, -50%)'; }
    if (e.pointerId === camTouch.id) camTouch.id = null;
  };
  touchZone.addEventListener('pointerup', endTouch); touchZone.addEventListener('pointercancel', endTouch);
  const holds = {};
  document.querySelectorAll('#btns button').forEach((b) => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); holds[k] = true; if (!b.dataset.hold) pressed[k] = true; });
    const up = () => { b.classList.remove('on'); holds[k] = false; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });

  let lastPlaying = null;
  ui.readInput = () => {
    const k = (...c) => c.some((x) => keys.has(x));
    let thr = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    let st = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let boost = k('ShiftLeft', 'ShiftRight');
    inp.point = null; inp.pointStart = false;
    if (ui.playing !== lastPlaying) { lastPlaying = ui.playing; document.body.classList.toggle('playing', lastPlaying); }
    if (joy.id !== null && sel.steer === 'point') {
      inp.point = { x: joy.x, y: joy.y, mag: Math.min(1, Math.hypot(joy.x, joy.y)) }; inp.pointStart = !!joy.fresh; joy.fresh = false;
    } else if (joy.id !== null) {
      const jx = Math.abs(joy.x) < 0.12 ? 0 : joy.x, jy = Math.abs(joy.y) < 0.15 ? 0 : -joy.y;
      st = clamp(st + jx * 1.15, -1, 1); thr = clamp(thr + jy * 1.2, -1, 1);
      if (-joy.y > 0.92) boost = true;
    }
    inp.throttle = thr; inp.steer = st; inp.pitch = thr; inp.boost = boost;
    inp.stunt = k('KeyE') || !!holds.stunt;
    inp.up = k('Space') || !!holds.jump; inp.down = k('KeyE', 'KeyC', 'ControlLeft') || !!holds.stunt;   // flying: climb and descend
    inp.lookX = look.x; inp.lookY = look.y; inp.zoom = look.zoom; look.x = look.y = look.zoom = 0;
    return inp;
  };
  ui.clearPressed = () => { for (const key in pressed) delete pressed[key]; };
  applyControls();
  ui.applyControls = applyControls; ui.save = save;
  ui.joy = joy; ui.keys = keys; ui.pressed = pressed; ui.holds = holds; ui.state = state;
  return ui;
}

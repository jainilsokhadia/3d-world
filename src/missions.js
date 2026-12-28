// Quick jobs around the map: ride into a glowing ring to start one.
import * as THREE from 'three';
import { V, rand, pick } from './core.js';

export function createMissions(scene, W, ui, audio, player, traffic, progress) {
  const beamMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  function marker(color, h = 40) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, h, 20, 1, true).translate(0, h / 2, 0), beamMat(color)));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.25, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false })); ring.position.y = 0.3; g.add(ring);
    g.userData.ring = ring; scene.add(g); return g;
  }
  const S = W.spawns;
  const off = (sp, dx, dz) => V(sp.pos.x + dx, 0, sp.pos.z + dz);
  // givers: where each job starts
  const GIVERS = [
    { type: 'chai', title: 'Chai Delivery', at: off(S.amdavad, 10, 6) },
    { type: 'chai', title: 'Chai Delivery', at: off(S.goa, -12, -10) },
    { type: 'chase', title: 'Catch the Riksha', at: off(S.dharavi, 12, 8) },
    { type: 'chase', title: 'Catch the Riksha', at: off(S.indiagate, 12, -20) },
    ...['jantar', 'unity', 'jaisalmer', 'site'].map((k) => ({ type: 'stunt', title: `${S[k].name.split(' ')[0]} Stunt Challenge`, at: off(S[k], -12, 6) })),
  ];
  GIVERS.forEach((g) => { g.m = marker(g.type === 'chai' ? 0xffd23f : g.type === 'chase' ? 0x2ec4ff : 0xff3d7f); g.m.position.copy(g.at); g.at.y = 0; });
  const target = marker(0x7ed957, 70); target.visible = false;
  const panel = document.getElementById('mission');
  const M = { active: null, cd: 0, givers: GIVERS };
  function show(html) { panel.hidden = !html; if (html) panel.innerHTML = html; }

  function start(g) {
    const m = { type: g.type, title: g.title, t: 0 };
    if (g.type === 'chai') {
      const spots = Object.values(S).filter((s) => s.pos.distanceTo(g.at) > 120);
      const dest = pick(spots); m.dest = dest.pos.clone(); m.destName = dest.name; m.limit = Math.round(g.at.distanceTo(m.dest) / 11 + 25);
      target.position.copy(m.dest); target.visible = true;
      ui.flash('CHAI DELIVERY!', 'info'); ui.say('Garam chai, thandi hone se pehle pahucha!', g.at, 'talk');
    } else if (g.type === 'chase') {
      const cand = traffic.cars.filter((c) => !c.off && c.type === 'riksha').sort((a, b) => a.pos.distanceTo(g.at) - b.pos.distanceTo(g.at));
      const car = cand[0] || traffic.cars.find((c) => !c.off);
      car.chase = true; car.cruiseWas = car.cruise; car.cruise = 19; m.car = car; m.limit = 75;
      target.visible = true; ui.flash('CATCH THE RIKSHA!', 'info'); ui.say('Mera saamaan le ke bhaag gaya! Pakdo!', g.at, 'talk');
    } else {
      m.limit = 45; m.goal = 900; m.startScore = player.score; m.zone = W.zoneAt(g.at.x, g.at.z);
      ui.flash('STUNT CHALLENGE!', 'info');
    }
    M.active = m; audio.whoosh();
  }
  function end(ok, msg, reward = 0) {
    const m = M.active; if (!m) return;
    if (m.car) { m.car.chase = false; m.car.cruise = m.car.cruiseWas; }
    target.visible = false; M.active = null; M.cd = 4;
    if (ok) { progress.add(reward); progress.missionDone(); player.score += reward * 2; ui.setScore(player.score); ui.combo(msg, reward, 1); ui.impact(true); }
    else ui.flash(msg, 'bad');
    show('');
  }
  M.quit = () => end(false, 'MISSION CHHOD DIYA');
  M.update = (dt) => {
    const t = performance.now() / 1000;
    for (const g of GIVERS) { g.m.visible = !M.active; g.m.userData.ring.rotation.z = t; g.m.children[0].material.opacity = 0.25 + Math.sin(t * 3) * 0.1; }
    target.userData.ring.rotation.z = -t;
    M.cd -= dt;
    if (!player.enabled) return;
    if (!M.active) {
      if (M.cd > 0) return;
      for (const g of GIVERS) if (Math.hypot(player.pos.x - g.at.x, player.pos.z - g.at.z) < 3.6 && player.pos.y < 3) { start(g); break; }
      return;
    }
    const m = M.active; m.t += dt;
    const left = Math.max(0, m.limit - m.t), secs = `<b>${Math.ceil(left)}s</b>`;
    if (m.type === 'chai') {
      const d = Math.hypot(player.pos.x - m.dest.x, player.pos.z - m.dest.z);
      show(`<b>${m.title}</b><br>Take the chai to ${m.destName} · ${Math.round(d)} m · ${secs}`);
      if (d < 7) end(true, 'CHAI DELIVERED!', Math.round(80 + left * 2));
    } else if (m.type === 'chase') {
      const c = m.car, d = Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z);
      target.position.set(c.pos.x, 0, c.pos.z);
      show(`<b>${m.title}</b><br>Ride up to the riksha under the blue light · ${Math.round(d)} m · ${secs}`);
      if (d < c.radius + player.radius + 2.5) { c.wait = 3; ui.say('Arre bhai, maaf karo, le lo saamaan!', c.pos.clone().add(V(0, 2.4, 0)), 'talk'); end(true, 'RIKSHA PAKDA!', 150); }
    } else {
      const got = player.score - m.startScore + (player.chainT > 0 ? Math.round(player.chainPts * player.chain.length) : 0);
      show(`<b>${m.title}</b><br>Score ${m.goal} stunt points · ${Math.min(got, m.goal)}/${m.goal} · ${secs}`);
      if (player.score - m.startScore >= m.goal) end(true, 'CHALLENGE PASS!', 120);
    }
    if (M.active && left <= 0) end(false, 'TIME UP! MOYE MOYE');
  };
  return M;
}

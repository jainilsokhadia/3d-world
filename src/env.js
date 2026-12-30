// Time of day, seasons and weather. Follows the player's own clock and date by default, or a setting.
import * as THREE from 'three';
import { V, rand, clamp, damp, canvasTex } from './core.js';

export const TIMES = { live: null, morning: 7.5, noon: 12.5, evening: 18.2, night: 21.5, midnight: 0.5 };
export const SEASONS = ['live', 'winter', 'spring', 'summer', 'monsoon', 'autumn'];

// Sky keyframes through the day: [hour, top, middle, horizon, sun strength, ambient]
const KEYS = [
  [0, 0x070b2a, 0x141d55, 0x2a2a66, 0, 0.35],
  [4.8, 0x0b1440, 0x26306e, 0x47407a, 0, 0.38],
  [6, 0x3b4fa8, 0xff9ec0, 0xffc49a, 0.8, 0.8],
  [7.5, 0x3f8cff, 0x9fd8ff, 0xffe6c8, 1.8, 1.15],
  [12, 0x2f7dff, 0x8fd3ff, 0xffe0b8, 2.3, 1.3],
  [16.5, 0x3a74e0, 0xa6d4ff, 0xffd8a8, 2.0, 1.2],
  [18, 0x5a3fa0, 0xff7aa8, 0xffb36b, 1.1, 0.9],      // anime sunset: purple and pink
  [19.3, 0x1f2370, 0x6a3f9a, 0xff8a6b, 0.2, 0.55],
  [20.5, 0x0c1446, 0x1f2a70, 0x3a3478, 0, 0.4],
  [24, 0x070b2a, 0x141d55, 0x2a2a66, 0, 0.35],
];
const SEASON_TINT = {
  winter: { tint: 0xc9dcff, mix: 0.18, fogNear: 40, fogFar: 0.55, sun: 0.85, mist: 1 },
  spring: { tint: 0xffc6dd, mix: 0.12, fogNear: 110, fogFar: 1, sun: 1 },
  summer: { tint: 0xffe2a0, mix: 0.12, fogNear: 120, fogFar: 1, sun: 1.12 },
  monsoon: { tint: 0x7c8a9e, mix: 0.45, fogNear: 30, fogFar: 0.5, sun: 0.45, mist: 0.5 },
  autumn: { tint: 0xffc08a, mix: 0.16, fogNear: 100, fogFar: 0.9, sun: 0.95 },
};
const CROWN = {   // tree colours per season (neem-type trees turn into pink blossom trees in spring)
  winter: { neem: 0x6fa860, gulmohar: 0x9c6a4a }, spring: { neem: 0xffa8cc, gulmohar: 0xff7eb6 },
  summer: { neem: 0x5fbf3a, gulmohar: 0xff5a2e }, monsoon: { neem: 0x2f9e3a, gulmohar: 0x3faa48 }, autumn: { neem: 0xe8a33a, gulmohar: 0xd2602a },
};

// Season from the date. In the southern half of the world the seasons flip.
export function seasonFromDate(d, south) {
  const m = d.getMonth();
  let s = m <= 1 || m === 11 ? 'winter' : m === 2 ? 'spring' : m <= 5 ? 'summer' : m <= 8 ? 'monsoon' : 'autumn';
  if (south) s = { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring', monsoon: 'winter' }[s];
  return s;
}
const SOUTH_TZ = /^(Australia|Antarctica|Pacific\/Auckland|America\/(Argentina|Santiago|Sao_Paulo|Montevideo|Asuncion|La_Paz|Lima)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Gaborone))/;

export function createEnv(scene, R) {
  const { skyMat, sun, halo, clouds, hemi, sunLight, rim, world, petals, crowd, traffic, ui } = R;
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
  const env = { timeMode: 'live', seasonMode: 'live', hour: 12, season: 'winter', weather: 'clear', live: { lat: null, code: null }, south: SOUTH_TZ.test(tz), festival: null };

  // stars and a moon for the night sky
  const starPos = new Float32Array(1200 * 3);
  for (let i = 0; i < 1200; i++) { const a = Math.random() * Math.PI * 2, y = rand(0.1, 1), r = Math.sqrt(1 - y * y); starPos.set([Math.cos(a) * r * 1700, y * 1700, Math.sin(a) * r * 1700], i * 3); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false; sun.parent.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(36, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d6, fog: false, toneMapped: false, transparent: true, opacity: 0 }));
  moon.position.set(-600, 760, 760); moon.lookAt(0, 0, 0); sun.parent.add(moon);

  // warm pools of light under the street lamps at night
  const L = world.lamps;
  const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc66b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), L.spots.length);
  const m4 = new THREE.Matrix4();
  L.spots.forEach((s, i) => pools.setMatrixAt(i, m4.makeTranslation(s.x, 0.07, s.z)));
  pools.frustumCulled = false; scene.add(pools);
  // a headlight for your ride
  const head = new THREE.SpotLight(0xfff2cc, 0, 45, 0.55, 0.6, 1.2); head.castShadow = false; scene.add(head); scene.add(head.target);

  // rain: falling streaks around the camera
  const RAIN = 1600, rp = new Float32Array(RAIN * 6);
  const rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.55, fog: false }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const drop = (i, c, top) => { const x = c.x + rand(-40, 40), z = c.z + rand(-40, 40), y = top ? c.y + rand(5, 30) : c.y + rand(-5, 30); rp.set([x, y, z, x + 0.25, y + 1.1, z + 0.12], i * 6); };
  let rainInit = false;
  // puddles on the roads in the monsoon (riding through one splashes)
  const puddles = [];
  const RXs = [-750, -450, -150, 150, 250, 550, 850, 1150], RZs = [-1050, -750, -450, -150, 150, 450];
  for (let i = 0; i < 90; i++) { const along = Math.random() < 0.5; let x = rand(-740, 1140); if (x > 158 && x < 242) x += 90; const pd = along ? { x: RXs[i % RXs.length] + rand(-7, 7), z: rand(-1040, 440), r: rand(1.4, 2.6) } : { x, z: RZs[i % RZs.length] + rand(-7, 7), r: rand(1.4, 2.6) }; if (!(world.inWater && world.inWater(pd.x, pd.z))) puddles.push(pd); }   // no puddles on bridges over water
  const pud = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a7aa8, transparent: true, opacity: 0.6, depthWrite: false }), puddles.length);
  puddles.forEach((p, i) => pud.setMatrixAt(i, m4.compose(V(p.x, 0.06, p.z), new THREE.Quaternion(), V(p.r * 1.3, 1, p.r))));
  pud.visible = false; scene.add(pud);

  // falling petals: sakura in spring, leaves in autumn, marigold the rest of the year
  const petalTex = (fill, mid) => { const t = canvasTex(32, 32, (x) => { x.clearRect(0, 0, 32, 32); x.fillStyle = fill; x.beginPath(); x.ellipse(16, 16, 12, 7, 0.5, 0, Math.PI * 2); x.fill(); x.fillStyle = mid; x.beginPath(); x.ellipse(14, 14, 6, 3, 0.5, 0, Math.PI * 2); x.fill(); }); return t; };
  const PET = { spring: petalTex('#ffb7d5', '#ffe3ef'), autumn: petalTex('#e8822a', '#ffc04a'), other: petals.material.map };

  // ---------------- applying a time and season ----------------
  const cA = new THREE.Color(), cB = new THREE.Color(), tint = new THREE.Color(), tmp = new THREE.Color();
  function sample(h) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const lerp = (x, y) => cA.setHex(x).lerp(cB.setHex(y), k).clone();
    return { top: lerp(a[1], b[1]), mid: lerp(a[2], b[2]), bot: lerp(a[3], b[3]), sun: a[4] + (b[4] - a[4]) * k, amb: a[5] + (b[5] - a[5]) * k };
  }
  // ground mist: soft banks of fog that lie low over the roads and drift with the breeze (winter mornings most of all)
  const MIST = 44, mistTex = canvasTex(256, 64, (x, w, h) => {
    for (let k = 0; k < 14; k++) { const cx = w * (0.12 + Math.random() * 0.76), cy = h * (0.55 + Math.random() * 0.2), r = h * (0.35 + Math.random() * 0.35); const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.save(); x.translate(cx, cy); x.scale(2.2, 1); x.translate(-cx, -cy); x.beginPath(); x.arc(cx, cy, r * 2.2, 0, 7); x.fill(); x.restore(); }
    const fade = x.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.3, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = fade; x.fillRect(0, 0, w, h);   // soft top edge
    const side = x.createLinearGradient(0, 0, w, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.25, 'rgba(0,0,0,0)'); side.addColorStop(0.75, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = side; x.fillRect(0, 0, w, h);   // and soft ends
  });
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, color: 0xeef2f6, transparent: true, opacity: 0, depthWrite: false, fog: false });   // the banks are the fog: they shouldn't fade into it
  const mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mistMat, MIST); mist.frustumCulled = false; mist.visible = false; mist.renderOrder = 2; scene.add(mist);
  const mp = [], mq = new THREE.Quaternion(), ms = V(), mpos = V(), myAxis = V(0, 1, 0);
  for (let i = 0; i < MIST; i++) mp.push({ x: 0, z: 0, y: 0, w: 1, h: 1, ph: Math.random() * 6, live: false });
  const camDir = V();
  const placeMist = (b, c, wide) => {
    for (let t = 0; t < 8; t++) {   // prefer the roads, so the mist lies along the streets
      const a = Math.random() < 0.7 ? Math.atan2(camDir.z, camDir.x) + rand(-1.1, 1.1) : Math.random() * Math.PI * 2, d = wide ? rand(16, 75) : rand(55, 80);   // mostly ahead of you, near enough to see
      b.x = c.x + Math.cos(a) * d; b.z = c.z + Math.sin(a) * d;
      if (world.indoorAt && world.indoorAt(b.x, b.z)) continue;
      if (t < 6 && world.onRoad && !world.onRoad(b.x, b.z)) continue;
      break;
    }
    b.w = rand(26, 46); b.h = rand(4, 7.5); b.y = b.h * 0.32 + rand(-0.3, 0.6); b.live = true;
  };
  function mistStep(dt, camera, amount) {
    mist.visible = amount > 0.02; if (!mist.visible) { for (const b of mp) b.live = false; return; }
    mistMat.opacity = amount;
    const c = camera.position, wind = dt * 1.2; camera.getWorldDirection(camDir);
    const n = Math.max(12, Math.floor(MIST * Math.min(1, 0.4 + quality.kites * 0.6))); mist.count = n;
    for (let i = 0; i < n; i++) {
      const b = mp[i];
      if (!b.live) placeMist(b, c, true);
      b.x += wind; b.z += wind * 0.3;   // drifting with the breeze
      const d = Math.hypot(b.x - c.x, b.z - c.z);
      if (d > 90) placeMist(b, c, false);
      const near = clamp((d - 8) / 22, 0, 1) * clamp((95 - d) / 25, 0, 1);   // banks thin out as you ride into them, so what's right in front of you stays readable
      ms.set(b.w * (0.7 + near * 0.3), b.h * near + 0.001, 1);
      mq.setFromAxisAngle(myAxis, Math.atan2(c.x - b.x, c.z - b.z));   // always face the camera
      mpos.set(b.x, b.y + Math.sin(performance.now() * 0.0004 + b.ph) * 0.3, b.z);
      m4.compose(mpos, mq, ms); mist.setMatrixAt(i, m4);
    }
    mist.instanceMatrix.needsUpdate = true;
  }
  let lastSeason = null, quality = { far: 520, kites: 1 };
  function apply(dt, player, camera) {
    const now = new Date();
    env.hour = env.timeMode === 'live' ? now.getHours() + now.getMinutes() / 60 : TIMES[env.timeMode];
    env.season = env.seasonMode === 'live' ? (env.live.code !== null && env.live.code >= 51 && env.live.code < 100 && !['winter'].includes(seasonFromDate(now, env.south)) ? 'monsoon' : seasonFromDate(now, env.south)) : env.seasonMode;
    const st = SEASON_TINT[env.season], sm = sample(env.hour), dark = 1 - clamp(sm.sun / 1.2, 0, 1);
    tint.setHex(st.tint);
    for (const [u, c] of [['top', sm.top], ['mid', sm.mid], ['bottom', sm.bot]]) skyMat.uniforms[u].value.copy(c).lerp(tmp.copy(tint).multiplyScalar(1 - dark * 0.7), st.mix);
    // the sun travels across the sky; the moon takes over at night
    const ang = (env.hour - 6) / 12 * Math.PI, elev = Math.sin(ang);
    sun.position.set(Math.cos(ang) * 1100, Math.max(-200, elev * 900), -700); sun.lookAt(0, 0, 0); halo.position.copy(sun.position); halo.lookAt(0, 0, 0);
    sun.visible = halo.visible = elev > -0.1;
    sun.material.color.setHex(elev < 0.35 ? 0xffb07a : 0xfff4d6);
    stars.material.opacity = dark * (env.season === 'monsoon' ? 0.25 : 1); moon.material.opacity = dark;
    clouds.material.emissive.copy(sm.mid).multiplyScalar(0.4); clouds.material.color.setHex(env.season === 'monsoon' ? 0x9aa3b8 : 0xffffff);
    const sunPow = sm.sun * st.sun;
    sunLight.intensity = Math.max(0.15, sunPow); sunLight.color.copy(sm.bot).lerp(tmp.setHex(0xffffff), 0.5);
    if (dark > 0.6) sunLight.color.setHex(0x8fa2ff);   // moonlight
    sunLight.position.set(player.pos.x + Math.cos(ang) * 80 * (elev > 0 ? 1 : -1), player.pos.y + 120, player.pos.z - 40);
    hemi.intensity = sm.amb * (env.season === 'monsoon' ? 0.85 : 1); hemi.color.copy(sm.mid).lerp(tmp.setHex(0xffffff), 0.6); hemi.groundColor.copy(sm.bot).multiplyScalar(0.6);
    rim.intensity = 0.3 + dark * 0.5; rim.color.setHex(dark > 0.5 ? 0x7a8cff : 0xbfe0ff);
    scene.fog.color.copy(sm.bot).lerp(sm.mid, 0.4).lerp(tint, st.mix);
    scene.fog.near = st.fogNear * (dark > 0.6 ? 0.8 : 1); scene.fog.far = quality.far * st.fogFar * (env.season === 'winter' && env.hour > 5 && env.hour < 9.5 ? 0.6 : 1);
    // winter fog is grey-white, not the colour of the sky; low mist lies over the roads
    const mistAmt = (st.mist || 0) * (env.season === 'winter' ? (env.hour > 4.5 && env.hour < 10 ? 1 : env.hour > 19 || env.hour < 4.5 ? 0.75 : 0.45) : 0.6);
    if (mistAmt > 0) scene.fog.color.lerp(tmp.setHex(dark > 0.6 ? 0x5a6378 : 0xdfe3e8), 0.55 * mistAmt);
    scene.background.copy(scene.fog.color);
    mistMat.color.copy(scene.fog.color).lerp(tmp.setHex(0xffffff), dark > 0.6 ? 0.1 : 0.35);
    mistStep(dt, camera, mistAmt * 0.85 * (world.indoorAt && world.indoorAt(player.pos.x, player.pos.z) ? 0 : 1) * (player.pos.y > 30 ? 0.3 : 1));
    // street lamps glow and pool light at night, and your ride turns its light on
    L.heads.material.emissiveIntensity = dark * 1.6; pools.material.opacity = dark * 0.35; pools.visible = dark > 0.05;
    head.intensity = dark > 0.3 ? 60 * dark : 0;
    if (head.intensity) { head.position.copy(player.pos).add(V(0, 1.4, 0)).addScaledVector(player.dir, 0.6); head.target.position.copy(player.pos).addScaledVector(player.dir, 14); }
    // seasons recolour the trees and swap the falling petals
    if (lastSeason !== env.season) {
      lastSeason = env.season;
      const cr = CROWN[env.season];
      if (world.crowns.neem) world.crowns.neem.material.color.setHex(cr.neem);
      if (world.crowns.gulmohar) world.crowns.gulmohar.material.color.setHex(cr.gulmohar);
      petals.material.map = PET[env.season] || PET.other; petals.material.needsUpdate = true;
      petals.material.size = env.season === 'spring' ? 0.42 : 0.35;
      pud.visible = env.season === 'monsoon';
      ui.setSeason && ui.setSeason(env.season);
    }
    env.weather = env.season === 'monsoon' ? 'rain' : env.season === 'winter' && env.hour > 4 && env.hour < 10 ? 'mist' : 'clear';
    // rain
    rain.visible = env.weather === 'rain' && quality.kites > 0;
    if (rain.visible) {
      const c = camera.position, n = Math.floor(RAIN * Math.max(0.3, quality.kites));
      rain.geometry.setDrawRange(0, n * 2);
      for (let i = 0; i < n; i++) {
        const k = i * 6;
        if (!rainInit || rp[k + 1] < c.y - 6 || Math.abs(rp[k] - c.x) > 42 || Math.abs(rp[k + 2] - c.z) > 42) drop(i, c, rainInit);
        else { const fall = 32 * dt; rp[k + 1] -= fall; rp[k + 4] -= fall; rp[k] -= fall * 0.22; rp[k + 3] -= fall * 0.22; }
      }
      rainInit = true; rain.geometry.attributes.position.needsUpdate = true;
    }
    // traffic and crowds follow the clock: busy evenings, empty midnights
    const h = env.hour, dens = h < 5 ? [0.12, 0.15] : h < 6.5 ? [0.3, 0.35] : h < 10 ? [0.85, 0.9] : h < 17 ? [0.75, 0.7] : h < 21 ? [1, 1] : [0.4, 0.45];
    if (env.season === 'monsoon') dens[0] *= 0.7;   // people stay in when it pours
    const key = dens.join();
    if (key !== env.densKey) { env.densKey = key; crowd.setActive(dens[0]); traffic.setActive(dens[1]); }
    env.dark = dark;
  }
  function puddleAt(x, z) { if (env.weather !== 'rain') return null; for (const p of puddles) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return p; return null; }

  // optional live weather: only after the player taps "Use my location". Uses the free Open-Meteo service (no key).
  env.useLocation = () => new Promise((resolve) => {
    if (!navigator.geolocation) { resolve('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      env.live.lat = lat; env.south = lat < 0;
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=weather_code`);
        const j = await r.json(); env.live.code = j && j.current ? j.current.weather_code : null;
        resolve(env.live.code !== null && env.live.code >= 51 && env.live.code < 100 ? 'Live weather: it is raining near you.' : 'Live weather: no rain near you right now.');
      } catch (e) { resolve('Got your location, but the weather service did not answer. Using the season from your date.'); }
    }, () => resolve('Location not shared. Using your time zone and date instead.'), { timeout: 8000, maximumAge: 600000 });
  });
  env.apply = apply; env.puddleAt = puddleAt; env.setQuality = (q) => { quality = q; };
  return env;
}

// The stadium's big moment: a packed India vs Australia last over, 6 needed, finished with a huge six.
// Every player is an original character: no real names, faces or team logos.
import * as THREE from 'three';
import { V, rand, pick, clamp, damp, toon, gradientMap, box, cyl, ball, mesh, bakeColored, canvasTex, redraw, INK } from './core.js';

const IND = 0x1f6fff, IND2 = 0xff9933, AUS = 0xffd21f, AUS2 = 0x1f8f4a;
const BATTERS = { striker: 'ARJUN V.', other: 'KABIR S.' };   // made-up names
const CHANTS = ['SIXERRR!', 'INDIA! INDIA!', 'Kya shot hai!', 'Ball stadium ke bahar!', 'Jeet gaye!!', 'Bhai ne finish kiya!', 'Chak de!', 'Dil garden garden!', 'Rula diya yaar', 'Aaj party meri taraf se!'];
const NERVES = ['Bas ek chakka!', 'Aaj toh hoga!', 'Dil ki dhadkan tez', 'Bhagwan bharose', 'Finish it bhai!'];

// a simple original cricketer: blue or yellow kit, pads for batters and keepers
function cricketer(shirt, pants, opts = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const pad = opts.pads ? 0xffffff : pants;
  body.add(box(0.2, 0.86, 0.22, pad, -0.13, 0.43, 0)); body.add(box(0.2, 0.86, 0.22, pad, 0.13, 0.43, 0));
  body.add(box(0.5, 0.62, 0.3, shirt, 0, 1.18, 0)); body.add(box(0.52, 0.08, 0.32, opts.trim || 0xffffff, 0, 1.46, 0, false));
  body.add(ball(0.16, opts.skin || pick([0xc68642, 0x8d5524, 0xe0ac69, 0xf1c27d, 0xffdbac]), 0, 1.68, 0));
  if (opts.helmet) { body.add(mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), opts.helmet).translateY(1.7)); body.add(box(0.3, 0.03, 0.06, 0x9aa3ad, 0, 1.62, -0.17, false)); }
  else if (opts.cap) { body.add(mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), opts.cap).translateY(1.72)); body.add(box(0.22, 0.03, 0.16, opts.cap, 0, 1.73, -0.16, false)); }
  // arms (and bat) on a shoulder pivot so the shot can swing
  const arms = new THREE.Group(); arms.position.set(0, 1.4, 0); body.add(arms);
  arms.add(box(0.12, 0.55, 0.12, shirt, -0.3, -0.25, -0.05)); arms.add(box(0.12, 0.55, 0.12, shirt, 0.3, -0.25, -0.05));
  if (opts.bat) {
    arms.add(box(0.04, 0.3, 0.04, 0x23202e, 0.05, -0.6, -0.25, false));
    arms.add(box(0.11, 0.62, 0.04, 0xf2d79b, 0.05, -1.05, -0.25));
  }
  if (opts.gloves) { arms.add(box(0.14, 0.14, 0.14, 0xffffff, -0.3, -0.55, -0.05)); arms.add(box(0.14, 0.14, 0.14, 0xffffff, 0.3, -0.55, -0.05)); }
  return { g, body, arms };
}
function bakeStatic(c) { const m = bakeColored(c.g); m.castShadow = true; return m; }

export function createMatch(scene, W, ui, audio, low) {
  const S = W.stadium, cx = S.cx, cz = S.cz;
  const root = new THREE.Group(); scene.add(root);

  // ---------------- packed stands: one instanced crowd that bounces in the shader ----------------
  const uniforms = { uTime: { value: 0 }, uJump: { value: 0.12 } };
  const bobMat = (color) => {
    const m = new THREE.MeshToonMaterial({ color, gradientMap });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uJump = uniforms.uJump;
      sh.vertexShader = 'uniform float uTime; uniform float uJump;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfloat ph = float(gl_InstanceID) * 1.37; transformed.y += max(0.0, sin(uTime * (5.0 + mod(ph, 3.0)) + ph)) * uJump;');
    };
    m.customProgramCacheKey = () => 'crowdbob';
    return m;
  };
  const spots = [];
  const rowsN = low ? 6 : 9, colStep = low ? 1.5 : 1.1;
  for (const r of W.ramps) {
    const d = Math.hypot(r.cx - cx, r.cz - cz); if (d < 50 || d > 140 || r.L !== 22) continue;   // only the stadium stands
    for (let j = 0; j < rowsN; j++) {
      const u = -r.L / 2 + 2 + j * (r.L - 3.5) / (rowsN - 1), y = r.h * (u + r.L / 2) / r.L;
      for (let v = -r.Wd / 2 + 1; v < r.Wd / 2 - 0.5; v += colStep) {
        spots.push([r.cx + r.ux * u - r.uz * v, y, r.cz + r.uz * u + r.ux * v, Math.atan2(r.ux, r.uz)]);
      }
    }
  }
  const N = spots.length;
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.75, 0.35).translate(0, 0.4, 0), bobMat(0xffffff), N);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6).translate(0, 0.98, 0), bobMat(0xffffff), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), c = new THREE.Color();
  const SKIN = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
  spots.forEach((s, i) => {
    m4.compose(V(s[0], s[1], s[2]), q.setFromAxisAngle(V(0, 1, 0), s[3] + Math.PI), one);
    bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    const yellowBlock = Math.abs(Math.atan2(s[2] - cz, s[0] - cx) - 0.4) < 0.25;   // a small away section
    bodies.setColorAt(i, c.setHex(yellowBlock ? pick([AUS, AUS, AUS2]) : pick([IND, IND, IND, IND2, 0xffffff, 0x2a8cff])));
    heads.setColorAt(i, c.setHex(pick(SKIN)));
  });
  bodies.frustumCulled = heads.frustumCulled = false;
  root.add(bodies, heads);
  // flags waving over the crowd
  const flagTex = canvasTex(64, 40, (x, w, h) => { x.fillStyle = '#ff9933'; x.fillRect(0, 0, w, h / 3); x.fillStyle = '#ffffff'; x.fillRect(0, h / 3, w, h / 3); x.fillStyle = '#138808'; x.fillRect(0, 2 * h / 3, w, h / 3); x.strokeStyle = '#000080'; x.lineWidth = 2; x.beginPath(); x.arc(w / 2, h / 2, h / 7, 0, Math.PI * 2); x.stroke(); });
  const FN = Math.min(160, Math.floor(N / 25));
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 0.9).translate(0.7, 2.0, 0), new THREE.MeshToonMaterial({ map: flagTex, gradientMap, side: THREE.DoubleSide }), FN);
  const flagSpots = [];
  for (let i = 0; i < FN; i++) { const s = spots[Math.floor(Math.random() * N)]; flagSpots.push(s); }
  flags.frustumCulled = false; root.add(flags);
  const fq = new THREE.Quaternion(), fe = new THREE.Euler();
  function waveFlags(t, amp) { flagSpots.forEach((s, i) => { fe.set(0, s[3] + Math.sin(t * 3 + i) * amp, Math.sin(t * 4 + i * 0.7) * amp * 0.4); flags.setMatrixAt(i, m4.compose(V(s[0], s[1], s[2]), fq.setFromEuler(fe), one)); }); flags.instanceMatrix.needsUpdate = true; }
  waveFlags(0, 0.3);

  // ---------------- scoreboard ----------------
  const board = { phase: 'need' };
  const boardTex = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#10142a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1f6fff'; x.fillRect(0, 0, w, 44); x.fillStyle = '#ffd21f'; x.fillRect(w - 120, 0, 120, 44);
    x.font = 'bold 30px Arial'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('INDIA v AUSTRALIA', 14, 23);
    x.fillStyle = '#10142a'; x.fillText('LIVE', w - 100, 23);
    x.fillStyle = '#fff'; x.font = 'bold 44px Arial';
    const win = board.phase === 'won';
    x.fillText(win ? 'IND 255/5 (19.1)' : 'IND 249/5 (19.0)', 14, 84);
    x.font = 'bold 26px Arial'; x.fillStyle = '#9fc4ff'; x.fillText('Target 255', 360, 84);
    x.fillStyle = '#fff'; x.font = '26px Arial';
    x.fillText(`${BATTERS.striker}  ${win ? '62*' : '56*'} (${win ? 35 : 34})`, 14, 132);
    x.fillText(`${BATTERS.other}  27* (15)`, 14, 166);
    x.font = 'bold 40px Arial';
    if (win) { x.fillStyle = '#ff9933'; x.fillText('INDIA WIN!', 14, 222); x.fillStyle = '#7ed957'; x.font = 'bold 28px Arial'; x.fillText('by 5 wickets', 270, 224); }
    else { x.fillStyle = '#ffd21f'; x.fillText('NEED 6 OFF 6', 14, 222); }
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
  screen.position.set(cx, 26, cz - S.b - 10); root.add(screen);
  root.add(box(27, 14, 0.8, 0x23202e, cx, 26, cz - S.b - 10.5, false));
  for (const sx of [-8, 8]) root.add(cyl(0.5, 0.5, 20, 0x9aa3ad, cx + sx, 10, cz - S.b - 10.8, 6, false));
  function setBoard(p) { if (board.phase !== p) { board.phase = p; redraw(boardTex); } }

  // ---------------- the players ----------------
  const zs = cz + 9, zn = cz - 9;   // striker's end and bowler's end
  const striker = cricketer(IND, 0x16357a, { pads: true, bat: true, gloves: true, helmet: 0x0d2a6b, trim: IND2 });
  striker.g.position.set(cx - 0.3, 0, zs); root.add(striker.g);
  const other = cricketer(IND, 0x16357a, { pads: true, bat: true, gloves: true, helmet: 0x0d2a6b, trim: IND2 });
  other.g.position.set(cx + 1.2, 0, zn); root.add(other.g);
  const bowler = cricketer(AUS, AUS2, { cap: AUS2, trim: AUS2 });
  bowler.g.position.set(cx + 0.6, 0, zn - 16); root.add(bowler.g);
  const fixed = new THREE.Group();
  const keeper = cricketer(AUS, AUS2, { pads: true, gloves: true, helmet: AUS2 }); keeper.g.position.set(cx, 0, zs + 3); keeper.body.scale.y = 0.75; fixed.add(keeper.g);
  for (const [x, z] of [[-1.6, 3.5], [-3.2, 3.2], [-22, -4], [24, 2], [-40, -30], [38, -36], [0, -55], [-55, 20], [50, 30]]) { const f = cricketer(AUS, AUS2, { cap: AUS2, trim: AUS2 }); f.g.position.set(cx + x, 0, cz + z); f.g.lookAt(cx, 0, zs); f.g.rotateY(Math.PI); fixed.add(f.g); W.posts.push({ x: cx + x, z: cz + z, r: 0.35, top: 1.8 }); }
  for (const [x, z] of [[0, -11.5], [-18, 9]]) { const u = cricketer(0xffffff, 0x23202e, { cap: 0xffffff, trim: 0x23202e }); u.g.position.set(cx + x, 0, cz + z); u.g.lookAt(cx, 0, zs); u.g.rotateY(Math.PI); fixed.add(u.g); }
  for (const z of [zs, zn]) for (const dx of [-0.12, 0, 0.12]) fixed.add(cyl(0.02, 0.02, 0.72, 0xf2d79b, cx + dx, 0.36, z + (z === zs ? 1.2 : -1.2), 6, false));
  fixed.add(box(3, 0.02, 0.06, 0xffffff, cx, 0.12, zs - 0.1, false)); fixed.add(box(3, 0.02, 0.06, 0xffffff, cx, 0.12, zn + 0.1, false));
  const fixedMesh = bakeColored(fixed); fixedMesh.castShadow = true; root.add(fixedMesh);
  // the boundary rope
  root.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 96).rotateX(Math.PI / 2).scale(70, 8, 58).translate(cx, 0.15, cz), toon(0xff3d7f)));
  // striker and bowler face the right way: forward is -z for the striker (towards the bowler)
  striker.arms.rotation.x = -0.3;   // bat down, ready
  bowler.g.rotation.y = 0 + Math.PI;
  other.g.rotation.y = Math.PI;

  const ballMesh = ball(0.12, 0xd8d8d8, 0, 0, 0, false); ballMesh.visible = false; root.add(ballMesh);

  // ---------------- fireworks ----------------
  const FW = 900, fwPos = new Float32Array(FW * 3), fwCol = new Float32Array(FW * 3), fwVel = new Float32Array(FW * 3), fwLife = new Float32Array(FW);
  const fwGeo = new THREE.BufferGeometry(); fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3)); fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  const fireworks = new THREE.Points(fwGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  fireworks.frustumCulled = false; fireworks.visible = false; root.add(fireworks);
  let fwNext = 0, fwI = 0;
  function burst() {
    const x = cx + rand(-70, 70), y = rand(45, 75), z = cz + rand(-60, 60), col = new THREE.Color(pick([0xff9933, 0xffffff, 0x2ecc40, 0x2ec4ff, 0xff3d7f, 0xffd23f]));
    for (let k = 0; k < 90; k++) {
      const i = fwI++ % FW, th = Math.random() * Math.PI * 2, ph = Math.acos(rand(-1, 1)), sp = rand(10, 18);
      fwPos.set([x, y, z], i * 3); fwVel.set([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp], i * 3); fwCol.set([col.r, col.g, col.b], i * 3); fwLife[i] = rand(1.2, 1.8);
    }
  }
  function updateFireworks(dt, on) {
    if (on && (fwNext -= dt) <= 0) { burst(); fwNext = rand(0.2, 0.45); }
    let alive = 0;
    for (let i = 0; i < FW; i++) {
      if (fwLife[i] <= 0) { fwPos[i * 3 + 1] = -999; continue; }
      fwLife[i] -= dt; alive++;
      fwVel[i * 3 + 1] -= 9 * dt; for (let k = 0; k < 3; k++) { fwVel[i * 3 + k] *= 1 - 0.8 * dt; fwPos[i * 3 + k] += fwVel[i * 3 + k] * dt; }
      const f = Math.max(0, fwLife[i] / 1.6); fwCol[i * 3] *= 0.995; fwCol[i * 3 + 1] *= 0.995; fwCol[i * 3 + 2] *= 0.995; void f;
    }
    fireworks.visible = alive > 0;
    fwGeo.attributes.position.needsUpdate = true; fwGeo.attributes.color.needsUpdate = true;
  }

  // ---------------- the scripted last over ----------------
  const RELEASE = V(cx + 0.5, 2.3, zn - 0.5), BOUNCE = V(cx - 0.1, 0.05, zs - 3.6), CONTACT = V(cx - 0.2, 0.9, zs - 0.6);
  const LAND = V(cx - 0.5 * S.a * 0.97, 12, cz - 0.866 * S.b * 0.97);   // deep in the north-west stands
  const T_RELEASE = 2.1, T_BOUNCE = 2.45, T_CONTACT = 2.62, T_LAND = 6.2, T_END = 11;
  const caption = document.getElementById('caption');
  const match = { active: false, t: 0, cooldown: 0, played: 0, wasInside: false };
  let camPos = V(), camLook = V();
  function setCaption(html) { if (caption.innerHTML !== html) caption.innerHTML = html; }

  match.play = () => {
    match.active = true; match.t = 0; match.chanted = false; setBoard('need'); ballMesh.visible = false;
    caption.hidden = false; uniforms.uJump.value = 0.25;
    camPos.set(cx + 4, 7, zn - 30); camLook.set(cx, 1, zs);
    ui.say(pick(NERVES), V(cx - 60, 10, cz + 20), 'talk'); ui.say(pick(NERVES), V(cx + 50, 10, cz - 40), 'talk');
  };
  function finish() {
    match.active = false; match.cooldown = 45; match.played++; caption.hidden = true; ballMesh.visible = false;
    striker.arms.rotation.set(-0.3, 0, 0); striker.g.position.y = 0; other.arms.rotation.set(0, 0, 0); other.g.position.set(cx + 1.2, 0, zn); bowler.g.position.set(cx + 0.6, 0, zn - 16); bowler.arms.rotation.set(0, 0, 0);
    if (match.onEnd) match.onEnd();
  }
  // returns true while the cinematic owns the camera
  match.update = (dt, player, inp, camera) => {
    uniforms.uTime.value += dt;
    match.cooldown -= dt;
    // ride into the stadium bowl to start it
    const dx = (player.pos.x - cx) / 72, dz = (player.pos.z - cz) / 60, inside = dx * dx + dz * dz < 1;
    if (!match.active && inside && !match.wasInside && match.cooldown <= 0 && player.enabled) match.play();
    match.wasInside = inside;
    updateFireworks(dt, match.active && match.t > T_LAND && match.t < T_END - 1);
    if (!match.active) { uniforms.uJump.value = damp(uniforms.uJump.value, 0.12, 1, dt); waveFlags(uniforms.uTime.value, 0.3); if (match.cooldown < 25) setBoard('need'); return false; }
    if (inp.pressed.jump || inp.pressed.trick || inp.pressed.hit) { finish(); return false; }
    const t = (match.t += dt);
    // bowler run-up and delivery
    const run = clamp(t / T_RELEASE, 0, 1);
    bowler.g.position.z = zn - 16 + run * 15; bowler.body.position.y = Math.abs(Math.sin(t * 9)) * 0.12 * (run < 1 ? 1 : 0);
    bowler.arms.rotation.x = t > T_RELEASE - 0.35 ? clamp((t - (T_RELEASE - 0.35)) / 0.35, 0, 1) * -Math.PI * 1.6 : 0;
    // batter: backlift, then the big swing at contact, then bat raised high
    if (t < T_CONTACT - 0.25) striker.arms.rotation.set(-0.3 - clamp((t - 1.4) / 0.8, 0, 1) * 1.7, 0, 0);
    else if (t < T_CONTACT + 0.25) { const k = (t - (T_CONTACT - 0.25)) / 0.5; striker.arms.rotation.set(-2.0 + k * 4.4, k * 0.6, 0); }
    else if (t > T_LAND) { striker.arms.rotation.set(3.0, 0, 0); striker.g.position.y = Math.abs(Math.sin((t - T_LAND) * 5)) * 0.4; }
    if (t > T_LAND) { other.g.position.z = damp(other.g.position.z, zs - 2, 1.2, dt); other.arms.rotation.x = 3.0; }
    // the ball
    if (t < T_RELEASE) ballMesh.visible = false;
    else if (t < T_BOUNCE) { ballMesh.visible = true; ballMesh.position.lerpVectors(RELEASE, BOUNCE, (t - T_RELEASE) / (T_BOUNCE - T_RELEASE)); }
    else if (t < T_CONTACT) ballMesh.position.lerpVectors(BOUNCE, CONTACT, (t - T_BOUNCE) / (T_CONTACT - T_BOUNCE));
    else if (t < T_LAND) {
      const k = (t - T_CONTACT) / (T_LAND - T_CONTACT);
      ballMesh.position.lerpVectors(CONTACT, LAND, k); ballMesh.position.y = CONTACT.y + (LAND.y - CONTACT.y) * k + Math.sin(k * Math.PI) * 52;
      if (!match.cracked) { match.cracked = true; audio.crack(); ui.impact(true); }
    } else ballMesh.visible = t < T_LAND + 0.5;
    if (t < T_CONTACT) match.cracked = false;
    // crowd and scoreboard
    if (t > T_LAND && !match.chanted) {
      match.chanted = true; setBoard('won'); audio.roar(); uniforms.uJump.value = 1.1;
      ui.combo('SIXER! INDIA WIN!', 600, 6); player.score += 600; ui.setScore(player.score);
      for (let k = 0; k < 6; k++) ui.say(pick(CHANTS), V(LAND.x + rand(-25, 25), LAND.y, LAND.z + rand(-15, 15)), 'hit');
    }
    waveFlags(uniforms.uTime.value, t > T_LAND ? 1.0 : 0.4);
    setCaption(t < T_RELEASE ? '<b>LIVE</b> IND v AUS · Last over · India need <b>6 off 6</b>'
      : t < T_LAND ? `<b>LIVE</b> Here's the delivery... ${t > T_CONTACT ? '<b>and that is HUGE!</b>' : ''}`
      : `<b>INDIA WIN!</b> ${BATTERS.striker} clears the stands for six!`);
    caption.dataset.skip = '1';
    // camera: behind the bowler, then chase the ball, then circle the batter
    let tp, tl;
    if (t < T_CONTACT) { tp = V(cx + 3, 6.5, zn - 28 + run * 6); tl = V(cx, 1.2, zs - 1); }
    else if (t < T_LAND) { const b = ballMesh.position; tp = V(cx + 6, 3 + (b.y - 1) * 0.35, zs + 10); tl = b.clone(); }
    else { const a = (t - T_LAND) * 0.5 + 1.2; tp = V(cx + Math.cos(a) * 9, 3.2, zs + Math.sin(a) * 9); tl = V(cx, 1.6, zs); }
    const rate = t < T_CONTACT + 0.05 ? 3 : t < T_LAND ? 6 : 2;
    camPos.lerp(tp, 1 - Math.exp(-rate * dt)); camLook.lerp(tl, 1 - Math.exp(-(t < T_LAND && t > T_CONTACT ? 14 : 4) * dt));
    camera.position.copy(camPos); camera.lookAt(camLook);
    if (t > T_END) finish();
    return true;
  };
  match.root = root; match.crowdCount = N; match.board = board; match.ball = ballMesh;
  return match;
}

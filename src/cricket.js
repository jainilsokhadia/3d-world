// The stadium's big moment: a packed India vs Australia last over, 6 needed, finished with a huge six.
// Every player is an original character: no real names, faces or team logos.
import * as THREE from 'three';
import { V, rand, pick, clamp, damp, toon, gradientMap, box, cyl, ball, mesh, bakeColored, canvasTex, redraw, INK } from './core.js';

const IND = 0x1f6fff, IND2 = 0xff9933, AUS = 0xffd21f, AUS2 = 0x1f8f4a;
const BATTERS = { striker: 'ARJUN V.', other: 'KABIR S.' };   // made-up names
const CHANTS = ['SIXERRR!', 'INDIA! INDIA!', 'Kya shot hai!', 'Ball stadium ke bahar!', 'Jeet gaye!!', 'Bhai ne finish kiya!', 'Chak de!', 'Dil garden garden!', 'Rula diya yaar', 'Aaj party meri taraf se!'];
// Original lines. The commentator is an original character with a flamboyant, rhyming style.
const COMMENTATOR = 'Bhalla Saab';
const COMMENTARY = {
  idle: [
    'Cricket mein do hi cheezein pakki: chai ki chuski aur chhakke ki dhaski!',
    'Jo dar gaya woh ghar gaya, jo lad gaya woh chhakka jad gaya!',
    'Yeh pitch nahi, yeh toh dulhan ki tarah saji hui hai, guru!',
    'Arre yeh kaun cycle wala pitch pe aa gaya? Ground staff ko bulao, chai thandi ho rahi hai!',
    'Bowler ki halat aisi, jaise bina AC ke May ka mahina!',
    'Match aur mausam, dono garam, aur public ka josh? Ekdum naram nahi, bilkul beshumaar!',
    'Fielding aisi tight, jaise Monday subah ki traffic light!',
  ],
  stunt: ['Kya stunt hai! Isko toh seedha team mein lo, guru!', 'Hawa mein aise ghooma jaise lattu, aur zameen pe aaya bilkul sattu!', 'Yeh banda ground ka Shaktimaan hai, bhaiyon aur behno!'],
  hit: ['Arre arre! Fielder ko hi bowl kar diya!', 'Yeh cricket hai ya kabaddi, guru?', 'Umpire bhi soch raha hai, kaunsa rule lagaun!'],
  over: ['Last over, 6 chahiye. Dil ki dhadkan aur stadium ka shor, dono ek hi taal pe!', 'Ab ya toh chhakka padega, ya toh dil ka daura!'],
  six: ['Ball aisi gayi jaise shaadi mein naagin dance, wapas aane ka koi chance nahi!', 'Yeh shot nahi tha guru, yeh Diwali ka rocket tha!', 'Shot itna lamba, Google Maps ko bhi direction poochni padegi!', 'Gend aasmaan mein aise gayi, jaise sasural mein damaad ka ego!'],
};
const SAY = {
  umpire: {
    hit: ['Ye no ball hai!', 'Free hit milega ab tujhe!', 'Out! Seedha pavilion!', 'Third umpire ko bulao!', 'Abey, main umpire hu, wicket nahi!'],
    cross: ['Kaan ke paas se seeti baja ke chala gaya!', 'Wide! Wide hai yeh!', 'Dead ball, bhai, dead ball!', 'Overthrow ho gaya kya?'],
    near: ['Pitch pe gaadi allowed nahi hai beta', 'Bail mat giraana!', 'Signal dekh, over khatam nahi hua'],
  },
  aus: {
    hit: ['Strewth! That bloody hurt, mate!', 'Oi! You absolute galah!', 'Ref! He ran me over!', 'Bugger off, ya muppet!', 'Mate, this is cricket, not a demolition derby!'],
    cross: ['Oi, watch it, mate!', 'Get off the pitch, ya drongo!', 'Bloody hell, who let him in?', 'Piss off, we are fielding here!', 'Nice wheels, terrible timing, mate'],
    near: ["G'day mate. Lost?", 'Fancy a bowl, mate?', 'Crikey, it is hot out here', 'We will get this last over, no worries'],
  },
  ind: {
    hit: ['Abey, bat se maarunga!', 'Saale, run out karwayega kya?', 'Bhai, helmet pehna hai na tune?', 'Chutiye, match chal raha hai!', 'Coach ko bataunga!'],
    cross: ['Bhai, pitch pe nahi!', 'Arre arre, crease mat kharab kar!', 'Speed dekh iski, bowler se tez!', 'Abey lodu, side se!'],
    near: ['Bas ek chakka aur, phir party!', 'Bhai, chai milegi?', 'Aaj toh jeetenge pakka', 'Bat chahiye? Shadow practice kar le'],
  },
  chase: {
    aus: { angry: ['Come back here, ya mongrel!', 'Oi! I am gonna get you, mate!'], shoved: ['Take that, mate!', 'How do ya like that?'] },
    ind: { angry: ['Ruk saale!', 'Idhar aa bhosdike!', 'Aaj bat se dhoounga!'], shoved: ['Le, kha bouncer!', 'Yeh le yorker!'] },
  },
  indpav: {
    hit: ['Abey, pavilion mein gaadi?!', 'Kit bag pe chadha diya!', 'Coach dekh raha hai, sudhar ja!', 'Gandu, mera pad tod diya!'],
    cross: ['Aaja bhai, chai pi le!', 'Dhoom machale!', 'Selfie lele, ek!', 'Oye hero, pass de!'],
    near: ['Agla number mera hai, pad pehen raha hu', 'Bhai, energy drink?', 'Haath dukh gaye taali bajate bajate', 'Last over hai, sab khade ho jao!'],
  },
  auspav: {
    hit: ['Oi! This is the away dressing room!', 'Watch the kit bags, ya larrikin!'],
    cross: ['Mate, wrong pavilion', 'Cheers for the visit, now rack off'],
    near: ['Tough crowd today, eh?', 'Reckon they will chase it?', 'Pass the sunscreen, mate'],
  },
};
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
// Bakes a cricketer into two meshes, keeping the arms pivot so it can still swing and wave.
function bakePerson(c) {
  c.body.remove(c.arms);
  const bm = bakeColored(c.body); bm.castShadow = true;
  c.body.clear(); c.body.add(bm);
  const am = bakeColored(c.arms); am.castShadow = true;
  c.arms.clear(); c.arms.add(am); c.body.add(c.arms);
  return c;
}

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
  [striker, other, bowler].forEach(bakePerson);
  const speakers = [];
  const speak = (x, y, z, role, c = null, parent = null) => { const sp = { pos: V(x, y, z), role, cd: rand(0, 2), c, parent, state: 'idle', t: 0, fall: 0, vel: V() };
    if (c) { sp.home = c.g.position.clone(); sp.homeRot = c.g.rotation.y; } speakers.push(sp); return sp; };
  speak(cx - 0.3, 0, zs, 'ind', striker, root); speak(cx + 1.2, 0, zn, 'ind', other, root); speak(cx + 0.6, 0, zn - 16, 'aus', bowler, root);
  const fixed = new THREE.Group();
  const keeper = cricketer(AUS, AUS2, { pads: true, gloves: true, helmet: AUS2 }); keeper.g.position.set(cx, 0, zs + 3); keeper.body.scale.y = 0.75; bakePerson(keeper); root.add(keeper.g); speak(cx, 0, zs + 3, 'aus', keeper, root);
  for (const [x, z] of [[-1.6, 3.5], [-3.2, 3.2], [-22, -4], [24, 2], [-40, -30], [38, -36], [0, -55], [-55, 20], [50, 30]]) { const f = cricketer(AUS, AUS2, { cap: AUS2, trim: AUS2 }); f.g.position.set(cx + x, 0, cz + z); f.g.lookAt(cx, 0, zs); f.g.rotateY(Math.PI); bakePerson(f); root.add(f.g); speak(cx + x, 0, cz + z, 'aus', f, root); }
  for (const [x, z] of [[0, -11.5], [-18, 9]]) { const u = cricketer(0xffffff, 0x23202e, { cap: 0xffffff, trim: 0x23202e }); u.g.position.set(cx + x, 0, cz + z); u.g.lookAt(cx, 0, zs); u.g.rotateY(Math.PI); bakePerson(u); root.add(u.g); speak(cx + x, 0, cz + z, 'umpire', u, root); }
  for (const z of [zs, zn]) for (const dx of [-0.12, 0, 0.12]) fixed.add(cyl(0.02, 0.02, 0.72, 0xf2d79b, cx + dx, 0.36, z + (z === zs ? 1.2 : -1.2), 6, false));
  fixed.add(box(3, 0.02, 0.06, 0xffffff, cx, 0.12, zs - 0.1, false)); fixed.add(box(3, 0.02, 0.06, 0xffffff, cx, 0.12, zn + 0.1, false));
  const fixedMesh = bakeColored(fixed); fixedMesh.castShadow = true; root.add(fixedMesh);
  // the boundary rope
  root.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 96).rotateX(Math.PI / 2).scale(70, 8, 58).translate(cx, 0.15, cz), toon(0xff3d7f)));
  // striker and bowler face the right way: forward is -z for the striker (towards the bowler)
  striker.arms.rotation.x = -0.3;   // bat down, ready
  bowler.g.rotation.y = 0 + Math.PI;
  other.g.rotation.y = Math.PI;

  // ---------------- pavilions: India's packed and busy, Australia's nearly empty ----------------
  const pavPeople = [];
  function pavilion(px, pz, rotY, kit, kit2, roofColor, acts, role) {
    const g = new THREE.Group(); g.position.set(px, 0, pz); g.rotation.y = rotY; root.add(g);
    const st = new THREE.Group();
    st.add(box(10, 0.6, 16, 0xe8dcc6, 0, 0.3, 0));                       // floor
    st.add(box(0.6, 6, 16, 0xfff6e6, 4.7, 3, 0));                        // back wall
    for (const z of [-7.7, 7.7]) st.add(box(10, 6, 0.4, 0xfff6e6, 0, 3, z));
    st.add(box(11, 0.4, 17, roofColor, -0.3, 6.2, 0));                   // roof
    for (const z of [-7.5, -2.5, 2.5, 7.5]) st.add(cyl(0.12, 0.12, 5.6, 0x9aa3ad, -4.7, 3.3, z, 6, false));
    for (const [x, h] of [[2.8, 1.2], [0.8, 0.85]]) st.add(box(1.0, h, 14, 0x8a90a6, x, 0.6 + h / 2, 0));   // tiered benches
    st.add(box(0.2, 0.9, 16, kit, -4.9, 1.05, 0));                       // front rail in team colour
    st.add(box(0.1, 1.2, 6, 0xffffff, 4.35, 4.2, 0, false));             // name board
    const m = bakeColored(st); m.castShadow = true; m.receiveShadow = true; g.add(m);
    g.updateMatrixWorld(true);
    const toW = (x, y, z) => V(x, y, z).applyMatrix4(g.matrixWorld);
    // collision: the floor is a step up, walls block
    const c0 = toW(0, 0, 0); W.boxes.push({ cx: c0.x, cz: c0.z, ux: Math.cos(rotY), uz: -Math.sin(rotY), hu: 5, hv: 8, top: 0.6 });
    const bw = toW(4.7, 0, 0); W.posts.push({ x: bw.x, z: bw.z, r: 0.5, top: 6 });
    for (const z of [-7.5, -2.5, 2.5, 7.5]) { const pp = toW(-4.7, 0, z); W.posts.push({ x: pp.x, z: pp.z, r: 0.3, top: 6 }); }
    acts.forEach(([act, x, z], i) => {
      const seat = act === 'sit';
      const c = bakePerson(cricketer(kit, kit2, { pads: act === 'padup' || act === 'shadow' || i % 4 === 0, bat: act === 'shadow', helmet: act === 'shadow' ? 0x0d2a6b : null, trim: kit2 }));
      const y = seat ? (x > 2 ? 1.8 : 1.45) - 0.9 : 0.6;
      c.g.position.set(x, y, z); c.g.rotation.y = Math.PI / 2 + rand(-0.4, 0.4); g.add(c.g);
      c.act = act; c.ph = rand(0, 6); c.base = c.g.rotation.y; pavPeople.push(c);
      const w = toW(x, y, z); c.sp = speak(w.x, w.y, w.z, role, c, g);
    });
  }
  const indActs = [], ausActs = [];
  const IND_KINDS = ['cheer', 'cheer', 'chat', 'sit', 'sit', 'stretch', 'padup', 'shadow', 'chat', 'sit', 'cheer', 'stretch'];
  for (let i = 0; i < 22; i++) { const k = IND_KINDS[i % IND_KINDS.length]; indActs.push([k, k === 'sit' ? pick([0.8, 2.8]) : rand(-3.8, -0.6), -6.5 + (i / 21) * 13 + rand(-0.3, 0.3)]); }
  for (const [k, z] of [['sit', -3], ['chat', 2], ['sit', 4.5], ['stretch', -5.5], ['padup', 0.5]]) ausActs.push([k, k === 'sit' ? 0.8 : -2, z]);
  pavilion(cx + S.a * 0.73, cz + 6, 0, IND, 0x16357a, 0x1f6fff, indActs, 'indpav');     // India on the east side, facing the pitch
  pavilion(cx - S.a * 0.73, cz - 6, Math.PI, AUS, AUS2, 0xffd21f, ausActs, 'auspav');               // Australia on the west side
  function animatePavilions(t, party) {
    for (const c of pavPeople) {
      if (c.sp && c.sp.state !== 'idle') continue;
      const a = party && c.act !== 'sit' ? 'cheer' : c.act, ph = t + c.ph;
      c.body.rotation.set(0, 0, 0); c.body.position.y = 0;
      if (a === 'cheer') { c.body.position.y = Math.abs(Math.sin(ph * 6)) * (party ? 0.45 : 0.25); c.arms.rotation.set(2.6 + Math.sin(ph * 8) * 0.4, 0, 0); }
      else if (a === 'chat') { c.g.rotation.y = c.base + Math.sin(ph * 0.8) * 0.5; c.arms.rotation.set(0.3 + Math.max(0, Math.sin(ph * 3)) * 0.6, 0, 0); }
      else if (a === 'stretch') { c.arms.rotation.set(Math.PI, 0, 0); c.body.rotation.z = Math.sin(ph * 1.2) * 0.35; }
      else if (a === 'padup') { c.body.rotation.x = 0.5 + Math.sin(ph * 2) * 0.15; c.arms.rotation.set(-0.9, 0, 0); }
      else if (a === 'shadow') { c.arms.rotation.set(Math.sin(ph * 2.2) * 2.0, 0, 0); }
      else { c.arms.rotation.set(party ? 2.4 : 0.6, 0, 0); if (party) c.body.position.y = Math.abs(Math.sin(ph * 5)) * 0.15; }
    }
  }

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
    resetFigures();
    match.active = true; match.t = 0; match.chanted = false; setBoard('need'); ballMesh.visible = false;
    caption.hidden = false; caption.classList.add('cine'); caption.classList.remove('comm'); uniforms.uJump.value = 0.25;
    match.overLine = pick(COMMENTARY.over); match.sixLine = pick(COMMENTARY.six);
    camPos.set(cx + 4, 7, zn - 30); camLook.set(cx, 1, zs);
    ui.say(pick(NERVES), V(cx - 60, 10, cz + 20), 'talk'); ui.say(pick(NERVES), V(cx + 50, 10, cz - 40), 'talk');
  };
  function finish() {
    match.active = false; match.cooldown = 45; match.played++; caption.hidden = true; caption.classList.remove('cine'); commT = 6; ballMesh.visible = false;
    striker.arms.rotation.set(-0.3, 0, 0); striker.g.position.y = 0; other.arms.rotation.set(0, 0, 0); other.g.position.set(cx + 1.2, 0, zn); bowler.g.position.set(cx + 0.6, 0, zn - 16); bowler.arms.rotation.set(0, 0, 0);
    if (match.onEnd) match.onEnd();
  }
  let commT = 3, commShow = 0;
  function commentate(text) {
    caption.classList.add('comm'); caption.classList.remove('cine'); caption.hidden = false;
    caption.innerHTML = `<b>🎙 ${COMMENTATOR}:</b> ${text}`; commShow = 5; commT = rand(12, 18);
  }
  const toneOf = (role, kind) => role === 'umpire' ? 'umpire' : (role === 'aus' || role === 'auspav') ? 'aus' : kind === 'near' ? 'polite' : kind === 'cross' ? 'sarcastic' : 'rude';
  // Same mechanics as the street crowd: bump or punch them and they go flying, get up, and may chase you.
  const tmpV = V(), wq = new THREE.Quaternion();
  function knock(sp, dir, power) {
    if (!sp.c || sp.state === 'down' || sp.state === 'getup') return false;
    const rot = sp.parent === root ? 0 : sp.parent.rotation.y;
    tmpV.copy(dir).applyAxisAngle(V(0, 1, 0), -rot);
    sp.state = 'down'; sp.t = 0; sp.vel.set(tmpV.x * power, 2.5 + power * 0.35, tmpV.z * power);
    sp.c.g.rotation.y = Math.atan2(-tmpV.x, -tmpV.z) + Math.PI;
    ui.say(pick(SAY[sp.role].hit), sp.pos, sp.role === 'umpire' ? 'hit' : 'rude', toneOf(sp.role, 'hit'));
    if (Math.random() < 0.35) commentate(pick(COMMENTARY.hit));
    return true;
  }
  const targets = speakers.filter((sp) => sp.c).map((sp) => ({ pos: sp.pos, get down() { return sp.state === 'down' || sp.state === 'getup'; }, knock: (dir, power) => knock(sp, dir, power) }));
  function stepFigure(sp, dt, player) {
    const g = sp.c.g; sp.t += dt;
    if (sp.state === 'down') {
      sp.vel.y -= 20 * dt; g.position.x += sp.vel.x * dt; g.position.z += sp.vel.z * dt; g.position.y += sp.vel.y * dt;
      if (g.position.y <= sp.home.y) { g.position.y = sp.home.y; sp.vel.y = Math.abs(sp.vel.y) > 3 ? -sp.vel.y * 0.3 : 0; sp.vel.x *= Math.exp(-5 * dt); sp.vel.z *= Math.exp(-5 * dt); }
      sp.fall = damp(sp.fall, 1, 7, dt);
      if (sp.t > 2.6) { sp.state = 'getup'; sp.t = 0; }
    } else if (sp.state === 'getup') {
      sp.fall = damp(sp.fall, 0, 5, dt); g.position.y = damp(g.position.y, sp.home.y, 5, dt);
      if (sp.t > 0.8) {
        sp.fall = 0; sp.t = 0;
        const ch = SAY.chase[sp.role];
        if (ch && sp.parent === root && Math.random() < 0.45) { sp.state = 'angry'; ui.say(pick(ch.angry), sp.pos, 'rude', toneOf(sp.role, 'hit')); } else sp.state = 'return';
      }
    } else if (sp.state === 'angry') {
      const dx = player.pos.x - sp.pos.x, dz = player.pos.z - sp.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { g.position.x += dx / d * 3.6 * dt; g.position.z += dz / d * 3.6 * dt; g.rotation.y = Math.atan2(-dx, -dz); }
      sp.c.body.position.y = Math.abs(Math.sin(sp.t * 12)) * 0.12; sp.c.arms.rotation.x = 1.4;
      if (d < player.radius + 0.9 && !player.crashed) { player.onShoved(); ui.say(pick(SAY.chase[sp.role].shoved), sp.pos, 'rude', toneOf(sp.role, 'hit')); sp.state = 'return'; sp.t = 0; }
      if (sp.t > 7) { sp.state = 'return'; sp.t = 0; }
    } else if (sp.state === 'return') {
      const dx = sp.home.x - g.position.x, dz = sp.home.z - g.position.z, d = Math.hypot(dx, dz);
      sp.c.arms.rotation.x = 0;
      if (d < 0.15 || sp.t > 20) { g.position.copy(sp.home); g.rotation.y = sp.homeRot; sp.c.body.position.y = 0; sp.state = 'idle'; }
      else { g.position.x += dx / d * Math.min(d, 2.2 * dt); g.position.z += dz / d * Math.min(d, 2.2 * dt); g.rotation.y = Math.atan2(-dx, -dz); sp.c.body.position.y = Math.abs(Math.sin(sp.t * 9)) * 0.08; }
    }
    sp.c.body.rotation.x = sp.state === 'down' || sp.state === 'getup' ? -sp.fall * Math.PI / 2 : (sp.state === 'idle' ? sp.c.body.rotation.x : 0);
    if (sp.state === 'down' || sp.state === 'getup') sp.c.body.position.y = 0.15 * sp.fall;
    // keep the speaking point in world space
    if (sp.parent === root) sp.pos.copy(g.position); else sp.pos.copy(g.position).applyMatrix4(sp.parent.matrixWorld);
  }
  function resetFigures() {
    for (const sp of speakers) if (sp.c && sp.state !== 'idle') { sp.state = 'idle'; sp.fall = 0; sp.c.g.position.copy(sp.home); sp.c.g.rotation.y = sp.homeRot; sp.c.body.rotation.set(0, 0, 0); sp.c.body.position.y = 0; if (sp.parent === root) sp.pos.copy(sp.home); }
  }
  function reactions(dt, player) {
    const spd = Math.abs(player.speed);
    for (const sp of speakers) {
      if (sp.c && sp.state !== 'idle') stepFigure(sp, dt, player);
      sp.cd -= dt;
      const d = Math.hypot(player.pos.x - sp.pos.x, player.pos.z - sp.pos.z);
      if (d > 7 || Math.abs(player.pos.y - sp.pos.y) > 2.5) continue;
      // riding into them: they go flying, just like people on the street
      if (sp.c && sp.state === 'idle' && d < player.radius + 0.6 && spd > 2.5 && !player.crashed) {
        tmpV.set(player.dir.x, 0, player.dir.z).multiplyScalar(Math.sign(player.speed) || 1);
        if (knock(sp, tmpV, spd * 0.55 + 2)) { ui.impact(false); audio.thud(); player.onHitPed(sp); sp.cd = 4; }
        continue;
      }
      if (sp.cd > 0 || sp.state !== 'idle') continue;
      const lines = SAY[sp.role];
      if (d < 5 && spd > 9) { ui.say(pick(lines.cross), sp.pos, 'talk', toneOf(sp.role, 'cross')); sp.cd = 6; }
      else if (d < 3.5 && spd < 3) { ui.say(pick(lines.near), sp.pos, 'talk', toneOf(sp.role, 'near')); sp.cd = 10; }
    }
  }
  // returns true while the cinematic owns the camera
  match.update = (dt, player, inp, camera) => {
    match.near = false;
    uniforms.uTime.value += dt;
    match.cooldown -= dt;
    // ride into the stadium bowl to start it
    const dx = (player.pos.x - cx) / 72, dz = (player.pos.z - cz) / 60, inside = dx * dx + dz * dz < 1 && player.grounded && player.pos.y < 8;   // on the ground in any ride, or once a plane has landed; never while flying over
    if (!match.active && inside && !match.wasInside && match.cooldown <= 0 && player.enabled) match.play();
    match.wasInside = inside;
    updateFireworks(dt, match.active && match.t > T_LAND && match.t < T_END - 1);
    animatePavilions(uniforms.uTime.value, match.active && match.t > T_LAND);
    if (!match.active) {
      uniforms.uJump.value = damp(uniforms.uJump.value, 0.12, 1, dt); waveFlags(uniforms.uTime.value, 0.3); if (match.cooldown < 25) setBoard('need');
      reactions(dt, player);
      // the commentator chips in while you ride around inside the stadium
      commT -= dt; commShow -= dt;
      const near = Math.hypot((player.pos.x - cx) / 110, (player.pos.z - cz) / 90) < 1 && player.pos.y < 30; match.near = near && player.grounded;
      if (near && player.enabled) {
        if (player.chain.length >= 2 && commT < 8) commentate(pick(COMMENTARY.stunt));
        else if (commT <= 0) commentate(pick(COMMENTARY.idle));
      }
      if (commShow <= 0 && !caption.hidden && caption.classList.contains('comm')) caption.hidden = true;
      return false;
    }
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
    setCaption(t < T_RELEASE ? `<b>LIVE</b> IND v AUS · India need <b>6 off 6</b><br>🎙 ${COMMENTATOR}: ${match.overLine}`
      : t < T_LAND ? `<b>LIVE</b> Here's the delivery... ${t > T_CONTACT ? '<b>and that is HUGE!</b>' : ''}`
      : `<b>INDIA WIN!</b> ${BATTERS.striker} clears the stands for six!<br>🎙 ${COMMENTATOR}: ${match.sixLine}`);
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
  match.root = root; match.targets = targets; match.speakers = speakers; match.pavPeople = pavPeople; match.crowdCount = N; match.board = board; match.ball = ballMesh;
  return match;
}

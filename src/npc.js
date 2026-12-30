// People, traffic and animals, plus what they shout. Rude lines are comic gaali, never aimed at any group.
import * as THREE from 'three';
import { V, rand, pick, clamp, damp, angleDiff, toon, gradientMap, outlineThin, outlineMid, vcMat, mesh, box, cyl, ball, bakeColored, bakeWhole, INK } from './core.js';
import { buildVehicle, driverBust, unitWheel, TRAFFIC_TYPES, TRAFFIC_WEIGHTS } from './vehicles.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { faceGeometry, npcFaceAtlas, clothPatternAtlas, NPC_FACE_COUNT, NPC_FACE_FEMININE, CLOTH } from './faces.js';

export const LINES = {
  near: ['Kya scene hai bhai?', 'Selfie le lu?', 'Bhai helmet pehen le!', 'Arre waah, mast ride!', 'Chai piyega?', 'Jugaad first class!', 'Bhai, lift dega?', 'Moye moye...', 'Kitne ka liya?', 'Ek number bhai!', 'Dhyan se chalana beta', 'Reel bana raha hai kya?'],
  cut: ['Abey andha hai kya!', 'Oye! Dekh ke chala!', 'Saale, maarega kya?', 'Kamine, dheere chala!', 'Abe gadhe!', 'Ullu ke patthe!', 'Bewakoof kahin ka!', 'Teri toh...!', 'Abey chal hatt!', 'Nalayak!', 'Pagal hai kya?!', 'Chomu kahin ka!'],
  hit: ['Aaaah meri kamar!', 'Teri toh!', 'Police bulaunga!', 'Nuksaan ke paise de!', 'Mummyyy!', 'Saale, ruk tu!', 'Kya bakwaas hai!', 'Oye hoye, gir gaya!'],
  angry: ['Ruk saale!', 'Idhar aa tu!', 'Aaj nahi chhodunga!'],
  flee: ['Bhaago!', 'Bachaooo!', 'Yeh pagal hai!'],
  horn: ['Haan haan, ja raha hu!', 'Kaan phod dega kya!', 'Horn kam baja!', 'Abey dheere!'],
  traffic: ['Peeeep! Abey hatt!', 'Line mein chal!', 'Andha hai kya?', 'Saala, gaadi thok di!', 'Bhai dhyan se!', 'Kya kar raha hai be!', 'Side de na!'],
  shoved: ['Le, kha dhakka!', 'Ab bata!', 'Seedha ho ja!'],
};
// Strong gaali (on by default, can be turned off in Settings). Comic swearing at the rider only, never at any group.
export const STRONG = {
  cut: ['Abey bhosdike, dekh ke chala!', 'Chutiye, andha hai kya?', 'Chaman chutiye!', 'Lodu kahin ka!', 'Gandu, dheere chala!', 'Aand ke andhe!', 'Andhe lode!', 'Abey chutiye, maarega kya?', 'Bhosdike, cycle chalana seekh!', 'Oye gandu, side se!'],
  hit: ['Bhosdike, ruk tu!', 'Chutiye, gira diya!', 'Gandu, police bulaunga!', 'Abey lodu, dikhta nahi?', 'Saala chaman chutiya!', 'Andhe lode, meri kamar!'],
  angry: ['Ruk bhosdike!', 'Idhar aa chutiye!', 'Aaj nahi chhodunga, gandu!'],
  shoved: ['Le bhosdike, kha dhakka!', 'Ab bata chutiye!'],
  traffic: ['Abey lodu, side de!', 'Gandu, line mein chal!', 'Chutiya hai kya?', 'Bhosdike, gaadi thok di!', 'Aand ke andhe, horn sun!'],
  horn: ['Abey gandu, horn kam baja!', 'Kaan phod dega kya, chutiye!'],
};
// Not everyone swears: each person and driver has a mood. Polite and sarcastic people never use gaali.
export const POLITE = {
  near: ['Namaste bhaiya!', 'Mast ride hai!', 'Dhyan se chalana beta', 'Chai piyega?', 'Arre waah, kya baat!', 'Ek number bhai!'],
  cut: ['Arre bhaiya, dheere!', 'Sambhal ke beta!', 'Oh ho, careful!', 'Bhai sahab, aaram se!', 'Arre arre arre!'],
  hit: ['Arre! Aaram se bhai...', 'Ouch! Sorry toh bol!', 'Bhaiya, dhyan se!', 'Meri kamar...', 'Oye hoye, gir gaya!'],
  traffic: ['Bhai, side please', 'Dhyan se bhaiya!', 'Aaram se, sab pahunchenge'],
  horn: ['Haan haan, ja raha hu!', 'Ok ok, hat gaya!'],
};
export const SARCASTIC = {
  near: ['Naya stunt? Insta pe daal!', 'Helmet ghar pe bhool gaya?', 'Kitne likes aaye?', 'Hero ban raha hai', 'Moye moye...', 'Reel bana raha hai kya?'],
  cut: ['Wah, Formula 1 aa gaya!', 'Haan haan, tera hi road hai', 'Itni jaldi? Shaadi hai kya?', 'Bhai, plane pakadna hai kya?', 'Le, ek aur hero', 'Speed dekh, rocket ka chacha'],
  hit: ['Thank you, bahut accha laga', 'Wah, kya swagat hai!', 'Agli baar ambulance bhi lana', 'Insurance hai na tera?', 'Bas yahi baaki tha'],
  angry: ['Ruk, hero ruk!', 'Kahan bhaag raha hai superstar?'],
  shoved: ['Le, ab bana reel!', 'Ab bata hero!'],
  traffic: ['Licence mele mein jeeta kya?', 'Wah, kya driving hai!', 'Road tere baap ka hai kya?', 'GPS bhi sharma jaaye'],
  horn: ['Kaan phod dega kya!', 'Horn ka EMI bhar raha hai kya?'],
};
export const lang = { strong: true };
export const pickMood = () => { const r = Math.random(); return r < 0.4 ? 'polite' : r < 0.72 ? 'sarcastic' : 'rude'; };
export const line = (kind, mood = 'rude') => {
  const pool = mood === 'polite' ? POLITE : mood === 'sarcastic' ? SARCASTIC : null;
  if (pool) return pick(pool[kind] || LINES[kind]);
  return lang.strong && STRONG[kind] && Math.random() < 0.7 ? pick(STRONG[kind]) : pick(LINES[kind]);
};

// ---------------- crowd: fully instanced ----------------
export function createCrowd(scene, W, count, say) {
  // rounder, more natural people: tapered torso with shoulders, a soft face, spiky hair, shoes and hands
  const merge = (...g) => mergeGeometries(g, false);
  const cone = (r, h, x, y, z, rx, rz) => new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z);
  const PG = {
    body: merge(new THREE.CylinderGeometry(0.22, 0.17, 0.56, 12).scale(1, 1, 0.62), new THREE.SphereGeometry(0.22, 12, 5).scale(1, 0.32, 0.62).translate(0, 0.27, 0)),
    head: merge(new THREE.SphereGeometry(0.16, 14, 10).scale(0.95, 1.04, 1), new THREE.SphereGeometry(0.115, 10, 7).scale(1, 0.85, 1).translate(0, -0.06, 0.035),
      new THREE.SphereGeometry(0.036, 6, 4).scale(0.5, 1, 0.8).translate(-0.152, -0.005, 0), new THREE.SphereGeometry(0.036, 6, 4).scale(0.5, 1, 0.8).translate(0.152, -0.005, 0),
      new THREE.SphereGeometry(0.02, 6, 4).translate(0, -0.025, 0.158)),
    hair: merge(new THREE.SphereGeometry(0.175, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.SphereGeometry(0.16, 10, 6).scale(1, 0.85, 0.8).translate(0, -0.05, -0.05),
      cone(0.05, 0.12, -0.06, 0.1, 0.1, 1.1, 0.3), cone(0.05, 0.13, 0, 0.12, 0.1, 1.0, 0), cone(0.05, 0.12, 0.06, 0.1, 0.1, 1.1, -0.3)),
    leg: new THREE.CylinderGeometry(0.085, 0.065, 0.82, 8).translate(0, -0.41, 0),
    shoe: merge(new THREE.CapsuleGeometry(0.06, 0.12, 3, 7).rotateX(Math.PI / 2).scale(1, 0.75, 1).translate(0, -0.84, 0.05), new THREE.BoxGeometry(0.13, 0.03, 0.25).translate(0, -0.885, 0.05)),
    arm: merge(new THREE.CylinderGeometry(0.06, 0.048, 0.56, 8).translate(0, -0.28, 0), new THREE.SphereGeometry(0.065, 8, 5).scale(1, 0.8, 1)),
    hand: new THREE.SphereGeometry(0.055, 7, 5).scale(0.85, 1.15, 0.75).translate(0, -0.6, 0),
    eye: new THREE.SphereGeometry(0.03, 8, 6), shadow: new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2),
  };
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap });
  const IM = (geo, m, n, share) => { const x = new THREE.InstancedMesh(geo, m, n); x.frustumCulled = false; if (share) x.instanceMatrix = share.instanceMatrix; else x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; };
  const I = {};
  for (const [k, mult] of [['body', 1], ['head', 1], ['hair', 1], ['leg', 2], ['arm', 2]]) { I[k] = IM(PG[k], mat, count * mult); I[k].castShadow = true; IM(PG[k], outlineThin, count * mult, I[k]).userData.crowdInk = mult; }
  I.eye = IM(PG.eye, toon(INK), count * 2); I.eye.visible = false;   // eyes are painted on the face now
  // painted faces: one decal per head, sharing the head's matrix; each picks a face from the atlas
  const faceGeo = faceGeometry({ skull: [0.152, 0.1664, 0.16], chin: { c: [0, -0.06, 0.035], r: [0.115, 0.0978, 0.115] }, front: 1, x0: -0.14, x1: 0.14, y0: -0.18, y1: 0.12 }, 14);
  const faceIdx = new Float32Array(count); faceGeo.setAttribute('aFace', new THREE.InstancedBufferAttribute(faceIdx, 1));
  const faceMat = new THREE.MeshToonMaterial({ map: npcFaceAtlas(), gradientMap, alphaTest: 0.45 });
  faceMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFace;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vMapUv + vec2(mod(aFace, 4.0), 3.0 - floor(aFace / 4.0))) * 0.25;'); };
  I.face = IM(faceGeo, faceMat, count, I.head);
  // clothes with patterns: stripes, checks, kurtas, prints, saree borders; tinted by each person's colour
  const patShader = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPat; varying vec2 vPatOff;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPatOff = vec2(mod(aPat, 4.0), 3.0 - floor(aPat / 4.0));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPatOff;').replace('#include <map_fragment>', 'vec2 pUv = vec2(clamp(fract(vMapUv.x + 0.5), 0.02, 0.98), clamp(vMapUv.y, 0.02, 0.98)); diffuseColor *= texture2D(map, (pUv + vPatOff) * 0.25);');
  };
  const clothMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap, map: clothPatternAtlas() }); clothMat.onBeforeCompile = patShader;
  const bodyPat = new Float32Array(count); PG.body.setAttribute('aPat', new THREE.InstancedBufferAttribute(bodyPat, 1));
  I.body.material = clothMat;
  // extras only some people wear: a saree, skirt or lungi; long hair with a plait; a turban. Each has its own short list.
  const skirtGeo = new THREE.CylinderGeometry(0.2, 0.34, 0.86, 14, 1, true).translate(0, -0.43, 0);
  const longGeo = mergeGeometries([new THREE.SphereGeometry(0.17, 12, 8).scale(1.02, 1.3, 0.72).translate(0, -0.1, -0.08), new THREE.CapsuleGeometry(0.045, 0.34, 3, 8).translate(0, -0.42, -0.13)], false);
  const turbanGeo = mergeGeometries([new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1.05, 0.95, 1.12).translate(0, 0.02, -0.01), new THREE.TorusGeometry(0.16, 0.04, 6, 16).rotateX(Math.PI / 2).translate(0, 0.03, 0)], false);
  const extras = { skirt: [], long: [], turban: [] };
  I.shoe = IM(PG.shoe, mat, count * 2, I.leg); I.shoe.userData.crowdInk = 2; I.shoe.userData.partOf = true;
  I.hand = IM(PG.hand, mat, count * 2, I.arm); I.hand.userData.crowdInk = 2; I.hand.userData.partOf = true;
  const SHOES = [0xffffff, 0x23202e, 0x6b4a36, 0xff4f6d, 0x2ec4ff, 0xd9a85c];
  const SAREES = [0xe0245e, 0x2a6fd1, 0x7ed957, 0xffb627, 0x9b5de5, 0x16a085, 0xff7a3d, 0xc0392b];
  const TURBANS = [0xff9933, 0xffffff, 0xd9332b, 0x1f3a7a, 0xffd23f, 0xff5fa2];
  const BODIES = [[1, 1, 45], [1.04, 0.86, 18], [0.98, 1.28, 18], [1.1, 1, 8], [0.9, 1.04, 6], [0.72, 0.92, 7]];   // height, girth, weight; the last is a child
  const pickBody = () => { let r = Math.random() * 102; for (const b of BODIES) { r -= b[2]; if (r <= 0) return b; } return BODIES[0]; };
  const shadows = IM(PG.shadow, new THREE.MeshBasicMaterial({ color: 0x2a2150, transparent: true, opacity: 0.3, depthWrite: false }), count);
  const SKINS = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xa5714a];
  const HAIRS = [0x1a1626, 0x2a2238, 0x3b2a20, 0x1a1626, 0x5c3a21, 0xf2f2f7, 0xff7eb6];
  const SHIRTS = [0xff5fa2, 0x2ec4ff, 0xffd23f, 0x7ed957, 0x9b5de5, 0xff8a5c, 0xffffff, 0xff9933, 0x40c4b0, 0xc0392b, 0xfff3e0];
  const PANTS = [0x3b2f7a, 0x2a2540, 0x4a6fa5, 0x6b4a36, 0xfff3e0, 0x1f4e5f];
  const weighted = []; W.loops.forEach((l) => { for (let i = 0; i < l.w; i++) weighted.push(l); });
  const peds = [], c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const g = new THREE.Object3D(); g.rotation.order = 'YXZ';
    const a = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); g.add(o); return o; };
    const p = { g, body: a(0, 1.2, 0), head: a(0, 1.68, 0), hair: a(0, 1.71, -0.02), eyeL: a(-0.06, 1.69, 0.145), eyeR: a(0.06, 1.69, 0.145), legL: a(-0.12, 0.9, 0), legR: a(0.12, 0.9, 0), armL: a(-0.31, 1.46, 0), armR: a(0.31, 1.46, 0) };
    p.hair.rotation.x = -0.25; p.eyeL.scale.set(1, 1.5, 0.6); p.eyeR.scale.set(1, 1.5, 0.6);
    // who they are: body, face, hair and clothes
    const [bh, bg] = pickBody(), kid = bh < 0.8, fem = Math.random() < 0.45;
    g.scale.setScalar(bh); p.body.scale.set(bg, 1, bg * 0.95); p.armL.position.x = -0.31 * bg; p.armR.position.x = 0.31 * bg;
    if (kid) { p.head.scale.setScalar(1.15); p.hair.scale.setScalar(1.15); }
    const masc = [...Array(NPC_FACE_COUNT).keys()].filter((k) => !NPC_FACE_FEMININE.includes(k) && (!kid || ![2, 6, 7, 10, 12, 15].includes(k)));
    const face = fem ? pick(NPC_FACE_FEMININE.filter((k) => !kid || k !== 13)) : pick(masc); faceIdx[i] = face;
    const old = face === 7 || face === 10 || face === 13;
    let shirt = pick(SHIRTS), pants = pick(PANTS), pat = pick([CLOTH.plain, CLOTH.stripes, CLOTH.checks, CLOTH.pin, CLOTH.kurta, CLOTH.polo, CLOTH.tee, CLOTH.dots]);
    p.skirt = null;
    if (fem) {
      const r = Math.random();
      if (r < 0.45 && !kid) { shirt = pick(SAREES); pat = CLOTH.plain; p.skirt = { col: shirt, pat: CLOTH.saree, len: 1 }; }          // saree
      else if (r < 0.7) { pat = CLOTH.kurta; pants = pick([0xfff3e0, 0xffffff, 0xf4d6e8, 0x2a2540]); }                                  // salwar kurta
      else if (r < 0.85) p.skirt = { col: pick(SHIRTS), pat: pick([CLOTH.skirt, CLOTH.floral]), len: 0.75 };                            // skirt
      if (Math.random() < 0.85) extras.long.push(i);
    } else if (!kid && Math.random() < 0.1) p.skirt = { col: pick([0xffffff, 0x2a6fd1, 0x7ed957, 0xc0392b]), pat: CLOTH.lungi, len: 0.62 };   // lungi
    if (!fem && !kid && Math.random() < 0.1) { extras.turban.push(i); p.turban = pick(TURBANS); p.hair.scale.setScalar(0.0001); }
    if (p.skirt) { p.skirtO = a(0, 0.98, 0); p.skirtO.scale.set(bg, p.skirt.len, bg * 0.95); extras.skirt.push(i); }
    bodyPat[i] = pat; p.shirt = shirt; p.old = old;
    I.body.setColorAt(i, c.setHex(shirt)); const skin = pick(SKINS); if (p.skirt) pants = p.skirt.pat === CLOTH.lungi ? skin : p.skirt.col; I.head.setColorAt(i, c.setHex(skin)); I.hair.setColorAt(i, c.setHex(old ? 0xd9d9e2 : pick(HAIRS))); p.hairCol = c.getHex();
    I.leg.setColorAt(i * 2, c.setHex(pants)); I.leg.setColorAt(i * 2 + 1, c);
    I.shoe.setColorAt(i * 2, c.setHex(pick(SHOES))); I.shoe.setColorAt(i * 2 + 1, c); I.head.getColorAt(i, c); I.hand.setColorAt(i * 2, c); I.hand.setColorAt(i * 2 + 1, c); I.arm.setColorAt(i * 2, c.setHex(shirt)); I.arm.setColorAt(i * 2 + 1, c);
    const loop = pick(weighted), edge = Math.floor(Math.random() * 4), dir = Math.random() < 0.5 ? 1 : -1;
    const A = loop.corners[edge], B = loop.corners[(edge + 1) % 4];
    Object.assign(p, { corners: loop.corners, dir, target: dir > 0 ? (edge + 1) % 4 : edge, pos: A.clone().lerp(B, Math.random()), vel: V(), state: 'walk', t: 0, phase: rand(0, 6), speed: rand(1.0, 1.6), fall: 0, talk: rand(0, 5), mood: pickMood() });
    peds.push(p);
  }
  for (const k of ['body', 'head', 'hair', 'leg', 'arm', 'shoe', 'hand']) I[k].instanceColor.needsUpdate = true;
  // the extras: their own instanced meshes, one slot per wearer
  const xpat = new Float32Array(Math.max(1, extras.skirt.length)); skirtGeo.setAttribute('aPat', new THREE.InstancedBufferAttribute(xpat, 1));
  const skirtMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap, map: clothPatternAtlas(), side: THREE.DoubleSide }); skirtMat.onBeforeCompile = patShader;
  I.skirt = IM(skirtGeo, skirtMat, Math.max(1, extras.skirt.length)); I.skirt.castShadow = true;
  extras.skirt.forEach((pi, k) => { xpat[k] = peds[pi].skirt.pat; I.skirt.setColorAt(k, c.setHex(peds[pi].skirt.col)); });
  I.long = IM(longGeo, mat, Math.max(1, extras.long.length)); IM(longGeo, outlineThin, Math.max(1, extras.long.length), I.long);
  extras.long.forEach((pi, k) => I.long.setColorAt(k, c.setHex(peds[pi].hairCol)));
  I.turban = IM(turbanGeo, mat, Math.max(1, extras.turban.length)); IM(turbanGeo, outlineThin, Math.max(1, extras.turban.length), I.turban);
  extras.turban.forEach((pi, k) => I.turban.setColorAt(k, c.setHex(peds[pi].turban)));
  for (const k of ['skirt', 'long', 'turban']) { if (I[k].instanceColor) I[k].instanceColor.needsUpdate = true; if (!extras[k].length) I[k].count = 0; }
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const drawExtras = () => {
    extras.skirt.forEach((pi, k) => I.skirt.setMatrixAt(k, pi < active ? peds[pi].skirtO.matrixWorld : zeroM));
    extras.long.forEach((pi, k) => I.long.setMatrixAt(k, pi < active ? peds[pi].head.matrixWorld : zeroM));
    extras.turban.forEach((pi, k) => I.turban.setMatrixAt(k, pi < active ? peds[pi].head.matrixWorld : zeroM));
    for (const k of ['skirt', 'long', 'turban']) I[k].instanceMatrix.needsUpdate = true;
  };

  let active = count;
  const toP = V(), sm4 = new THREE.Matrix4(), sQ = new THREE.Quaternion(), sS = V(1, 1, 1), sP = V();
  function walkTo(p, target, speed, dt) {
    const dx = target.x - p.pos.x, dz = target.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    const s = Math.min(d, speed * dt), nx = p.pos.x + dx / d * s, nz = p.pos.z + dz / d * s;
    if (!W.blockedWalk(nx, nz, 0.3)) { p.pos.x = nx; p.pos.z = nz; }
    else if (!W.blockedWalk(nx, p.pos.z, 0.3)) p.pos.x = nx;
    else if (!W.blockedWalk(p.pos.x, nz, 0.3)) p.pos.z = nz;
    p.g.rotation.y += angleDiff(Math.atan2(dx, dz), p.g.rotation.y) * Math.min(1, dt * 10);
    return d < 0.3;
  }
  function legs(p, rate, amp, dt) {
    p.phase += dt * rate; const s = Math.sin(p.phase) * amp;
    p.legL.rotation.x = s; p.legR.rotation.x = -s; p.armL.rotation.x = -s * 0.8; p.armR.rotation.x = s * 0.8; p.armL.rotation.z = p.armR.rotation.z = 0;
  }
  function nearestOnLoop(p) {
    const cr = p.corners, minX = cr[0].x, maxX = cr[1].x, minZ = cr[0].z, maxZ = cr[2].z;
    let x = clamp(p.pos.x, minX, maxX), z = clamp(p.pos.z, minZ, maxZ);
    const ds = [z - minZ, maxX - x, maxZ - z, x - minX], e = ds.indexOf(Math.min(...ds));
    if (e === 0) z = minZ; else if (e === 1) x = maxX; else if (e === 2) z = maxZ; else x = minX;
    return { pt: V(x, 0, z), edge: e };
  }
  const crowd = {
    peds,
    knock(p, dir, power) {
      if (p.state === 'down') return;
      p.state = 'down'; p.t = 0;
      p.vel.set(dir.x * power, 2.5 + power * 0.35, dir.z * power);
      p.g.rotation.y = Math.atan2(-dir.x, -dir.z);
      say(line('hit', p.mood), p.pos, 'hit', p.mood);
    },
    scare(from, radius) {   // a horn blast: people nearby jump aside and complain
      let n = 0;
      for (const p of peds) {
        if (p.off || (p.state !== 'walk' && p.state !== 'return')) continue;
        const d = p.pos.distanceTo(from); if (d > radius) continue;
        p.state = 'flee'; p.t = 1.5; if (n++ < 2) say(line('horn', p.mood), p.pos, 'talk', p.mood);
      }
    },
    update(dt, player) {
      const pp = player.pos, spd = Math.abs(player.speed);
      peds.forEach((p, i) => {
        if (i >= active) return;
        p.t += dt; p.talk -= dt;
        toP.set(pp.x - p.pos.x, 0, pp.z - p.pos.z); const d = toP.length();
        if (d > 90 && p.state === 'walk') { if (walkTo(p, p.corners[p.target], p.speed, dt)) p.target = (p.target + p.dir + 4) % 4; legs(p, p.speed * 5, 0.55, dt); }
        else {
          const hitR = player.radius + 0.4;
          if (p.state !== 'down' && p.state !== 'getup' && !player.crashed && d < hitR && Math.abs(pp.y - p.pos.y) < 1.6 && spd > 2.5) {
            crowd.knock(p, player.dir.clone().multiplyScalar(Math.sign(player.speed) || 1), spd * 0.55 + 2); player.onHitPed(p);
          } else if (p.talk <= 0 && p.state === 'walk') {
            if (d < hitR + 1.6 && spd > 8) { say(line('cut', p.mood), p.pos, p.mood === 'rude' ? 'rude' : 'talk', p.mood); p.talk = 6; p.g.rotation.y = Math.atan2(toP.x, toP.z); }
            else if (d < 4 && spd < 3) { say(line('near', p.mood), p.pos, 'talk', p.mood); p.talk = rand(7, 12); }
          }
          switch (p.state) {
            case 'walk': if (walkTo(p, p.corners[p.target], p.speed, dt)) p.target = (p.target + p.dir + 4) % 4; legs(p, p.speed * 5, 0.55, dt); break;
            case 'down': {
              p.vel.y -= 20 * dt;
              const nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
              if (!W.blockedWalk(nx, p.pos.z, 0.3)) p.pos.x = nx; else p.vel.x *= -0.4;
              if (!W.blockedWalk(p.pos.x, nz, 0.3)) p.pos.z = nz; else p.vel.z *= -0.4;
              p.pos.y += p.vel.y * dt;
              const gh = W.heightAt(p.pos.x, p.pos.z, p.pos.y);
              if (p.pos.y <= gh) { p.pos.y = gh; p.vel.y = Math.abs(p.vel.y) > 3 ? -p.vel.y * 0.3 : 0; p.vel.x *= Math.exp(-5 * dt); p.vel.z *= Math.exp(-5 * dt); }
              p.fall = damp(p.fall, 1, 7, dt);
              p.legL.rotation.x = 0.5; p.legR.rotation.x = -0.3; p.armL.rotation.z = -1.3; p.armR.rotation.z = 1.3;
              if (p.t > 2.6) { p.state = 'getup'; p.t = 0; }
              break;
            }
            case 'getup':
              p.fall = damp(p.fall, 0, 5, dt); p.pos.y = damp(p.pos.y, W.heightAt(p.pos.x, p.pos.z, p.pos.y + 0.3), 5, dt);
              if (p.t > 0.8) { p.fall = 0; p.armL.rotation.z = p.armR.rotation.z = 0; p.state = p.mood !== 'polite' && Math.random() < 0.45 ? 'angry' : 'flee'; p.t = 0; say((p.state === 'angry' ? line('angry', p.mood) : pick(LINES.flee)), p.pos, p.state === 'angry' && p.mood === 'rude' ? 'rude' : 'talk', p.state === 'angry' ? p.mood : null); }
              break;
            case 'flee': walkTo(p, toP.clone().negate().normalize().multiplyScalar(10).add(p.pos), 4.5, dt); legs(p, 16, 0.9, dt); if (p.t > 3) { p.state = 'return'; p.t = 0; } break;
            case 'angry':
              walkTo(p, pp, 3.6, dt); legs(p, 13, 0.8, dt); p.armR.rotation.x = -1.4;
              if (d < player.radius + 0.9 && !player.crashed) { player.onShoved(); say(line('shoved', p.mood), p.pos, p.mood === 'rude' ? 'rude' : 'talk', p.mood); p.state = 'return'; p.t = 0; }
              if (p.t > 8) { p.state = 'return'; p.t = 0; }
              break;
            case 'return': { const n = nearestOnLoop(p); if (walkTo(p, n.pt, p.speed * 1.3, dt) || p.t > 15) { p.target = p.dir > 0 ? (n.edge + 1) % 4 : n.edge; p.state = 'walk'; } legs(p, p.speed * 6, 0.6, dt); break; }
          }
        }
        p.g.position.copy(p.pos); p.g.rotation.x = -p.fall * Math.PI / 2; if (p.fall > 0.02) p.g.position.y += 0.15 * p.fall;
        p.g.updateMatrixWorld(true);
        I.body.setMatrixAt(i, p.body.matrixWorld); I.head.setMatrixAt(i, p.head.matrixWorld); I.hair.setMatrixAt(i, p.hair.matrixWorld);
        I.leg.setMatrixAt(i * 2, p.legL.matrixWorld); I.leg.setMatrixAt(i * 2 + 1, p.legR.matrixWorld); I.arm.setMatrixAt(i * 2, p.armL.matrixWorld); I.arm.setMatrixAt(i * 2 + 1, p.armR.matrixWorld);
        sS.setScalar(p.fall > 0.5 ? 1.6 : 1); shadows.setMatrixAt(i, sm4.compose(sP.set(p.pos.x, W.heightAt(p.pos.x, p.pos.z, p.pos.y + 0.2) + 0.05, p.pos.z), sQ, sS));
      });
      for (const k of ['body', 'head', 'hair', 'leg', 'arm']) I[k].instanceMatrix.needsUpdate = true;
      drawExtras();
      shadows.instanceMatrix.needsUpdate = true;
    },
    setShadowsVisible(v) { shadows.visible = v; },
    // fewer people out late at night: the rest stay home
    setActive(frac) {
      active = Math.max(10, Math.round(count * frac));
      peds.forEach((p, i) => { p.off = i >= active; });
      for (const k of ['body', 'head', 'hair', 'face']) I[k].count = active;
      for (const k of ['leg', 'arm', 'eye']) I[k].count = active * 2;
      shadows.count = active;
      scene.traverse((o) => { if (o.isInstancedMesh && o.userData.crowdInk) o.count = active * (o.userData.crowdInk); });
    },
    get active() { return active; },
    // Holi: everyone's clothes get splashed with colour (and back to normal after)
    tint(cols) { peds.forEach((p, i) => { const k = pick(cols); I.body.setColorAt(i, c.setHex(k)); I.arm.setColorAt(i * 2, c.setHex(pick(cols))); I.arm.setColorAt(i * 2 + 1, c.setHex(pick(cols))); }); I.body.instanceColor.needsUpdate = I.arm.instanceColor.needsUpdate = true; },
    untint() { peds.forEach((p, i) => { I.body.setColorAt(i, c.setHex(p.shirt)); I.arm.setColorAt(i * 2, c); I.arm.setColorAt(i * 2 + 1, c); }); I.body.instanceColor.needsUpdate = I.arm.instanceColor.needsUpdate = true; },
  };
  return crowd;
}

// ---------------- traffic: drives on the left along the road grid ----------------
export function createTraffic(scene, W, count, say) {
  const LANE = 4;
  const left = (dx, dz) => [dz, -dx];
  const corner = (B, d, e) => { const [lx, lz] = left(d[0], d[1]); let x = B.x + lx * LANE, z = B.z + lz * LANE; if (e && (e[0] !== d[0] || e[1] !== d[1])) { const [mx, mz] = left(e[0], e[1]); x += mx * LANE; z += mz * LANE; } return V(x, 0, z); };
  const dirOf = (A, B) => { const dx = Math.sign(B.x - A.x), dz = Math.sign(B.z - A.z); return [dx, dz]; };
  const pickType = () => { const tot = TRAFFIC_WEIGHTS.reduce((a, b) => a + b, 0); let r = Math.random() * tot; for (let i = 0; i < TRAFFIC_TYPES.length; i++) { r -= TRAFFIC_WEIGHTS[i]; if (r <= 0) return TRAFFIC_TYPES[i]; } return TRAFFIC_TYPES[0]; };
  const cars = [];
  const nodes = W.road.nodes;
  // Where to aim next: straight on goes to the junction itself; a turn starts a curve a few metres before it.
  function plan(v) {
    const d = dirOf(v.A, v.B), e = dirOf(v.B, v.C), c = corner(v.B, d, e);
    const straight = e[0] === d[0] && e[1] === d[1], uturn = e[0] === -d[0] && e[1] === -d[1];
    const seg = Math.hypot(v.B.x - v.A.x, v.B.z - v.A.z), rt = Math.min(9, seg * 0.4);
    v.d = d; v.turnPlan = null;
    if (straight || uturn) { v.way = c; return; }
    v.way = V(c.x - d[0] * rt, 0, c.z - d[1] * rt);
    const p2 = V(c.x + e[0] * rt, 0, c.z + e[1] * rt);
    let len = 0, last = v.way; for (let k = 1; k <= 8; k++) { const q = bez(v.way, c, p2, k / 8); len += q.distanceTo(last); last = q; }
    v.turnPlan = { p0: v.way, p1: c, p2, len };
  }
  const bez = (a, b, c, t) => V((1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * b.x + t * t * c.x, 0, (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * b.z + t * t * c.z);
  const advance = (v) => { v.A = v.B; v.B = v.C; const opts = v.B.adj.filter((n) => n !== v.A); v.C = opts.length ? pick(opts) : v.A; plan(v); };
  for (let i = 0; i < count; i++) {
    const [type, colors] = pickType(), col = pick(colors), m = buildVehicle(type, col); m.color = col;
    const skin = pick([0xc68642, 0x8d5524, 0xe0ac69, 0xf1c27d]), shirt = pick([0xffffff, 0x2ec4ff, 0xff9933, 0xc0392b, 0x7ed957]);
    const bust = driverBust(skin, shirt, 0x1a1626);
    if (m.driver) bust.position.copy(m.driver).add(V(0, -0.15, 0));
    else if (m.pose) bust.position.set(0, m.pose.hip.y - 0.05, m.pose.hip.z + 0.05);
    m.group.add(bust);
    // pull the wheels off before baking: they're drawn as shared instances below, so they can roll
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert(), wl = [];
    for (const w of m.wheels) { const p = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(inv, w.matrixWorld)); wl.push({ p, r: w.userData.r || 0.3, kind: w.userData.kind || 'car', front: !!w.userData.front }); w.parent.remove(w); }
    m.group = bakeWhole(m.group); m.wheels = []; m.wl = wl;   // traffic: the whole vehicle is 2 or 3 draw calls
    m.group.children[0].castShadow = true;
    scene.add(m.group);
    const A = pick(nodes), B = pick(A.adj), C = pick(B.adj.filter((n) => n !== A)) || A;
    const d = dirOf(A, B), t = rand(0.1, 0.9);
    const [lx, lz] = left(d[0], d[1]);
    const v = { m, type, color: m.color, A, B, C, pos: V(A.x + (B.x - A.x) * t + lx * LANE, 0, A.z + (B.z - A.z) * t + lz * LANE), heading: Math.atan2(-d[0], -d[1]),
      speed: 0, cruise: type === 'bus' || type === 'truck' ? 11 : type === 'riksha' ? 10 : rand(12, 17), radius: Math.max(1, (m.width || 0.9) * 0.6), len: m.length || 2, wait: 0, honk: rand(0, 4), spin: 0, spinV: 0, mood: pickMood() };
    plan(v);
    cars.push(v);
  }
  // shared rolling wheels: one instanced mesh (plus its outline) per wheel kind
  const WH = {};
  for (const kind of ['car', 'bike']) {
    const n = cars.reduce((a, v) => a + v.m.wl.filter((w) => w.kind === kind).length, 0); if (!n) continue;
    const u = unitWheel(kind), im = new THREE.InstancedMesh(u.geo, vcMat, n); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.trafficWheels = kind; scene.add(im);
    let ink = null; if (u.ink) { ink = new THREE.InstancedMesh(u.ink, outlineMid, n); ink.frustumCulled = false; ink.instanceMatrix = im.instanceMatrix; ink.userData.ink = true; scene.add(ink); }
    WH[kind] = { im, ink };
  }
  const wm = new THREE.Matrix4(), wq = new THREE.Quaternion(), we = new THREE.Euler(0, 0, 0, 'YXZ'), ws = new THREE.Vector3(), wp = new THREE.Vector3();
  function drawWheels(camPos) {
    const cnt = { car: 0, bike: 0 };
    for (const v of cars) {
      if (v.off) continue;
      if (camPos && (v.pos.x - camPos.x) ** 2 + (v.pos.z - camPos.z) ** 2 > 220 * 220) continue;   // too far to see them turn
      v.m.group.updateMatrix();
      for (const w of v.m.wl) {
        const W2 = WH[w.kind]; if (!W2) continue;
        we.set(-v.roll / w.r, w.front ? v.steerA : 0, 0); wq.setFromEuler(we); ws.setScalar(w.r);
        wm.compose(wp.copy(w.p), wq, ws).premultiply(v.m.group.matrix);
        W2.im.setMatrixAt(cnt[w.kind]++, wm);
      }
    }
    for (const k in WH) { WH[k].im.count = cnt[k]; if (WH[k].ink) WH[k].ink.count = cnt[k]; WH[k].im.instanceMatrix.needsUpdate = true; }
  }
  const fwd = V(), rel = V();
  return {
    cars,
    setActive(frac) { const n = Math.round(cars.length * frac); cars.forEach((v, i) => { v.off = i >= n; v.m.group.visible = !v.off; }); },
    update(dt, player) {
      for (const v of cars) {
        if (v.off) continue;
        v.honk -= dt; v.wait -= dt;
        fwd.set(-Math.sin(v.heading), 0, -Math.cos(v.heading));
        let target = v.cruise;
        // brake for the player
        rel.set(player.pos.x - v.pos.x, 0, player.pos.z - v.pos.z);
        const ahead = rel.dot(fwd), lat = Math.abs(rel.x * fwd.z - rel.z * fwd.x);
        if (!v.chase && ahead > 0 && ahead < 9 + v.len / 2 && lat < 2.6 + player.radius) { target = 0; if (v.honk <= 0 && rel.length() < 14) { say(line('traffic', v.mood), v.pos.clone().add(V(0, 2.5, 0)), v.mood === 'rude' ? 'rude' : 'talk', v.mood); v.honk = rand(5, 9); } }
        // keep a gap to the car in front
        for (const o of cars) {
          if (o === v || o.off) continue;
          const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z, a = dx * fwd.x + dz * fwd.z;
          if (a > 0 && a < 6 + (v.len + o.len) / 2 && Math.abs(dx * fwd.z - dz * fwd.x) < 2.2) { target = Math.min(target, o.speed * 0.8); }
        }
        if (v.wait > 0) target = 0;
        if (v.turn) target = Math.min(target, 8);
        else if (v.turnPlan) { const dd = Math.hypot(v.way.x - v.pos.x, v.way.z - v.pos.z); if (dd < 16) target = Math.min(target, 8 + dd * 0.5); }   // ease off before a corner
        v.speed = damp(v.speed, target, target < v.speed ? 4 : 1.2, dt);
        if (v.spinV) { v.spin += v.spinV * dt; v.spinV = damp(v.spinV, 0, 2, dt); if (Math.abs(v.spinV) < 0.1) v.spinV = 0; }
        else if (v.spin) {   // after a knock the driver straightens up before driving on, instead of carrying on sideways
          const want = Math.round(v.spin / (Math.PI * 2)) * Math.PI * 2;
          v.spin = damp(v.spin, want, 2.5, dt); if (Math.abs(v.spin - want) < 0.01) v.spin = 0;
          if (Math.abs(v.spin - want) > 0.15) v.speed = damp(v.speed, 0, 4, dt);
        }
        if (v.turn) {
          // follow the curve through the junction, slowing for it
          const tp = v.turn;
          tp.t = Math.min(1, tp.t + v.speed * dt / tp.len);
          const q = bez(tp.p0, tp.p1, tp.p2, tp.t), dx = q.x - v.pos.x, dz = q.z - v.pos.z;
          if (dx * dx + dz * dz > 1e-6) v.heading = Math.atan2(-dx, -dz);
          v.pos.copy(q);
          if (tp.t >= 1) { v.turn = null; advance(v); }
        } else {
          const dx = v.way.x - v.pos.x, dz = v.way.z - v.pos.z, dist = Math.hypot(dx, dz);
          const passed = (dx * v.d[0] + dz * v.d[1]) < 0.3;
          if (dist < 0.6 || passed) {
            if (v.turnPlan) { v.turn = { ...v.turnPlan, p0: v.pos.clone(), t: 0 }; v.turnPlan = null; }
            else advance(v);
          } else {
            const step = Math.min(dist, v.speed * dt);
            v.pos.x += dx / dist * step; v.pos.z += dz / dist * step;
            if (v.speed > 0.5) v.heading += angleDiff(Math.atan2(-dx, -dz), v.heading) * Math.min(1, dt * 6);
          }
        }
        v.m.group.position.copy(v.pos); v.m.group.rotation.y = v.heading + v.spin;
        // wheels: roll with the distance driven, front wheels point into the turn
        v.roll = (v.roll || 0) + v.speed * dt;
        const yaw = angleDiff(v.heading, v.lastH === undefined ? v.heading : v.lastH) / Math.max(dt, 1e-3); v.lastH = v.heading;
        v.steerA = damp(v.steerA || 0, clamp(yaw * 0.35, -0.45, 0.45), 8, dt);
      }
      drawWheels(player.pos);
    },
  };
}

// ---------------- animals: cows in the city, camels in the desert ----------------
export function createAnimals(scene, W, say) {
  const list = [];
  const make = (kind, x, z) => {
    const g = new THREE.Group();
    if (kind === 'cow') {
      g.add(box(0.8, 0.7, 1.7, 0xf4ece2, 0, 1.05, 0)); g.add(box(0.5, 0.45, 0.55, 0xf4ece2, 0, 1.25, -1.05)); g.add(box(0.3, 0.2, 0.2, 0xffb0b0, 0, 1.1, -1.35, false));
      g.add(box(0.3, 0.3, 0.3, 0x3b3550, 0.2, 1.25, 0.3, false)); for (const sx of [-0.2, 0.2]) g.add(cyl(0.03, 0.05, 0.3, 0xd9c9a0, sx, 1.55, -1.05, 6, false));
      for (const [lx, lz] of [[-0.28, -0.6], [0.28, -0.6], [-0.28, 0.6], [0.28, 0.6]]) g.add(box(0.16, 0.75, 0.16, 0xf4ece2, lx, 0.38, lz));
    } else {
      g.add(box(0.7, 0.8, 1.8, 0xd9a85c, 0, 1.7, 0)); g.add(ball(0.45, 0xd9a85c, 0, 2.2, 0.1)); g.add(box(0.25, 1.0, 0.25, 0xd9a85c, 0, 2.2, -1.0)); g.add(box(0.3, 0.3, 0.6, 0xd9a85c, 0, 2.7, -1.2));
      g.add(box(0.72, 0.1, 0.6, 0xc0392b, 0, 2.15, 0.1, false));
      for (const [lx, lz] of [[-0.25, -0.6], [0.25, -0.6], [-0.25, 0.6], [0.25, 0.6]]) g.add(box(0.14, 1.3, 0.14, 0xd9a85c, lx, 0.65, lz));
    }
    const m = bakeColored(g); m.castShadow = true; const holder = new THREE.Group(); holder.add(m); scene.add(holder);
    list.push({ kind, home: V(x, 0, z), pos: V(x, 0, z), target: V(x, 0, z), heading: rand(0, 6), wait: rand(0, 5), g: holder, radius: kind === 'cow' ? 1.0 : 1.1, talk: 0 });
  };
  for (const [x, z] of [[28, 0], [-28, 56], [84, -28], [-84, 28], [0, -84], [56, 84], [300, 30], [300, -40], [-150, 60], [150, -70]]) make('cow', x, z);
  for (const [x, z] of [[-300, 230], [-260, 250], [-340, 200], [-230, 300], [-380, 260]]) make('camel', x, z);
  return {
    list,
    update(dt, player) {
      for (const a of list) {
        a.wait -= dt; a.talk -= dt;
        if (a.wait <= 0) { a.target.set(a.home.x + rand(-14, 14), 0, a.home.z + rand(-14, 14)); a.wait = rand(6, 12); }
        const dx = a.target.x - a.pos.x, dz = a.target.z - a.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.5) { const s = Math.min(d, 0.8 * dt), nx = a.pos.x + dx / d * s, nz = a.pos.z + dz / d * s; if (!W.blockedWalk(nx, nz, 1) && !W.inWater(nx, nz)) { a.pos.x = nx; a.pos.z = nz; } a.heading += angleDiff(Math.atan2(-dx, -dz), a.heading) * Math.min(1, dt * 2); }
        a.pos.y = W.heightAt(a.pos.x, a.pos.z, a.pos.y + 0.5);
        a.g.position.copy(a.pos); a.g.rotation.y = a.heading;
        if (a.talk <= 0 && a.pos.distanceTo(player.pos) < 5) { say(a.kind === 'cow' ? 'Mooo.' : 'Hrrmph.', a.pos.clone().add(V(0, 1.5, 0)), 'talk', 'animal'); a.talk = 10; }
      }
    },
  };
}

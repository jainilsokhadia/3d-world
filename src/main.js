// Desi Dhamaal: renderer, sky, lights, quality presets and the main loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { V, rand, pick, gradientMap } from './core.js';
import { buildWorld } from './world.js';
import { createCrowd, createTraffic, createAnimals, lang } from './npc.js';
import { createPlayer } from './game.js';
import { createUI } from './ui.js';
import { createMatch } from './cricket.js';
import { replyFor } from './replies.js';
import { createEnv } from './env.js';
import { createProgress } from './progress.js';
import { createMissions } from './missions.js';
import { createPolice } from './police.js';
import { createMinimap } from './minimap.js';
import { createKites } from './kites.js';
import { createFestivals } from './festivals.js';

const POST = !window.__TEST_NO_POST;
const progress = createProgress();
const ui = createUI({
  progress,
  setTime: (m) => { env.timeMode = m; }, setSeason: (m) => { env.seasonMode = m; }, setFest: (m) => { fest.setMode(m); }, useLocation: () => env.useLocation(),
  quitMission: () => missions.quit(), missionActive: () => !!missions.active,
  currentRide: () => player.type, refreshRide: () => { if (player.type !== 'walk') player.setRide(player.type, ui.sel.char, ui.sel.outfit); },
  buySnack: () => { if (progress.spend(20)) { progress.snackT = 60; ui.flash('CHAI POWER! DOUBLE COINS', 'info'); audio.whoosh && audio.whoosh(); } else ui.flash('PAISE KAM HAI BHAI', 'bad'); }, challan: (c) => police.choose(c),
  onLine: (tone, pos) => heard(tone, pos),
  play: (sel) => startGame(sel), paused: (p) => { paused = p; if (p && audio.sirenLevel) audio.sirenLevel(0); }, restart: () => { player.spawn(world.spawns[ui.sel.spot]); },
  toMenu: () => { player.enabled = false; menuCam = true; }, bench: () => startBench(), cycleQuality: () => { const m = ['auto', 'high', 'medium', 'low']; setMode(m[(m.indexOf(mode) + 1) % m.length]); },
  watchMatch: () => { player.spawn(world.spawns.motera); match.play(); },
  setStrong: (v) => { lang.strong = v; },
  setQuality: (q) => setMode(q), changeRide: (sel) => { player.setRide(sel.ride, sel.char, sel.outfit); }, teleport: (id) => { player.spawn(world.spawns[id]); ui.resume(); },
});
const LOW = ui.isTouch, DEV_DPR = window.devicePixelRatio || 1;

// Quality presets. AUTO starts at MEDIUM on computers and HIGH on phones, then steps by one.
const PRESETS = {
  high:   { label: 'HIGH', dpr: Math.min(DEV_DPR, LOW ? 1.5 : 2), msaa: LOW ? 0 : 4, bloom: true, fxaa: LOW, post: true, far: 520, shadow: LOW ? 1024 : 2048, lines: true, kites: 1, crowd: 1 },
  medium: { label: 'MED', dpr: Math.min(DEV_DPR, 1.25), msaa: 0, bloom: false, fxaa: true, post: true, far: 400, shadow: 1024, lines: true, kites: 0.6, crowd: 1 },
  low:    { label: 'LOW', dpr: Math.min(DEV_DPR, 1), msaa: 0, bloom: false, fxaa: true, post: true, far: 300, shadow: 0, lines: false, kites: 0.3, crowd: 1 },
  lowest: { label: 'MIN', dpr: Math.min(DEV_DPR, 0.75), msaa: 0, bloom: false, fxaa: false, post: false, far: 240, shadow: 0, lines: false, kites: 0, crowd: 1 },
};
const ORDER = ['high', 'medium', 'low', 'lowest'];
let mode = ['auto', 'high', 'medium', 'low'].includes(ui.sel.quality) ? ui.sel.quality : 'auto';
let cur = mode === 'auto' ? (LOW ? 'high' : 'medium') : mode;

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !POST, powerPreference: 'high-performance' }); }
catch (e) { window.__showErr('this browser has WebGL turned off or unavailable, so the 3D view can\'t run here.', true); throw e; }
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
let gpuName = '';
try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { /* not available */ }
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
if (SOFTWARE && mode === 'auto') cur = 'lowest';
document.getElementById('gpu').textContent = gpuName ? 'Graphics: ' + gpuName : '';

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffe9cf, 120, 520);
scene.background = new THREE.Color(0x8fd3ff);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 2200);

let composer = null, bloomPass = null, fxaaPass = null, gradePass = null;
if (POST) {
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: PRESETS[cur].msaa }));
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.4, 0.93); composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  // gentle grade: a touch more colour and contrast, soft vignette at the edges
  gradePass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, con: { value: 1.05 }, vig: { value: 0.22 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, vig; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        vec3 col = mix(vec3(l), c.rgb, sat); col = (col - 0.5) * con + 0.5;
        vec2 d = vUv - 0.5; col *= 1.0 - vig * smoothstep(0.25, 0.75, dot(d, d) * 2.2);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`,
  }); composer.addPass(gradePass);
  fxaaPass = new ShaderPass(FXAAShader); composer.addPass(fxaaPass);
}

// ---------------- sky: warm Indian afternoon ----------------
const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x2f7dff) }, mid: { value: new THREE.Color(0x8fd3ff) }, bottom: { value: new THREE.Color(0xffe0b8) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
    void main(){ float h = vP.y; vec3 c = h > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, h)) : mix(bottom, mid, smoothstep(-0.05, 0.08, h));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    }`,
}));
sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);
const skyBits = new THREE.Group(); scene.add(skyBits);
const skyRefs = {};
{
  const sun = new THREE.Mesh(new THREE.CircleGeometry(48, 40), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false, toneMapped: false }));
  sun.position.set(520, 700, -900); sun.lookAt(0, 0, 0); skyBits.add(sun);
  const halo = new THREE.Mesh(new THREE.RingGeometry(52, 82, 48), new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false, toneMapped: false, transparent: true, opacity: 0.35 }));
  halo.position.copy(sun.position); halo.lookAt(0, 0, 0); skyBits.add(halo);
  const puffs = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V();
  for (let i = 0; i < 20; i++) {
    const a = rand(0, Math.PI * 2), r = rand(600, 1400), cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = rand(180, 360), n = 5 + Math.floor(Math.random() * 5);
    for (let j = 0; j < n; j++) { const s2 = rand(16, 34); puffs.push(m4.clone().compose(sc.set(cx + j * 20 - n * 10 + rand(-6, 6), cy + rand(-4, 10) + (j % 2) * 7, cz + rand(-10, 10)), q, V(s2, s2 * 0.72, s2))); }
  }
  const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap, emissive: 0xc9b8e8, emissiveIntensity: 0.35, fog: false }), puffs.length);
  puffs.forEach((m, i) => clouds.setMatrixAt(i, m)); clouds.frustumCulled = false; skyBits.add(clouds);
  Object.assign(skyRefs, { sun, halo, clouds });
}
// kites over the city (Uttarayan vibes): one instanced mesh
const KITE_N = 220; let kiteFest = false;
const kites = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 1.6).rotateZ(Math.PI / 4), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff, fog: true }), KITE_N);
const kiteData = [];
{
  const cols = [0xff3d7f, 0xffd23f, 0x2ec4ff, 0x7ed957, 0xff9933, 0x9b5de5, 0xffffff], c = new THREE.Color();
  for (let i = 0; i < KITE_N; i++) { const fest = i >= 60; kiteData.push({ x: fest ? rand(-150, 150) : rand(-420, 420), z: fest ? rand(-150, 150) : rand(-420, 420), y: fest ? rand(18, 50) : rand(35, 85), p: rand(0, 6), s: rand(0.5, 1.2) }); kites.setColorAt(i, c.setHex(cols[i % cols.length])); }
  kites.frustumCulled = false; scene.add(kites);
}
const km = new THREE.Matrix4(), kq = new THREE.Quaternion(), ke = new THREE.Euler(), kp = V(), ks = V(1, 1, 1);
function updateKites(t) {
  const n = Math.floor((kiteFest ? KITE_N : 60) * Math.max(PRESETS[cur].kites, kiteFest ? 0.3 : 0)); kites.count = n;
  for (let i = 0; i < n; i++) { const k = kiteData[i]; ke.set(0.3 + Math.sin(t * k.s + k.p) * 0.3, t * 0.1 + k.p, Math.sin(t * 1.7 * k.s + k.p) * 0.5); kp.set(k.x + Math.sin(t * 0.3 * k.s + k.p) * 6, k.y + Math.sin(t * 0.9 * k.s + k.p) * 2, k.z + Math.cos(t * 0.25 * k.s + k.p) * 6); kites.setMatrixAt(i, km.compose(kp, kq.setFromEuler(ke), ks)); }
  kites.instanceMatrix.needsUpdate = true;
}

// marigold petals drifting through the air near the camera (anime-style ambient particles)
const PETAL_N = 260;
const petalTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#ff9f1c'; x.beginPath(); x.ellipse(16, 16, 12, 7, 0.5, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffd23f'; x.beginPath(); x.ellipse(14, 14, 6, 3, 0.5, 0, Math.PI * 2); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const petalPos = new Float32Array(PETAL_N * 3), petalVel = [];
for (let i = 0; i < PETAL_N; i++) { petalPos.set([rand(-40, 40), rand(0, 30), rand(-40, 40)], i * 3); petalVel.push([rand(-0.6, 0.6), rand(-1.4, -0.5), rand(-0.6, 0.6), rand(0, 6)]); }
const petals = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(petalPos, 3)), new THREE.PointsMaterial({ map: petalTex, size: 0.35, transparent: true, alphaTest: 0.4, depthWrite: false }));
petals.frustumCulled = false; scene.add(petals);
function updatePetals(dt, t) {
  const n = Math.floor(PETAL_N * PRESETS[cur].kites); petals.geometry.setDrawRange(0, n); petals.visible = n > 0; if (!n) return;
  const c = camera.position;
  for (let i = 0; i < n; i++) {
    const v = petalVel[i], k = i * 3;
    petalPos[k] += (v[0] + Math.sin(t + v[3]) * 0.8) * dt; petalPos[k + 1] += v[1] * dt; petalPos[k + 2] += (v[2] + Math.cos(t * 0.8 + v[3]) * 0.8) * dt;
    if (petalPos[k + 1] < c.y - 12 || Math.abs(petalPos[k] - c.x) > 40 || Math.abs(petalPos[k + 2] - c.z) > 40) { petalPos[k] = c.x + rand(-40, 40); petalPos[k + 1] = c.y + rand(4, 20); petalPos[k + 2] = c.z + rand(-40, 40); }
  }
  petals.geometry.attributes.position.needsUpdate = true;
}

// ---------------- lights: a real sun shadow that follows the player ----------------
const hemi = new THREE.HemisphereLight(0xffffff, 0xc9a888, 1.3); scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff0d8, 2.2); sunLight.position.set(60, 120, -40); scene.add(sunLight); scene.add(sunLight.target);
const SH = 70; Object.assign(sunLight.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 400 });
sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04;
const rimLight = new THREE.DirectionalLight(0xbfe0ff, 0.5); rimLight.position.set(-80, 40, 90); scene.add(rimLight);

// ---------------- world and people ----------------
const step = (p, text) => { if (window.__loadStep) window.__loadStep(p, text); return new Promise((r) => setTimeout(r, 0)); };   // lets the loading screen repaint
await step(40, 'Painting the signs…');
// the Japanese-style lettering on signs needs its font before the signs are drawn (give up after 3 seconds)
try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('48px "Dela Gothic One"', 'ｶヨ丂ﾉ廾ﾑ匚'), document.fonts.load('40px "Bangers"'), document.fonts.load('800 40px "Baloo 2"', 'चाय पाव भाजी अस्पताल')]), new Promise((r) => setTimeout(r, 3000))]); } catch (e) { /* use the fallback font */ }
await step(45, 'Building the city…');
const world = buildWorld(scene, { shadows: true });
await step(65, 'Calling the crowd and traffic…');
const say = (t, p, k, tone) => ui.say(t, p, k, tone);
const crowd = createCrowd(scene, world, LOW ? 260 : 420, say);
const traffic = createTraffic(scene, world, LOW ? 34 : 56, say);
const animals = createAnimals(scene, world, say);

// ---------------- tiny sound effects (made on the fly, no files) ----------------
const audio = (() => {
  let ac = null;
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = false; } } return ac || null; };
  let siren = null;
  const tone = (f, d, type = 'square', vol = 0.06, slide = 0) => { const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; if (slide) o.frequency.linearRampToValueAtTime(f + slide, a.currentTime + d); g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); };
  const noise = (d, vol = 0.08) => { const a = ctx(); if (!a) return; const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length); const s = a.createBufferSource(), g = a.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g).connect(a.destination); s.start(); };
  return {
    unlock: () => { const a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    horn: (p = 1) => { tone(420 * p, 0.35, 'square', 0.05); tone(530 * p, 0.35, 'square', 0.04); },
    // a horn for each kind of ride
    // horns that sound like the real thing: each is a few tones shaped by a filter like the horn's own trumpet or bell
    honk: (kind) => {
      const a = ctx(); if (!a) return;
      const t0 = a.currentTime, out = a.createGain(); out.gain.value = 1; out.connect(a.destination);
      // a horn voice: oscillators at freqs, through a resonant filter, with an attack/hold/release envelope and optional wobble
      const voice = (freqs, { type = 'sawtooth', dur = 0.45, at = 0.015, rel = 0.08, f = 'bandpass', ff = 1200, q = 2, vol = 0.05, bend = 0, vib = 0, start = 0 } = {}) => {
        const st = t0 + start, g = a.createGain(), fl = a.createBiquadFilter(); fl.type = f; fl.frequency.value = ff; fl.Q.value = q;
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(vol, st + at); g.gain.setValueAtTime(vol, st + dur - rel); g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
        fl.connect(g).connect(out);
        for (const fr of freqs) {
          const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(fr, st); if (bend) o.frequency.linearRampToValueAtTime(fr + bend, st + dur);
          if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(st); l.stop(st + dur); }
          o.connect(fl); o.start(st); o.stop(st + dur + 0.02);
        }
      };
      // a struck metal bell: a few out-of-tune partials that ring and fade
      const bell = (start, base) => { for (const [m, v, d] of [[1, 0.05, 0.9], [1.012, 0.04, 0.9], [2.38, 0.025, 0.55], [3.1, 0.015, 0.35], [4.6, 0.01, 0.25]]) {
        const st = t0 + start, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = base * m;
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(v, st + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, st + d); o.connect(g).connect(out); o.start(st); o.stop(st + d + 0.02); } };
      if (kind === 'bell') { bell(0, 2350); bell(0.16, 2350); }                                                    // cycle bell: tring-tring
      else if (kind === 'beep') { voice([405, 410], { type: 'square', dur: 0.32, f: 'bandpass', ff: 1900, q: 3, vol: 0.06 }); voice([405, 410], { type: 'square', dur: 0.36, f: 'bandpass', ff: 1900, q: 3, vol: 0.06, start: 0.4 }); }   // small scooter/bike horn: meep meep
      else if (kind === 'thump') voice([310, 318], { type: 'sawtooth', dur: 0.6, f: 'bandpass', ff: 1100, q: 2.5, vol: 0.07 });   // heavy bike: one deep buzz
      else if (kind === 'toot') { voice([270], { type: 'sawtooth', dur: 0.22, bend: -40, f: 'bandpass', ff: 900, q: 4, vol: 0.08 }); voice([270], { type: 'sawtooth', dur: 0.26, bend: -40, f: 'bandpass', ff: 900, q: 4, vol: 0.08, start: 0.3 }); }   // riksha / jet boat: pom pom
      else if (kind === 'truck') { voice([185, 233, 277], { type: 'sawtooth', dur: 1.2, at: 0.08, rel: 0.2, f: 'lowpass', ff: 1500, q: 1.5, vol: 0.05, vib: 2 }); }   // air horn chord
      else if (kind === 'yacht') voice([150, 189], { type: 'sawtooth', dur: 1.2, at: 0.1, rel: 0.25, f: 'lowpass', ff: 900, q: 1.2, vol: 0.07 });
      else if (kind === 'ship') { voice([73, 110], { type: 'sawtooth', dur: 2.2, at: 0.25, rel: 0.5, f: 'lowpass', ff: 420, q: 1.5, vol: 0.12, vib: 0.8 }); voice([55], { type: 'sine', dur: 2.2, at: 0.25, rel: 0.5, f: 'lowpass', ff: 300, q: 0.7, vol: 0.12 }); }   // ship's foghorn
      else if (kind === 'jcb') voice([355, 445], { type: 'square', dur: 0.7, f: 'bandpass', ff: 1300, q: 2, vol: 0.05 });
      else if (kind === 'whistle') { voice([2200], { type: 'sine', dur: 0.18, bend: 500, f: 'lowpass', ff: 6000, q: 0.5, vol: 0.05 }); voice([2400], { type: 'sine', dur: 0.32, bend: -300, f: 'lowpass', ff: 6000, q: 0.5, vol: 0.05, start: 0.22 }); }   // on foot: a whistle
      else if (kind === 'chime') { bell(0, 988); bell(0.45, 784); }                                                  // aircraft cabin chime: ding-dong
      else { voice([420, 500], { type: 'square', dur: 0.5, f: 'bandpass', ff: 1500, q: 2.5, vol: 0.06 }); }      // car: classic two-tone
      setTimeout(() => out.disconnect(), 3000);
    },
    thud: () => { tone(90, 0.18, 'sine', 0.12, -40); noise(0.08, 0.05); },
    whistle: () => { tone(2600, 0.25, 'square', 0.04, 200); setTimeout(() => tone(2600, 0.45, 'square', 0.04, -100), 300); },
    siren: () => { tone(700, 0.4, 'sawtooth', 0.02, 300); setTimeout(() => tone(1000, 0.4, 'sawtooth', 0.02, -300), 420); },
    // A real police siren: one continuous tone that sweeps up and down (a slow wail, sometimes a fast yelp),
    // two slightly detuned horns through a speaker-like filter, louder as the jeep gets closer.
    sirenOn: () => {
      const a = ctx(); if (!a || siren) return;
      const o1 = a.createOscillator(), o2 = a.createOscillator(), mix2 = a.createGain(), lfo = a.createOscillator(), depth = a.createGain();
      const hp = a.createBiquadFilter(), lp = a.createBiquadFilter(), peak = a.createBiquadFilter(), g = a.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 960; o2.frequency.value = 966; mix2.gain.value = 0.35;
      lfo.type = 'triangle'; lfo.frequency.value = 0.32; depth.gain.value = 340;   // wail: about 620 to 1300 Hz
      lfo.connect(depth); depth.connect(o1.frequency); depth.connect(o2.frequency);
      hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.7;
      peak.type = 'peaking'; peak.frequency.value = 1500; peak.gain.value = 6; peak.Q.value = 1.2;
      g.gain.value = 0.0001;
      o1.connect(hp); o2.connect(mix2).connect(hp); hp.connect(peak).connect(lp).connect(g).connect(a.destination);
      o1.start(); o2.start(); lfo.start();
      siren = { a, o1, o2, lfo, depth, g, mode: 'wail', t: 0 };
    },
    sirenLevel: (v, dt = 0) => {
      if (!siren) return; const { a, g, lfo, depth } = siren;
      g.gain.setTargetAtTime(Math.max(0.0001, v * 0.045), a.currentTime, 0.12);
      siren.t += dt;   // switch between the long wail and the quick yelp now and then, like a real one
      if (siren.t > (siren.mode === 'wail' ? 6 : 2.5)) {
        siren.t = 0; siren.mode = siren.mode === 'wail' ? 'yelp' : 'wail';
        lfo.frequency.setTargetAtTime(siren.mode === 'wail' ? 0.32 : 3.6, a.currentTime, 0.05);
        depth.gain.setTargetAtTime(siren.mode === 'wail' ? 340 : 260, a.currentTime, 0.05);
      }
    },
    sirenOff: () => {
      if (!siren) return; const s = siren; siren = null;
      s.g.gain.setTargetAtTime(0.0001, s.a.currentTime, 0.15);
      setTimeout(() => { try { s.o1.stop(); s.o2.stop(); s.lfo.stop(); } catch (e) { /* already stopped */ } }, 900);
    },
    dhol: () => { tone(80, 0.12, 'sine', 0.12, -30); setTimeout(() => tone(140, 0.08, 'sine', 0.08, -40), 180); },
    pop: () => { noise(0.25, 0.06); tone(300, 0.1, 'square', 0.03, -200); },
    coin: () => { tone(1320, 0.07, 'square', 0.03); setTimeout(() => tone(1760, 0.1, 'square', 0.03), 70); },
    thump: () => tone(52, 0.09, 'sine', 0.09, -12),
    crack: () => { tone(1800, 0.06, 'square', 0.08); noise(0.05, 0.1); },
    roar: () => { noise(2.6, 0.07); setTimeout(() => noise(2.0, 0.05), 900); },
    whoosh: () => noise(0.18, 0.03), skid: () => noise(0.35, 0.04), splash: () => noise(0.6, 0.08), grind: () => tone(1400, 0.25, 'sawtooth', 0.015, -300),
  };
})();
await step(80, 'Starting the engines…');
const player = createPlayer(scene, world, ui, crowd, traffic, animals, audio);
player.progress = progress;
player.setRide(progress.ownsRide(ui.sel.ride) ? ui.sel.ride : 'bmx', ui.sel.char, progress.ownsOutfit(ui.sel.outfit) ? ui.sel.outfit : 'classic');
player.parkRandom(LOW ? 22 : 32);
player.spawn(world.spawns[ui.sel.spot] || world.spawns.amdavad);
ui.buildMenus(world.spawns);
await step(95, 'Chalo!');
const match = createMatch(scene, world, ui, audio, LOW);
player.extraTargets = match.targets;
const env = createEnv(scene, { skyMat: sky.material, ...skyRefs, hemi, sunLight, rim: rimLight, world, petals, crowd, traffic, ui });
const missions = createMissions(scene, world, ui, audio, player, traffic, progress);
const kitePlay = createKites(scene, world, ui, audio, () => { player.score += 150; ui.setScore(player.score); progress.add(30); ui.combo('KAI PO CHE!', 150, 1); });
const minimap = createMinimap(world, ui);
const police = createPolice(scene, world, ui, audio, player, crowd, progress, (d) => { ui.challan(d); if (d) paused = true; else paused = false; });
minimap.attach(player, missions, police);
const fest = createFestivals(scene, world, ui, audio, player, crowd, { festival: (on) => { kiteFest = on; } });
env.timeMode = ui.sel.time || 'live'; env.seasonMode = ui.sel.season || 'live'; fest.setMode(ui.sel.fest || 'auto');
{ const hit = player.onHitPed; player.onHitPed = (p) => { hit(p); police.reportHitPed(); if (p && p.pos) fest.onHit(p.pos); }; }
progress.onChange(() => ui.setCoins(progress.coins)); ui.setCoins(progress.coins);

// ---------------- quality ----------------
let ready = false;
function applyQuality(name) {
  cur = name; const q = PRESETS[name];
  renderer.setPixelRatio(q.dpr); renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) {
    for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== q.msaa) { t.samples = q.msaa; t.dispose(); }
    composer.setPixelRatio(q.dpr); composer.setSize(window.innerWidth, window.innerHeight);
    bloomPass.enabled = q.bloom; fxaaPass.enabled = q.fxaa;
    fxaaPass.material.uniforms.resolution.value.set(1 / (window.innerWidth * q.dpr), 1 / (window.innerHeight * q.dpr));
  }
  scene.fog.far = q.far; if (typeof env !== 'undefined') env.setQuality(q); camera.far = q.far + 1800; camera.updateProjectionMatrix();
  sunLight.castShadow = q.shadow > 0;
  if (q.shadow && sunLight.shadow.mapSize.x !== q.shadow) { sunLight.shadow.mapSize.set(q.shadow, q.shadow); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; } }
  crowd.setShadowsVisible(!q.shadow);
  updateQLabel();
}
function updateQLabel() { const t = mode === 'auto' ? `AUTO · ${PRESETS[cur].label}` : PRESETS[cur].label; document.getElementById('qLabel').textContent = t; }
function setMode(m) {
  mode = m; ui.sel.quality = m;
  try { window.localStorage.setItem('desi-world', JSON.stringify(ui.sel)); } catch (e) { /* private mode */ }
  if (m === 'auto') { ceilingIdx = 0; goodStreak = badStreak = 0; warm = 0; } else applyQuality(m);
  updateQLabel();
}
applyQuality(cur);
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); applyQuality(cur); });

const snapHz = (f) => [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a));
let hz = 60, fps = 60, fpsFrames = 0, fpsTime = 0, warm = 0, ceilingIdx = 0, goodStreak = 0, badStreak = 0;
const dts = [];
function autoTune() {
  const idx = ORDER.indexOf(cur), target = Math.min(hz, 90);
  if (fps < target * 0.85) { goodStreak = 0; if (++badStreak >= 2 && idx < ORDER.length - 1) { applyQuality(ORDER[idx + 1]); ceilingIdx = Math.max(ceilingIdx, idx + 1); badStreak = 0; warm = 1.5; } }
  else { badStreak = 0; if (fps >= target * 0.97 && idx > ceilingIdx) { if (++goodStreak >= 4) { applyQuality(ORDER[idx - 1]); goodStreak = 0; warm = 1.5; } } else goodStreak = 0; }
}

// ---------------- speed test ----------------
const benchEl = document.getElementById('bench');
let bench = null;
function startBench() {
  if (bench) return;
  if (!ui.state.playing) { document.getElementById('start').hidden = true; ui.state.playing = true; startGame(ui.sel); }
  bench = { list: ['high', 'medium', 'low'], i: 0, t: 0, times: [], results: [], prevCur: cur };
  beginBenchStep();
}
function beginBenchStep() {
  bench.t = 0; bench.times = []; applyQuality(bench.list[bench.i]); player.spawn(world.spawns.amdavad);
  benchEl.hidden = false; benchEl.innerHTML = `<b>Testing speed…</b><br>${PRESETS[bench.list[bench.i]].label} (${bench.i + 1} of ${bench.list.length}), about ${(bench.list.length - bench.i) * 6} s left`;
}
function benchFrame(dt, inp) {
  bench.t += dt; inp.throttle = 1; inp.steer = -0.3;
  if (bench.t > 1.5) bench.times.push(dt);
  if (bench.t > 6.5) {
    const s = [...bench.times].sort((a, b) => a - b), total = bench.times.reduce((a, b) => a + b, 0), p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
    bench.results.push({ name: bench.list[bench.i], fps: Math.round(bench.times.length / total), worst: Math.round(1 / p99) });
    if (++bench.i < bench.list.length) beginBenchStep(); else finishBench();
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function finishBench() {
  player.spawn(world.spawns[ui.sel.spot] || world.spawns.amdavad);
  const target = Math.min(hz, 90) * 0.9, best = bench.results.find((r) => r.fps >= target) || bench.results[bench.results.length - 1];
  const using = mode === 'auto' ? best.name : bench.prevCur;
  applyQuality(using); if (mode === 'auto') { ceilingIdx = ORDER.indexOf(best.name); warm = 0; }
  window.__benchResult = { hz, gpu: gpuName, software: SOFTWARE, results: bench.results, using };
  benchEl.innerHTML = `<b>Speed test</b><br>Screen: ${hz} Hz${gpuName ? `<br><small>${esc(gpuName)}</small>` : ''}<br>`
    + bench.results.map((r) => `${PRESETS[r.name].label}: <b>${r.fps} FPS</b> <small>(slowest frames ${r.worst})</small>`).join('<br>')
    + `<br>Now using <b>${PRESETS[using].label}</b>${mode === 'auto' ? '' : ' (your pick)'}<br><button id="benchClose">OK</button>`;
  document.getElementById('benchClose').addEventListener('click', () => { benchEl.hidden = true; });
  bench = null; updateQLabel();
}

// ---------------- speed lines overlay ----------------
const fx = document.getElementById('fx'), fctx = fx.getContext('2d');
let fxDirty = false;
function drawSpeedLines(intensity) {
  const w = Math.floor(window.innerWidth / 2), h = Math.floor(window.innerHeight / 2);
  if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
  if (intensity < 0.03) { if (fxDirty) { fctx.clearRect(0, 0, w, h); fxDirty = false; } return; }
  fctx.clearRect(0, 0, w, h); fxDirty = true;
  const cx = w / 2, cy = h * 0.45, R = Math.hypot(w, h) * 0.6, n = Math.floor(24 + 46 * Math.min(1, intensity));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r1 = R * (0.55 + Math.random() * 0.3), wd = 0.004 + Math.random() * 0.01;
    fctx.fillStyle = i % 4 === 0 ? `rgba(27,21,48,${0.35 * Math.min(1, intensity)})` : `rgba(255,255,255,${0.6 * Math.min(1, intensity)})`;
    fctx.beginPath(); fctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    fctx.lineTo(cx + Math.cos(a - wd) * R * 1.2, cy + Math.sin(a - wd) * R * 1.2); fctx.lineTo(cx + Math.cos(a + wd) * R * 1.2, cy + Math.sin(a + wd) * R * 1.2); fctx.fill();
  }
}

// ---------------- your hero talks back ----------------
// When someone nearby says something to you, your hero answers in their own style a moment later.
const talkBack = { cd: 0, pending: null };
function heard(tone, pos) {
  if (!player || !player.enabled || menuCam || talkBack.pending || talkBack.cd > 0) return;
  if (Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) > 18) return;
  talkBack.pending = { tone, t: 0.8 };
}
function updateTalkBack(dt) {
  talkBack.cd -= dt;
  const p = talkBack.pending; if (!p) return;
  if ((p.t -= dt) > 0) return;
  talkBack.pending = null; talkBack.cd = 2.2;
  const h = Math.max(0, (player.model.height || 1) - 1.1);
  ui.say(replyFor(player.charId, p.tone, lang.strong), player.pos.clone().add(V(0, h + 0.2, 0)), 'me');
}

// ---------------- game flow ----------------
let paused = false, menuCam = true, menuT = 0;
function startGame(sel) {
  audio.unlock();
  player.setRide(sel.ride, sel.char);
  player.spawn(world.spawns[sel.spot] || world.spawns.amdavad);
  player.enabled = true; menuCam = false; paused = false;
  ui.setScore(player.score); ui.flash(world.spawns[sel.spot]?.name.toUpperCase() || 'CHALO!', 'info');
  ui.rideHint(player.stats);
}

// shopkeepers and stall owners call out when you come close
let shopGap = 0;
function shopTalk(dt) {
  shopGap -= dt; if (!world.shops || !player.enabled) return;
  for (const s of world.shops) {
    s.cd -= dt;
    if (shopGap > 0 || s.cd > 0 || Math.abs(player.speed) > 16) continue;
    const dx = player.pos.x - s.x, dz = player.pos.z - s.z;
    if (dx * dx + dz * dz < s.r * s.r) { ui.say(pick(s.lines), V(s.x, 3, s.z), 'talk', 'polite'); s.cd = 9; shopGap = 1.6; }
  }
}
// riding through a monsoon puddle splashes the people nearby
let splashCd = 0, clockT = 0;
function splashCheck(dt) {
  splashCd -= dt;
  if (splashCd > 0 || !player.enabled || Math.abs(player.speed) < 6 || !player.grounded) return;
  if (!env.puddleAt(player.pos.x, player.pos.z)) return;
  splashCd = 1.5; audio.splash(); ui.flash('CHHAPAAK!', 'info'); ui.impact(false);
  const p = crowd.peds.find((q) => !q.off && q.state === 'walk' && q.pos.distanceTo(player.pos) < 6);
  if (p) ui.say(p.mood === 'rude' && lang.strong ? 'Abey chutiye, keechad uda diya!' : p.mood === 'sarcastic' ? 'Wah, free mein nahla diya!' : 'Arre bhaiya, kapde ganda ho gaye!', p.pos, p.mood === 'rude' ? 'rude' : 'talk', p.mood);
}

let last = performance.now(), frames = 0, elapsed = 0;
const blank = { throttle: 0, steer: 0, pitch: 0, boost: false, stunt: false, pressed: {}, lookX: 0, lookY: 0, zoom: 0 };
function tick(now) {
  now = now ?? performance.now();
  const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 20); last = now; elapsed += dt;
  const inp = ui.playing ? ui.readInput() : blank;
  if (bench) benchFrame(dt, inp);
  if (!paused) {
    if (menuCam) {
      menuT += dt; const sp = world.spawns[ui.sel.spot] || world.spawns.amdavad;
      camera.position.set(sp.pos.x + Math.sin(menuT * 0.12) * 34, 16, sp.pos.z + Math.cos(menuT * 0.12) * 34); camera.lookAt(sp.pos.x, 3, sp.pos.z);
    } else if (!match.update(dt, player, inp, camera)) {
      if (inp.pressed.kite && !kitePlay.active && player.type === 'walk' && player.grounded && !player.crashed) kitePlay.start(player, progress.kite || 'basic');
      if (kitePlay.update(dt, player, inp)) {   // flying a kite: stand still, hands up, face the kite
        player.update(dt, blank, camera); const h = kitePlay.camera(camera, player); player.heading = player.vHead = h; player.nohandT = 0.3;
      } else player.update(dt, inp, camera);
      if (kitePlay.active && player.type !== 'walk') kitePlay.stop();
    }
    ui.setKiteBtn(ui.playing && player.type === 'walk' && player.grounded && !kitePlay.active && !match.active);
    if (progress.snackT > 0 && (progress.snackT -= dt) <= 0) ui.flash('CHAI KHATAM', 'info');
    ui.setSnackBtn(ui.playing && progress.snackT <= 0 && Math.abs(player.speed) < 3 && !kitePlay.active && world.shops.some((sh) => Math.hypot(sh.x - player.pos.x, sh.z - player.pos.z) < sh.r + 2));
    ui.setMatchBtn(!!match.near && !match.active && ui.playing);
    ui.clearPressed(); updateTalkBack(dt);
    crowd.update(dt, player); traffic.update(dt, player); animals.update(dt, player);
    for (const f of world.anim) f(dt, player.pos);
    world.updateGhosts(camera.position.x, camera.position.z, scene.fog.far);
    updateKites(elapsed); updatePetals(dt, elapsed);
    const z = world.zoneAt(player.pos.x, player.pos.z); if (z && !menuCam) ui.setZone(z.label);
    if (!match.active) { missions.update(dt); police.update(dt, camera); } else if (audio.sirenLevel) audio.sirenLevel(0);
    player.cullParked(dt, player.pos); player.updateWrecks(dt); player.damage.update(dt, player.pos.x, player.pos.z);
    minimap.update(dt); minimap.frame(dt);
    fest.update(dt, env);
    splashCheck(dt); shopTalk(dt);
  }
  env.apply(dt, player, camera);
  if (world.indoorAt && world.indoorAt(player.pos.x, player.pos.z)) { scene.fog.near = Math.max(scene.fog.near, 260); scene.fog.far = Math.max(scene.fog.far, 900); }   // indoors: no haze, the whole hall is clear
  if (player.pos.y > 25) { const k = 1 + Math.min(3, (player.pos.y - 25) / 50); scene.fog.far *= k; scene.fog.near *= k; }   // see further when flying high sunLight.target.position.copy(player.pos);
  clockT -= dt; if (clockT <= 0) { clockT = 1; ui.setClock(new Date(), env); if (player.enabled) progress.run(player.score); }
  sky.position.copy(camera.position); skyBits.position.copy(camera.position);
  ui.tick(dt); ui.updateBubbles(camera, dt);
  drawSpeedLines(PRESETS[cur].lines && !paused && !menuCam ? Math.max((Math.abs(player.speed) - player.stats.max * 0.85) / 8, 0) : 0);
  if (composer && PRESETS[cur].post) composer.render(dt); else renderer.render(scene, camera);
  frames++; fpsFrames++; fpsTime += dt; warm += dt;
  if (dts.length < 120) { dts.push(dt); if (dts.length === 120) { const s = [...dts].sort((a, b) => a - b); hz = Math.max(60, snapHz(1 / s[12])); } }
  if (fpsTime >= 1) {
    fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0;
    if (!bench && mode === 'auto' && warm > 2.5 && !paused) autoTune();
    ui.setFps(`${Math.round(fps)} FPS · ${hz} Hz · ${PRESETS[cur].label}`);
  }
}
if (SOFTWARE) ui.hint('This browser is drawing 3D without the graphics card, so it will be slow. Turning on hardware acceleration in the browser settings fixes it.');
renderer.setAnimationLoop(tick);
requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__loaded) window.__loaded(); }));   // hide the loading screen once the first frames are drawn
ready = true; void ready;
if (/[?&]bench/.test(window.location.search)) startBench();

window.__game = { minimap, kitePlay, progress,
  player, crowd, traffic, animals, world, match, talkBack, env, missions, police, fest, progress, ui, renderer, scene, camera, startGame, startBench,
  get fps() { return fps; }, get hz() { return hz; }, get quality() { return cur; }, get mode() { return mode; }, setMode, get benching() { return !!bench; },
};

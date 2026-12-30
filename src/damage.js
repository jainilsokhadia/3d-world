// Property damage: hit things hard and they show it. Lamp posts and trees get knocked over, walls crack and
// spit out chunks, and a little while later the city quietly fixes everything again.
import * as THREE from 'three';
import { V, rand } from './core.js';

const REPAIR = 35;   // seconds before a broken thing is put right

function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext && c.getContext('2d');
  if (!g) return null;
  g.clearRect(0, 0, 128, 128);
  // dark dent in the middle, then jagged cracks running out of it
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 34);
  rg.addColorStop(0, 'rgba(30,24,40,.75)'); rg.addColorStop(1, 'rgba(30,24,40,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(25,20,35,.9)'; g.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    let a = (k / 9) * Math.PI * 2 + Math.random() * 0.5, x = 64, y = 64, w = 3.2;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s++) { a += (Math.random() - 0.5) * 0.9; const l = 5 + Math.random() * 7; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineWidth = w; g.lineTo(x, y); w *= 0.78; }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createDamage(scene, W) {
  const D = { cracks: [], down: [], bits: [] };
  const tex = crackTexture();
  const crackMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true });
  const crackGeo = new THREE.PlaneGeometry(1, 1);
  // flying chunks of wall: one instanced mesh, recycled
  const N = 90, bitGeo = new THREE.BoxGeometry(0.28, 0.2, 0.24);
  const bitMesh = new THREE.InstancedMesh(bitGeo, new THREE.MeshLambertMaterial({ color: 0xb9ad9c }), N);
  bitMesh.frustumCulled = false; bitMesh.count = 0; scene.add(bitMesh);
  for (let i = 0; i < N; i++) D.bits.push({ t: 0, p: V(), v: V(), r: V(), s: 1 });
  let bitI = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(), ax = V();

  D.chunks = (x, y, z, nx, nz, n) => {
    for (let k = 0; k < n; k++) {
      const b = D.bits[bitI++ % N]; b.t = rand(1.4, 2.4); b.p.set(x + rand(-0.5, 0.5), y + rand(-0.4, 0.6), z + rand(-0.5, 0.5));
      b.v.set(nx * rand(2, 7) + rand(-2.5, 2.5), rand(2, 7), nz * rand(2, 7) + rand(-2.5, 2.5)); b.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); b.s = rand(0.6, 1.6);
    }
  };

  // a wall took a hit at (x, y, z), facing out along (nx, nz); impact is the speed into it in m/s
  D.hitWall = (x, y, z, nx, nz, impact) => {
    const size = Math.min(4.5, 1.1 + impact * 0.09);
    let c = D.cracks.find((k) => k.m.position.distanceToSquared(V(x, y, z)) < 1.2);
    if (!c) {
      if (D.cracks.length >= 24) { const old = D.cracks.shift(); scene.remove(old.m); old.m.material.dispose(); }
      const m = new THREE.Mesh(crackGeo, crackMat.clone()); m.renderOrder = 2;
      m.position.set(x + nx * 0.03, y, z + nz * 0.03); m.lookAt(x + nx, y, z + nz); m.rotateZ(rand(0, 6));
      m.scale.setScalar(size); scene.add(m); c = { m, t: 0 }; D.cracks.push(c);
    } else c.m.scale.setScalar(Math.min(5.5, c.m.scale.x + size * 0.35));
    c.t = 0;
    D.chunks(x + nx * 0.3, y, z + nz * 0.3, nx, nz, Math.min(16, 3 + Math.round(impact / 2.5)));
  };

  // knock over a lamp post or a tree that was driven into
  D.knock = (p, dx, dz, impact) => {
    if (!p.brk || p.fallen) return false;
    p.fallen = true; p.top0 = p.top; p.top = -1; p.t = 0;
    const l = Math.hypot(dx, dz) || 1; ax.set(dz / l, 0, -dx / l);
    const ang = p.brk.kind === 'tree' ? Math.min(0.9, 0.35 + impact * 0.03) : Math.min(1.45, 0.6 + impact * 0.05);
    const rot = new THREE.Matrix4().makeRotationAxis(ax, -ang);
    const piv = new THREE.Matrix4().makeTranslation(p.x, 0, p.z).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z));
    p.brk.base = p.brk.meshes.map((mesh) => { const b = new THREE.Matrix4(); mesh.getMatrixAt(p.brk.i, b); return b; });
    p.brk.meshes.forEach((mesh, k) => { m4.copy(piv).multiply(p.brk.base[k]); mesh.setMatrixAt(p.brk.i, m4); mesh.instanceMatrix.needsUpdate = true; });
    D.down.push(p);
    D.chunks(p.x, 0.6, p.z, dx / l, dz / l, 4);
    return true;
  };

  D.update = (dt, px, pz) => {
    // crumbs
    let live = 0;
    for (const b of D.bits) {
      if (b.t <= 0) continue;
      b.t -= dt; b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt);
      const gh = W.heightAt ? W.heightAt(b.p.x, b.p.z, b.p.y) : 0;
      if (b.p.y < gh + 0.08) { b.p.y = gh + 0.08; b.v.y *= -0.3; b.v.x *= 0.6; b.v.z *= 0.6; }
      else b.r.x += dt * 9;
      const k = Math.min(1, b.t * 3) * b.s;
      m4.compose(b.p, q.setFromEuler(e.set(b.r.x, b.r.y, b.r.z)), sc.set(k, k, k)); bitMesh.setMatrixAt(live++, m4);
    }
    bitMesh.count = live; if (live) bitMesh.instanceMatrix.needsUpdate = true;
    // cracks fade away: the wall is fixed
    for (let i = D.cracks.length - 1; i >= 0; i--) {
      const c = D.cracks[i]; c.t += dt;
      const f = c.t < REPAIR ? 1 : 1 - (c.t - REPAIR) / 4;
      if (f <= 0) { scene.remove(c.m); c.m.material.dispose(); D.cracks.splice(i, 1); } else c.m.material.opacity = f;
    }
    // fallen lamps and trees are stood back up once nobody is looking (you're a little way off)
    for (let i = D.down.length - 1; i >= 0; i--) {
      const p = D.down[i]; p.t += dt;
      if (p.t < REPAIR || Math.hypot(p.x - px, p.z - pz) < 30) continue;
      p.brk.meshes.forEach((mesh, k) => { mesh.setMatrixAt(p.brk.i, p.brk.base[k]); mesh.instanceMatrix.needsUpdate = true; });
      p.top = p.top0; p.fallen = false; D.down.splice(i, 1);
    }
  };
  D.repairAll = () => { for (const c of D.cracks) c.t = REPAIR + 4; for (const p of D.down) p.t = REPAIR; };
  return D;
}

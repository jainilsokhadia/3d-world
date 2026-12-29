// Japanese-style English lettering: English words written with Japanese characters that look like Latin letters.
// At a glance it reads as Japanese; look again and it says the English word (ｶヨ丂ﾉ = DESI).
import * as THREE from 'three';

const JP = { A: 'ﾑ', B: '乃', C: '匚', D: 'ｶ', E: 'ヨ', F: 'ｷ', G: 'ム', H: '廾', I: 'ﾉ', J: 'ﾌ', K: 'ズ', L: 'ﾚ', M: '爪', N: '刀', O: 'の', P: 'ｱ', Q: 'ゐ', R: '尺', S: '丂', T: 'ｲ', U: 'ひ', V: '√', W: '山', X: 'ﾒ', Y: 'ﾘ', Z: '乙' };
export const jp = (text) => text.toUpperCase().split('').map((ch) => JP[ch] || ch).join('');
export const JP_FONT = '"Dela Gothic One", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';

// One shared texture for every shop sign and billboard, so a whole street of signs costs a single draw.
export function createSignAtlas() {
  const COLS = 8, ROWS = 16, TW = 256, TH = 128;   // 128 signs in one 2048 x 2048 texture
  const canvas = document.createElement('canvas'); canvas.width = COLS * TW; canvas.height = ROWS * TH;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
  mat.userData.noShadow = true;
  const keys = new Map();
  let n = 0;
  // draw one sign: big Japanese-style word on top, the plain English underneath in small letters
  function tile(text, bg = '#ff3d7f', fg = '#ffffff', sub = true) {
    const key = text + bg + fg + sub; if (keys.has(key)) return keys.get(key);
    const i = Math.min(n++, COLS * ROWS - 1), x0 = (i % COLS) * TW, y0 = Math.floor(i / COLS) * TH;
    if (ctx && ctx.fillRect) {
      ctx.save(); ctx.translate(x0, y0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, TW, TH);
      ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, TW - 8, TH - 8);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const word = jp(text), words = word.split(' ');
      const lines = word.length > 9 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [word];
      const longest = Math.max(...lines.map((l) => l.length)), size = Math.min(54, Math.floor((TW - 30) / Math.max(1, longest) * 1.05), lines.length > 1 ? 40 : 54);
      ctx.font = `${size}px ${JP_FONT}`;
      const top = sub ? TH / 2 - 10 : TH / 2;
      lines.forEach((l, k) => { const y = top + (k - (lines.length - 1) / 2) * (size + 2); ctx.lineWidth = 7; ctx.strokeStyle = '#1b1530'; ctx.strokeText(l, TW / 2, y); ctx.fillStyle = fg; ctx.fillText(l, TW / 2, y); });
      if (sub) { ctx.font = '20px "Bangers", "Arial Black", sans-serif'; const bw = Math.min(TW - 20, Math.max(156, (ctx.measureText ? ctx.measureText(text.toUpperCase()).width : 140) + 20)); ctx.fillStyle = '#1b1530'; ctx.fillRect(TW / 2 - bw / 2, TH - 32, bw, 22); ctx.fillStyle = '#fff'; ctx.fillText(text.toUpperCase(), TW / 2, TH - 20); }
      ctx.restore(); tex.needsUpdate = true;
    }
    const uv = { u0: x0 / canvas.width, u1: (x0 + TW) / canvas.width, v0: 1 - (y0 + TH) / canvas.height, v1: 1 - y0 / canvas.height };
    keys.set(key, uv); return uv;
  }
  // a sign board: a plane that shows one tile
  function board(text, w, h, opts = {}) {
    const t = tile(text, opts.bg, opts.fg, opts.sub !== false);
    const geo = new THREE.PlaneGeometry(w, h), a = geo.attributes.uv;
    for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k) ? t.u1 : t.u0, a.getY(k) ? t.v1 : t.v0);
    return new THREE.Mesh(geo, mat);
  }
  return { tile, board, mat, tex, canvas, get used() { return n; }, max: COLS * ROWS };
}

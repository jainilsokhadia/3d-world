// Japanese-style English lettering: English words written with Japanese characters that look like Latin letters.
// At a glance it reads as Japanese; look again and it says the English word (ｶヨ丂ﾉ = DESI).
import * as THREE from 'three';

const JP = { A: 'ﾑ', B: '乃', C: '匚', D: 'ｶ', E: 'ヨ', F: 'ｷ', G: 'ム', H: '廾', I: 'ﾉ', J: 'ﾌ', K: 'ズ', L: 'ﾚ', M: '爪', N: '刀', O: 'の', P: 'ｱ', Q: 'ゐ', R: '尺', S: '丂', T: 'ｲ', U: 'ひ', V: '√', W: '山', X: 'ﾒ', Y: 'ﾘ', Z: '乙' };
export const jp = (text) => text.toUpperCase().split('').map((ch) => JP[ch] || ch).join('');
export const JP_FONT = '"Dela Gothic One", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
export const HI_FONT = '800 "Baloo 2", "Noto Sans Devanagari", "Mangal", sans-serif';
// Hindi for the words on signs and shop boards
export const HINDI = {
  'City Mall': 'सिटी मॉल', Cinema: 'सिनेमा', 'Food Court': 'फ़ूड कोर्ट', 'Big Sale': 'बड़ी सेल', Shoes: 'जूते', Parking: 'पार्किंग', 'Ice Cream': 'आइसक्रीम', Coffee: 'कॉफ़ी',
  'Pav Bhaji': 'पाव भाजी', 'Pani Puri': 'पानी पूरी', 'Vada Pav': 'वड़ा पाव', Dosa: 'डोसा', Chai: 'चाय', Chaat: 'चाट', Momos: 'मोमोज़', Biryani: 'बिरयानी', Kulfi: 'कुल्फ़ी',
  Juice: 'जूस', Pizza: 'पिज़्ज़ा', Gola: 'बर्फ़ का गोला', Restaurant: 'रेस्टोरेंट', Dhaba: 'ढाबा', Sweets: 'मिठाई', Bakery: 'बेकरी', Thali: 'थाली', Cafe: 'कैफ़े', 'Biryani House': 'बिरयानी हाउस',
  'Food Street': 'खाऊ गली', Jeans: 'जींस', Sarees: 'साड़ियाँ', Kurtas: 'कुर्ते', 'T-Shirts': 'टी-शर्ट', Bags: 'बैग', Jewellery: 'गहने', Sale: 'सेल', Boutique: 'बुटीक', Fashion: 'फ़ैशन',
  Style: 'स्टाइल', Trends: 'ट्रेंड्स', 'Desi Look': 'देसी लुक', 'Fashion Street': 'फ़ैशन स्ट्रीट', Hospital: 'अस्पताल', Emergency: 'आपातकालीन', Pharmacy: 'दवाखाना', 'Ferris Wheel': 'बड़ा झूला',
  Carousel: 'घोड़ा झूला', 'Bounce Pads': 'उछल पैड', 'Skate Bowl': 'स्केट बाउल', 'Ring Toss': 'रिंग टॉस', 'Balloon Shoot': 'गुब्बारा निशाना', 'Lucky Draw': 'लकी ड्रॉ', Popcorn: 'पॉपकॉर्न',
  'Cotton Candy': 'बुढ़िया के बाल', 'Drop Tower': 'ड्रॉप टावर', 'Bumper Cars': 'टक्कर गाड़ी', 'Sky Ramp': 'स्काई रैंप', 'Fun Zone': 'मस्ती ज़ोन', Playground: 'खेल का मैदान', Bhutta: 'भुट्टा',
  Balloons: 'गुब्बारे', 'City Park': 'सिटी पार्क', 'Medical College': 'मेडिकल कॉलेज', 'Staff Quarters': 'स्टाफ़ क्वार्टर',
};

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
  // style: 'jp' (Japanese-style English), 'hi' (Hindi) or 'en' (plain English)
  function tile(text, bg = '#ff3d7f', fg = '#ffffff', sub = true, style = 'jp') {
    if (style === 'hi' && !HINDI[text]) style = 'en';
    const key = text + bg + fg + sub + style; if (keys.has(key)) return keys.get(key);
    if (n >= COLS * ROWS) { for (const [k, v] of keys) if (k.startsWith(text)) return v; return keys.values().next().value; }   // full: reuse a sign with the same words
    const i = n++, x0 = (i % COLS) * TW, y0 = Math.floor(i / COLS) * TH;
    if (ctx && ctx.fillRect) {
      ctx.save(); ctx.translate(x0, y0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, TW, TH);
      ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, TW - 8, TH - 8);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const shown = style === 'jp' ? jp(text) : style === 'hi' ? (HINDI[text] || text.toUpperCase()) : text.toUpperCase(), words = shown.split(' ');
      const wrap = shown.length > (style === 'hi' ? 12 : 9) && words.length > 1;
      const lines = wrap ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [shown];
      const subOn = sub && style !== 'en';
      const longest = Math.max(...lines.map((l) => l.length));
      const per = style === 'jp' ? 1.05 : style === 'hi' ? 1.5 : 1.7;   // rough width of a character, in font sizes
      const size = Math.min(style === 'hi' ? 60 : 56, Math.floor((TW - 30) / Math.max(1, longest) * per), lines.length > 1 ? (style === 'hi' ? 44 : 40) : 60);
      const fontOf = (px) => (style === 'jp' ? `${px}px ${JP_FONT}` : style === 'hi' ? `800 ${px}px "Baloo 2", "Noto Sans Devanagari", sans-serif` : `${px}px "Bangers", "Arial Black", sans-serif`);
      let size2 = size; ctx.font = fontOf(size2);
      if (ctx.measureText) while (size2 > 14 && Math.max(...lines.map((l) => ctx.measureText(l).width || 0)) > TW - 26) ctx.font = fontOf(size2 -= 2);   // shrink until it fits
      const top = subOn ? TH / 2 - 10 : TH / 2 + (style === 'hi' ? 4 : 0);
      lines.forEach((l, k) => { const y = top + (k - (lines.length - 1) / 2) * (size2 + 2); ctx.lineWidth = 7; ctx.strokeStyle = '#1b1530'; ctx.strokeText(l, TW / 2, y); ctx.fillStyle = fg; ctx.fillText(l, TW / 2, y); });
      if (subOn) { ctx.font = '20px "Bangers", "Arial Black", sans-serif'; const bw = Math.min(TW - 20, Math.max(156, (ctx.measureText ? ctx.measureText(text.toUpperCase()).width : 140) + 20)); ctx.fillStyle = '#1b1530'; ctx.fillRect(TW / 2 - bw / 2, TH - 32, bw, 22); ctx.fillStyle = '#fff'; ctx.fillText(text.toUpperCase(), TW / 2, TH - 20); }
      ctx.restore(); tex.needsUpdate = true;
    }
    const uv = { u0: x0 / canvas.width, u1: (x0 + TW) / canvas.width, v0: 1 - (y0 + TH) / canvas.height, v1: 1 - y0 / canvas.height };
    keys.set(key, uv); return uv;
  }
  // a sign board: a plane that shows one tile
  // 45% Japanese-style, the rest split evenly between Hindi and English (see styleAt)
  let turn = 0;
  function board(text, w, h, opts = {}) {
    const t = tile(text, opts.bg, opts.fg, opts.sub !== false, opts.style || styleAt(turn++));
    const geo = new THREE.PlaneGeometry(w, h), a = geo.attributes.uv;
    for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k) ? t.u1 : t.u0, a.getY(k) ? t.v1 : t.v0);
    return new THREE.Mesh(geo, mat);
  }
  return { tile, board, mat, tex, canvas, get used() { return n; }, max: COLS * ROWS };
}

// 45% Japanese-style, the other 55% alternating Hindi and English, spread evenly (also used for posters)
export const styleAt = (i) => {
  if (Math.floor((i + 1) * 0.45) > Math.floor(i * 0.45)) return 'jp';
  const others = i - Math.floor(i * 0.45);   // how many non-Japanese signs came before this one
  return others % 2 ? 'en' : 'hi';
};

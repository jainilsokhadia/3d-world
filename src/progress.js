// Coins, unlocks and best scores, kept on this device only (localStorage).
export const PRICES = { moto: 300, thumper: 500, lord: 400, dabba: 350, tempo: 600, jcb: 800, yacht: 700, cruise: 1200, heli: 600, jet: 900, airliner: 1200 };   // the rest are free
export const OUTFITS = {
  classic: { name: 'Classic', price: 0 },
  team: { name: 'Team blue', price: 150, top: 0x1f6fff, accent: 0xff9933 },
  holi: { name: 'Holi white', price: 200, top: 0xffffff, accent: 0xff3d7f },
  hoodie: { name: 'Anime hoodie', price: 250, top: 0x9b5de5, accent: 0xff7ad9 },
  gold: { name: 'Gold kurta', price: 400, top: 0xffc83d, accent: 0xb8860b },
};
export const OUTFIT_ORDER = ['classic', 'team', 'holi', 'hoodie', 'gold'];
// What else coins buy: ride upgrades (engine, grip), paint jobs, kites, and street snacks for a short boost
export const UPGRADE_PRICES = [120, 260, 450];   // levels 1, 2, 3
export const PAINTS = [0xff4f6d, 0x2ec4ff, 0xffd23f, 0x7ed957, 0x9b5de5, 0xff9933, 0x1b1530, 0xffffff, 0xc0392b, 0x40c4b0];
export const PAINT_PRICE = 60;
export const SNACK = { price: 20, secs: 60 };
const KEY = 'desi-progress';
export function createProgress() {
  let d = {};
  try { d = JSON.parse(window.localStorage.getItem(KEY) || '{}'); } catch (e) { d = {}; }
  const st = { coins: d.coins || 0, owned: d.owned || [], outfits: d.outfits || ['classic'], best: d.best || { combo: 0, run: 0 }, missions: d.missions || 0, up: d.up || {}, paints: d.paints || [], paint: d.paint ?? null, kites: d.kites || ['basic'], kite: d.kite || 'basic', snackT: 0, listeners: [] };
  const save = () => { try { window.localStorage.setItem(KEY, JSON.stringify({ coins: st.coins, owned: st.owned, outfits: st.outfits, best: st.best, missions: st.missions, up: st.up, paints: st.paints, paint: st.paint, kites: st.kites, kite: st.kite })); } catch (e) { /* private mode */ } st.listeners.forEach((f) => f()); };
  return Object.assign(st, {
    ownsRide: (id) => !PRICES[id] || st.owned.includes(id),
    ownsOutfit: (id) => st.outfits.includes(id),
    price: (kind, id) => (kind === 'ride' ? PRICES[id] || 0 : (OUTFITS[id] || {}).price || 0),
    buy(kind, id) {
      const p = st.price(kind, id), list = kind === 'ride' ? st.owned : st.outfits;
      if (list.includes(id) || st.coins < p) return false;
      st.coins -= p; list.push(id); save(); return true;
    },
    add(n) { if (n > 0 && st.snackT > 0) n *= 2; st.coins = Math.max(0, Math.round(st.coins + n)); save(); },   // a snack doubles what you earn for a minute
    spend(n) { if (st.coins < n) return false; st.coins -= n; save(); return true; },
    upgrade: (ride) => st.up[ride] || { eng: 0, grip: 0 },
    buyUpgrade(ride, part) {
      const u = { eng: 0, grip: 0, ...(st.up[ride] || {}) }, lvl = u[part] || 0; if (lvl >= UPGRADE_PRICES.length) return false;
      if (!st.spend(UPGRADE_PRICES[lvl])) return false; u[part] = lvl + 1; st.up[ride] = u; save(); return true;
    },
    pickPaint(col) {
      if (col !== null && !st.paints.includes(col)) { if (!st.spend(PAINT_PRICE)) return false; st.paints.push(col); }
      st.paint = col; save(); return true;
    },
    pickKite(id, price) {
      if (!st.kites.includes(id)) { if (!st.spend(price)) return false; st.kites.push(id); }
      st.kite = id; save(); return true;
    },
    combo(pts) { if (pts > st.best.combo) { st.best.combo = pts; save(); return true; } return false; },
    run(score) { if (score > st.best.run) { st.best.run = score; save(); return true; } return false; },
    missionDone() { st.missions++; save(); },
    onChange: (f) => st.listeners.push(f), save,
  });
}

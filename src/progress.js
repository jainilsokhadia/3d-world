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
const KEY = 'desi-progress';
export function createProgress() {
  let d = {};
  try { d = JSON.parse(window.localStorage.getItem(KEY) || '{}'); } catch (e) { d = {}; }
  const st = { coins: d.coins || 0, owned: d.owned || [], outfits: d.outfits || ['classic'], best: d.best || { combo: 0, run: 0 }, missions: d.missions || 0, listeners: [] };
  const save = () => { try { window.localStorage.setItem(KEY, JSON.stringify({ coins: st.coins, owned: st.owned, outfits: st.outfits, best: st.best, missions: st.missions })); } catch (e) { /* private mode */ } st.listeners.forEach((f) => f()); };
  return Object.assign(st, {
    ownsRide: (id) => !PRICES[id] || st.owned.includes(id),
    ownsOutfit: (id) => st.outfits.includes(id),
    price: (kind, id) => (kind === 'ride' ? PRICES[id] || 0 : (OUTFITS[id] || {}).price || 0),
    buy(kind, id) {
      const p = st.price(kind, id), list = kind === 'ride' ? st.owned : st.outfits;
      if (list.includes(id) || st.coins < p) return false;
      st.coins -= p; list.push(id); save(); return true;
    },
    add(n) { st.coins = Math.max(0, Math.round(st.coins + n)); save(); },
    combo(pts) { if (pts > st.best.combo) { st.best.combo = pts; save(); return true; } return false; },
    run(score) { if (score > st.best.run) { st.best.run = score; save(); return true; } return false; },
    missionDone() { st.missions++; save(); },
    onChange: (f) => st.listeners.push(f), save,
  });
}

// Stunt combos: short button sequences that turn a jump into a named stunt. Keys: T trick, J jump, S stunt,
// L / R steer left or right, U / D push forward or back, B boost (Shift). B combos are keyboard only.
export const STUNT_COMBOS = {
  two: [
    { seq: ['T', 'T'], name: 'DOUBLE TAILWHIP', what: 'Two whips in one jump', pts: 250 },
    { seq: ['D', 'D', 'T'], name: 'BACKFLIP WHIP', what: 'A backflip with a whip', fx: { flip: 1 }, pts: 400 },
    { seq: ['U', 'U', 'T'], name: 'FRONTFLIP FURY', what: 'A frontflip', fx: { flip: -1 }, pts: 420 },
    { seq: ['L', 'L', 'T'], name: '540 TORNADO', what: 'One and a half spins', fx: { spin: 1.5 }, pts: 380 },
    { seq: ['R', 'R', 'T'], name: '540 TORNADO', what: 'Same, spinning the other way', fx: { spin: -1.5 }, pts: 380 },
    { seq: ['S', 'T'], name: 'SEAT GRAB SUPERMAN', what: 'Superman with a no-hander', fx: { superman: true }, pts: 320 },
    { seq: ['B', 'D', 'D', 'D'], name: 'DOUBLE BACKFLIP', what: 'Two backflips (big air needed)', fx: { flip: 2, lift: 9 }, pts: 900, keys: true },
  ],
  car: [
    { seq: ['J', 'L', 'L'], name: 'BARREL BOMB', what: 'A full barrel roll', fx: { roll: 1 }, pts: 400 },
    { seq: ['J', 'R', 'R'], name: 'BARREL BOMB', what: 'Rolling the other way', fx: { roll: -1 }, pts: 400 },
    { seq: ['J', 'T', 'T'], name: 'BOLLYWOOD 360', what: 'A full flat spin', fx: { spin: 1 }, pts: 380 },
    { seq: ['J', 'D', 'D'], name: 'STUNTMAN BACKFLIP', what: 'A backflip in a car', fx: { flip: 1, lift: 8 }, pts: 600 },
    { seq: ['B', 'J', 'L', 'R'], name: 'ROLL SPIN MASALA', what: 'A roll and a spin together', fx: { roll: 1, spin: 1, lift: 8 }, pts: 900, keys: true },
  ],
  boat: [
    { seq: ['J', 'T', 'T'], name: 'DOLPHIN DOUBLE', what: 'Two backflips off a wave', fx: { flip: 2, lift: 9 }, pts: 700 },
    { seq: ['J', 'L', 'L'], name: 'LEHAR ROLL', what: 'A barrel roll over the water', fx: { roll: 1 }, pts: 400 },
    { seq: ['B', 'J', 'R', 'R'], name: 'TOOFAN TWIST', what: 'A roll with a spin', fx: { roll: -1, spin: 1, lift: 8 }, pts: 850, keys: true },
  ],
  foot: [
    { seq: ['J', 'T'], name: 'SIDE FLIP', what: 'A cartwheel flip in the air', fx: { roll: 1 }, pts: 200 },
    { seq: ['J', 'L', 'T'], name: 'TORNADO KICK', what: 'A spinning kick', fx: { spin: 1, kick: true }, pts: 260 },
    { seq: ['B', 'J', 'T', 'T'], name: 'NINJA TWIST', what: 'A spin and a side flip', fx: { spin: 1, roll: 1, lift: 7 }, pts: 500, keys: true },
  ],
};
STUNT_COMBOS.riksha = STUNT_COMBOS.car;
export const KEY_NAMES = { T: 'Q', J: 'Space', S: 'E', L: 'A', R: 'D', U: 'W', D: 'S', B: 'Shift' };

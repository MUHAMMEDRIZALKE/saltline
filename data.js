// Tuning tables. Distances are metres, angles radians, prices in-game dollars.
export const WEAPONS = {
  knife: { name: 'Gutting knife', slot: 3, melee: true, speed: 1, draw: .35 },
  pike: { name: 'Pike 9', slot: 2, price: 200, dmg: 27, rpm: 380, mag: 18, res: 72, reload: 1.9, spread: .006, move: .02, kick: .013, pen: .5, fall: .8, speed: .97, reward: 300, draw: .45, note: 'Light sidearm' },
  harrow: { name: 'Harrow .50', slot: 2, price: 700, dmg: 54, rpm: 210, mag: 7, res: 28, reload: 2.1, spread: .005, move: .06, kick: .04, pen: .85, fall: .85, speed: .93, reward: 300, draw: .55, note: 'Heavy sidearm' },
  brine: { name: 'Brine 12', slot: 1, price: 1100, dmg: 19, pellets: 9, rpm: 72, mag: 7, res: 28, reload: 3, spread: .04, move: .01, kick: .05, pen: .6, fall: .4, speed: .92, reward: 900, draw: .6, note: 'Shotgun' },
  wasp: { name: 'Wasp', slot: 1, price: 1250, auto: true, dmg: 25, rpm: 820, mag: 30, res: 120, reload: 2.2, spread: .009, move: .016, kick: .0085, pen: .6, fall: .72, speed: .95, reward: 600, draw: .5, note: 'Fast on the move' },
  kestrel: { name: 'Kestrel', slot: 1, price: 2700, auto: true, dmg: 32, rpm: 660, mag: 30, res: 90, reload: 2.5, spread: .0032, move: .05, kick: .0105, pen: .75, fall: .92, speed: .88, reward: 300, draw: .6, note: 'Assault rifle, steady' },
  drake: { name: 'Drake', slot: 1, price: 2900, auto: true, dmg: 37, rpm: 580, mag: 25, res: 75, reload: 2.6, spread: .0036, move: .06, kick: .0145, pen: .82, fall: .95, speed: .86, reward: 300, draw: .65, note: 'Assault rifle, hard kick' },
  merrow: { name: 'Merrow AR', slot: 1, price: 2300, auto: true, quiet: true, dmg: 27, rpm: 760, mag: 30, res: 120, reload: 2.2, spread: .0045, move: .032, kick: .0088, pen: .7, fall: .84, speed: .92, reward: 300, draw: .5, note: 'Assault rifle, silenced' },
  halyard: { name: 'Halyard AR', slot: 1, price: 2500, burst: 3, dmg: 33, rpm: 900, mag: 30, res: 90, reload: 2.4, spread: .0028, move: .045, kick: .0082, pen: .76, fall: .93, speed: .89, reward: 300, draw: .55, note: 'Assault rifle, 3-round burst' },
  corvane: { name: 'Corvane AR', slot: 1, price: 3100, auto: true, dmg: 42, rpm: 480, mag: 20, res: 80, reload: 2.8, spread: .003, move: .065, kick: .0165, ads: 26, pen: .85, fall: .97, speed: .84, reward: 300, draw: .7, note: 'Battle rifle, 2.5x sight' },
  longshore: { name: 'Longshore', slot: 1, price: 4600, dmg: 112, rpm: 42, mag: 5, res: 25, reload: 3.3, spread: .07, scoped: .0004, zoom: 17, move: .1, kick: .05, pen: .97, fall: .99, speed: .8, reward: 100, draw: .9, note: 'Scoped, one shot' },
  frag: { name: 'Frag', slot: 4, nade: true, price: 300, max: 1, speed: .97, draw: .3, note: 'Explodes after 1.7 s' },
  smoke: { name: 'Smoke', slot: 4, nade: true, price: 300, max: 1, speed: .97, draw: .3, note: 'Blocks sight for 15 s' },
  flash: { name: 'Flash', slot: 4, nade: true, price: 200, max: 2, speed: .97, draw: .3, note: 'Blinds anyone looking' },
};
export const GEAR = { armor: { name: 'Vest', price: 650, note: 'Body armor' }, helmet: { name: 'Vest and helmet', price: 1000, note: 'Body and head' }, kit: { name: 'Defuse kit', price: 400, note: 'Defuse in 4 s, not 8' } };
export const DIFF = [
  { react: .62, err: .085, settle: 1.5, turn: 4, head: .06 },
  { react: .36, err: .052, settle: 2.6, turn: 6.5, head: .2 },
  { react: .2, err: .03, settle: 4.2, turn: 10, head: .42 }];
export const NAMES = [['Inka', 'Moss', 'Pell'], ['Dray', 'Vireo', 'Otso', 'Kell']];
export const ROUTES = {
  A: [[[60, 56], [72, 49], [72, 33]], [[39, 40], [40, 29], [53, 29]], [[47, 38.6], [66, 39], [73, 34]]],
  B: [[[14, 55], [9, 46], [8.5, 37]], [[39, 41], [38, 24], [27, 19]], [[33, 43], [20, 41.5], [8.5, 37]]] };
// Defender posts: x, z, and a point to watch.
export const POSTS = {
  A: [[66, 9, 60, 29], [73, 14, 72, 32], [59, 18, 60, 30], [70, 21, 60, 29]],
  B: [[20, 8, 9, 26], [6, 9, 9, 25], [15.5, 11, 24, 19], [11, 9, 8.5, 26]],
  M: [[36, 13.4, 39, 40], [42, 17, 39, 42]] };
export const GUARD = { A: [[59, 29], [72, 28], [73, 14], [63, 9.5], [57, 24]], B: [[8.5, 27], [26, 19], [20, 21], [6, 13], [20, 8]] };
export const PLANT = { A: [[65.5, 15.5], [64.5, 13.5], [69, 14]], B: [[14.5, 15.5], [15.5, 17.5], [13.5, 12.6]] };

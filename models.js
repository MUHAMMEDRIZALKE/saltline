// Guns, hands and soldiers, all built from primitives and merged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const paint = (g, c) => { if (g.index) g = g.toNonIndexed(); col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const rb = (x, y, z, w, h, d, c, rx = 0, rz = 0, r) => { const g = new RoundedBoxGeometry(w, h, d, 2, r ?? Math.min(w, h, d) * .22); if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, c); };
const tube = (x, y, z, r, len, c, seg = 16, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return paint(g, c); };
const cap = (a, b, r, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 5, 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return paint(g, c); };
const ball = (x, y, z, r, c, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(1, sy, sz); g.translate(x, y, z); return paint(g, c); };

export const gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: 1.1 });
export const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 });

const K = '#23282b', S = '#5f686b', D = '#15181a', T = '#c9b088', TL = '#2f8f94', OR = '#e2663a', BR = '#7a4f33';
const rail = (z0, z1, y) => { const l = []; for (let z = z0; z < z1; z += .022) l.push(rb(0, y, z, .022, .01, .012, D)); return l; };
// Each entry: body parts, magazine parts, muzzle z, right and left hand positions.
const GUNS = {
  pike: () => ({ body: [rb(0, .03, -.05, .032, .036, .2, S), rb(0, .003, -.045, .028, .026, .18, K), tube(0, .034, -.155, .008, .02, D), rb(0, -.055, .03, .03, .1, .046, K, .22), rb(0, -.022, -.03, .012, .006, .05, K), rb(0, -.008, -.052, .008, .03, .008, K), rb(0, .053, -.14, .005, .01, .01, OR), rb(-.008, .053, .04, .006, .01, .01, D), rb(.008, .053, .04, .006, .01, .01, D), ...[0, 1, 2, 3].map(i => rb(0, .032, .008 + i * .01, .034, .028, .004, D))], mag: [rb(0, -.07, .034, .022, .1, .034, D, .22)], mz: -.17, r: [0, -.055, .03], l: [-.012, -.07, .015] }),
  harrow: () => ({ body: [rb(0, .035, -.085, .04, .046, .27, '#b9bcb8'), rb(0, .002, -.05, .034, .03, .2, K), tube(0, .04, -.225, .012, .03, D), rb(0, -.062, .035, .034, .115, .054, BR, .2), rb(0, -.026, -.035, .012, .006, .06, K), rb(0, .064, -.09, .02, .012, .24, S), rb(0, .075, -.2, .006, .012, .014, OR), ...[0, 1, 2].map(i => rb(0, .036, -.15 + i * .025, .042, .02, .008, D))], mag: [rb(0, -.08, .04, .025, .11, .038, D, .2)], mz: -.25, r: [0, -.06, .035], l: [-.012, -.075, .02] }),
  wasp: () => ({ body: [rb(0, .02, -.04, .042, .062, .3, K), rb(0, .03, -.24, .038, .044, .12, TL), tube(0, .03, -.33, .013, .09, D), rb(0, -.05, .03, .03, .095, .042, K, .25), rb(0, -.06, -.16, .026, .08, .032, K, -.12), rb(0, .02, .18, .012, .012, .16, S), rb(0, -.01, .262, .03, .09, .02, K), ...rail(-.18, .08, .056), rb(0, .078, -.02, .032, .034, .05, K), tube(0, .08, -.046, .011, .004, '#8fd6d8')], mag: [rb(0, -.075, -.055, .024, .15, .036, D, -.06)], mz: -.38, r: [0, -.05, .03], l: [0, -.055, -.16] }),
  brine: () => ({ body: [rb(0, .02, 0, .044, .07, .24, K), tube(0, .034, -.32, .014, .44, S), tube(0, .006, -.28, .012, .36, D), rb(0, .006, -.27, .042, .042, .16, BR), rb(0, -.045, .1, .032, .09, .045, BR, .5), rb(0, -.012, .24, .036, .08, .22, BR, .12), rb(0, .02, -.02, .046, .02, .06, S), rb(0, .055, -.53, .006, .012, .01, OR), ...[0, 1, 2, 3].map(i => tube(.03, .02, -.05 + i * .001, .009, .05, i % 2 ? OR : '#c9a24b', 10))], mag: [rb(0, .006, -.27, .046, .046, .15, BR)], mz: -.55, r: [0, -.045, .1], l: [0, -.012, -.27] }),
  kestrel: () => ({ body: [rb(0, .02, 0, .044, .075, .28, K), rb(0, .028, -.26, .046, .054, .26, T), ...[0, 1, 2, 3, 4].map(i => rb(0, .028, -.17 - i * .042, .05, .018, .022, D)), tube(0, .03, -.45, .009, .16, S), tube(0, .03, -.545, .015, .06, D), rb(0, -.05, .07, .03, .1, .044, K, .28), rb(0, .026, .2, .026, .03, .14, S), rb(0, -.002, .29, .036, .1, .11, T, .06), rb(0, -.012, .352, .038, .12, .016, D), ...rail(-.36, .13, .064), rb(0, .088, -.02, .04, .044, .07, K), tube(0, .09, -.057, .015, .004, '#ffb09a'), tube(0, .09, .017, .015, .004, D), rb(0, .082, -.36, .006, .03, .01, D), rb(.024, .03, .02, .006, .02, .07, S), rb(.026, .0, .04, .008, .01, .012, TL)], mag: [rb(0, -.06, -.065, .026, .09, .056, D, -.1), rb(0, -.12, -.077, .026, .07, .054, D, -.28)], mz: -.58, r: [0, -.05, .07], l: [0, -.002, -.27] }),
  drake: () => ({ body: [rb(0, .016, .02, .046, .07, .3, S), rb(0, .052, .02, .038, .024, .27, K), rb(0, .018, -.24, .046, .05, .2, BR), rb(0, .056, -.23, .032, .024, .19, BR), tube(0, .024, -.42, .011, .2, K), tube(0, .058, -.38, .008, .14, S), rb(0, .066, -.47, .008, .06, .016, K), tube(0, .024, -.545, .016, .07, D, 8), rb(0, -.05, .1, .032, .1, .042, BR, .3), rb(0, -.012, .28, .036, .085, .22, BR, .14), rb(0, -.027, .392, .038, .11, .014, D), rb(0, .075, -.1, .016, .014, .05, K), rb(.028, .03, .03, .014, .012, .03, '#ddd')], mag: [rb(0, -.05, -.05, .026, .08, .052, OR, .12), rb(0, -.108, -.07, .026, .08, .05, OR, .42), rb(0, -.155, -.105, .026, .06, .046, OR, .7)], mz: -.59, r: [0, -.05, .1], l: [0, -.005, -.25] }),
  longshore: () => ({ body: [rb(0, .01, .02, .05, .08, .36, TL), rb(0, .005, -.24, .046, .05, .22, TL), tube(0, .034, -.5, .013, .5, K), tube(0, .034, -.77, .021, .08, D, 10), rb(0, -.06, .12, .034, .11, .05, K, .3), rb(0, -.01, .32, .04, .1, .26, TL, .08), rb(0, .05, .33, .03, .03, .14, K), rb(0, -.02, .456, .042, .13, .02, D), tube(0, .112, -.02, .02, .26, K, 20), tube(0, .112, -.18, .031, .08, K, 20, .024), tube(0, .112, .13, .026, .06, K, 20), tube(0, .112, -.222, .026, .004, '#6fb7c9', 20), rb(0, .078, -.08, .02, .04, .024, K), rb(0, .078, .05, .02, .04, .024, K), tube(0, .14, -.02, .011, .02, S), cap([.03, .03, .1], [.075, .01, .12], .007, S), ball(.08, .006, .122, .013, D)], mag: [rb(0, -.05, -.03, .03, .07, .09, D)], mz: -.81, r: [0, -.06, .12], l: [0, -.02, -.24] }),
  knife: () => ({ body: [rb(0, 0, .03, .024, .03, .12, BR, 0, 0, .008), rb(0, 0, -.036, .02, .05, .014, S), rb(0, .004, -.13, .005, .03, .18, '#cfd6d6', 0, 0, .002), rb(0, .008, -.225, .005, .02, .04, '#cfd6d6', .35, 0, .002), ...[0, 1, 2].map(i => rb(0, 0, .0 + i * .03, .027, .006, .008, D))], mag: [], mz: -.25, r: [0, -.004, .04], l: null }),
  frag: () => ({ body: [ball(0, 0, 0, .038, '#47584a', 1.15), rb(0, .05, 0, .022, .026, .022, S), rb(.016, .035, 0, .006, .06, .016, S, 0, .25), ...[-1, 0, 1].map(i => { const g = new THREE.TorusGeometry(.037 * Math.cos(i * .5), .0035, 6, 20); g.rotateX(Math.PI / 2); g.translate(0, i * .02, 0); return paint(g, '#2c382e'); })], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
  smoke: () => ({ body: [paint(new THREE.CylinderGeometry(.029, .029, .11, 20), '#c9d2cf'), paint(new THREE.CylinderGeometry(.0295, .0295, .02, 20), TL), rb(0, .068, 0, .022, .026, .022, S), rb(.018, .05, 0, .006, .06, .016, S, 0, .2)], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
  flash: () => ({ body: [paint(new THREE.CylinderGeometry(.026, .026, .1, 8), '#39464a'), paint(new THREE.CylinderGeometry(.0265, .0265, .015, 8), '#f0d27a'), rb(0, .06, 0, .022, .026, .022, S), rb(.018, .045, 0, .006, .06, .016, S, 0, .2)], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
};
const cache = {};
export function gunGeo(id) { if (!cache[id]) { const g = GUNS[id](); cache[id] = { ...g, body: mergeGeometries(g.body), mag: g.mag.length ? mergeGeometries(g.mag) : null }; } return cache[id]; }

const SIDE = { T: { cloth: '#8f4632', dark: '#3a2b28', vest: '#5d4438', gear: '#a8744c', helm: '#6d3728', skin: '#b98262', acc: '#ff8a4c' }, C: { cloth: '#2d6067', dark: '#1d3338', vest: '#24434a', gear: '#7f9a94', helm: '#d5dcd6', skin: '#c08d6c', acc: '#5fe0dc' } };
function handGeo(p, c, left) {
  const [x, y, z] = p, s = left ? -1 : 1, l = [rb(x + s * .02, y, z + .005, .032, .085, .075, c.dark, .1, 0, .014)];
  for (let i = 0; i < 4; i++) { const yy = y + .03 - i * .021; l.push(cap([x + s * .028, yy, z - .028], [x - s * .006, yy - .003, z - .042], .0105, i % 2 ? c.dark : '#2a2f30')); l.push(cap([x - s * .008, yy - .003, z - .04], [x - s * .026, yy - .003, z - .016], .01, c.dark)); }
  l.push(cap([x + s * .012, y + .045, z + .01], [x - s * .018, y + .04, z - .028], .012, c.dark)); return l;
}
export function viewModel(id, side) {
  const g = gunGeo(id), c = SIDE[side], o = new THREE.Group(), body = new THREE.Mesh(g.body, gunMat); o.add(body);
  if (g.mag) { o.mag = new THREE.Mesh(g.mag, gunMat); o.add(o.mag); }
  const arm = (p, left) => { const s = left ? -1 : 1, w = [p[0] + s * .03, p[1] - .035, p[2] + .06], e = [p[0] + s * (left ? .16 : .11), p[1] - .2, p[2] + (left ? .34 : .36)];
    return mergeGeometries([...handGeo(p, c, left), cap(w, e, .042, c.cloth), cap(w, [w[0] + (e[0] - w[0]) * .12, w[1] + (e[1] - w[1]) * .12, w[2] + (e[2] - w[2]) * .12], .046, c.gear), rb(w[0] + s * .012, w[1] + .018, w[2] + .045, .04, .03, .034, '#111')]); };
  o.add(new THREE.Mesh(arm(g.r, false), clothMat)); if (g.l) { o.left = new THREE.Mesh(arm(g.l, true), clothMat); o.add(o.left); }
  o.mz = g.mz; return o;
}

const bodyCache = {};
function bodyGeo(side) {
  if (bodyCache[side]) return bodyCache[side]; const c = SIDE[side], L = {};
  L.torso = mergeGeometries([rb(0, .03, 0, .32, .2, .2, c.dark, 0, 0, .07), rb(0, .3, 0, .36, .46, .22, c.cloth, 0, 0, .09), rb(0, .31, -.01, .345, .36, .285, c.vest, 0, 0, .05), rb(0, .09, 0, .35, .055, .25, '#1b1d1e'), rb(-.1, .2, -.165, .085, .12, .05, c.gear), rb(0, .2, -.17, .085, .12, .05, c.gear), rb(.1, .2, -.165, .085, .12, .05, c.gear), rb(.08, .4, -.15, .1, .07, .03, c.acc), rb(0, .32, .18, .27, .32, .13, c.gear, 0, 0, .04), rb(0, .2, .25, .2, .13, .05, c.vest), cap([-.1, .52, .16], [-.1, .74, .18], .006, '#111'), rb(-.13, .5, 0, .07, .04, .26, c.vest), rb(.13, .5, 0, .07, .04, .26, c.vest), ball(-.2, .47, 0, .085, c.cloth), ball(.2, .47, 0, .085, c.cloth), cap([0, .52, 0], [0, .6, 0], .06, c.dark)]);
  L.head = mergeGeometries([ball(0, .06, -.005, .1, c.skin, 1.2, 1.08), rb(0, .015, -.055, .15, .1, .1, c.dark, 0, 0, .035), ball(0, .1, .008, .127, c.helm, .92, 1.1), rb(0, .1, -.125, .2, .025, .05, c.helm, .2), rb(0, .075, -.1, .165, .055, .05, '#0f1416', 0, 0, .02), rb(0, .076, -.122, .14, .036, .014, c.acc, 0, 0, .006), rb(-.122, .05, .01, .035, .085, .075, '#1a1f20'), rb(.122, .05, .01, .035, .085, .075, '#1a1f20'), rb(0, .2, .02, .03, .02, .14, c.vest)]);
  L.thigh = mergeGeometries([cap([0, 0, 0], [0, -.38, 0], .083, c.cloth), rb(.05, -.2, 0, .07, .13, .1, c.gear)]);
  L.shin = mergeGeometries([cap([0, -.02, 0], [0, -.33, 0], .062, c.cloth), rb(0, 0, -.055, .11, .13, .05, c.dark), rb(0, -.36, -.0, .1, .14, .13, c.dark), rb(0, -.42, -.045, .105, .075, .25, '#17191a')]);
  L.arms = mergeGeometries([cap([.21, .46, 0], [.27, .24, -.1], .057, c.cloth), cap([.27, .24, -.1], [.1, .27, -.27], .047, c.cloth), ball(.27, .24, -.1, .058, c.dark), ball(.09, .27, -.29, .045, c.dark), cap([-.21, .46, 0], [-.22, .27, -.24], .057, c.cloth), cap([-.22, .27, -.24], [.03, .3, -.52], .047, c.cloth), ball(-.22, .27, -.24, .058, c.dark), ball(.05, .305, -.55, .045, c.dark)]);
  return bodyCache[side] = L;
}
export function makeSoldier(side) {
  const g = bodyGeo(side), root = new THREE.Group(), mesh = k => { const m = new THREE.Mesh(g[k], clothMat); m.castShadow = true; m.receiveShadow = true; return m; };
  const hips = new THREE.Group(); hips.position.y = .88; root.add(hips); const torso = mesh('torso'); hips.add(torso);
  const head = mesh('head'); head.position.y = .64; torso.add(head); const arms = new THREE.Group(); arms.position.y = .4; const am = mesh('arms'); am.position.y = -.4; arms.add(am); torso.add(arms);
  const gun = new THREE.Mesh(gunGeo('pike').body, gunMat); gun.castShadow = true; gun.position.set(.08, -.06, -.33); arms.add(gun); const mag = new THREE.Mesh(gunGeo('pike').mag, gunMat); gun.add(mag);
  const legs = [-1, 1].map(s => { const t = mesh('thigh'); t.position.set(s * .09, 0, 0); if (s < 0) t.scale.x = -1; hips.add(t); const k = mesh('shin'); k.position.y = -.42; t.add(k); return [t, k]; });
  const u = { root, hips, torso, head, arms, gun, legs, id: 'pike' };
  u.setGun = id => { if (u.id === id) return; u.id = id; const q = gunGeo(id); gun.geometry = q.body; mag.visible = !!q.mag; if (q.mag) mag.geometry = q.mag; };
  return u;
}
export function chargeModel() {
  const g = mergeGeometries([rb(0, .06, 0, .42, .12, .28, '#30383a'), tube(-.1, .15, 0, .045, .24, OR), tube(.02, .15, 0, .045, .24, OR), rb(.14, .14, 0, .1, .05, .2, K), rb(.14, .168, -.03, .07, .01, .09, '#9ff0d8'), cap([-.1, .2, .08], [.14, .17, .07], .008, '#c33'), cap([.02, .2, -.08], [.14, .17, -.07], .008, '#fc3')]);
  const m = new THREE.Mesh(g, gunMat); m.castShadow = true; return m;
}

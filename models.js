// Guns, hands and soldiers, all built from primitives and merged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SCULPT } from './soldier.js';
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
const rail = (z0, z1, y) => { const l = []; for (let z = z0; z < z1; z += .0105) l.push(rb(0, y, z, .0205, .007, .0055, D)); return l; };
// Open sights you can look through: a framed window, or a hollow tube for magnified optics.
const pipe = (y, z, r, len, c) => { const g = new THREE.CylinderGeometry(r, r, len, 28, 1, true), q = g.clone(); q.index.array.reverse(); g.rotateX(Math.PI / 2); q.rotateX(Math.PI / 2); g.translate(0, y, z); q.translate(0, y, z); q.scale(.93, 1, 1); const n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return [paint(g, c), paint(q, '#040505')]; };
const ringAt = (y, z, r, t, c) => { const g = new THREE.TorusGeometry(r, t, 8, 28); g.translate(0, y, z); return paint(g, c); };
const holo = (y, z, c = K) => [rb(0, y - .026, z, .036, .016, .062, c), rb(-.0215, y, z - .012, .004, .042, .03, c), rb(.0215, y, z - .012, .004, .042, .03, c), rb(0, y + .021, z - .012, .046, .004, .03, c), rb(0, y - .0195, z - .012, .046, .005, .03, c), rb(.021, y - .024, z + .016, .008, .009, .012, D)];
const optic = (y, z, c = K) => [...pipe(y, z, .0215, .13, c), ringAt(y, z + .065, .0215, .0032, D), ringAt(y, z - .065, .023, .0035, D), ringAt(y, z - .02, .0222, .0022, S), rb(0, y - .031, z + .03, .02, .02, .018, D), rb(0, y - .031, z - .03, .02, .02, .018, D), tube(.027, y, z, .009, .014, D), rb(0, y + .026, z, .014, .01, .014, D)];
const slots = (y, z0, n, st, w, c = D) => Array.from({ length: n }, (_, i) => rb(0, y, z0 - i * st, w, .012, .022, c));
const arBase = (c, hg, o = {}) => [rb(0, .024, -.005, .04, .05, .2, c), rb(0, -.012, -.022, .034, .036, .13, c), rb(0, -.03, -.068, .032, .036, .066, c, -.05), rb(0, .026, -.105 - hg / 2, .043, .05, hg, o.hc || c), ...rail(-.1 - hg + .02, .09, .053), ...slots(.026, -.135, Math.floor(hg / .042), .04, .0455), ...slots(.004, -.135, Math.floor(hg / .042), .04, .02), rb(0, -.056, .062, .028, .092, .04, D, .3), rb(0, -.03, .008, .012, .005, .058, D), rb(0, -.017, -.008, .007, .024, .007, D), rb(.0215, .024, -.02, .004, .022, .055, D), rb(-.0215, -.004, .035, .006, .008, .018, S), rb(.021, .012, .035, .01, .014, .016, c), rb(0, .046, .088, .034, .008, .02, D), tube(0, .022, .145, .0165, .12, D)];
const stock = (c, z = .215) => [rb(0, .018, z, .034, .044, .1, c), rb(0, -.012, z + .02, .026, .05, .07, c, -.35), rb(0, -.008, z + .062, .034, .118, .016, D), rb(0, .043, z, .028, .012, .085, c)];
// Each entry: body parts, sight line (sy, sz) with its reticle, magazine parts, muzzle z, right and left hand positions.
const GUNS = {
  pike: () => ({ body: [rb(0, .03, -.05, .032, .036, .2, S), rb(0, .003, -.045, .028, .026, .18, K), tube(0, .034, -.155, .008, .02, D), rb(0, -.055, .03, .03, .1, .046, K, .22), rb(0, -.022, -.03, .012, .006, .05, K), rb(0, -.008, -.052, .008, .03, .008, K), rb(0, .053, -.14, .005, .01, .01, OR), rb(-.008, .053, .04, .006, .01, .01, D), rb(.008, .053, .04, .006, .01, .01, D), ...[0, 1, 2, 3].map(i => rb(0, .032, .008 + i * .01, .034, .028, .004, D))], mag: [rb(0, -.07, .034, .022, .1, .034, D, .22)], mz: -.17, sy: .06, sz: .04, r: [0, -.055, .03], l: [-.012, -.07, .015] }),
  harrow: () => ({ body: [rb(0, .035, -.085, .04, .046, .27, '#b9bcb8'), rb(0, .002, -.05, .034, .03, .2, K), tube(0, .04, -.225, .012, .03, D), rb(0, -.062, .035, .034, .115, .054, BR, .2), rb(0, -.026, -.035, .012, .006, .06, K), rb(0, .064, -.09, .02, .012, .24, S), rb(0, .075, -.2, .006, .012, .014, OR), ...[0, 1, 2].map(i => rb(0, .036, -.15 + i * .025, .042, .02, .008, D))], mag: [rb(0, -.08, .04, .025, .11, .038, D, .2)], mz: -.25, sy: .085, sz: .02, r: [0, -.06, .035], l: [-.012, -.075, .02] }),
  wasp: () => ({ body: [rb(0, .02, -.04, .042, .062, .3, K), rb(0, .03, -.24, .038, .044, .12, TL), tube(0, .03, -.33, .013, .09, D), rb(0, -.05, .03, .03, .095, .042, K, .25), rb(0, -.06, -.16, .026, .08, .032, K, -.12), rb(0, .02, .18, .012, .012, .16, S), rb(0, -.01, .262, .03, .09, .02, K), ...rail(-.18, .08, .056), ...holo(.092, -.03)], mag: [rb(0, -.075, -.055, .024, .15, .036, D, -.06)], mz: -.38, sy: .092, sz: -.042, dot: 1, r: [0, -.05, .03], l: [0, .008, -.2] }),
  brine: () => ({ body: [rb(0, .02, 0, .044, .07, .24, K), tube(0, .034, -.32, .014, .44, S), tube(0, .006, -.28, .012, .36, D), rb(0, .006, -.27, .042, .042, .16, BR), rb(0, -.045, .1, .032, .09, .045, BR, .5), rb(0, -.012, .24, .036, .08, .22, BR, .12), rb(0, .02, -.02, .046, .02, .06, S), rb(0, .055, -.53, .006, .012, .01, OR), ...[0, 1, 2, 3].map(i => tube(.03, .02, -.05 + i * .001, .009, .05, i % 2 ? OR : '#c9a24b', 10))], mag: [rb(0, .006, -.27, .046, .046, .15, BR)], mz: -.55, sy: .066, sz: -.1, ez: .42, r: [0, -.045, .1], l: [0, .006, -.27] }),
  kestrel: () => ({ body: [...arBase(K, .22, { hc: '#a08a66' }), tube(0, .026, -.38, .009, .14, D), tube(0, .026, -.47, .0145, .055, D), rb(0, .06, -.31, .012, .02, .02, D), ...stock('#a08a66', .22), ...holo(.095, -.015), rb(-.0235, .03, -.2, .005, .016, .09, '#8a7552'), rb(.0235, .03, -.2, .005, .016, .09, '#8a7552')], mag: [rb(0, -.076, -.071, .025, .095, .056, D, -.1), rb(0, -.136, -.084, .025, .065, .054, D, -.28)], mz: -.5, sy: .095, sz: -.027, dot: 1, r: [0, -.056, .062], l: [0, .026, -.23] }),
  drake: () => ({ body: [rb(0, .016, .02, .046, .07, .3, S), rb(0, .052, .02, .038, .024, .27, K), rb(0, .018, -.24, .046, .05, .2, BR), rb(0, .056, -.23, .032, .024, .19, BR), tube(0, .024, -.42, .011, .2, K), tube(0, .058, -.38, .008, .14, S), rb(0, .066, -.47, .008, .04, .016, K), rb(0, .092, -.47, .0032, .022, .005, D), rb(-.011, .09, -.47, .003, .028, .008, D), rb(.011, .09, -.47, .003, .028, .008, D), tube(0, .024, -.545, .016, .07, D, 8), rb(0, -.05, .1, .032, .1, .042, BR, .3), rb(0, -.012, .28, .036, .085, .22, BR, .14), rb(0, -.027, .392, .038, .11, .014, D), rb(0, .078, -.1, .022, .022, .05, K), rb(-.0085, .096, -.08, .007, .016, .006, D), rb(.0085, .096, -.08, .007, .016, .006, D), rb(.028, .03, .03, .014, .012, .03, '#ddd')], mag: [rb(0, -.05, -.05, .026, .08, .052, OR, .12), rb(0, -.108, -.07, .026, .08, .05, OR, .42), rb(0, -.155, -.105, .026, .06, .046, OR, .7)], mz: -.59, sy: .102, sz: -.08, ez: .36, r: [0, -.05, .1], l: [0, .022, -.24] }),
  longshore: () => ({ body: [rb(0, .01, .02, .05, .08, .36, TL), rb(0, .005, -.24, .046, .05, .22, TL), tube(0, .034, -.5, .013, .5, K), tube(0, .034, -.77, .021, .08, D, 10), rb(0, -.06, .12, .034, .11, .05, K, .3), rb(0, -.01, .32, .04, .1, .26, TL, .08), rb(0, .05, .33, .03, .03, .14, K), rb(0, -.02, .456, .042, .13, .02, D), tube(0, .112, -.02, .02, .26, K, 20), tube(0, .112, -.18, .031, .08, K, 20, .024), tube(0, .112, .13, .026, .06, K, 20), tube(0, .112, -.222, .026, .004, '#6fb7c9', 20), rb(0, .078, -.08, .02, .04, .024, K), rb(0, .078, .05, .02, .04, .024, K), tube(0, .14, -.02, .011, .02, S), cap([.03, .03, .1], [.075, .01, .12], .007, S), ball(.08, .006, .122, .013, D)], mag: [rb(0, -.05, -.03, .03, .07, .09, D)], mz: -.81, sy: .112, sz: .13, r: [0, -.06, .12], l: [0, .008, -.24] }),
  merrow: () => ({ body: [...arBase('#2f3435', .15), tube(0, .026, -.34, .0195, .19, '#1c2022', 20), tube(0, .026, -.438, .012, .006, S), ...stock('#2f3435', .2), ...holo(.093, -.01), rb(-.026, .026, -.19, .012, .018, .04, '#6b5d48'), ...slots(.026, -.27, 4, .034, .0405, '#33393b')], mag: [rb(0, -.075, -.07, .024, .09, .055, '#6b5d48', -.1), rb(0, -.13, -.082, .024, .055, .053, '#6b5d48', -.26)], mz: -.45, sy: .093, sz: -.022, dot: 1, r: [0, -.056, .062], l: [0, .026, -.19] }),
  halyard: () => ({ body: [...arBase('#5d6248', .24, { hc: '#4a4f3b' }), tube(0, .026, -.4, .0085, .14, D), tube(0, .026, -.482, .0135, .05, D, 12), rb(0, .06, -.33, .012, .02, .02, D), ...stock('#5d6248', .225), ...holo(.095, -.02, '#23282b'), rb(.03, .03, -.27, .016, .022, .075, D), tube(.03, .03, -.311, .009, .01, '#cfe3e6', 14)], mag: [rb(0, -.078, -.072, .024, .1, .056, D, -.1), rb(0, -.14, -.086, .024, .065, .054, D, -.28)], mz: -.51, sy: .095, sz: -.032, dot: 1, r: [0, -.056, .062], l: [0, .026, -.25] }),
  corvane: () => ({ body: [...arBase('#a58d69', .29, { hc: '#8f7856' }), tube(0, .026, -.49, .011, .22, D), tube(0, .026, -.62, .0165, .07, D, 8), ...stock('#a58d69', .24), ...optic(.1, -.015), rb(0, .06, -.37, .012, .018, .02, D), rb(-.013, -.006, -.36, .008, .012, .12, D), rb(.013, -.006, -.36, .008, .012, .12, D)], mag: [rb(0, -.072, -.07, .028, .1, .064, K, -.06), rb(0, -.125, -.077, .028, .03, .064, K, -.12)], mz: -.66, sy: .1, sz: -.015, scope: 1, r: [0, -.056, .062], l: [0, .026, -.24] }),
  knife: () => ({ body: [rb(0, 0, .03, .024, .03, .12, BR, 0, 0, .008), rb(0, 0, -.036, .02, .05, .014, S), rb(0, .004, -.13, .005, .03, .18, '#cfd6d6', 0, 0, .002), rb(0, .008, -.225, .005, .02, .04, '#cfd6d6', .35, 0, .002), ...[0, 1, 2].map(i => rb(0, 0, .0 + i * .03, .027, .006, .008, D))], mag: [], mz: -.25, r: [0, -.004, .04], l: null }),
  frag: () => ({ body: [ball(0, 0, 0, .038, '#47584a', 1.15), rb(0, .05, 0, .022, .026, .022, S), rb(.016, .035, 0, .006, .06, .016, S, 0, .25), ...[-1, 0, 1].map(i => { const g = new THREE.TorusGeometry(.037 * Math.cos(i * .5), .0035, 6, 20); g.rotateX(Math.PI / 2); g.translate(0, i * .02, 0); return paint(g, '#2c382e'); })], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
  smoke: () => ({ body: [paint(new THREE.CylinderGeometry(.029, .029, .11, 20), '#c9d2cf'), paint(new THREE.CylinderGeometry(.0295, .0295, .02, 20), TL), rb(0, .068, 0, .022, .026, .022, S), rb(.018, .05, 0, .006, .06, .016, S, 0, .2)], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
  flash: () => ({ body: [paint(new THREE.CylinderGeometry(.026, .026, .1, 8), '#39464a'), paint(new THREE.CylinderGeometry(.0265, .0265, .015, 8), '#f0d27a'), rb(0, .06, 0, .022, .026, .022, S), rb(.018, .045, 0, .006, .06, .016, S, 0, .2)], mag: [], mz: 0, r: [0, -.03, .02], l: null }),
};
const cache = {};
export function gunGeo(id) { if (!cache[id]) { const g = GUNS[id](); cache[id] = { ...g, body: mergeGeometries(g.body), mag: g.mag.length ? mergeGeometries(g.mag) : null }; } return cache[id]; }

// ---------- operators: sculpted meshes (soldier.js) on a simple skeleton ----------
// Material order matches the sculpt: cloth, vest, pouch, boot, glove, skin, hard shell, metal, patch, lens, eye, iris, strap, wrap.
const KIT = {
  T: { camo: ['#6d5a45', '#3f3329', '#8d7758'], mats: ['#6d5a45', '#4a3f33', '#5a4c3b', '#35291f', '#2b2623', '#a9775a', '#5b4c3a', '#1e2021', '#8a4429', '#171310', '#8d857a', '#120c08', '#2d2721', '#3a2c26'] },
  C: { camo: ['#4a585b', '#262f33', '#6f7d7c'], mats: ['#4a585b', '#2c3639', '#374347', '#1d2122', '#1f2426', '#a9775a', '#323c40', '#191c1e', '#2a6d72', '#0f2b30', '#8d857a', '#120c08', '#1b2123', '#232b2e'] } };
//            cloth vest pouch boot glove skin hard metal patch lens eye iris strap wrap
const ROUGH = [.92, .88, .86, .62, .78, .56, .5, .38, .8, .08, .16, .1, .84, .95], METAL = [0, 0, 0, 0, 0, 0, .12, .75, 0, .5, 0, 0, 0, 0], CAMO = [1, .55, .8, 0, 0, 0, .7, 0, 0, 0, 0, 0, 0, 0], WEAVE = [1, 1, 1, .25, .45, .12, .15, 0, .6, 0, 0, 0, .8, 1.6];
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const sculpts = {};
function sculpt(part, side) {
  const key = part + side; if (sculpts[key]) return sculpts[key]; const S0 = SCULPT[part], g = new THREE.BufferGeometry(), n = S0.n, q = raw(S0.p, Int16Array), P = new Float32Array(n * 3), m = raw(S0.m, Uint8Array), ao = raw(S0.a, Uint8Array), C = new Float32Array(n * 3), F = new Float32Array(n * 4), N = raw(S0.nr, Int8Array);
  for (let i = 0; i < n * 3; i++) P[i] = q[i] * S0.s / 32767; const pal = KIT[side].mats.map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) { const c = pal[m[i]], o = .3 + .7 * Math.pow(ao[i] / 255, 1.2); C[i * 3] = c.r * o; C[i * 3 + 1] = c.g * o; C[i * 3 + 2] = c.b * o; F[i * 4] = CAMO[m[i]]; F[i * 4 + 1] = WEAVE[m[i]]; F[i * 4 + 2] = ROUGH[m[i]]; F[i * 4 + 3] = METAL[m[i]]; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('fx', new THREE.BufferAttribute(F, 4)); g.setIndex(new THREE.BufferAttribute(raw(S0.i, Uint16Array), 1));
  if (S0.b) { g.setAttribute('skinIndex', new THREE.BufferAttribute(raw(S0.b, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(raw(S0.w, Uint8Array), 4, true)); }
  if (part.startsWith('head')) g.translate(0, 1.5, 0); g.computeBoundingSphere(); return sculpts[key] = g;
}
// Cloth shader: printed camouflage, visible weave and fine wrinkles, all from the rest pose so nothing swims.
const kitMats = {};
function kitMat(side) {
  if (kitMats[side]) return kitMats[side]; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .8 }), c = KIT[side].camo.map(x => ({ value: new THREE.Color(x) }));
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { k0: c[0], k1: c[1], k2: c[2] });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fx;varying vec4 vFx;varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=fx;vR=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFx;varying vec3 vR;uniform vec3 k0,k1,k2;
      float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fab(vec3 p){vec3 q=p*620.;return (sin(q.x+q.z)*sin(q.y*1.1))*.5;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 p=vR*vec3(1.,1.35,1.)+2.;float a=n3(p*13.)+.45*n3(p*34.)+.2*n3(p*80.),b=n3(p*15.+7.)+.45*n3(p*38.+3.)+.2*n3(p*90.);
       vec3 t=k0;t=mix(t,k2,smoothstep(.9,.94,a));t=mix(t,k1,smoothstep(.93,.97,b));diffuseColor.rgb*=mix(vec3(1.),t/max(k0,vec3(.01)),vFx.x);
       float w=n3(vR*22.),d=n3(vR*140.);diffuseColor.rgb*=.8+.28*w+.12*d;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.24,.18)*(.6+.4*w),.45*smoothstep(.42,.0,vR.y)*(1.-vFx.w)*step(.02,vR.y+1.)*step(-.001,vR.y)*w);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vFx.z+(n3(vR*60.)-.5)*.16,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFx.w;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {float near=smoothstep(5.,.8,length(vViewPosition));float hh=(n3(vR*95.)*.0011+n3(vR*230.)*.0004+fab(vR)*.00022*near)*vFx.y;vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(dt)*normal-gr*-1.);}`);
  }; return kitMats[side] = m;
}
const DOT = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .5, .22), transparent: true, depthTest: false, toneMapped: false });
export function viewModel(id, side) {
  const g = gunGeo(id), o = new THREE.Group(), body = new THREE.Mesh(g.body, gunMat); o.add(body);
  if (g.mag) { o.mag = new THREE.Mesh(g.mag, gunMat); o.add(o.mag); }
  const hand = (part, p, rx = 0) => { const h = new THREE.Mesh(sculpt(part, side), kitMat(side)); h.position.set(...p); h.rotation.x = rx; return h; };
  o.add(hand('vmR', g.r, .2)); if (g.l) { o.left = new THREE.Group(); const h = g.mz > -.3 ? hand('vmR', [g.l[0] + .008, g.l[1] + .022, g.l[2] - .012], .2) : hand('vmL', g.l); if (g.mz > -.3) { h.scale.x = -1; h.position.x = -.006; } o.left.add(h); o.add(o.left); }
  if (g.sy) { o.sight = { y: g.sy, z: g.sz, d: g.ez }; o.scope = !!g.scope; }
  if (g.dot || g.scope) { o.dot = new THREE.Group(); const add = q => { const e = new THREE.Mesh(q, DOT); e.renderOrder = 9; o.dot.add(e); }; const r = g.scope ? .0007 : .0009; add(new THREE.CircleGeometry(r, 16)); if (g.scope) for (const [x, y, w, h] of [[-.0085, 0, .011, .0005], [.0085, 0, .011, .0005], [0, -.0085, .0005, .011]]) { const q = new THREE.PlaneGeometry(w, h); q.translate(x, y, 0); add(q); } else add(new THREE.RingGeometry(.0072, .0079, 32)); o.dot.position.set(0, g.sy, g.sz); o.dot.visible = false; o.add(o.dot); }
  o.mz = g.mz; return o;
}
export function makeSoldier(side) {
  const root = new THREE.Group(), bone = (p, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); p.add(b); return b; };
  const hips = bone(root, 0, .92, 0), torso = bone(hips, 0, 0, 0), head = bone(torso, 0, .58, 0), arms = bone(torso, 0, .44, 0);
  const legs = [], feet = []; for (const s of [-1, 1]) { const t = bone(hips, s * .095, 0, 0), k = bone(t, s * .006, -.43, 0), f = bone(k, s * .004, -.38, .015); legs.push([t, k]); feet.push(f); }
  root.updateMatrixWorld(true); const [L, Rr] = legs, sk = new THREE.Skeleton([hips, torso, head, arms, Rr[0], Rr[1], feet[1], L[0], L[1], feet[0]]);
  const add = part => { const m = new THREE.SkinnedMesh(sculpt(part, side), kitMat(side)); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.5); root.add(m); m.bind(sk, new THREE.Matrix4()); return m; };
  add('body'); add(side === 'T' ? 'headT' : 'headC'); const rifle = add('rifle'), pistol = add('pistol');
  const gun = new THREE.Mesh(gunGeo('pike').body, gunMat); gun.castShadow = true; arms.add(gun); const mag = new THREE.Mesh(gunGeo('pike').mag, gunMat); gun.add(mag);
  const u = { root, hips, torso, head, arms, gun, legs, feet, id: null };
  u.setGun = id => { if (u.id === id) return; u.id = id; const q = gunGeo(id), long = q.mz < -.3; rifle.visible = long; pistol.visible = !long; const p = long ? [.075, 1.43, -.35] : [.035, 1.435, -.5]; gun.position.set(p[0] - q.r[0], p[1] - q.r[1] - 1.36, p[2] - q.r[2]); gun.geometry = q.body; mag.visible = !!q.mag; if (q.mag) mag.geometry = q.mag; }; u.setGun('pike');
  u.breathe = t => { const s = 1 + Math.sin(t * 1.7) * .006; torso.scale.set(1, 1, s); }; return u;
}
export function chargeModel() {
  const g = mergeGeometries([rb(0, .06, 0, .42, .12, .28, '#30383a'), tube(-.1, .15, 0, .045, .24, OR), tube(.02, .15, 0, .045, .24, OR), rb(.14, .14, 0, .1, .05, .2, K), rb(.14, .168, -.03, .07, .01, .09, '#9ff0d8'), cap([-.1, .2, .08], [.14, .17, .07], .008, '#c33'), cap([.02, .2, -.08], [.14, .17, -.07], .008, '#fc3')]);
  const m = new THREE.Mesh(g, gunMat); m.castShadow = true; return m;
}

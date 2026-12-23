// Map, materials, sky, collision and navigation for Saltline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const W = 80, H = 64;
export const SUN = new THREE.Vector3(-0.5, 0.62, 0.42).normalize();

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------- layout: open areas carved out of a solid block (x0,z0,x1,z1 in metres) ----------
const OPEN = [
  [30, 2, 50, 12],   // defender spawn
  [56, 6, 76, 26],   // site A, crane yard
  [4, 6, 22, 24],    // site B, vat hall
  [50, 4, 56, 10], [22, 4, 30, 9],
  [34, 12, 44, 46],  // mid
  [36, 46, 42, 50],
  [26, 50, 54, 62],  // attacker spawn
  [54, 52, 76, 60], [68, 26, 76, 52],  // pier (long route to A)
  [44, 27, 62, 32], [57, 26, 62, 27],  // short route to A
  [6, 52, 26, 58], [6, 38, 13, 52], [6, 24, 11, 38],  // tunnel route to B
  [22, 17, 34, 22],  // mid to B
  [13, 40, 34, 45], [44, 37, 68, 41],
];
export const ZONES = { A: [61, 11, 71, 19], B: [10, 12, 17.5, 18.5] };
export const SPAWN = { T: [28, 53, 52, 61], C: [32, 3, 48, 10] };
export const inRect = (p, r, m = 0) => p.x > r[0] - m && p.x < r[2] + m && p.z > r[1] - m && p.z < r[3] + m;

export const solid = new Uint8Array(W * H).fill(1);
for (const [a, b, c, d] of OPEN) for (let z = b; z < d; z++) for (let x = a; x < c; x++) solid[z * W + x] = 0;
const isSolid = (x, z) => x < 0 || z < 0 || x >= W || z >= H || solid[z * W + x] === 1;

// ---------- collision ----------
export const boxes = [];
const buckets = new Map(), BS = 4;
function addBox(x0, y0, z0, x1, y1, z1, kind = 'stone') {
  const b = { x0, y0, z0, x1, y1, z1, kind }; boxes.push(b);
  for (let i = Math.floor(x0 / BS); i <= Math.floor(x1 / BS); i++)
    for (let j = Math.floor(z0 / BS); j <= Math.floor(z1 / BS); j++) {
      const k = i * 1000 + j; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(b);
    }
}
// Returns the highest top among the boxes that overlap the body, or -1.
export function overlap(x, y, z, r, h) {
  let top = -1;
  const i0 = Math.floor((x - r) / BS), i1 = Math.floor((x + r) / BS), j0 = Math.floor((z - r) / BS), j1 = Math.floor((z + r) / BS);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const l = buckets.get(i * 1000 + j); if (!l) continue;
    for (const b of l) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 && y < b.y1 - 1e-4) top = Math.max(top, b.y1);
  }
  return top;
}
export function moveBody(e, dt) {
  const { pos, vel, r } = e, h = e.h;
  const step = e.ground ? 0.5 : 0.35;
  for (const ax of ['x', 'z']) {
    const d = vel[ax] * dt; if (!d) continue;
    const old = pos[ax]; pos[ax] += d;
    const top = overlap(pos.x, pos.y, pos.z, r, h);
    if (top >= 0) {
      if (top - pos.y <= step && overlap(pos.x, top + 0.001, pos.z, r, h) < 0) { e.stepY = (e.stepY || 0) + pos.y - top; pos.y = top + 0.001; if (vel.y < 0) vel.y = 0; }
      else { pos[ax] = old; vel[ax] = 0; }
    }
  }
  vel.y -= 15 * dt;
  const oy = pos.y; pos.y += vel.y * dt; const wasGround = e.ground; e.ground = false;
  if (pos.y <= 0) { pos.y = 0; e.ground = true; }
  else {
    const top = overlap(pos.x, pos.y, pos.z, r, h);
    if (top >= 0) {
      if (vel.y <= 0 && top - pos.y < 0.6) { pos.y = top + 0.001; e.ground = true; }
      else { pos.y = oy; if (vel.y > 0) vel.y = 0; }
    }
  }
  if (e.ground) { if (!wasGround) e.landed = -vel.y; vel.y = 0; }
}
export function raycast(o, d, max = 200, skip) {
  let best = max, hit = null, axis = 1, exit = 0;
  if (d.y < 0) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; hit = { kind: 'ground' }; axis = 1; } }
  const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
  for (const b of boxes) {
    if (b === skip) continue;
    let a0 = (b.x0 - o.x) * ix, a1 = (b.x1 - o.x) * ix; if (a0 > a1) { const s = a0; a0 = a1; a1 = s; }
    let b0 = (b.y0 - o.y) * iy, b1 = (b.y1 - o.y) * iy; if (b0 > b1) { const s = b0; b0 = b1; b1 = s; }
    let c0 = (b.z0 - o.z) * iz, c1 = (b.z1 - o.z) * iz; if (c0 > c1) { const s = c0; c0 = c1; c1 = s; }
    const tn = Math.max(a0, b0, c0), tf = Math.min(a1, b1, c1);
    if (tn > 0 && tn < tf && tn < best) { best = tn; hit = b; exit = tf; axis = tn === a0 ? 0 : tn === b0 ? 1 : 2; }
  }
  if (!hit) return null;
  const n = new THREE.Vector3(); n.setComponent(axis, -Math.sign(d.getComponent(axis)));
  return { t: best, box: hit, n, exit };
}
const _d = new THREE.Vector3();
export function clearLine(a, b) {
  _d.subVectors(b, a); const len = _d.length(); _d.divideScalar(len || 1);
  const h = raycast(a, _d, len); return !h;
}

// ---------- navigation ----------
const nav = new Float32Array(W * H).fill(-1), cost = new Float32Array(W * H);
function buildNav() {
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (solid[z * W + x]) continue;
    const cx = x + 0.5, cz = z + 0.5; let h = 0, bad = false;
    for (const b of boxes) {
      if (b.y0 > 1.7) continue;
      const m = b.y1 > 0.95 ? 0.34 : 0;
      if (cx > b.x0 - m && cx < b.x1 + m && cz > b.z0 - m && cz < b.z1 + m) { if (b.y1 > 0.95) bad = true; else h = Math.max(h, b.y1); }
    }
    nav[z * W + x] = bad ? -1 : h;
  }
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) {
    let c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (nav[(z + j) * W + x + i] < 0) c += 0.25;
    cost[z * W + x] = c;
  }
}
const canStep = (a, b) => nav[a] >= 0 && nav[b] >= 0 && Math.abs(nav[a] - nav[b]) < 0.5;
export function nearestCell(x, z) {
  let bi = -1, bd = 1e9; const cx = Math.floor(x), cz = Math.floor(z);
  for (let r = 0; r < 6 && bi < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const X = cx + i, Z = cz + j; if (X < 0 || Z < 0 || X >= W || Z >= H || nav[Z * W + X] < 0) continue;
    const d = (X + .5 - x) ** 2 + (Z + .5 - z) ** 2; if (d < bd) { bd = d; bi = Z * W + X; }
  }
  return bi;
}
const gs = new Float32Array(W * H), from = new Int32Array(W * H);
export function findPath(ax, az, bx, bz) {
  const s = nearestCell(ax, az), g = nearestCell(bx, bz); if (s < 0 || g < 0) return [];
  gs.fill(1e9); from.fill(-1); gs[s] = 0;
  const gx = g % W, gz = (g / W) | 0, heap = [[0, s]];
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
  while (heap.length) {
    const [f, c] = pop(); if (c === g) break;
    const x = c % W, z = (c / W) | 0; if (f > gs[c] + Math.hypot(x - gx, z - gz) + 1e-3) continue;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      if (!i && !j) continue; const n = (z + j) * W + x + i;
      if (!canStep(c, n)) continue; if (i && j && (!canStep(c, c + i) || !canStep(c, c + j * W))) continue;
      const ng = gs[c] + (i && j ? 1.414 : 1) * (1 + cost[n]);
      if (ng < gs[n]) { gs[n] = ng; from[n] = c; push([ng + Math.hypot(x + i - gx, z + j - gz), n]); }
    }
  }
  if (from[g] < 0 && g !== s) return [];
  const p = []; for (let c = g; c >= 0; c = from[c]) p.push({ x: c % W + .5, z: ((c / W) | 0) + .5 });
  return p.reverse();
}
export function walkable(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.35); let prev = -1;
  for (let i = 0; i <= n; i++) {
    const c = Math.floor(az + (bz - az) * i / n) * W + Math.floor(ax + (bx - ax) * i / n);
    if (nav[c] < 0 || cost[c] > 0.8 || (prev >= 0 && !canStep(prev, c))) return false; prev = c;
  }
  return true;
}

// ---------- procedural textures ----------
const hsh = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function vn(u, v, p, s) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const m = a => ((a % p) + p) % p, a = hsh(m(xi), m(yi), s), b = hsh(m(xi + 1), m(yi), s), c = hsh(m(xi), m(yi + 1), s), d = hsh(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (u, v, p, s, o = 4) => { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * vn(u, v, p, s + i); n += a; a *= .5; p *= 2; } return t / n; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function surface(size, strength, fn, aniso) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); return [c, x, x.createImageData(size, size)]; };
  const [c1, x1, d1] = mk(), [c2, x2, d2] = mk(), [c3, x3, d3] = mk(), hgt = new Float32Array(size * size), o = { r: 0, g: 0, b: 0, h: 0, k: 1 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    fn(x / size, y / size, o); const i = y * size + x, j = i * 4;
    hgt[i] = o.h; d1.data[j] = o.r * 255; d1.data[j + 1] = o.g * 255; d1.data[j + 2] = o.b * 255; d1.data[j + 3] = 255;
    d3.data[j] = 255; d3.data[j + 1] = o.k * 255; d3.data[j + 2] = 0; d3.data[j + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, X = (x + 1) % size, Y = (y + 1) % size;
    const dx = (hgt[i] - hgt[y * size + X]) * strength, dy = (hgt[Y * size + x] - hgt[i]) * strength, l = 1 / Math.hypot(dx, dy, 1), j = i * 4;
    d2.data[j] = (dx * l * .5 + .5) * 255; d2.data[j + 1] = (dy * l * .5 + .5) * 255; d2.data[j + 2] = (l * .5 + .5) * 255; d2.data[j + 3] = 255;
  }
  x1.putImageData(d1, 0, 0); x2.putImageData(d2, 0, 0); x3.putImageData(d3, 0, 0);
  const t = [c1, c2, c3].map((c, i) => { const q = new THREE.CanvasTexture(c); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = aniso; if (!i) q.colorSpace = THREE.SRGBColorSpace; return q; });
  return { map: t[0], normalMap: t[1], roughnessMap: t[2] };
}
const set = (o, v, h, k, r = 1, g = 1, b = 1) => { o.r = Math.min(1, v * r); o.g = Math.min(1, v * g); o.b = Math.min(1, v * b); o.h = h; o.k = k; };

function makeMaterials(aniso) {
  // Darkens walls and props near the floor, where light would not reach.
  const grime = m => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.52,1.,smoothstep(-.1,1.5,vWP.y+.35*sin(vWP.x*1.7+vWP.z*2.3)*.4));');
  }; return m; };
  const std = (tex, o = {}) => new THREE.MeshStandardMaterial({ ...tex, vertexColors: true, roughness: 1, metalness: 0, ...o });
  const M = {};
  M.ground = std(surface(1024, 5, (u, v, o) => {
    const gx = u * 5, gy = v * 5, row = Math.floor(gy), fx = (gx + (row & 1) * .5) % 1, fy = gy % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy);
    const joint = sm(.006, .02, e), n = fbm(u, v, 24, 3), big = fbm(u, v, 4, 9), id = hsh(Math.floor(gx + (row & 1) * .5) % 5, row, 5);
    const wet = sm(.53, .62, fbm(u, v, 3, 21, 5)), crack = sm(.0, .03, Math.abs(fbm(u, v, 6, 33) - .5));
    let c = .34 + n * .16 + (id - .5) * .07 + (big - .5) * .16; c *= .62 + .38 * joint; c *= .8 + .2 * crack; c *= 1 - .5 * wet;
    set(o, c, (joint * .5 + n * .18 + crack * .1) * (1 - wet * .96), .88 - .82 * wet, 1, .965, .92);
  }, aniso));
  M.plaster = grime(std(surface(512, 4, (u, v, o) => {
    const n = fbm(u, v, 8, 41), f = vn(u, v, 128, 44), chip = sm(.7, .74, fbm(u, v, 7, 47, 5)), st = fbm(u, .1 + v * .12, 24, 52, 3);
    let c = .74 + n * .2 + f * .05 - st * .12; c = c * (1 - chip) + chip * (.6 + f * .12); set(o, c, n * .3 + f * .12 - chip * .45, .93 - n * .1);
  }, aniso)));
  M.brick = grime(std(surface(512, 5, (u, v, o) => {
    const r = v * 16, row = Math.floor(r), x = u * 8 + (row & 1) * .5, fx = x % 1, fy = r % 1, e = Math.min(Math.min(fx, 1 - fx) * 2, fy, 1 - fy), m = sm(.05, .14, e), id = hsh(Math.floor(x) % 8, row, 60), n = fbm(u, v, 32, 62, 3);
    set(o, (.5 + id * .28 + n * .2) * (.62 + .38 * m), m * .6 + n * .25, .92);
  }, aniso)));
  M.concrete = grime(std(surface(512, 3, (u, v, o) => {
    const n = fbm(u, v, 10, 71), f = vn(u, v, 160, 73), p = sm(.0, .008, Math.min(u % .5, .5 - u % .5, v % .5, .5 - v % .5)); const h = Math.hypot((u * 4 % 1) - .5, (v * 4 % 1) - .5) < .045 ? .5 : 1;
    set(o, (.56 + n * .22 + f * .05) * (.8 + .2 * p) * (.6 + .4 * h), n * .25 + f * .1 + p * .25 + h * .2, .86, 1, .99, .96);
  }, aniso)));
  M.metal = grime(std(surface(512, 9, (u, v, o) => {
    const w = Math.sin(u * Math.PI * 2 * 8), rib = sm(-.35, .35, w), n = fbm(u, v, 8, 81), rust = sm(.68, .78, fbm(u, v, 7, 84, 5) + (1 - rib) * .05), s = fbm(u, v * .1, 32, 87, 2);
    const c = .72 + n * .18 - s * .1 - (1 - rib) * .12; o.h = rib * .7 + n * .05; o.k = .42 + n * .2 + rust * .4;
    o.r = c * (1 - rust) + rust * .42; o.g = c * (1 - rust) + rust * .23; o.b = c * (1 - rust) + rust * .13;
  }, aniso), { metalness: .25 }));
  M.wood = grime(std(surface(512, 5, (u, v, o) => {
    const p = v * 6, id = hsh(Math.floor(p), 0, 90), f = p % 1, gap = sm(.0, .05, Math.min(f, 1 - f)), g = fbm(u * .25 + id, v * 4, 32, 91, 3), nail = Math.hypot((u * 2 % 1 - .07) * 3, f - .5) < .07 ? .4 : 1;
    set(o, (.44 + g * .34 + id * .12) * (.35 + .65 * gap) * nail, gap * .7 + g * .25, .82, 1, .78, .54);
  }, aniso)));
  M.steel = grime(std(surface(256, 2, (u, v, o) => { const n = fbm(u, v, 12, 95), f = vn(u, v, 100, 96), chip = sm(.74, .79, fbm(u, v, 9, 98)); set(o, .8 + n * .15 - chip * .4, n * .15 + f * .05 - chip * .2, .4 + n * .25 + chip * .3); }, aniso), { metalness: .35 }));
  M.salt = std(surface(512, 6, (u, v, o) => { const n = fbm(u, v, 14, 101, 5), f = vn(u, v, 200, 103); set(o, .86 + n * .14, n * .6 + f * .2, .5 + f * .4, 1, .98, .96); }, aniso));
  M.glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .85 });
  M.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.1, 1.5) });
  return M;
}

// ---------- sky ----------
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 }, env: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float t,env;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sun),0.);
        vec3 c=mix(vec3(1.,.68,.46),vec3(.42,.62,.78),smoothstep(0.,.3,y));c=mix(c,vec3(.09,.24,.46),smoothstep(.2,.95,y));
        c+=vec3(1.,.5,.22)*pow(s,6.)*.35;
        vec2 q=v.xz/(y+.12);float k=f(q*1.1+t*.006),k2=f(q*1.1+sun.xz*.22+t*.006);
        float cl=smoothstep(.46,.75,k)*smoothstep(.02,.2,v.y);vec3 cc=mix(vec3(.5,.42,.47),vec3(1.35,1.05,.86),clamp(.55+(k-k2)*4.,0.,1.));
        c=mix(c,cc,cl*.85);c+=vec3(1.,.8,.55)*(pow(s,900.)*18.*(1.-env)+pow(s,60.)*.5)*(1.-cl*.7);
        if(v.y<0.)c=mix(vec3(.55,.44,.36),vec3(.3,.27,.25),smoothstep(0.,-.35,v.y));
        gl_FragColor=vec4(c,1.);}` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), mat); m.frustumCulled = false; m.renderOrder = -1; return m;
}

// ---------- build ----------
export function buildWorld(scene, renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), M = makeMaterials(aniso), bag = {};
  const TILE = { plaster: 4, brick: 2.4, concrete: 4, metal: 2.4, wood: 1.5, steel: 2, salt: 3, glass: 2, lamp: 1 }, col = new THREE.Color();
  const put = (mat, g, color) => {
    col.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (bag[mat] ||= []).push(g);
  };
  const box = (mat, x0, y0, z0, x1, y1, z1, color = '#fff', rot) => {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, k = 1 / TILE[mat], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const ox = mat === 'metal' || mat === 'wood' ? 0 : cx, oz = mat === 'metal' || mat === 'wood' ? 0 : cz;
    for (let i = 0; i < uv.count; i++) {
      const X = p.getX(i) + ox, Y = p.getY(i) + (mat === 'wood' ? 0 : cy), Z = p.getZ(i) + oz;
      if (Math.abs(nn.getX(i)) > .5) uv.setXY(i, Z * k, Y * k); else if (Math.abs(nn.getY(i)) > .5) uv.setXY(i, X * k, Z * k); else uv.setXY(i, X * k, Y * k);
    }
    if (rot) g.applyMatrix4(rot); g.translate(cx, cy, cz); put(mat, g, color);
  };
  const cyl = (mat, x, y0, z, r, h, color, r2 = r, seg = 28) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(6.28 * r / TILE[mat])), uv.getY(i) * h / TILE[mat]); g.translate(x, y0 + h / 2, z); put(mat, g, color); };
  const rod = (mat, a, b, r, color) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, l, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); put(mat, g, color); };

  // buildings: greedy rectangles over the solid cells
  const used = new Uint8Array(W * H), hAt = new Float32Array(W * H);
  const PAL = ['#e7a184', '#ead9bd', '#8fb5b3', '#d98c74', '#f0e6d2', '#c9b79c', '#a9c4bd'];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (!solid[z * W + x] || used[z * W + x]) continue;
    let w = 1; while (w < 12 && x + w < W && solid[z * W + x + w] && !used[z * W + x + w]) w++;
    let d = 1; o: while (d < 12 && z + d < H) { for (let i = 0; i < w; i++) if (!solid[(z + d) * W + x + i] || used[(z + d) * W + x + i]) break o; d++; }
    const h = 5.8 + Math.floor(rnd() * 4) * 1.3; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { used[(z + j) * W + x + i] = 1; hAt[(z + j) * W + x + i] = h; }
    const c = PAL[Math.floor(rnd() * PAL.length)], br = rnd() < .28;
    box(br ? 'brick' : 'plaster', x, 0, z, x + w, h, z + d, br ? '#c98a70' : c);
    box('concrete', x - .12, h, z - .12, x + w + .12, h + .28, z + d + .12, '#d8cfc0');
    if (w > 3 && d > 3) { if (rnd() < .5) { box('metal', x + 1, h + .28, z + 1, x + 2.6, h + 1.4, z + 2.4, '#b9c4c2'); } else if (rnd() < .5) { cyl('steel', x + 1.8, h + .28, z + 1.8, .9, 1.9, '#d6d2c6'); cyl('steel', x + 1.8, h + 2.18, z + 1.8, 1, .4, '#a7a294', .05); } }
    addBox(x, 0, z, x + w, 40, z + d);
  }
  // facade detail on each wall that faces the street
  const lamps = [];
  const facade = (axis, plane, n, s0, s1) => {
    const L = s1 - s0, wb = (mat, a, b, y0, y1, d, c, inn = 0) => axis === 'x' ? box(mat, a, y0, plane + n * inn, b, y1, plane + n * d, c) : box(mat, plane + n * inn, y0, a, plane + n * d, y1, b, c);
    const hOf = s => axis === 'x' ? hAt[(n > 0 ? plane - 1 : plane) * W + Math.floor(s)] : hAt[Math.floor(s) * W + (n > 0 ? plane - 1 : plane)];
    wb('concrete', s0, s1, 0, .42, .07, '#8d8579');
    if (L < 3) return;
    const cnt = Math.max(1, Math.floor(L / 3.2)), sp = L / cnt, shut = ['#2f7f86', '#b4533c', '#4f6f78', '#e6dcc6'][Math.floor(rnd() * 4)];
    for (let i = 0; i < cnt; i++) {
      const c = s0 + sp * (i + .5), h = hOf(c);
      for (const y of h > 8.6 ? [3.1, 6.1] : [3.1]) {
        if (rnd() < .12) continue;
        wb('concrete', c - .72, c + .72, y - .1, y + 1.72, .06, '#e9e0d0'); wb('glass', c - .58, c + .58, y, y + 1.58, .075, rnd() < .5 ? '#33505c' : '#4b5f66');
        wb('steel', c - .03, c + .03, y, y + 1.58, .1, '#e8e2d6'); wb('steel', c - .58, c + .58, y + .95, y + 1, .1, '#e8e2d6'); wb('concrete', c - .82, c + .82, y - .2, y - .08, .2, '#cfc5b3');
        if (rnd() < .7) for (const q of [-1, 1]) wb('wood', c + q * .74, c + q * 1.24, y - .02, y + 1.6, .09, shut);
      }
      if (rnd() < .3) { wb('concrete', c - .72, c + .72, 0, 2.42, .09, '#d5cbb9'); wb('steel', c - .55, c + .55, 0, 2.25, .12, shut); wb('steel', c + .32, c + .4, 1, 1.2, .17, '#caa75b');
        const y = 2.75; wb('metal', c - .95, c + .95, y, y + .07, .85, shut); }
      else if (rnd() < .2) { wb('steel', c - .4, c + .4, .9, 1.9, .22, '#8c9a98'); wb('steel', c - .36, c + .36, 1.5, 1.54, .24, '#444'); }
    }
    if (L > 5) { const p = s0 + .35; axis === 'x' ? rod('steel', [p, 0, plane + n * .12], [p, 5.8, plane + n * .12], .06, '#7d8a88') : rod('steel', [plane + n * .12, 0, p], [plane + n * .12, 5.8, p], .06, '#7d8a88'); }
    if (L > 6) { const c = s0 + L * .5 + .1, x = axis === 'x' ? c : plane + n * .45, z = axis === 'x' ? plane + n * .45 : c; wb('steel', c - .04, c + .04, 2.92, 2.97, .45, '#333'); cyl('steel', x, 2.72, z, .2, .16, '#26393c', .06, 14); cyl('lamp', x, 2.66, z, .09, .07, '#fff', .09, 10); lamps.push([x, 2.6, z]); }
  };
  for (const n of [1, -1]) {
    for (let z = 1; z < H; z++) { let s = -1; for (let x = 0; x <= W; x++) { const on = x < W && (n > 0 ? isSolid(x, z - 1) && !isSolid(x, z) : isSolid(x, z) && !isSolid(x, z - 1)); if (on && s < 0) s = x; if (!on && s >= 0) { facade('x', z, n, s, x); s = -1; } } }
    for (let x = 1; x < W; x++) { let s = -1; for (let z = 0; z <= H; z++) { const on = z < H && (n > 0 ? isSolid(x - 1, z) && !isSolid(x, z) : isSolid(x, z) && !isSolid(x - 1, z)); if (on && s < 0) s = z; if (!on && s >= 0) { facade('z', x, n, s, z); s = -1; } } }
  }

  // props
  const crate = (x, z, s = 1.15, y = 0, c = '#fff') => { box('wood', x, y, z, x + s, y + s, z + s, c); const t = .09, o = .03; for (const [a, b] of [[0, 0], [s - t, 0], [0, s - t], [s - t, s - t]]) box('wood', x + a - (a ? -o : o), y, z + b - (b ? -o : o), x + a + t + (a ? o : -o) + (a ? 0 : o), y + s + .01, z + b + t + (b ? o : 0), '#b99a72');
    for (const yy of [0, s - t]) { box('wood', x - o, y + yy, z - o, x + s + o, y + yy + t, z, '#b99a72'); box('wood', x - o, y + yy, z + s, x + s + o, y + yy + t, z + s + o, '#b99a72'); box('wood', x - o, y + yy, z, x, y + yy + t, z + s, '#b99a72'); box('wood', x + s, y + yy, z, x + s + o, y + yy + t, z + s, '#b99a72'); }
    addBox(x, y, z, x + s, y + s, z + s, 'wood'); };
  const container = (x0, z0, x1, z1, c, y = 0) => { box('metal', x0 + .05, y + .1, z0 + .05, x1 - .05, y + 2.5, z1 - .05, c); const e = .14; for (const x of [x0, x1 - e]) for (const z of [z0, z1 - e]) box('steel', x, y, z, x + e, y + 2.6, z + e, c);
    for (const yy of [0, 2.46]) { for (const z of [z0, z1 - e]) box('steel', x0, y + yy, z, x1, y + yy + e, z + e, c); for (const x of [x0, x1 - e]) box('steel', x, y + yy, z0, x + e, y + yy + e, z1, c); }
    const lx = x1 - x0 < z1 - z0; for (let i = 0; i < 4; i++) { const f = .2 + i * .2; lx ? rod('steel', [x0 + (x1 - x0) * f, y + .2, z1 + .03], [x0 + (x1 - x0) * f, y + 2.4, z1 + .03], .025, '#ddd') : rod('steel', [x1 + .03, y + .2, z0 + (z1 - z0) * f], [x1 + .03, y + 2.4, z0 + (z1 - z0) * f], .025, '#ddd'); }
    addBox(x0, y, z0, x1, y + 2.6, z1, 'metal'); };
  const barrier = (x0, z0, x1, z1, h = 1.05) => { box('concrete', x0, 0, z0, x1, h, z1, '#cfc8bc'); const lx = x1 - x0 > z1 - z0, L = lx ? x1 - x0 : z1 - z0; for (let i = 0; i < L / .8 - .5; i++) lx ? box('steel', x0 + i * .8 + .1, h - .3, z0 - .012, x0 + i * .8 + .5, h - .1, z1 + .012, '#e2793f') : box('steel', x0 - .012, h - .3, z0 + i * .8 + .1, x1 + .012, h - .1, z0 + i * .8 + .5, '#e2793f'); addBox(x0, 0, z0, x1, h, z1); };
  const drum = (x, z, c) => { cyl('steel', x, 0, z, .3, .9, c, .3, 20); for (const y of [.28, .58, .87]) cyl('steel', x, y, z, .318, .035, c, .318, 20); addBox(x - .27, 0, z - .27, x + .27, .9 + .1, z + .27, 'metal'); };
  const mound = (x, z, r, h) => { const g = new THREE.ConeGeometry(r, h, 36, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + (vn(a * .09 + .5, c * .09 + b * .05 + .5, 16, 5) - .5) * .5, f = (b / h + .5); p.setXYZ(i, a * k * (1 + .25 * (1 - f) * f * 4 * .4), b * (1 - .12 * f), c * k); } g.computeVertexNormals(); g.translate(x, h * .44, z); put('salt', g, '#fff'); addBox(x - r * .6, 0, z - r * .6, x + r * .6, h * .62, z + r * .6, 'salt'); };

  // site A: loading pad with steps, under the gantry crane
  box('concrete', 62, 0, 12, 70, .9, 18, '#d9d2c5'); addBox(62, 0, 12, 70, .9, 18);
  for (const [a, b, c, d] of [[61, 13, 62, 17], [64, 18, 68, 19], [70, 12.5, 71, 15.5]]) { box('concrete', a, 0, b, c, .45, d, '#c9c1b3'); addBox(a, 0, b, c, .45, d); }
  for (let i = 0; i < 10; i++) { box('steel', 62.05 + i * .8, .895, 12.04, 62.45 + i * .8, .906, 12.24, '#e2793f'); box('steel', 62.05 + i * .8, .895, 17.76, 62.45 + i * .8, .906, 17.96, '#e2793f'); }
  crate(62.4, 12.4, 1.15, .9); crate(68.5, 16.5, 1.15, .9); crate(67.2, 16.7, 1, .9);
  container(58, 9, 60.5, 15, '#2f8f94'); container(71, 6.2, 75.8, 8.7, '#d9683f'); container(71.4, 6.3, 75.6, 8.6, '#ead9bd', 2.6);
  crate(73.6, 19.6, 1.3); crate(74, 21, 1.15); crate(73.7, 19.8, 1, 1.3); barrier(64, 22.4, 67, 22.9); drum(57, 20, '#d9683f'); drum(57.6, 20.4, '#2f8f94'); drum(57, 20.8, '#ead9bd');
  for (const x of [61, 74.6]) for (const z of [8, 21]) { box('steel', x - .28, 0, z - .28, x + .28, 11, z + .28, '#e8a13c'); addBox(x - .28, 0, z - .28, x + .28, 11, z + .28, 'metal'); }
  for (const z of [8, 21]) { box('steel', 57, 11, z - .4, 77, 12, z + .4, '#e8a13c'); for (let i = 0; i < 9; i++) rod('steel', [58 + i * 2, 12, z], [59 + i * 2, 13.2, z], .06, '#c9862c'), rod('steel', [59 + i * 2, 13.2, z], [60 + i * 2, 12, z], .06, '#c9862c'); box('steel', 57, 13.15, z - .08, 77, 13.3, z + .08, '#c9862c'); }
  box('steel', 65.4, 12, 7.4, 67, 12.7, 21.6, '#2b4a50'); box('metal', 65, 10.6, 13, 67.4, 12, 15.4, '#d8d2c4'); for (const q of [-.3, .3]) rod('steel', [66.2 + q, 10.6, 14.2], [66.2 + q * .4, 6.4, 14.2], .03, '#222'); box('steel', 65.8, 5.9, 13.9, 66.6, 6.4, 14.5, '#e8a13c');

  // site B: vats and salt under an open truss roof
  for (const [x, z, c] of [[8.6, 10.6, '#9fc0bd'], [19, 14.5, '#e3d8c2']]) { cyl('steel', x, .35, z, 1.75, 3.4, c, 1.75, 40); cyl('steel', x, 3.75, z, 1.85, .16, '#7b8f8e', 1.85, 40); cyl('steel', x, .32, z, 1.85, .2, '#7b8f8e', 1.85, 40); cyl('steel', x, 2, z, 1.79, .12, '#7b8f8e', 1.79, 40); for (let a = 0; a < 6; a++) cyl('steel', x + Math.cos(a * 1.047) * 1.4, 0, z + Math.sin(a * 1.047) * 1.4, .13, .4, '#333', .13, 8); rod('steel', [x, 3.9, z], [x, 5.6, z], .18, '#8a9a98'); addBox(x - 1.3, 0, z - 1.65, x + 1.3, 3.9, z + 1.65, 'metal'); addBox(x - 1.65, 0, z - 1.3, x + 1.65, 3.9, z + 1.3, 'metal'); }
  rod('steel', [8.6, 5.6, 10.6], [8.6, 5.6, 24], .18, '#8a9a98'); rod('steel', [19, 5.6, 14.5], [19, 5.6, 6], .18, '#8a9a98');
  crate(11, 13, 1.15); crate(11.1, 13.1, .9, 1.15); crate(16, 8.6, 1.3); crate(14.8, 8.8, 1.1); mound(13, 20.4, 2, 2); mound(6, 19.6, 1.7, 1.7); barrier(18.2, 19.6, 18.7, 22);
  for (let z = 7; z < 24; z += 3.2) { box('steel', 4, 6.4, z, 22, 6.65, z + .2, '#40646a'); box('steel', 4, 7.6, z + .05, 22, 7.75, z + .15, '#40646a'); for (let i = 0; i < 9; i++) { rod('steel', [4 + i * 2, 6.6, z + .1], [5 + i * 2, 7.65, z + .1], .045, '#40646a'); rod('steel', [5 + i * 2, 7.65, z + .1], [6 + i * 2, 6.6, z + .1], .045, '#40646a'); } }
  box('metal', 4, 7.75, 6, 12, 7.83, 14, '#8fb5b3');

  // mid
  container(35, 30, 37.5, 36, '#d9683f'); crate(41, 25, 1.3); crate(42.35, 25.1, 1.15); crate(41.2, 26.4, 1.1); barrier(39.8, 39, 43.2, 39.5); crate(34.3, 41, 1.2); drum(43.4, 33, '#2f8f94'); drum(43.4, 33.7, '#d9683f'); crate(34.2, 14.4, 1.3); barrier(39, 15.5, 41.6, 16);
  box('concrete', 34, 3.7, 20.2, 44, 4.1, 23, '#d5cbb9'); addBox(34, 3.7, 20.2, 44, 4.1, 23); for (const z of [20.25, 22.9]) { box('steel', 34, 5, z, 44, 5.07, z + .06, '#2f7f86'); for (let i = 0; i <= 10; i++) box('steel', 34 + i - .03 * (i > 0), 4.1, z, 34.05 + i, 5, z + .06, '#2f7f86'); }
  // pier, short, connectors, spawns
  container(69, 36, 71.5, 42, '#2f8f94'); crate(74.4, 30, 1.3); crate(74.6, 31.4, 1.1); barrier(71.5, 47, 75, 47.5); mound(58, 58, 1.9, 1.8); crate(66, 53, 1.3); barrier(52, 30.6, 52.5, 32); crate(48, 27.3, 1.2); drum(61.3, 31.2, '#ead9bd'); crate(55, 39.6, 1.2); crate(56.3, 39.7, 1); barrier(62, 37, 62.5, 39);
  crate(28, 17.3, 1.2); barrier(25.2, 20, 25.7, 22); crate(6.3, 44, 1.3); crate(11.6, 48, 1.2); drum(6.5, 30, '#d9683f'); drum(10.5, 35, '#2f8f94'); crate(20, 43.6, 1.2); barrier(27, 40, 27.5, 42.4); crate(17, 52.4, 1.3); mound(9, 55.8, 1.6, 1.5);
  container(28, 50.4, 34, 52.9, '#ead9bd'); crate(50.5, 51, 1.3); crate(51, 52.4, 1.15); drum(27, 60, '#2f8f94'); crate(47.8, 9.8, 1.3); crate(31, 9.6, 1.3); container(42.5, 2.2, 48.5, 4.7, '#2f8f94');
  // tunnel roof
  box('concrete', 6, 3.1, 24, 11, 5.6, 38, '#c4bcae'); addBox(6, 3.1, 24, 11, 5.6, 38); for (let z = 25; z < 38; z += 4) { box('steel', 8.1, 2.98, z, 8.9, 3.08, z + 1.4, '#333'); box('lamp', 8.2, 2.94, z + .1, 8.8, 2.99, z + 1.3); }
  rod('steel', [6.25, 2.7, 24], [6.25, 2.7, 38], .12, '#8a9a98'); rod('steel', [6.25, 2.35, 24], [6.25, 2.35, 38], .08, '#b4533c');
  // cables over the streets
  for (const [a, b] of [[[34, 6, 34], [44, 6.2, 35]], [[34, 5.8, 17], [44, 6.1, 18]], [[68, 6, 45], [76, 6, 46]], [[30, 6, 6], [30.1, 6, 9]], [[46, 5.8, 27], [47, 6, 32]]]) { let p = a; for (let i = 1; i <= 8; i++) { const f = i / 8, q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * .7, a[2] + (b[2] - a[2]) * f]; rod('steel', p, q, .02, '#222'); if (i < 8 && i % 2) cyl('lamp', q[0], q[1] - .16, q[2], .07, .12, '#fff', .05, 8); p = q; } }
  // skyline
  for (const [x, z, r, h, c] of [[-6, 4, 2.2, 30, '#e9ded0'], [-13, 12, 2, 26, '#e9ded0'], [90, 40, 1.6, 24, '#d98c74'], [30, -8, 5, 15, '#a9c4bd'], [44, -10, 5, 15, '#e3d8c2'], [20, 74, 3, 20, '#e9ded0']]) { cyl('concrete', x, 0, z, r, h, c, r * .75); cyl('steel', x, h - 3, z, r * .82, 1.2, '#d9683f', r * .8); }

  scene.add(...Object.entries(bag).map(([k, l]) => { const m = new THREE.Mesh(mergeGeometries(l), M[k]); m.castShadow = k !== 'lamp' && k !== 'glass'; m.receiveShadow = k !== 'lamp'; m.matrixAutoUpdate = false; return m; }));

  // ground, with a soft occlusion map baked from everything that stands on it
  const g = new THREE.PlaneGeometry(W, H); g.rotateX(-Math.PI / 2); g.translate(W / 2, 0, H / 2); const gp = g.attributes.position, guv = g.attributes.uv, uv1 = guv.clone(); for (let i = 0; i < guv.count; i++) guv.setXY(i, gp.getX(i) / 10, gp.getZ(i) / 10);
  g.setAttribute('uv1', uv1); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gp.count * 3).fill(1), 3));
  const ac = document.createElement('canvas'); ac.width = W * 12; ac.height = H * 12; const ax = ac.getContext('2d'); ax.fillStyle = '#fff'; ax.fillRect(0, 0, ac.width, ac.height);
  for (const [bl, al] of [[22, .55], [6, .6]]) { ax.filter = `blur(${bl}px)`; ax.fillStyle = `rgba(0,0,0,${al})`; for (const b of boxes) if (b.y0 < .5 && b.y1 > .4) ax.fillRect(b.x0 * 12, b.z0 * 12, (b.x1 - b.x0) * 12, (b.z1 - b.z0) * 12); } ax.filter = 'none'; ax.fillStyle = 'rgba(0,0,0,.45)'; ax.fillRect(6 * 12, 24 * 12, 5 * 12, 14 * 12);
  const ao = new THREE.CanvasTexture(ac); ao.channel = 1; M.ground.aoMap = ao; M.ground.aoMapIntensity = 1; M.ground.normalScale.set(.8, .8);
  const gm = new THREE.Mesh(g, M.ground); gm.receiveShadow = true; scene.add(gm);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(290, 40), new THREE.MeshStandardMaterial({ color: '#3f6b74', roughness: .25, metalness: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(40, -.4, 32); scene.add(sea);

  // painted signs
  const sign = (txt, x, y, z, ry, w, h, color = '#fff') => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const q = c.getContext('2d'); q.fillStyle = color; q.textAlign = 'center'; q.textBaseline = 'middle'; let f = c.height * .95; do { q.font = `800 ${f}px "Saira Condensed",Impact,sans-serif`; f *= .93; } while (q.measureText(txt).width > 490); q.fillText(txt, 256, c.height * .54); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { q.globalAlpha = Math.random() * .6; q.fillRect(Math.random() * 512, Math.random() * c.height, Math.random() * 7, Math.random() * 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
  const P = Math.PI; sign('A', 66, 2.9, 6.14, 0, 3.4, 3.4, '#d9543a'); sign('B', 13, 2.8, 6.14, 0, 3.2, 3.2, '#1f6f78'); sign('A', 66, .925, 14.6, 0, 3.6, 3.6, '#d9543a').rotation.set(-P / 2, 0, 0);
  sign('A  >', 43.86, 1.9, 24, -P / 2, 2.2, 1.1, '#d9543a'); sign('<  B', 34.14, 1.9, 27, P / 2, 2.2, 1.1, '#1f6f78'); sign('<  B', 26.14, 1.9, 60, P / 2, 2.4, 1.2, '#1f6f78'); sign('PIER', 60, 3, 52.14, 0, 3, 1.2, '#f4ead8'); sign('HALDEN SALT CO.', 39, 5, 61.86, P, 9, 1.4, '#f4ead8'); sign('VAT HALL', 8.5, 4.2, 38.14, 0, 4, 1, '#f4ead8'); sign('B', 14, .02, 15.7, 0, 3, 3, '#1f6f78').rotation.set(-P / 2, 0, 0);
  for (const [x, z] of [[8.5, 28], [8.5, 35]]) { const l = new THREE.PointLight('#ffb070', 14, 11, 1.8); l.position.set(x, 2.6, z); scene.add(l); }
  buildNav();
  return { M, lamps };
}

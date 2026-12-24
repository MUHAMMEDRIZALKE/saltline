import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as World from './world.js';
import { viewModel, makeSoldier, chargeModel, gunGeo, gunMat } from './models.js';
import { audio, initAudio, setVolume, listener, shot, sfx } from './audio.js';
import { WEAPONS, GEAR, DIFF, NAMES, ROUTES, POSTS, GUARD, PLANT } from './data.js';

const $ = i => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
const opt = { side: 'T', diff: 1, gfx: touch ? 0 : 2, sens: 1, vol: .6, aim: 'hold' };
try { Object.assign(opt, JSON.parse(localStorage.getItem('saltline') || '{}')); } catch {}
const save = () => { try { localStorage.setItem('saltline', JSON.stringify(opt)); } catch {} };

// ---------- renderer ----------
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('go').textContent = '3D graphics are off in this browser'; $('sub').textContent = 'Saltline needs WebGL. Turn on hardware acceleration in the browser settings, then reload.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(64, 1, .06, 700); cam.rotation.order = 'YXZ';
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(52, 1, .01, 10);
scene.fog = new THREE.FogExp2('#cfa58a', .0068);
try { await Promise.race([Promise.all([document.fonts.load('800 40px "Saira Condensed"')]), new Promise(r => setTimeout(r, 1500))]); } catch {}
const sky = World.makeSky(); scene.add(sky);
{ const s = new THREE.Scene(), k = World.makeSky(); k.material.uniforms.env.value = 1; s.add(k); const p = new THREE.PMREMGenerator(renderer); scene.environment = vmScene.environment = p.fromScene(s, 0, .1, 400).texture; }
const sun = new THREE.DirectionalLight('#ffcf9a', 4.6); sun.position.copy(World.SUN).multiplyScalar(90).add(V(40, 0, 32)); sun.target.position.set(40, 0, 32); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 44, bottom: -44, near: 10, far: 170 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#a9c6dd', '#a07a5c', .85));
const vmSun = new THREE.DirectionalLight('#ffd9ae', 3); vmScene.add(vmSun); const vmFill = new THREE.HemisphereLight('#bcd3e2', '#7a5f4b', .9); vmScene.add(vmFill);
World.buildWorld(scene, renderer);
const flashLight = new THREE.PointLight('#ffb35c', 0, 14, 1.6), boomLight = new THREE.PointLight('#ff9240', 0, 34, 1.4); scene.add(flashLight, boomLight);
const vmFlash = new THREE.PointLight('#ffb35c', 0, 3, 1.5); vmFlash.position.set(.1, 0, -1); vmScene.add(vmFlash);

let composer, bloom;
const Grade = { uniforms: { tDiffuse: { value: null }, hurt: { value: 0 }, dead: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float hurt,dead;void main(){vec2 d=v-.5;float r=dot(d,d);vec2 o=d*r*.006;vec3 c=vec3(texture2D(tDiffuse,v-o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v+o).b);
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1-.75*dead);c=mix(c*vec3(.95,1.,1.05),c*vec3(1.03,1.,.96),smoothstep(.15,.7,l));c*=1.-r*.62;gl_FragColor=vec4(c,1.);}` };
function setGfx() {
  const q = +opt.gfx, dpr = Math.min(devicePixelRatio || 1, [1, 1.25, 1.75][q]); renderer.setPixelRatio(q ? dpr : Math.min(dpr, .85));
  const s = [1024, 2048, 4096][q]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  composer?.dispose(); composer = null;
  if (q) { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 2 ? 4 : 2 }); composer = new EffectComposer(renderer, t); composer.addPass(new RenderPass(scene, cam)); const v = new RenderPass(vmScene, vmCam); v.clear = false; v.clearDepth = true; composer.addPass(v); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .32, .55, 1.05); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(composer.grade = new ShaderPass(Grade)); }
  resize();
}
function resize() { const w = innerWidth || 1, h = innerHeight || 1; renderer.setSize(w, h, false); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); cam.aspect = vmCam.aspect = w / h; cam.updateProjectionMatrix(); vmCam.updateProjectionMatrix(); }
addEventListener('resize', resize);
let frame = 0;
function render() { sun.shadow.autoUpdate = +opt.gfx === 2 || frame++ % 2 === 0; if (composer) composer.render(); else { renderer.clear(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(vmScene, vmCam); } }

// ---------- effects ----------
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = R() * 34, r = 14 + R() * 24, g = x.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
const star = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 9; i++) { x.rotate(.698); const l = 34 + R() * 28, g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -8); x.lineTo(l, 0); x.lineTo(0, 8); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); return new THREE.CanvasTexture(c); })();
const PN = 700, parts = Array.from({ length: PN }, () => ({ life: 0, p: V(), v: V(), max: 1, size: 1, grow: 0, g: 0, c: new THREE.Color(), a: 1 })), pg = new THREE.BufferGeometry(); let pi = 0;
for (const [k, n] of [['position', 3], ['pc', 4], ['ps', 1]]) pg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PN * n), n).setUsage(THREE.DynamicDrawUsage));
const pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: soft }, h: { value: 900 } }, vertexShader: 'attribute vec4 pc;attribute float ps;varying vec4 c;uniform float h;void main(){c=pc;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(ps*h/-q.z,h*1.3);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform sampler2D m;varying vec4 c;void main(){float a=texture2D(m,gl_PointCoord).a*c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb,a);}' });
const pmesh = new THREE.Points(pg, pmat); pmesh.frustumCulled = false; pmesh.renderOrder = 5; scene.add(pmesh);
function puff(p, v, c, size, grow, life, a = 1, g = 0) { const q = parts[pi = (pi + 1) % PN]; q.p.copy(p); q.v.copy(v); q.c.set(c); q.size = size; q.grow = grow; q.life = q.max = life; q.a = a; q.g = g; return q; }
function stepParts(dt) {
  const P = pg.attributes.position, C = pg.attributes.pc, S = pg.attributes.ps; renderer.getDrawingBufferSize(pmat.uniforms.h.value2 ||= new THREE.Vector2()); pmat.uniforms.h.value = pmat.uniforms.h.value2.y / (2 * Math.tan(cam.fov * Math.PI / 360));
  for (let i = 0; i < PN; i++) { const q = parts[i]; if (q.life <= 0) { S.setX(i, 0); C.setW(i, 0); continue; } q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.g && q.p.y < .02) { q.p.y = .02; q.v.set(0, 0, 0); } if (!q.g) q.v.multiplyScalar(Math.exp(-2.2 * dt)); q.size += q.grow * dt; const f = q.life / q.max; P.setXYZ(i, q.p.x, q.p.y, q.p.z); C.setXYZW(i, q.c.r, q.c.g, q.c.b, q.a * Math.min(1, f * 1.8)); S.setX(i, q.size); }
  P.needsUpdate = C.needsUpdate = S.needsUpdate = true;
}
const decals = new THREE.InstancedMesh(new THREE.CircleGeometry(.045, 10), new THREE.MeshBasicMaterial({ color: '#17120e', transparent: true, opacity: .82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 160); decals.count = 0; decals.frustumCulled = false; scene.add(decals); let di = 0; const dq = new THREE.Object3D();
function decal(p, n) { dq.position.copy(p).addScaledVector(n, .006); dq.lookAt(p.x + n.x, p.y + n.y, p.z + n.z); dq.scale.setScalar(.7 + R() * .6); dq.updateMatrix(); decals.setMatrixAt(di, dq.matrix); di = (di + 1) % 160; decals.count = Math.max(decals.count, di || 160); decals.instanceMatrix.needsUpdate = true; }
const tracers = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, 1, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); let ti = 0;
function tracer(a, b) { const len = a.distanceTo(b); if (len < 3) return; const q = tracers[ti = (ti + 1) % 24], d = b.clone().sub(a).normalize(); q.a = a.clone().addScaledVector(d, 1); q.d = d; q.len = len; q.at = 0; q.t = 1; q.m.visible = true; }
const flashes = Array.from({ length: 8 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, color: new THREE.Color(3, 2.4, 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 0 }; }); let fi = 0;
const vmStar = new THREE.Sprite(flashes[0].s.material.clone()); vmStar.visible = false; vmScene.add(vmStar);
let smokes = [], nades = [], drops = [], shake = 0;
const nadeMesh = id => { const m = new THREE.Mesh(gunGeo(id).body, gunMat); m.castShadow = true; scene.add(m); return m; };
function impact(p, n, kind) { const c = { wood: '#b08a58', metal: '#ffd28a', salt: '#ffffff', ground: '#8d8378' }[kind] || '#cdbfae'; for (let i = 0; i < 4; i++) puff(p, n.clone().multiplyScalar(.6 + R()).add(V(R() - .5, R() - .3, R() - .5)), c, .08, .5, .35 + R() * .3, .5); for (let i = 0; i < (kind === 'metal' ? 6 : 3); i++) puff(p, n.clone().multiplyScalar(1.5 + R() * 2).add(V((R() - .5) * 3, R() * 2, (R() - .5) * 3)), c, .035, 0, .4, 1, 9); decal(p, n); if (R() < .4) sfx('ric', p); }
function boom(p, big) { const k = big ? 2.6 : 1; boomLight.position.copy(p).y += 1; boomLight.intensity = 260 * k; shake = Math.max(shake, big ? 1 : clamp(1 - p.distanceTo(cam.position) / 25, 0, .8)); for (let i = 0; i < 22 * k; i++) { const d = V(R() - .5, R() * .8, R() - .5).normalize().multiplyScalar(2 + R() * 6 * k); puff(p, d, i % 2 ? '#ffb24d' : '#ff7a2e', .9 * k, 2.5 * k, .35 + R() * .25, .9).c.multiplyScalar(1.5); puff(p, d.multiplyScalar(.5), '#4a423c', .9 * k, 2 * k, 1.4 + R() * 1.4, .5); } for (let i = 0; i < 26; i++) puff(p, V((R() - .5) * 14, R() * 9, (R() - .5) * 14), '#ffcf80', .05, 0, .8, 1, 12); sfx(big ? 'mega' : 'boom', p); }

// ---------- actors ----------
let actors = [], me = null, G = { state: 'menu' };
const mkGun = id => ({ id, mag: WEAPONS[id].mag, res: WEAPONS[id].res });
class Actor {
  constructor(name, squad, bot) { Object.assign(this, { name, squad, bot, pos: V(), vel: V(), yaw: 0, pitch: 0, r: .33, h: 1.78, k: 0, d: 0, money: 800, cash: 0, slots: {}, nades: {}, kit: false, phase: 0, recP: 0, recY: 0 }); this.side = squad ? opp(opt.side) : opt.side; this.strip(); this.skin(); }
  skin() { this.model && scene.remove(this.model.root); this.model = makeSoldier(this.side); scene.add(this.model.root); }
  strip() { this.slots = { 1: null, 2: mkGun('pike'), 3: { id: 'knife' } }; this.nades = { frag: 0, smoke: 0, flash: 0 }; this.nade = null; this.armor = 0; this.helmet = false; this.kit = false; this.cur = 2; }
  get gun() { return this.cur === 4 ? { id: this.nade || 'frag' } : this.slots[this.cur]; }
  get def() { return WEAPONS[this.gun.id]; }
  get eyeY() { return this.h - .14; }
  eye(o = V()) { return o.set(this.pos.x, this.pos.y + this.eyeY, this.pos.z); }
  reset(p, yaw) { Object.assign(this, { hp: 100, alive: true, h: 1.78, crouch: false, reload: 0, cool: 0, draw: .3, shots: 0, recP: 0, recY: 0, blind: 0, blindMax: 1, use: 0, deadT: 0, zoom: false, vspeed: 0, spreadAdd: 0, stepT: 0, stepY: 0, charge: false, seenAt: -9, ads: 0, burst: 0, yaw, pitch: 0, ground: true, ai: null, usePrev: false }); this.pos.copy(p); this.vel.set(0, 0, 0); const m = this.model; m.root.rotation.set(0, 0, 0); m.root.position.copy(p); m.root.visible = true; for (const g of ['frag', 'smoke', 'flash']) if (this.nades[g]) this.nade = g; if (this.slots[1]) { this.cur = 1; } else this.cur = 2; for (const s of [1, 2]) if (this.slots[s]) this.slots[s] = mkGun(this.slots[s].id); }
  equip(s) { if (s === 4) { const l = ['frag', 'smoke', 'flash'].filter(n => this.nades[n]); if (!l.length) return; if (this.cur === 4) this.nade = l[(l.indexOf(this.nade) + 1) % l.length]; else if (!this.nades[this.nade]) this.nade = l[0]; } else if (!this.slots[s] || s === this.cur) return; if (this.cur !== s) this.last = this.cur; this.cur = s; this.reload = 0; this.draw = this.def.draw; this.zoom = false; this.ads *= .3; this.burst = 0; this.shots = 0; if (this === me) sfx('click'); }
}
const opp = s => s === 'T' ? 'C' : 'T', foes = a => actors.filter(b => b.squad !== a.squad && b.alive), alive = side => actors.filter(a => a.alive && a.side === side);
const dirOf = (yaw, pitch) => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const inZone = p => ['A', 'B'].find(k => World.inRect(p, World.ZONES[k]));
function smokeBlocks(a, b) { for (const s of smokes) { if (s.age < .5 || s.age > 14.5) continue; const d = b.clone().sub(a), l = d.length(); d.divideScalar(l); const t = clamp(s.p.clone().sub(a).dot(d), 0, l); if (a.clone().addScaledVector(d, t).distanceTo(s.p) < 2.7) return true; } return false; }

function hitTest(o, d, c, max) { // returns {t, part}
  const x = c.pos.x, z = c.pos.z, y = c.pos.y, lean = c.crouch ? .08 : 0; let best = null;
  const hy = y + c.h - .15, ox = o.x - x - dirX(c) * .04, oy = o.y - hy, oz = o.z - z - dirZ(c) * .04, b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - .0225);
  if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) best = { t, part: 'head' }; }
  const A = d.x * d.x + d.z * d.z; if (A > 1e-6) for (const [y0, y1, r, part] of [[0, .46, .2, 'legs'], [.46, .84, .25 + lean, 'body']]) { const X = o.x - x, Z = o.z - z, B = X * d.x + Z * d.z, D = B * B - A * (X * X + Z * Z - r * r); if (D < 0) continue; const t = (-B - Math.sqrt(D)) / A, hY = o.y + d.y * t; if (t > 0 && t < max && hY > y + y0 * c.h && hY < y + y1 * c.h && (!best || t < best.t)) best = { t, part }; }
  return best;
}
const dirX = c => -Math.sin(c.yaw), dirZ = c => -Math.cos(c.yaw);
function spreadOf(a) { const w = a.def, sp = Math.hypot(a.vel.x, a.vel.z); let s = w.scoped && a.zoom ? w.scoped : (w.spread || 0) * (w.scoped ? 1 : 1 - .6 * (a.ads || 0)); s += (w.move || 0) * clamp((sp - 1.6) / 3.4, 0, 1) + (a.ground ? 0 : .09); return s * (a.crouch && a.ground ? .75 : 1) + a.spreadAdd; }
function trace(a, o, d, w, dmg, showFrom) {
  let from = o.clone(), left = 90, end = null, skip;
  for (let k = 0; k < 3; k++) {
    const h = World.raycast(from, d, left, skip), max = h ? h.t : left; let bt = null, who = null;
    for (const c of actors) if (c.alive && c.squad !== a.squad) { const r = hitTest(from, d, c, max); if (r && (!bt || r.t < bt.t)) { bt = r; who = c; } }
    if (who) { const p = from.clone().addScaledVector(d, bt.t); end = p; const dist = p.distanceTo(o); hurt(who, a, dmg * Math.pow(w.fall, dist / 25) * { head: w.id === 'brine' ? 2 : 4, body: 1, legs: .75 }[bt.part], w, bt.part); for (let i = 0; i < 5; i++) puff(p, d.clone().multiplyScalar(-.8).add(V(R() - .5, R() - .2, R() - .5)), '#8c2b20', .09, .5, .3, .6); break; }
    if (!h) { end = from.clone().addScaledVector(d, left); break; }
    end = from.clone().addScaledVector(d, h.t); impact(end, h.n, h.box.kind);
    if (h.box.kind === 'wood' && !w.pellets) { dmg *= .55; from = from.clone().addScaledVector(d, h.exit + .01); left -= h.exit; skip = h.box; } else break;
  }
  if (end) tracer(showFrom, end);
}
function heard(src, rad) { for (const b of actors) if (b.ai && b.alive && b.squad !== src.squad) { const d = b.pos.distanceTo(src.pos); if (d < rad) { b.ai.heard = { p: src.pos.clone().add(V((R() - .5) * d * .2, 0, (R() - .5) * d * .2)), t: G.time }; } } }
function fire(a, alt) {
  const w = a.def, g = a.gun; if (a.cool > 0 || a.reload > 0 || a.draw > 0 || G.state !== 'live') return false;
  if (w.burst && a.gun.mag <= 0) a.burst = 0; if (w.nade) { if (!a.nades[g.id]) return false; throwNade(a, g.id); return true; }
  const o = a.eye();
  if (w.melee) { a.cool = alt ? 1.05 : .5; a.kick = 1; sfx('swing', a.pos); const d = dirOf(a.yaw, a.pitch); for (const c of foes(a)) { const v = c.eye().sub(o); v.y *= .4; if (v.length() < (alt ? 1.7 : 2) && v.normalize().dot(d) > .7 && World.clearLine(o, c.eye())) { const back = V(dirX(c), 0, dirZ(c)).dot(d) > .5; hurt(c, a, back ? (alt ? 180 : 90) : alt ? 60 : 38, { id: 'knife', ...w, pen: .85 }, 'body'); sfx('stab', c.pos); break; } } return true; }
  if (g.mag <= 0) { if (!a.dry) { sfx('click', a.pos); a.dry = true; } startReload(a); return false; }
  g.mag--; a.cool = 60 / w.rpm; a.dry = false;
  const sp = spreadOf(a), rk = a.bot && !G.auto ? .4 : 1, base = dirOf(a.yaw + a.recY * rk, a.pitch + a.recP * rk), right = V(Math.cos(a.yaw), 0, -Math.sin(a.yaw)), up = right.clone().cross(base).normalize();
  const mz = muzzle(a);
  for (let i = 0; i < (w.pellets || 1); i++) { const r = sp * Math.sqrt(R()), t = R() * 6.283; trace(a, o, base.clone().addScaledVector(right, Math.cos(t) * r).addScaledVector(up, Math.sin(t) * r).normalize(), { id: g.id, ...w }, w.dmg, mz); }
  const n = a.shots++; a.recP += w.kick * (n < 9 ? 1 : .22) * (a.crouch ? .85 : 1); a.recY += w.kick * (n > 3 ? .75 : .15) * Math.sin(n * .5 + .6); a.sinceShot = 0; a.spreadAdd = Math.min(.02, a.spreadAdd + w.kick * .1); a.kick = 1;
  shot(g.id, a === view() ? null : a.pos); heard(a, w.quiet ? 20 : 48);
  if (a !== view()) { const f = flashes[fi = (fi + 1) % 8]; f.s.position.copy(mz); f.s.scale.setScalar(.5 + R() * .3); f.s.material.rotation = R() * 6; f.s.visible = true; f.t = .045; } else { vmStar.material.rotation = R() * 6; G.vmf = .045; }
  flashLight.position.copy(mz); flashLight.intensity = 26; if (w.burst) a.burst = a.burst > 0 ? a.burst - 1 : w.burst - 1; if (w.burst && !a.burst) a.cool = .26;
  if (g.mag === 0 && a === me) setTimeout(() => a.alive && a.gun === g && startReload(a), 250);
  return true;
}
function muzzle(a) { if (a === me && view() === me) { const d = dirOf(a.yaw, a.pitch), r = V(Math.cos(a.yaw), 0, -Math.sin(a.yaw)); return a.eye().addScaledVector(d, .8).addScaledVector(r, .13 * (1 - me.ads)).add(V(0, -.1 + .04 * me.ads, 0)); } const m = a.model.gun; m.updateWorldMatrix(true, false); return V(0, .03, gunGeo(a.gun.id).mz || -.3).applyMatrix4(m.matrixWorld); }
function startReload(a) { const g = a.gun, w = a.def; if (w.melee || w.nade || a.reload > 0 || g.mag >= w.mag || g.res <= 0) return; a.reload = w.reload; a.zoom = false; a.burst = 0; a.snd = 0; }
function hurt(c, by, dmg, w, part) {
  if (!c.alive) return; if (part !== 'legs' && c.armor > 0 && (part !== 'head' || c.helmet)) { const red = dmg * (1 - (w.pen ?? .6)); dmg -= red; c.armor = Math.max(0, c.armor - Math.ceil(red * .6 + dmg * .1)); }
  dmg = Math.round(dmg); c.hp -= dmg; if (by) by.cash += Math.min(dmg, 100);
  if (by === me && c !== me) { G.hm = .16; $('hm').className = 'hud'; sfx(part === 'head' ? 'head' : 'hit'); }
  if (c === me) { G.hurt = Math.min(1, G.hurt + dmg / 60 + .2); sfx('hurt'); if (by && by !== me) G.dirFrom = { p: by.pos.clone(), t: 1 }; c.recP += .006; }
  if (c.ai && by && by.squad !== c.squad) { c.ai.heard = { p: by.pos.clone(), t: G.time, hit: true }; }
  c.vel.x *= .7; c.vel.z *= .7; if (c.hp <= 0) kill(c, by, w, part);
}
function kill(c, by, w, part) {
  c.alive = false; c.hp = 0; c.d++; c.deadT = 0.001; c.zoom = false; c.fall = by ? wrap(Math.atan2(c.pos.x - by.pos.x, c.pos.z - by.pos.z) - c.yaw) : 0; c.use = 0;
  if (by && by !== c && by.squad !== c.squad) { by.k++; by.money = Math.min(16000, by.money + (w.reward || (w.melee ? 1500 : 300))); if (by === me) { sfx('kill'); G.hm = .3; $('hm').className = 'hud k'; } }
  const g = c.slots[1] || c.slots[2]; if (g) drop(g, c.pos, c.yaw); if (c.charge) { c.charge = false; dropCharge(c.pos); }
  const f = document.createElement('div'); if (c === me || by === me) f.className = 'me'; f.innerHTML = `${by && by !== c ? `<span class="${by.side}">${esc(by.name)}</span>` : ''}<em>${esc(w.name || 'Charge')}${part === 'head' ? ', headshot' : ''}</em><span class="${c.side}">${esc(c.name)}</span>`; $('feed').append(f); setTimeout(() => f.remove(), 6000); while ($('feed').children.length > 5) $('feed').firstChild.remove();
  if (c === me) G.spec = null; checkEnd();
}
function drop(g, p, yaw) { const m = nadeMesh(g.id); if (gunGeo(g.id).mag) m.add(new THREE.Mesh(gunGeo(g.id).mag, gunMat)); m.position.set(p.x + (R() - .5) * .6, p.y + .04, p.z + (R() - .5) * .6); m.rotation.set(0, yaw + R(), Math.PI / 2); drops.push({ g, m }); if (drops.length > 24) scene.remove(drops.shift().m); }
function dropCharge(p) { const c = G.charge; c.state = 'ground'; c.pos.copy(p); c.m.position.copy(p); c.m.visible = true; if (me.side === 'T') say('', 'The charge is on the ground', 2); }

// ---------- grenades ----------
function throwNade(a, id, dir, sp = 15) { a.nades[id]--; const d = dir || dirOf(a.yaw, a.pitch + .12); const p = a.eye().addScaledVector(d, .35); if (World.overlap(p.x, p.y - .05, p.z, .06, .1) >= 0) p.copy(a.eye()); nades.push({ id, a, p, v: d.clone().multiplyScalar(sp).addScaledVector(a.vel, .6), t: id === 'smoke' ? 2 : 1.7, m: nadeMesh(id) }); sfx('swing', a.pos); a.cool = .5; if (!a.nades[id]) { const n = ['frag', 'smoke', 'flash'].find(n => a.nades[n]); a.cur = a.slots[1] ? 1 : 2; a.nade = n || null; a.draw = a.def.draw; } }
function stepNades(dt) {
  for (const n of nades) {
    n.v.y -= 13 * dt; for (const ax of ['x', 'z', 'y']) { const o = n.p[ax]; n.p[ax] += n.v[ax] * dt; if (World.overlap(n.p.x, n.p.y - .05, n.p.z, .05, .1) >= 0 || (ax === 'y' && n.p.y < .05)) { n.p[ax] = o; if (Math.abs(n.v[ax]) > 1.2) sfx('bounce', n.p); n.v[ax] *= -.42; if (ax === 'y') { n.v.x *= .8; n.v.z *= .8; } } }
    n.m.position.copy(n.p); n.m.rotation.x += n.v.length() * dt * 1.5; n.t -= dt;
    if (n.t <= 0) { n.done = true; scene.remove(n.m);
      if (n.id === 'frag') { boom(n.p); for (const c of actors) if (c.alive && (c.squad !== n.a.squad || c === n.a)) { const q = c.eye(); q.y -= .5; const d = q.distanceTo(n.p); if (d < 7.5 && World.clearLine(n.p.clone().add(V(0, .15, 0)), q)) hurt(c, n.a, 105 * Math.pow(1 - d / 7.5, 1.1), { name: 'Frag', pen: .55 }, 'body'); } }
      else if (n.id === 'flash') { sfx('flash', n.p); boomLight.position.copy(n.p); boomLight.intensity = 500; for (const c of actors) if (c.alive) { const e = c.eye(), d = n.p.clone().sub(e), l = d.length(); if (l < 32 && World.clearLine(e, n.p) && !smokeBlocks(e, n.p)) { const f = dirOf(c.yaw, c.pitch).dot(d.normalize()), k = (f > .4 ? 1 : f > -.1 ? .5 : .15) * clamp(1.25 - l / 32, 0, 1); if (k > .1) { c.blind = c.blindMax = k * 3.2; if (c === me && k > .4) sfx('ring'); } } } }
      else { sfx('smoke', n.p); const s = { p: n.p.clone().add(V(0, 1.1, 0)), age: 0, m: new THREE.Group() }; for (let i = 0; i < 34; i++) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: new THREE.Color().setScalar(.62 + R() * .22), transparent: true, depthWrite: false, opacity: 0, rotation: R() * 6 })); const d = V(R() - .5, (R() - .5) * .75, R() - .5).normalize().multiplyScalar(Math.cbrt(R()) * 2.3); q.userData = { d, s: 2.6 + R() * 1.3, r: (R() - .5) * .25 }; s.m.add(q); } s.m.position.copy(s.p); scene.add(s.m); smokes.push(s); }
    }
  }
  nades = nades.filter(n => !n.done);
  for (const s of smokes) { s.age += dt; const g = 1 - Math.exp(-s.age * 3), o = clamp((16 - s.age) / 2, 0, 1) * g; for (const q of s.m.children) { const u = q.userData; q.position.copy(u.d).multiplyScalar(g); q.scale.setScalar(u.s * (.3 + .7 * g)); q.material.rotation += u.r * dt; q.material.opacity = o * .95; } if (s.age > 16) { scene.remove(s.m); s.m.children.forEach(q => q.material.dispose()); } }
  smokes = smokes.filter(s => s.age <= 16);
}

// ---------- match flow ----------
function say(h, p = '', t = 3) { $('say').children[0].textContent = h; $('say').children[1].textContent = p; $('say').style.opacity = 1; G.sayT = t; }
function newMatch() {
  for (const a of actors) scene.remove(a.model.root); actors = []; me = new Actor('You', 0, false); actors.push(me, ...NAMES[0].map(n => new Actor(n, 0, true)), ...NAMES[1].map(n => new Actor(n, 1, true)));
  if (G.charge) scene.remove(G.charge.m); const m = chargeModel(); scene.add(m);
  G = { state: 'freeze', round: 0, score: [0, 0], loss: [0, 0], time: 0, hm: 0, hurt: 0, charge: { m, pos: V() }, vmf: 0, sayT: 0, auto: false }; $('feed').innerHTML = ''; nextRound();
}
function nextRound() {
  G.round++; for (const n of nades) scene.remove(n.m); for (const s of smokes) scene.remove(s.m); for (const d of drops) scene.remove(d.m); nades = []; smokes = []; drops = [];
  if (G.round === 7) { for (const a of actors) { a.side = opp(a.side); a.money = 800; a.strip(); a.skin(); } G.loss = [0, 0]; G.vmId = null; }
  const cnt = { T: 0, C: 0 }; for (const a of actors) { const s = World.SPAWN[a.side], i = cnt[a.side]++, x = (a.side === 'T' ? 38 : 35) + i * 2.2, z = a.side === 'T' ? 57.5 : 7; if (!a.alive && G.round > 1 && G.round !== 7) a.strip(); a.reset(V(x, 0, z), a.side === 'T' ? 0 : Math.PI); }
  G.state = 'freeze'; G.t = 9; G.planted = false; G.time = 0; G.liveAt = 0; G.site = R() < .5 ? 'A' : 'B'; G.exec = 15 + R() * 14; G.intel = null; G.spec = null; G.charge.state = 'held'; G.charge.m.visible = false; G.hurt = 0; G.beep = 0; decals.count = 0; di = 0;
  const T = actors.filter(a => a.side === 'T'), c = me.side === 'T' && R() < .3 ? me : pick(T.filter(a => a.bot)); c.charge = true;
  for (const a of actors) if (a.bot || G.auto) { botBuy(a); botPlan(a); }
  say(`Round ${G.round}`, me.side === 'T' ? (me.charge ? 'You have the charge. Plant it at A or B.' : `Your squad is heading to ${G.site}. Protect the charge.`) : 'Hold both sites. Stop the plant.', 5); if (G.round === 7) say('Sides swapped', me.side === 'T' ? 'You are attacking now.' : 'You are defending now.', 5); sfx('start'); if (me.bot === false && !G.auto) openBuy();
}
function checkEnd() { if (G.state !== 'live') return; if (!alive('T').length && !G.planted) endRound('C', 'All attackers are down'); else if (!alive('C').length) endRound('T', 'All defenders are down'); }
function endRound(side, why) {
  if (G.state !== 'live') return; G.state = 'over'; G.t = 5; closeBuy(); const sq = actors.find(a => a.side === side).squad; G.score[sq]++; G.loss[sq] = 0; G.loss[1 - sq] = Math.min(4, G.loss[1 - sq] + 1);
  for (const a of actors) a.money = Math.min(16000, a.money + (a.squad === sq ? 3250 : 1400 + 500 * (G.loss[a.squad] - 1)) + (G.planted && a.side === 'T' && a.squad !== sq ? 600 : 0));
  const won = sq === 0; sfx(won ? 'win' : 'lose'); if (G.score[sq] >= 7) { G.state = 'end'; G.t = 6; say(won ? 'Match won' : 'Match lost', `${G.score[0]} to ${G.score[1]}`, 99); } else say(won ? 'Round won' : 'Round lost', why, 5);
}
function useAction(a, on, dt) { // plant or defuse while held
  const c = G.charge; let need = 0, what;
  if (on && a.alive && G.state === 'live' && a.ground) { if (a.charge && !G.planted && inZone(a.pos)) { need = 3.2; what = 'Planting'; } else if (a.side === 'C' && G.planted && Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 1.7 && Math.abs(a.pos.y - c.pos.y) < 1.2) { need = a.kit ? 4 : 8; what = 'Defusing'; } }
  if (!need) { a.use = 0; a.using = null; return; }
  a.using = what; a.use += dt / need; a.vel.x = a.vel.z = 0; if (a.use < 1) return; a.use = 0; a.using = null;
  if (what === 'Planting') { a.charge = false; G.planted = true; G.site = inZone(a.pos); G.t = 40; c.state = 'planted'; c.pos.copy(a.pos).addScaledVector(V(dirX(a), 0, dirZ(a)), .35); c.pos.y = a.pos.y; c.m.position.copy(c.pos); c.m.visible = true; a.money += 300; say('Charge planted', `Site ${G.site}. 40 seconds.`, 3); sfx('start'); for (const b of actors) if (b.ai) botPlan(b); }
  else { c.state = 'safe'; a.money += 300; endRound('C', `${a.name === 'You' ? 'You' : a.name} defused the charge`); }
}
function stepMatch(dt) {
  G.time += dt; G.t -= dt; if (G.sayT > 0 && (G.sayT -= dt) <= 0) $('say').style.opacity = 0;
  if (G.state === 'freeze' && G.t <= 0) { G.state = 'live'; G.t = 105; G.liveAt = G.time; if (!$('buy').hidden) closeBuy(); }
  else if (G.state === 'live') {
    if (G.planted) { G.beep -= dt; if (G.beep <= 0) { sfx('beep', G.charge.pos); G.beep = clamp(G.t / 40, .1, 1); } if (G.t <= 0) { G.charge.m.visible = false; boom(G.charge.pos.clone().add(V(0, .5, 0)), true); endRound('T', 'The charge went off'); for (const a of actors) if (a.alive) { const d = a.pos.distanceTo(G.charge.pos); if (d < 18) hurt(a, null, 260 * (1 - d / 18), { name: 'Charge', pen: .8 }, 'body'); } } }
    else if (G.t <= 0) endRound('C', 'Time ran out');
    if (G.charge.state === 'ground') for (const a of actors) if (a.alive && a.side === 'T' && a.pos.distanceTo(G.charge.pos) < 1) { a.charge = true; G.charge.state = 'held'; G.charge.m.visible = false; if (a === me) say('', 'You have the charge', 2); if (a.ai) botPlan(a); break; }
  } else if (G.state === 'over' && G.t <= 0) nextRound(); else if (G.state === 'end' && G.t <= 0) toMenu();
}

// ---------- buying ----------
const canBuy = a => a.alive && (G.state === 'freeze' || (G.state === 'live' && !G.planted && G.time - G.liveAt < 15)) && World.inRect(a.pos, World.SPAWN[a.side], 2);
function buyState(a, id) { const w = WEAPONS[id] || GEAR[id]; let price = w.price, own = false; if (w.nade) own = a.nades[id] >= w.max; else if (w.slot) own = a.slots[w.slot]?.id === id; else if (id === 'kit') own = a.kit; else if (id === 'armor') own = a.armor >= 100; else { own = a.armor >= 100 && a.helmet; if (a.armor >= 100) price = 350; } return { price, own, ok: !own && a.money >= price && !(id === 'kit' && a.side === 'T') }; }
function buy(a, id) { const s = buyState(a, id); if (!canBuy(a) || !s.ok) { if (a === me) sfx('deny'); return false; } const w = WEAPONS[id]; a.money -= s.price; if (w?.nade) { a.nades[id]++; a.nade = id; } else if (w) { if (a.slots[w.slot] && w.slot === 1) drop(a.slots[1], a.pos, a.yaw); a.slots[w.slot] = mkGun(id); a.cur = w.slot; a.draw = w.draw; a.reload = 0; } else if (id === 'kit') a.kit = true; else { a.armor = 100; if (id === 'helmet') a.helmet = true; } if (a === me) sfx('cash'); return true; }
function botBuy(a) { const m = a.money, prim = a.slots[1]; if (!prim) { if (m > 6000 && R() < .22) buy(a, 'longshore'); else if (m >= 3700) buy(a, pick(['kestrel', 'drake', 'halyard', 'merrow', m >= 4100 ? 'corvane' : 'kestrel'])); else if (m >= 3000 && R() < .6) buy(a, R() < .5 ? 'merrow' : 'halyard'); else if (m >= 2100 && R() < .75) buy(a, R() < .7 ? 'wasp' : 'brine'); else if (m < 1000 && R() < .4) buy(a, 'harrow'); } buy(a, 'helmet') || buy(a, 'armor'); if (a.side === 'C' && R() < .6) buy(a, 'kit'); for (const n of ['flash', 'frag', 'smoke']) if (R() < .6 && a.money > 400) buy(a, n); a.cur = a.slots[1] ? 1 : 2; }
const SHOP = ['pike', 'harrow', 'brine', 'wasp', 'merrow', 'halyard', 'kestrel', 'drake', 'corvane', 'longshore', 'armor', 'helmet', 'kit', 'frag', 'smoke', 'flash'], SK = '1234567890qwerty'.split('');
function drawBuy() { $('bm').textContent = '$' + me.money; SHOP.forEach((id, i) => { let b = $('shop').children[i]; if (!b) { b = document.createElement('button'); $('shop').append(b); b.onclick = () => { buy(me, id); drawBuy(); }; } const w = WEAPONS[id] || GEAR[id], s = buyState(me, id); b.disabled = !s.ok && !s.own; b.className = s.own ? 'own' : ''; b.hidden = id === 'kit' && me.side === 'T'; b.innerHTML = `<b><span>${esc(w.name)}</span><span>${touch ? '' : SK[i].toUpperCase()}</span></b><small>${esc(w.note)}</small><span>${s.own ? 'Owned' : '$' + s.price}</span>`; }); }
function openBuy() { if (!canBuy(me) || !G.running) return; $('buy').hidden = false; drawBuy(); unlock(); }
function closeBuy() { if ($('buy').hidden) return; $('buy').hidden = true; if (G.running && !G.paused) lock(); }
$('bx').onclick = closeBuy;

// ---------- bots ----------
const TUNE = { def: 1 }; // below 1, defenders react faster while holding an angle
function botPlan(a) {
  const ai = a.ai = { ...(a.ai || { heard: null, react: 0, seen: null, err: V(), think: R() * .1, burst: 0, strafe: 0, stuck: 0, target: null }), path: null, goal: null, hold: null, look: null };
  if (a.side === 'T') { if (G.planted) { const p = pick(GUARD[G.site]); ai.hold = { x: p[0], z: p[1] }; } else { ai.route = pick(ROUTES[G.site]).map(p => ({ x: p[0] + (R() - .5) * 2, z: p[1] + (R() - .5) * 2 })); if (G.time - G.liveAt > G.exec && G.state === 'live') ai.route = []; const p = pick(a.charge ? PLANT[G.site] : [...PLANT[G.site], ...GUARD[G.site]]); ai.final = { x: p[0], z: p[1] }; } }
  else if (!G.planted) { const i = actors.filter(b => b.side === 'C').indexOf(a), k = ['A', 'B', G.round % 2 ? 'M' : 'A', G.round % 2 ? 'B' : 'M'][i]; const p = pick(POSTS[k]); ai.post = k; ai.hold = { x: p[0], z: p[1], lx: p[2], lz: p[3] }; }
}
const canSee = (a, b) => { const e = a.eye(); for (const y of [b.eyeY, b.h * .55]) { const t = V(b.pos.x, b.pos.y + y, b.pos.z); if (World.clearLine(e, t) && !smokeBlocks(e, t)) return true; } return false; };
function stepBot(a, dt) {
  const ai = a.ai, D = G.auto && a === me ? DIFF[1] : DIFF[a.squad ? +opt.diff : 1], inp = { x: 0, z: 0, walk: false, crouch: false, jump: false }; let use = false;
  if (G.state === 'freeze') { a.inp = inp; return; }
  ai.think -= dt;
  if (ai.think <= 0) { ai.think = .1; let best = null, bd = 1e9; if (a.blind < .6) for (const b of foes(a)) { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - a.yaw)); if (d > 62 || (off > 1.05 && b !== ai.target && d > 2.5)) continue; if (d * (b === ai.target ? .7 : 1) < bd && canSee(a, b)) { bd = d; best = b; } }
    if (best && best !== ai.target) { ai.react = G.time - (ai.lost ?? -9) < 1.5 ? .12 : D.react * (.7 + R() * .6) * (a.blind > 0 ? 2 : 1) * (a.side === 'C' && !G.planted ? TUNE.def : 1); const e = D.err * (1 + bd / 60); ai.err.set((R() - .5) * 2 * e, (R() - .5) * e, 0); ai.head = R() < D.head; }
    if (best) { ai.seen = { p: best.pos.clone(), t: G.time }; best.seenAt = G.time; best.seenBy = a.squad; if (a.side === 'C' && !G.intel) { const z = best.pos.x > 50 ? 'A' : best.pos.x < 24 ? 'B' : null; if (z && best.pos.z < 48) { G.intel = z; for (const c of actors) if (c.ai && c.side === 'C' && c.ai.post !== z && R() < .55) { const p = pick(POSTS[z]); c.ai.post = z; c.ai.hold = { x: p[0], z: p[1], lx: best.pos.x, lz: best.pos.z }; c.ai.path = null; } } } }
    else if (ai.target) ai.lost = G.time; ai.target = best && best.alive ? best : null;
    // Goal for this moment
    let g = null; const c = G.charge, now = G.time - G.liveAt;
    if (G.state !== 'live') g = null;
    else if (a.side === 'T') { if (G.planted) g = ai.hold; else if (c.state === 'ground' && !actors.some(b => b.side === 'T' && b.alive && b !== a && b.bot && b.pos.distanceTo(c.pos) < a.pos.distanceTo(c.pos))) g = c.pos; else if (ai.route?.length) { g = ai.route[0]; if (Math.hypot(g.x - a.pos.x, g.z - a.pos.z) < 2 && (ai.route.length > 1 || now > G.exec)) ai.route.shift(); } else g = ai.final; if (now > 62 && !G.planted) ai.route = []; }
    else if (G.planted) { g = c.pos; } else g = ai.hold;
    if (g && (!ai.goal || Math.hypot(ai.goal.x - g.x, ai.goal.z - g.z) > .6 || (!ai.path && Math.hypot(g.x - a.pos.x, g.z - a.pos.z) > .9))) { ai.goal = { x: g.x, z: g.z }; ai.path = World.findPath(a.pos.x, a.pos.z, g.x, g.z); }
    const moved = ai.lp ? ai.lp.distanceTo(a.pos) : 1; if (ai.want && moved < .12) { ai.stuck += .1; if (ai.stuck > .5) { inp.jump = R() < .5; ai.side = R() < .5 ? -1 : 1; ai.unstick = .4; ai.path = null; ai.goal = null; ai.stuck = 0; } } else ai.stuck = 0; ai.lp = a.pos.clone();
    if (ai.seen && !ai.target && G.time - ai.seen.t < 3 && G.time - ai.seen.t > .6 && !ai.threw) { const n = ['frag', 'flash'].find(n => a.nades[n]), d = Math.hypot(ai.seen.p.x - a.pos.x, ai.seen.p.z - a.pos.z); if (n && d > 9 && d < 24 && R() < .12) { const an = Math.atan2(-(ai.seen.p.x - a.pos.x), -(ai.seen.p.z - a.pos.z)), s = 15, pt = .5 * Math.asin(clamp(13 * d / (s * s), -1, 1)); ai.threw = true; a.yaw = an; throwNade(a, n, dirOf(an, pt + .06), s); } }
    if (a.nades.smoke && a.side === 'T' && !G.planted && ai.route && !ai.route.length && now > G.exec && R() < .08) { const s = PLANT[G.site][0], d = Math.hypot(s[0] - a.pos.x, s[1] - a.pos.z); if (d > 9 && d < 26) { const an = Math.atan2(-(s[0] - a.pos.x), -(s[1] - 4 - a.pos.z)); throwNade(a, 'smoke', dirOf(an, .5 * Math.asin(clamp(13 * d / 225, -1, 1)) + .06), 15); } }
  }
  const t = ai.target; let wantYaw = null, wantPitch = 0, turn = D.turn; ai.want = false;
  const e = a.eye(), gd = a.def;
  if (t && t.alive) {
    if (a.cur !== 4 && a.slots[1] && a.cur !== 1 && (a.slots[1].mag || a.slots[1].res)) a.equip(1); ai.react -= dt; const k = Math.exp(-D.settle * dt); ai.err.multiplyScalar(k); const dx = t.pos.x - e.x, dz = t.pos.z - e.z, d = Math.hypot(dx, dz), ty = t.pos.y + (ai.head ? t.eyeY : t.h * .68), ht = World.clearLine(e, V(t.pos.x, t.pos.y + t.h * .6, t.pos.z)) ? ty : t.pos.y + t.eyeY; const wob = D.err * .28;
    wantYaw = Math.atan2(-dx, -dz) + ai.err.x + Math.sin(G.time * 3.1 + a.pos.x) * wob; wantPitch = Math.atan2(ht - e.y, d) + ai.err.y + Math.sin(G.time * 2.3) * wob * .5; const off = Math.hypot(wrap(wantYaw - a.yaw), wantPitch - a.pitch);
    const planting = a.use > .5; if (planting && ai.react > -.4) use = true;
    if (!use) { if (gd.zoom) a.zoom = d > 7; if (ai.react <= 0 && off < Math.max(.035, .35 / d) + .01 && a.cool <= 0) { if (a.gun.mag === 0) { if (a.gun.res && !(d < 14 && a.cur === 1)) startReload(a); else a.equip(a.cur === 1 ? 2 : 1); } else if (ai.burst > 0) { if (fire(a) && --ai.burst <= 0) { ai.pause = gd.auto ? .16 + d * .012 : .06 + R() * .12; ai.burst = 0; } } else if ((ai.pause -= dt * 1) <= 0 || !ai.pause) ai.burst = gd.auto ? (d < 9 ? 12 : d < 22 ? 5 : 3) : 1; }
      ai.strafe -= dt; if (ai.strafe <= 0) { ai.strafe = .35 + R() * .7; ai.sd = pick([-1, 0, 0, 1]); if (d > 13 && gd.auto && R() < .3) ai.cr = !ai.cr; } if (a.cool > 0 && d > 10 && ai.burst > 0) ai.sd = 0; const s = ai.sd || 0; inp.x = Math.cos(a.yaw) * s; inp.z = -Math.sin(a.yaw) * s; if (a.reload > 0) { inp.x = Math.cos(a.yaw) * (ai.sd || 1); inp.z = -Math.sin(a.yaw) * (ai.sd || 1); } inp.crouch = !!ai.cr && d > 13; }
  } else {
    a.zoom = false; ai.cr = false; ai.burst = 0; if (!gd.melee && !gd.nade && a.gun.mag < gd.mag * .5 && a.gun.res) startReload(a);
    const h = ai.heard && G.time - ai.heard.t < 2.5 ? ai.heard.p : ai.seen && G.time - ai.seen.t < 3.5 ? ai.seen.p : null; const c = G.charge;
    if (a.charge && !G.planted && inZone(a.pos) && G.state === 'live' && (!ai.path?.length || Math.hypot(ai.final.x - a.pos.x, ai.final.z - a.pos.z) < 1.6)) use = true;
    if (a.side === 'C' && G.planted && a.pos.distanceTo(c.pos) < 1.5) { const nearer = actors.some(b => b !== a && b.alive && b.side === 'C' && b.using); if (!nearer) use = true; }
    const p = ai.path; if (p?.length && !use) { while (p.length > 1 && Math.hypot(p[0].x - a.pos.x, p[0].z - a.pos.z) < .7) p.shift(); let i = 0; for (let j = Math.min(p.length - 1, 7); j > 0; j--) if (World.walkable(a.pos.x, a.pos.z, p[j].x, p[j].z)) { i = j; break; } if (i) p.splice(0, i); const dx = p[0].x - a.pos.x, dz = p[0].z - a.pos.z, l = Math.hypot(dx, dz); if (p.length === 1 && l < .45) ai.path = null; else { inp.x = dx / l; inp.z = dz / l; ai.want = true; if (ai.unstick > 0) { ai.unstick -= dt; const q = inp.x; inp.x = inp.x * .3 - inp.z * ai.side; inp.z = inp.z * .3 + q * ai.side; } } const f = p[Math.min(p.length - 1, 4)]; if (Math.hypot(f.x - a.pos.x, f.z - a.pos.z) > .8) wantYaw = Math.atan2(-(f.x - a.pos.x), -(f.z - a.pos.z)); }
    else if (ai.hold?.lx) wantYaw = Math.atan2(-(ai.hold.lx - a.pos.x), -(ai.hold.lz - a.pos.z)) + Math.sin(G.time * .7 + a.pos.x) * .22; else if (ai.path === null || !p?.length) { const c0 = G.planted ? G.charge.pos : { x: 40, z: a.side === 'T' ? 20 : 40 }; wantYaw = Math.atan2(-(c0.x - a.pos.x), -(c0.z - a.pos.z)) + Math.sin(G.time * .6 + a.pos.z) * .9; }
    if (h) { wantYaw = Math.atan2(-(h.x - a.pos.x), -(h.z - a.pos.z)); if (ai.want) { inp.walk = true; } } turn *= .75;
    if (ai.want && a.slots[1]) a.equip(1);
  }
  for (const b of actors) if (b !== a && b.alive && b.squad === a.squad) { const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz); if (d < .85 && d > .01) { inp.x += dx / d * .7; inp.z += dz / d * .7; } }
  if (wantYaw !== null) { const d = wrap(wantYaw - a.yaw), m = turn * dt; a.yaw = wrap(a.yaw + clamp(d * Math.min(1, dt * turn * 1.6), -m, m)); a.pitch += clamp((wantPitch - a.pitch) * Math.min(1, dt * turn * 1.6), -m, m); }
  useAction(a, use, dt); if (use) { inp.x = inp.z = 0; inp.crouch = true; } a.inp = inp;
}

// ---------- shared movement and weapon timing ----------
function stepActor(a, dt) {
  if (!a.alive) { a.deadT += dt; return; }
  const i = a.inp || { x: 0, z: 0 }, w = a.def; a.crouch = !!i.crouch; const th = a.crouch ? 1.28 : 1.78; if (th > a.h) { if (World.overlap(a.pos.x, a.pos.y + .01, a.pos.z, a.r, Math.min(th, a.h + dt * 4)) < 0) a.h = Math.min(th, a.h + dt * 4); } else a.h = Math.max(th, a.h - dt * 5);
  let max = 5.6 * w.speed * (a.crouch ? .42 : i.walk ? .5 : 1) * (a.bot ? (a.zoom ? .55 : 1) : 1 - .42 * a.ads); if (G.state === 'freeze' || a.use > 0) max = 0; const l = Math.hypot(i.x, i.z), wx = l ? i.x / l * Math.min(1, l) : 0, wz = l ? i.z / l * Math.min(1, l) : 0;
  if (a.ground) { const s = Math.hypot(a.vel.x, a.vel.z); if (s > 0) { const k = Math.max(0, s - Math.max(s, 1.4) * 7.5 * dt) / s; a.vel.x *= k; a.vel.z *= k; } }
  const cur = a.vel.x * wx + a.vel.z * wz, add = clamp((a.ground ? max : Math.min(max, 1)) - cur, 0, (a.ground ? 62 : 26) * dt); if (l) { a.vel.x += wx * add; a.vel.z += wz * add; }
  if (i.jump && a.ground && max) { a.vel.y = 5.3; a.ground = false; i.jump = false; }
  a.landed = 0; World.moveBody(a, dt); if (a.landed > 3) { sfx('land', a.pos); heard(a, 14); if (a === me) G.dip = Math.min(.12, a.landed * .012); if (a.landed > 9) hurt(a, null, (a.landed - 9) * 12, { name: 'Fall', pen: 1 }, 'legs'); }
  a.stepY = damp(a.stepY || 0, 0, 14, dt); const sp = Math.hypot(a.vel.x, a.vel.z); a.phase += sp * dt * 2.1; if (a.ground && sp > 3.1) { a.stepT += sp * dt; if (a.stepT > 2.1) { a.stepT = 0; sfx('step', a === view() ? null : a.pos); heard(a, 13); } }
  a.cool = Math.max(0, a.cool - dt); if (a.burst > 0 && a.cool <= 0 && !(a.gun.mag > 0 && fire(a))) a.burst = 0; a.draw = Math.max(0, a.draw - dt); a.blind = Math.max(0, a.blind - dt); a.kick = damp(a.kick || 0, 0, 13, dt); a.sinceShot = (a.sinceShot ?? 9) + dt; a.spreadAdd = damp(a.spreadAdd, 0, 7, dt);
  if (a.sinceShot > 60 / (w.rpm || 600) + .04) { a.recP = damp(a.recP, 0, 9, dt); a.recY = damp(a.recY, 0, 9, dt); if (a.sinceShot > .3) a.shots = 0; }
  if (a.reload > 0) { const g = a.gun, f = 1 - a.reload / w.reload; if (a === view() || a.pos.distanceTo(cam.position) < 14) { if (f > .15 && a.snd < 1) { a.snd = 1; sfx('magout', a === me ? null : a.pos); } if (f > .6 && a.snd < 2) { a.snd = 2; sfx('magin', a === me ? null : a.pos); } } a.reload -= dt; if (a.reload <= 0) { const n = Math.min(w.mag - g.mag, g.res); g.mag += n; g.res -= n; a.dry = false; a.shots = 0; } }
}
function pose(a, dt) {
  const m = a.model, r = m.root; r.visible = !(a === view() && a.alive && !G.third); if (!a.alive) { const f = Math.min(1, a.deadT * 2.4), k = f * f * (3 - 2 * f); r.rotation.set(0, a.yaw, 0); r.rotateY(a.fall || 0); r.rotateX(k * 1.5); r.rotateY(-(a.fall || 0)); r.position.set(a.pos.x, a.pos.y + k * .14, a.pos.z); m.arms.rotation.x = damp(m.arms.rotation.x, .9, 6, dt); m.legs[0][0].rotation.x = damp(m.legs[0][0].rotation.x, .5, 6, dt); m.gun.visible = false; return; }
  m.gun.visible = true; m.setGun(a.gun.id); m.breathe(G.time + a.pos.x, dt); const s = Math.hypot(a.vel.x, a.vel.z), mv = clamp(s / 5, 0, 1), c = (1.78 - a.h) / .5; r.position.set(a.pos.x, a.pos.y + a.stepY, a.pos.z); r.rotation.y = a.yaw; m.hips.position.y = .92 - c * .37 + Math.abs(Math.sin(a.phase)) * .045 * mv;
  const fw = clamp((a.vel.x * dirX(a) + a.vel.z * dirZ(a)) / 4, -1, 1), st = clamp((a.vel.x * Math.cos(a.yaw) - a.vel.z * Math.sin(a.yaw)) / 4, -1, 1);
  const kn = 1 - Math.min(1, mv * 3); // settle on one knee when still
  m.legs.forEach(([t, k], i) => { const p = Math.sin(a.phase + i * Math.PI), q = Math.max(0, Math.cos(a.phase + i * Math.PI)); const air = a.ground ? 0 : .5; t.rotation.x = p * .75 * (fw || mv * .3) + c * (1.15 + kn * (i ? -1.0 : .3)) + air * (i ? 1 : .3) - (i ? 1 : -1) * (1 - mv) * .1; t.rotation.z = p * .4 * st; k.rotation.x = -(q * 1 * mv + c * (1.75 + kn * (i ? -.1 : -.3)) + air * .9); m.feet[i].rotation.x = -(t.rotation.x + k.rotation.x) * .75; });
  m.torso.rotation.x = -.1 * mv - c * .18 + a.pitch * .25; m.torso.rotation.y = Math.sin(a.phase) * .06 * mv; m.arms.rotation.x = a.pitch * .75 - m.torso.rotation.x * .4 + (a.kick || 0) * .05 - (a.reload > 0 ? .28 : 0) - (a.using ? .6 : 0); m.head.rotation.x = a.pitch * .6 - m.torso.rotation.x * .4;
}

// ---------- player input ----------
const keys = {}, mouse = { l: false, r: false, dx: 0, dy: 0 }; let noLock = touch, joy = { x: 0, y: 0 }, tcr = false;
const playing = () => G.running && !G.paused, shopOpen = () => !$('buy').hidden;
function lock() { if (noLock) return; try { const p = $('c').requestPointerLock(); p?.catch?.(() => { G.lockFail = (G.lockFail || 0) + 1; if (G.lockFail > 1) noLock = true; else if (playing()) setPause(true); }); } catch { noLock = true; } }
function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) G.lockFail = 0; else if (playing() && !shopOpen() && !noLock) setPause(true); });
document.addEventListener('pointerlockerror', () => { if (!G.lockOnce) { G.lockOnce = 1; return; } noLock = true; });
addEventListener('mousemove', e => { if (playing() && !shopOpen() && !touch && (document.pointerLockElement || noLock)) { mouse.dx += clamp(e.movementX, -250, 250); mouse.dy += clamp(e.movementY, -250, 250); } });
$('c').addEventListener('mousedown', e => { if (!playing() || shopOpen() || touch) return; if (!document.pointerLockElement && !noLock) return lock(); if (e.button === 0) { mouse.l = true; mouse.lp = true; } if (e.button === 2) mouse.r = mouse.rp = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; G.aimOn = false; });
addEventListener('wheel', e => { if (playing() && me.alive && !shopOpen()) cycle(Math.sign(e.deltaY)); }, { passive: true });
function cycle(d) { const l = [1, 2, 3, 4].filter(s => s === 4 ? Object.values(me.nades).some(Boolean) : me.slots[s]); me.equip(l[(l.indexOf(me.cur) + d + l.length) % l.length]); }
addEventListener('keydown', e => {
  if (!G.running) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !G.paused) e.preventDefault(); if (e.repeat) return;
  if (shopOpen()) { if (e.code === 'KeyB' || e.code === 'Escape') closeBuy(); const i = SK.indexOf(e.key.toLowerCase()); if (i >= 0) { buy(me, SHOP[i]); drawBuy(); } return; }
  if (e.code === 'KeyP' || (e.code === 'Escape' && noLock)) return setPause(!G.paused); if (G.paused) return; keys[e.code] = true; if (e.code === 'Tab') { $('board').hidden = false; drawBoard(); }
  if (!me.alive) return; const c = e.code; if (/^Digit[1-4]$/.test(c)) me.equip(+c[5]); else if (c === 'KeyQ' && me.last) me.equip(me.last); else if (c === 'KeyR') startReload(me); else if (c === 'KeyF') mouse.rp = true; else if (c === 'KeyB') openBuy(); else if (c === 'KeyE') tryPickup(); else if (c === 'KeyG') { const s = me.cur; if (s < 3 && me.slots[s]) { drop(me.slots[s], me.pos.clone().addScaledVector(dirOf(me.yaw, 0), 1), me.yaw); me.slots[s] = null; me.cur = me.slots[1] ? 1 : me.slots[2] ? 2 : 3; me.draw = .3; me.reload = 0; } }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('board').hidden = true; });
const nearDrop = () => drops.reduce((b, d) => { const l = Math.hypot(d.m.position.x - me.pos.x, d.m.position.z - me.pos.z); return l < 1.6 && (!b || l < b.l) ? { d, l } : b; }, null)?.d;
function tryPickup() { if ((me.charge && inZone(me.pos)) || (G.planted && me.side === 'C' && me.pos.distanceTo(G.charge.pos) < 1.7)) return; const d = nearDrop(); if (!d) return; const s = WEAPONS[d.g.id].slot; if (me.slots[s]) drop(me.slots[s], me.pos, me.yaw); me.slots[s] = d.g; me.cur = s; me.draw = .5; me.reload = 0; scene.remove(d.m); drops.splice(drops.indexOf(d), 1); sfx('magin'); }
function stepPlayer(dt) {
  if (!me.alive || G.auto) return; const z = Math.tan(cam.fov * Math.PI / 360) / Math.tan(32 * Math.PI / 180), s = .0022 * opt.sens * z; me.yaw = wrap(me.yaw - mouse.dx * s + ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 2.2 * z); me.pitch = clamp(me.pitch - mouse.dy * s + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * dt * 1.5 * z, -1.5, 1.5); mouse.dx = mouse.dy = 0;
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - joy.y, r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw); me.inp = { x: -sn * f + cs * r, z: -cs * f - sn * r, jump: keys.Space, walk: keys.ShiftLeft, crouch: keys.KeyC || keys.ControlLeft || tcr }; if (keys.Space) keys.Space = false;
  useAction(me, keys.KeyE, dt);
  { const w = me.def, want = opt.aim === 'toggle' || touch ? G.aimOn : mouse.r || keys.KeyF; if (w.melee || w.nade || me.reload > 0) G.aimOn = false; const can = want && !w.melee && !w.nade && me.draw <= 0 && me.reload <= 0 && !me.use && !shopOpen() && !(w.zoom && me.cool > .3); me.ads = clamp(me.ads + (can ? dt : -dt) / (w.zoom ? .24 : w.slot === 2 ? .13 : .18), 0, 1); const z = !!w.zoom && me.ads > .92; if (z !== me.zoom) { me.zoom = z; if (z) sfx('click'); } }
  if (shopOpen() || me.use > 0) { mouse.lp = mouse.rp = false; return; }
  if (mouse.rp) { mouse.rp = false; if (me.def.melee) fire(me, true); else if (!me.def.nade) G.aimOn = !G.aimOn; }
  if (mouse.lp || (mouse.l && me.def.auto)) { if (fire(me) || !me.def.auto) mouse.lp = false; } if (me.cool > .12) mouse.lp = false;
}
if (touch) {
  const st = $('stick'), kn = st.firstElementChild, bind = (id, d, u) => { $(id).addEventListener('pointerdown', e => { e.preventDefault(); d(); }); for (const n of ['pointerup', 'pointercancel']) $(id).addEventListener(n, () => u?.()); };
  const jm = e => { const b = st.getBoundingClientRect(), x = (e.clientX - b.left - 64) / 52, y = (e.clientY - b.top - 64) / 52, l = Math.max(1, Math.hypot(x, y)); joy = { x: x / l, y: y / l }; kn.style.transform = `translate(${joy.x * 40}px,${joy.y * 40}px)`; }; st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); jm(e); }); st.addEventListener('pointermove', e => st.hasPointerCapture(e.pointerId) && jm(e)); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { joy = { x: 0, y: 0 }; kn.style.transform = ''; });
  for (const el of [$('look'), $('tf')]) { const last = {}; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); last[e.pointerId] = [e.clientX, e.clientY]; }); el.addEventListener('pointermove', e => { const q = last[e.pointerId]; if (!q) return; mouse.dx += (e.clientX - q[0]) * 2.4; mouse.dy += (e.clientY - q[1]) * 2.4; last[e.pointerId] = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => delete last[e.pointerId]); }
  bind('tf', () => { mouse.l = mouse.lp = true; }, () => { mouse.l = false; }); bind('tj', () => keys.Space = true); bind('tr', () => me.alive && startReload(me)); bind('tc', () => { tcr = !tcr; }); bind('te', () => { keys.KeyE = true; if (me.alive) tryPickup(); }, () => keys.KeyE = false); bind('tw', () => me.alive && cycle(1)); bind('ta', () => mouse.rp = true); $('tb').onclick = openBuy; $('tp').onclick = () => setPause(true);
}

// ---------- camera, view model, HUD ----------
const view = () => { if (!me) return null; if (me.alive) return me; if (!G.spec?.alive) G.spec = actors.find(a => a.alive && a.squad === 0) || null; return G.spec || me; };
let vm = null, sway = { x: 0, y: 0, py: 0, pp: 0 }; const camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
function stepCamera(dt) {
  const a = view(); vmScene.visible = false; if (!G.running) { const t = performance.now() * .00004, e = V(40 + Math.cos(t * 6.28 + 2.6) * 7, 7.5, 31 + Math.sin(t * 6.28 + 2.6) * 13); cam.position.copy(e); cam.lookAt(66, 3.5, 13); cam.fov = 58; cam.updateProjectionMatrix(); listener(cam.position, 0); return; }
  shake = damp(shake, 0, 4, dt); const sh = shake * .05; G.dip = damp(G.dip || 0, 0, 9, dt); G.third = !(me.alive); a.eye(cam.position); cam.position.y += (a.stepY || 0) - (a === me ? G.dip : 0);
  camEuler.set(a.pitch + a.recP + (R() - .5) * sh, a.yaw + a.recY + (R() - .5) * sh, 0); if (G.third) { camEuler.x = clamp(a.pitch, -.4, .3) - .12; const d = dirOf(camEuler.y, camEuler.x).negate(), o = a.eye().add(V(0, .3, 0)), h = World.raycast(o, d, 2.8); cam.position.copy(o).addScaledVector(d, h ? Math.max(.2, h.t - .25) : 2.6); if (!a.alive) { cam.position.y = Math.max(cam.position.y, a.pos.y + 1.6); } } cam.quaternion.setFromEuler(camEuler);
  const aw = a.def, tf = G.third ? 64 : a.zoom ? aw.zoom : 64 + ((aw.zoom ? 44 : aw.ads || 50) - 64) * (a === me ? a.ads : 0); cam.fov = damp(cam.fov, tf, 26, dt); if (Math.abs(cam.fov - tf) < .1) cam.fov = tf; cam.updateProjectionMatrix(); listener(cam.position, camEuler.y);
  const show = me.alive && !a.zoom; vmScene.visible = show; const key = me.gun.id + me.side; if (G.vmId !== key) { if (vm) vmScene.remove(vm); vm = viewModel(me.gun.id, me.side); vm.scale.setScalar(.88); vmScene.add(vm); G.vmId = key; }
  if (!show) return; const w = me.def, s = Math.hypot(me.vel.x, me.vel.z) / 5.6, b = me.ground ? s : 0; sway.x = damp(sway.x, clamp(wrap(me.yaw - sway.py) / Math.max(dt, .004) * .012, -.05, .05), 9, dt); sway.y = damp(sway.y, clamp((me.pitch - sway.pp) / Math.max(dt, .004) * .012, -.04, .04), 9, dt); sway.py = me.yaw; sway.pp = me.pitch;
  const small = w.nade || w.melee, base = small ? [.19, -.17, -.46] : w.slot === 2 ? [.13, -.15, -.5] : [.15, -.165, -.4], dr = me.draw / w.draw, k = me.kick || 0; let rl = 0, ma = 0; if (me.reload > 0) { const f = 1 - me.reload / w.reload; rl = Math.sin(Math.min(1, f * 1.15) * Math.PI); rl = Math.pow(Math.max(0, rl), .5); ma = f < .15 ? 0 : f < .35 ? (f - .15) * 5 : f < .6 ? 1 - Math.max(0, f - .4) * 5 : 0; }
  const nr = vmCam.aspect < 1 ? .55 : 1; const ad = me.ads * me.ads * (3 - 2 * me.ads), hip = 1 - ad, sg = vm.sight; vmCam.fov = 52 - 10 * ad; vmCam.updateProjectionMatrix(); vm.position.set(base[0] * nr + Math.sin(me.phase) * .009 * b + sway.x * .5, base[1] + Math.abs(Math.cos(me.phase)) * -.009 * b - dr * .16 - rl * .03 - sway.y * .4 - (G.dip || 0) * .3 - (me.use > 0 ? .3 : 0), base[2] + (w.melee ? -k * .14 : k * (w.kick > .03 ? .07 : .03)));
  vm.rotation.set((w.melee ? -k * .5 : k * (w.kick > .03 ? .16 : .03)) - dr * .7 + rl * .32 + Math.sin(performance.now() * .0012) * .003, sway.x * .9 + .035 + (w.melee ? .4 - k * .9 : 0), rl * -.45 + sway.x * -.8 + (w.melee ? .35 : 0)); if (sg && ad > 0) { const q = vm.position, u = vm.rotation; q.x = q.x * hip; q.y = q.y * hip + (-sg.y * .88 + Math.sin(me.phase * 2) * .0012 * b) * ad; q.z = q.z * hip + (-(sg.d ? sg.d : w.zoom ? .3 : w.slot === 2 ? .42 : vm.scope ? .2 : .27) - sg.z * .88 + k * .02) * ad; u.x *= hip; u.y *= hip; u.z *= hip; } if (vm.dot) vm.dot.visible = ad > .25; if (vm.mag) { vm.mag.position.y = -ma * .22; } if (vm.left) { vm.left.position.y = -ma * .2; vm.left.position.z = rl * .12 * (w.slot === 1 ? 1 : .2); }
  const inSun = !World.raycast(cam.position, World.SUN, 60); G.sunK = damp(G.sunK ?? 1, inSun ? 1 : .06, 7, dt); vmSun.intensity = 3.4 * G.sunK; vmFill.intensity = .5 + .4 * G.sunK; vmSun.position.copy(World.SUN).applyQuaternion(cam.quaternion.clone().invert());
  G.vmf -= dt; vmStar.visible = G.vmf > 0; vmFlash.intensity = G.vmf > 0 ? 5 : 0; if (vmStar.visible) { vmStar.position.copy(V(0, .03, vm.mz - .05).applyEuler(vm.rotation).add(vm.position)); vmStar.scale.setScalar((.2 + R() * .1) * (1 - .55 * me.ads) * (w.quiet ? .3 : 1)); }
}
function stepFx(dt) {
  stepParts(dt); flashLight.intensity = damp(flashLight.intensity, 0, 30, dt); boomLight.intensity = damp(boomLight.intensity, 0, 7, dt); for (const f of flashes) if (f.s.visible && (f.t -= dt) <= 0) f.s.visible = false;
  for (const q of tracers) if (q.m.visible) { q.at += 190 * dt; const l = Math.min(4, q.len - q.at); if (l <= .2) q.m.visible = false; else { q.m.scale.z = l; q.m.position.copy(q.a).addScaledVector(q.d, q.at + l / 2); q.m.lookAt(q.a); } } sky.material.uniforms.t.value += dt;
}
const mapImg = (() => { const c = document.createElement('canvas'); c.width = 400; c.height = 320; const x = c.getContext('2d'); x.fillStyle = '#d9cfbd'; for (let z = 0; z < 64; z++) for (let i = 0; i < 80; i++) if (!World.solid[z * 80 + i]) x.fillRect(i * 5, z * 5, 5, 5); for (const [k, r] of Object.entries(World.ZONES)) { x.fillStyle = k === 'A' ? '#d9543a' : '#2f8f94'; x.fillRect(r[0] * 5, r[1] * 5, (r[2] - r[0]) * 5, (r[3] - r[1]) * 5); } x.fillStyle = '#5b5a52'; for (const b of World.boxes) if (b.y1 < 9 && b.y0 < .5 && b.y1 > .95) x.fillRect(b.x0 * 5, b.z0 * 5, Math.max(3, (b.x1 - b.x0) * 5), Math.max(3, (b.z1 - b.z0) * 5)); x.fillStyle = '#fff'; x.font = '800 34px "Saira Condensed",Impact'; x.textAlign = 'center'; x.fillText('A', 330, 88); x.fillText('B', 69, 88); return c; })(), rx = $('radar').firstElementChild.getContext('2d');
function drawRadar() { rx.clearRect(0, 0, 400, 320); rx.globalAlpha = .85; rx.drawImage(mapImg, 0, 0); rx.globalAlpha = 1; for (const a of actors) { if (!a.alive) continue; const mine = a.squad === 0; if (!mine && !(G.time - a.seenAt < 1.2 && a.seenBy === 0)) continue; rx.save(); rx.translate(a.pos.x * 5, a.pos.z * 5); if (mine) { rx.rotate(-a.yaw); rx.fillStyle = a === me ? '#fff' : a.side === 'T' ? '#ff7d4d' : '#12a7a5'; rx.strokeStyle = '#0d2a30'; rx.lineWidth = 3; rx.beginPath(); rx.moveTo(0, -13); rx.lineTo(9, 9); rx.lineTo(0, 4); rx.lineTo(-9, 9); rx.closePath(); rx.stroke(); rx.fill(); } else { rx.fillStyle = '#e01b1b'; rx.beginPath(); rx.arc(0, 0, 8, 0, 7); rx.fill(); } rx.restore(); } const c = G.charge; if (c.state === 'planted' || (me.side === 'T' && c.state === 'ground')) { rx.fillStyle = '#c40d0d'; rx.fillRect(c.pos.x * 5 - 7, c.pos.z * 5 - 7, 14, 14); } }
const set = (id, v) => { const e = $(id); if (e._v !== v) { e._v = v; e.textContent = v; } }, show = (id, on) => { if ($(id).hidden === on) $(id).hidden = !on; };
const tagEls = [0, 1, 2].map(() => { const d = document.createElement('div'); d.className = 'tag'; $('tags').append(d); return d; }), tv = V(); let hudT = 0;
function hud(dt) {
  G.hm -= dt; $('hm').style.opacity = G.hm > 0 ? 1 : 0; G.hurt = damp(G.hurt, 0, 2.2, dt); $('hurt').style.opacity = G.hurt * .9; $('white').style.opacity = me.alive && me.blind > 0 ? clamp(me.blind / me.blindMax * 1.7, 0, 1) : 0; if (composer?.grade) composer.grade.uniforms.dead.value = me.alive ? 0 : .6;
  if (G.dirFrom) { G.dirFrom.t -= dt; const p = G.dirFrom.p, an = wrap(Math.atan2(-(p.x - me.pos.x), -(p.z - me.pos.z)) - me.yaw); $('dir').style.transform = `rotate(${-an}rad)`; $('dir').style.opacity = clamp(G.dirFrom.t, 0, 1); if (G.dirFrom.t <= 0) G.dirFrom = null; }
  const w = me.def, sc = me.alive && me.zoom; show('scope', !!sc); show('x', me.alive && !w.zoom && me.ads < .5); if (!w.zoom) { const g = Math.min(90, 3 + spreadOf(me) * innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360)), x = $('x').children; [[g, -1, 9, 2], [-g - 9, -1, 9, 2], [-1, g, 2, 9], [-1, -g - 9, 2, 9]].forEach(([l, t, W, H], i) => { x[i].style.cssText = `left:${l}px;top:${t}px;width:${W}px;height:${H}px`; }); }
  let i = 0; for (const a of actors) if (a.squad === 0 && a !== me) { const e = tagEls[i++]; tv.set(a.pos.x, a.pos.y + a.h + .28, a.pos.z).project(cam); const on = a.alive && a !== G.spec && tv.z < 1 && Math.abs(tv.x) < 1; e.style.display = on ? '' : 'none'; if (on) { e.textContent = a.name + (a.charge ? ' (charge)' : ''); e.style.color = a.side === 'T' ? '#ffb394' : '#8ff0ec'; e.style.transform = `translate(${(tv.x + 1) * innerWidth / 2}px,${(1 - tv.y) * innerHeight / 2}px) translate(-50%,-100%)`; } }
  if ((hudT -= dt) > 0) return; hudT = .06; drawRadar(); set('hp', Math.max(0, me.hp)); set('ar', me.armor + (me.helmet ? ' H' : '')); set('money', '$' + me.money); set('gn', w.name); set('am', w.melee ? '' : w.nade ? me.nades[me.gun.id] : me.gun.mag); set('rs', w.melee || w.nade ? '' : '/ ' + me.gun.res);
  const t = Math.max(0, Math.ceil(G.t)); set('clock', G.state === 'live' && G.planted ? 'Armed' : `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`); $('clock').className = 'n' + ((G.planted || t <= 10) && G.state === 'live' ? ' hot' : '');
  for (const s of [0, 1]) { const el = $('sq' + s), side = actors.find(a => a.squad === s).side; el.style.color = side === 'T' ? '#ffa27a' : '#7be6e2'; const h = actors.filter(a => a.squad === s).map(a => `<b class="${a.alive ? '' : 'd'}"></b>`).join(''); const q = el.querySelector('i'); if (q._h !== h) q.innerHTML = q._h = h; el.querySelector('span').textContent = G.score[s]; }
  const sl = [1, 2, 3, 4].map(s => s === 4 ? Object.entries(me.nades).filter(n => n[1]).map(([n, c]) => `<div class="${me.cur === 4 && me.nade === n ? 'on' : ''}">${WEAPONS[n].name}${c > 1 ? ' x2' : ''}  4</div>`).join('') : me.slots[s] ? `<div class="${me.cur === s ? 'on' : ''}">${WEAPONS[me.slots[s].id].name}  ${s}</div>` : '').join('') + (me.charge ? '<div class="on">Charge  E</div>' : '') + (me.kit ? '<div>Defuse kit</div>' : ''); if ($('slots')._h !== sl) $('slots').innerHTML = $('slots')._h = sl; show('slots', me.alive);
  const p = me.alive && me.using; show('prog', !!p); if (p) { $('prog').firstElementChild.textContent = p; $('prog').querySelector('i').style.width = me.use * 100 + '%'; }
  let tip = ''; if (me.alive && !p && G.state !== 'over') { if (me.charge && inZone(me.pos) && G.state === 'live') tip = 'Hold E to plant'; else if (G.planted && me.side === 'C' && me.pos.distanceTo(G.charge.pos) < 1.7) tip = 'Hold E to defuse'; else { const d = nearDrop(); if (d) tip = 'E to take ' + WEAPONS[d.g.id].name; else if (canBuy(me) && !shopOpen()) tip = touch ? 'Buy is open' : 'B to buy'; } } if (touch) tip = tip.replace('Hold E', 'Hold Use').replace('E to take', 'Use to take'); set('tip', tip); show('tip', !!tip); show('spec', !me.alive && !!G.spec); if (!me.alive && G.spec) set('spec', 'Watching ' + G.spec.name); if (shopOpen()) $('bm').textContent = '$' + me.money; if (!$('board').hidden) drawBoard();
}
function drawBoard() { $('board').innerHTML = '<table><tr><th>Player</th><th>Kills</th><th>Deaths</th><th>Money</th></tr>' + [0, 1].map(s => `<tr class="hd ${actors.find(a => a.squad === s).side}"><td>${s ? 'Rival squad' : 'Your squad'}</td><td></td><td></td><td>${G.score[s]}</td></tr>` + actors.filter(a => a.squad === s).sort((a, b) => b.k - a.k).map(a => `<tr class="${a === me ? 'me' : ''} ${a.alive ? '' : 'dead'}"><td>${esc(a.name)}</td><td>${a.k}</td><td>${a.d}</td><td>${s ? '' : '$' + a.money}</td></tr>`).join('')).join('') + '</table>'; }

// ---------- menu and loop ----------
function setPause(p) { if (!G.running) return; mouse.l = mouse.r = false; G.aimOn = false; G.paused = p; $('menu').hidden = !p; $('go').textContent = p ? 'Resume' : 'Play'; $('quit').hidden = !p; $('setup').hidden = p; $('sub').textContent = p ? 'Paused' : ''; if (p) unlock(); else if (!shopOpen()) lock(); }
function toMenu() { G.running = false; G.paused = false; unlock(); show('hud', false); show('touch', false); show('buy', false); show('board', false); $('menu').hidden = false; $('setup').hidden = false; $('quit').hidden = true; $('go').textContent = 'Play'; $('sub').textContent = G.score ? `Last match: ${G.score[0]} to ${G.score[1]}. Go again?` : ''; }
$('go').onclick = () => { initAudio(); if (G.running) return setPause(false); show('hud', true); if (touch) show('touch', true); $('menu').hidden = true; newMatch(); G.running = true; openBuy(); }; $('quit').onclick = toMenu;
for (const s of document.querySelectorAll('.seg')) { const k = s.dataset.k, upd = () => [...s.children].forEach(b => b.setAttribute('aria-pressed', String(opt[k]) === b.dataset.v)); s.onclick = e => { const v = e.target.dataset.v; if (v === undefined) return; opt[k] = isNaN(v) ? v : +v; upd(); save(); if (k === 'gfx') { setGfx(); G.userGfx = true; } }; upd(); }
$('sens').value = opt.sens; $('sens').oninput = e => { opt.sens = +e.target.value; save(); }; $('vol').value = opt.vol; audio.vol = opt.vol; $('vol').oninput = e => { opt.vol = +e.target.value; setVolume(opt.vol); save(); };
function sim(dt) { stepMatch(dt); if (!G.running) return; stepPlayer(dt); for (const a of actors) { if (a.alive && a.ai && (a.bot || G.auto)) stepBot(a, dt); stepActor(a, dt); } stepNades(dt); for (const a of actors) pose(a, dt); }
let last = 0, slow = 0; function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now; if (window.__hold) return; if (G.running && !G.paused) { const n = dt > .02 ? 2 : 1; for (let i = 0; i < n && G.running; i++) sim(dt / n); }
  if (!G.paused) { stepCamera(dt); stepFx(dt); if (G.running) hud(dt); } render();
  if (raw > .036 && raw < .5) { if (++slow > 150 && opt.gfx > 0 && !G.userGfx) { opt.gfx--; slow = 0; setGfx(); document.querySelectorAll('[data-k=gfx] button').forEach(b => b.setAttribute('aria-pressed', String(opt.gfx) === b.dataset.v)); } } else slow = Math.max(0, slow - 2); }
setGfx(); $('go').disabled = false; $('go').textContent = 'Play'; requestAnimationFrame(loop);
window.saltline = { mouse, keys, WEAPONS, TUNE, test: (id, sp) => throwNade(me, id, null, sp), get G() { return G; }, get me() { return me; }, get actors() { return actors; }, sim, stepCamera, stepFx, hud, render, cam, World, scene };

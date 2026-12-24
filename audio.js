// Every sound is synthesised here; there are no audio files.
let ctx, out, wet, noise; export const audio = { vol: .6 };
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ctx.createGain(); out.gain.value = audio.vol; const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.5); }
  const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .28; wet.connect(cv).connect(out);
  const a = ctx.createBufferSource(); a.buffer = noise; a.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = ctx.createGain(); g.gain.value = .02; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .11; lg.gain.value = .012; lfo.connect(lg).connect(g.gain); lfo.start(); a.connect(f).connect(g).connect(out); a.start();
}
export const setVolume = v => { audio.vol = v; if (out) out.gain.value = v; };
export function listener(p, yaw) { if (!ctx) return; const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw); if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upY.value = 1; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fx, 0, fz, 0, 1, 0); } }
function bus(pos, ref = 6, rev = 1) { const g = ctx.createGain(); if (pos) { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = ref; p.rolloffFactor = 1.2; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z); g.connect(p); p.connect(out); if (rev) p.connect(wet); } else { g.connect(out); if (rev) g.connect(wet); } return g; }
function burst(b, t, dur, type, f0, f1, vol, q = .7) { const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(b); s.start(t, Math.random()); s.stop(t + dur + .02); }
function tone(b, t, dur, f0, f1, vol, type = 'sine') { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(b); o.start(t); o.stop(t + dur + .02); }
const SHOT = { pike: [.7, .14, 3200, 190], harrow: [1.1, .24, 2600, 130], wasp: [.6, .11, 4200, 220], brine: [1.2, .32, 1900, 95], kestrel: [.9, .19, 3400, 150], drake: [1, .22, 2700, 120], merrow: [.34, .12, 1300, 130], halyard: [.88, .17, 3600, 160], corvane: [1.15, .26, 2500, 105], longshore: [1.4, .5, 2300, 80] };
export function shot(id, pos) { if (!ctx) return; const t = ctx.currentTime, b = bus(pos, 9), [v, d, f, th] = SHOT[id]; burst(b, t, .025, 'highpass', 5000, 3000, v * .5); burst(b, t, d, 'lowpass', f, 240, v); burst(b, t + .01, d * 2.2, 'bandpass', 700, 180, v * .35, .5); tone(b, t, d * .8, th, 42, v * .9); }
export function sfx(n, pos) {
  if (!ctx) return; const t = ctx.currentTime;
  if (n === 'step') { const b = bus(pos, 2.5, 0); burst(b, t, .07, 'lowpass', 900 + Math.random() * 400, 200, .22); tone(b, t, .06, 95, 50, .16); }
  else if (n === 'land') { const b = bus(pos, 3, 0); burst(b, t, .12, 'lowpass', 700, 120, .4); }
  else if (n === 'click') { const b = bus(pos, 2, 0); burst(b, t, .03, 'bandpass', 2600, 1800, .4, 3); }
  else if (n === 'magout') { const b = bus(pos, 2, 0); burst(b, t, .05, 'bandpass', 1500, 900, .5, 3); burst(b, t + .06, .07, 'bandpass', 700, 500, .3, 2); }
  else if (n === 'magin') { const b = bus(pos, 2, 0); burst(b, t, .05, 'bandpass', 1100, 700, .6, 2); tone(b, t, .05, 210, 120, .2); burst(b, t + .16, .04, 'bandpass', 2400, 1500, .5, 3); burst(b, t + .23, .04, 'bandpass', 1900, 1200, .5, 3); }
  else if (n === 'hit') { const b = bus(null, 1, 0); burst(b, t, .05, 'bandpass', 1300, 700, .3, 2); }
  else if (n === 'head') { const b = bus(null, 1, 0); tone(b, t, .22, 2100, 1900, .22, 'triangle'); tone(b, t, .15, 3170, 3000, .12); }
  else if (n === 'kill') { const b = bus(null, 1, 0); tone(b, t, .1, 660, 660, .14, 'triangle'); tone(b, t + .07, .18, 990, 990, .14, 'triangle'); }
  else if (n === 'hurt') { const b = bus(null, 1, 0); burst(b, t, .12, 'lowpass', 600, 150, .7); tone(b, t, .1, 120, 60, .4); }
  else if (n === 'swing') { const b = bus(pos, 2, 0); burst(b, t, .16, 'bandpass', 500, 1700, .3, 1.5); }
  else if (n === 'stab') { const b = bus(pos, 3, 0); burst(b, t, .1, 'lowpass', 1500, 300, .6); }
  else if (n === 'ric') { const b = bus(pos, 3, 0); burst(b, t, .05, 'bandpass', 3000 + Math.random() * 1500, 1200, .3, 2); }
  else if (n === 'bounce') { const b = bus(pos, 3, 0); tone(b, t, .06, 900, 500, .2, 'triangle'); }
  else if (n === 'beep') { const b = bus(pos, 7); tone(b, t, .09, 1650, 1650, .3, 'square'); }
  else if (n === 'boom') { const b = bus(pos, 16); burst(b, t, .9, 'lowpass', 2400, 60, 1.6); tone(b, t, .8, 90, 26, 1.5); }
  else if (n === 'mega') { const b = bus(pos, 40); burst(b, t, 2.4, 'lowpass', 1800, 40, 2); tone(b, t, 2, 70, 20, 2); }
  else if (n === 'smoke') { const b = bus(pos, 5); burst(b, t, 1.8, 'highpass', 1800, 900, .35); }
  else if (n === 'flash') { const b = bus(pos, 14); burst(b, t, .3, 'highpass', 1200, 500, 1.2); }
  else if (n === 'ring') { const b = bus(null, 1, 0); tone(b, t, 2.2, 4200, 4100, .1); }
  else if (n === 'cash') { const b = bus(null, 1, 0); tone(b, t, .07, 880, 880, .1, 'triangle'); tone(b, t + .06, .12, 1320, 1320, .1, 'triangle'); }
  else if (n === 'deny') { const b = bus(null, 1, 0); tone(b, t, .12, 180, 150, .15, 'square'); }
  else if (n === 'start') { const b = bus(null, 1); [196, 294, 392].forEach((f, i) => tone(b, t + i * .11, .35, f, f, .14, 'triangle')); }
  else if (n === 'win') { const b = bus(null, 1); [262, 330, 392, 523, 659].forEach((f, i) => tone(b, t + i * .1, .7, f, f, .13, 'triangle')); }
  else if (n === 'lose') { const b = bus(null, 1); [330, 294, 247, 196].forEach((f, i) => tone(b, t + i * .15, .7, f, f, .12, 'triangle')); }
}

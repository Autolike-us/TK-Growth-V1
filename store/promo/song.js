const path = require('path'), { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp'), I = require('./engine/audio/instruments'), MIX = require('./engine/audio/mix'), sc = require('./score');
const { T, BEAT, DURATION, m, ev, clock, S } = sc, N = Math.ceil(DURATION * SR), bus = () => new Bus(N);
const drums = bus(), bass = bus(), pad = bus(), keys = bus(), fx = bus(), verb = bus(), dly = bus();
const K = I.kick(), CL = I.clap(), HC = [I.hat(false, 11), I.hat(false, 12)], HO = I.hat(true, 14), CR = I.crash(18), kicks = [];
const cuts = [2, 6, 8, 10, 12, 14, 18].map((b) => T(b)), hold = (t) => cuts.some((c) => t >= c - BEAT / 2 - 1e-4 && t < c - 1e-4);
clock.eachStep(2, 18, 16, (t, b, s) => { if (hold(t)) return; const full = b < 4 || b >= 10, safe = b >= 16;
  if (safe ? s === 0 : full ? s % 4 === 0 : s % 8 === 0) { drums.addMono(K, t, 0.9); kicks.push(t); }
  if (!safe && s % 8 === 4) { drums.addMono(CL, t, 0.45); verb.addMono(CL, t, 0.2); }
  if (full && !safe) { drums.addMono(HC[s % 2], t, s % 2 ? 0.16 : 0.1, -0.3); if (s % 4 === 2) drums.addMono(HO, t, 0.1, 0.3); } else if (s % 4 === 2) drums.addMono(HC[0], t, 0.14, -0.3); });
for (const c of cuts) { drums.addMono(K, c, 0.7); drums.addMono(CR, c, c === T(2) || c === T(18) || c === T(10) ? 0.4 : 0.22, 0.1); fx.addMono(I.thud(80, 0.08), c, 0.5); }
clock.eachStep(2, 18, 8, (t, b, s) => { if (hold(t)) return; const c = sc.chordAt(t); if (!c) return; const R = c.bass + 12; if (b < 4 || (b >= 10 && b < 16)) bass.addMono(I.bass(s % 2 ? R + 12 : R, BEAT * 0.4, { sub: 0.8 }), t, 0.5); else if (s === 0 || s === 3 || s === 4) bass.addMono(I.bass(s === 4 ? R + 7 : R, BEAT * 0.6), t, 0.45); });
bass.addMono(I.bass(m('F2'), 3, { bright: 0.3, sub: 1 }), ev.end, 0.5);
for (const c of sc.chords) for (const n of c.notes) { const { L, R } = I.padNote(n, c.t1 - c.t0, { cutoff: c.bar >= 10 || (c.bar >= 2 && c.bar < 4) ? 2200 : 1100, attack: 0.08, release: 0.8 }); pad.addStereo(L, R, c.t0, 0.08); }
for (const n of sc.tune) { const x = I.marimba(n.midi), y = I.epiano(n.midi, n.dur); keys.addMono(x, n.t, 0.4); keys.addMono(y, n.t, 0.12); verb.addMono(x, n.t, 0.16); dly.addMono(x, n.t, 0.06); }
// Every sound below belongs to something you see.
const note = (n, t, g = 0.45) => { const x = I.marimba(m(n)); keys.addMono(x, t, g); verb.addMono(x, t, 0.2); };
['F4', 'A4', 'C5', 'D5'].forEach((n, i) => { note(n, ev.words[i], 0.6); fx.addMono(I.pop(1), ev.words[i], 0.35); }); note('C4', ev.byHand, 0.5); fx.addMono(I.thud(90, 0.1), ev.byHand, 0.6);
fx.addMono(I.noiseSweep(BEAT * 2.4, 300, 7000, { q: 0.9, shape: (x) => x * x, pink: true }), T(1, 1), 0.3);
['F5', 'A5', 'C6'].forEach((n, i) => note(n, ev.rows[i], 0.55)); ['F5', 'G5', 'A5', 'C6', 'D6'].forEach((n, i) => fx.addMono(I.pop(1.2), ev.posts[i], 0.25)); ev.ticks.forEach((t) => fx.addMono(I.pop(1.4), t, 0.3)); ['D5', 'F5', 'A5'].forEach((n, i) => note(n, ev.safe[i], 0.5));
for (const t of [...ev.ticks, ev.startClick, ev.untick, ev.go, ev.again, ev.all, ev.ok]) { fx.addMono(I.tvClick(), t, 0.6); fx.addMono(I.woodTick(1.2), t, 0.5); }
note('C6', ev.again + BEAT / 2, 0.5); note('F6', ev.again + BEAT * 0.75, 0.4);
MIX.sidechain([pad, bass], kicks);
for (const c of cuts) MIX.gate(drums, c - BEAT / 2, c);
const stems = { drums, bass, pad, keys, fx, verb: reverb(verb, { room: 0.8, damp: 0.35 }), dly: pingpong(dly, BEAT * 0.75, 0.32, 3500) };
const out = path.join(__dirname, 'out'), mix = MIX.mixdown(stems, { drums: 0.42, bass: 0.65, pad: 2.2, keys: 1, fx: 0.8, verb: 0.9, dly: 1 }, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 22); MIX.fadeOut(mix, DURATION - 1.6, DURATION); const M = MIX.master(mix, 0.8, undefined, { lufs: -14 }); MIX.writeWav(path.join(out, 'music.wav'), mix); console.log('music', DURATION.toFixed(2) + 's', M.lufs);

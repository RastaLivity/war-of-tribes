/* Geluiden. Alles wordt hier zelf opgewekt met Web Audio, er zijn geen geluidsbestanden.
   Snd.play('naam') speelt een geluid na een klik; Snd.play('naam', true) is voor gebeurtenissen in het spel en
   speelt alleen als het geluid al loopt. Snd.set(aan, volume) stelt in, volume van 0 tot 100.
   Een geluid toevoegen: zet een functie in KIT en een sterkte in LEVEL. */
'use strict';
(function (root) {
const R = Math.random, C = 261.63, note = n => C * Math.pow(2, n / 12); // n = halve tonen boven de middelste do
// k.tone = toon, k.hiss = ruis door een filter. t = start in seconden, d = duur, v = sterkte, to = eindfrequentie, a = aanzet
function bench(cx, out) {
  const len = cx.sampleRate, nb = cx.createBuffer(1, len, len), nd = nb.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = R() * 2 - 1;
  const rl = Math.floor(len * .9), rb = cx.createBuffer(2, rl, len); for (let c = 0; c < 2; c++) { const d = rb.getChannelData(c); for (let i = 0; i < rl; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / rl, 3.5); }
  const room = cx.createConvolver(), wet = cx.createGain(); room.buffer = rb; wet.gain.value = .22; room.connect(wet); wet.connect(out);
  return (t0, vol) => {
    const bus = cx.createGain(); bus.gain.value = vol; bus.connect(out); bus.connect(room);
    const env = (t, d, v, a) => { const g = cx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(bus); return g; };
    const k = {
      tone(t, f, d, v, o = {}) { t += t0; const s = cx.createOscillator(), a = o.a || .004; s.type = o.w || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.g || d)); let n = s; if (o.lp) { n = cx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = o.lp; s.connect(n); } n.connect(env(t, d, v, a)); s.start(t); s.stop(t + d + .02); },
      hiss(t, f, d, v, o = {}) { t += t0; const s = cx.createBufferSource(), n = cx.createBiquadFilter(); s.buffer = nb; s.loop = true; n.type = o.w || 'bandpass'; n.Q.value = o.q || 1; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + d); s.connect(n); n.connect(env(t, d, v, o.a || .003)); s.start(t, R() * .9); s.stop(t + d + .02); },
      // samengestelde bouwstenen
      knock(t, f = 190, v = .6) { k.tone(t, f * 1.6, .13, v, {to: f}); k.hiss(t, f * 5, .05, v * .7); },
      metal(t, f, d, v) { [1, 1.48, 2.76, 4.07, 5.4].forEach((m, i) => k.tone(t, f * m, d / (1 + i * .5), v / (1 + i), {a: .001})); k.hiss(t, 5200, .025, v * .8); },
      bell(t, n, d, v) { const f = note(n); [[1, 1], [2, .45], [3.01, .2], [4.2, .1]].forEach(([m, x]) => k.tone(t, f * m, d / Math.sqrt(m), v * x)); },
      horn(t, n, d, v, o = {}) { const f = note(n); for (const x of [.997, 1.004]) k.tone(t, f * x, d, v * .5, {w: 'sawtooth', lp: o.lp || 900, a: o.a || .05}); k.tone(t, f, d, v * .5, {a: .05}); },
      drum(t, v = .8, f = 95) { k.tone(t, f * 1.9, .24, v, {to: f, g: .06}); k.hiss(t, 700, .06, v * .35); },
      coin(t, f, v) { k.tone(t, f, .22, v, {a: .001}); k.tone(t, f * 1.51, .16, v * .6, {a: .001}); },
      creak(t, f, to, d, v) { k.tone(t, f, d, v, {w: 'sawtooth', to, lp: 1100, a: .05}); k.hiss(t, f * 9, d, v * .5, {q: 6, to: to * 9, a: .05}); }
    }; return k;
  };
}
const KIT = {
  // ---------- Gebouwen ----------
  main: k => { k.knock(0, 170); k.knock(.17, 170); k.bell(.36, 7, .9, .22); },
  wood: k => { for (const t of [0, .3]) { k.hiss(t, 1300, .06, .9); k.tone(t, 330, .11, .5, {to: 170}); } k.creak(.52, 240, 130, .22, .1); },
  clay: k => { k.hiss(0, 500, .24, .8, {to: 1500, a: .06, q: 2}); k.tone(.27, 150, .16, .7, {to: 70}); k.hiss(.27, 420, .12, .7); },
  iron: k => { k.metal(0, 1250, .22, .3); k.metal(.27, 1180, .3, .3); [.42, .47, .55].forEach(t => k.hiss(t, 1800 + R() * 900, .035, .3)); },
  farm: k => { [[0, .07], [.14, .07], [.29, .08], [.44, .28]].forEach(([t, d], i) => { const f = i === 3 ? 520 : 430; k.tone(t, f, d, .4, {w: 'sawtooth', to: i === 3 ? 980 : 640, g: d * .6, lp: 1900, a: .012}); k.hiss(t, 1700, d * .7, .15, {q: 3}); }); },
  storage: k => { k.creak(0, 130, 210, .3, .22); k.tone(.34, 130, .2, .8, {to: 65}); k.hiss(.34, 380, .16, .5); },
  hide: k => { k.creak(0, 230, 95, .42, .2); k.tone(.46, 110, .26, .8, {to: 50}); k.hiss(.46, 260, .14, .4); },
  barracks: k => { [0, .2, .4, .5, .6].forEach((t, i) => k.drum(t, i === 0 || i === 4 ? .8 : .45, 105)); },
  smith: k => { k.metal(0, 860, .5, .32); k.metal(.24, 880, .16, .14); k.metal(.38, 860, .75, .32); },
  wall: k => { k.hiss(0, 320, .34, .8, {to: 700, a: .08, q: 1.5}); k.tone(.36, 120, .28, .9, {to: 48}); k.hiss(.36, 900, .07, .5); },
  market: k => { [0, .07, .13, .22, .28].forEach((t, i) => k.coin(t, [2350, 2790, 2100, 3140, 2640][i], .24)); },
  stable: k => { [0, .13, .3, .43].forEach((t, i) => { const f = i % 2 ? 620 : 800; k.tone(t, f, .06, .6, {to: f * .7}); k.hiss(t, f * 2.2, .035, .5, {q: 3}); }); k.hiss(.6, 900, .26, .3, {to: 420, a: .04}); },
  garage: k => { for (let i = 0; i < 6; i++) k.hiss(i * .065, 2300, .022, .6, {q: 4}); k.creak(.05, 95, 150, .36, .15); k.knock(.45, 130, .8); },
  snob: k => { [[0, 0, .16], [.15, 4, .16], [.3, 7, .6]].forEach(([t, n, d]) => k.horn(t, n, d, .4, {lp: 2200, a: .02})); k.bell(.32, 19, .6, .08); },
  leeg: k => { k.knock(0, 230, .5); k.knock(.12, 200, .35); },
  // ---------- Dorpen kiezen op de kaart ----------
  eigen: k => { k.bell(0, 7, .4, .3); k.bell(.09, 12, .6, .3); },
  barbaar: k => { k.drum(0, .8, 80); k.drum(.17, .55, 80); },
  verlaten: k => { k.hiss(0, 480, .5, .8, {to: 820, q: 5, a: .16}); k.tone(.04, 294, .4, .14, {a: .1}); },
  // ---------- Knoppen ----------
  tik: k => { k.tone(0, 900, .04, .4, {to: 520}); k.hiss(0, 2400, .015, .4); },
  aan: k => { k.tone(0, 520, .06, .4); k.tone(.06, 780, .09, .4); },
  uit: k => { k.tone(0, 620, .06, .4); k.tone(.06, 410, .1, .4); },
  blad: k => { k.hiss(0, 2600, .11, .6, {to: 4800, a: .035, q: .8}); k.hiss(.09, 3800, .07, .35, {to: 2200, a: .015}); },
  nee: k => { k.tone(0, 180, .11, .6, {w: 'triangle', to: 150}); k.tone(.13, 140, .16, .6, {w: 'triangle', to: 110}); },
  // ---------- Opdrachten geven ----------
  bouw: k => { [0, .17, .34].forEach((t, i) => { k.knock(t, 260, .6); k.metal(t, 1900 + i * 60, .06, .07); }); },
  leger: k => { k.drum(0, .7); k.drum(.15, .5); k.hiss(.28, 5200, .24, .35, {to: 7600, q: 2, a: .02}); k.metal(.32, 1500, .3, .07); },
  aanval: k => { k.horn(0, -5, .28, .55); k.horn(.24, 2, .8, .6); k.drum(0, .5, 70); k.drum(.24, .6, 70); },
  mars: k => { for (let i = 0; i < 4; i++) { k.hiss(i * .16, i % 2 ? 420 : 520, .09, .8); k.tone(i * .16, 100, .08, .4, {to: 60}); } },
  sluip: k => { for (let i = 0; i < 5; i++) k.hiss(i * .1, i % 2 ? 1100 : 1400, .05, .5 - i * .07, {a: .01}); },
  // ---------- Gebeurtenissen ----------
  alarm: k => { k.horn(0, -8, .55, .7); k.horn(.6, -8, .22, .6); k.horn(.82, -1, .95, .7); [0, .6, .82].forEach(t => k.drum(t, .6, 65)); },
  klaar: k => { k.knock(0, 260, .35); k.bell(.1, 12, .9, .3); k.bell(.24, 16, 1, .25); },
  seintje: k => { k.bell(0, 9, .5, .3); k.bell(.1, 14, .6, .2); },
  opdracht: k => { [0, 4, 7, 12].forEach((n, i) => k.bell(i * .1, n + 5, .9, .28)); k.horn(.3, 5, .7, .22, {lp: 1800}); },
  winst: k => { [[0, 0, .14], [.13, 0, .14], [.26, 5, .22], [.46, 9, .8]].forEach(([t, n, d]) => k.horn(t, n, d, .5, {lp: 1900, a: .02})); k.drum(.46, .5); },
  verlies: k => { [[0, 3, .4], [.32, 0, .4], [.64, -5, .95]].forEach(([t, n, d]) => k.horn(t, n, d, .5, {lp: 700})); k.drum(.64, .5, 60); }
};
const LEVEL = {main: 0.69, wood: 0.8, clay: 1.4, iron: 0.91, farm: 1.04, storage: 1.54, hide: 1.7, barracks: 0.75, smith: 0.61, wall: 1.42, market: 1, stable: 0.99, garage: 0.75, snob: 0.43, leeg: 0.61, eigen: 0.65, barbaar: 1.28, verlaten: 1.09, tik: 0.62, aan: 0.58, uit: 0.53, blad: 0.83, nee: 1.27, bouw: 0.66, leger: 1.04, aanval: 0.39, mars: 2, sluip: 2, alarm: 0.47, klaar: 0.57, seintje: 0.53, opdracht: 0.66, winst: 0.6, verlies: 0.53}; // op gemeten sterkte gelijkgezet, zie geluid-sterkte.js
// Groepen die de speler apart kan uitzetten. Wat hier niet staat, is het geluid van een gebouw. Een nieuw geluid: zet het in de juiste groep
const GROUPS = {alarm: ['alarm'], rep: ['winst', 'verlies'], built: ['klaar'], ping: ['seintje'], quest: ['opdracht'], order: ['bouw', 'leger', 'aanval', 'mars', 'sluip'], map: ['eigen', 'barbaar', 'verlaten'], click: ['tik', 'aan', 'uit', 'blad', 'nee'], house: []};
const OF = {}; for (const g in GROUPS) for (const n of GROUPS[g]) OF[n] = g; let off = [];
const hears = g => !off.includes(g);
let on = true, vol = .5, cx = null, play1 = null, main = null; const last = {};
function open() {
  if (cx) return true; const A = root.AudioContext || root.webkitAudioContext; if (!A) return false;
  try { cx = new A(); main = cx.createGain(); const c = cx.createDynamicsCompressor(); main.connect(c); c.connect(cx.destination); play1 = bench(cx, main); set(on, vol * 100); } catch (e) { cx = null; return false; } return true;
}
function set(a, v) { on = !!a; vol = Math.min(100, Math.max(0, +v || 0)) / 100; if (main) main.gain.value = vol * vol * 2; } // kwadraat: zo voelt de schuif gelijkmatig
// group: hoort dit geluid nu bij een andere groep dan gewoonlijk; 'altijd' is nooit uit te zetten
function play(n, event, group) {
  if (!on || !hears(group || OF[n] || 'house') || !vol || !KIT[n] || (event && (!cx || cx.state !== 'running'))) return false; const now = Date.now(); if (now - (last[n] || 0) < 60) return false;
  if (!open()) return false; last[n] = now; const go = () => { try { KIT[n](play1(cx.currentTime + .005, LEVEL[n] || 1)); } catch (e) {} };
  if (cx.state === 'running') go(); else cx.resume().then(() => { if (Date.now() - now < 400) go(); }, () => {}); return true; // de browser laat geluid pas toe na een klik
}
root.Snd = {play, set, hears, mute(L) { off = L.filter(g => g in GROUPS); }, GROUPS, bench, KIT, LEVEL};
})(typeof window !== 'undefined' ? window : globalThis);

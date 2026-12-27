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
  return (t0, vol, pan) => {
    const bus = cx.createGain(); bus.gain.value = vol; if (pan && cx.createStereoPanner) { const p = cx.createStereoPanner(); p.pan.value = pan; bus.connect(p); p.connect(out); } else bus.connect(out); bus.connect(room);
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
// Juichende dorpelingen: een paar stemmen die omhoog glijden
const juich = (k, t, v) => { for (let i = 0; i < 7; i++) { const f = 210 + R() * 210, s = t + R() * .16; k.tone(s, f, .5 + R() * .25, v * .09, {w: 'sawtooth', to: f * (1.25 + R() * .25), g: .22, lp: 1500, a: .07}); } k.hiss(t, 1100, .6, v * .16, {to: 1700, q: .8, a: .12}); };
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
  bouw: k => { k.tone(0, 150, .3, 1, {to: 52, g: .09}); k.hiss(0, 480, .12, .8); k.knock(.02, 120, .5); [.26, .43, .6].forEach((t, i) => { k.knock(t, 260, .5); k.metal(t, 1900 + i * 60, .06, .07); }); }, // een doffe plof, dan de hamers
  leger: k => { k.drum(0, .7); k.drum(.15, .5); k.hiss(.28, 5200, .24, .35, {to: 7600, q: 2, a: .02}); k.metal(.32, 1500, .3, .07); },
  aanval: k => { k.horn(0, -5, .28, .55); k.horn(.24, 2, .8, .6); k.drum(0, .5, 70); k.drum(.24, .6, 70); },
  mars: k => { for (let i = 0; i < 4; i++) { k.hiss(i * .16, i % 2 ? 420 : 520, .09, .8); k.tone(i * .16, 100, .08, .4, {to: 60}); } },
  sluip: k => { for (let i = 0; i < 5; i++) k.hiss(i * .1, i % 2 ? 1100 : 1400, .05, .5 - i * .07, {a: .01}); },
  // ---------- Gebeurtenissen ----------
  alarm: k => { k.horn(0, -8, .55, .7); k.horn(.6, -8, .22, .6); k.horn(.82, -1, .95, .7); [0, .6, .82].forEach(t => k.drum(t, .6, 65)); },
  // c = hoeveel er kort na elkaar kwamen: elke keer klinkt het iets hoger
  klaar: (k, c = 0) => { k.knock(0, 260, .35); [0, 4, 7, 12, 16].forEach((n, i) => k.bell(.06 + i * .085, 9 + n + c * 2, i > 3 ? 1.1 : .5, .26)); juich(k, .42, .5); },
  feest: (k, c = 0) => { [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => k.bell(i * .1, 7 + n + c, i > 6 ? 1.4 : .5, .26)); [[0, 0, .3], [.3, 5, .3], [.6, 9, .9]].forEach(([t, n, d]) => k.horn(t, n - 5, d, .3, {lp: 1700, a: .03})); [0, .3, .6].forEach(t => k.drum(t, .5)); juich(k, .6, 1); },
  knal: k => { k.hiss(0, 900, .5, .6, {to: 180, q: .6, a: .002}); k.tone(0, 130, .3, .5, {to: 45}); for (let i = 0; i < 7; i++) k.hiss(.12 + R() * .5, 3500 + R() * 3000, .03, .25, {q: 3}); },
  plop: (k, c = 0) => { const f = note(c * 2); k.tone(0, f * 1.4, .11, .6, {to: f * 2.6, g: .06}); k.bell(.05, 12 + c * 2, .5, .2); },
  schat: (k, c = 0) => { k.creak(0, 160, 260, .22, .2); k.knock(.2, 180, .5); [0, 4, 7, 12, 16, 19].forEach((n, i) => k.bell(.24 + i * .055, 12 + n + c, .9, .2)); for (let i = 0; i < 7; i++) k.coin(.3 + i * .06, 2200 + R() * 1200, .15); },
  seintje: k => { k.bell(0, 9, .5, .3); k.bell(.1, 14, .6, .2); },
  opdracht: k => { [0, 4, 7, 12].forEach((n, i) => k.bell(i * .1, n + 5, .9, .28)); k.horn(.3, 5, .7, .22, {lp: 1800}); },
  winst: k => { [[0, 0, .14], [.13, 0, .14], [.26, 5, .22], [.46, 9, .8]].forEach(([t, n, d]) => k.horn(t, n, d, .5, {lp: 1900, a: .02})); k.drum(.46, .5); },
  verlies: k => { [[0, 3, .4], [.32, 0, .4], [.64, -5, .95]].forEach(([t, n, d]) => k.horn(t, n, d, .5, {lp: 700})); k.drum(.64, .5, 60); }
};
// ---------- Het leven in het dorp: te horen als je inzoomt. world3.js meldt elke slag en stap op het moment dat je hem ziet ----------
const glide = (k, t, f, to, d, v, lp = 1500) => k.tone(t, f, d, v, {w: 'sawtooth', to, g: d * .7, lp, a: d * .2});
const LIFE = {
  hak: k => { k.hiss(0, 1500, .05, .8); k.tone(0, 380 + R() * 60, .1, .5, {to: 170}); k.hiss(.05, 700, .09, .25); },
  schep: k => { k.hiss(0, 700, .2, .6, {to: 1700, a: .05, q: 2}); k.tone(.24, 130, .12, .45, {to: 62}); k.hiss(.24, 420, .13, .5); },
  houweel: k => { k.metal(0, 1350 + R() * 200, .2, .24); for (let i = 0; i < 3; i++) k.hiss(.07 + R() * .2, 1500 + R() * 1500, .03, .22); },
  smid: k => { const f = 830 + R() * 50; k.metal(0, f, .75, .3); if (R() < .35) k.metal(.17, f * 1.02, .2, .1); },
  hamer: k => { k.knock(0, 300 + R() * 120, .6); if (R() < .3) k.metal(0, 2100, .06, .05); },
  zwaard: k => { k.metal(0, 1500 + R() * 700, .35, .16); k.hiss(0, 6000, .12, .25, {to: 3500}); },
  speer: k => { k.hiss(0, 900, .1, .4, {to: 2200, a: .05}); k.knock(.1, 210, .5); },
  pijl: k => { k.tone(0, 190, .09, .4, {w: 'triangle', to: 120}); k.hiss(.02, 2600, .2, .4, {to: 900, a: .02, q: 2}); k.knock(.24, 240, .5); },
  stap: k => { k.hiss(0, 380 + R() * 260, .06, .5, {a: .008}); },
  hoef: k => { const f = R() < .5 ? 620 : 780; k.tone(0, f, .055, .5, {to: f * .7}); k.hiss(0, f * 2, .035, .4, {q: 3}); k.tone(.1, f * .9, .05, .35, {to: f * .6}); },
  kar: k => { k.creak(0, 210 + R() * 60, 150, .3, .12); for (let i = 0; i < 4; i++) k.hiss(i * .09, 500 + R() * 400, .05, .35); },
  kip: k => { const n = 2 + R() * 3 | 0; for (let i = 0; i <= n; i++) { const L = i === n, f = 440 + R() * 60; glide(k, i * .15, f, L ? 980 : 640, L ? .24 : .06, .3, 2000); k.hiss(i * .15, 1700, .05, .1, {q: 3}); } },
  haan: k => { [[0, 520, 700, .16], [.18, 700, 820, .14], [.34, 820, 1080, .32], [.68, 1050, 560, .55]].forEach(([t, f, to, d]) => { glide(k, t, f, to, d, .3, 2400); glide(k, t, f * 2.01, to * 2.01, d, .07, 4000); }); },
  schaap: k => { const f = 330 + R() * 130; for (let i = 0; i < 8; i++) glide(k, i * .075, f * (1.04 - i * .012), f * (.95 - i * .012), .1, .26 * (i < 2 ? .7 : 1 - i * .07), 1300); },
  hond: k => { for (const t of R() < .5 ? [0, .24] : [0, .2, .43]) { glide(k, t, 460, 230, .11, .5, 1300); k.hiss(t, 900, .08, .4); } },
  paard: k => { if (R() < .6) for (let i = 0; i < 9; i++) k.hiss(i * .042, 480 - i * 14, .05, .5 * (1 - i / 11)); else for (let i = 0; i < 12; i++) glide(k, i * .06, 1050 - i * 48 + (i % 2) * 90, 960 - i * 48, .075, .22, 2300); },
  kind: k => { const f = 520 + R() * 160, n = 3 + R() * 3 | 0; for (let i = 0; i < n; i++) { glide(k, i * .13, f * (1.25 - i * .06), f * (.95 - i * .05), .1, .2, 2200); k.hiss(i * .13, 2300, .05, .07); } },
  vogel: k => { const f = 2700 + R() * 1500, n = 2 + R() * 4 | 0; for (let i = 0; i < n; i++) k.tone(i * .12, f * (1 + R() * .15), .08, .16, {to: f * (R() < .5 ? 1.3 : .8), a: .015}); },
  uil: k => { [[0, .28], [.45, .16], [.66, .55]].forEach(([t, d]) => k.tone(t, 372, d, .4, {to: 340, a: .06})); },
  krekel: k => { for (let i = 0; i < 9; i++) k.tone(i * .034 + (i / 3 | 0) * .07, 4300, .025, .1, {a: .006}); },
  knetter: k => { for (let i = 0; i < 3; i++) k.hiss(R() * .3, 1800 + R() * 3000, .012 + R() * .015, .6, {q: 2, a: .001}); },
  plons: k => { k.hiss(0, 700, .22, .6, {to: 2200}); k.tone(.03, 330, .12, .3, {to: 760}); },
  molen: k => { k.creak(0, 88 + R() * 14, 122, .75, .22); k.hiss(.1, 340, .6, .3, {a: .25}); },
  gonje: k => { const n = 3 + R() * 4 | 0, f = R() < .5 ? 118 + R() * 30 : 205 + R() * 40; for (let i = 0; i < n; i++) { const q = f * (.9 + R() * .3); glide(k, i * .15, q, q * (.85 + R() * .25), .13, .22, 650 + R() * 700); } }, // gemompel op de markt
};
const LOUD = {hak: 1.54, schep: 1.68, houweel: 1.68, smid: 1.6, hamer: 1.54, zwaard: 1.5, speer: 1.4, pijl: 1.4, stap: 0.33, hoef: 0.9, kar: 1.12, kip: 1.35, haan: 1.12, schaap: 1.5, hond: 1.26, paard: 1.4, kind: 1.12, vogel: 1.12, uil: 1.26, krekel: 1.12, plons: 1.4, molen: 1.4, gonje: 1.26, knetter: 0.8};
const GAP = {stap: 170, hoef: 150, hak: 120, hamer: 90, houweel: 150, smid: 180, kar: 420, zwaard: 220, speer: 260, pijl: 420}; // hoe snel hetzelfde geluid opnieuw mag
// Doorlopende geluiden: ruis door een filter, met een zachte golving. [soort, frequentie, Q, sterkte, golving per seconde]
const BED = {water: ['lowpass', 800, .4, .1, .23], fontein: ['bandpass', 1700, 1.4, .035, .9], vuur: ['lowpass', 300, .6, .12, 2.7], wind: ['bandpass', 420, 1.2, .04, .13], regen: ['highpass', 2400, .3, .05, .3]};
function beds(cx, out) { const len = cx.sampleRate * 3, b = cx.createBuffer(1, len, cx.sampleRate), d = b.getChannelData(0), G = {}; for (let i = 0; i < len; i++) d[i] = R() * 2 - 1; for (const k in BED) { const [w, f, q, v, r] = BED[k], s = cx.createBufferSource(), n = cx.createBiquadFilter(), m = cx.createGain(), g = cx.createGain(), o = cx.createOscillator(), a = cx.createGain(); s.buffer = b; s.loop = true; n.type = w; n.frequency.value = f; n.Q.value = q; m.gain.value = v; o.frequency.value = r; a.gain.value = v * .4; o.connect(a); a.connect(m.gain); g.gain.value = 0; s.connect(n); n.connect(m); m.connect(g); g.connect(out); s.start(0, R() * 2); o.start(); G[k] = g; } return G; }
const LEVEL = {main: 0.69, wood: 0.8, clay: 1.4, iron: 0.91, farm: 1.04, storage: 1.54, hide: 1.7, barracks: 0.75, smith: 0.61, wall: 1.42, market: 1, stable: 0.99, garage: 0.75, snob: 0.43, leeg: 0.61, eigen: 0.65, barbaar: 1.28, verlaten: 1.09, tik: 0.62, aan: 0.58, uit: 0.53, blad: 0.83, nee: 1.27, bouw: 0.66, leger: 1.04, aanval: 0.39, mars: 2, sluip: 2, alarm: 0.47, klaar: 0.57, feest: 0.5, knal: 0.5, plop: 0.6, schat: 0.6, seintje: 0.53, opdracht: 0.66, winst: 0.6, verlies: 0.53}; // op gemeten sterkte gelijkgezet, zie geluid-sterkte.js
// Groepen die de speler apart kan uitzetten. Wat hier niet staat, is het geluid van een gebouw. Een nieuw geluid: zet het in de juiste groep
const GROUPS = {alarm: ['alarm'], rep: ['winst', 'verlies'], built: ['klaar', 'feest', 'knal'], ping: ['seintje'], quest: ['opdracht', 'schat', 'plop'], order: ['bouw', 'leger', 'aanval', 'mars', 'sluip'], map: ['eigen', 'barbaar', 'verlaten'], click: ['tik', 'aan', 'uit', 'blad', 'nee'], life: [], house: []};
const OF = {}; for (const g in GROUPS) for (const n of GROUPS[g]) OF[n] = g; let off = [];
const hears = g => !off.includes(g);
let on = true, vol = .5, cx = null, play1 = null, main = null; const last = {}, combo = {};
function open() {
  if (cx) return true; const A = root.AudioContext || root.webkitAudioContext; if (!A) return false;
  try { cx = new A(); main = cx.createGain(); const c = cx.createDynamicsCompressor(); main.connect(c); c.connect(cx.destination); play1 = bench(cx, main); set(on, vol * 100); } catch (e) { cx = null; return false; } return true;
}
function set(a, v) { on = !!a; vol = Math.min(100, Math.max(0, +v || 0)) / 100; if (main) main.gain.value = vol * vol * 2; } // kwadraat: zo voelt de schuif gelijkmatig
// group: hoort dit geluid nu bij een andere groep dan gewoonlijk; 'altijd' is nooit uit te zetten
function play(n, event, group) {
  if (!on || !hears(group || OF[n] || 'house') || !vol || !KIT[n] || (event && (!cx || cx.state !== 'running'))) return false; const now = Date.now(); if (now - (last[n] || 0) < 60) return false;
  if (!open()) return false; const c = combo[n] = now - (last[n] || 0) < 5000 ? Math.min(6, (combo[n] || 0) + 1) : 0; last[n] = now; const go = () => { try { KIT[n](play1(cx.currentTime + .005, LEVEL[n] || 1), c); } catch (e) {} };
  if (cx.state === 'running') go(); else cx.resume().then(() => { if (Date.now() - now < 400) go(); }, () => {}); return true; // de browser laat geluid pas toe na een klik
}
// De browser laat geluid pas toe na een klik of toets. Maak het dan meteen wakker, ook als die klik zelf geen geluid geeft (slepen in het dorp)
function wake() { if (on && vol && open() && cx.state !== 'running') cx.resume().catch(() => {}); }
// ---------- Dorpsleven afspelen ----------
let bed = null, bedT = 0, lifeN = 0; const lastL = {};
const live = () => on && vol && hears('life') && cx && cx.state === 'running' && !document.hidden;
function near(n, g, pan) { // n = soort, g = hoe dichtbij (0..1), pan = links/rechts
  if (g < .02 || !LIFE[n] || !live() || lifeN > 9) return false; const now = performance.now(); if (now - (lastL[n] || -1e4) < (GAP[n] || 300)) return false; lastL[n] = now; lifeN++; setTimeout(() => lifeN--, 700); try { LIFE[n](play1(cx.currentTime + .005, LOUD[n] * g, pan)); } catch (e) {} return true;
}
function demo() { // een kort voorbeeld in de instellingen
  if (!on || !vol || !open()) return; const go = () => { const t = cx.currentTime; [['smid', 0], ['kip', .35], ['smid', .75], ['hak', 1.1], ['hoef', 1.4], ['hoef', 1.7]].forEach(([n, d]) => LIFE[n](play1(t + d, LOUD[n], 0))); }; if (cx.state === 'running') go(); else cx.resume().then(go, () => {});
}
function bedding(L) { // L = {water: 0..1, ...}
  bedT = Date.now(); if (!live()) L = null; if (!bed) { if (!L || !Object.values(L).some(x => x > .02)) return; bed = beds(cx, main); } for (const k in bed) bed[k].gain.setTargetAtTime(L && L[k] || 0, cx.currentTime, .25);
}
if (typeof setInterval === 'function' && typeof document !== 'undefined') setInterval(() => { if (bed && Date.now() - bedT > 500) for (const k in bed) bed[k].gain.setTargetAtTime(0, cx.currentTime, .15); }, 300); // dorp niet meer in beeld: stil
// ---------- Muziek: een rustige, zelf verzonnen luitmelodie die steeds een beetje anders is ----------
let mus = false, mT = 0, mP = 0, mB = null; const SCALE = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17], CH = [[-12, 0], [-14, -2], [-9, 3], [-7, 5], [-12, 0], [-5, 7], [-14, -2], [-12, 0]]; let step = 4;
function pluck(t, n, d, v) { const f = note(n), g = cx.createGain(), l = cx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, t); l.frequency.exponentialRampToValueAtTime(f * 1.6, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); l.connect(g); g.connect(mB); for (const [m, w, x] of [[1, 'triangle', 1], [2.002, 'sine', .3]]) { const o = cx.createOscillator(), y = cx.createGain(); o.type = w; o.frequency.value = f * m; y.gain.value = x; o.connect(y); y.connect(l); o.start(t); o.stop(t + d + .05); } }
function tune() { // plant telkens een maat vooruit
  if (!mus || !on || !vol || !cx || cx.state !== 'running' || document.hidden) return; if (!mB) { mB = cx.createGain(); mB.gain.value = .16; mB.connect(main); } if (mT < cx.currentTime) mT = cx.currentTime + .1;
  while (mT < cx.currentTime + 2.5) { const b = .42, [lo, ro] = CH[(mP >> 1) % 8]; pluck(mT, lo - 5, 2.6, .5); pluck(mT + b * 2, ro - 5, 1.9, .3); if (mP % 4 !== 3) for (let i = 0; i < 4; i++) { if (R() < (i ? .42 : .15)) continue; step = Math.max(0, Math.min(10, step + Math.round((R() - .5) * 4))); pluck(mT + i * b + (R() < .2 ? b / 2 : 0), SCALE[step] - 5 + 0, 1.5, .34 + R() * .12); } mT += b * 4; mP++; }
}
function music(v, now) { mus = !!v; if (mus) { if (!now) return; open(); if (cx && cx.state !== 'running') cx.resume().catch(() => {}); } else if (mB) { mB.disconnect(); mB = null; mT = 0; } }
if (typeof setInterval === 'function' && typeof document !== 'undefined') setInterval(tune, 900);
root.Snd = {wake, near, demo, bedding, beds, LIFE, LOUD, GAP, play, set, music, hears, mute(L) { off = L.filter(g => g in GROUPS); }, GROUPS, bench, KIT, LEVEL};
})(typeof window !== 'undefined' ? window : globalThis);

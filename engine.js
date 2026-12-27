/* War of Tribes – spelregels en AI. Bevat geen schermcode, zodat dit later ook op een server kan draaien.
   Tijd is in seconden speltijd. De hele wereld zit in één gewoon object G (dus op te slaan als JSON). */
'use strict';
(function (root) {
const H = 3600, TEMPO = 2; // TEMPO: grondstoffen, bouwen en rekruteren gaan 2x zo snel als de basiscijfers
// ---------- Gebouwen: kosten hout/leem/ijzer op niveau 1, f = groei per niveau (dorp 26%, militair 28%), inwoners, bouwtijd, punten ----------
// Elk gebouw vraagt vooral het materiaal waarvan het gemaakt is; kosten worden afgerond op tientallen.
const B = {
  main:    {n:'Hoofdgebouw', max:30, c:[100,110,40],  f:1.26, pop:5, t:900,  p:10, req:{}, d:'Hoe hoger het niveau, hoe sneller alle gebouwen klaar zijn.'},
  wood:    {n:'Houthakkerskamp', max:30, c:[30,70,50], f:1.26, pop:5, t:900, p:6, req:{}, d:'Levert hout.'},
  clay:    {n:'Leemgroeve', max:30, c:[80,30,50],   f:1.26, pop:10, t:900, p:6, req:{}, d:'Levert leem.'},
  iron:    {n:'IJzermijn', max:30, c:[90,70,30],    f:1.26, pop:10, t:1080, p:6, req:{}, d:'Levert ijzer.'},
  farm:    {n:'Boerderij', max:30, c:[60,50,10],    f:1.26, pop:0, t:1200, p:5, req:{}, d:'Voedt je inwoners en troepen. Zit ze vol, dan kun je niets meer bouwen of rekruteren.'},
  storage: {n:'Opslagplaats', max:30, c:[70,60,20], f:1.26, pop:0, t:1020, p:6, req:{}, d:'Bepaalt hoeveel je van elke grondstof kunt bewaren.'},
  hide:    {n:'Schuilplaats', max:10, c:[40,80,20], f:1.26, pop:2, t:900, p:5, req:{}, d:'Verstopt grondstoffen voor plunderaars.'},
  barracks:{n:'Kazerne', max:25, c:[220,140,80],    f:1.28, pop:7, t:1800, p:16, req:{main:3}, d:'Hier rekruteer je voetvolk.'},
  smith:   {n:'Smederij', max:20, c:[120,200,320],  f:1.28, pop:20, t:3000, p:19, req:{main:5,barracks:1}, d:'Ontgrendelt betere troepen.'},
  wall:    {n:'Muur', max:20, c:[30,130,20],        f:1.28, pop:5, t:3600, p:8, req:{barracks:1}, d:'Versterkt elke verdediger in het dorp.'},
  market:  {n:'Markt', max:25, c:[160,100,40],     f:1.26, pop:20, t:2700, p:10, req:{main:3,storage:2}, d:'Ruil grondstoffen of stuur ze naar een ander dorp van jou.'},
  stable:  {n:'Stal', max:20, c:[380,220,160],      f:1.28, pop:8, t:6000, p:20, req:{main:10,barracks:5,smith:5}, d:'Hier rekruteer je verkenners en ruiters.'},
  garage:  {n:'Werkplaats', max:15, c:[400,160,280],f:1.28, pop:8, t:6000, p:24, req:{main:10,smith:10}, d:'Hier maak je rammen en katapulten.'},
  snob:    {n:'Adelshoeve', max:1, c:[20000,20000,10000], f:1, pop:80, t:60000, p:512, req:{main:20,barracks:20,smith:15,stable:10,farm:15,market:10}, d:'Leidt edelmannen op, waarmee je dorpen verovert.'}
};
// ---------- Troepen: a=aanval, d=[tegen voetvolk, tegen cavalerie, tegen boogschutters], s=minuten per veld ----------
const U = {
  spear:  {n:'Speerdrager', c:[50,30,10], pop:1, a:10, d:[15,45,20], s:18, l:25, t:1020, k:0, at:'barracks', req:{barracks:1}},
  sword:  {n:'Zwaardvechter', c:[30,30,70], pop:1, a:25, d:[50,25,40], s:22, l:15, t:1500, k:0, at:'barracks', req:{barracks:3,smith:1}},
  axe:    {n:'Bijlvechter', c:[60,30,40], pop:1, a:40, d:[10,5,10], s:18, l:10, t:1320, k:0, at:'barracks', req:{smith:2}},
  archer: {n:'Boogschutter', c:[100,30,60], pop:1, a:15, d:[50,40,5], s:18, l:10, t:1800, k:2, at:'barracks', req:{barracks:5,smith:5}},
  spy:    {n:'Verkenner', c:[50,50,20], pop:2, a:0, d:[2,1,2], s:9, l:0, t:900, k:1, at:'stable', req:{stable:1}},
  light:  {n:'Lichte cavalerie', c:[125,100,250], pop:4, a:130, d:[30,40,30], s:10, l:80, t:1800, k:1, at:'stable', req:{stable:3}},
  marcher:{n:'Bereden boogschutter', c:[250,100,150], pop:5, a:120, d:[40,30,50], s:10, l:50, t:2700, k:2, at:'stable', req:{stable:5}},
  heavy:  {n:'Zware cavalerie', c:[200,150,600], pop:6, a:150, d:[200,80,180], s:11, l:50, t:3600, k:1, at:'stable', req:{stable:10,smith:15}},
  ram:    {n:'Ram', c:[300,200,200], pop:5, a:2, d:[20,50,20], s:30, l:0, t:4800, k:0, at:'garage', req:{garage:1}},
  cat:    {n:'Katapult', c:[320,400,100], pop:8, a:100, d:[100,50,100], s:30, l:0, t:7200, k:0, at:'garage', req:{garage:2,smith:12}},
  noble:  {n:'Edelman', c:[40000,50000,50000], pop:100, a:30, d:[100,50,100], s:35, l:0, t:18000, k:0, at:'snob', req:{snob:1}}
};
const BK = Object.keys(B), UK = Object.keys(U), RK = ['wood','clay','iron'];
// ---------- Karakters van de barbaren ----------
const P = {
  krijger:    {n:'Krijger', bold:0.65,     agg:1.35, home:.15, build:.45, mix:{spear:1,axe:5,light:4,ram:1.2,sword:1,spy:.3}, w:{barracks:10,smith:7,stable:7,garage:3,wall:3}},
  plunderaar: {n:'Plunderaar', bold:0.5,  agg:1.15, home:.2,  build:.5,  mix:{spear:3,axe:2,light:6,sword:1,spy:.5,ram:.5}, w:{barracks:8,stable:8,smith:6,wall:4}},
  verdediger: {n:'Verdediger', bold:0.15,  agg:.55,  home:.6,  build:.65, mix:{spear:5,sword:5,archer:4,heavy:3,axe:1,spy:.3}, w:{wall:10,barracks:8,smith:6,hide:4}},
  bouwer:     {n:'Bouwer', bold:0.15,      agg:.45,  home:.5,  build:.85, mix:{spear:4,sword:3,axe:2,light:2,spy:.3}, w:{wood:12,clay:12,iron:11,main:10,storage:10,farm:10}},
  veroveraar: {n:'Veroveraar', bold:0.5,  agg:1,    home:.25, build:.65, mix:{spear:2,axe:4,light:4,ram:1.5,sword:2,spy:.5}, w:{main:10,smith:8,barracks:8,stable:6,garage:3,market:4}}
};
const BASEW = {wood:10,clay:10,iron:9,storage:8.5,farm:8,main:8,barracks:7,smith:5.5,stable:4.5,wall:5,garage:2,market:2.5,hide:2};
const N1 = ['Rug','Vor','Hild','Asger','Brun','Drog','Ulf','Skar','Wulf','Grim','Tor','Odo','Rag','Hark','Sten','Bald','Knut','Gund','Eber','Isk'];
const N2 = ['mar','gar','rik','wen','bert','dal','mund','ska','olf','ger','win','har'];
const V1 = ['Eik','Wolfs','Steen','Rook','Raven','Moer','Hoorn','As','Vlier','Beren','Zwart','Koper','Drie','Nevel','Doorn','Otter','Hazel','Kraai','Storm','Els'];
const V2 = ['hem','dal','burg','rode','beek','voorde','wijk','berg','loo','hoek','ven','heide'];

// ---------- Hulp ----------
let G = null;
function rnd() { // mulberry32, toestand zit in G
  let t = G.seed = (G.seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
function push(e) { const h = G.ev; h.push(e); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p].t <= h[i].t) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
function pop() { const h = G.ev, r = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1].t < h[c].t) c++; if (h[i].t <= h[c].t) break; [h[i], h[c]] = [h[c], h[i]]; i = c; } } return r; }

// ---------- Formules ----------
const cost = (b, l) => B[b].c.map(c => Math.round(c * Math.pow(B[b].f, l - 1) / 10) * 10);
const popB = (b, l) => l ? Math.round(B[b].pop * Math.pow(1.17, l - 1)) : 0;
const cap = v => Math.round(1000 * Math.pow(1.2294934, v.b.storage - 1));
const farmCap = v => Math.round(240 * Math.pow(1.172103, v.b.farm - 1));
const hidden = v => v.b.hide ? Math.round(150 * Math.pow(1.3335, v.b.hide - 1)) : 0;
const prodAt = l => l ? Math.round(3.5 * TEMPO * Math.pow(1.15, l - 1)) * 10 : 10; // opbrengst per uur: 70 op niveau 1, 15% meer per niveau, afgerond op tientallen
const wallBonus = l => Math.pow(1.037, l) - 1;
const isAI = v => v.owner > 0;
const prod = (v, i) => v.mon ? 0 : prodAt(v.b[RK[i]]) * (isAI(v) ? G.cfg.ai : 1);
const buildTime = (v, b, l) => Math.max(20, Math.round(B[b].t / TEMPO * Math.pow(1.2, l - 1) * Math.pow(1.05, -v.b.main) * (l < 4 ? .5 : 1)));
const recTime = (v, u) => Math.max(5, Math.round(U[u].t / TEMPO * 2 / 3 * Math.pow(1.06, 1 - v.b[U[u].at])));
const pts = v => { let s = 0; for (const b of BK) if (v.b[b]) s += Math.round(B[b].p * Math.pow(1.2, v.b[b] - 1)); return s; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const slow = u => { let s = 0; for (const k in u) if (u[k] > 0) s = Math.max(s, U[k].s); return s; };
const travel = (a, b, u) => Math.max(30, Math.round(dist(a, b) * slow(u) * 60));
const carry = u => { let s = 0; for (const k in u) s += (u[k] || 0) * U[k].l; return s; };
const popU = u => { let s = 0; for (const k in u) s += (u[k] || 0) * U[k].pop; return s; };
const cnt = u => { let s = 0; for (const k in u) s += u[k] || 0; return s; };
const val = u => { let s = 0; for (const k in u) s += (u[k] || 0) * (U[k].c[0] + U[k].c[1] + U[k].c[2]); return s; };
const add = (a, b) => { for (const k in b) if (b[k]) a[k] = (a[k] || 0) + b[k]; return a; };
const clean = u => { const o = {}; for (const k of UK) if (u[k] > 0) o[k] = Math.floor(u[k]); return o; };
function reqOk(v, r) { for (const k in r) if ((v.b[k] || 0) < r[k]) return false; return true; }
function settle(v) { // grondstoffen en loyaliteit bijwerken tot nu
  const dt = (G.t - v.rt) / H; if (dt <= 0) return v; const c = cap(v);
  for (let i = 0; i < 3; i++) if (v.r[i] < c) v.r[i] = Math.min(c, v.r[i] + prod(v, i) * dt);
  v.loy = Math.min(100, v.loy + dt); v.rt = G.t; return v;
}
// ---------- Troepen te gast: w.sup = [{from: thuisdorp, u: {eenheid: aantal}}], enkel in dorpen van de speler ----------
// Troepen wisselen nooit van dorp. Wie een dorp verovert of ondersteunt, verdedigt daar mee, maar hoort bij zijn thuisdorp: hij eet daar en telt daar mee.
// lost = 1: het thuisdorp is verloren. Die troepen blijven voorgoed als ondersteuning staan, eten nergens en kunnen niet terug of aanvallen.
const guard = w => { const o = {...w.u}; for (const g of w.sup || []) add(o, g.u); return o; }; // iedereen die dit dorp verdedigt
const guestsOf = v => { const L = []; for (const w of G.v) for (const g of w.sup || []) if (g.from === v.id && !g.lost) L.push({at: w.id, u: g.u}); return L; }; // troepen van v die in andere dorpen staan
function host(w, from, u) { u = clean(u); if (!cnt(u)) return; const L = w.sup = w.sup || [], g = L.find(x => x.from === from && !x.lost); if (g) add(g.u, u); else L.push({from, u}); }
function hurt(w, dl) { // verliezen verdelen over eigen troepen en gasten, ieder naar zijn aantal
  const P = [w.u, ...(w.sup || []).map(g => g.u)]; for (const k in dl) {
    let n = dl[k]; const tot = P.reduce((s, u) => s + (u[k] || 0), 0); if (!n || !tot) continue;
    const L = P.filter(u => u[k] > 0).map(u => { const x = u[k] * dl[k] / tot, f = Math.floor(x); n -= f; return [x - f, u, f]; }).sort((a, b) => b[0] - a[0]); for (const x of L) { if (n > 0 && x[2] < x[1][k]) { x[2]++; n--; } x[1][k] -= x[2]; }
  }
  w.u = clean(w.u); tidy(w);
}
// Spel van voor deze regel: veroveraars waren van het nieuwe dorp geworden. Geef ze terug aan hun thuisdorp, voor zover het verslag van de verovering dat nog zegt
function oldGuests() {
  G.sup = 1; for (const w of G.v) { if (w.owner !== 0 || w.sup) continue; const R = G.rep.find(r => r.taken && r.ao === 0 && r.to === w.id); if (!R || !G.v[R.from] || G.v[R.from].owner !== 0 || R.from === w.id) continue;
    const u = {}; for (const k in R.att) { const n = Math.min(w.u[k] || 0, R.att[k] - (R.al && R.al[k] || 0) - (k === 'noble' ? 1 : 0)); if (n > 0) { u[k] = n; w.u[k] -= n; } } w.u = clean(w.u); host(w, R.from, u); }
}
function tidy(w) { if (!w.sup) return; w.sup = w.sup.map(g => ({...g, u: clean(g.u)})).filter(g => cnt(g.u)); if (!w.sup.length) delete w.sup; }
// Gasten naar huis sturen; zonder units gaan ze allemaal. Geeft terug hoeveel troepen er vertrokken
function sendHome(at, from, units) {
  const w = G.v[at], g = w && w.owner === 0 && (w.sup || []).find(x => x.from === from && !x.lost), v = G.v[from]; if (!g || v.owner !== 0) return 0;
  const u = {}; for (const k in g.u) { const n = Math.min(g.u[k], units ? Math.max(0, Math.floor(+units[k] || 0)) : g.u[k]); if (n) u[k] = n; } if (!cnt(u)) return 0;
  for (const k in u) g.u[k] -= u[k]; tidy(w); const r = {id: ++G.id, kind: 'return', from, to: at, owner: 0, u, t0: G.t, t1: G.t + travel(v, w, u)}; G.arm[r.id] = r; push({t: r.t1, k: 'arr', id: r.id}); G.dirty = 1; return cnt(u);
}
function away(v) { const o = {}; for (const id in G.arm) { const a = G.arm[id]; if (a.from === v.id && a.kind !== 'trade') add(o, a.u); } if (v.owner === 0) for (const g of guestsOf(v)) add(o, g.u); return o; }
function popUsed(v) {
  let s = 0; for (const b of BK) s += popB(b, v.b[b]);
  for (const q of v.q) s += popB(q.b, q.l) - popB(q.b, q.l - 1);
  s += popU(v.u) + popU(away(v)); for (const k in v.rec) for (const q of v.rec[k]) s += q.n * U[q.u].pop; return s;
}
const lvlQ = (v, b) => { let l = v.b[b]; for (const q of v.q) if (q.b === b) l++; return l; };
const villagesOf = o => G.v.filter(v => v.owner === o);
// Een eigen dorp een andere naam geven; geeft de bewaarde naam terug, of null als het niet mag
function rename(id, name) { const v = G.v[id], n = Array.from(String(name).replace(/\s+/g, ' ').trim()).slice(0, 24).join('').trim(); if (!v || v.owner !== 0 || !n) return null; v.n = n; G.dirty = 1; return n; }
function nobleCount(o) { let n = 0; for (const v of G.v) if (v.owner === o) { n++; n += v.u.noble || 0; for (const g of v.sup || []) if (!g.lost) n += g.u.noble || 0; for (const q of v.rec.snob || []) n += q.n; } for (const i in G.arm) if (G.arm[i].owner === o) n += G.arm[i].u.noble || 0; return n; }
// ---------- Monument: v.mon = {n, t}. n = hoeveel dorpen sindsdien niet meer meetellen voor de prijs van edelmannen ----------
// Een per MONPER dorpen, blijvend. Er valt niets te bouwen of te rekruteren en het levert niets op; ondersteuning verdedigt het. Verlies je het, dan is ook de korting weg
const MONPER = 10, MONC = [400000, 400000, 400000];
const monuments = o => villagesOf(o).filter(v => v.mon), covered = o => monuments(o).reduce((s, v) => s + v.mon.n, 0);
const nobleRank = o => Math.max(1, nobleCount(o) - covered(o)); // het hoeveelste dorp een nieuwe edelman betaalt
const monNext = () => Math.max(MONPER * (monuments(0).length + 1), covered(0) + MONPER); // vanaf hoeveel dorpen het volgende monument mag
function whyNotMon(v) {
  if (v.owner !== 0 || v.mon) return 'Dit is al een monument'; if (villagesOf(0).length < monNext()) return 'Je hebt nog niet genoeg dorpen'; settle(v);
  if (Math.max(...MONC) > cap(v)) return 'Opslagplaats te klein'; if (v.q.length || Object.values(v.rec).some(L => L.some(q => !q.auto))) return 'Wacht tot de bouwrij en de opleiding klaar zijn'; return can(v, MONC) ? '' : 'Te weinig grondstoffen';
}
function makeMon(v) {
  const why = whyNotMon(v); if (why) return why; delete v.goal; delete v.hold; delete v.ga; pay(v, MONC); for (const at in v.rec) for (const q of [...v.rec[at]]) cancelRec(v, at, q.id);
  v.rec = {}; v.mon = {n: villagesOf(0).length - 1 - covered(0), t: G.t}; G.dirty = 1; return '';
}
const unitCost = (v, u) => u === 'noble' ? U.noble.c.map(c => Math.round(c * (1 + .25 * (nobleRank(v.owner) - 1)))) : U[u].c;
const can = (v, c) => v.r[0] >= c[0] && v.r[1] >= c[1] && v.r[2] >= c[2];
const pay = (v, c, s = 1) => { for (let i = 0; i < 3; i++) v.r[i] -= c[i] * s; };
const owner = o => o < 0 ? {id: -1, n: 'Verlaten', p: null} : G.o[o];

// ---------- Acties ----------
const QMAX = 5;
function whyNotBuild(v, b) {
  if (v.mon) return 'Monument: hier bouw je niet meer';
  const l = lvlQ(v, b) + 1; if (l > B[b].max) return 'Hoogste niveau';
  if (!reqOk(v, B[b].req)) return 'Vereist ' + Object.entries(B[b].req).filter(([k, n]) => v.b[k] < n).map(([k, n]) => B[k].n.toLowerCase() + ' ' + n).join(', ');
  if (v.q.length >= QMAX) return 'Bouwrij is vol';
  const c = cost(b, l); if (Math.max(...c) > cap(v)) return 'Opslagplaats te klein';
  if (b !== 'farm' && b !== 'storage' && popUsed(v) + popB(b, l) - popB(b, l - 1) > farmCap(v)) return 'Boerderij te klein';
  if (!can(v, c)) return 'Te weinig grondstoffen'; return '';
}
function build(v, b) {
  settle(v); if (whyNotBuild(v, b)) return false; const l = lvlQ(v, b) + 1; pay(v, cost(b, l));
  const s = v.q.length ? v.q[v.q.length - 1].e : G.t, q = {id: ++G.id, b, l, s, e: s + buildTime(v, b, l)};
  v.q.push(q); push({t: q.e, k: 'build', v: v.id, id: q.id}); return true;
}
// Wat gebeurt er als je dit gebouw nu toevoegt? d = eigen bouwtijd, s = vroegste start, e = klaar, late = eerst sparen, na het einde van de bouwrij
function planBuild(v, b) {
  settle(v); const l = lvlQ(v, b) + 1, c = cost(b, l), d = buildTime(v, b, l), free = v.q.length ? v.q[v.q.length - 1].e : G.t;
  let w = 0; c.forEach((x, i) => { if (v.r[i] < x) w = Math.max(w, (x - v.r[i]) / prod(v, i) * H); });
  const s = Math.max(free, G.t + w); return {d, s, e: s + d, late: s > free};
}
function cancelBuild(v) { settle(v); const q = v.q.pop(); if (q) { const c = cap(v); cost(q.b, q.p || q.l).forEach((x, i) => v.r[i] = Math.max(v.r[i], Math.min(c, v.r[i] + x * .9))); } }
function maxRec(v, u) {
  if (v.mon || !reqOk(v, U[u].req)) return 0; const c = unitCost(v, u); let n = Math.min(...c.map((x, i) => Math.floor(v.r[i] / x)));
  n = Math.min(n, Math.floor((farmCap(v) - popUsed(v)) / U[u].pop)); if (u === 'noble') n = Math.min(n, 1); return Math.max(0, n);
}
function recruit(v, u, n, auto) {
  settle(v); n = Math.min(Math.floor(n), maxRec(v, u)); if (!(n > 0)) return 0; const c = unitCost(v, u); pay(v, c, n);
  const at = U[u].at, L = v.rec[at] = v.rec[at] || []; const q = {id: ++G.id, u, n, per: recTime(v, u), nx: 0}; if (u === 'noble') q.c = c; if (auto) q.auto = 1; L.push(q);
  if (L.length === 1) startRec(v, at); return n;
}
function startRec(v, at) { const q = v.rec[at][0]; if (q) { q.nx = G.t + q.per; push({t: q.nx, k: 'rec', v: v.id, at, id: q.id}); } }
// Wat een opdracht per stuk kostte. Een edelman wordt duurder per dorp, dus zijn prijs staat erbij (q.c); in een ouder spel wordt die nagerekend
const paid = (v, q) => q.c || (q.u === 'noble' ? U.noble.c.map(c => Math.round(c * (1 + .25 * Math.max(0, nobleRank(v.owner) - 2)))) : U[q.u].c);
function cancelRec(v, at, id) { settle(v); const L = v.rec[at] || [], i = L.findIndex(q => q.id === id); if (i < 0) return; const q = L[i], c = cap(v); paid(v, q).forEach((x, j) => v.r[j] = Math.max(v.r[j], Math.min(c, v.r[j] + x * q.n * .9))); L.splice(i, 1); if (i === 0) startRec(v, at); autoRec(v); }
// ---------- Blijven aanmaken tot een doel: v.goal = {eenheid: aantal}, per dorp van de speler ----------
// Er wordt telkens maar een eenheid gestart, en alleen als het gebouw niets te doen heeft. Zo blijven de andere grondstoffen vrij.
// Troepen die weg zijn, tellen mee. Sneuvelen er, dan vult het dorp weer aan. v.ga = wanneer opnieuw wordt gekeken.
const GOALMAX = 100000, noGoal = u => !U[u] || u === 'noble'; // een edelman kost te veel om vanzelf te gebeuren
const have = (v, u) => (v.u[u] || 0) + (away(v)[u] || 0);
const training = (v, u) => (v.rec[U[u].at] || []).reduce((s, q) => s + (q.u === u ? q.n : 0), 0);
function setGoal(v, u, n) { // n = 0 zet het doel af; geeft het bewaarde doel terug
  if (v.owner !== 0 || v.mon || noGoal(u)) return 0; n = Math.min(GOALMAX, Math.max(0, Math.floor(+n || 0))); const g = v.goal = v.goal || {};
  if (n) g[u] = n; else { delete g[u]; unhold(v, u); } if (!Object.keys(g).length) { delete v.goal; delete v.ga; } else autoRec(v); G.dirty = 1; return n;
}
// Pauze: v.hold = {eenheid: 1}. Het doel blijft bewaard, maar er wordt niets nieuws gestart. Wie al in opleiding is, wordt nog afgemaakt.
const unhold = (v, u) => { if (v.hold) { delete v.hold[u]; if (!Object.keys(v.hold).length) delete v.hold; } };
function holdGoal(v, u, on) {
  if (v.owner !== 0 || !v.goal || !v.goal[u]) return; if (on) (v.hold = v.hold || {})[u] = 1; else { unhold(v, u); autoRec(v); } G.dirty = 1;
}
// have = thuis en onderweg; st: pause, done, busy, res (te weinig grondstoffen), farm (boerderij vol), req (gebouw te laag), wait (gebouw is bezig)
function goalState(v, u) {
  const n = v.goal && v.goal[u]; if (!n) return null; const h = have(v, u), t = training(v, u), L = v.rec[U[u].at] || []; settle(v);
  return {n, have: h, st: v.hold && v.hold[u] ? 'pause' : h >= n ? 'done' : t ? 'busy' : !reqOk(v, U[u].req) ? 'req' : L.length ? 'wait' : popUsed(v) + U[u].pop > farmCap(v) ? 'farm' : can(v, U[u].c) ? 'wait' : 'res'};
}
function autoRec(v) {
  if (!v.goal || v.owner !== 0) return; settle(v); let next = 300; const at = {}; // zonder reden om eerder te kijken: elke 5 minuten speltijd
  for (const u in v.goal) { if (noGoal(u) || v.hold && v.hold[u]) continue; const k = U[u].at, n = v.goal[u], h = have(v, u) + training(v, u); if ((v.rec[k] || []).length || h >= n || !reqOk(v, U[u].req)) continue; (at[k] = at[k] || []).push([h / n, u]); }
  for (const [, u] of Object.values(at).flat().sort((a, b) => a[0] - b[0])) { // wie het verst van zijn doel is, gaat voor
    if (v.rec[U[u].at] && v.rec[U[u].at].length) continue; if (recruit(v, u, 1, true)) { G.dirty = 1; continue; }
    let w = 5; U[u].c.forEach((x, i) => { if (v.r[i] < x) w = Math.max(w, Math.ceil((x - v.r[i]) / prod(v, i) * H)); }); next = Math.min(next, w);
  }
  const t = G.t + next; if (v.ga && v.ga.t > G.t && v.ga.t <= t) return; v.ga = {id: ++G.id, t}; push({t, k: 'auto', v: v.id, id: v.ga.id});
}
const protectedNow = () => G.t < G.prot;
function send(v, w, units, kind, target) { // kind: attack | scout | move
  const u = clean(units); if (!cnt(u) || v === w) return 'Kies minstens één eenheid.';
  for (const k in u) if ((v.u[k] || 0) < u[k]) return 'Zoveel troepen zijn er niet thuis.';
  if (kind === 'move' && w.owner !== v.owner) return 'Je kunt alleen je eigen dorpen ondersteunen.';
  if (kind !== 'move' && w.owner === v.owner) return 'Dit is je eigen dorp.';
  if (kind === 'scout') for (const k in u) if (k !== 'spy') return 'Verkennen kan alleen met verkenners.';
  if (kind === 'attack' && cnt(u) === (u.spy || 0)) kind = 'scout';
  if (w.owner === 0 && kind !== 'move' && protectedNow()) return 'Beschermd.';
  if (v.owner === 0 && w.owner > 0 && kind === 'attack' && protectedNow()) { G.prot = G.t; note('Je hebt een barbarendorp aangevallen. Je beginnersbescherming is voorbij.'); }
  for (const k in u) v.u[k] -= u[k];
  const a = {id: ++G.id, kind, from: v.id, to: w.id, owner: v.owner, u, t0: G.t, t1: G.t + travel(v, w, u), tg: target || 'wall'};
  G.arm[a.id] = a; push({t: a.t1, k: 'arr', id: a.id});
  if (w.owner === 0 && kind !== 'move') { G.dirty = 1; if (kind === 'attack') G.alarm = a.id; } return '';
}
function goBack(a, u, loot) {
  const v = G.v[a.from], w = G.v[a.to]; delete G.arm[a.id]; if (!cnt(u)) return;
  const r = {id: ++G.id, kind: 'return', from: a.from, to: a.to, owner: a.owner, u: clean(u), loot, t0: G.t, t1: G.t + travel(v, w, u)};
  G.arm[r.id] = r; push({t: r.t1, k: 'arr', id: r.id});
}
// Terugroepen kan tot het leger aankomt; de terugweg duurt zo lang als het al onderweg was
function recall(id) { const a = G.arm[id]; if (!a || a.kind === 'return' || a.kind === 'trade' || a.t1 <= G.t) return false; const el = G.t - a.t0; delete G.arm[id]; const r = {...a, id: ++G.id, kind: 'return', t0: G.t, t1: G.t + Math.max(1, el)}; G.arm[r.id] = r; push({t: r.t1, k: 'arr', id: r.id}); return true; }
const merchFree = v => { let n = v.b.market; for (const i in G.arm) { const a = G.arm[i]; if (a.kind === 'trade' && a.from === v.id) n -= a.m; } return n; };
function trade(v, w, give, get) { // w===v: ruilen (80% terug), anders versturen
  settle(v); give = give.map(x => Math.max(0, Math.floor(x || 0))); const s = give[0] + give[1] + give[2], m = Math.ceil(s / 1000);
  if (!s) return 'Vul een hoeveelheid in.'; if (!can(v, give)) return 'Zoveel heb je niet.'; if (m > merchFree(v)) return 'Je hebt te weinig handelaars vrij (elk draagt 1000).';
  if (w !== v && w.owner !== v.owner) return 'Alleen naar je eigen dorpen.';
  pay(v, give); const load = w === v ? [0, 0, 0] : give; if (w === v) { load[get] = Math.floor(s * .8); if (v.owner === 0) G.st.traded += s; }
  const a = {id: ++G.id, kind: 'trade', from: v.id, to: w.id, owner: v.owner, u: {}, load, m, t0: G.t, t1: G.t + (w === v ? H : Math.round(dist(v, w) * 360))};
  G.arm[a.id] = a; push({t: a.t1, k: 'arr', id: a.id}); return '';
}

// ---------- Gevecht ----------
function fight(att, def, wall, luck) {
  const A = [0, 0, 0]; for (const k in att) A[U[k].k] += att[k] * U[k].a; const at = A[0] + A[1] + A[2];
  if (!at) return {la: 1, ld: 0, win: false, A: 0, D: 1, wE: wall};
  const wE = wall - Math.min(wall / 2, (att.ram || 0) / (4 * Math.pow(1.09, wall))); let D = 0;
  for (const k in def) for (let i = 0; i < 3; i++) D += def[k] * U[k].d[i] * A[i] / at;
  D = D * Math.pow(1.037, wE) + 10 + 50 * wE; const S = at * (1 + luck), win = S > D, x = Math.pow(win ? D / S : S / D, 1.5);
  return {la: win ? x : 1, ld: win ? 1 : x, win, A: S, D, wE};
}
const lose = (u, f) => { const o = {}; for (const k in u) if (u[k]) o[k] = Math.min(u[k], Math.round(u[k] * f)); return o; };
const sub = (u, l) => { const o = {}; for (const k in u) o[k] = u[k] - (l[k] || 0); return clean(o); };
function spyFight(s, d) { if (!s) return 0; if (!d) return s; return Math.max(0, s - Math.round(s * Math.min(1, Math.pow(d / (2 * s), 1.5)))); }
const LUCK = .15; // geluk ligt altijd tussen -15% en +15%
// Uitslag van een gevecht zonder iets te veranderen: gebruikt door echte aanvallen en door de simulator
function battle(att, def, wall, luck) {
  const F = fight(att, def, wall, luck), al = lose(att, F.la), dl = lose(def, F.ld), pw = F.win ? 1 : F.ld * .5;
  if (att.spy) al.spy = Math.max(al.spy || 0, att.spy - spyFight(att.spy, def.spy || 0));
  const hit = att.ram && wall ? Math.min(wall, Math.round(att.ram * pw / (3 * Math.pow(1.09, wall)))) : 0; return {...F, al, dl, pw, wall1: wall - hit};
}
// Wat de muur deed: hetzelfde gevecht nog eens zonder muur. add = extra kracht, own = troepen die de verdediger spaarde, foe = extra verliezen van de aanvaller
function wallHelp(att, def, wall, luck) {
  const W = fight(att, def, wall, luck), Z = fight(att, def, 0, luck), n = (u, f) => cnt(lose(u, f)); if (!W.A) return null;
  return {A: W.A, D: W.D, D0: Z.D, add: W.D - Z.D, wE: W.wE, held: !W.win && Z.win, own: n(def, Z.ld) - n(def, W.ld), foe: n(att, W.la) - n(att, Z.la)};
}
// Kans (0 tot 1) dat de aanvaller wint, over alle mogelijke geluk
function winChance(att, def, wall) { const F = fight(att, def, wall, 0); return F.A ? Math.max(0, Math.min(1, (LUCK - (F.D / F.A - 1)) / (2 * LUCK))) : 0; }
// Kleinste leger in de verhouding van mix dat zelfs met het slechtste geluk wint; extra (zoals rammen) gaat altijd mee
function needed(mix, def, wall, extra = {}) {
  const mk = f => { const u = {...extra}; for (const k in mix) u[k] = (u[k] || 0) + Math.ceil(mix[k] * f - 1e-9); return u; }, ok = f => fight(mk(f), def, wall, -LUCK).win, sum = cnt(mix); if (!sum) return null;
  const st = 1 / Math.max(...Object.values(mix)); let lo = 0, hi = 1; while (!ok(hi * st)) { lo = hi; hi *= 2; if (hi > 1e7) return null; } while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (ok(m * st)) hi = m; else lo = m; } return {f: hi * st, u: mk(hi * st)};
}
// Schade aan een gebouw dat in de bouwrij staat: het werk gaat door, maar vanaf het lagere niveau. p = het niveau dat betaald is, voor wie annuleert
function sink(w, b, x) { for (const q of w.q) if (q.b === b) { q.p = q.p || q.l; q.l -= x; } }
function arrive(a) {
  const v = G.v[a.from], w = G.v[a.to], mine = a.owner === 0;
  if (a.kind === 'trade') { settle(w); const c = cap(w); a.load.forEach((x, i) => w.r[i] = Math.max(w.r[i], Math.min(c, w.r[i] + x))); delete G.arm[a.id]; if (mine) ping(); return; }
  if (a.kind === 'return') { delete G.arm[a.id]; add(v.u, a.u); if (a.loot) { settle(v); const c = cap(v); a.loot.forEach((x, i) => v.r[i] = Math.max(v.r[i], Math.min(c, v.r[i] + x))); } if (mine) ping(); return; }
  if (w.owner === a.owner) { if (a.kind === 'move') { delete G.arm[a.id]; if (mine) { host(w, a.from, a.u); ping(); } else add(w.u, a.u); } else goBack(a, a.u); return; }
  if (a.kind === 'move') { goBack(a, a.u); return; }
  settle(w); const them = w.owner, onMe = them === 0, dSpy = guard(w).spy || 0;
  const sent = {...a.u}, R = {t: G.t, k: a.kind, from: v.id, to: w.id, an: v.n, dn: w.n, ao: a.owner, do: them, att: sent};
  const own = onMe ? {r: w.r.map(Math.floor), h: hidden(w), u: clean(guard(w))} : null; // zo stond je dorp ervoor, alleen voor het verslag van de verdediger; b = gebouwen, enkel als verkenners ze zagen
  const sLeft = spyFight(a.u.spy || 0, dSpy), sOk = sLeft > 0 && sLeft >= (a.u.spy || 0) / 2;
  if (a.kind === 'scout') {
    const left = clean({spy: sLeft}); R.al = {spy: a.u.spy - sLeft}; R.win = sOk; if (sOk) snap(R, w); if (sOk) learn(a.owner, w); if (mine || onMe) tally(R);
    if (mine) report(R); if (own && sOk) own.b = {...w.b}; if (onMe) report({...R, info: null, own}); goBack(a, left); return;
  }
  const luck = (rnd() - .5) * 2 * LUCK, def = guard(w), wall0 = w.b.wall, F = battle(a.u, def, wall0, luck), {al, dl, pw} = F, left = sub(a.u, al); if (w.sup) hurt(w, dl); else w.u = sub(def, dl);
  Object.assign(R, {luck, win: F.win, al, def, dl, wall0, A: Math.round(F.A), D: Math.round(F.D)});
  // rammen en katapulten
  if (F.wall1 < wall0) { R.wall1 = w.b.wall = F.wall1; sink(w, 'wall', wall0 - F.wall1); }
  if (a.u.cat) { let tg = a.tg; if (!w.b[tg]) tg = 'main'; const mn = ['main', 'farm', 'storage'].includes(tg) ? 1 : 0, x = Math.min(w.b[tg] - mn, Math.round(a.u.cat * pw / (4 * Math.pow(1.09, w.b[tg])))); if (x > 0) { R.cat = [tg, w.b[tg], w.b[tg] - x]; w.b[tg] -= x; sink(w, tg, x); } }
  w.pt = pts(w);
  if (them > 0 && a.owner >= 0) { const g = G.o[them].gr; g[a.owner] = Math.min(6, (g[a.owner] || 0) + 1); }
  let taken = false;
  if (F.win) {
    // buit
    const hid = hidden(w); if (own) own.h = hid; const av = w.r.map(x => Math.max(0, Math.floor(x - hid))), tot = av[0] + av[1] + av[2], c = Math.min(tot, carry(left)); const loot = tot ? av.map(x => Math.floor(x * c / tot)) : [0, 0, 0];
    pay(w, loot); R.loot = loot; R.full = c < tot; G.o[a.owner].loot += loot[0] + loot[1] + loot[2];
    if (left.noble) { const d = ri(20, 35), o = Math.round(w.loy); w.loy -= d; taken = w.loy <= 0; R.loy = [o, taken ? 0 : Math.max(1, Math.round(w.loy))]; if (taken && o === d) R.nul = 1; } // 0 staat er alleen als het dorp valt; nul = precies op 0, niet eronder
    learn(a.owner, w); if (sOk || taken) snap(R, w); if (own && sOk) own.b = {...w.b};
  } else { const it = G.o[a.owner].in; it[w.id] = {t: G.t, bad: F.D, w: w.b.wall}; }
  R.taken = taken; if (mine || onMe) tally(R); if (mine) report(R); if (onMe) report({...R, info: null, own});
  news(a.owner, them, v, w, F.win, taken, R.loot);
  if (taken) conquer(a, w, left, R.loot); else goBack(a, left, R.loot);
  if (onMe || mine) G.dirty = 1;
}
function snap(R, w) { R.info = {r: w.r.map(Math.floor), b: {...w.b}, u: clean(guard(w))}; }
function learn(o, w) { if (o > 0 || o === 0) G.o[o].in[w.id] = {t: G.t, u: clean(guard(w)), w: w.b.wall, r: w.r.map(Math.floor), p: RK.map((_, i) => Math.round(prod(w, i))), h: hidden(w), c: cap(w), l: Math.max(1, Math.round(w.loy))}; }
function conquer(a, w, left, loot) {
  const old = w.owner; delete G.arm[a.id]; for (const id in G.arm) { const x = G.arm[id]; if (x.from === w.id && x.owner === old) { if (old === 0) inc(G.st.lost, x.u); delete G.arm[id]; } }
  if (old === 0) { G.st.gone++; for (const x of G.v) for (const g of (x !== w && x.sup) || []) if (g.from === w.id) g.lost = 1; }
  left.noble--; w.owner = a.owner; delete w.sup; if (a.owner === 0) { w.u = {}; host(w, a.from, left); } else w.u = clean(left); w.q = []; w.rec = {}; delete w.mon; delete w.goal; delete w.hold; delete w.ga; w.loy = 25; w.rt = G.t; w.b.snob = 0; w.pt = pts(w); if (loot) loot.forEach((x, i) => w.r[i] = Math.min(cap(w), w.r[i] + x));
  if (a.owner > 0 && !G.ev.some(e => e.k === 'ai' && e.v === w.id)) push({t: G.t + ri(300, 1800), k: 'ai', v: w.id}); // van een andere barbaar: dan loopt er al een denkklok
  if (old >= 0 && !villagesOf(old).length) { G.o[old].dead = G.t; G.news.unshift({t: G.t, big: 1, s: old === 0 ? 'Je laatste dorp is gevallen.' : `Het rijk van ${G.o[old].n} is verslagen door ${a.owner ? G.o[a.owner].n : 'jou'}.`}); if (old === 0) G.over = 'verloren'; }
  if (!G.over && G.v.every(x => x.owner === 0)) G.over = 'gewonnen'; G.dirty = 1;
}
function news(o, d, v, w, win, taken, loot) {
  const A = o === 0 ? 'Jij' : G.o[o].n, D = d < 0 ? 'verlaten dorp ' + w.n : (d === 0 ? 'jouw dorp ' : G.o[d].n + ' in ') + w.n;
  if (d < 0 && !taken) return; // plunderen van verlaten dorpen is geen nieuws
  const L = loot ? loot[0] + loot[1] + loot[2] : 0;
  G.news.unshift({t: G.t, big: taken ? 1 : 0, w: w.id, s: taken ? `${A} ${o ? 'verovert' : 'verovert'} ${D}.` : win ? `${A} plundert ${D}${L ? ' (buit ' + L + ')' : ''}.` : `${A} valt ${D} aan en wordt verslagen.`});
  if (G.news.length > 80) G.news.length = 80;
}
function report(R) { R.id = ++G.id; R.new = 1; G.rep.unshift(R); if (G.rep.length > 120) G.rep.length = 120; ping(); }
function note(s) { G.rep.unshift({id: ++G.id, t: G.t, k: 'note', s, new: 1}); G.dirty = 1; }
function ping() { G.dirty = 1; G.ping = 1; }

// ---------- AI van de barbaren: elk dorp denkt zelf, met alleen wat zijn heer weet ----------
function guess(w) { const p = Math.max(0, w.pt - 60); return w.owner < 0 ? {} : {spear: Math.round(p * .12), sword: Math.round(p * .06)}; }
function think(v) {
  const O = G.o[v.owner], p = P[O.p]; settle(v); for (const k in O.gr) { O.gr[k] *= .985; if (O.gr[k] < .1) delete O.gr[k]; }
  aiBuild(v, p); aiArmy(v, p, O); aiAttack(v, p, O);
}
function aiBuild(v, p) {
  if (v.q.length >= 2) return; const used = popUsed(v), fc = farmCap(v), c = cap(v); let b = null;
  if (lvlQ(v, 'farm') < 30 && fc - used < fc * .12) b = 'farm';
  else if (lvlQ(v, 'storage') < 30 && Math.max(...v.r) > c * .92 && lvlQ(v, 'storage') < v.b.main + 8) b = 'storage';
  else if (v.pt > 2400 && !v.b.snob) for (const [k, n] of [...Object.entries(B.snob.req), ['storage', 19], ['snob', 1]]) if (lvlQ(v, k) < n) { b = k; break; }
  if (!b) { let best = 1e9; for (const k in BASEW) { const l = lvlQ(v, k) + 1; if (l > B[k].max || !reqOk(v, B[k].req)) continue; const s = l / (p.w[k] || BASEW[k]) * (.85 + rnd() * .3); if (s < best) { best = s; b = k; } } }
  if (!b || !reqOk(v, B[b].req)) return; const cs = cost(b, lvlQ(v, b) + 1);
  if (Math.max(...cs) > c && lvlQ(v, 'storage') < 30) b = 'storage'; v.want = b; if (build(v, b)) v.want = null;
}
function aiArmy(v, p, O) {
  const wantNoble = v.b.snob && !(v.u.noble) && !(v.rec.snob || []).length && !(away(v).noble);
  if (wantNoble) { const c = unitCost(v, 'noble'); if (Math.max(...c) > cap(v)) { build(v, 'storage'); } else { if (recruit(v, 'noble', 1)) return; if (cnt(v.u) > 250) return; } }
  // sterke krijgers en veroveraars houden een paar katapulten klaar voor een veldtocht
  if (CATS.includes(O.p) && v.pt >= CATPT && reqOk(v, U.cat.req) && !(v.rec.garage || []).length) { const n = (v.u.cat || 0) + (away(v).cat || 0); if (n < CATMAX) recruit(v, 'cat', Math.min(2, CATMAX - n)); }
  // houd geld opzij voor het volgende gebouw, afhankelijk van het karakter
  const keep = v.want ? cost(v.want, lvlQ(v, v.want) + 1).map(x => x * p.build) : [0, 0, 0], all = add({...v.u}, away(v)); let q = 0; for (const k in v.rec) for (const x of v.rec[k]) { all[x.u] = (all[x.u] || 0) + x.n; }
  const thr = Object.values(G.arm).some(a => a.to === v.id && a.kind === 'attack' && a.owner !== v.owner);
  for (let n = 0; n < 2; n++) {
    let bu = null, bs = 1e9; for (const k in p.mix) { if (!reqOk(v, U[k].req)) continue; if ((v.rec[U[k].at] || []).length > 1) continue; let m = p.mix[k]; if (thr && U[k].d[0] + U[k].d[1] < 40) m *= .2; const s = (all[k] || 0) * U[k].pop / m; if (s < bs) { bs = s; bu = k; } }
    if (!bu) return; const c = U[bu].c; let m = Math.min(...c.map((x, i) => Math.floor((v.r[i] - (thr ? 0 : keep[i])) / x))); m = Math.min(m, bu === 'spy' ? 5 : 40, Math.ceil(5400 / recTime(v, bu)));
    if (m > 0) all[bu] = (all[bu] || 0) + recruit(v, bu, m); else return;
  }
}
function aiAttack(v, p, O) {
  const incoming = Object.values(G.arm).filter(a => a.to === v.id && a.kind === 'attack' && a.owner !== v.owner).length;
  const H0 = v.u, off = {}; for (const k of ['spear', 'sword', 'axe', 'archer', 'light', 'marcher', 'heavy', 'ram']) { const defv = U[k].d[0] + U[k].d[1] > U[k].a * 1.5; const n = Math.floor((H0[k] || 0) * (1 - (defv ? p.home : p.home * .3))); if (n > 0) off[k] = n; }
  const strength = cnt(off); if (strength < 8 || (incoming && p.home > .2)) return;
  if (G.t < G.quiet) return;
  const R = Math.min(18, 7 + v.pt / 200), mineT = {}; for (const i in G.arm) { const a = G.arm[i]; if (a.owner === v.owner && a.kind !== 'return') mineT[a.to] = 1; }
  // herstelruimte: een beperkt aantal plundertochten per dag op de speler (edelmannen en veldtochten tellen niet mee)
  G.hits = G.hits.filter(t => G.t - t < 24 * H); const maxHits = {rustig: 1, normaal: 2, zwaar: 4}[G.cfg.level];
  let best = null, bs = 0, scoutT = null, sd = 1e9; const nob = H0.noble > 0;
  for (const w of G.v) {
    if (w.owner === v.owner || mineT[w.id]) continue; const d = dist(v, w); if (d > R) continue; if (w.owner === 0 && (protectedNow() || (!nob && G.hits.length >= maxHits))) continue;
    const it = O.in[w.id], age = it ? (G.t - it.t) / H : 1e9; let def, wall, res, unk = 1;
    if (it && it.bad) { if (age < 36) { const a0 = fight(off, {}, 0, 0).A; if (a0 < it.bad * 1.4) continue; } }
    if (it && it.u && age < 48) { def = {}; const g = 1 + Math.min(age, 24) * (w.owner < 0 ? 0 : .015); for (const k in it.u) def[k] = it.u[k] * g; wall = it.w; res = it.r.reduce((s, x, i) => s + Math.max(0, Math.min(it.c, x + it.p[i] * age) - it.h), 0); }
    else { def = guess(w); wall = w.owner < 0 ? 0 : Math.min(8, Math.floor(w.pt / 120)); res = Math.min(6000, 250 + w.pt * 4); unk = w.owner < 0 ? .9 : .6; if (w.owner >= 0 && d < sd) { sd = d; scoutT = w; } }
    // overmoed: agressieve heren onderschatten hun doelwit soms
    if (w.owner >= 0) { const m = 1 - p.bold * rnd(); for (const k in def) def[k] *= m; }
    const F = fight(off, def, wall, -.1); if (!F.win || F.la > .35 * p.agg + .05) continue;
    const gain = Math.min(res, carry(off)), lossV = F.la * val(off) * .8; let s = (gain - lossV) * p.agg * unk; const gr = O.gr[w.owner] || 0; s *= 1 + gr * .25; if (w.owner > 0) s *= 1.15; if (w.owner === 0) s *= G.cfg.focus;
    if (nob && w.pt > 150) { s += 4000 + w.pt * 4 + (it && it.l < 100 && age < 40 ? 30000 : 0) - (w.owner < 0 ? 0 : lossV); }
    s /= 1 + d * .35; s *= .8 + rnd() * .4; if (s > bs && s > 60) { bs = s; best = {w, def, wall, res}; }
  }
  if (scoutT && (H0.spy || 0) >= 2 && rnd() < .5) send(v, scoutT, {spy: Math.min(H0.spy, 4)}, 'scout');
  if (!best || rnd() > .35 + p.agg * .4) return;
  // stuur genoeg, niet alles
  let f = 1; if (!nob) for (const t of [.25, .4, .6, .8]) { const u = {}; for (const k in off) u[k] = Math.floor(off[k] * t); if (cnt(u) < 6) continue; const F = fight(u, best.def, best.wall, -.1); if (F.win && F.la < .12 && carry(u) >= best.res * .9) { f = t; break; } }
  const u = {}; for (const k in off) u[k] = Math.floor(off[k] * f); if (!best.wall) delete u.ram; if (nob) u.noble = 1; if (!send(v, best.w, u, 'attack') && best.w.owner === 0) G.hits.push(G.t);
}
// ---------- Veldtocht: om de paar dagen trekt een sterke heer uit de buurt met zijn echte leger naar een dorp van de speler ----------
// Katapulten gaan enkel mee op veldtocht naar een dorp van de speler, en minder naar een klein dorp. Waarop ze richten is een gok
const CATS = ['krijger', 'veroveraar'], CATPT = 1500, CATMAX = 15, AIM = ['wood', 'clay', 'iron', 'storage', 'farm', 'main', 'barracks', 'smith', 'stable', 'market'];
function campaign() {
  const mine = villagesOf(0); if (!mine.length || protectedNow()) return; const L = [];
  for (const v of G.v) if (v.owner > 0) { const w = mine.reduce((a, b) => dist(v, b) < dist(v, a) ? b : a), d = dist(v, w); if (d > 16) continue; const u = {}; for (const k of ['axe', 'light', 'marcher', 'heavy', 'ram', 'sword', 'spear']) { const n = Math.floor((v.u[k] || 0) * (U[k].a >= 40 || k === 'ram' ? .85 : .35)); if (n) u[k] = n; } const a = fight(u, {}, 0, 0).A; if (a < 400) continue; L.push([a * P[G.o[v.owner].p].agg * (1 + (G.o[v.owner].gr[0] || 0) * .4) / (1 + d * .12) * (.6 + rnd() * .8), v, w, u]); }
  L.sort((a, b) => b[0] - a[0]); for (const [, v, w, u] of L.slice(0, G.cfg.level === 'zwaar' ? 2 : 1)) { const n = CATS.includes(G.o[v.owner].p) ? Math.min(v.u.cat || 0, CATMAX, Math.floor(w.pt / 100)) : 0; if (n) u.cat = n; if (!send(v, w, u, 'attack', n ? pick(AIM) : 'wall')) G.news.unshift({t: G.t, big: 1, w: w.id, s: `${G.o[v.owner].n} trekt met een leger op naar ${w.n}.`}); }
}
const campWait = () => ({rustig: 4, normaal: 2.5, zwaar: 1.5}[G.cfg.level] * (.6 + rnd() * .8) * 24 * H);
// ---------- Verlaten dorpen groeien langzaam ----------
function drift(v) { settle(v); if (v.pt < G.cfg.grow) { const b = pick(['wood', 'clay', 'iron', 'storage', 'farm', 'main', 'hide', 'wood', 'clay', 'iron']); if (v.b[b] < B[b].max) { v.b[b]++; v.pt = pts(v); } } }

// ---------- Klok ----------
function doEvent(e) {
  G.t = Math.max(G.t, e.t);
  if (e.k === 'arr') { const a = G.arm[e.id]; if (a) arrive(a); return; }
  if (e.k === 'camp') { campaign(); push({t: G.t + campWait(), k: 'camp'}); return; }
  const v = G.v[e.v];
  if (e.k === 'build') { const q = v.q[0]; if (!q || q.id !== e.id) return; settle(v); v.b[q.b] = q.l; v.q.shift(); v.pt = pts(v); if (v.owner === 0) { G.st.built++; ping(); } }
  else if (e.k === 'rec') { const L = v.rec[e.at], q = L && L[0]; if (!q || q.id !== e.id) return; v.u[q.u] = (v.u[q.u] || 0) + 1; if (v.owner === 0) inc(G.st.made, {[q.u]: 1}); const full = v.goal && v.goal[q.u] && have(v, q.u) === v.goal[q.u]; if (full) (G.got = G.got || []).push([v.id, q.u, v.goal[q.u]]);
    if (--q.n <= 0) { L.shift(); if (v.owner === 0) { if (q.auto && !full) G.dirty = 1; else ping(); } } else if (v.owner === 0) G.dirty = 1; startRec(v, e.at); if (!L.length) autoRec(v); }
  else if (e.k === 'auto') { if (v.owner !== 0 || !v.goal || !v.ga || v.ga.id !== e.id) return; delete v.ga; autoRec(v); }
  else if (e.k === 'ai') { if (v.owner <= 0) return; think(v); push({t: G.t + ri(1200, 2700), k: 'ai', v: v.id}); }
  else if (e.k === 'drift') { if (v.owner >= 0) return; drift(v); push({t: G.t + ri(5, 11) * H, k: 'drift', v: v.id}); }
}
function advance(to, stopOnPing) { let n = 0; while (G.ev.length && G.ev[0].t <= to && !G.over) { doEvent(pop()); if (++n > 60000) break; if (stopOnPing && (G.ping || G.alarm)) return; } if (!G.over) G.t = Math.max(G.t, Math.min(to, G.ev.length ? Math.max(G.t, to) : to)); quests(); awards(); }
function skip() { G.ping = 0; G.alarm = 0; const busy = G.v.some(v => v.owner === 0 && (v.q.length || Object.values(v.rec).some(l => l.some(q => !q.auto)))) || Object.values(G.arm).some(a => a.owner === 0); advance(G.t + (busy ? 12 : 1) * H, true); quests(); G.dirty = 1; }

// ---------- Statistieken van de speler: G.st, enkel tellers, ze veranderen niets aan het spel ----------
// made/lost/kill = {eenheid: aantal}; atk en def = [gewonnen, verloren]; sct = [gelukt, mislukt]; used = edelmannen die in een veroverd dorp bleven
// Altijd geldt: made = wat je nu hebt + lost + used. old = tijdstip waarop de telling in een bestaand spel begon
const inc = (o, u) => { for (const k in u) if (u[k] > 0) o[k] = (o[k] || 0) + u[k]; };
const army = () => { const o = {}; for (const v of G.v) if (v.owner === 0) inc(o, guard(v)); for (const i in G.arm) if (G.arm[i].owner === 0) inc(o, G.arm[i].u); return o; };
const newStats = () => ({made: {}, lost: {}, kill: {}, atk: [0, 0], def: [0, 0], sct: [0, 0], conq: 0, gone: 0, used: 0, built: 0, razed: 0, robbed: 0, traded: 0, best: 0, haul: 0, smart: 0, nul: 0, een: 0}); // nul en een: loyaliteit na je aanval precies 0 (veroverd) of 1 (net niet)
const net = R => R.ao === 0 && !R.taken && R.loy && R.loy[1] <= 1;
function tally(R) { // R = verslag van een aanval of verkenning waar de speler bij was
  const s = G.st, mine = R.ao === 0, n = u => cnt(u || {}), foe = (mine ? R.dl : R.al) || {}; inc(s.lost, (mine ? R.al : R.dl) || {}); inc(s.kill, foe);
  if (R.k === 'scout') { if (mine) s.sct[R.win ? 0 : 1]++; return; }
  const won = mine === !!R.win; s[mine ? 'atk' : 'def'][won ? 0 : 1]++; s.best = Math.max(s.best, n(foe)); if (won && n(foe) >= 20 && n(foe) >= 5 * n(mine ? R.al : R.dl)) s.smart++;
  const L = R.loot ? R.loot[0] + R.loot[1] + R.loot[2] : 0; if (!mine) { s.robbed += L; return; }
  s.haul = Math.max(s.haul, L); if (R.wall1 != null) s.razed += R.wall0 - R.wall1; if (R.cat) s.razed += R.cat[1] - R.cat[2]; if (R.taken) { s.conq++; s.used++; } if (R.nul) s.nul++; if (net(R)) s.een++;
}
// Een spel van voor de telling: reken na wat nog te zien is aan de troepen, de bewaarde verslagen en het eerste dorp
function pastStats() {
  const s = G.st = newStats(), own = villagesOf(0); s.old = G.t; for (const R of G.rep) if ((R.k === 'attack' || R.k === 'scout') && (R.ao === 0 || R.do === 0)) tally(R);
  s.used = s.conq = Math.max(s.conq, own.length - 1, 0); inc(s.made, army()); inc(s.made, s.lost); if (s.used) s.made.noble = (s.made.noble || 0) + s.used;
  const v = G.v[0]; if (v.owner === 0) s.built = Math.max(0, BK.reduce((n, b) => n + v.b[b], 0) - 7);
}
// ---------- Prestaties: n = naam, d = uitleg, t = wat nodig is voor brons, zilver en goud, v = stand. Geen beloning, dus geen invloed op de balans ----------
// G.ach = {id: [tijdstip per behaalde medaille]}. Een medaille verlies je nooit meer. G.prize = net behaald, voor de melding
const total = k => cnt(G.st[k]), PRIZE = {
  made:  {n: 'Drilmeester', d: 'Maak troepen aan', t: [100, 1000, 10000], v: () => total('made')},
  army:  {n: 'Legerleider', d: 'Heb zoveel troepen tegelijk', t: [100, 750, 4000], v: () => cnt(army())},
  kill:  {n: 'Schrik van de grens', d: 'Versla vijandelijke troepen', t: [100, 1000, 10000], v: () => total('kill')},
  best:  {n: 'De grote slag', d: 'Versla zoveel troepen in één gevecht', t: [50, 250, 1000], v: () => G.st.best},
  atk:   {n: 'Op oorlogspad', d: 'Win aanvallen', t: [10, 75, 300], v: () => G.st.atk[0]},
  def:   {n: 'Tot hier en niet verder', d: 'Sla aanvallen op je dorpen af', t: [3, 15, 50], v: () => G.st.def[0]},
  smart: {n: 'Slim gevochten', d: 'Versla in één gevecht minstens 20 troepen en vijf keer zoveel als je zelf verliest', t: [1, 5, 25], v: () => G.st.smart},
  loot:  {n: 'Volle karren', d: 'Plunder grondstoffen', t: [10000, 100000, 1000000], v: () => G.o[0].loot},
  sct:   {n: 'Ogen in het bos', d: 'Verken met succes een dorp', t: [5, 25, 100], v: () => G.st.sct[0]},
  razed: {n: 'Steen voor steen', d: 'Breek niveaus van muren en gebouwen af', t: [5, 25, 100], v: () => G.st.razed},
  conq:  {n: 'Nieuwe vlag', d: 'Verover dorpen', t: [1, 5, 20], v: () => G.st.conq},
  nul:   {n: 'Precies genoeg', d: 'Verover een dorp met de loyaliteit precies op 0, geen punt eronder', t: [1], v: () => G.st.nul},
  een:   {n: 'Net niet!', d: 'Heb pech: na je aanval houdt een dorp nog 1 loyaliteit over', t: [1], v: () => G.st.een},
  built: {n: 'Mortel en zweet', d: 'Bouw niveaus van gebouwen', t: [50, 150, 500], v: () => G.st.built},
  pts:   {n: 'Trots van de streek', d: 'Laat één dorp groeien tot zoveel punten', t: [500, 2000, 6000], v: () => villagesOf(0).reduce((m, v) => Math.max(m, v.pt), 0)},
  top:   {n: 'Niet hoger te krijgen', d: 'Bouw gebouwen tot het hoogste niveau', t: [1, 4, 10], v: () => villagesOf(0).reduce((n, v) => n + BK.filter(b => b !== 'snob' && v.b[b] >= B[b].max).length, 0)},
  trade: {n: 'Loven en bieden', d: 'Ruil grondstoffen op de markt', t: [5000, 50000, 500000], v: () => G.st.traded},
  days:  {n: 'Nog altijd hier', d: 'Houd zoveel dagen stand', t: [7, 21, 60], v: () => Math.floor((G.t - 8 * H) / (24 * H))},
  win:   {n: 'Alles van mij', d: 'Verover alle dorpen op de kaart', t: [1], v: () => +(villagesOf(0).length === G.v.length)}
};
function awards() {
  if (!G.st) return; for (const id in PRIZE) { const p = PRIZE[id], L = G.ach[id] || [], n = p.v(); while (L.length < p.t.length && n >= p.t[L.length]) { L.push(G.t); G.ach[id] = L; (G.prize = G.prize || []).push([id, L.length]); G.dirty = 1; } }
}

// ---------- Eerste opdrachten ----------
const Q = [
  {n: 'Bouw je houthakkerskamp uit tot niveau 2', w: [150, 150, 100], ok: v => v.b.wood >= 2},
  {n: 'Bouw je leemgroeve en ijzermijn uit tot niveau 2', w: [200, 200, 150], ok: v => v.b.clay >= 2 && v.b.iron >= 2},
  {n: 'Bouw je hoofdgebouw uit tot niveau 3', w: [250, 220, 150], ok: v => v.b.main >= 3},
  {n: 'Bouw een kazerne', w: [500, 300, 100], u: {spear: 10, sword: 10}, ok: v => v.b.barracks >= 1},
  {n: 'Zorg voor 20 speerdragers', w: [300, 200, 100], ok: v => (v.u.spear || 0) + (away(v).spear || 0) >= 20},
  {n: 'Plunder een verlaten dorp via de kaart', w: [300, 300, 300], ok: () => G.rep.some(r => r.k === 'attack' && r.ao === 0 && r.win)},
  {n: 'Bouw een muur, want je bescherming is tijdelijk', w: [300, 400, 200], ok: v => v.b.wall >= 1},
  {n: 'Bouw een smederij van niveau 2 voor bijlvechters', w: [500, 400, 500], ok: v => v.b.smith >= 2},
  {n: 'Bouw een stal en rekruteer een verkenner', w: [800, 800, 800], ok: v => (v.u.spy || 0) + (away(v).spy || 0) > 0},
  {n: 'Verover je tweede dorp met een edelman', w: [5000, 5000, 5000], ok: () => villagesOf(0).length > 1}
];
function quests() { const q = Q[G.quest]; if (!q) return; const v = villagesOf(0)[0]; if (v && q.ok(v)) { (G.box = G.box || []).push({q: G.quest, r: [...q.w]}); if (q.u) { add(v.u, q.u); inc(G.st.made, q.u); } G.quest++; G.done = q; G.dirty = 1; } }
// Grondstoffen van een opdracht blijven in een kist (G.box) tot de speler ze opent; wat niet in de opslag past, blijft erin. Geeft terug wat er uitkwam
function openBox(v, id) {
  const L = G.box || [], b = L.find(b => b.q === id); if (!b || !v || v.owner !== 0) return null; settle(v); const c = cap(v), got = b.r.map((x, i) => Math.min(x, Math.max(0, Math.ceil(c - v.r[i]))));
  got.forEach((x, i) => { v.r[i] += x; b.r[i] -= x; }); if (!b.r.some(x => x > 0)) L.splice(L.indexOf(b), 1); G.dirty = 1; return got;
}

// ---------- Nieuw spel ----------
function create(o) {
  o = Object.assign({name: 'Heer', village: 'Mijn dorp', size: 60, level: 'normaal', prot: 2, seed: Date.now() | 0}, o);
  const L = {rustig: {ai: .75, focus: 1.3, head: 0}, normaal: {ai: 1, focus: 2.2, head: 3}, zwaar: {ai: 1.3, focus: 3.2, head: 7}}[o.level];
  G = {ver: 1, seed: o.seed, t: 8 * H, id: 0, ev: [], arm: {}, v: [], o: [], rep: [], news: [], quest: 0, hits: [], cfg: {ai: L.ai, focus: L.focus, grow: 500, level: o.level}, dirty: 1};
  G.prot = G.t + o.prot * 24 * H; G.quiet = G.t + 4 * H;
  const S = G.size = Math.ceil(Math.sqrt(o.size * 9)); G.o.push({id: 0, n: o.name, p: null, in: {}, gr: {}, loot: 0});
  const names = {}, nm = () => { for (;;) { const n = pick(V1) + pick(V2); if (!names[n]) { names[n] = 1; return n; } } }, mk = (x, y, own, n) => { const v = {id: G.v.length, x, y, n, owner: own, b: {}, r: [500, 500, 400], rt: G.t, q: [], rec: {}, u: {}, loy: 100, pt: 0}; for (const b of BK) v.b[b] = 0; Object.assign(v.b, {main: 1, farm: 1, storage: 1, wood: 1, clay: 1, iron: 1, hide: 1}); G.v.push(v); return v; };
  const c = Math.floor(S / 2); mk(c, c, 0, o.village); const free = (x, y, d) => G.v.every(v => Math.hypot(v.x - x, v.y - y) >= d);
  const put = (own, min, max) => { for (let i = 0; i < 4000; i++) { const x = ri(0, S - 1), y = ri(0, S - 1), d = Math.hypot(x - c, y - c); if (d < min || d > max || !free(x, y, 1.9)) continue; return mk(x, y, own, nm()); } return null; };
  const nAb = Math.round(o.size * .35), ab = []; for (let i = 0; i < nAb; i++) { const v = put(-1, i < 4 ? 2 : 3, i < 4 ? 5 : S); if (v) ab.push(v); }
  for (const v of ab) { for (const b of ['wood', 'clay', 'iron', 'storage', 'farm', 'main']) v.b[b] = ri(1, 4); v.pt = pts(v); v.r = [ri(100, 500), ri(100, 500), ri(100, 500)]; push({t: G.t + ri(1, 9) * H, k: 'drift', v: v.id}); }
  const PK = Object.keys(P), used = {}; while (G.v.length < o.size) {
    const v = put(G.o.length, 5, S); if (!v) break; let n; do n = pick(N1) + pick(N2); while (used[n]); used[n] = 1; G.o.push({id: G.o.length, n, p: PK[(G.o.length - 1) % PK.length], in: {}, gr: {}, loot: 0});
    for (let i = 0; i < L.head + ri(0, 3); i++) v.b[pick(['wood', 'clay', 'iron', 'main'])]++; push({t: G.t + ri(60, 2400), k: 'ai', v: v.id});
  }
  for (const v of G.v) v.pt = pts(v); push({t: G.prot + campWait() * .5, k: 'camp'}); G.st = newStats(); G.ach = {}; G.sup = 1; return G;
}
// Spellen van voor 27 dec 2026: veroverde barbarendorpen konden meer dan een denkklok hebben. Houd de eerste; gesorteerd op tijd blijft de lijst een geldige hoop
function oneClock() { const s = new Set(), L = [...G.ev].sort((a, b) => a.t - b.t).filter(e => e.k !== 'ai' || !s.has(e.v) && s.add(e.v)); if (L.length < G.ev.length) G.ev = L; }
const E = {B, U, P, PRIZE, TEMPO, BK, UK, RK, Q, H, QMAX, create, load: g => { G = g; oneClock(); if (!g.st) pastStats(); if (g.st.een == null) { g.st.nul = 0; g.st.een = g.rep.filter(net).length; } if (!g.ach) g.ach = {}; if (!g.sup) oldGuests(); for (const v of g.v) if (v.goal && !g.ev.some(e => e.k === 'auto' && v.ga && e.id === v.ga.id)) { delete v.ga; autoRec(v); } awards(); }, get G() { return G; }, advance, skip, settle, build, planBuild, cancelBuild, whyNotBuild, cost, cap, farmCap, hidden, prod, prodAt, openBox, wallBonus, buildTime, recTime, popUsed, popB, recruit, cancelRec, maxRec, setGoal, holdGoal, goalState, unitCost, MONC, MONPER, whyNotMon, makeMon, monNext, monuments, nobleRank, reqOk, lvlQ, send, recall, sendHome, guard, guestsOf, trade, merchFree, fight, battle, wallHelp, winChance, needed, LUCK, travel, carry, cnt, popU, away, dist, army, clean, villagesOf, rename, owner, pts, protectedNow, can, slow};
if (typeof module !== 'undefined') module.exports = E; else root.Engine = E;
})(this);

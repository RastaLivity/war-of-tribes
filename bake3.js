/* Kleine 3D-plaatjes voor op de schermen en de kaart: dezelfde modellen als in het dorp, één keer getekend en daarna bewaard.
   Bake.img(soort, ...) geeft het adres van een plaatje als het klaar is, anders null; Bake.fill() vult de <img data-bk> op het scherm.
   Bake.village(...) geeft een canvas voor de kaart. Zonder WebGL is Bake.ok onwaar en blijven de oude tekeningen staan. */
'use strict';
const Bake = (() => {
  const no = {ok: false, img: () => '', fill() {}, village: () => null, thing: () => null}; if (!K3 || !B3) return no;
  const {T, Geo, U, MAT, C, PI} = K3, SOL = B3.SOL;
  let re = null, sc, cam, sun, dead = false; const url = new Map(), vil = new Map(), things = new Map();
  function open() {
    if (re || dead) return !!re; try { re = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); } catch (e) { dead = true; return false; }
    re.toneMapping = T.ACESFilmicToneMapping; re.toneMappingExposure = 1.25; re.setClearColor(0, 0); sc = new T.Scene(); sc.add(new T.HemisphereLight('#d6e8ff', '#c9a870', 2)); sun = new T.DirectionalLight('#ffe3ae', 3.5); sun.position.set(-26, 40, 24); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .05; sc.add(sun, sun.target);
    re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 400); return true;
  }
  // Teken een groep: az en pol = kijkrichting, passend in w bij h. box = vaste maat [breedte, hoogte, midden] in plaats van passend
  function shot(G, w, h, o = {}) {
    if (!open()) return null; const keep = [U.uSnow.value, U.uNight.value, U.uCloud.value, U.uT.value], gc = MAT.glow.color.clone(); U.uSnow.value = U.uNight.value = U.uCloud.value = 0; U.uT.value = 1; MAT.glow.color.setRGB(.62, .62, .6);
    sc.add(G); G.updateMatrixWorld(true); const az = o.az == null ? -.5 : o.az, pol = o.pol || 1.12, bx = new T.Box3().setFromObject(G), c = bx.getCenter(new T.Vector3()), dir = new T.Vector3(Math.sin(az) * Math.sin(pol), Math.cos(pol), Math.cos(az) * Math.sin(pol)); if (o.at) c.set(...o.at);
    cam.position.copy(c).addScaledVector(dir, 150); cam.lookAt(c); cam.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = new T.Vector3();
    if (o.half) { x0 = -o.half; x1 = o.half; y0 = -o.half * h / w; y1 = -y0; } else { G.traverse(m => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; } }); const k = Math.max((x1 - x0) / w, (y1 - y0) / h) * (o.pad || 1.06), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; x0 = mx - k * w / 2; x1 = mx + k * w / 2; y0 = my - k * h / 2; y1 = my + k * h / 2; }
    Object.assign(cam, {left: x0, right: x1, top: y1, bottom: y0}); cam.updateProjectionMatrix(); const s = Math.max(4, bx.getSize(v).length() * .6); sun.target.position.copy(c); sun.position.set(c.x - s * .8, c.y + s * 1.3, c.z + s * .8); Object.assign(sun.shadow.camera, {left: -s, right: s, top: s, bottom: -s, near: .1, far: s * 5}); sun.shadow.camera.updateProjectionMatrix();
    re.setSize(w, h, false); re.render(sc, cam); sc.remove(G); G.traverse(m => m.geometry && m.geometry.dispose()); [U.uSnow.value, U.uNight.value, U.uCloud.value, U.uT.value] = keep; MAT.glow.color.copy(gc);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(re.domElement, 0, 0); return cv;
  }
  // geverfde delen (kleren) een kleur geven
  const dye = (g, col) => { const k = C(col), B = g.b; for (const m in B) { const [, , c, a] = B[m]; for (let i = 0; i < a.length / 2; i++) if (a[i * 2 + 1]) for (let j = 0; j < 3; j++) c[i * 3 + j] *= k[j] * 1.3; } return g; };
  const geo = (f, s = 5) => { const g = new Geo(); K3.seed(s); f(g); return g; };
  const KIND = {
    b: (b, l) => shot(b === 'wall' ? geo(g => { const s = Math.max(1, B3.stage('wall', l)); B3.gate(g, s); for (const x of [-1, 1]) { g.push(x * (s < 3 ? 2.9 : 4.2), 0, 0); B3.wallSeg(g, 2.8, s, 1); g.pop(); } }).build() : B3.building(b, l).build(), 248, 184, {az: -.42, pol: 1.13}),
    r: i => shot(geo(B3.res[i]).build(), 96, 96, {az: -.5, pol: 1}),
    u: k => shot(dye(geo(B3.FIG[k]), SOL[k] || '#d8412f').build(), 112, 112, {az: .55, pol: 1.25})
  };
  const keyB = (b, l) => 'b|' + b + '|' + B3.stage(b, l) + '|' + (l ? [5, 10, 15, 20].filter(x => l >= x).length : 0);
  function make(d) { const [k, a, l] = d.split('|'), key = k === 'b' ? keyB(a, +l) : d; if (!url.has(key)) { const c = KIND[k](k === 'r' ? +a : a, +l); url.set(key, c ? c.toDataURL() : ''); } return url.get(key); }
  const have = d => { const [k, a, l] = d.split('|'); return url.get(k === 'b' ? keyB(a, +l) : d) || null; };
  let busy = 0; // één plaatje per keer, zodat het spel niet hapert
  function fill() { if (busy || dead) return; const e = document.querySelector('#dlg.on img[data-bk]:not([src])') || document.querySelector('img[data-bk]:not([src])'); if (!e) return; busy = 1; setTimeout(() => { busy = 0; const d = e.dataset.bk, s = make(d); if (!s) return; document.querySelectorAll('img[data-bk]:not([src])').forEach(x => { const u = have(x.dataset.bk); if (u) x.src = u; }); fill(); }, 12); }

  // ---------- Dorpen op de kaart: hoe meer punten, hoe groter en rijker ----------
  // [gebouw, niveau, x, y, draai, grootte]
  const VIL = [
    [['main', 1, 1.2, 1.4, .2, 1], ['farm', 1, -3.2, -1.2, .5, .8]],
    [['main', 5, 0, 1.6, 0, 1], ['farm', 1, -5, .4, .4, .8], ['storage', 1, 4.8, .6, -.4, .9], ['wood', 1, -.6, -4, .2, .85]],
    [['main', 5, 0, 2, 0, 1.25], ['farm', 5, -6.6, 1.4, .3, .8], ['storage', 5, 6, 1.6, -.4, .95], ['smith', 5, -4.4, -4, .4, .95], ['market', 5, 1, -4.4, 0, .9], ['barracks', 1, 5.6, -3.8, -.4, .9]],
    [['main', 10, 0, 2.6, 0, 1.25], ['farm', 10, -7.6, 1.4, .4, .85], ['barracks', 10, 7.4, 2.2, -.4, .95], ['smith', 10, -6, -4.4, .4, 1], ['market', 10, 0, -4.8, 0, 1], ['storage', 10, 6, -3.8, -.4, 1], ['stable', 5, -1, 8.4, 0, .9]],
    [['main', 15, 0, 2.6, 0, 1.4], ['farm', 15, -9, 2, .4, .85], ['barracks', 15, 8.8, 2.8, -.4, 1], ['smith', 15, -7.4, -4.8, .4, 1.05], ['market', 15, 0, -6, 0, 1.05], ['storage', 15, 7.6, -4.2, -.4, 1.05], ['stable', 15, -6, 9, .2, .95], ['garage', 10, 6, 9.2, -.2, .95]],
    [['main', 20, 0, 3, 0, 1.6], ['farm', 20, -10.4, 2, .4, .95], ['barracks', 20, 10.2, 3, -.4, 1.1], ['smith', 20, -8.8, -5.4, .4, 1.1], ['market', 25, 0, -7, 0, 1.15], ['storage', 20, 8.8, -5, -.4, 1.15], ['stable', 20, -7.4, 10.2, .2, 1.05], ['snob', 1, 7.4, 10.4, -.2, 1.05]]];
  const RAD = [6.2, 8.2, 10.4, 12, 13.4, 15];
  const HALF = [11, 13, 15.4, 17, 18, 19]; // halve breedte van het beeld in meters: kleinere dorpen blijven kleiner op de kaart
  function village(k, who, wall, peek) { // who: 0 verlaten, 1 van jou, 2 van een ander
    const w = wall ? wall > 14 ? 5 : wall > 6 ? 3 : wall > 3 ? 2 : 1 : 0, key = [k, who, w].join(); if (vil.has(key) || peek) return vil.get(key);
    const old = {...B3.ROOF}; if (who !== 1) for (const r in B3.ROOF) B3.ROOF[r] = who ? {main: '#b8322a', snob: '#8f2f63', storage: '#c9602f', farm: '#d8722f'}[r] || '#a8452f' : '#8d8474';
    const G = new T.Group(), r = RAD[k]; for (const [b, l, x, y, rot, s] of VIL[k]) { const m = B3.building(b, l).build(); m.position.set(x, 0, -y); m.rotation.y = rot; m.scale.setScalar(s); G.add(m); } Object.assign(B3.ROOF, old);
    const g = new Geo(); K3.seed(9); const N = 40; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI, c = [0, 0, -.02], p = q => [Math.cos(q) * r * 1.04, Math.sin(q) * r * 1.04, -.02]; g.poly([c, p(a), p(b)], C(who ? '#d9c48c' : '#b9ad7c')); }
    if (w) { const n = 10 + k * 3, ga = -PI / 2, gap = w < 3 ? 1.8 / r : 2.8 / r, at = a => [Math.cos(a) * r, Math.sin(a) * r], a0 = ga + gap, a1 = ga + 2 * PI - gap; for (let i = 0; i < n; i++) { const [x0, y0] = at(a0 + (a1 - a0) * i / n), [x1, y1] = at(a0 + (a1 - a0) * (i + 1) / n); g.push((x0 + x1) / 2, (y0 + y1) / 2, 0, Math.atan2(y1 - y0, x1 - x0)); B3.wallSeg(g, Math.hypot(x1 - x0, y1 - y0) + .1, w, i); g.pop(); if (i && i % 4 === 0) { g.push(x0, y0, 0, Math.atan2(y0, x0) + PI / 2); B3.wallTower(g, w); g.pop(); } } g.push(0, -r, 0); B3.gate(g, w); g.pop(); }
    else for (let i = 0; i < 6 + k * 2; i++) { const a = i / (6 + k * 2) * 6.28 + .4, t = g; t.push(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, 0, 0, .8); B3.TREE[i % 3 ? 'bush' : 'oak'](t); t.pop(); }
    G.add(g.build({ground: true})); const c = shot(G, 384, 384, {az: 0, pol: .86, half: HALF[k], at: [0, 1.5, 0]}); if (!c) return null;
    if (!who) { const t = c.getContext('2d'), I = t.getImageData(0, 0, 384, 384), d = I.data; for (let i = 0; i < d.length; i += 4) { const y = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; for (let j = 0; j < 3; j++) d[i + j] = (d[i + j] * .4 + y * .6) * .92; } t.putImageData(I, 0, 0); }
    vil.set(key, c); return c;
  }
  // losse dingen voor het landschap van de kaart: bomen en bergen
  function thing(k) { if (things.has(k)) return things.get(k); const f = B3.TREE[k] || (g => { const n = +k.slice(4), R = K3.R; K3.seed(40 + n); g.rock(0, 0, 0, 3.4, '#9a93bd'); }); const c = k.startsWith('peak') ? shot(peak(+k.slice(4)), 160, 160, {az: 0, pol: .95, pad: 1.02}) : shot(geo(f, 11).build(), 72, 72, {az: 0, pol: .95, pad: 1.02}); things.set(k, c); return c; }
  function peak(n) { const g = new Geo(); K3.seed(60 + n); const R = K3.R, S = [[0, 0, 3, 5.4], [2.3, -.6, 2, 3.2], [-2.2, -.4, 2.1, 3.6]].slice(0, 2 + n % 2); for (const [x, y, r, h] of S) { const N = 8, ring = z => Array.from({length: N}, (_, i) => { const a = i / N * 6.283, q = r * (1 - z) * (.85 + R() * .3); return [x + Math.cos(a) * q, y + Math.sin(a) * q, h * z + (z ? (R() - .5) * .5 : -.1)]; }), a = ring(0), b = ring(.38), c = ring(.68), top = [x + (R() - .5) * .3, y, h]; for (let i = 0; i < N; i++) { const j = (i + 1) % N, col = k => K3.jit(k, .1); g.quad(a[i], a[j], b[j], b[i], col('#8f86b8')); g.quad(b[i], b[j], c[j], c[i], col('#a79fca')); g.poly([c[i], c[j], top], col('#f6f9ff')); } } return g.build(); }
  return {get ok() { return !dead; }, img: d => dead ? '' : have(d), make, fill, village, thing, SOL};
})();

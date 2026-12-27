/* Kleine beloningen op het scherm: vliegende grondstoffen, sterretjes, tellers die soepel oplopen en het feestbordje.
   Alles is alleen beeld. Fx.calm(true) zet de beweging uit. */
'use strict';
const Fx = (() => {
  let calm = false, box = null; const layer = () => { if (!box) { box = document.createElement('div'); box.id = 'fx'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); } return box; };
  const mid = e => { if (Array.isArray(e)) return e; const r = e && e.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
  // n plaatjes vliegen in een boog van a naar b; done als het laatste er is
  function fly(a, b, html, n, done) {
    const p = mid(a), q = mid(b); if (calm || document.hidden || !p || !q) { if (done) done(); return; } let left = n;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); d.className = 'fly'; d.innerHTML = html; layer().append(d); const sx = p[0] + (Math.random() - .5) * 26, sy = p[1] + (Math.random() - .5) * 14, ex = q[0] + (Math.random() - .5) * 46, ey = q[1] + (Math.random() - .5) * 26, up = Math.min(sy, ey) - 30 - Math.random() * 60, mx = (sx + ex) / 2 + (Math.random() - .5) * 120, K = [];
      for (let k = 0; k <= 8; k++) { const u = k / 8, x = (1 - u) ** 2 * sx + 2 * u * (1 - u) * mx + u * u * ex, y = (1 - u) ** 2 * sy + 2 * u * (1 - u) * up + u * u * ey; K.push({transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${(k === 0 ? .4 : k === 8 ? .7 : 1.25 - u * .3).toFixed(2)}) rotate(${(u * 200 * (i % 2 ? 1 : -1)).toFixed(0)}deg)`, opacity: k === 0 ? 0 : 1}); }
      const A = d.animate(K, {duration: 560 + Math.random() * 160, delay: i * 55, easing: 'cubic-bezier(.4,0,.7,1)', fill: 'both'}); A.onfinish = A.oncancel = () => { d.remove(); if (!--left && done) done(); };
    }
  }
  function burst(at, cols = ['#ffd34f', '#fff', '#ff9a3c'], n = 16, big = 1) {
    const p = mid(at); if (calm || document.hidden || !p) return;
    for (let i = 0; i < n; i++) { const d = document.createElement('i'), a = i / n * 6.28 + Math.random() * .4, r = (36 + Math.random() * 54) * big; d.className = i % 3 ? 'spk' : 'spk st'; d.style.setProperty('--c', cols[i % cols.length]); layer().append(d); const x = p[0], y = p[1]; d.animate([{transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.3)`, opacity: 1}, {transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r * .8}px) translate(-50%,-50%) scale(1.1) rotate(${Math.random() * 180}deg)`, opacity: 1, offset: .55}, {transform: `translate(${x + Math.cos(a) * r * 1.15}px,${y + Math.sin(a) * r * .8 + 34}px) translate(-50%,-50%) scale(0) rotate(260deg)`, opacity: 0}], {duration: 720 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both'}).onfinish = () => d.remove(); }
  }
  const kick = (e, c = 'pop') => { if (!e || calm) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); setTimeout(() => e.classList.remove(c), 700); };
  // Tellers: roll('hout', 1234, tekst => ...) laat het getal ernaartoe lopen; bij een sprong naar een ander dorp geef je snap mee
  const R = new Map(); let raf = 0;
  function roll(k, to, put, snap) { let o = R.get(k); if (!o || snap || calm || Math.abs(to - o.v) < 1) { R.set(k, o = {v: to, to, put}); put(to); return; } o.to = to; o.put = put; put(o.v); if (!raf) { let t0 = performance.now(); const step = t => { const dt = Math.min(.1, (t - t0) / 1000); t0 = t; let on = 0; for (const q of R.values()) { if (q.v === q.to) continue; const d = q.to - q.v; q.v = Math.abs(d) < .6 ? q.to : q.v + d * Math.min(1, dt * 7); q.put(q.v); on = 1; } raf = on ? requestAnimationFrame(step) : 0; }; raf = requestAnimationFrame(step); } }
  // Bordje boven het dorp, voor één feest tegelijk
  let card = null, tm = 0; function feast(host, title, rows, ms = 4600) { if (card) card.remove(); clearTimeout(tm); if (!host) return; card = document.createElement('div'); card.className = 'feast'; card.setAttribute('role', 'status'); card.innerHTML = `<b>${title}</b><div>${rows.join('')}</div>`; card.onclick = () => card.remove(); host.append(card); tm = setTimeout(() => card.remove(), ms); }
  return {fly, burst, kick, roll, feast, calm(v) { calm = v; }};
})();

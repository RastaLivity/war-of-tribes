/* De stijl van het spel: één plek voor kleuren, licht en sfeer. kit3, build3, world3 en bake3 lezen hier hun kleuren. */
'use strict';
const LOOK = (() => {
  const L = {
    // Blauwe leisteen, warm hout en fakkels. Overdag helder en zonnig, 's nachts diepblauw met brandende ramen
    grim: {sat: .6, lum: .8, green: [88, .5, .78], pink: '#a9b36a', tint: ['#4a5674', .07], exp: 1.5, rim: .12, nt: ['#16264a', '#3d5480', '#8fb0f2', 1.45, 1.3],
      roof: {main: '#4f6684', barracks: '#6a4a3e', smith: '#4b4f55', storage: '#7a5136', garage: '#5b5344', snob: '#4f4a58', wood: '#6a5a40', stable: '#7b5a3a', farm: '#8a6a3e'}, col: {main: '#345a80', farm: '#a8853a', barracks: '#8e332a', stable: '#94663a', smith: '#59606c', storage: '#87553a', market: '#a3713a', garage: '#4f6b4a', hide: '#5f7340', snob: '#6b4a78', wood: '#56683c', iron: '#6c7884', clay: '#96593c', wall: '#8f8672'},
sky: [['#5a76a8', '#f0b48c', '#ffb984', 3.1, 1.6], ['#5c93c8', '#d3e2e6', '#ffe2b0', 3.9, 1.75], ['#4f8cc6', '#cfe0e8', '#ffe8c0', 4, 1.8], ['#5a88bc', '#f1d9b4', '#ffcf8c', 3.9, 1.65], ['#46588e', '#e89a72', '#ff9c62', 3, 1.5]], hemi: '#8d7a58', fog: [95, 330], water: ['vec3(.10,.17,.15)', 'vec3(.025,.06,.07)'], cloud: .8, mist: [46, 58, 80]}
  };
  const X = L.grim;
  const hsl = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; return [60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), d / (1 - Math.abs(2 * l - 1)), l]; };
  const rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const q = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return [f(0), f(8), f(4)]; };
  const hx = h => (h.length < 5 ? [1, 2, 3].map(i => h[i] + h[i]) : [1, 3, 5].map(i => h.slice(i, i + 2))).map(x => parseInt(x, 16) / 255), T = hx(X.tint[0]);
  const own = new Set([...Object.values(X.roof), ...Object.values(X.col)]);
  // een kleur uit de oude, felle wereld omzetten naar deze stijl (sRGB 0..1)
  function tone(r, g, b) { let [h, s, l] = hsl(r, g, b); if (h > 62 && h < 175 && s > .12) { const [t, gs, gl] = X.green; h = t + (h - 105) * .22; s *= gs; l *= gl; } else { if (h > 225 && h < 330) { h = 218; s *= .45; } s *= X.sat; l *= l > .82 ? (X.lum + 1) / 2 * .97 : X.lum; } const c = rgb(h, Math.min(1, s), l); return c.map((v, i) => v + (T[i] - v) * X.tint[1]); }
  const grade = h => { const c = hx(h); if (own.has(h)) return c; if (X.keep) { const [a, b, l] = hsl(...c); if ((a < 16 || a > 345) && b > .58 && l > .3 && l < .7) return hx(X.keep); } return tone(...c); };
  const paint = c => { const t = c.getContext('2d'), I = t.getImageData(0, 0, c.width, c.height), d = I.data, M = new Uint32Array(1 << 21); for (let i = 0; i < d.length; i += 4) { const q = (d[i] >> 1) << 14 | (d[i + 1] >> 1) << 7 | d[i + 2] >> 1; let v = M[q]; if (!v) { const [r, g, b] = css(d[i], d[i + 1], d[i + 2]); M[q] = v = 1 << 24 | r << 16 | g << 8 | b; } d[i] = v >> 16 & 255; d[i + 1] = v >> 8 & 255; d[i + 2] = v & 255; } t.putImageData(I, 0, 0); return c; };
  const css = (r, g, b) => tone(r / 255, g / 255, b / 255).map(x => Math.round(x * 255));
  return {...X, grade, tone, paint, css};
})();

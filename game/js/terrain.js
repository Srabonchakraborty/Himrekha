// Height data, the piste profile and every "how high is the ground here" question.
export const T = {};
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const smooth = ss;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// gradient noise
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(4242), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++)P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * 6.283; GX[i] = Math.cos(a) * 1.5; GY[i] = Math.sin(a) * 1.5; } }
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = i & 255, b = j & 255;
  const U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10);
  const A = P[P[a] + b], B = P[P[a + 1] + b], C = P[P[a] + b + 1], D = P[P[a + 1] + b + 1];
  const p = GX[A] * u + GY[A] * v, q = GX[B] * (u - 1) + GY[B] * v, r = GX[C] * u + GY[C] * (v - 1), t = GX[D] * (u - 1) + GY[D] * (v - 1);
  return p + (q - p) * U + (r - p) * V + (p - q - r + t) * U * V;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; while (o--) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 - 9; a *= .5; } return s; };

async function pixels(url) {
  const q = await fetch(url); if (!q.ok) throw Error(url); const b = await q.blob();
  const im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// The height map holds 16-bit heights in two colour bytes, so one wrong bit is a 14 m spike. Browsers that guard against tracking (Brave, Safari in private mode) add faint noise to pictures read back from a canvas, so this PNG is unpacked here instead
async function heights(url) {
  if (!self.DecompressionStream) return pixels(url); const q = await fetch(url); if (!q.ok) throw Error(url); const b = new Uint8Array(await q.arrayBuffer()), V = new DataView(b.buffer); let w = 0, h = 0; const parts = [];
  for (let i = 8; i < b.length;) { const n = V.getUint32(i), t = String.fromCharCode(...b.subarray(i + 4, i + 8)); if (t === 'IHDR') { w = V.getUint32(i + 8); h = V.getUint32(i + 12); if (b[i + 16] !== 8 || b[i + 17] !== 2 || b[i + 20]) return pixels(url); } if (t === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  const d = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), o = new Uint8ClampedArray(w * h * 4), W = w * 3; let P = new Uint8Array(W), C = new Uint8Array(W);
  for (let y = 0, s = 0; y < h; y++) { const f = d[s++]; for (let x = 0; x < W; x++) { const a = x > 2 ? C[x - 3] : 0, u = P[x], c = x > 2 ? P[x - 3] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = (a + u) >> 1; else if (f === 4) { const e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), G = Math.abs(e - c); p = A <= B && A <= G ? a : B <= G ? u : c; } C[x] = d[s++] + p; } for (let x = 0, i = y * w * 4; x < W; x += 3, i += 4) { o[i] = C[x]; o[i + 1] = C[x + 1]; o[i + 2] = C[x + 2]; o[i + 3] = 255; } [P, C] = [C, P]; }
  return o;
}
export async function loadTerrain(progress, dir = 'data/') { // everything is read before anything is replaced, so a failed download leaves the old mountain standing
  const js = n => fetch(dir + n).then(r => { if (!r.ok) throw Error(n); return r.json(); }), [m, c, px, li, mk] = await Promise.all([js('terrain.json'), js('course.json'), heights(dir + 'height.png'), pixels(dir + 'light.jpg'), pixels(dir + 'mask.jpg')]); progress(.35);
  T.surf ||= await pixels('data/surf.jpg'); progress(.6); T.light = li; T.mask = mk;
  Object.assign(T, { site: null }, m, { course: c, L: c.L }); c.drops ||= [[1000, 260, 1, 46], [2050, 240, -1, 42]]; KICKERS.splice(0, 99, ...(c.kick || KICK0)); ROLLERS.splice(0, 99, ...(c.roll || ROLL0)); LAKE.lvl = 0;
  const h = T.h = new Float32Array(m.n * m.n), k = (m.max - m.min) / 65535;
  for (let i = 0; i < h.length; i++)h[i] = m.min + (px[i * 4] * 256 + px[i * 4 + 1]) * k;
}
export function map(arr, ch, x, z) { // bilinear lookup in a byte map
  const n = T.n, u = clamp((x - T.x0) / T.cell, 0, n - 1.001), v = clamp((T.z0 - z) / T.cell, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * n + i) * 4 + ch, w = n * 4;
  return ((arr[o] * (1 - a) + arr[o + 4] * a) * (1 - b) + (arr[o + w] * (1 - a) + arr[o + w + 4] * a) * b) / 255;
}
export function mapHeight(x, z) { // cubic B-spline: smooth enough to stand on
  const n = T.n, u = clamp((x - T.x0) / T.cell, 1, n - 3), v = clamp((T.z0 - z) / T.cell, 1, n - 3), i = u | 0, j = v | 0, a = u - i, b = v - j, h = T.h;
  const w = t => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6];
  const A = w(a), B = w(b); let s = 0;
  for (let q = 0; q < 4; q++) { const o = (j - 1 + q) * n + i - 1; s += B[q] * (A[0] * h[o] + A[1] * h[o + 1] + A[2] * h[o + 2] + A[3] * h[o + 3]); }
  return s;
}
const cub = (a, i, f) => { const p = a[i - 1], q = a[i], r = a[i + 1], s = a[i + 2]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); };
const out = { cx: 0, y: 0, w: 0 };
export function course(s, o = out) {
  const c = T.course, u = clamp((s - c.s0) / c.ds, 1, c.cx.length - 3.01), i = u | 0, f = u - i;
  o.cx = cub(c.cx, i, f); o.y = cub(c.y, i, f); o.w = lerp(c.w[i], c.w[i + 1], f); return o;
}
export const centre = s => course(s).cx;
export function heading(s) { return Math.atan2(centre(s + 4) - centre(s - 4), 8); } // angle of the run off -z, + = towards +x

// jumps: [s of the lip, offset from centre, height, half width, ramp length]
const KICK0 = [[430, -7, 1.9, 4.2, 15], [905, 6, 2.5, 4.6, 18], [1330, -4, 2.1, 4.4, 16], [1545, 8, 1.7, 3.8, 14], [1960, -6, 2.8, 5, 19], [2330, 5, 2.2, 4.4, 16]];
const ROLL0 = [[250, 1.0, 13], [292, .9, 13], [760, 1.4, 17], [1120, 1.1, 14], [1165, 1.1, 14], [1210, 1, 14], [1840, 1.5, 18], [2190, 1.2, 15], [2235, 1.1, 14]];
export const KICKERS = [...KICK0], ROLLERS = [...ROLL0]; // refilled for each mountain
// the tarn below the finish: centre s, offset, half length, half width, water level drop
export const LAKE = { s: 2912, t: 14, a: 54, b: 74, lvl: 0 };
export const lakeK = (s, t) => { const u = (s - LAKE.s) / LAKE.a, v = (t - LAKE.t) / LAKE.b, a = Math.atan2(v, u); return Math.hypot(u, v) / (1 + .10 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)); };
export function ground(x, z) {
  const s = -z, c = course(s), t = x - c.cx, at = Math.abs(t), d = Math.max(at - c.w, 0), w = c.w, cy = c.y;
  const on = ss(-160, -70, s) * (1 - ss(2990, 3030, s));
  const k = (1 - ss(45, 120, at)) * on; let h = 0;
  if (k < 1) h = mapHeight(x, z) * (1 - k);
  if (k > 0) {
    let y = cy + d * .16 * (1 - Math.exp(-d / 30)); for (const q of T.course.drops) { const e = (s - q[0]) / q[1]; if (e > -3 && e < 3) y -= Math.exp(-e * e) * ss(24, 160, t * q[2]) * q[3]; } h += k * y;
  }
  const e = (at - w - 2.6) / 1.9; if (e < 4 && e > -4) h += .85 * Math.exp(-e * e) * ss(24, 60, s) * (1 - ss(2600, 2680, s));
  const off = ss(1.5, 16, d), fade = 1 - ss(300, 390, at);
  if (off > 0) h += off * fade * (noise(x / 23, z / 23) * 1.7 + noise(x / 9 + 5, z / 9) * .55 + noise(x / 3.7, z / 3.7 + 8) * .13);
  if (off < 1) h += (1 - off) * (noise(x / 31, z / 24) * .34 + noise(x / 8, z / 6 + 3) * .045) * ss(20, 70, s);
  if (s > 2840 && s < 2985 && at < 120) { const q = lakeK(s, t); if (q < 1.5) { const L = LAKE.lvl ||= course(LAKE.s).y - .9; const bed = L - 3.2 * Math.pow(Math.max(0, 1 - q), .8) + noise(x / 5, z / 5) * .3 * (1 - ss(.8, 1.05, q)); h = lerp(bed, h, ss(.92, 1.5, q)); if (q < 1) h = Math.min(h, L - .02 - .25 * (1 - q)); course(s); } }
  if (at < w + 6) {
    const ew = 1 - ss(w - 3, w + 5, at);
    for (const r of ROLLERS) { const q = (s - r[0]) / r[2]; if (q > -2.6 && q < 2.6) h += ew * r[1] * Math.exp(-q * q * 2.2); }
    for (const q of KICKERS) { const u = (s - (q[0] - q[4])) / q[4]; if (u > 0 && u < 1.08) { const l = 1 - ss(q[3] - .9, q[3] + .5, Math.abs(t - q[1])); if (l > 0) h += l * q[2] * (u < 1 ? u * u * (1.35 - .35 * u) : Math.max(0, 1 - (u - 1) / .08)); } }
  }
  return h;
}
export function normal(x, z, o, e = .6) { const a = ground(x - e, z), b = ground(x + e, z), c = ground(x, z - e), d = ground(x, z + e); return o.set(a - b, 2 * e, c - d).normalize(); }

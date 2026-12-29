// The skier: sculpted from distance fields, skinned, posed with IK, dressed by shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { std, U } from './world.js';
import { rng, clamp, lerp, smooth, noise } from './terrain.js';
import { makeHead } from './head.js';
import { packGeo, bindingGeo, propMat } from './detail.js';
import { makeRide } from './rides.js';
const V3 = THREE.Vector3, v3 = (x, y, z) => new V3(x, y, z), Qn = THREE.Quaternion;

// ---- distance field helpers
const len = Math.hypot, mx = Math.max, mn = Math.min;
export const smin = (a, b, k) => { const h = mx(k - Math.abs(a - b), 0) / k; return mn(a, b) - h * h * k * .25; };
export const smaxf = (a, b, k) => -smin(-a, -b, k);
export function cone(p, a, b, r1, r2) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(px - bx * h, py - by * h, pz - bz * h) - lerp(r1, r2, h); }
export function ell(p, c, r) { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; const k0 = len(x, y, z), k1 = len(x / r[0], y / r[1], z / r[2]); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -mn(r[0], r[1], r[2]); }
export function rbox(p, c, h, r) { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return len(mx(x, 0), mx(y, 0), mx(z, 0)) + mn(mx(x, y, z), 0) - r; }
export function surfaceNets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, D = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], p = [0, 0, 0];
  for (let k = 0, o = 0; k < nz; k++)for (let j = 0; j < ny; j++)for (let i = 0; i < nx; i++, o++) { p[0] = lo[0] + i * h; p[1] = lo[1] + j * h; p[2] = lo[2] + k * h; D[o] = f(p); }
  const sx = 1, sy = nx, sz = nx * ny, c = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++)for (let j = 0; j < ny - 1; j++)for (let i = 0; i < nx - 1; i++) { const o = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++)if (D[o + c[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) { const da = D[o + c[a]], db = D[o + c[b]]; if ((da < 0) === (db < 0)) continue; const t = da / (da - db); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2 & 1, b >> 2 & 1, t); n++; } id[o] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h); }
  for (let k = 1; k < nz - 1; k++)for (let j = 1; j < ny - 1; j++)for (let i = 1; i < nx - 1; i++) { const o = i + j * sy + k * sz, d = D[o] < 0; const q = (a, b, cc, e, flip) => flip ? I.push(a, cc, b, a, e, cc) : I.push(a, b, cc, a, cc, e); if (d !== (D[o + 1] < 0)) q(id[o], id[o - sy], id[o - sy - sz], id[o - sz], !d); if (d !== (D[o + sy] < 0)) q(id[o], id[o - sz], id[o - sz - 1], id[o - 1], !d); if (d !== (D[o + sz] < 0)) q(id[o], id[o - 1], id[o - 1 - sy], id[o - sy], !d); }
  // two projection steps onto the surface, then gradient normals
  const N = new Float32Array(P.length), O = new Float32Array(P.length / 3), e = h * .35; for (let i = 0; i < P.length; i += 3) { const a = [P[i], P[i + 1], P[i + 2]]; let g; for (let s = 0; s < 2; s++) { const d = f(a); g = [0, 1, 2].map(q => { const w = a[q]; a[q] = w + e; const u = f(a); a[q] = w - e; const v = f(a); a[q] = w; return u - v; }); const l = len(...g) || 1; g = g.map(x => x / l); if (s === 0) for (let q = 0; q < 3; q++)a[q] -= g[q] * clamp(d, -h, h) * .9; } let ao = 1; for (const q of [2.2, 5, 9]) { const D2 = h * q, k = f([a[0] + g[0] * D2, a[1] + g[1] * D2, a[2] + g[2] * D2]) / D2; ao = Math.min(ao, .25 + .75 * clamp(k * 1.15, 0, 1)); } O[i / 3] = ao; P[i] = a[0]; P[i + 1] = a[1]; P[i + 2] = a[2]; N[i] = g[0]; N[i + 1] = g[1]; N[i + 2] = g[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aO', new THREE.BufferAttribute(O, 1)); g.setIndex(I); return g;
}

// ---- skeleton, rest pose (character faces +z)
export const J = {};
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'], PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
{
  const S = (n, x, y, z) => { J[n + 'L'] = v3(x, y, z); J[n + 'R'] = v3(-x, y, z); };
  J.hips = v3(0, .96, 0); J.spine = v3(0, 1.08, 0); J.chest = v3(0, 1.25, 0); J.neck = v3(0, 1.475, -.012); J.head = v3(0, 1.56, 0);
  S('ua', .172, 1.408, -.012); S('fa', .172 + .285 * Math.sin(.52), 1.408 - .285 * Math.cos(.52), -.014); S('ha', J.faL.x + .25 * Math.sin(.44), J.faL.y - .25 * Math.cos(.44), .012); S('th', .088, .93, 0); S('sh', .104, .515, .014); S('ft', .112, .105, -.012);
}
const LU = J.uaL.distanceTo(J.faL), LF = J.faL.distanceTo(J.haL), LT = J.thL.distanceTo(J.shL), LS = J.shL.distanceTo(J.ftL);
const A = v => [v.x, v.y, v.z];
const fold = (p, fx, fy, a) => (noise(p[0] * fx + p[2] * fx * .8 + 3, p[1] * fy + p[2] * 5) + .5 * noise(p[0] * fx * 2.1, p[1] * fy * 2.2 + p[2] * 9)) * a;

function garments(o) { // o: bulk, long, robe
  const g = [], bk = o.bulk, sL = A(J.uaL), eL = A(J.faL), wL = A(J.haL);
  const jacket = p0 => {
    const p = [Math.abs(p0[0]), p0[1], p0[2]]; let d = ell(p, [0, 1.275, .004], [.172 + bk * .5, .205, .122 + bk]);
    d = smin(d, cone([p[0], p[1], p[2] * 1.22], [.035, 1.13, 0], [.045, .99, 0], .112 + bk, .118 + bk), .09);
    d = smin(d, cone([p[0], p[1], p[2] * (o.robe ? 1.0 : 1.03)], [.05, 1.0, -.006], [o.robe ? .075 : .06, o.long - .03, -.006], .126 + bk, o.robe ? .178 : .146 + bk), .06);
    d = smin(d, cone(p, [.05, 1.425, -.014], [.16, 1.412, -.014], .062, .064 + bk * .6), .06);
    d = smin(d, cone(p, sL, eL, .066 + bk * .7, .054 + bk * .6), .035); let a = cone(p, eL, wL, .054 + bk * .6, (o.robe ? .056 : .040) + bk * .45); d = smin(d, a, .02);
    const el = Math.exp(-((p[0] - eL[0]) ** 2 + (p[1] - eL[1]) ** 2) * 160), ws = Math.exp(-(((p[1] - 1.05) / .07) ** 2)) * (p[0] < .19 ? 1 : 0), ar = p[0] > .2 ? .5 : 0;
    d += fold(p0, 9, 24, .0042) * (.45 + el * 1.5 + ws * 1.1 + ar) + fold([p0[0] + 5, p0[1], p0[2]], 26, 8, .0016);
    if (o.puff) { const t = p[0] > .215 ? ((p[0] - .17) * .5 + (1.41 - p[1]) * .866) : 1.45 - p[1]; d += .0085 * Math.pow(Math.abs(Math.cos(t * Math.PI / .062)), 10) - .003; }
    if (!o.robe) { const hd = ell(p, [0, 1.462, -.118], [.108, .062, .066]); d = smin(d, smaxf(hd, -ell(p, [0, 1.520, -.108], [.074, .060, .044]), .014), .024); if (p0[2] > .02) { const R = (x, y, w, h, s) => smooth(s, 0, Math.max(Math.abs(p[0] - x) - w, Math.abs(p[1] - y) - h)); d -= .0045 * R(0, 1.2, .017, .30, .007) + .0050 * R(.088, 1.318, .040, .012, .008) + .0035 * R(.092, 1.262, .036, .040, .010) + .0050 * R(.105, 1.028, .044, .013, .008); } if (p[0] > .30) { const v = (p[0] - wL[0]) * .426 - (p[1] - wL[1]) * .905; d -= .0045 * smooth(.012, 0, Math.abs(v + .055) - .012); } }
    // collar
    const cr = len(p[0], (p[2] + .008) * .96), cy = p[1]; const col = mx(Math.abs(cr - .079 - (cy - 1.47) * .10) - .010, Math.abs(cy - (o.robe ? 1.468 : 1.487)) - (o.robe ? .03 : .045)); d = smin(d, col - .003, .022);
    d = mx(d, -(mx(cr - .064, 1.44 - cy))); d = smaxf(d, o.long - .012 - p[1] + (o.robe ? .012 * Math.sin(p0[0] * 40) : 0), .012); // open neck, cut hem
    if (p[0] > .26) d = smaxf(d, ((p[0] - wL[0]) * .426 - (p[1] - wL[1]) * .905) + .012, .008); return d;
  };
  g.push([jacket, [-.56, o.long - .05, -.2], [.56, 1.57, .2], .0125, 0]);
  const pants = p0 => {
    const p = [Math.abs(p0[0]), p0[1], p0[2]]; let d = ell(p, [0, .925, -.008], [.142 + bk * .3, .11, .106 + bk * .3]); d = smin(d, cone(p, [.082, .9, -.002], A(J.shL), .088 + bk * .4, .064 + bk * .3), .035); d = smin(d, cone(p, A(J.shL), [.114, .20, -.006], .064 + bk * .3, .096 + bk * .3), .03);
    if (p0[2] > -.01) d -= .0050 * smooth(.012, 0, Math.max(Math.abs(p[1] - .505) - .078, Math.abs(p[0] - .104) - .048)); d -= .0060 * smooth(.010, 0, Math.max(Math.abs(p[1] - .74) - .060, Math.abs(p0[2] + .012) - .048)) * (p[0] > .12 ? 1 : 0); d -= .0055 * smooth(.010, 0, Math.abs(p[1] - 1.045) - .016); const kn = Math.exp(-(((p[1] - .515) / .08) ** 2)), lo = Math.exp(-(((p[1] - .28) / .07) ** 2)); d += fold(p0, 8, 22, .0045) * (.35 + kn * 1.2 + lo * 1.4) + fold([p0[0] + 9, p0[1], p0[2]], 24, 7, .0016); d = smaxf(d, .185 - p[1], .012); return d;
  }; g.push([pants, [-.27, .16, -.2], [.27, 1.09, .19], .0128, 1]);
  const boot = p0 => { const p = [Math.abs(p0[0]) - .112, p0[1], p0[2] + .012]; let d = cone(p, [0, .32, .004], [0, .13, 0], .058, .056); d = smin(d, rbox(p, [0, .062, .058], [.050, .056, .150], .042), .045); d = mx(d, p[1] - .335); d = mn(d, rbox(p, [0, .017, .058], [.047, .017, .158], .012)); // sole
    for (const [y, z, w] of [[.098, .115, .054], [.128, .062, .057], [.20, .052, .058]]) d = mn(d, rbox(p, [.028, y, z], [w - .022, .0085, .017], .005)); d += .0025 * smooth(.004, 0, Math.abs(p[1] - .15 - p[2] * .25)); return d; };
  g.push([boot, [-.21, -.01, -.13], [.21, .36, .24], .0095, 3]);
  // fists: local frame, forearm along -y, knuckles forward, pole through x... rotated into the rest arm
  const q = new Qn().setFromUnitVectors(v3(0, -1, 0), v3(J.haL.x - J.faL.x, J.haL.y - J.faL.y, J.haL.z - J.faL.z).normalize()).invert(), t = v3(0, 0, 0);
  const glove = p0 => { t.set(Math.abs(p0[0]) - J.haL.x, p0[1] - J.haL.y, p0[2] - J.haL.z).applyQuaternion(q); const p = [t.x, t.y, t.z]; let d = cone(p, [0, .045, 0], [0, .0, 0], .047, .041); d = smin(d, cone(p, [0, -.01, 0], [0, -.045, .006], .036, .041), .02); d = smaxf(d, -(p[1] + .0) * 0 + p[1] - .052, .008); for (let i = 0; i < 4; i++) { const x = -.030 + i * .020; let f = cone(p, [x, -.052, -.012], [x, -.092, .004], .0128, .0125); f = mn(f, cone(p, [x, -.092, .004], [x, -.094, .030], .0125, .0118)); f = mn(f, cone(p, [x, -.094, .030], [x, -.066, .040], .0118, .0108)); d = smin(d, f, .008); } let th = cone(p, [-.034, -.03, .012], [-.042, -.062, .034], .015, .0135); th = mn(th, cone(p, [-.042, -.062, .034], [-.018, -.080, .048], .0135, .012)); return smin(d, th, .012); };
  g.push([glove, [-.56, .82, -.07], [.56, 1.04, .09], .0068, 2]); return g;
}
// weights: distance to bone segments, restricted to sensible neighbours
const SEG = { hips: [v3(0, .90, 0), v3(0, 1.02, 0)], spine: [v3(0, 1.05, 0), v3(0, 1.18, 0)], chest: [v3(0, 1.24, 0), v3(0, 1.42, 0)], neck: [v3(0, 1.47, -.01), v3(0, 1.54, 0)] };
for (const s of 'LR') { SEG['ua' + s] = [J['ua' + s], J['fa' + s]]; SEG['fa' + s] = [J['fa' + s], J['ha' + s]]; SEG['ha' + s] = [J['ha' + s], J['ha' + s].clone().lerp(J['fa' + s], -.4)]; SEG['th' + s] = [J['th' + s], J['sh' + s]]; SEG['sh' + s] = [J['sh' + s], J['ft' + s]]; SEG['ft' + s] = [J['ft' + s], v3(J['ft' + s].x, .05, .1)]; }
const segD = (p, s) => { const [a, b] = SEG[s], ab = b.clone().sub(a), h = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); return p.distanceTo(ab.multiplyScalar(h).add(a)); };
function skin(g, part) {
  const P = g.attributes.position, n = P.count, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), p = new V3; const allow = part === 0 ? s => ['hips', 'spine', 'chest', 'neck', 'ua' + s, 'fa' + s, 'th' + s] : part === 1 ? s => ['hips', 'spine', 'th' + s, 'sh' + s] : null;
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i); const s = p.x >= 0 ? 'L' : 'R'; let w;
    if (part === 3) w = [['ft' + s, 1]]; else if (part === 2) w = [['ha' + s, 1]]; else {
      w = allow(s).map(b => { let d = segD(p, b), r = b[0] === 'u' || b[0] === 'f' ? .062 : b[0] === 't' ? .08 : b[0] === 's' && b[1] === 'h' ? .07 : .13; if ((b === 'ua' + s) && Math.abs(p.x) < .2) d += (.2 - Math.abs(p.x)) * 1.1; if (b === 'chest' && Math.abs(p.x) > .17) d += (Math.abs(p.x) - .17) * 2.4; if (b === 'fa' + s && Math.abs(p.x) < .25) d += .3; if (part === 0 && b[0] === 't') { d = p.y < 1.0 ? d * 1.35 : 9; } return [b, Math.pow(1 / (d / r + .12), part === 1 ? 7 : 6)]; });
      if (part === 1) { // clean hip and knee blends
        const y = p.y, h = smooth(.98, .80, y), k = smooth(.60, .43, y); w = [['hips', 1 - h], ['th' + s, h * (1 - k)], ['sh' + s, h * k]]; if (Math.abs(p.x) < .03) { const o = s === 'L' ? 'R' : 'L', f = .5 * (1 - Math.abs(p.x) / .03); w = [...w.map(([b, q]) => [b, q * (1 - f)]), ['th' + o, h * (1 - k) * f]]; } }
    }
    w.sort((a, b) => b[1] - a[1]); w = w.slice(0, 4); const t = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, q], k) => { SI[i * 4 + k] = BONES.indexOf(b); SW[i * 4 + k] = q / t; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('aR', P.clone()); return g;
}
const cache = {};
export function bodyGeo(o) { const k = JSON.stringify(o); if (cache[k]) return cache[k]; return cache[k] = mergeGeometries(garments(o).map(([f, lo, hi, h, part]) => skin(surfaceNets(f, lo, hi, h * (o.lod || 1)), part))); }

export const SUITS = {
  crimson: { sc: '#ece3cf', name: 'Crimson Line', st: 0, c: ['#c3261a', '#f3f1ec', '#1a2126'], p: '#1b2227', g: '#17191c', b: ['#e9e7e2', '#c3261a'], price: 0, bulk: 0 },
  glacier: { sc: '#e39a1e', name: 'Glacier Shell', st: 1, c: ['#0f6e80', '#e6eef0', '#f0a21c'], p: '#20343c', g: '#20262a', b: ['#20343c', '#0f6e80'], price: 0, bulk: .006 },
  wanderer: { sc: '#a8371f', name: 'Snowline Wanderer', st: 5, c: ['#2b3a44', '#ece4d2', '#a8371f'], p: '#22262a', g: '#4a3323', b: ['#3b2a1f', '#8a6a42'], price: 900, bulk: .004, robe: 1, cape: '#8f2f1c' },
  kantha: { sc: '#c8402a', name: 'Kantha Stitch', st: 2, c: ['#22305e', '#f1ead9', '#c8402a'], p: '#e8dfcb', g: '#5a2a1e', b: ['#22305e', '#c8402a'], price: 1200, bulk: .004 },
  saffron: { sc: '#f0e6d2', name: 'Saffron Down', st: 3, c: ['#d98a14', '#d98a14', '#33231a'], p: '#33302c', g: '#33231a', b: ['#2b2825', '#d98a14'], price: 700, bulk: .02, puff: 1 },
  nightowl: { sc: '#7fd8c4', name: 'Night Owl', st: 4, c: ['#15191d', '#2a3036', '#9fe8d4'], p: '#121518', g: '#0e1012', b: ['#121518', '#9fe8d4'], price: 1500, bulk: .003 },
  jade: { sc: '#c79a4b', name: 'Jade Envoy', st: 5, c: ['#e9e6dc', '#2f6d5c', '#c79a4b'], p: '#dcd8cc', g: '#d8d0bd', b: ['#e9e6dc', '#2f6d5c'], price: 2200, bulk: .004, robe: 1, cape: '#2f6d5c' },
};
const CLOTH_F = {
  vpars: 'attribute float aPart;attribute float aO;attribute vec3 aR;varying vec3 vR;varying float vP;varying float vO;', vert: 'vR=aR;vP=aPart;vO=aO;',
  pars: `varying vec3 vR;varying float vP;varying float vO;uniform vec3 uA,uB,uC,uPc,uGc,uB1,uB2;uniform float uSt;float gH,gRgh,gGlow;
float ln(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d),1e-5)*1.5,abs(d));}`,
  color: `{vec3 p=vR;float ax=abs(p.x);gH=0.;gRgh=.72;gGlow=0.;vec3 c;
 float arm=step(.213,ax)*step(1.188-(ax-.172)*1.9,p.y);float al=(ax-.172)*.5+(1.408-p.y)*.866;float cr=(ax-.172)*.866-(1.408-p.y)*.5;float fr=step(0.,p.z);
 float weave=texture2D(uNoise,p.xy*vec2(9.,9.)+p.z*4.).a-.5;vec2 fq=arm>.5?vec2(cr+p.z*.9,al):vec2(p.x+p.z*.85*sign(p.x+.0001),p.y);float nd=1.-smoothstep(3.5,11.,length(vViewPosition)),fz=.5;if(nd>0.){float wv=tx(fq/.075,9.).z-.5;fz=tx(fq/.46+(vP>.5?.37:0.),8.).z;gH+=(wv*.00042+(fz-.5)*(vP<1.5?.0085:.002))*nd;}else gH+=weave*.0008;
 if(vP<.5){
  float yk=p.y-(1.335+.05*cos(ax*9.));
  if(uSt<.5){c=uA;float d=p.y+p.x*.55-1.20;float s=step(abs(d),.034)*(1.-arm);c=mix(c,uB,s);c=mix(c,uC,step(abs(d+.052),.009)*(1.-arm));c=mix(c,uB,arm*step(abs(cr+.012),.011));c=mix(c,uC,step(p.y,.90));c=mix(c,uC,step(1.462,p.y)*(1.-arm));gRgh=.52;}
  else if(uSt<1.5){c=mix(uA,uB,step(0.,yk)*(1.-arm)+arm*step(al,.12));c=mix(c,uC,ln(yk,.0035)*(1.-arm));c=mix(c,uC,arm*ln(al-.12,.0035));gH-=.0016*(ln(yk,.002)*(1.-arm)+arm*ln(al-.12,.002));gRgh=.62;}
  else if(uSt<2.5){c=uA;vec2 q=arm>.5?vec2(cr*1.,al):vec2(p.x,p.y);float w=q.y*52.+sin(q.x*40.)*1.0;float row=abs(fract(w)-.5);float dash=smoothstep(.12,.2,abs(fract(q.x*40.+floor(w)*.5)-.5));float st=(1.-smoothstep(.10,.17,row))*dash;c=mix(c,uB,st*.75);gH+=st*.0010-.0010*(1.-row*2.);
   float bd=arm>.5?abs(al-.44)-.032:min(abs(p.y-.915)-.04,abs(p.y-1.335)-.022);float inb=step(bd,0.);vec2 m=vec2(arm>.5?cr:p.x,arm>.5?al-.44:(p.y<1.1?p.y-.915:p.y-1.335));vec2 g=vec2(fract(m.x*17.)-.5,m.y*17.);float fl=length(g)-.20-.11*cos(atan(g.y,g.x)*6.);c=mix(c,uC,inb);c=mix(c,uB,inb*(1.-smoothstep(0.,.05,fl)));c=mix(c,vec3(.95,.72,.28),inb*(1.-smoothstep(0.,.05,length(g)-.09)));c=mix(c,uB,ln(bd,.0028));gRgh=.86;}
  else if(uSt<3.5){c=mix(uA,uC,step(p.y,.875)*(1.-arm));c=mix(c,uC,step(1.50,p.y)*(1.-arm));float t=arm>.5?al:1.45-p.y;float sm=pow(abs(cos(t*3.14159/.062)),24.);c*=1.-sm*.35;gH+=(texture2D(uNoise,p.xy*3.+p.z).r-.5)*.006;gRgh=.38;}
  else if(uSt<4.5){c=mix(uA,uB,step(0.,yk)*.6);vec2 q=(arm>.5?vec2(cr,al):p.xy)*24.;q.x+=mod(floor(q.y),2.)*.5;vec2 f=abs(fract(q)-.5);float hx=max(f.x,f.y);float k=smoothstep(.44,.47,hx)*step(texture2D(uNoise,floor(q)*.031).b,.42);c=mix(c,uC*.4,k*.6);gGlow=k*.9;float bnd=arm>.5?ln(al-.2,.008):ln(p.y-1.19,.008);c=mix(c,uC,bnd);gGlow+=bnd*1.2;gRgh=.45;}
  else{c=uA;float dg=p.x*.92+(p.y-1.44)*.62;float lap=dg+.02;float v=fr*(1.-arm)*step(1.075,p.y);float mir=-p.x*.92+(p.y-1.44)*.62;c=mix(c,uB,v*step(abs(lap),.020));c=mix(c,uB,v*step(abs(mir+.02),.020)*step(0.,p.x));c=mix(c,uC,v*(ln(abs(lap)-.020,.0022)));gH-=v*ln(lap+.02,.003)*.003;
   float sash=step(abs(p.y-1.052),.036)*(1.-arm);c=mix(c,uC*(.75+.35*smoothstep(-.3,.3,sin(p.y*420.+sin(p.x*20.)*2.))),sash);gH+=sash*.004;gH-=.003*ln(abs(p.y-1.052)-.036,.003)*(1.-arm);c=mix(c,uC,sash*0.);
   float hem=(1.-arm)*step(p.y,.775+0.);c=mix(c,uB,hem);c=mix(c,uC,(1.-arm)*ln(p.y-.777,.003));c=mix(c,uB,arm*step(.445,al));c=mix(c,uC,arm*ln(al-.445,.003));
   vec2 q=(arm>.5?vec2(cr,al):p.xy)*13.;vec2 g=fract(q+vec2(mod(floor(q.y),2.)*.5,0.))-.5;float md=abs(length(g)-.24-.05*cos(atan(g.y,g.x)*8.))-.012;c*=1.+.17*(1.-smoothstep(0.,.03,md));gRgh=.80;}
  if(uSt<4.5){float z=fr*(1.-arm);c=mix(c,uC*.8,z*step(ax,.0065));gH-=z*ln(ax-.0075,.0015)*.0022;c=mix(c,vec3(.55),z*step(ax,.0028)*step(.5,fract(p.y*170.)));float pk=z*step(abs(p.y-1.03),.055)*ln(ax-.095-(1.03-p.y)*.25,.0022);c=mix(c,c*.35,pk);gH-=pk*.002;}
  c=mix(c,uC*.9,arm*step(.478,al)*step(uSt,4.5));}
 else if(vP<1.5){c=uPc;float sd=ln(p.z+.004,.0025)*step(.1,ax);c=mix(c,uA,step(abs(p.z+.004),.012)*step(.12,ax)*step(uSt,2.5)*step(uSt,1.5));gH-=sd*.0012;float kn=step(abs(p.y-.515),.085)*fr;c*=1.-kn*.18;gH-=ln(abs(p.y-.515)-.085,.002)*fr*.0016;c*=1.-.25*step(p.y,.30);gRgh=.74;}
 else if(vP<2.5){c=uGc;float cu=step(.985,p.y);c=mix(c,uA*.9,cu*step(uSt,4.5));gRgh=.55;gH+=weave*.0012;}
 else{c=uB1;c=mix(c,uB2,step(abs(p.y-.15-p.z*.25),.006)+step(p.y,.036)*0.);c=mix(c,vec3(.08),step(p.y,.034));float bk=0.;bk+=step(abs(p.y-.098),.0085)+step(abs(p.y-.128),.0085)+step(abs(p.y-.20),.0085);c=mix(c,vec3(.62,.64,.66),clamp(bk,0.,1.)*fr*step(.115,ax));gRgh=.28;}
 c*=mix(1.,.80+.40*fz,nd);
 {float sd=tx(fq/.34,0.).z*.62+texture2D(uNoise,fq*3.1).r*.5;float hi=vP>2.5?.27:vP>.5&&vP<1.5?smoothstep(.62,.18,p.y)*.46:0.;float k=smoothstep(.86,1.0,sd+hi);c=mix(c,vec3(.86,.89,.93),k*.9);gRgh=mix(gRgh,.85,k);gH+=k*.0022*nd;}
 gAo=vO*mix(1.,.72,smoothstep(1.25,.3,p.y));diffuseColor.rgb=c*mix(.62,1.,vO);}`,
  normal: '{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec2 dh=vec2(dFdx(gH),dFdy(gH));vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);float fd=1.-smoothstep(3.,9.,length(vViewPosition));normal=normalize(abs(dt)*normal-gr*fd);}',
  rough: 'roughnessFactor=gRgh;', emis: 'totalEmissiveRadiance+=uC*gGlow*(.12+uFlood*1.1);{float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*rim*.18*uHor;}', key: 'cloth'
};
const col = h => new THREE.Color(h);
export function suitMaterial() { const u = {}; for (const k of ['uA', 'uB', 'uC', 'uPc', 'uGc', 'uB1', 'uB2']) u[k] = { value: new THREE.Color }; u.uSt = { value: 0 }; const m = std({ color: 0xffffff, roughness: .7 }, { ...CLOTH_F, uniforms: u }); m.userData.u = u; return m; }
function dress(m, s) { const u = m.userData.u;['uA', 'uB', 'uC'].forEach((k, i) => u[k].value.set(s.c[i])); u.uPc.value.set(s.p); u.uGc.value.set(s.g); u.uB1.value.set(s.b[0]); u.uB2.value.set(s.b[1]); u.uSt.value = s.st; }

// ---- skis and poles
export const SKIS = {
  arrow: { name: 'Red Arrow', c: ['#c3261a', '#f5f3ee', '#14181b'], k: 0, price: 0 }, tide: { name: 'Meghna Tide', c: ['#0d5a78', '#bfe3ea', '#f3f1ea'], k: 1, price: 400 }, alpona: { name: 'Alpona', c: ['#8f1d14', '#fff6e6', '#f0b13a'], k: 2, price: 800 }, birch: { name: 'Bare Birch', c: ['#b98a56', '#e9d2ab', '#2a1c12'], k: 3, price: 600 }, aurora: { name: 'Aurora', c: ['#101a2c', '#4fe0a6', '#8b5fd6'], k: 4, price: 1600 },
};
function skiTexture(s) {
  const W = 128, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), [a, b, d] = s.c; g.fillStyle = a; g.fillRect(0, 0, W, H); const r = rng(8);
  if (s.k === 0) { g.fillStyle = b; g.beginPath(); g.moveTo(0, 330); g.lineTo(128, 210); g.lineTo(128, 300); g.lineTo(0, 420); g.fill(); g.fillStyle = d; g.fillRect(0, 440, 128, 200); g.fillStyle = b; g.beginPath(); g.moveTo(0, 760); g.lineTo(128, 640); g.lineTo(128, 690); g.lineTo(0, 810); g.fill(); }
  if (s.k === 1) for (let i = 0; i < 46; i++) { g.strokeStyle = i % 3 ? b : d; g.globalAlpha = .75; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= 128; x += 6)g.lineTo(x, i * 23 + Math.sin(x * .06 + i * .6) * 12); g.stroke(); }
  if (s.k === 2) { g.strokeStyle = b; g.lineWidth = 4; for (let y = 60; y < 1000; y += 118) { for (let k = 0; k < 12; k++) { const t = k / 12 * 6.283; g.beginPath(); g.ellipse(64 + Math.cos(t) * 25, y + Math.sin(t) * 25, 15, 6, t, 0, 7); g.stroke(); } g.fillStyle = d; g.beginPath(); g.arc(64, y, 9, 0, 7); g.fill(); g.beginPath(); g.moveTo(4, y + 59); g.quadraticCurveTo(34, y + 34, 64, y + 59); g.quadraticCurveTo(94, y + 84, 124, y + 59); g.stroke(); } }
  if (s.k === 3) { for (let i = 0; i < 90; i++) { g.strokeStyle = r() < .5 ? b : d; g.globalAlpha = .10 + r() * .22; g.lineWidth = 1 + r() * 2.5; const x = r() * 128; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14 * r(), 340, x - 14 * r(), 680, x + 8, 1024); g.stroke(); } }
  if (s.k === 4) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, d); q.addColorStop(.35, a); q.addColorStop(.6, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { g.fillStyle = '#fff'; g.globalAlpha = r(); g.fillRect(r() * 128, r() * H, 2, 2); } }
  g.globalAlpha = 1; g.fillStyle = s.k === 3 ? d : b; g.save(); g.translate(64, 150); g.rotate(-Math.PI / 2); g.font = '700 58px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HIMREKHA', 0, 2); g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let skiG; function skiGeo() {
  if (skiG) return skiG; const n = 48, L = 1.72, P = [], Q = [], I = [], ROW = 4; for (let i = 0; i <= n; i++) { const f = i / n, z = (f - .44) * L, tipk = smooth(.86, 1, f), tail = smooth(.05, 0, f); let w = lerp(.034, .0505, Math.pow(Math.abs(f - .46) / .5, 1.7)); w *= Math.sqrt(Math.max(1 - Math.pow(mx(0, (f - .93) / .07), 2), .02)); w *= 1 - .25 * smooth(.02, 0, f); const y = .105 * tipk * tipk + .018 * tail + .006, th = lerp(.016, .006, Math.abs(f - .45) * 2); for (const [sx, up] of [[-1, 0], [-1, 1], [1, 1], [1, 0]]) { P.push(sx * w * (up ? .88 : 1), y + up * th, z); Q.push(sx * .5 + .5, f); } }
  for (let i = 0; i < n; i++)for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; I.push(a, b, a + 4, b, b + 4, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return skiG = q;
}
export function makeSki(s, mats) { const g = new THREE.Group, m = new THREE.Mesh(skiGeo(), mats.ski), b = new THREE.Mesh(bindingGeo(), propMat()); m.castShadow = b.castShadow = true; g.add(m, b); return g; }
let poleG; function poleGeo() { if (poleG) return poleG; const c = (a, b, h, y) => new THREE.CylinderGeometry(a, b, h, 10).translate(0, y, 0); return poleG = [mergeGeometries([c(.0085, .006, 1.08, -.56)]), mergeGeometries([c(.017, .015, .13, 0), c(.021, .018, .018, .068), new THREE.CylinderGeometry(.036, .012, .016, 14).translate(0, -1.03, 0), new THREE.TorusGeometry(.036, .004, 6, 14).rotateX(1.57).translate(0, -1.02, 0)])]; }

// ---- cloth sheet for scarves and capes (verlet, pinned along the top)
export class Sheet {
  constructor(w, h, gap, drop, color, o = {}) {
    this.w = w; this.h = h; this.gap = gap; this.drop = drop; const n = w * h; this.p = [...Array(n)].map(() => new V3); this.q = this.p.map(() => new V3); this.init = 0; this.flare = o.flare || 0; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const uv = [], I = []; for (let j = 0; j < h; j++)for (let i = 0; i < w; i++)uv.push(i / (w - 1), j / (h - 1)); for (let j = 0; j < h - 1; j++)for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
    this.mat = std({ color, side: THREE.DoubleSide, roughness: .85 }, { key: 'sheet', pars: 'varying vec2 vUv2;', color: o.trim ? '{float b=min(min(vUv2.x,1.-vUv2.x)*' + (w - 1) + '.*' + gap.toFixed(3) + ',(1.-vUv2.y)*' + (h - 1) + '.*' + drop.toFixed(3) + ');diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.62,.32),step(abs(b-.022),.006));vec2 g=fract(vUv2*vec2(7.,9.))-.5;float md=abs(length(g)-.26-.06*cos(atan(g.y,g.x)*8.))-.014;diffuseColor.rgb*=1.+.22*(1.-smoothstep(0.,.03,md));}' : '{float s=step(.84,vUv2.y)*step(.5,fract(vUv2.y*34.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.86,.78),s);}', emis: '{float t=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*t*.10*gSun;}', vpars: 'varying vec2 vUv2;', vert: 'vUv2=uv;' }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true;
  }
  step(dt, pins, wind, balls, t, down) { // pins: w world points
    const { p, q, w, h, gap, drop } = this, n = p.length; if (!this.init || p[0].distanceTo(pins[0]) > 4) { this.init = 1; for (let j = 0; j < h; j++)for (let i = 0; i < w; i++) { const k = j * w + i; p[k].copy(pins[i]); p[k].y -= j * drop; p[k].addScaledVector(down, j * .02); q[k].copy(p[k]); } }
    const S = 3, e = Math.min(dt, .033) / S, a = this._a ||= new V3; for (let s = 0; s < S; s++) {
      for (let k = w; k < n; k++) { const x = p[k], o = q[k]; a.copy(x).sub(o).multiplyScalar(.986); o.copy(x); const g = noise(x.x * 1.7 + t * 2.1, x.y * 1.5 + x.z * 1.7 + t * 1.3) * .9 + .6; x.add(a); x.y -= 9.8 * e * e * .7; x.addScaledVector(wind, e * e * g * 2.3); }
      for (let it = 0; it < 4; it++) { for (let i = 0; i < w; i++)p[i].copy(pins[i]); const con = (i, j, L) => { a.subVectors(p[j], p[i]); const d = a.length() || 1e-6, f = (d - L) / d * .5; a.multiplyScalar(f); if (i >= w) { p[i].add(a); p[j].sub(a); } else p[j].addScaledVector(a, -2); }; for (let j = 0; j < h; j++)for (let i = 0; i < w; i++) { const k = j * w + i, G = gap * (1 + this.flare * j / h); if (j < h - 1) con(k, k + w, drop); if (i < w - 1) { if (j) con(k, k + 1, G); if (j < h - 1) con(k, k + w + 1, Math.hypot(G, drop)); } }
        for (const b of balls) for (let k = w; k < n; k++) { a.subVectors(p[k], b.c); const d = a.length(); if (d < b.r) p[k].addScaledVector(a, (b.r - d) / (d || 1)); } }
    }
    const P = this.g.attributes.position; for (let k = 0; k < n; k++)P.setXYZ(k, p[k].x, p[k].y, p[k].z); P.needsUpdate = true; this.g.computeVertexNormals();
  }
}

// Give memory back to the graphics card. Materials stay, so their compiled programs are ready for the next one
export function free(root) { const seen = new Set; root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); for (const k in m) if (m[k]?.isTexture) m[k].dispose(); const u = m.userData?.u; if (u) for (const k in u) if (u[k]?.value?.isTexture && u[k].own) u[k].value.dispose(); } }); }
// ---- the character
const tmpA = new V3, tmpB = new V3, tmpC = new V3, tq = new Qn, tq2 = new Qn;
export const SKIN_TONES = ['#f3d3bd', '#e6b896', '#d09a74', '#b67c55', '#8f5a3a', '#633a25'];
export const defaultLook = () => ({ suit: 'crimson', ski: 'arrow', ride: 'ski', gear: 'helmet', gearC: 0, lens: 0, scarf: 1, pack: 1, hair: 'long', hairC: '#1b1412', skin: '#d09a74', brow: .5, lip: '#a5564a', blush: .35, eye: '#3a2417', mark: 0, beard: 0, face: {}, height: 0, build: 0, photo: 0 });
export class Skier {
  constructor(look, o = {}) {
    this.o = { sim: true, detail: 1, ...o }; this.root = new THREE.Group; this.bones = {}; const B = BONES.map(n => { const b = new THREE.Bone; b.name = n; return this.bones[n] = b; }); BONES.forEach((n, i) => { const p = PAR[i]; B[i].position.copy(J[n]); if (p >= 0) { B[i].position.sub(J[BONES[p]]); B[p].add(B[i]); } }); this.root.add(B[0]); this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(B);
    this.mat = suitMaterial(); this.wq = {}; BONES.forEach(n => this.wq[n] = new Qn); this.skiMats = { ski: std({ color: 0xffffff, roughness: .25 }, { key: 'ski' }), bind: std({ color: 0x22282c, roughness: .4, metalness: .3 }) }; this.skis = [makeSki(0, this.skiMats), makeSki(0, this.skiMats)]; this.poles = [0, 1].map(() => { const g = new THREE.Group, [a, b] = poleGeo(), m = new THREE.Mesh(a, this.skiMats.pole ||= std({ color: 0xb9c1c6, roughness: .3, metalness: .7 })), k = new THREE.Mesh(b, this.skiMats.bind); m.castShadow = k.castShadow = true; g.add(m, k); return g; }); this.gear = new THREE.Group; this.root.add(this.gear); this.gear.add(...this.skis, ...this.poles);
    this.pack = new THREE.Mesh(packGeo(), propMat({})); this.pack.position.copy(J.chest).negate(); this.pack.castShadow = this.pack.receiveShadow = true; this.bones.chest.add(this.pack); this.head = makeHead(this.o.detail); this.bones.head.add(this.head.group); this.bones.neck.add(this.head.wrap); this.sheets = []; this.setLook(look);
  }
  setLook(l) {
    this.look = { ...defaultLook(), ...l }; l = this.look; const s = SUITS[l.suit] || SUITS.crimson, k = SKIS[l.ski] || SKIS.arrow; dress(this.mat, s); { const u = this.pack.material.userData.u, bk = (s.bulk || 0) + (l.build || 0) * .012; this.pack.visible = l.pack !== 0 && !s.robe; u.uJ1.value.set(s.sc); u.uJ2.value.set(s.st === 4 ? '#262c31' : s.st === 3 ? '#4a3323' : s.p).lerp(new THREE.Color(s.c[0]), s.st === 2 ? .8 : .12); const f = 1 + Math.max(bk, 0) * 5.5; this.pack.scale.set(f, 1, f); } const geo = bodyGeo({ bulk: +(clamp((s.bulk || 0) + (l.build || 0) * .012, -.008, .034)).toFixed(3), long: s.robe ? .72 : .865, robe: s.robe ? 1 : 0, puff: s.puff ? 1 : 0, lod: this.o.detail < 1 ? 1.75 : this.o.fine ? .84 : 1 });
    if (!this.mesh) { this.mesh = new THREE.SkinnedMesh(geo, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh); this.mesh.bind(this.skel, new THREE.Matrix4); } else this.mesh.geometry = geo;
    if (this._sk !== l.ski) { this._sk = l.ski; this.skiMats.ski.map?.dispose(); this.skiMats.ski.map = skiTexture(k); this.skiMats.ski.needsUpdate = true; } if (this._rd !== l.ride) { this._rd = l.ride; this.ride?.dispose(); this.ride = makeRide(l.ride, k.c[0], k.c[1]); if (this.ride) this.gear.add(this.ride.g); [...this.skis, ...this.poles].forEach(o => o.visible = !this.ride); } else this.ride?.colour(k.c[0], k.c[1]); this.root.scale.setScalar(1 + (l.height || 0) * .06); this.head.set(l); this.head.wrapColor(s.sc);
    this.sheets.forEach(x => { x.m.removeFromParent(); x.g.dispose(); }); this.sheets = []; if (this.o.sim) { if (l.scarf) { const c = s.sc; for (const x of [0, 1]) { const sh = new Sheet(3, 9, .042, .068, c); sh.kind = 'scarf'; sh.x = x; this.sheets.push(sh); } } if (s.cape) { const sh = new Sheet(9, 11, .048, .088, s.cape, { flare: 1.1, trim: 1 }); sh.kind = 'cape'; this.sheets.push(sh); } } if (this.sheets.length) this.o.cloth?.add(...this.sheets.map(x => x.m));
  }
  setBone(n, q) { const p = PAR[BONES.indexOf(n)]; this.wq[n].copy(q); const b = this.bones[n]; if (p >= 0) b.quaternion.copy(tq.copy(this.wq[BONES[p]]).invert().multiply(q)); else b.quaternion.copy(q); }
  jpos(n, o) { return this._jp[n] ? o.copy(this._jp[n]) : o; }
  pose(P) { // P in character space: hip, hipQ, chestQ, headQ, foot[2]{p,q}, hand[2], poleD[2], knee, elbow
    const jp = this._jp ||= {}; const put = (n, par) => { const v = jp[n] ||= new V3; return v.copy(J[n]).sub(J[par]).applyQuaternion(this.wq[par]).add(jp[par]); };
    (jp.hips ||= new V3).copy(P.hip); this.bones.hips.position.copy(P.hip); this.setBone('hips', P.hipQ); put('spine', 'hips'); this.setBone('spine', tq2.copy(P.hipQ).slerp(P.chestQ, .5)); put('chest', 'spine'); this.setBone('chest', P.chestQ); put('neck', 'chest'); this.setBone('neck', tq2.copy(P.chestQ).slerp(P.headQ, .45)); put('head', 'neck'); this.setBone('head', P.headQ);
    const limb = (a, b, c, s, target, hint, l1, l2, endQ) => {
      const r = put(a + s, a === 'th' ? 'hips' : 'chest'), d = tmpA.subVectors(target, r); let D = clamp(d.length(), Math.abs(l1 - l2) + .02, l1 + l2 - .004); d.normalize(); const x = (D * D + l1 * l1 - l2 * l2) / (2 * D), y = Math.sqrt(mx(l1 * l1 - x * x, 0)); const h = tmpB.copy(hint).addScaledVector(d, -hint.dot(d)).normalize(); const k = (this._k ||= {})[a + s] ||= new V3; k.copy(r).addScaledVector(d, x).addScaledVector(h, y); const e = (this._e ||= {})[a + s] ||= new V3; e.copy(r).addScaledVector(d, D);
      const orient = (n, from, to, rest, hintR) => { const y1 = tmpC.subVectors(to, from).normalize(), q = basis(y1, h, this._q1 ||= new Qn), q0 = basis(rest, hintR, this._q0 ||= new Qn); this.setBone(n, q.multiply(q0.invert())); }; const rr = a === 'th' ? HK : HE[s]; orient(a + s, r, k, RD[a + s], rr); orient(b + s, k, e, RD[b + s], rr); put(b + s, a + s); put(c + s, b + s); this.setBone(c + s, endQ || this.wq[b + s]);
    };
    ['L', 'R'].forEach((s, i) => {
      const f = P.foot[i]; const an = tmpC.copy(ANK).applyQuaternion(f.q).add(f.p); limb('th', 'sh', 'ft', s, this._an = (this['_an' + s] ||= new V3).copy(an), P.knee[i], LT, LS, f.q); this.skis[i].position.copy(f.p); this.skis[i].quaternion.copy(f.q); if (P.noSki) return;
    });
    ['L', 'R'].forEach((s, i) => {
      limb('ua', 'fa', 'ha', s, P.hand[i], P.elbow[i], LU, LF, null); const fd = (this._fd ||= new V3).subVectors(this._e['ua' + s], this._k['ua' + s]).normalize(); if (P.poleD) { const q = basis(fd, P.poleD[i], this._q2 ||= new Qn), q0 = basis(RD['fa' + s], PD, this._q3 ||= new Qn); this.setBone('ha' + s, q.multiply(q0.invert())); }
      const g = this.poles[i]; g.quaternion.copy(tq2.copy(this.wq['ha' + s]).multiply(PQ)); g.position.copy(HG[s]).applyQuaternion(this.wq['ha' + s]).add(jp['ha' + s]);
    });
  }
  cloth(dt, vel, t) { // world space sheets
    if (!this.sheets.length) return; this.root.updateMatrixWorld(true); const cm = this.bones.chest.matrixWorld, hm = this.bones.hips.matrixWorld, ho = J.chest, W = (x, y, z, m = cm, o = ho) => v3(x - o.x, y - o.y, z - o.z).applyMatrix4(m); const back = v3(0, 0, -1).transformDirection(cm); const wind = (this._w ||= new V3).copy(vel).multiplyScalar(-1.05); wind.x += 2.4 + Math.sin(t * .7) * 1.2; wind.z += .9 * Math.cos(t * .5); wind.y += 1.2 + vel.length() * .11; const k = this.root.scale.y;
    const balls = [...(this.pack.visible ? [{ c: W(0, 1.42, -.20), r: .135 * k }, { c: W(0, 1.27, -.21), r: .145 * k }, { c: W(0, 1.10, -.21), r: .14 * k }] : []), { c: W(0, 1.33, .01), r: .165 * k }, { c: W(0, 1.18, .01), r: .158 * k }, { c: W(0, 1.02, 0, hm, J.hips), r: .172 * k }, { c: W(0, .86, 0, hm, J.hips), r: .182 * k }, { c: W(0, 1.60, 0), r: .125 * k }]; for (const s of 'LR') for (const f of [.35, .75]) balls.push({ c: W(0, 0, 0).copy(this._jp['th' + s]).lerp(this._jp['sh' + s], f).applyMatrix4(this.root.matrixWorld), r: .108 * k });
    for (const s of this.sheets) { let pins; if (s.kind === 'cape') { pins = [...Array(s.w)].map((_, i) => { const a = (i / (s.w - 1) - .5) * 2, x = a * .175; return W(x, 1.448 - .035 * a * a, -.085 + .075 * a * a); }); } else pins = [0, 1, 2].map(i => W(-.045 + s.x * .035 + i * .026, 1.485, (this.pack.visible ? -.112 : -.098) - s.x * .012)); s.step(dt, pins, wind, balls, t + (s.x || 0) * 3, back); }
  }
  dispose() { this.root.removeFromParent(); this.sheets.forEach(s => { s.m.removeFromParent(); s.g.dispose(); }); free(this.root); this.skel.dispose(); }
}
const ANK = v3(0, .105, 0), HK = v3(0, 0, 1), HE = { L: v3(.25, 0, -1).normalize(), R: v3(-.25, 0, -1).normalize() }, PD = v3(0, -.12, -1).normalize(), RD = {};
for (const s of 'LR') { RD['ua' + s] = J['fa' + s].clone().sub(J['ua' + s]).normalize(); RD['fa' + s] = J['ha' + s].clone().sub(J['fa' + s]).normalize(); RD['th' + s] = J['sh' + s].clone().sub(J['th' + s]).normalize(); RD['sh' + s] = J['ft' + s].clone().sub(J['sh' + s]).normalize(); }
const PQ = new Qn().setFromUnitVectors(v3(0, -1, 0), PD), HG = { L: RD.faL.clone().multiplyScalar(.075).add(v3(0, 0, .022)), R: RD.faR.clone().multiplyScalar(.075).add(v3(0, 0, .022)) };
const bm = new THREE.Matrix4, bx = new V3, bz = new V3; function basis(y, h, q) { bx.crossVectors(y, h).normalize(); bz.crossVectors(bx, y); return q.setFromRotationMatrix(bm.makeBasis(bx, y, bz)); }

// ---- poses
const E = new THREE.Euler, eq = (x, y, z, o) => o.setFromEuler(E.set(x, y, z, 'YXZ'));
export const mk = () => ({ hip: new V3, hipQ: new Qn, chestQ: new Qn, headQ: new Qn, foot: [0, 1].map(() => ({ p: new V3, q: new Qn })), hand: [new V3, new V3], poleD: [new V3, new V3], knee: [new V3, new V3], elbow: [new V3, new V3] });
export function standPose(P, t, o = {}) { // relaxed, weight on one leg
  P ||= mk(); const b = Math.sin(t * 1.5) * .5 + .5, sw = Math.sin(t * .45); P.hip.set(.028 + sw * .006, .945 + b * .003, 0); eq(.02, -.08, -.035, P.hipQ); eq(-.015 + b * .016, .10 + sw * .02, .045, P.chestQ); const lx = o.lookX || 0, ly = o.lookY || 0; eq(-ly * .3 + Math.sin(t * .6) * .015, lx * .55 + Math.sin(t * .37) * .06, .015, P.headQ);
  P.foot[0].p.set(.115, 0, -.015); eq(0, .22, 0, P.foot[0].q); P.foot[1].p.set(-.135, 0, .075); eq(0, -.42, 0, P.foot[1].q); P.knee[0].set(.12, 0, 1); P.knee[1].set(-.45, 0, 1);
  P.hand[0].set(.262, .90 + b * .003, .075); P.elbow[0].set(.35, 0, -1); P.hand[1].set(-.182, 1.045, .118); P.elbow[1].set(-1, .05, -.45); P.poleD[0].set(.1, -.4, -1).normalize(); P.poleD[1].set(1, -.3, .35).normalize(); return P;
}
// c: tuck 0..1, lean (rad, + right), turn -1..1, brake, air, crouch, push phase, trick {spin, grab}, tumble
export function skiPose(P, c, t) {
  P ||= mk(); const tk = c.tuck, bk = c.brake, air = c.air, cr = clamp(c.crouch, 0, 1.2), ln = c.lean, br = Math.sin(t * 9 + 1) * .004 * c.rough; const h = lerp(lerp(.80, .60, tk), .86, air * .4) - cr * .17 + br, w = lerp(.135, .175, bk) + Math.abs(ln) * .035, fw = lerp(.03, .0, tk);
  const sl = Math.sin(ln), cl = Math.cos(ln); // the whole body inclines, the upper body stays quieter
  P.hip.set(-sl * h * .93, h * cl + .01, lerp(-.10, -.23, tk) - cr * .06 - bk * .08 + air * .05); const fwd = lerp(.42, 1.04, tk) - bk * .16 + cr * .18 - air * .1; eq(lerp(.24, .72, tk) + cr * .1, c.turn * .10, ln * .62, P.hipQ); eq(fwd, -c.turn * .30, ln * .30, P.chestQ); eq(lerp(.10, .22, tk) + cr * .06, c.turn * -.42 + (c.lookX || 0), ln * .15, P.headQ);
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, f = P.foot[i], out = (ln > 0 ? -1 : 1) * s, long = Math.abs(ln) * .11 * (s * Math.sign(ln || 1) > 0 ? 1 : -.6); const lift = s * ln < 0 ? Math.abs(sl) * .0 : 0; f.p.set(s * w, (s * w) * -Math.tan(clamp(ln, -.9, .9)) * .0 + air * .11 + lift + (c.trick ? c.trick.knee || 0 : 0) * .2, s * c.turn * -.075 + long * .4); f.p.y += Math.max(0, -s * w * sl) * .15; eq(-air * .12, s * -bk * .34 + c.skid, ln * 1.05, f.q); if (c.trick?.cross) eq(-.12, s * c.trick.cross * .42, 0, f.q); P.knee[i].set(s * .16 - sl * .6 - s * bk * .5, .1, 1); }
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, H = P.hand[i], pu = c.push; const a = s * .5 * c.turn; H.set(s * lerp(.36, .095, tk) - sl * h * 1.30, lerp(.98, .86, tk) * cl - cr * .16 + air * .16 - s * sl * .24, lerp(.30, .40, tk) + a * .16); P.poleD[i].set(s * lerp(.22, .10, tk), lerp(-.75, -.16, tk), lerp(-.75, -1, tk)).normalize(); if (pu > 0) { const q = (t * 1.5) % 1, k = q < .45 ? q / .45 : 1 - (q - .45) / .55, z = lerp(.44, -.16, smooth(0, 1, k)); H.lerp(tmpA.set(s * .27, lerp(1.10, .80, k), z), pu); P.poleD[i].lerp(tmpA.set(s * .08, -1, -.35 - k * .7).normalize(), pu).normalize(); } if (air > .2 && !c.trick) { H.x += s * .15 * air; H.y += .07 * air; } P.elbow[i].set(s * lerp(.75, .5, tk), lerp(-.35, -.8, tk), -.6); if (c.trick?.grab && i === (c.trick.grab > 0 ? 0 : 1)) { H.set(s * .16, .24, -.10); P.poleD[i].set(s, -.2, -.6).normalize(); } if (c.cheer) { H.lerp(tmpA.set(s * .34, 1.72 + Math.sin(t * 7 + i) * .05, .1), c.cheer); P.poleD[i].lerp(tmpA.set(s * .4, 1, -.1), c.cheer).normalize(); P.elbow[i].set(s, .2, -.2); } }
  if (c.cheer) { eq(-.05 * c.cheer, 0, 0, tq2); P.chestQ.slerp(tq2, c.cheer * .85); P.headQ.slerp(eq(-.2, 0, 0, tq2), c.cheer); P.hip.y = lerp(P.hip.y, .93, c.cheer * .8); P.hip.z = lerp(P.hip.z, 0, c.cheer * .8); P.hipQ.slerp(tq2.identity(), c.cheer * .8); } return P;
}

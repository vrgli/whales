// Fixed scenery up close: paving and stone patterns, soft contact shadows, roofs, shopfronts and the furniture of the promenade.
import * as THREE from 'three';
import { INK } from './ink.js';
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];

// a dark square with soft edges, laid on the ground under things that stand on it
export function softBox(canvas, tex) { const n = 64, c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), e = v => { const k = Math.min(1, Math.max(0, (0.5 - Math.abs(v)) / 0.2)); return k * k * (3 - 2 * k); };
  for (let i = 0; i < n * n; i++) { d.data[i * 4 + 3] = 255 * e((i % n + 0.5) / n - 0.5) * e((Math.floor(i / n) + 0.5) / n - 0.5); } x.putImageData(d, 0, 0); return tex(c); }

// patterns drawn by the graphics card from the position in the world: slabs on level ground, courses of stone on walls, slight changes of tone everywhere
export function detail(m, kind, lite) {
  if (lite) return m; const base = m.onBeforeCompile;
  m.onBeforeCompile = function (s) { base.call(this, s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float joint(vec2 p, vec2 s, float w) { vec2 q = (0.5 - abs(fract(p / s) - 0.5)) * s, f = fwidth(p) + 1e-4, a = (1.0 - smoothstep(vec2(w), vec2(w) + f * 1.2, q)) * clamp(1.6 - f * 5.0, 0.0, 1.0); return max(a.x, a.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 gn = normalize(cross(dFdx(vWP), dFdy(vWP))); float up = abs(gn.y), tone = 0.86 + 0.28 * nz(vWP.xz * 0.55 + vWP.y * 0.4), k = 0.0;
      ${kind === 'land' ? `bool green = ${INK ? 'vColor.g > vColor.b * 2.0' : 'vColor.g > vColor.r * 1.6 && vColor.g >= vColor.b * 0.6 && vColor.r < 0.05'};
        if (green) tone *= 0.8 + 0.4 * nz(vWP.xz * 1.7);
        else if (up > 0.75) { vec2 c = floor(vWP.xz / 0.62); tone *= 0.93 + 0.14 * h21(c); k = joint(vWP.xz, vec2(0.62), 0.012) * 0.16; }
        else { vec2 w = vec2(dot(vWP.xz, normalize(vec2(-gn.z, gn.x) + 1e-4)), vWP.y); w.x += step(1.0, mod(w.y / 0.36, 2.0)) * 0.42; tone *= 0.84 + 0.3 * h21(floor(w / vec2(0.84, 0.36))); k = joint(w, vec2(0.84, 0.36), 0.018) * 0.2; }`
      : `bool walk = vColor.b > 0.25; if (walk) { k = up > 0.6 ? joint(vWP.xz, vec2(0.42), 0.01) * 0.15 : joint(vec2(vWP.x + vWP.z, vWP.y), vec2(0.84, 0.36), 0.018) * 0.18; } else tone *= 0.9 + 0.14 * nz(vWP.xz * 5.0) + 0.05 * h21(floor(vWP.xz * 40.0)) * clamp(1.5 - fwidth(vWP.x) * 40.0, 0.0, 1.0);`}
      diffuseColor.rgb *= tone * (1.0 - k); }`); };
  m.customProgramCacheKey = () => 'detail-' + kind; return m;
}

export function dress(o) {
  const { L, LITE, instanced, UNIT, UNITB, LEAF, LEAFM, SOFTB, SPHERE, SHADE, M, neon, GLOW, trees, plots, lamps, bend, slope, SHORE, HALF, near } = o;
  const at = (p, lx, y, lz) => { const c = Math.cos(p.ry), s = Math.sin(p.ry); return [p.x + lx * c + lz * s, y, p.z - lx * s + lz * c]; }, put = (geo, mat, list, col) => list.length && instanced(geo, mat, list, col && col.map(c => new THREE.Color(c)));

  // ---- contact shadows ----
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sh = [];
  for (const [x, y, z, s] of trees) sh.push([x, y + 0.085, z, 1.5 * s, 1, 1.5 * s]);
  for (const p of plots) sh.push([p.x, p.y + 0.03, p.z, p.w + 1.1, 1, p.d + 1.1, p.ry]); for (const k of L.cells) sh.push([k.x, k.y + 0.03, k.z, k.dm.LW + 1.3, 1, k.dm.LD + 1.3, k.ry]);
  put(flat, SHADE, sh); if (LITE) return;

  // ---- roofs: a low wall round the edge, machines, water tanks, masts, a few roof gardens ----
  const sq = new THREE.Shape([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(p => new THREE.Vector2(...p))); sq.holes.push(new THREE.Path([[-0.45, -0.45], [-0.45, 0.45], [0.45, 0.45], [0.45, -0.45]].map(p => new THREE.Vector2(...p))));
  const rimG = new THREE.ExtrudeGeometry(sq, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2), rim = [], ac = [], fan = [], tank = [], cone = [], legs = [], mast = [], red = [], lawn = [], bush = [], bc = [], strip = [], glass = [], door = [], awn = [], ac2 = [], sill = [];
  for (const p of plots) { const t = p.y + p.h; if (!p.tiled && !p.roof) { rim.push([p.x, t, p.z, p.w + 0.05, 0.15, p.d + 0.05, p.ry]); const q = Math.random(), sx = Math.random() < 0.5 ? -1 : 1, sz = Math.random() < 0.5 ? -1 : 1, ex = sx * p.w * 0.29, ez = sz * p.d * 0.29;
      if (q < 0.34) for (let i = 0; i < 2; i++) { const a = at(p, ex - sx * i * 0.36, t, ez); ac.push([...a, 0.28, 0.2, 0.28, p.ry]); fan.push([a[0], t + 0.205, a[2], 0.2, 0.012, 0.2]); }
      else if (q < 0.47) { const a = at(p, ex, t, ez); legs.push([...a, 0.3, 0.26, 0.3, p.ry]); tank.push([a[0], t + 0.26 + 0.2, a[2], 0.4, 0.4, 0.4]); cone.push([a[0], t + 0.66 + 0.07, a[2], 0.44, 0.15, 0.44]); }
      else if (q < 0.56) { const a = at(p, ex, t, ez); mast.push([a[0], t, a[2], 0.03, 1.1, 0.03]); mast.push([a[0], t + 0.75, a[2], 0.4, 0.025, 0.025, p.ry]); red.push([a[0], t + 1.12, a[2], 0.045, 0.045, 0.045]); }
      else if (q < 0.7) { lawn.push([p.x, t, p.z, p.w * 0.86, 0.05, p.d * 0.86, p.ry]); for (let i = 0; i < 4; i++) { const a = at(p, rnd(-0.36, 0.36) * p.w, t + 0.12, rnd(-0.36, 0.36) * p.d), s = rnd(0.12, 0.2); bush.push([...a, s, s * 0.85, s]); bc.push(pick(INK ? ['#6a9c44', '#84b04e', '#578c42', '#f29ab4'] : ['#58c79a', '#6cd49a', '#4fb8a8', '#ff9fc8'])); } } }
    if (p.front && p.h > 1.3) { const f = p.d / 2 + 0.02; sill.push([...at(p, 0, p.y + 0.78, f), p.w, 0.05, 0.06, p.ry]);
      if (Math.random() < 0.72) { const w = p.w * rnd(0.5, 0.62), x = -p.w * 0.12; glass.push([...at(p, x, p.y + 0.14, f), w, 0.46, 0.03, p.ry]); door.push([...at(p, p.w * 0.34, p.y + 0.02, f), 0.26, 0.6, 0.04, p.ry]); awn.push([...at(p, x, p.y + 0.66, f + 0.13), w + 0.16, 0.07, 0.34, p.ry]); ac2.push(pick(['#f0809c', '#6fbce6', '#f2bc62', '#74cf9c', '#a88cec', '#f59270'])); for (let i = 1; i < 4; i++) strip.push([...at(p, x - w / 2 + i * w / 4, p.y + 0.14, f + 0.02), 0.03, 0.46, 0.02, p.ry]); } } }
  const metal = M('#a3acdc'), dark = M('#4a5296');
  put(rimG, M('#95a0de'), rim); put(SOFTB, metal, ac); put(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), dark, fan); put(UNITB, dark, legs); put(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), M('#c08f74'), tank); put(new THREE.ConeGeometry(0.5, 1, 12), M('#8a94d4'), cone); put(UNITB, metal, mast); put(SPHERE, neon('#ff6a50', 1.3), red); put(UNITB, M(INK ? '#7ba04c' : '#5aa88a'), lawn);
  put(UNITB, M('#a3aee6'), sill); put(UNITB, M('#7a5a40', { emissive: 0xffb45e, emissiveIntensity: 0.55 }), glass); put(UNITB, dark, [...door, ...strip]); put(SOFTB, new THREE.MeshStandardMaterial({ roughness: 0.8 }), awn, ac2);

  // ---- the promenade: a stone edge, tyres on the quay wall, benches, parasols, flower boxes, bus stops ----
  const W = L.W / 2, free = (x, r) => Math.abs(x + W + 6) > 4.6 + r && Math.abs(x - W - 4.5) > 4.6 + r, clear = (x, z, r) => trees.every(t => Math.hypot(t[0] - x, t[2] - z) > r) && lamps.every(l => Math.hypot(l[0] - x, l[2] - z) > r * 0.6), sp = [];
  const stone = [], tyre = [], wood = [], iron = [], bin = [], box = [], fl = [], fc = [], pole = [], top = [], tc = [], table = [], roof = [], pane = [], ad = [], ac3 = [];
  for (let x = -90; x < 90; x += 1.5) { const a = -Math.atan(slope(x + 0.75)), z = bend(x + 0.75) + SHORE; stone.push([x + 0.75, 0, z - 0.14, 1.47, 0.13, 0.4, a]); }
  for (let x = -90; x < 90; x += 3) { const z = bend(x) + SHORE; tyre.push([x, -0.5, z + 0.07, 1, 1, 1, -Math.atan(slope(x))]); }
  for (let x = -88.5; x < 88; x += 3) { const z = bend(x) + SHORE - 0.8, ry = -Math.atan(slope(x)), p = { x, z, ry }; if (!free(x, 0.6) || !near(x, z) || !clear(x, z, 0.75)) continue; const k = Math.round((x + 88.5) / 3) % 3;
    if (k < 2) { wood.push([...at(p, 0, 0.24, 0), 0.95, 0.05, 0.28, ry], [...at(p, 0, 0.34, -0.15), 0.95, 0.2, 0.04, ry]); for (const s of [-1, 1]) iron.push([...at(p, s * 0.36, 0, 0), 0.05, 0.25, 0.24, ry]); if (k) bin.push([...at(p, 0.72, 0.17, 0), 0.2, 0.34, 0.2]); sp.push([x, 0.04, z, 1.4, 1, 0.8, ry]); }
    else { box.push([x, 0, z, 1.3, 0.26, 0.4, ry]); for (let i = 0; i < 9; i++) { fl.push([...at(p, -0.56 + i * 0.14, 0.3 + rnd(0.05), rnd(-0.1, 0.1)), 0.09, 0.09, 0.09]); fc.push(pick(['#ff5a8a', '#ffd23a', '#ff8a3a', '#c86aff', '#ffffff', '#2aa06a'])); } sp.push([x, 0.04, z, 1.8, 1, 0.9, ry]); } }
  const PAR = ['#ff8a7a', '#ffd86a', '#7accff', '#ff9ccc', '#7ae0b0', '#fff6ea'];
  for (let x = -W - 14; x < W + 14; x += 1.15) { const z = bend(x) + SHORE - 1.9; if (!free(x, 0.8) || !clear(x, z, 1.15) || sp.some(s => Math.hypot(s[0] - x, s[2] - z) < 1.05) || Math.random() < 0.4) continue; pole.push([x, 0, z, 0.035, 1.0, 0.035]); top.push([x, 1.02, z, 1.3, 0.75, 1.3, rnd(6)]); tc.push(pick(PAR)); table.push([x, 0.36, z, 0.5, 0.04, 0.5]); for (const s of [0.4, 2.5, 4.6]) iron.push([x + Math.cos(s) * 0.42, 0, z + Math.sin(s) * 0.42, 0.16, 0.22, 0.16, -s]); sp.push([x, 0.04, z, 1.7, 1, 1.7]); }
  let stops = 0; for (let x = -W + 2; x < W - 1 && stops < 3; x += 1) { const z = L.zs(0, x) + HALF + 0.34, ry = -Math.atan(slope(x)), p = { x, z, ry }; if (!free(x, 1.6) || ![-0.9, 0, 0.9].every(q => clear(x + q, z, 0.95)) || L.bands[0].some(c => Math.abs(c[0] - x) < 3.2)) continue; stops++; x += 13;
    roof.push([...at(p, 0, 1.12, 0), 2.1, 0.06, 0.62, ry]); for (const s of [-1, 1]) iron.push([...at(p, s * 0.95, 0, 0.24), 0.05, 1.12, 0.05, ry]); pane.push([...at(p, 0, 0.25, 0.26), 1.86, 0.78, 0.02, ry]); wood.push([...at(p, -0.2, 0.28, 0.12), 1.1, 0.05, 0.22, ry]); ad.push([...at(p, 0.98, 0.14, 0), 0.07, 0.94, 0.5, ry]); ac3.push(pick(['#ff8ac0', '#7ad0ff', '#ffd66a'])); sp.push([x - 13, 0.04, z, 2.6, 1, 1.1, ry]); }
  put(SOFTB, M('#b4bdec'), stone); put(new THREE.TorusGeometry(0.2, 0.085, 6, 14), M('#3a4078'), tyre); put(SOFTB, M('#d09a72'), wood); put(UNITB, M('#5a62a4'), iron); put(new THREE.CylinderGeometry(0.5, 0.42, 1, 10), M('#58b494'), bin); put(SOFTB, M('#b48a86'), box);
  put(LEAF, LEAFM, [...fl, ...bush], [...fc, ...bc]); put(UNITB, M('#d8dcf0'), pole); put(new THREE.SphereGeometry(0.5, 10, 4, 0, 6.2832, 0, 1.5708).translate(0, -0.35, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), top, tc); put(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), M('#c9b89a'), table);
  put(UNITB, M('#95a0de'), roof); put(UNITB, new THREE.MeshStandardMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }), pane); put(UNITB, new THREE.MeshBasicMaterial(), ad, ac3); put(flat, SHADE, sp);
}

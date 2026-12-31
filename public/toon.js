// The toy look of the towers: every building is bent into a soft silhouette and baked into a few pieces, one per material.
// Also the signal colours: what is asked for here is what the screen shows, whatever the tone curve does to everything else.
import * as THREE from 'three';
import { CONTRAST } from './soft.js';

// ---------- colours that carry data ----------
const lum = c => c.r * 0.3 + c.g * 0.5 + c.b * 0.2;      // the same weights as the curve in soft.js
// the light a material must give off so that the finished picture shows exactly this colour (exposure 1.9)
export function signal(hex) { let l; const c = new THREE.Color(hex), f = v => -Math.log(1 - Math.min(0.94, Math.max(0, l + (v - l) / 1.16))) / 1.9; for (const k of ['r', 'g', 'b']) { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (m + (m * m * (3 - 2 * m) - m) * CONTRAST < c[k]) a = m; else b = m; } c[k] = a; } l = lum(c); return c.setRGB(f(c.r), f(c.g), f(c.b), THREE.LinearSRGBColorSpace); }
export const signalCss = hex => { const c = signal(hex), m = Math.max(1, c.r, c.g, c.b); return '#' + c.multiplyScalar(1 / m).getHexString(); };

// light devices: parts that differ only in colour share one material and carry the colour in their corners
export const flat = { on: false }; const FLAT = { std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), lit: new THREE.MeshBasicMaterial({ vertexColors: true }) };

// ---------- bending ----------
// A: how far the middle of the building draws in (below 0) or bulges out (above 0); B: a slight sway to one side
export const POSE = { 0: [-0.1, 0], 1: [0.03, 0], 2: [-0.17, 0], 3: [-0.1, 0], 4: [-0.15, 0.1], 5: [-0.12, 0], 6: [-0.1, 0.16], 7: [-0.12, 0], 8: [0, 0.1], 9: [-0.04, 0], 10: [-0.06, 0], 11: [-0.08, 0], 12: [-0.13, 0], 13: [-0.1, 0], 14: [0, 0.14], 15: [-0.12, 0], 16: [-0.12, 0.2], 17: [0.04, 0], 18: [-0.1, 0], 19: [-0.06, 0], 20: [-0.1, 0], 21: [0, 0], 22: [-0.08, 0.1] };

// everything in the group is cut into slices, bent, and joined per material; y0 to y1 is the part that bends (the price sign above it stays straight)
export function bake(group, y0, y1, arch, lite, parts = [...group.children]) {
  const [A, B] = POSE[arch] || [0, 0], H = y1 - y0, bend = H > 1.2, cuts = [], out = new Map(), inv = new THREE.Matrix4(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  if (bend) { const k = Math.max(3, Math.round(H / (lite ? 1.9 : 0.95))); for (let i = 0; i <= k; i++) cuts.push(y0 + H * i / k); }
  group.updateWorldMatrix(true, true); inv.copy(group.matrixWorld).invert();
  const mix = (a, b, y) => { const k = (y - a[1]) / (b[1] - a[1]); return a.map((q, i) => i === 1 ? y : q + (b[i] - q) * k); };
  const put = (o, p) => { let [x, y, z, a, b, c] = p; if (bend && y > y0 && y < y1) { const u = (y - y0) / H, s = Math.sin(Math.PI * u), g = s * s, dg = Math.PI * Math.sin(2 * Math.PI * u) / H; b -= (a * x + c * z) * A * dg + a * B * dg; x = x * (1 + A * g) + B * g; z *= 1 + A * g; } const l = Math.hypot(a, b, c) || 1; o.P.push(x, y, z); o.N.push(a / l, b / l, c / l); o.U.push(p[6], p[7]); };
  const cut = (o, t, i) => { let lo = Math.min(t[0][1], t[1][1], t[2][1]), hi = Math.max(t[0][1], t[1][1], t[2][1]); while (i < cuts.length && cuts[i] <= lo + 1e-4) i++; if (i >= cuts.length || cuts[i] >= hi - 1e-4) { for (const p of t) put(o, p); return; }
    const y = cuts[i], up = t.map(p => p[1] > y), one = up.filter(Boolean).length === 1, k = up.indexOf(one), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], ab = mix(a, b, y), ac = mix(a, c, y); cut(o, [a, ab, ac], one ? i + 1 : i); cut(o, [ab, b, c], one ? i : i + 1); cut(o, [ab, c, ac], one ? i : i + 1); };
  for (const top of parts) { top.traverse(m => { if (!m.isMesh) return; const g = m.geometry, p = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, many = Array.isArray(m.material), len = I ? I.count : p.count; M.multiplyMatrices(inv, m.matrixWorld); NM.getNormalMatrix(M);
      const V = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (N) n.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); else n.set(0, 1, 0); V.push([v.x, v.y, v.z, n.x, n.y, n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0]); }
      for (const q of many ? g.groups : [{ start: 0, count: len, materialIndex: 0 }]) { const mat = many ? m.material[q.materialIndex] : m.material; const again = mat === FLAT.std || mat === FLAT.lit, F = again ? mat : flat.on && FLAT[mat.userData.flat], key = F || mat; let o = out.get(key); if (!o) out.set(key, o = { P: [], N: [], U: [], C: F ? [] : null }); const from = o.P.length; for (let i = q.start; i < Math.min(len, q.start + q.count); i += 3) cut(o, [0, 1, 2].map(k => V[I ? I.getX(i + k) : i + k]), 0); if (again) for (let i = q.start; i < Math.min(len, q.start + q.count); i++) { const c = g.attributes.color, j = I ? I.getX(i) : i; o.C.push(c.getX(j), c.getY(j), c.getZ(j)); } else if (F) for (let i = from; i < o.P.length; i += 3) o.C.push(mat.color.r, mat.color.g, mat.color.b); } }); group.remove(top); }
  for (const [mat, o] of out) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.U, 2)); if (o.C) g.setAttribute('color', new THREE.Float32BufferAttribute(o.C, 3)); group.add(new THREE.Mesh(g, mat)); }
}

// everything that never moves, joined per material without bending: fewer things to draw
export const join = (group, moving = []) => bake(group, 0, 0, -1, true, group.children.filter(m => m.isMesh && !moving.includes(m)));

// ---------- plump parts ----------
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export const ONION = lathe([[1, 0], [1.2, 0.3], [1.2, 0.68], [0.95, 1.08], [0.5, 1.4], [0.16, 1.64], [0, 1.85]]);      // a full dome with a tip
export const HAT = lathe([[1.12, -0.04], [1.16, 0.03], [0.82, 0.16], [0.52, 0.38], [0.29, 0.66], [0.12, 0.9], [0, 1]]);      // a witch's hat: wide brim, curved sides
export const DONUT = new THREE.TorusGeometry(1, 0.16, 10, 36).rotateX(Math.PI / 2);
export const BALL = new THREE.SphereGeometry(1, 10, 7);      // for small things, where nobody counts the corners

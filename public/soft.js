// The soft look: a gentle tone curve, blue air that thickens with distance, a painted night sky, and rounded shapes for everything that used to be a hard box.
// Import this before anything draws: it changes shared pieces of the shaders.
import * as THREE from 'three';
import { INK } from './ink.js';

// ---------- light and air ----------
// dark tones are lifted instead of crushed, bright neon rolls off into a pastel instead of clipping
export const CONTRAST = 0.42;      // how much deeper the dark tones go
const CH = THREE.ShaderChunk;
CH.tonemapping_pars_fragment = CH.tonemapping_pars_fragment.replace(/vec3 LinearToneMapping\( vec3 color \) \{[^}]*\}/, `vec3 LinearToneMapping( vec3 color ) {
  color *= toneMappingExposure; float m = max(color.r, max(color.g, color.b)); color = mix(color, vec3(m), 0.10 * smoothstep(2.4, 6.0, m)); color = 1.0 - exp(-color); color = clamp(mix(vec3(dot(color, vec3(.3, .5, .2))), color, 1.16), 0.0, 1.0); return mix(color, color * color * (3.0 - 2.0 * color), ${CONTRAST.toFixed(2)}); }`);
// the air starts behind the front row, so near things stay crisp and the hills melt into the sky
export const AIR = 'float airOf(float d, float k) { float x = max(0.0, d * k - 0.6); return 1.0 - exp(-4.6 * x * x); }';
CH.fog_pars_fragment = CH.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n' + AIR);
CH.fog_fragment = CH.fog_fragment.replace('1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )', 'airOf( vFogDepth, fogDensity )');

// shadows: four samples with a smooth step between them, and a gentle end where the shadow picture stops
CH.shadowmap_pars_fragment = CH.shadowmap_pars_fragment.replace('shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', `vec2 q = shadowCoord.xy * shadowMapSize - 0.5, f = fract(q), o = (floor(q) + 0.5) / shadowMapSize, e = 1.0 / shadowMapSize; f = f * f * (3.0 - 2.0 * f);
  shadow = mix(mix(texture2DCompare(shadowMap, o, shadowCoord.z), texture2DCompare(shadowMap, o + vec2(e.x, 0.0), shadowCoord.z), f.x), mix(texture2DCompare(shadowMap, o + vec2(0.0, e.y), shadowCoord.z), texture2DCompare(shadowMap, o + e, shadowCoord.z), f.x), f.y);
  vec2 b = min(shadowCoord.xy, 1.0 - shadowCoord.xy); shadow = mix(1.0, shadow, smoothstep(0.0, 0.04, min(b.x, b.y)));`);

// smoothed edges need a kind of picture buffer that some older browsers refuse (Chromium 93 does): try one tiny picture and look for an error
export function canSmooth(renderer) {
  try { const gl = renderer.getContext(), t = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }), s = new THREE.Scene(); for (let i = 0; i < 9 && gl.getError(); i++);
    renderer.setRenderTarget(t); renderer.render(s, new THREE.PerspectiveCamera()); renderer.setRenderTarget(null); const ok = gl.getError() === 0; t.depthTexture.dispose(); t.dispose(); return ok; } catch (e) { return false; }
}

// ---------- extra shading for a few materials, painted from the shape itself ----------
// house: darker at the foot, and every house takes its own set of lit windows; roof: rows of tiles; leaf: light crown, blue underside, dabs of brighter leaves; tower: darker foot
const NOISE = `float sh1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float sn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(sh1(i), sh1(i + vec3(1,0,0)), f.x), mix(sh1(i + vec3(0,1,0)), sh1(i + vec3(1,1,0)), f.x), f.y), mix(mix(sh1(i + vec3(0,0,1)), sh1(i + vec3(1,0,1)), f.x), mix(sh1(i + vec3(0,1,1)), sh1(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const PAINT = {
  house: ['', `diffuseColor.rgb *= mix(${INK ? 'vec3(.8, .74, .7)' : 'vec3(.56, .56, .74)'}, vec3(1.06), smoothstep(.02, .62, vLP.y));`],
  roof: ['', `{ float r = vLP.y * 6.0, w = fwidth(r); diffuseColor.rgb *= mix(vec3(.78, .78, .9), vec3(1.12), smoothstep(-.1, .9, vLP.y)) * (1.0 - ${INK ? '.42' : '.2'} * smoothstep(.72, .98, fract(r)) * clamp(1.4 - w * 3.0, 0.0, 1.0)); }`],
  leaf: [NOISE, `{ float far = smoothstep(30.0, 80.0, length(vViewPosition)), n = mix(sn3(vLP * 6.0 + vIP), .5, far);
    diffuseColor.rgb *= mix(${INK ? 'vec3(.5, .62, .52)' : 'vec3(.4, .5, .8)'}, vec3(1.34, 1.24, 1.0), smoothstep(-.8, .85, vLP.y + (n - .5) * .7)) * (1.0 + .5 * (1.0 - far) * (smoothstep(.55, .62, sn3(vLP * 13.0 + vIP)) - .4) * .35); }`],
  leafLite: ['', 'diffuseColor.rgb *= mix(vec3(.42, .5, .78), vec3(1.3, 1.22, 1.02), smoothstep(-.75, .85, vLP.y));'] };
export function painted(m, kind) {
  const base = m.onBeforeCompile, [defs, code] = PAINT[kind], house = kind === 'house';
  m.onBeforeCompile = function (s) { base.call(this, s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vIP;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLP = position; vIP = vec3(0.0);\n#ifdef USE_INSTANCING\nvIP = fract(instanceMatrix[3].xyz * vec3(.37, .23, .41)) * 40.0;${house ? '\nvec2 own = floor(fract(vIP.xz * .73) * vec2(8.0, 16.0)) / vec2(8.0, 16.0); vMapUv += own; vEmissiveMapUv += own;' : ''}\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vIP;\n' + defs).replace('#include <color_fragment>', '#include <color_fragment>\n' + code); };
  m.customProgramCacheKey = () => 'soft-' + kind; return m;
}

// ---------- rounded shapes ----------
function geo(P, N, I, U) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U || new Array(P.length / 3 * 2).fill(0), 2)); g.setIndex(I); return g; }
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// a box with rounded edges, standing on y = 0: 44 triangles, shaded as if it were properly round
export function chunk(w, h, d, r = Math.min(0.11, Math.min(w, h, d) * 0.3)) {
  const P = [], N = [], U = [], I = [], id = {}, H = [w / 2, h / 2, d / 2], S = [-1, 1];
  for (const a of S) for (const b of S) for (const c of S) for (let f = 0; f < 3; f++) { const s = [a, b, c], p = H.map((q, i) => s[i] * (i === f ? q : q - r)), n = s.map((q, i) => q * (i === f ? 1 : 0.22)); id[[a, b, c, f]] = P.length / 3; P.push(p[0], p[1] + h / 2, p[2]); N.push(...unit(...n)); U.push(f === 0 ? c / 2 + 0.5 : a / 2 + 0.5, f === 1 ? c / 2 + 0.5 : b / 2 + 0.5); }
  const tri = (i, j, k) => { const v = q => new THREE.Vector3().fromArray(P, q * 3), a = v(i), n = v(j).sub(a).cross(v(k).sub(a)), m = v(i).add(v(j)).add(v(k)).divideScalar(3); m.y -= h / 2; I.push(...(n.dot(m) > 0 ? [i, j, k] : [i, k, j])); }, quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  const at = (f, s, u, v) => { const o = [0, 0, 0]; o[f] = s; o[(f + 1) % 3] = u; o[(f + 2) % 3] = v; return o; };
  for (let f = 0; f < 3; f++) for (const s of S) quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => id[[...at(f, s, u, v), f]]));
  for (let f = 0; f < 3; f++) for (const u of S) for (const v of S) { const a = at(f, -1, u, v), b = at(f, 1, u, v), g = (f + 1) % 3, k = (f + 2) % 3; quad(id[[...a, g]], id[[...b, g]], id[[...b, k]], id[[...a, k]]); }
  for (const a of S) for (const b of S) for (const c of S) tri(id[[a, b, c, 0]], id[[a, b, c, 1]], id[[a, b, c, 2]]);
  return geo(P, N, I, U);
}
// an upright block with rounded corners and a softened top edge; cols and rows are the number of window columns around it and floors up it, already divided by the tile size
export function block(w, d, h, cols, rows, taper = 1, r = Math.min(0.2, Math.min(w, d) * 0.12), seg = 3) {
  const P = [], N = [], U = [], I = [], c = r / Math.min(w, d) * 0.6;      // c: how much of a side's windows its corner takes
  const pts = [], nrm = [], us = []; const HX = w / 2 - r, HZ = d / 2 - r, C = [[HX, -HZ], [-HX, -HZ], [-HX, HZ], [HX, HZ]];
  for (let s = 0; s < 4; s++) { const [cx, cz] = C[s], a0 = -s * Math.PI / 2; for (let k = 0; k <= seg; k++) { const a = a0 - k / seg * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); nrm.push([Math.cos(a), Math.sin(a)]); us.push((s + (k / seg - 0.5) * 2 * c + 0.0) / 4); } }
  const n = pts.length, e = Math.min(0.09, h * 0.32, r), lv = taper === 1 ? 1 : 6, row = (y, k, inset, up) => { for (let i = 0; i <= n; i++) { const q = i % n, [x, z] = pts[q], [nx, nz] = nrm[q]; P.push(x * k - nx * inset, y, z * k - nz * inset); N.push(...unit(nx, up, nz)); U.push((us[q] + (i === n ? 1 : 0)) * cols, y / h * rows); } };
  const levels = []; for (let j = 0; j <= lv; j++) { const t = j / lv, y = t * (h - e); levels.push([y, 1 + (taper - 1) * y / h, 0, j === lv ? 0.3 : 0]); } levels.push([h, taper, e, 1.6]);
  for (const l of levels) row(...l); for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, q = a + n + 1, z = q + 1; I.push(a, b, z, a, z, q); }
  const side = I.length, cap = (y, k, inset, up) => { const o = P.length / 3; for (let i = 0; i < n; i++) { const [x, z] = pts[i], [nx, nz] = nrm[i]; P.push(x * k - nx * inset, y, z * k - nz * inset); N.push(0, up, 0); U.push(0, 0); } for (let i = 1; i < n - 1; i++) up > 0 ? I.push(o, o + i, o + i + 1) : I.push(o, o + i + 1, o + i); };
  cap(h, taper, e, 1); const top = I.length; cap(0, 1, 0, -1); const g = geo(P, N, I, U); g.addGroup(0, side, 0); g.addGroup(side, top - side, 1); g.addGroup(top, I.length - top, 2); return g;
}
export function roundRect(o, w, h, r, x = 0, y = 0) { const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2; o.moveTo(a + r, c); o.lineTo(b - r, c); o.absarc(b - r, c + r, r, -Math.PI / 2, 0); o.lineTo(b, d - r); o.absarc(b - r, d - r, r, 0, Math.PI / 2); o.lineTo(a + r, d); o.absarc(a + r, d - r, r, Math.PI / 2, Math.PI); o.lineTo(a, c + r); o.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5); return o; }
// a flat panel with rounded corners whose picture fills it exactly
export function panel(w, h, r = Math.min(w, h) * 0.09) { const g = new THREE.ShapeGeometry(roundRect(new THREE.Shape(), w, h, r), 5), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; }
// a rounded frame around an opening of w by h, t thick, facing +z
export function frame(w, h, t, depth, r = Math.min(w, h) * 0.09) { const s = roundRect(new THREE.Shape(), w + 2 * t, h + 2 * t, r + t); s.holes.push(roundRect(new THREE.Path(), w, h, r)); const b = Math.min(t, depth) * 0.28; return new THREE.ExtrudeGeometry(s, { depth: depth - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, b); }

// ---------- small houses ----------
// walls with softened corners; group 0 the walls, group 1 the flat top
export function houseGeo(wc, hc, TC, TF) { const g = block(1, 1, 1, 4 * wc / TC, Math.round(hc / 0.8) / TF, 1, 0.075, 1), n = g.groups; g.clearGroups(); g.addGroup(0, n[0].count, 0); g.addGroup(n[1].start, n[1].count, 1); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) + 0.25); return g; }
// roofs for a 1 by 1 house, 1 high, with eaves; 'gable' bends in like a tent, 'barrel' is a loaf, 'hip' slopes on all four sides
export function roofGeo(kind) {
  const P = [], N = [], I = [], tri = (a, b, c) => I.push(a, b, c);
  if (kind === 'hip') { const lv = [[0.6, -0.08, -0.7], [0.6, 0.03, 0.5], [0.38, 0.4, 1], [0.14, 0.86, 1.2], [0, 1, 9]], K = 16; for (const [q, y, up] of lv) for (let i = 0; i <= K; i++) { const a = i / K * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), -1 / 7); P.push(c * k * q, y, s * k * q); N.push(...unit(c * k * k, up, s * k * k)); }
    for (let j = 0; j < lv.length - 1; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + 1, c = a + K + 1, d = c + 1; tri(a, c, b); if (j < lv.length - 2) tri(b, c, d); } return geo(P, N, I); }
  const half = kind === 'barrel' ? [[-0.56, -0.08], [-0.56, 0.06], [-0.49, 0.5], [-0.3, 0.86], [0, 1]] : [[-0.62, -0.1], [-0.62, 0.02], [-0.36, 0.36], [-0.12, 0.84], [0, 1]], L = [...half, ...half.slice(0, -1).reverse().map(([z, y]) => [-z, y])], x = 0.56, n = L.length;
  for (const s of [-1, 1]) L.forEach(([z, y], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)]; P.push(s * x, y, z); N.push(...unit(s * 0.12, b[0] - a[0], -(b[1] - a[1]))); });
  for (let i = 0; i < n - 1; i++) { tri(i, i + 1, n + i + 1); tri(i, n + i + 1, n + i); }
  for (const s of [-1, 1]) { const o = P.length / 3; for (const [z, y] of [[0, -0.1], ...L]) { P.push(s * (x - 0.02), y, z); N.push(s, 0, 0); } for (let i = 1; i < n; i++) s > 0 ? tri(o, o + i, o + i + 1) : tri(o, o + i + 1, o + i); }
  return geo(P, N, I);
}
// one puff of leaves: a ball with bumps
export const flame = () => new THREE.LatheGeometry([[0, 0], [0.34, 0.06], [0.5, 0.26], [0.4, 0.52], [0.17, 0.8], [0, 1]].map(p => new THREE.Vector2(...p)), 9);
export function puff(lite) { if (lite) { const g = new THREE.IcosahedronGeometry(1.08, 0); g.setAttribute('normal', g.attributes.position.clone()); g.normalizeNormals(); return g; } const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.13 * Math.sin(v.x * 5.1 + 1.3) * Math.sin(v.y * 4.7 + 0.4) + 0.1 * Math.sin(v.z * 6.3 + v.x * 3.0); p.setXYZ(i, v.x * k, v.y * k * 0.94, v.z * k); } return g; }

// a whole crown in one piece: a core and tufts all over it, shaded as one round thing so only the outline is ragged
export function crown(lite) {
  const K = lite ? 11 : 24, big = lite ? 1.4 : 1;
  const P = [], N = [], add = (g, s, c, q) => { const p = g.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiplyScalar(s).add(c); n.copy(v).sub(q).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); } }, V = (x, y, z) => new THREE.Vector3(x, y, z), core = new THREE.IcosahedronGeometry(1, lite ? 0 : 1), tuft = new THREE.IcosahedronGeometry(1, 0), O = V(0, -0.1, 0);
  add(core, 0.72, V(0, 0, 0), O); for (let i = 0; i < K; i++) { const y = 1 - (i + 0.5) / K * 1.72, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), q = (0.3 + 0.09 * Math.sin(i * 5.3)) * big, k = 0.7 + 0.1 * Math.sin(i * 3.1); add(tuft, q, V(Math.cos(a) * r * k * 1.05, y * k * 0.94, Math.sin(a) * r * k * 1.05), O); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}

// ---------- pictures ----------
// a soft round glow without a visible edge or a hard centre
export function glowTex(canvas, tex, top = 1) { const c = canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) { const k = i / 12; g.addColorStop(k, `rgba(255,255,255,${(top * Math.exp(-4.2 * k * k) * (1 - k * k)).toFixed(3)})`); } x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c); }
// the ground of a price sign, also used by the recap
export function signGround(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2458'); g.addColorStop(1, '#10163a'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
// a heap of round puffs, light on top and dissolving at the bottom
export function cloudTex(canvas, tex) { const c = canvas(512, 256), x = c.getContext('2d'), B = [[90, 176, 46], [150, 146, 62], [222, 112, 84], [300, 126, 76], [368, 154, 58], [424, 180, 42], [256, 170, 70], [190, 180, 56], [330, 184, 54]]; x.fillStyle = '#fff'; for (const [a, b, r] of B) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-atop'; for (const [a, b, r] of B) { const g = x.createRadialGradient(a - r * 0.2, b - r * 0.5, r * 0.1, a, b, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(176,186,236,.28)'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 20, 0, 232); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.45, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); return tex(c); }
export function dropTex(canvas, tex) { const c = canvas(32, 64), x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(16, 8); x.quadraticCurveTo(24, 34, 24, 44); x.arc(16, 44, 8, 0, Math.PI); x.quadraticCurveTo(8, 34, 16, 8); x.fill(); const s = canvas(64, 64); s.getContext('2d').drawImage(c, 16, 0); return tex(s); }

// ---------- the sky: a gradient, round stars that twinkle, and banks of cumulus drawn as overlapping circles ----------
export function createDome(scene, lite) {
  const u = { low: { value: new THREE.Color() }, high: { value: new THREE.Color() }, stars: { value: 1 }, cloud: { value: 0.6 }, day: { value: 0 }, heat: { value: 0 }, t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, defines: lite ? {} : { CLOUDS: 1 },
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.999999; }',
    fragmentShader: `varying vec3 d; uniform vec3 low, high; uniform float stars, cloud, day, heat, t;
      float h1(float n) { return fract(sin(n * 91.345) * 43758.545); } float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      #ifdef CLOUDS
      // how deep inside a bank of clouds the point p lies (in cells, n cells around the horizon); every cell carries two or three round puffs, slow waves pile them up and leave gaps
      float bank(vec2 p, float n, float seed) { float c = floor(p.x), best = -9.0; for (float i = -1.0; i <= 1.0; i++) { float k = mod(c + i, n), a = k / n * 6.28318, env = smoothstep(-.3, 1.2, sin(a * 3.0 + seed) + .7 * sin(a * 7.0 + seed * 2.0)); if (env < .02) continue; float h = h1(k * 3.1 + seed), r = (.6 + .34 * h1(k + seed)) * smoothstep(0.0, .3, env); vec2 o = vec2(p.x - (c + i + .5 + .3 * (h - .5)), p.y);
        best = max(best, r - length(o)); best = max(best, r * .95 - length(o - vec2(.12, .75 * env))); best = max(best, r * .8 - length(o - vec2(-.1, env * (1.0 + .9 * h)))); } return best; }
      #endif
      void main() { vec3 v = normalize(d); float y = max(v.y, 0.0), a = atan(v.x, -v.z) / 6.28318 + .5, e = asin(clamp(v.y, -1.0, 1.0)); vec3 c = mix(low, high, 1.0 - exp(-2.3 * y));
        c += (1.0 - day) * vec3(.075, .028, .085) * exp(-y * 6.0) * smoothstep(-.4, 1.0, dot(normalize(v.xz + 1e-4), vec2(.75, -.66)));      // a rosy glow on one side
        float s = 0.0; if (stars > .01) { vec2 g = vec2(a * 170.0, e * 27.0), id = floor(g), f = fract(g) - .5; f.x *= cos(e); float r = h2(id); if (r > .52) { vec2 o = (vec2(h2(id + 3.1), h2(id + 7.7)) - .5) * .7; float z = .045 + .085 * pow(h2(id + 1.3), 3.0); s = smoothstep(z, z * .35, length(f - o)) * (.65 + .35 * sin(t * (.6 + 1.6 * r) + r * 60.0)); } s *= stars * smoothstep(.02, .22, y); }
        if (heat < -.05) { float q = acos(clamp(dot(v, normalize(vec3(-.17, .15, -1.0))), -1.0, 1.0)), b = smoothstep(.05, .7, -heat); c += vec3(.5, .05, .04) * exp(-q * 5.0) * b; c = mix(c, vec3(1.0, .07, .045), smoothstep(.108, .104, q) * b); s *= 1.0 - smoothstep(.12, .11, q); }      // the red sun of a bad day
        if (heat > .05) { float g = smoothstep(.05, .7, heat), q = acos(clamp(dot(v, normalize(vec3(-.3, -.12, -1.0))), -1.0, 1.0)), k = (q - .56) / .085; if (k > 0.0 && k < 1.0) { vec3 r = clamp(abs(fract(vec3(.78 - k * .8) + vec3(0.0, .667, .333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); c += r * .3 * g * day * 1.4 * sin(k * 3.1416) * smoothstep(0.0, .06, y); }      // a rainbow
          float w = a * 40.0 + sin(a * 23.0 + t * .12) * 1.6, z = y - .16 - .05 * sin(a * 17.0 - t * .1); c += (1.0 - day) * g * mix(vec3(.1, .75, .45), vec3(.65, .25, .8), clamp(z * 3.0, 0.0, 1.0)) * smoothstep(0.0, .03, z) * exp(-max(z, 0.0) * 7.0) * (.35 + .25 * sin(w * 2.7) * sin(w * 1.1)); }      // northern lights
      #ifdef CLOUDS
        for (int i = 0; i < 3; i++) { float k = float(i), n = 116.0 - k * 22.0, w = 6.28318 / n, x = a * n + t * (.004 + .003 * k), base = .25 - k * .075, q = (e - base) / w, top = bank(vec2(x, q), n, 3.7 + k * 5.0), cov = smoothstep(0.0, .09, top) * smoothstep(-.4, 1.3, q); vec3 lit = mix(c, mix(low, vec3(1.0), .12 + day * .6) * (1.12 + .1 * k), .8); lit *= .94 + .12 * smoothstep(.4, .0, top); cov *= cloud * (.62 + .1 * k); c = mix(c, lit, cov); s *= 1.0 - cov; }
      #endif
        gl_FragColor = vec4(c + s * vec3(.85, .9, 1.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); o.frustumCulled = false; o.renderOrder = -1000; scene.add(o); return { mesh: o, u };
}

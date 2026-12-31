// The drawn look: thin ink lines around every shape, white and pale blue houses under slate roofs (green and red are kept for the market), green meadows with fields, mountains behind. ?look=old shows the city as it was before.
import * as THREE from 'three';
export const INK = new URLSearchParams(location.search).get('look') !== 'old';
const D = {      // the colours of the drawn city; the ones in city.js are the present look
  tints: ['#eef0ee', '#dfe5ea', '#cdd9e4', '#b9cad9', '#f2efe6', '#e4e1da', '#d8d6e0', '#c6cfda', '#e9ecf0', '#d3dde2'], roofs: ['#55749a', '#6a89ad', '#7f9ab6', '#48638a', '#98a9ba', '#7a80a4', '#b4bfca', '#5f7186'], flat: '#aeb2b8',
  wall: '#c2c1c4', sill: '#f3eee4', pane: '#36424f', land: '#67944a', stone: '#b3aa9c', quay: '#c4bbab', hill1: '#76a04f', hill2: '#6a934a', road: '#4a4b52', walk: '#bdb6ac', kerb: '#ebe4d8',
  wood: ['#5f9140', '#7ba84a', '#4d8040', '#96b654'], street: ['#6a9c44', '#84b04e', '#578c42', '#9cbc58', '#f29ab4'], tower: '#ead9bd', pod: '#a89274', trimroof: '#a89f92', grass: '#7ba04c', leaf: '#74a348', trim: '#ffdca0', rail: '#e8dcc4', top: '#e6d6b8', chim: '#8d97a6' };
// scenery that used to be lilac and steel blue: the same brightness, but stone, plaster and dark iron
export function warm(hex) { if (!INK) return hex; const c = new THREE.Color(hex), h = c.getHSL({}); if (h.h < 0.56 || h.h > 0.84 || h.s > 0.72) return hex; return '#' + c.setHSL(0.09, h.s * 0.32, Math.min(0.92, h.l * 1.04)).getHexString(); }
export const C = (k, was) => INK ? D[k] : was;
// Lines from the depth picture. One over the distance changes evenly across any flat surface, so where it does not there is an edge: an outline or a fold.
export function lines(out, scenePass, camera) {
  if (!INK) return; const u = Object.assign(out.uniforms, { uDepth: { value: null }, uPx: { value: [0, 0] }, uCam: { value: [1, 600, 0.0005] } }), m = out.material, draw = scenePass.render;
  scenePass.render = function (r, w, read, ...a) { draw.call(this, r, w, read, ...a); const s = Math.max(1, Math.round(read.height / 950)); u.uDepth.value = read.depthTexture; u.uPx.value = [s / read.width, s / read.height]; u.uCam.value = [camera.near, camera.far, 2 * Math.tan(camera.fov * Math.PI / 360) / read.height * s]; };
  const i = m.fragmentShader.lastIndexOf('}'); m.fragmentShader = m.fragmentShader.slice(0, i).replace('varying vec2 vUv;', `varying vec2 vUv; uniform highp sampler2D uDepth; uniform vec2 uPx; uniform vec3 uCam;
  float near1(vec2 o) { return (1.0 - texture2D(uDepth, vUv + o * uPx).x * (uCam.y - uCam.x) / uCam.y) / uCam.x; }`) + `
  { float c = near1(vec2(0.0)), a = near1(vec2(1, 0)) + near1(vec2(-1, 0)) - 2.0 * c, b = near1(vec2(0, 1)) + near1(vec2(0, -1)) - 2.0 * c, k = 1.0 / (c * uCam.z), z = 1.0 / c;
    float e = -min(a, b) * k, f = max(a, b) * k;      // e: outlines and outer corners, on the near side only so the line stays thin; f: inner corners
    float ink = max(smoothstep(1.0, 3.0, e), .7 * smoothstep(1.2, 3.0, f) * (1.0 - smoothstep(12.0, 30.0, f))) * mix(.9, .2, smoothstep(50.0, 170.0, z)) * step(z, uCam.y * .9); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(.2, .13, .12) + vec3(.035, .02, .025), ink); } }`;
}

// ---------- the country behind the city ----------
const CROPS = [['#c9b25a', '#b89d48'], ['#8fb04c', '#7c9c40'], ['#d8c070', '#c4aa58'], ['#6f9a44', '#5f883a'], ['#a8854e', '#94733f'], ['#b4c45c', '#9cae4c']];
// where nothing else may stand: x along the shore, d up the hill
export function country(rnd) {
  const F = []; for (let i = 0; i < 90 && F.length < 26; i++) { const w = 7 + 6 * rnd(), l = 6 + 7 * rnd(), f = { x: -84 + 168 * rnd(), d: 13 + 40 * rnd(), w, l, c: CROPS[Math.floor(rnd() * CROPS.length)] }; if (Math.abs(f.x - 6) < w / 2 + 3 || Math.abs(stream(f.d) - f.x) < w / 2 + 5 || F.some(g => Math.abs(g.x - f.x) < (g.w + w) / 2 + 0.8 && Math.abs(g.d - f.d) < (g.l + l) / 2 + 0.8)) continue; F.push(f); }
  return { fields: F, taken: (x, d, r) => INK && (Math.abs(stream(d) - x) < 1.9 + r || F.some(f => Math.abs(f.x - x) < f.w / 2 + r && Math.abs(f.d - d) < f.l / 2 + r)) };
}
const stream = d => -30 + 5 * Math.sin(d * 0.13) + 2.4 * Math.sin(d * 0.31 + 1);
export function buildCountry({ fields }, Soup, h, z0, world, leaf, instanced) {      // h(x, d): height of the hill; z0(x): where the hill begins
  const S = new Soup(), V = (x, d, up) => [x, h(x, d) + up, z0(x) - d], C3 = c => new THREE.Color(c), up = 0.32, hedge = [], hc = [];
  for (const f of fields) { const n = Math.round(f.w / 0.55), m = Math.ceil(f.l / 1.3), [a, b] = f.c.map(C3); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = f.x - f.w / 2 + f.w * i / n, x1 = x + f.w / n, d = f.d - f.l / 2 + f.l * j / m, d1 = d + f.l / m; S.quad(V(x, d, up), V(x1, d, up), V(x1, d1, up), V(x, d1, up), i % 2 ? a : b); }
    for (let k = 0; k < 2 * (f.w + f.l); k += 0.62) { const q = k % (2 * (f.w + f.l)), e = q < f.w ? [q, 0] : q < f.w + f.l ? [f.w, q - f.w] : q < 2 * f.w + f.l ? [2 * f.w + f.l - q, f.l] : [0, 2 * (f.w + f.l) - q], x = f.x - f.w / 2 + e[0], d = f.d - f.l / 2 + e[1]; if (Math.sin(k * 0.8 + f.x) > 0.75) continue; hedge.push([x, h(x, d) + 0.3, z0(x) - d, 0.4, 0.42, 0.4]); hc.push(C3(['#557f36', '#6b9440'][hedge.length % 2])); } }
  const bank = C3('#cdbd92'), wet = C3('#4f9fc4'), foam = C3('#a9d8e6'); for (let i = 0; i < 90; i++) { const d = i * 0.7, d1 = d + 0.7, x = stream(d), x1 = stream(d1); for (const [w, up, c] of [[1.45, 0.22, bank], [0.95, 0.3, i % 7 === 3 ? foam : wet]]) S.quad(V(x - w, d, up), V(x + w, d, up), V(x1 + w, d1, up), V(x1 - w, d1, up), c); }
  S.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); instanced(leaf[0], leaf[1], hedge, hc);
}
// three ranges of mountains, each paler than the one before it, the last with snow on top; they take their colour from the air
export function buildMountains(scene, world, base) {
  [[235, 34, 26, 0.42, 3], [290, 50, 38, 0.3, 11], [345, 78, 60, 0.2, 23]].forEach(([d, y, amp, k, seed], n) => { const N = 150, P = [], K = [], I = [], X = 460, top = i => { const t = i / N * 2 * X; return y + amp * (0.5 * Math.sin(t * 0.021 + seed) + 0.3 * Math.sin(t * 0.053 + seed * 2) + 0.28 * Math.abs(Math.sin(t * 0.097 + seed)) + 0.1 * Math.sin(t * 0.31 + seed)); };
    for (let i = 0; i <= N; i++) { const x = -X + 2 * X * i / N, h = top(i), snow = n === 2 ? Math.max(0, h - y * 0.98) * (0.55 + 0.3 * Math.sin(i * 2.1)) : 0; for (const [yy, c] of [[h, snow > 0 ? 1 : 0], [h - snow, snow > 0 ? 1 : 0], [h - snow - 0.01, 0], [-10, 0]]) { P.push(x, yy, base - d); K.push(c, c, c); } if (i) for (let j = 0; j < 3; j++) { const a = (i - 1) * 4 + j, b = i * 4 + j; I.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const air = { value: new THREE.Color() }, rock = { value: new THREE.Color() }, m = new THREE.ShaderMaterial({ uniforms: { air, rock }, side: THREE.DoubleSide, vertexShader: 'attribute vec3 color; varying float s; void main() { s = color.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 air, rock; varying float s; void main() { gl_FragColor = vec4(mix(rock, min(vec3(1.0), air * 1.25 + .12), step(.5, s)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.onBeforeRender = () => { const f = scene.fog.color; air.value.copy(f); const l = f.r * 0.3 + f.g * 0.5 + f.b * 0.2; rock.value.setRGB(l * 0.32, l * 0.5, l * 0.52).lerp(f, 1 - k * 1.6); }; world.add(o); });
}

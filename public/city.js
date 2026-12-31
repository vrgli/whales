// The live market city. Each token is a tower; its sign, lights and weather follow the price.
import * as soft from './soft.js';      // first: it changes the shaders everything else is built from
import { createAds } from './ads.js';
import { createCinema } from './cinema.js';
import { createWidgets } from './widgets.js';
import { createEdit } from './edit.js';
import { createPhoto } from './photo.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createStunts } from './stunts.js';
import { C as K, INK as DRAWN, lines, warm, country, buildCountry, buildMountains } from './ink.js';
import { createAlerts } from './alerts.js';
import { createSky } from './sky.js';
import * as toon from './toon.js';
import { dress, detail, softBox } from './details.js';
import { createFestive } from './festive.js';
import { createAudio } from './audio.js';
import { createWhales, createSpot, createDirector, createShare, bindControls, usd } from './show.js';
import { createReplay, recapSign } from './recap.js';
import { createWallet } from './wallet.js';

const Q = new URLSearchParams(location.search), PUB = document.documentElement.hasAttribute('data-public');      // the public page: look and take photos, no accounts, no editing
let IDS = Q.get('ids') || '';
// a customised city: fixed lots, each with a token and optionally a building style and a sign font, plus four extra lots
let CITY = null;
// the data sets the city can show: what a tower's size means, how much trading counts as busy, how big a move has to be before it shows, and from which move on the bars beside a tower are full
const SETS = {
  coins: { name: 'Coins', size: 'Market cap', busy: [2.1, 1.4], move: [3, 10], big: 5, sky: 1 },
  memes: { name: 'Memes', size: 'Market cap', busy: [2.1, 1.4], move: [3, 10], big: 5, sky: 1 },
  perps: { name: 'Perps', size: 'Open interest', busy: [0.5, 1.7], move: [3, 10], big: 5, sky: 1 },
  stocks: { name: 'Stocks', size: 'Open interest', busy: [0.5, 1.7], move: [1, 4], big: 2, sky: 2.5 } };      // stocks move less than coins, so smaller moves count
const PURSE = !PUB || document.documentElement.hasAttribute('data-wallet');
if (PURSE) SETS.wallet = { name: 'Wallet', size: 'Value held', busy: [2.1, 1.4], move: [3, 10], big: 5, sky: 1 };      // the coins one address holds; on the public page only where the build switches it on
let WALLET = !PURSE ? '' : (Q.get('wallet') || '').trim().slice(0, 900), purse = null;
let SET = WALLET ? 'wallet' : Object.hasOwn(SETS, Q.get('set') || '') && Q.get('set') !== 'wallet' && !Q.has('ids') && !Q.has('city') ? Q.get('set') : 'coins', KEPT = [null, Q.get('ids') || ''], T1, T2;
const bands = () => { [T1, T2] = SETS[SET].move; T1 = Math.abs(+Q.get('t1')) || T1; T2 = Math.abs(+Q.get('t2')) || T2; }; bands();
const query = (path, more = '') => './api/' + path + '?' + (SET === 'coins' ? (IDS ? 'ids=' + encodeURIComponent(IDS) : '') : 'set=' + SET + (SET === 'wallet' ? '&wallet=' + encodeURIComponent(WALLET) : '')) + more;
const held = v => v >= 1e6 ? usd(v) : fmtPrice(Math.max(0.01, v)), face = t => SET === 'wallet' ? held(t.mcap) : fmtPrice(t.price);      // what a price sign says: in a wallet, what the holding is worth
const DEMO = Q.has('demo');
const BCOL = ['#ff1f1a', '#ff2a22', '#ff3329', '#16e06a', '#12ec66', '#00e65f'];   // reds fall, greens rise
// The colour of a move: one vivid green, one vivid red, never paler or darker. How big the move is shows in how much of the building joins in:
// always the sign, ledges and bars; from half a big move the roof, domes and plants; from a big move the walls, trims and foot as well.
const MOVE = (() => {
  const S = [{ hex: '#ff2a22', wall: '#ff7468', part: '#f0342a', trim: '#ff6a5c', pod: '#b02a26', t: [] }, { hex: '#12ec66', wall: '#74e89e', part: '#12c45c', trim: '#7af2a6', pod: '#0f8a48', t: [] }];
  const NONE = { roof: K('trimroof', '#7a78a8'), trim: '#fff2e4', pod: K('pod', '#6f62a0'), tile: '#a89a94', leaf: '#dcc79c' }, step = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  return ch => { const i = Math.round(Math.min(1, Math.abs(ch) / SETS[SET].big) * 10), s = S[ch >= 0 ? 1 : 0]; if (s.t[i]) return s.t[i];
    const some = step(3, 5, i), all = step(8, 10, i), mix = (a, b, q) => new THREE.Color(a).lerp(new THREE.Color(b), q);
    return s.t[i] = { up: ch >= 0, hex: s.hex, sig: toon.signal(s.hex), css: toon.signalCss(s.hex), wall: mix('#ffffff', s.wall, all), roof: mix(NONE.roof, s.part, some), trim: mix(NONE.trim, s.trim, all), pod: mix(NONE.pod, s.pod, all), tile: mix(NONE.tile, s.part, some), leaf: mix(NONE.leaf, s.part, some) }; };
})();
const band = c => c < -T2 ? 0 : c < -T1 ? 1 : c < 0 ? 2 : c < T1 ? 3 : c < T2 ? 4 : 5;
let YAWC = 20 * Math.PI / 180, EL = 36 * Math.PI / 180;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const stat = document.getElementById('stat');

// green and red belong to the market: is this colour one of them, and the same colour as sand if so
const claims = c => { const h = c.getHSL({}), d = h.h * 360; return h.s > 0.2 && (d < 26 || d > 328 || d > 72 && d < 188); };
const plain = c => { if (claims(c)) { const h = c.getHSL({}); c.setHSL(38 / 360, h.s * 0.75, h.l); } return c; };

// ---------- renderer ----------
// light mode for televisions and other small-memory devices: fewer pixels, no glow pass, no smoothing; ?tv=1 forces it, ?tv=0 turns it off
const LITE = window.__lite = new URLSearchParams(location.search).has('tv') ? new URLSearchParams(location.search).get('tv') !== '0' : /SMART-TV|SmartTV|Tizen|Web0S|WebOS|BRAVIA|HbbTV|NetCast|VIDAA|Roku|AFT[A-Z]|Android TV|Hisense|TV Safari/i.test(navigator.userAgent);
// touch devices (phones, tablets) keep the full look but do without what costs a mobile graphics chip most: a lamp per tower, dense trees, constant repainting of windows. ?light=1 forces it, ?light=0 turns it off
const ASK = new URLSearchParams(location.search).get('light'), MID = !LITE && (ASK ? ASK !== '0' : matchMedia('(pointer: coarse)').matches), EASY = LITE || MID; toon.flat.on = EASY;
const renderer = new THREE.WebGLRenderer({ antialias: !LITE && !MID, powerPreference: LITE ? 'default' : 'high-performance' });
renderer.setPixelRatio(LITE ? Math.min(1, 1280 / innerWidth) : Math.min(devicePixelRatio || 1, 2, MID ? Math.max(1, Math.sqrt(1.5e6 / (innerWidth * innerHeight))) : 2));
renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = 1.9;      // the soft curve in soft.js
document.body.appendChild(renderer.domElement); renderer.domElement.addEventListener('webglcontextlost', () => { document.getElementById('stat').textContent = 'This device ran out of graphics memory. Reload to try again.'; });
const scene = new THREE.Scene();
const SKY = new THREE.Color('#33459c'); scene.background = SKY.clone(); scene.fog = new THREE.FogExp2(SKY.getHex(), 0.0075);
const camera = new THREE.PerspectiveCamera(26, 1, 1, 600);
// smoothed edges on ordinary screens; phones have so many pixels that they do without
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, samples: !LITE && (devicePixelRatio || 1) < 1.5 && soft.canSmooth(renderer) ? 4 : 0, depthTexture: new THREE.DepthTexture(256, 256, THREE.UnsignedIntType) }));
composer.renderTarget2.depthTexture = new THREE.DepthTexture(256, 256, THREE.UnsignedIntType);      // a clone would share its image with the first one
// the last touch of the drama: in a bad market muted colours turn to steel and the corners go dark, while strong reds and greens (the data) stay as they are; a good market warms the picture
const HEAT = { value: 0 }; function finish(out) { out.uniforms.uHeat = HEAT; const m = out.material, i = m.fragmentShader.lastIndexOf('}'); m.fragmentShader = m.fragmentShader.slice(0, i).replace('varying vec2 vUv;', 'varying vec2 vUv; uniform float uHeat;') + `
  float bd = max(0.0, -uHeat), gd = max(0.0, uHeat); vec3 k = gl_FragColor.rgb; float hi = max(k.r, max(k.g, k.b)), sat = hi - min(k.r, min(k.g, k.b)), l = dot(k, vec3(.3, .55, .15)), soft = 1.0 - smoothstep(.3, .62, sat); vec2 q = vUv - .5; float edge = smoothstep(.34, .78, length(q));
  k = mix(k, vec3(l) * vec3(.96, .98, 1.1), .42 * bd * soft); k = mix(k, k * k * (3.0 - 2.0 * k), .3 * bd); k *= 1.0 - .5 * bd * edge; k = mix(k, k * vec3(1.05, 1.015, .93) + vec3(.012, .006, 0.0), gd * soft); gl_FragColor.rgb = k; }`; }
const scenePass = new RenderPass(scene, camera); composer.addPass(scenePass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.7, 0.9); composer.addPass(bloom);
{ const out = new OutputPass(); Object.defineProperty(out, 'needsSwap', { get: () => !out.renderToScreen }); composer.addPass(out); lines(out, scenePass, camera); finish(out); }      // drawing to the screen leaves nothing to swap: one picture buffer is enough
const hemi = new THREE.HemisphereLight(0x6f7dff, 0x0a0a22, 1.5); scene.add(hemi);
const app = {};      // shared with the sky, festival, sound and show modules
const moon = new THREE.DirectionalLight(0x8fa0ff, 1.1); moon.position.set(-30, 50, 40); scene.add(moon, moon.target);

// ---------- small helpers ----------
const mats = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o })), Object.keys(o).every(q => q === 'roughness') && (mats.get(k).userData.flat = 'std');
  return mats.get(k);
}
function neon(color, k = 2.2, o = {}) {
  const key = 'n' + color + k + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o })), Object.keys(o).length || (mats.get(key).userData.flat = 'lit');
  return mats.get(key);
}
const geos = new Map();
function boxGeo(w, h, d) {
  const k = [w, h, d].map(v => v.toFixed(3)).join();
  if (!geos.has(k)) { const g = LITE || Math.min(w, h, d) < 0.045 ? new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0) : soft.chunk(w, h, d); geos.set(k, g); }
  return geos.get(k);
}
function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 1 : 4; return t; }
const GLOW = soft.glowTex(canvas, tex), SMOKE = soft.glowTex(canvas, tex, 0.6), DROP = soft.dropTex(canvas, tex);
const SPHERE = new THREE.SphereGeometry(1, 18, 12);
function ball(parent, r, mat, x, y, z, sy = 1) { const m = new THREE.Mesh(r < 0.4 ? toon.BALL : SPHERE, mat); m.scale.set(r, r * sy, r); m.position.set(x, y, z); parent.add(m); return m; }
const amount = v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(4));
function fmtPrice(p) {
  if (p >= 1000) return '$' + Math.round(p).toLocaleString('en-US');
  if (p >= 1) return '$' + p.toFixed(2);
  if (p >= 0.01) return '$' + p.toFixed(4);
  const s = p.toPrecision(3); return '$' + (s.includes('e') ? Number(s).toFixed(10).replace(/0+$/, '') : s);
}
const rate = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(4) + '%';
const fmtCh = c => (c >= 0 ? '▲ +' : '▼ −') + Math.abs(c).toFixed(1) + '%';

// ---------- token identity: colour and rooftop emblem ----------
const TOKCOL = { GOLD: '#ffc93a', SILVER: '#cbd5e6', BTC: '#ff9a1a', ETH: '#8a8cff', SOL: '#b44dff', BNB: '#ffcc22', XRP: '#d8e2f0', DOGE: '#e8c060', ADA: '#3a7bff', AVAX: '#ff4a4a',
  LINK: '#3f6bff', HYPE: '#7dffd6', SUI: '#5ab8ff', PEPE: '#4caf50' };
function tokColor(sym) {
  if (TOKCOL[sym]) return TOKCOL[sym];
  let h = 0; for (const ch of sym) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h},80%,62%)`;
}
const glows = new Map(); function glowMat(color, k = 0.9) { const q = color + k; if (!glows.has(q)) glows.set(q, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.35, metalness: 0.4 })); return glows.get(q); }
function coinMesh(logoTex, color, r = 1, face0) {
  const side = glowMat(color, 0.7);
  const face = face0 || new THREE.MeshBasicMaterial({ map: logoTex || null, color: new THREE.Color(1.15, 1.15, 1.15) });
  const g = new THREE.CylinderGeometry(r, r, r * 0.16, 40), p = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ny = nrm.getY(i); if (Math.abs(ny) > 0.9) uv.setXY(i, 0.5 + ny * p.getX(i) / (2 * r), 0.5 - p.getZ(i) / (2 * r)); }   // keep the logo upright on both faces
  const m = new THREE.Mesh(g, [side, face, face]); m.rotation.x = Math.PI / 2; return m;
}
function emblem(tok) {
  const g = new THREE.Group(), c = tokColor(tok.sym), spin = new THREE.Group(); g.add(spin);
  let up = (t) => { spin.rotation.y = t * 0.7; spin.position.y = 1.35 + Math.sin(t * 1.3) * 0.08; };
  const S = tok.sym;
  if (S === 'ETH') {
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.25, 4), glowMat('#9aa0ff', 0.9)); top.position.y = 0.66;
    const bot = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.8, 4), glowMat('#5a5fd0', 0.7)); bot.rotation.x = Math.PI; bot.position.y = -0.44;
    spin.add(top, bot);
  } else if (S === 'SOL') {
    ['#19fb9b', '#8c6cf0', '#dc1fff'].forEach((col, i) => {
      const b = new THREE.Mesh(boxGeo(1.9, 0.34, 0.34), glowMat(col, 1.1)); b.position.set(i === 1 ? -0.12 : 0.12, -0.75 + i * 0.6, 0);
      b.geometry = b.geometry.clone(); const p = b.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + (p.getY(k) - 0.17) * (i === 1 ? -0.9 : 0.9));
      spin.add(b);
    });
  } else if (S === 'BNB') {
    const big = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), glowMat('#ffcc22', 1.0)); spin.add(big);
    [[1.05, 0, 0], [-1.05, 0, 0], [0, 1.05, 0], [0, -1.05, 0]].forEach(p => { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), glowMat('#ffdd55', 1.0)); s.position.set(...p); spin.add(s); });
  } else if (S === 'XRP') {
    [0.7, -0.7].forEach(a => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 2.0, 6, 14), glowMat('#e8f0ff', 0.9)); b.rotation.z = a; spin.add(b); });
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.06, 8, 40), glowMat('#7fb8ff', 1.2)));
  } else if (S === 'DOGE') {
    const m = glowMat('#f0c850', 0.75);
    const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.5, 6, 14), m); bar.rotation.z = Math.PI / 2; spin.add(bar);
    [[-0.95, 0.24], [-0.95, -0.24], [0.95, 0.24], [0.95, -0.24]].forEach(([x, y]) => ball(spin, 0.34, m, x, y, 0));
  } else if (S === 'ADA') {
    ball(spin, 0.4, glowMat('#3a7bff', 1.1), 0, 0, 0);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 6 + ring * 6; i++) {
      const a = i / (6 + ring * 6) * Math.PI * 2, r = 0.8 + ring * 0.45;
      ball(spin, 0.15 - ring * 0.05, glowMat('#8fb4ff', 1.2), Math.cos(a) * r, Math.sin(a) * r, 0);
    }
  } else if (S === 'AVAX') {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.7, 3), glowMat('#ff3b3b', 0.9)); a.position.set(-0.2, 0, 0);
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.85, 3), glowMat('#ff7a7a', 0.9)); b.position.set(0.85, -0.42, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.6, 3), glowMat('#ffffff', 0.8)); cap.position.set(-0.2, 0.56, 0);
    spin.add(a, b, cap);
  } else if (S === 'LINK') {
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 6, 6), glowMat('#3f6bff', 1.1)));
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 6), glowMat('#9fb6ff', 1.2)));
  } else if (S === 'HYPE') {
    spin.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.72, 0.17, 90, 10, 2, 3), glowMat('#7dffd6', 0.95)));
  } else if (S === 'SUI') {
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20, a = t * Math.PI; pts.push(new THREE.Vector2(Math.sin(a) * 0.75 * (1 - t * 0.55) * (t < 0.5 ? 1 : 1 + (0.5 - t) * 0.4), -0.8 + t * 2.1)); }
    spin.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), glowMat('#4da2ff', 0.9)));
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 8, 40), glowMat('#bfe3ff', 1.2)).rotateX(Math.PI / 2));
  } else if (S === 'PEPE') {
    const gm = glowMat('#4caf50', 0.6);
    ball(spin, 0.95, gm, 0, 0, 0, 0.78);
    [-0.42, 0.42].forEach(x => { ball(spin, 0.36, gm, x, 0.62, 0.25); ball(spin, 0.27, glowMat('#ffffff', 0.9), x, 0.66, 0.42); ball(spin, 0.12, M('#000000'), x, 0.66, 0.66); });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 20, Math.PI), glowMat('#b3402a', 0.8)); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.12, 0.72); spin.add(mouth);
    up = (t) => { spin.rotation.y = Math.sin(t * 0.8) * 0.7; spin.position.y = 1.25 + Math.abs(Math.sin(t * 2.2)) * 0.22; };
  } else {   // BTC and any token without a custom emblem: a turning coin with its logo, small coins in orbit
    const big = coinMesh(tok.logoTex, c, 1.05); spin.add(big);
    const orbit = new THREE.Group(); g.add(orbit);
    for (let i = 0; i < 5; i++) { const m = coinMesh(tok.logoTex, c, 0.24, big.material[1]); const a = i / 5 * Math.PI * 2; m.position.set(Math.cos(a) * 1.6, 1.35 + Math.sin(a * 2) * 0.2, Math.sin(a) * 1.6); orbit.add(m); } toon.join(orbit);
    up = (t) => { spin.rotation.y = t * 0.9; spin.position.y = 1.4 + Math.sin(t * 1.3) * 0.08; orbit.rotation.y = -t * 0.5; };
  }
  box(g, 0.9, 0.22, 0.9, M('#2a2f55', { roughness: 0.4 }), 0, 0, 0); toon.join(spin);
  return { group: g, update: up };
}

// ---------- shared geometry and textures ----------
const TC = 8, TF = 16, CW = 48, CH = 54, WX = 0.95, WY = 1.05;           // window tile: 8 columns by 16 floors, repeated over every wall; WX by WY is the size of one window with its wall
function prism(n, w, d, h, taper = 1) {              // 4 = box, 6 = hexagon, 24 = round; taper narrows the top
  const r = n === 4 ? Math.SQRT1_2 : n === 6 ? 0.5 / Math.cos(Math.PI / 6) : 0.5;
  if (n === 4 && !LITE) return soft.block(w, d, h, 4 * Math.max(2, Math.round((w + d) / 2 / WX)) / TC, Math.max(1, Math.round(h / WY)) / TF, taper);
  let g = new THREE.CylinderGeometry(r * taper, r, h, n, taper === 1 ? 1 : 6);
  if (n === 4) g.rotateY(Math.PI / 4); if (n === 6) g.rotateY(Math.PI / 6);
  g.scale(w, 1, d); g.translate(0, h / 2, 0);
  const cols = n === 4 ? 4 * Math.max(2, Math.round((w + d) / 2 / WX)) : n === 6 ? 6 * Math.max(1, Math.round(Math.PI * (w + d) / 2 / 6 / WX)) : Math.max(6, Math.round(Math.PI * (w + d) / 2 / WX));
  const fl = Math.max(1, Math.round(h / WY)), uv = g.attributes.uv, side = (n + 1) * (taper === 1 ? 2 : 7);
  for (let i = 0; i < side; i++) uv.setXY(i, uv.getX(i) * cols / TC, uv.getY(i) * fl / TF);
  if (n <= 8) { g = g.toNonIndexed(); g.computeVertexNormals(); }
  return g;
}
const CHEVC = (() => { const c = canvas(64, 64), x = c.getContext('2d');   x.strokeStyle = '#fff'; x.lineWidth = 17; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(11, 47); x.lineTo(32, 20); x.lineTo(53, 47); x.stroke(); return c; })();
const BARGEO = new THREE.PlaneGeometry(0.6, 1);
const HEADGEO = (() => { const s = new THREE.Shape(); s.moveTo(-0.44, 0); s.lineTo(0.44, 0); s.quadraticCurveTo(0.72, 0.02, 0.56, 0.26); s.lineTo(0.16, 0.8); s.quadraticCurveTo(0, 0.98, -0.16, 0.8); s.lineTo(-0.56, 0.26); s.quadraticCurveTo(-0.72, 0.02, -0.44, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -0.02); return g; })();
const CONE = soft.flame();      // a round flame
const DARK = M(warm('#2a3274')), INK = '#141a40';      // INK: the ground of every sign and board

// ---------- sign fonts (all SIL Open Font Licence, served from here) ----------
export const FONTS = { standard: { name: 'Standard', f: 'system-ui, "Segoe UI", Roboto', k: 1, dy: 0 }, poster: { name: 'Poster', f: '"PC Poster"', k: 1.22, dy: 0.05 }, pixel: { name: 'Pixel', f: '"PC Pixel"', k: 0.72, dy: 0.05 }, script: { name: 'Script', f: '"PC Script"', k: 0.92, dy: -0.02 },
  future: { name: 'Future', f: '"PC Future"', k: 0.88, dy: 0.02 }, classic: { name: 'Classic', f: '"PC Classic"', k: 1, dy: -0.02 }, signboard: { name: 'Signboard', f: '"PC Signboard"', k: 0.86, dy: 0.02 }, terminal: { name: 'Terminal', f: '"PC Terminal"', k: 1.08, dy: 0.02 }, comic: { name: 'Comic', f: '"PC Comic"', k: 1.08, dy: 0.03 } };
// ---------- weather over a tower (one per band) ----------
function fxFire(tw) {
  const g = new THREE.Group(), flames = [];
  const fm = [new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5216').multiplyScalar(1.15) }), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb838').multiplyScalar(1.2) })];
  const mk = (x, y, z, s, k) => { const m = new THREE.Mesh(CONE, fm[k]); m.position.set(x, y, z); m.userData = { s, ph: rnd(6.28), sp: rnd(6, 11) }; g.add(m); flames.push(m); };
  for (let i = 0; i < 9; i++) mk(rnd(-1, 1) * tw.rw, tw.top, rnd(-1, 1) * tw.rd, rnd(1.3, 2.4), 0);
  for (let i = 0; i < 6; i++) mk(rnd(-0.7, 0.7) * tw.rw, tw.top, rnd(-0.7, 0.7) * tw.rd + 0.15, rnd(0.8, 1.4), 1);
  for (let i = 0; i < 4; i++) { const x = rnd(-0.42, 0.42) * tw.w, y = rnd(tw.base + 0.5, Math.max(tw.base + 0.8, tw.st - 3.6)); mk(x, y, tw.sz + 0.1, rnd(0.6, 0.95), 0); mk(x, y, tw.sz + 0.22, 0.45, 1); }
  for (let i = 0; i < 4; i++) { const z = rnd(-0.35, 0.35) * tw.d, y = rnd(tw.base + 1, tw.st - 0.8); mk(tw.hw + 0.08, y, z, rnd(0.6, 1.0), 0); mk(tw.hw + 0.2, y, z, 0.45, 1); }
  for (let i = 0; i < 5; i++) mk(rnd(-1, 1) * tw.w * 0.5, tw.st + 0.1, rnd(-1, 1) * tw.d * 0.45, rnd(0.8, 1.4), i % 2);
  const N = 60, pos = new Float32Array(N * 3), P = [];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.5, map: GLOW, color: new THREE.Color('#ffb040').multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; g.add(pts);
  for (let i = 0; i < N; i++) P.push({ x: rnd(-1, 1) * tw.rw, z: rnd(-1, 1) * tw.rd, y: rnd(0, 6), v: rnd(1.5, 3.5), sw: rnd(6.28) });
  const smokes = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE, color: 0x6a5c80, transparent: true, depthWrite: false, opacity: 0.5 }));
    s.userData = { t: i / 12 }; g.add(s); smokes.push(s);
  }
  const light = { color: 0xff5a10, dist: 26, at: [0, tw.top * 0.7, tw.d / 2 + 2.5], intensity: 0 };
  return { group: g, light, update(t, dt) {
    for (const m of flames) { const u = m.userData, a = Math.abs(Math.sin(t * u.sp + u.ph)), b = Math.sin(t * u.sp * 2.3 + u.ph * 3);
      m.scale.set(u.s * 0.6 * (1 + 0.12 * b), u.s * (0.7 + 0.45 * a + 0.12 * b), u.s * 0.6 * (1 - 0.12 * b)); m.rotation.z = 0.12 * b; }
    for (let i = 0; i < N; i++) { const p = P[i]; p.y += p.v * dt; if (p.y > 6) p.y = 0; pos[i * 3] = p.x + Math.sin(t * 3 + p.sw) * 0.3; pos[i * 3 + 1] = tw.top + 0.5 + p.y; pos[i * 3 + 2] = p.z; }
    geo.attributes.position.needsUpdate = true;
    for (const s of smokes) {
      const u = (s.userData.t + t * 0.09) % 1;
      s.position.set(Math.sin(u * 5 + s.userData.t * 9) * 0.5 + u * 1.2, tw.top + 2.4 + u * 7.5, 0); const sc = 1.6 + u * 3.6; s.scale.set(sc, sc, 1);
      s.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15));
    }
    light.intensity = 55 + Math.sin(t * 17) * 12 + Math.sin(t * 7.3) * 10;
  } };
}
function fxCloud(tw, storm) {
  const g = new THREE.Group(), cy = tw.top + 3.25;
  const cm = new THREE.MeshStandardMaterial({ color: storm ? 0x7076ae : 0xc6ccf6, emissive: storm ? 0x1c2050 : 0x39428e, emissiveIntensity: 1, roughness: 1 });
  const cloud = new THREE.Group(); g.add(cloud);
  [[-1.0, -0.04, 0.52], [-0.42, 0.2, 0.74], [0.32, 0.3, 0.86], [1.02, 0, 0.58], [0, -0.06, 0.7], [0.1, 0.0, 0.6]].forEach(([x, y, r], i) => ball(cloud, r, cm, x, y, i === 5 ? 0.5 : i === 4 ? -0.3 : 0, 0.86));
  toon.join(cloud); cloud.position.y = cy; cloud.scale.setScalar(storm ? 1.35 : 1.0);
  const N = storm ? 80 : 36, pos = new Float32Array(N * 3), D = [], sp = storm ? 1.5 : 1.1;
  for (let i = 0; i < N; i++) D.push({ x: rnd(-sp, sp), z: rnd(-0.7, 0.7), y: rnd(0, 2.6), v: rnd(4, 7) });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.34, map: DROP, color: '#b4e0ff', transparent: true, opacity: 0.9, depthWrite: false }));      // round drops
  rain.frustumCulled = false; g.add(rain);
  let bolt = null, flash = null, next = rnd(0.5, 2.5), on = 0;
  if (storm) {
    bolt = new THREE.Group(); const bm = neon('#fff36a', 3.2);
    [[0, 0, -0.3, -0.75], [-0.3, -0.75, 0.12, -0.8], [0.12, -0.8, -0.22, -1.7]].forEach(([x0, y0, x1, y1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), m = new THREE.Mesh(boxGeo(0.13, L, 0.06), bm);
      m.position.set(x0, y0, 0); m.rotation.z = Math.atan2(x1 - x0, -(y1 - y0)) + Math.PI; bolt.add(m);
    });
    bolt.scale.setScalar(1.3); bolt.position.set(0.25, cy - 0.4, 0.9); bolt.visible = false; g.add(bolt);
    flash = { color: 0xfff0a0, dist: 22, at: [0, cy - 1, 2], intensity: 0 };
  }
  return { group: g, light: flash, update(t, dt) {
    cloud.position.x = Math.sin(t * 0.5 + tw.seed) * 0.25; cloud.position.y = cy + Math.sin(t * 0.9 + tw.seed) * 0.08;
    for (let i = 0; i < N; i++) {
      const d = D[i]; d.y += d.v * dt; if (d.y > 2.6) d.y = 0;
      const x = d.x + cloud.position.x, y = cy - 0.35 - d.y;
      const o = i * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = d.z;
    }
    geo.attributes.position.needsUpdate = true;
    if (storm) {
      next -= dt; on -= dt;
      if (next <= 0) { on = 0.18; next = rnd(1.0, 3.5); bolt.position.x = rnd(-0.6, 0.7); bolt.scale.x = Math.random() < 0.5 ? -1.3 : 1.3; }
      bolt.visible = on > 0 && (on > 0.1 || on < 0.05); flash.intensity = bolt.visible ? 180 : 0;
    }
  } };
}
function sparkle(g, n, color, box3, size = 0.5) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([rnd(box3[0], box3[1]), rnd(box3[2], box3[3]), rnd(box3[4], box3[5])], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size, map: GLOW, color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const p = new THREE.Points(geo, m); p.frustumCulled = false; g.add(p);
  return (t) => { m.opacity = 0.55 + 0.45 * Math.sin(t * 3); p.position.y = (t * 0.6 % 1) * 0.9; };
}
function fxRise(tw) {
  const g = new THREE.Group(), sp = sparkle(g, 22, '#2cff7a', [-tw.w / 2 - 1, tw.w / 2 + 1, tw.top + 0.6, tw.top + 3.4, -tw.d / 2, tw.d / 2]);
  return { group: g, update(t) { sp(t); } };
}
function fxJackpot(tw) {
  const g = new THREE.Group(), sp = sparkle(g, 26, '#3dff8a', [-tw.w / 2 - 1, tw.w / 2 + 1, tw.top + 0.6, tw.top + 3.6, -tw.d / 2, tw.d / 2]);
  const beamM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#6dffa4').multiplyScalar(1.4), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.25, 60, 24, 1, true), beamM); beam.position.y = tw.top + 31; g.add(beam);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.1, 60, 12, 1, true), beamM.clone()); core.material.opacity = 0.13; core.position.y = tw.top + 31; g.add(core);
  const B = 3, PN = 46, pos = new Float32Array(B * PN * 3), col = new Float32Array(B * PN * 3), dirs = [];
  for (let i = 0; i < B * PN; i++) dirs.push(new THREE.Vector3().randomDirection());
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.5, map: GLOW, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; g.add(pts);
  const bc = [new THREE.Color('#2cff7a'), new THREE.Color('#d2ffdf'), new THREE.Color('#00e0a0')], org = [[-1.6, 3.6, 0.8], [1.5, 4.2, 0.4], [-0.1, 4.6, 1.1]];
  const light = { color: 0x4dff94, dist: 20, at: [0, tw.top + 3, tw.d / 2 + 2], intensity: 0 };
  return { group: g, light, update(t, dt) {
    sp(t); beamM.opacity = 0.05 + 0.025 * Math.sin(t * 2.2); beam.rotation.y = t * 0.2;
    for (let b = 0; b < B; b++) {
      const u = (t / 2.4 + b / B) % 1, r = (1 - Math.pow(1 - Math.min(1, u * 1.5), 3)) * 1.25, f = u < 0.1 ? u * 10 : Math.max(0, 1 - (u - 0.1) / 0.9);
      for (let i = 0; i < PN; i++) {
        const k = (b * PN + i), d = dirs[k];
        pos.set([org[b][0] + d.x * r, tw.top + org[b][1] + d.y * r - u * u * 0.5, org[b][2] + d.z * r], k * 3);
        col.set([bc[b].r * f * 1.8, bc[b].g * f * 1.8, bc[b].b * f * 1.8], k * 3);
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    light.intensity = 24 + 10 * Math.sin(t * 3.1);
  } };
}

// Fire, lightning and the light of a surge come from three lamps that always exist. Adding or removing a lamp makes the browser rebuild every
// material in the city, which showed as a stutter each time a tower changed its weather.
const LAMPS = (EASY ? [0] : [0, 1, 2]).map(() => { const l = new THREE.PointLight(0xffffff, 0, 22, 2); scene.add(l); return { l, tw: null }; });
function moveLamps() {
  for (const s of LAMPS) if (s.tw && (!s.tw.lamp || !towers.includes(s.tw))) { s.tw = null; s.l.intensity = 0; }
  for (const tw of towers) { if (!tw.lamp) continue; const s = LAMPS.find(q => q.tw === tw) || LAMPS.find(q => !q.tw); if (!s) continue; s.tw = tw; s.l.color.set(tw.lamp.color); s.l.distance = tw.lamp.dist; s.l.intensity = tw.lamp.intensity * tw.lampK; tw.bld.localToWorld(s.l.position.set(...tw.lamp.at)); }
}
const FX = [fxFire, tw => fxCloud(tw, true), tw => fxCloud(tw, false), null, fxRise, fxJackpot];

// curved tile roof with upturned corners; edge = a light tube following the eaves
function eaveGeo(w, d, h, over = 0.6, top = 0.2, lift = 0.4) {
  const m = 10, q = 5, P = [], I = [], ring = []; const pt = (s, p, t) => {
    const hx = (w / 2 + over) * (1 - t) + w / 2 * top * t, hz = (d / 2 + over) * (1 - t) + d / 2 * top * t, y = h * Math.pow(t, 1.45) + lift * Math.pow(Math.abs(p), 5) * (1 - t) * (1 - t);
    return s === 0 ? [p * hx, y, hz] : s === 1 ? [hx, y, -p * hz] : s === 2 ? [-p * hx, y, -hz] : [-hx, y, p * hz]; };
  for (let s = 0; s < 4; s++) { const o = P.length / 3;
    for (let j = 0; j <= q; j++) for (let i = 0; i <= m; i++) P.push(...pt(s, i / m * 2 - 1, j / q));
    for (let j = 0; j < q; j++) for (let i = 0; i < m; i++) { const a = o + j * (m + 1) + i, b = a + 1, c = a + m + 1, e = c + 1; I.push(a, b, e, a, e, c); }
    for (let i = 0; i < m; i++) ring.push(pt(s, i / m * 2 - 1, 0)); }
  const o = P.length / 3; for (let s = 0; s < 4; s++) P.push(...pt(s, -1, 1)); I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const E = [], r = 0.045; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / L * r, nz = -(b[0] - a[0]) / L * r;
    const c = (p, k) => k === 0 ? [p[0] + nx, p[1] - r, p[2] + nz] : k === 1 ? [p[0] + nx, p[1] + r, p[2] + nz] : k === 2 ? [p[0] - nx, p[1] + r, p[2] - nz] : [p[0] - nx, p[1] - r, p[2] - nz];
    for (let k = 0; k < 4; k++) E.push(...c(a, k), ...c(b, k), ...c(b, (k + 1) % 4), ...c(a, k), ...c(b, (k + 1) % 4), ...c(a, (k + 1) % 4)); });
  const edge = new THREE.BufferGeometry(); edge.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); return { geo, edge };
}
const tileMat = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 1, roughness: 0.7, side: THREE.DoubleSide });
const TILE = { teal: tileMat('#22b3a8', 0x062a2a), red: tileMat('#e07a3c', 0x2e1408), green: tileMat('#4ca57c', 0x0a2a22), slate: tileMat('#7a5fd0', 0x160e3a) };
// vertical shop signs for the side streets, in several languages
const BLADES = [['HOTEL', '#6affc0'], ['CAFÉ', '#ff8a5a'], ['BAR', '#ff7ac8'], ['24H', '#6ac8ff'], ['茶', '#ffd060'], ['KINO', '#7a9aff'], ['TACOS', '#ffb04a']].map(([s, col]) => {
  const c = canvas(64, 220), x = c.getContext('2d'); x.fillStyle = INK; x.beginPath(); x.roundRect(0, 0, 64, 220, 16); x.fill(); x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.roundRect(5, 5, 54, 210, 12); x.stroke(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 46px "Noto Sans CJK TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const n = [...s].length, st = Math.min(66, 190 / n); x.font = `800 ${Math.min(46, st * 1.02)}px "Noto Sans CJK TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`; [...s].forEach((ch, i) => x.fillText(ch, 32, 112 + (i - (n - 1) / 2) * st)); return new THREE.MeshBasicMaterial({ map: tex(c), alphaTest: 0.5, color: new THREE.Color(0.75, 0.75, 0.75), side: THREE.DoubleSide }); });

// ---------- a token tower on its own city block ----------
const WINC = ['#ffbf62', '#ffd080', '#ffad52', '#ffe0a2'];
// building styles by size rank: four in five are modern; every fifth or so is a historic style (domes, pagoda, gothic, classical, castle)
const ORDER = [15, 1, 13, 2, 12, 4, 17, 14, 6, 9, 5, 16, 7, 0, 18, 15, 13, 12, 2, 19, 14, 1, 16, 4, 11];
// trading activity: 24h volume against market cap, on a log scale, becomes the share of lit windows
// a window's place on the wall: rounded, and never quite the same size twice
const pane = (c, r) => { const j = (c * 7 + r * 13) % 5 - 2, k = (c * 11 + r * 5) % 3; return [c * CW + 9 + j * 0.4, r * CH + 9 + k * 0.6, CW - 18, CH - 22 - k * 0.6, [13, 13, 4, 4]]; };
// the foot of a tower lies in the blue of the street, its top catches the sky
// the paint on the walls follows the bars: green up from the street, red down from the roof, as far as the move goes
// Cracks: one drawing for all towers, laid around the corners of a building. The brighter a line, the earlier it opens, so a falling price makes them grow.
const CRACKT = (() => { const N = 512, c = canvas(N, N), x = c.getContext('2d'); let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'lighten';
  const line = (P, w, v) => { for (let k = 0; k < 5; k++) { x.strokeStyle = `rgb(${[0, 0, 0].fill(Math.round(255 * v * (0.55 + 0.45 * k / 4)))})`; x.lineWidth = w * (1.5 - k * 0.27); for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a + dx, b + dy) : x.moveTo(a + dx, b + dy)); x.stroke(); } } };
  const run = (a, b, dir, n, w, v, deep) => { const P = [[a, b]]; for (let i = 0; i < n; i++) { const d = dir + (i % 2 ? 1 : -1) * (0.35 + r() * 0.6), l = 14 + r() * 20; a += Math.cos(d) * l; b += Math.sin(d) * l; P.push([a, b]); if (deep && i && r() < 0.6) run(a, b, dir + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5), 2 + Math.floor(r() * 4), w * 0.6, v * 0.78, deep - 1); } line(P, w, v); };
  for (const [a, b, d, n, v] of [[90, 20, 1.35, 11, 1], [330, 210, 1.75, 11, 0.9], [210, 330, 1.2, 7, 0.72], [450, 60, 1.6, 7, 0.62], [20, 400, 1.5, 6, 0.55]]) run(a, b, d, n, 11, v, 2);
  const t = tex(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return { value: t }; })();
const footed = function (s) { s.uniforms.uCrackT = CRACKT; s.uniforms.uCrack = this.userData.crack; s.uniforms.uFoot = { value: this.userData.foot }; s.uniforms.uWash = this.userData.wash; s.uniforms.uTide = this.userData.tide; s.uniforms.uWork = this.userData.work; THREE.MeshStandardMaterial.prototype.onBeforeCompile.call(this, s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTY; varying vec2 vCr; uniform float uFoot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTY = (modelMatrix * vec4(position, 1.0)).y - uFoot; vCr = vec2(position.x + position.z, position.y) / 8.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTY; uniform vec3 uWash; uniform vec2 uTide; uniform vec2 uWork; varying vec2 vCr; uniform sampler2D uCrackT; uniform vec2 uCrack; float gCr = 0.0;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.74, .74, .9), vec3(1.08), smoothstep(0.0, 5.0, vTY));\n{ float k = smoothstep(-0.3, 0.3, (uTide.x - vTY) * uTide.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.4, .5, .1))), min(1.0, 1.6 * (1.0 - min(uWash.r, min(uWash.g, uWash.b)))) * k) * mix(vec3(1.0), uWash, k); }\nif (vTY < uWork.y) { float g = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, (vTY < uWork.x ? vec3(.42, .24, 1.0) : vec3(1.0, .66, .1)) * (.25 + g), .8); if (min(abs(vTY - uWork.x), uWork.y - vTY) < .09) diffuseColor.rgb = vec3(1.0, .95, .8); }\nif (uCrack.x > 0.0) { vec2 q = vCr + uCrack.y; float t = 1.0 - .8 * uCrack.x, lip = smoothstep(t - .06, t + .02, texture2D(uCrackT, q + vec2(.007, .007), -1.0).r); gCr = smoothstep(t - .06, t + .02, texture2D(uCrackT, q, -1.0).r); diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(1.0, .93, .86), lip * .6), vec3(.07, .03, .08), gCr); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - gCr;'); };
const litOf = t => { const k = t.mcap > 0 && t.vol > 0 ? (Math.log10(t.vol / t.mcap) + SETS[SET].busy[0]) / SETS[SET].busy[1] : 0.3; return 0.06 + 0.9 * Math.min(1, Math.max(0, k)); };
class Tower {
  constructor(tok, rank, dm, pos, h) {
    this.cell = pos; this.slot = pos.slot; this.font = FONTS[pos.st?.font] ? pos.st.font : 'standard'; this.arch = pos.st?.arch ?? null; this.grow = 1; this.hot = 0; if (this.font !== 'standard') document.fonts.load('40px ' + FONTS[this.font].f).then(() => this.drawSign()).catch(() => {});
    this.tok = tok; this.rank = rank; this.seed = rank * 1.7; this.t = dm.t; this.LW = dm.LW; this.LD = dm.LD;
    this.w = dm.w; this.d = dm.d; this.h = h; this.base = 1.15;
    this.group = new THREE.Group(); this.group.position.set(pos.x, pos.y, pos.z); this.group.rotation.y = pos.ry; scene.add(this.group);
    this.bld = new THREE.Group(); this.bld.position.z = -dm.LD / 2 + 0.7 + (dm.d + 0.45) / 2; this.group.add(this.bld);
    this.band = -1; this.finV = 0; this.flash = 0; this.fxs = []; this.lamp = null; this.lampK = 0; this.tints = new Map(); this.dir = 0; this.drawn = 0; this.emDirty = false; this.emAt = 0; this.wallDirty = this.details = false; this.pulse = rank; this.hop = 0; this.power = 0; this.litK = 1; this.lit0 = 1; this.rec = this.wall2 = null; this.recAt = -1; this.showAll = false; this.lotO = 0.3; this.shown = null; this.lean = 0; this.lit = litOf(tok); this.tw = 0;
    this.wallC = canvas(TC * CW, TF * CH); this.emisC = canvas(TC * CW, TF * CH);
    this.wallT = tex(this.wallC); this.emisT = tex(this.emisC); for (const t of [this.wallT, this.emisT]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    this.fmat = new THREE.MeshStandardMaterial({ map: this.wallT, emissiveMap: this.emisT, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.7 }); Object.assign(this.fmat.userData, { foot: pos.y, wash: { value: new THREE.Color(1, 1, 1) }, crack: { value: new THREE.Vector2(0, rank * 0.37 % 1) }, tide: { value: new THREE.Vector2(0, 1) }, work: { value: new THREE.Vector2(-9, -9) } }); this.fmat.onBeforeCompile = footed;
    this.wallCol = '#' + plain(new THREE.Color(tokColor(tok.sym))).lerp(new THREE.Color(K('tower', '#b0a4c0')), DRAWN ? 0.5 : 0.36).getHexString();
    if ((this.arch ?? ORDER[rank % ORDER.length]) === 21) this.wallCol = '#dcb88c';      // the temple is all sandstone
    this.roofM = new THREE.MeshStandardMaterial({ color: 0x5c5f88, roughness: 0.8 });
    this.trimM = new THREE.MeshStandardMaterial({ color: 0xfff2e4, emissive: 0x463a42, roughness: 0.7 });
    this.ringM = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.tileM = tileMat('#a89a94', 0x0c0a0a); this.leafM = new THREE.MeshStandardMaterial({ color: '#dcc79c', roughness: 0.9 });
    this.podM = new THREE.MeshStandardMaterial({ color: 0x4c559c, roughness: 0.7 });
    this.shopM = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    this.finT = tex(CHEVC); this.finT.wrapS = this.finT.wrapT = THREE.RepeatWrapping;
    this.finM = new THREE.MeshBasicMaterial({ map: this.finT, transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.headM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); this.finB = M('#1c2150');
    this.lotM = new THREE.MeshBasicMaterial({ map: GLOW, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = this.group, B = this.bld, { w, d, base } = this;
    box(g, dm.LW, 0.5, dm.LD, M(warm('#c2b5b0')), 0, -0.38, 0);
    // the block: coloured kerb, glow on the paving, a small plaza in front
    const BW = dm.LW, BD = dm.LD, hx = BW / 2 - 0.12, hz = BD / 2 - 0.12;
    { const k = new THREE.Mesh(soft.frame(2 * hx - 0.3, 2 * hz - 0.3, 0.24, 0.12, 0.3).rotateX(-Math.PI / 2), this.ringM); k.position.y = 0.11; g.add(k); }
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(BW + 3.4, BD + 3.4), this.lotM); lg.rotation.x = -Math.PI / 2; lg.position.y = 0.2; g.add(lg);
    this.plaza(rank);
    // podium with a shopfront
    box(B, w + 0.45, base - 0.18, d + 0.45, this.podM, 0, 0.18, 0);
    box(B, w + 0.52, 0.1, d + 0.52, this.ringM, 0, base - 0.07, 0);
    const fz = (d + 0.45) / 2;
    box(B, w * 0.62, 0.6, 0.05, this.shopM, -0.25, 0.3, fz + 0.02);
    for (let k = 1; k < 4; k++) box(B, 0.05, 0.6, 0.04, M('#5a4a6a'), -0.25 - w * 0.31 + k * w * 0.155, 0.3, fz + 0.05);
    box(B, 0.5, 0.72, 0.05, M('#2c3270'), w * 0.36, 0.2, fz + 0.03);
    box(B, 0.2, 0.66, 0.04, neon('#9fe8ff', 1.1), w * 0.36, 0.2, fz + 0.05);
    const aw = box(B, w * 0.66, 0.05, 0.42, M(pick(['#f0709c', '#62b8ea', '#f2b85a', '#66cf98'])), -0.25, 0.93, fz + 0.2); aw.rotation.x = 0.35;
    // the building itself
    this.st = base + h; this.top = this.st; this.sz = d / 2; this.hw = w / 2; this.rw = w * 0.36; this.rd = d * 0.36; this.embX = 0;
    { const a = this.arch ?? ORDER[rank % ORDER.length]; this.build(a); this.dressUp(a); this.own(); toon.bake(B, base, this.st - 3.3, a, LITE); }
    const { st, top, hw } = this;
    const mast = box(B, 0.06, 1.3, 0.06, M('#9aa0b8'), this.embX + this.rw * 0.9, top, -this.rd * 0.9);
    this.beacon = ball(B, 0.11, new THREE.MeshBasicMaterial({ color: 0xff3344 }), mast.position.x, top + 1.35, mast.position.z);
    // sign
    this.sw = w + 0.15; this.sh = 2.85; this.signC = canvas(768, Math.round(768 * this.sh / this.sw)); this.signT = tex(this.signC);
    this.signM = new THREE.MeshBasicMaterial({ map: this.signT, fog: false });
    this.sign = new THREE.Group(); this.sign.position.set(0, st - 0.2 - this.sh / 2, this.sz + 0.16); B.add(this.sign);
    box(this.sign, this.sw + 0.1, this.sh + 0.1, 0.12, DARK, 0, -this.sh / 2 - 0.05, -0.08); { const f = new THREE.Mesh(soft.frame(this.sw - 0.06, this.sh - 0.06, 0.18, 0.24, 0.24), this.ringM); f.position.z = -0.07; this.sign.add(f); }
    this.face = new THREE.Mesh(soft.panel(this.sw, this.sh, 0.26), this.signM); this.face.userData.tower = this; this.sign.add(this.face);
    // two bars flank the building and their length is the size of the move: green climbs from the street, red drops from the roof,
    // half a big move is half the tower; a big move fills the bar and opens the wings of its arrow. The rest is a thin rail
    const L = st - base - 0.9; 
    this.fins = [-1, 1].map(s => {
      const f = new THREE.Group(); f.position.set(s * (hw + 0.5), base, d / 2 - 0.15);
      box(f, 0.2, L, 0.08, this.finB, 0, 0, -0.03);
      const bk = box(f, 0.76, 1, 0.12, this.finB, 0, 0, -0.01), pl = new THREE.Mesh(BARGEO, this.finM), hd = new THREE.Mesh(HEADGEO, this.headM); pl.position.z = 0.06; hd.position.z = 0.07; f.add(pl, hd); f.userData = { bk, y0: bk.position.y, pl, hd, L };
      for (const k of [0.25, 0.75]) box(B, 0.9, 0.1, 0.1, this.trimM, s * (hw + 0.02), base + L * k, d / 2 - 0.2);
      B.add(f); return f;
    });
    // details for anyone who zooms in: a ticker above the shops, a 7-day chart on both side walls, a data board on the forecourt
    this.tickC = canvas(2048, 64); this.tickT = tex(this.tickC); this.tickT.wrapS = THREE.RepeatWrapping; this.tickT.repeat.x = w / (0.34 * 32); const tk = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.34), new THREE.MeshBasicMaterial({ map: this.tickT })); tk.position.set(0, base + 0.2, Math.max(this.sz, d / 2) + 0.14); B.add(tk); box(B, w + 0.06, 0.42, 0.06, DARK, 0, base - 0.01, tk.position.z - 0.05);
    this.chC = canvas(384, 384); this.chT = tex(this.chC); const cm = new THREE.MeshBasicMaterial({ map: this.chT }), cw = Math.min(d * 0.88, 2.5); for (const s of [-1, 1]) { const p = new THREE.Mesh(soft.panel(cw, cw, 0.2), cm); p.position.set(s * (hw + 0.12), st - 0.35 - cw / 2, -0.15); p.rotation.y = s * Math.PI / 2; B.add(p); box(B, 0.08, cw + 0.1, cw + 0.1, DARK, s * (hw + 0.07), st - 0.4 - cw, -0.15); }
    this.infC = canvas(400, 640); this.infT = tex(this.infC); const ix = dm.LW / 2 - 0.68, iz = dm.LD / 2 - 0.42; box(g, 1.1, 1.72, 0.1, DARK, ix, 0.2, iz); const ip = new THREE.Mesh(soft.panel(1.0, 1.6, 0.1), new THREE.MeshBasicMaterial({ map: this.infT })); ip.position.set(ix, 1.06, iz + 0.06); g.add(ip); box(g, 0.5, 0.12, 0.3, DARK, ix, 0.12, iz);
    // street glow, logo, emblem
    this.glow = new THREE.PointLight(0xffffff, 14, 12, 2); this.glow.position.set(0, 1.4, this.bld.position.z + d / 2 + 1.8); if (!EASY) g.add(this.glow);      // on light devices the glow on the paving stands in for it
    this.logoC = canvas(256, 256); tok.logoTex = tex(this.logoC); this.drawLogo(null);
    const img = new Image(); img.onload = () => { this.drawLogo(img); this.logo = img; this.drawSign(); }; img.src = './api/img/' + tok.id;
    this.emb = emblem(tok); this.emb.group.scale.setScalar(0.8 + 0.28 * Math.max(0, dm.t)); this.emb.group.position.set(this.embX, top + 0.05, 0.05); B.add(this.emb.group);
    toon.join(B, [this.beacon]); toon.join(g); if (!LITE) shaded(g, true);
    if (this.coin) this.coin.material[1].map = this.coin.material[2].map = tok.logoTex;
    this.setData(tok, true);
  }
  seg(n, w, d, h, y, o = {}) {
    const m = new THREE.Mesh(prism(n, w, d, h, o.taper ?? 1), o.mat || [this.fmat, this.roofM, this.roofM]);
    m.position.set(o.x || 0, y, o.z || 0); this.bld.add(m); return m;
  }
  ledge(w, d, y, n = 4, x = 0) { this.seg(n, w + 0.4, d + 0.4, 0.3, y - 0.16, { mat: this.trimM, x }); this.seg(n, w + 0.32, d + 0.32, 0.13, y + 0.12, { mat: this.ringM, x }); this.seg(n, w + 0.14, d + 0.14, 0.09, y + 0.18, { mat: this.roofM, x }); }
  eave(w, d, h, y, o = {}) { const e = eaveGeo(w, d, h, o.over, o.top, o.lift), m = new THREE.Mesh(e.geo, o.tile || TILE.teal), r = new THREE.Mesh(e.edge, this.ringM); m.position.y = r.position.y = y; this.bld.add(m, r); }
  build(arch) {
    const { w, d, h, base: b } = this, B = this.bld, T = this.trimM, R = this.ringM, t = b + h;
    const piers = (ww, dd, hh, y) => { for (const kx of [-1, 1]) for (const kz of [-1, 1]) { box(B, 0.3, hh, 0.3, T, kx * (ww / 2 - 0.07), y, kz * (dd / 2 - 0.07)); if (y + hh > t - 0.1) ball(B, 0.21, T, kx * (ww / 2 - 0.02), t + 0.36, kz * (dd / 2 - 0.02)); } };
    const hat = (x, y, z, q, hh, m) => { const o = new THREE.Mesh(toon.HAT, m); o.scale.set(q, hh, q); o.position.set(x, y, z); B.add(o); return o; }, gold = glowMat('#ffc23a', 0.45), knob = (x, y, z, q = 0.13) => ball(B, q, gold, x, y, z);
    if (arch === 0) {            // stepped tower with setbacks
      this.seg(4, w, d, h, b); piers(w, d, h, b); this.ledge(w, d, t);
      this.seg(4, w * 0.7, d * 0.7, 1.3, t + 0.17, { taper: 1.08 }); this.ledge(w * 0.74, d * 0.74, t + 1.47);
      this.seg(4, w * 0.44, d * 0.44, 1.0, t + 1.64, { taper: 1.1 }); this.ledge(w * 0.48, d * 0.48, t + 2.64);
      this.top = t + 2.83; this.rw = w * 0.2; this.rd = d * 0.2;
    } else if (arch === 1) {     // twin towers under one roof deck
      const a = w * 0.4;
      for (const s of [-1, 1]) { this.seg(4, a, d, h, b, { x: s * (w - a) / 2 }); box(B, 0.14, h, 0.14, T, s * (w / 2 - 0.03), b, d / 2 - 0.03); }
      for (const k of [0.3, 0.52]) { if (h * k > 1.2 && h * (1 - k) > 3.4) { box(B, w * 0.24, 0.42, d * 0.5, T, 0, b + h * k, 0); box(B, w * 0.24, 0.05, d * 0.52, R, 0, b + h * k + 0.42, 0); } }
      this.seg(4, w + 0.5, d + 0.4, 0.28, t, { mat: T }); this.seg(4, w + 0.56, d + 0.46, 0.06, t + 0.28, { mat: R }); this.seg(4, w + 0.3, d + 0.2, 0.08, t + 0.3, { mat: this.roofM });
      this.top = t + 0.38;
    } else if (arch === 2) {     // round tower with a halo
      const dia = Math.min(w, d + 0.5);
      this.seg(24, dia, dia, h, b);
      for (const k of [0.3, 0.6]) this.seg(24, dia + 0.2, dia + 0.2, 0.16, b + h * k, { mat: R });
      this.seg(24, dia + 0.36, dia + 0.36, 0.24, t, { mat: T }); { const o = new THREE.Mesh(toon.DONUT, R); o.scale.set(dia / 2 + 0.2, 1.25, dia / 2 + 0.2); o.position.y = t + 0.14; B.add(o); }
      this.seg(24, dia * 0.62, dia * 0.62, 0.9, t + 0.24); this.seg(24, dia * 0.76, dia * 0.76, 0.2, t + 1.12, { mat: T }); { const o = new THREE.Mesh(toon.DONUT, R); o.scale.set(dia * 0.42, 1, dia * 0.42); o.position.y = t + 1.2; B.add(o); }
      this.top = t + 1.37; this.sz = dia / 2; this.hw = dia / 2; this.rw = dia * 0.3; this.rd = dia * 0.3;
    } else if (arch === 3) {     // tiered tower with wide eaves
      this.seg(4, w, d, h, b); piers(w, d, h, b);
      const hl = h - 3.2, nt = Math.max(1, Math.round(hl / 1.9));
      for (let k = 1; k <= nt; k++) { const y = b + hl * k / nt; box(B, w + 1.0, 0.1, d + 1.0, T, 0, y - 0.1, 0); box(B, w + 1.06, 0.05, d + 1.06, R, 0, y - 0.15, 0); }
      box(B, w + 1.1, 0.12, d + 1.1, T, 0, t, 0); box(B, w + 1.16, 0.05, d + 1.16, R, 0, t + 0.04, 0);
      this.seg(4, w * 0.92, d * 0.92, 1.25, t + 0.14, { taper: 0.34, mat: T });
      this.top = t + 1.4; this.rw = w * 0.15; this.rd = d * 0.15;
    } else if (arch === 4) {     // hexagonal tower
      const ww = w * 0.9, dd = Math.max(d, w * 0.8);
      this.seg(6, ww, dd, h, b); for (const k of [0.35, 0.68]) this.seg(6, ww + 0.2, dd + 0.2, 0.16, b + h * k, { mat: R });
      this.ledge(ww, dd, t, 6); this.seg(6, ww * 0.66, dd * 0.66, 1.2, t + 0.17); this.ledge(ww * 0.66, dd * 0.66, t + 1.37, 6);
      this.top = t + 1.56; this.sz = dd / 2; this.hw = ww * 0.577; this.rw = ww * 0.28; this.rd = dd * 0.28;
    } else if (arch === 5) {     // tapering obelisk
      const tp = 0.7; this.seg(4, w, d, h, b, { taper: tp });
      this.ledge(w * tp, d * tp, t); this.seg(4, w * tp * 0.7, d * tp * 0.7, 0.75, t + 0.17, { taper: 0.55, mat: T });
      this.top = t + 0.95; this.sz = d / 2 * (1 - (1 - tp) * (h - 3.1) / h) + 0.04; this.rw = w * 0.2; this.rd = d * 0.2;
    } else if (arch === 6) {     // slab with a slanted roof
      this.seg(4, w, d, h, b); piers(w, d, h, b); for (const k of [0.4]) { box(B, w + 0.14, 0.1, d + 0.14, T, 0, b + h * k, 0); box(B, w + 0.1, 0.04, d + 0.1, R, 0, b + h * k + 0.1, 0); }
      const wg = new THREE.BoxGeometry(w + 0.2, 1.7, d + 0.2); wg.translate(0, 0.85, 0); const p = wg.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 1 && p.getX(i) < 0) p.setY(i, 0.3); wg.computeVertexNormals();
      const wm = new THREE.Mesh(wg, T); wm.position.y = t; B.add(wm); box(B, w + 0.26, 0.05, d + 0.26, R, 0, t, 0);
      this.embX = w * 0.24; box(B, 1.3, 0.1, 1.3, this.roofM, this.embX, t + 1.7, 0); this.top = t + 1.8; this.rw = w * 0.2; this.rd = d * 0.3;
    } else if (arch === 13) {    // twisting tower: every floor turned a little further
      const top = 3.2, low = h - top, m = Math.max(4, Math.round(low / 0.72)), fh = low / m; for (let k = 0; k < m; k++) { const q = this.seg(4, w * 0.9, d * 0.95, fh - 0.1, b + k * fh); q.rotation.y = -(1 - k / m) * 1.05; const g = this.seg(4, w * 0.96, d * 1.01, 0.16, b + k * fh - 0.1, { mat: k % 2 ? T : R }); g.rotation.y = q.rotation.y; }
      this.seg(4, w * 0.96, d, top, b + low); this.ledge(w * 0.96, d, t); for (let k = 0; k < 3; k++) { const q = this.seg(4, w * (0.72 - k * 0.1), d * (0.76 - k * 0.1), 0.42, t + 0.18 + k * 0.42); q.rotation.y = 0.18 * (k + 1); } this.top = t + 1.46; this.rw = w * 0.22; this.rd = d * 0.22;
    } else if (arch === 14) {    // shifted glass boxes stacked off-centre
      const top = 3.25, low = h - top, m = Math.max(2, Math.round(low / 1.5)), fh = low / m; for (let k = 0; k < m; k++) { const x = (k % 2 ? 1 : -1) * w * 0.1, z = (k % 3 - 1) * d * 0.08, ww = w * (0.8 + (k % 2) * 0.08); this.seg(4, ww, d * 0.86, fh - 0.12, b + k * fh, { x, z }); this.seg(4, ww + 0.1, d * 0.86 + 0.1, 0.06, b + (k + 1) * fh - 0.12, { mat: R, x, z }); this.seg(4, w * 0.6, d * 0.6, 0.12, b + (k + 1) * fh - 0.12, { mat: this.shopM }); }
      this.seg(4, w, d, top, b + low); this.ledge(w, d, t); this.seg(4, w * 0.62, d * 0.7, 0.9, t + 0.17, { x: w * 0.12 }); this.ledge(w * 0.62, d * 0.7, t + 1.07, 4, w * 0.12); this.embX = w * 0.12; this.top = t + 1.26; this.rw = w * 0.2; this.rd = d * 0.25;
    } else if (arch === 15) {    // supertall: a bundled shaft that steps back in rounded tiers to a needle top
      this.seg(4, w * 0.9, d * 0.94, h, b); for (const kx of [-1, 1]) for (const [kz, hh] of [[1, 0.42], [-1, 0.66]]) { const y = Math.min(h * hh, h - 3.4), dia = w * 0.44; this.seg(24, dia, dia, y, b, { x: kx * w * 0.32, z: kz * d * 0.3 }); this.seg(24, dia + 0.16, dia + 0.16, 0.16, b + y, { mat: R, x: kx * w * 0.32, z: kz * d * 0.3 }); }
      for (const k of [0.25, 0.5]) if (h * (1 - k) > 3.6) this.seg(4, w * 0.92, d * 0.96, 0.06, b + h * k, { mat: R }); this.ledge(w * 0.9, d * 0.94, t); let y = t + 0.18; for (const [q, hh] of [[0.72, 1.25], [0.52, 1.1], [0.34, 0.95]]) { this.seg(24, w * q, w * q, hh, y); y += hh; this.seg(24, w * q + 0.24, w * q + 0.24, 0.15, y - 0.06, { mat: R }); y += 0.07; }
      this.top = y; this.sz = d * 0.47 + 0.2; this.rw = w * 0.13; this.rd = w * 0.13;
    } else if (arch === 16) {    // sail: one curved edge rising to a tall fin
      this.seg(4, w, d, h, b); const sh = new THREE.Shape(); sh.moveTo(w / 2, 0); sh.quadraticCurveTo(w * 0.42, 2.1, -w / 2, 2.9); sh.lineTo(-w / 2, 0); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d * 0.8, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -d * 0.4); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (WX * TC), uv.getY(i) / (WY * TF));
      const m = new THREE.Mesh(g, this.fmat); m.position.y = t; B.add(m); const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(w / 2, t, d * 0.42), new THREE.Vector3(w * 0.42, t + 2.1, d * 0.42), new THREE.Vector3(-w / 2, t + 2.9, d * 0.42)); B.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 18, 0.06, 6), R)); box(B, w + 0.1, 0.05, d + 0.1, R, 0, t, 0); piers(w, d, h, b); this.embX = w * 0.05; this.top = t + 2.1; this.rw = w * 0.2; this.rd = d * 0.2;
    } else if (arch === 17) {    // domes and minarets
      const dome = (x, z, q, y) => { const m = new THREE.Mesh(toon.ONION, TILE.teal); m.scale.setScalar(q); m.position.set(x, y, z); B.add(m); this.seg(24, q * 2.2, q * 2.2, 0.08, y - 0.02, { mat: R, x, z }); knob(x, y + q * 1.92, z, Math.max(0.09, q * 0.2)); };
      this.seg(4, w * 0.96, d, h, b); const n = 3, aw = w * 0.96 / n, lo = Math.max(1.4, h - 3.5), sh = new THREE.Shape(); sh.moveTo(-aw * 0.34, 0); sh.lineTo(-aw * 0.34, lo * 0.62); sh.quadraticCurveTo(-aw * 0.34, lo * 0.85, 0, lo * 0.98); sh.quadraticCurveTo(aw * 0.34, lo * 0.85, aw * 0.34, lo * 0.62); sh.lineTo(aw * 0.34, 0); const ag = new THREE.ShapeGeometry(sh, 8); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(ag, this.shopM), o = new THREE.Mesh(ag, T); m.position.set((k - 1) * aw, b + 0.02, d / 2 + 0.07); o.position.set((k - 1) * aw, b, d / 2 + 0.04); o.scale.set(1.24, 1.05, 1); B.add(m, o); }
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) { const x = kx * w * 0.47, z = kz * d * 0.45, hh = kz > 0 ? h + 0.1 : h + 1.5; this.seg(24, 0.56, 0.56, hh, b, { mat: T, x, z }); this.seg(24, 0.84, 0.84, 0.14, b + hh, { mat: R, x, z }); dome(x, z, 0.36, b + hh + 0.12); }
      this.ledge(w * 0.96, d, t); this.seg(24, w * 0.56, w * 0.56, 0.5, t + 0.17); dome(0, 0, w * 0.31, t + 0.64); this.top = t + 0.75 + w * 0.5; this.rw = w * 0.1; this.rd = d * 0.1; this.sz = d / 2 + 0.24;
    } else if (arch === 18) {    // gothic tower with pinnacles and a steep spire
      const st = M('#cbb9b4', { roughness: 0.9 }); this.seg(4, w * 0.92, d * 0.94, h, b); for (const kx of [-1, 1]) for (const kz of [-1, 1]) { box(B, 0.4, h + 0.4, 0.4, st, kx * w * 0.45, b, kz * d * 0.45); hat(kx * w * 0.45, t + 0.36, kz * d * 0.45, 0.4, 1.5, TILE.slate); knob(kx * w * 0.45, t + 1.9, kz * d * 0.45, 0.11); }
      for (const k of [0.3, 0.55]) if (h * (1 - k) > 3.4) this.seg(4, w * 0.96, d, 0.07, b + h * k, { mat: R }); this.ledge(w * 0.92, d * 0.94, t); this.seg(4, w * 0.7, d * 0.74, 1.0, t + 0.17); this.seg(4, w * 0.74, d * 0.78, 0.06, t + 1.17, { mat: R }); hat(0, t + 1.22, 0, w * 0.44, 2.3, TILE.slate);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), neon('#ffe9b0', 1.2)); c.position.set(0, t + 0.68, d * 0.37 * s + 0.02 * s); if (s < 0) c.rotation.y = Math.PI; B.add(c); } this.top = t + 3.3; this.rw = w * 0.08; this.rd = d * 0.08; this.sz = d / 2 + 0.2;
    } else if (arch === 19) {    // classical: a columned temple front on top of a stone tower
      const st = M('#f1e4d4', { roughness: 0.8 }); this.seg(4, w * 0.94, d, h, b); this.ledge(w, d, t); for (let k = 0; k < 6; k++) for (const kz of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 1.3, 10), st); c.position.set((k / 5 - 0.5) * w * 0.88, t + 0.83, kz * d * 0.42); B.add(c); } box(B, w * 0.7, 1.25, d * 0.6, this.shopM, 0, t + 0.17, 0); box(B, w, 0.2, d, st, 0, t + 1.48, 0); box(B, w + 0.06, 0.05, d + 0.06, R, 0, t + 1.68, 0);
      const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, 0.85); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); const m = new THREE.Mesh(g, T); m.position.y = t + 1.72; B.add(m); this.top = t + 2.55; this.rw = w * 0.12; this.rd = d * 0.3; piers(w * 0.94, d, h, b);
    } else if (arch === 8) {     // stacked pods flaring upward, like nested blossoms
      const top = 3.25, low = h - top, m = Math.max(2, Math.round(low / 1.35)), ph = low / m;
      for (let k = 0; k < m; k++) { const y = b + k * ph; this.seg(4, w * 0.86, d * 0.86, ph - 0.12, y, { taper: 1.13 }); this.seg(4, w * 1.03, d * 1.03, 0.1, y + ph - 0.12, { mat: T }); this.seg(4, w * 1.05, d * 1.05, 0.05, y + ph - 0.05, { mat: R }); }
      this.seg(4, w, d, top, b + low); piers(w, d, top, b + low); this.eave(w, d, 0.7, t, { over: 0.42, top: 0.7, lift: 0.4 });
      this.seg(4, w * 0.6, d * 0.6, 0.9, t + 0.6); this.eave(w * 0.6, d * 0.6, 0.6, t + 1.5, { over: 0.4, top: 0.6, lift: 0.35 }); this.seg(4, w * 0.34, d * 0.34, 0.5, t + 2.05); this.eave(w * 0.34, d * 0.34, 0.45, t + 2.55, { over: 0.35, top: 0.6, lift: 0.3 });
      this.top = t + 3.0; this.rw = w * 0.18; this.rd = d * 0.18; this.sz = d / 2 + 0.3;
    } else if (arch === 9) {     // pagoda
      const top = 3.2, low = h - top, m = Math.max(2, Math.round(low / 1.3)); this.seg(4, w * 0.94, d * 0.94, h, b); piers(w * 0.94, d * 0.94, h, b);
      for (let k = 1; k <= m; k++) this.eave(w * 0.9, d * 0.9, 0.66, b + low * k / m - 0.55, { over: 0.66, top: 1, lift: 0.5 });
      this.eave(w * 0.94, d * 0.94, 0.75, t, { over: 0.62, top: 0.72, lift: 0.45 }); this.seg(4, w * 0.62, d * 0.62, 0.7, t + 0.65); this.eave(w * 0.62, d * 0.62, 1.1, t + 1.3, { over: 0.6, top: 0.16, lift: 0.55 }); for (const [y, q] of [[2.3, 0.26], [2.62, 0.18], [2.85, 0.11]]) knob(0, t + y, 0, q);
      this.top = t + 2.35; this.rw = w * 0.1; this.rd = d * 0.1; this.sz = d / 2 + 0.42;
    } else if (arch === 10) {    // glass tower carrying a palace hall
      this.seg(4, w, d, h, b); const red = M('#d9683a'); for (const kx of [-1, -0.34, 0.34, 1]) box(B, 0.2, h - 3.2, 0.2, red, kx * (w / 2 - 0.05), b, d / 2 + 0.03);
      this.eave(w, d, 0.8, t, { over: 0.6, top: 0.8, lift: 0.5, tile: TILE.red }); for (const kx of [-1, -0.34, 0.34, 1]) for (const kz of [-1, 1]) box(B, 0.14, 1.0, 0.14, red, kx * w * 0.38, t + 0.6, kz * d * 0.36); box(B, w * 0.66, 1.0, d * 0.6, this.shopM, 0, t + 0.6, 0);
      this.eave(w * 0.84, d * 0.8, 1.35, t + 1.5, { over: 0.62, top: 0.3, lift: 0.55, tile: TILE.red });
      this.top = t + 2.85; this.rw = w * 0.12; this.rd = d * 0.12; this.sz = d / 2 + 0.36;
    } else if (arch === 11) {    // castle keep on a sloping stone base
      this.seg(4, w + 0.5, d + 0.5, 1.1, b, { taper: 0.88, mat: M('#b9a99c', { roughness: 0.9 }) }); this.seg(4, w * 0.96, d * 0.96, h - 1.1, b + 1.1); piers(w * 0.96, d * 0.96, h - 1.1, b + 1.1);
      this.eave(w * 0.94, d * 0.94, 0.5, b + 1.25, { over: 0.5, top: 1, lift: 0.26, tile: TILE.slate }); this.eave(w * 0.96, d * 0.96, 0.85, t, { over: 0.6, top: 0.7, lift: 0.36, tile: TILE.slate });
      this.seg(4, w * 0.66, d * 0.66, 0.9, t + 0.7); this.eave(w * 0.66, d * 0.66, 1.2, t + 1.6, { over: 0.5, top: 0.2, lift: 0.36, tile: TILE.slate });
      const gl = glowMat('#ffcf4a', 0.9); for (const s of [-1, 1]) box(B, 0.16, 0.4, 0.16, gl, s * w * 0.16, t + 2.7, 0);
      this.top = t + 2.8; this.rw = w * 0.1; this.rd = d * 0.1; this.sz = d / 2 + 0.4;
    } else if (arch === 12) {    // braced glass shaft with a split, slanted crown
      this.seg(4, w, d, h, b); const lo = h - 3.1, brace = (len, x0, y0, z0, ry, ang) => { const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.12), R); m.position.set(x0, y0, z0); m.rotation.set(0, ry, ang, 'YXZ'); B.add(m); };
      for (const s of [-1, 1]) { brace(Math.hypot(w, lo), 0, b + lo / 2, d / 2 + 0.05, 0, s * Math.atan2(lo, w)); brace(Math.hypot(d, h), w / 2 + 0.05, b + h / 2, 0, Math.PI / 2, s * Math.atan2(h, d)); } piers(w, d, h, b);
      for (const [s, hh] of [[-1, 1.1], [1, 1.9]]) { const g = new THREE.BoxGeometry(w / 2, hh, d); g.translate(0, hh / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5 && p.getX(i) * s > 0) p.setY(i, hh * 0.4); g.computeVertexNormals(); const m = new THREE.Mesh(g, T); m.position.set(s * w / 4, t, 0); B.add(m); }
      box(B, w + 0.1, 0.05, d + 0.1, R, 0, t, 0); this.top = t + 1.9; this.rw = w * 0.2; this.rd = d * 0.25;
    } else if (arch === 20) {    // art deco: vertical ribs, shoulders, a crown of glowing fans and a needle
      const steel = M('#d9d3e6', { roughness: 0.6 }); this.seg(4, w * 0.92, d * 0.92, h, b); for (let k = 0; k <= 6; k++) for (const s of [-1, 1]) box(B, 0.17, h, 0.15, steel, (k / 6 - 0.5) * w * 0.9, b, s * d * 0.47);
      for (const s of [-1, 1]) { const y = Math.max(1.2, (h - 3.4) * 0.8); this.seg(4, w * 0.2, d * 1.02, y, b, { x: s * w * 0.42 }); this.seg(4, w * 0.22, d * 1.05, 0.07, b + y, { mat: R, x: s * w * 0.42 }); } this.ledge(w * 0.92, d * 0.92, t);
      let y = t + 0.17; for (const [q, hh] of [[0.76, 1.15], [0.58, 1.0], [0.4, 0.85]]) { const ww = w * q, dd = d * q; this.seg(4, ww, dd, hh * 0.45, y, { mat: steel });
        for (const [px, pz, ry, rr] of [[0, dd / 2, 0, ww / 2], [0, -dd / 2, Math.PI, ww / 2], [ww / 2, 0, Math.PI / 2, dd / 2], [-ww / 2, 0, -Math.PI / 2, dd / 2]]) { const g = new THREE.Group(); g.position.set(px, y + hh * 0.3, pz); g.rotation.y = ry; B.add(g); const arc = (r0, z, m) => { const c = new THREE.Mesh(new THREE.CircleGeometry(r0, 20, 0, Math.PI), m); c.scale.y = hh * 1.05 / rr; c.position.z = z; g.add(c); }; arc(rr, 0.02, steel); arc(rr * 0.84, 0.04, R); arc(rr * 0.72, 0.06, steel); arc(rr * 0.52, 0.08, this.shopM); arc(rr * 0.36, 0.1, steel); }
        this.seg(4, ww * 0.86, dd * 0.86, hh, y, { taper: 0.8, mat: steel }); y += hh * 0.92; }
      hat(0, y - 0.05, 0, w * 0.17, 2.2, steel); knob(0, y + 2.1, 0, 0.15); this.top = y + 2.1; this.rw = w * 0.06; this.rd = d * 0.06; this.sz = d * 0.52;
    } else if (arch === 21) {    // Maya temple: stone terraces, a steep stair and a temple with a roof comb
      const st = M('#d9b58a', { roughness: 0.95 }), dk = M('#a97f5e', { roughness: 0.95 }), n = 4, low = h - 3.3; for (let k = 0; k < n; k++) { const q = 0.9 - k * 0.22, y = b + low * k / n; this.seg(4, w + q, d + q * 0.7, low / n, y, { taper: 0.965, mat: [this.fmat, st, st] }); this.seg(4, w + q + 0.04, d + q * 0.7 + 0.04, 0.05, y + low / n - 0.05, { mat: R }); }
      this.seg(4, w, d, 3.3, b + low); piers(w, d, 3.3, b + low); for (const kx of [-1, 1]) box(B, 0.34, 3.3, d + 0.12, st, kx * (w / 2 - 0.1), b + low, 0); let y = t; for (let k = 0; k < 4; k++) { const q = 1.06 - k * 0.17; this.seg(4, w * q, d * q, 0.46, y, { taper: 0.95, mat: k % 2 ? dk : st }); this.seg(4, w * q + 0.03, d * q + 0.03, 0.05, y + 0.42, { mat: R }); y += 0.46; }
      const sl = Math.hypot(1.84, d * 0.27), sg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 0.16, sl), st); sg.position.set(0, t + 0.92, d * 0.42); sg.rotation.x = Math.atan2(1.84, d * 0.27); B.add(sg); for (let k = 0; k < 9; k++) box(B, w * 0.24, 0.06, 0.14, dk, 0, t + 0.1 + k * 0.2, d * 0.57 - k * d * 0.03);
      this.seg(4, w * 0.46, d * 0.46, 0.85, y, { mat: st }); box(B, w * 0.13, 0.6, 0.05, this.shopM, 0, y, d * 0.235); this.seg(4, w * 0.54, d * 0.52, 0.14, y + 0.85, { mat: dk }); this.seg(4, w * 0.36, d * 0.14, 0.6, y + 0.99, { mat: st }); for (const k of [-1, 0, 1]) box(B, 0.12, 0.3, d * 0.15, this.shopM, k * w * 0.1, y + 1.12, 0);
      this.top = y + 1.6; this.rw = w * 0.1; this.rd = d * 0.05; this.sz = d / 2 + 0.24; this.hw = w / 2 + 0.36;
    } else if (arch === 22) {    // sky garden: glass floors with planted terraces that step around the tower
      const low = h - 3.25, m = Math.max(3, Math.round(low / 0.95)), fh = low / m, G = [M('#2fae5e', { emissive: 0x0c2a1c, emissiveIntensity: 1 }), M('#6cc84e', { emissive: 0x0c2a1c, emissiveIntensity: 1 }), M('#ff7ab8', { emissive: 0x2a0c1c, emissiveIntensity: 1 })], bush = (x, y, z, q, i) => ball(B, q, G[i % 7 === 0 ? 2 : i % 2], x, y, z, 0.9); let i = 0;
      this.seg(4, w * 0.84, d * 0.84, h, b); for (let k = 0; k <= m; k++) { const y = b + k * fh, s = k % 2 ? 1 : -1; this.seg(4, w * 0.96, d * 0.98, 0.1, y, { mat: T }); this.seg(4, w * 0.62, d * 1.12, 0.12, y, { mat: T, x: s * w * 0.2 }); this.seg(4, w * 0.63, d * 1.14, 0.04, y + 0.1, { mat: R, x: s * w * 0.2 }); if (k < m) for (const [qx, qz] of [[0.04, 0.5], [0.2, 0.52], [0.38, 0.5], [0.47, 0.2], [0.47, -0.2], [0.2, -0.52]]) bush(s * qx * w, y + 0.25, qz * d, 0.27 + (i % 3) * 0.07, i++); }
      piers(w * 0.96, d * 0.98, h, b); this.ledge(w, d, t); for (const [qx, qz, q] of [[-0.36, 0.3, 0.34], [0.36, 0.28, 0.3], [-0.34, -0.3, 0.3], [0.33, -0.3, 0.36], [0, -0.36, 0.28], [-0.1, 0.36, 0.22]]) { box(B, 0.07, 0.5, 0.07, M('#3a2c2a'), qx * w, t + 0.17, qz * d); bush(qx * w, t + 0.75, qz * d, q, i++); } this.seg(4, w * 0.4, d * 0.4, 0.8, t + 0.17); this.ledge(w * 0.4, d * 0.4, t + 0.97);
      this.top = t + 1.16; this.rw = w * 0.16; this.rd = d * 0.16; this.sz = d * 0.57;
    } else {                     // raised on legs, with a wide head
      const lg = 1.5; for (const kx of [-1, 1]) for (const kz of [-1, 1]) box(B, 0.34, lg, 0.34, T, kx * (w / 2 - 0.25), b, kz * (d / 2 - 0.25));
      box(B, w * 0.42, lg, d * 0.42, this.shopM, 0, b, 0); box(B, w + 0.1, 0.06, d + 0.1, R, 0, b + lg - 0.06, 0);
      this.seg(4, w, d, h - lg, b + lg); piers(w, d, h - lg, b + lg);
      box(B, w + 0.12, 0.05, d + 0.12, R, 0, t, 0); this.seg(4, w + 0.8, d + 0.6, 1.0, t + 0.05); this.ledge(w + 0.8, d + 0.6, t + 1.05);
      this.top = t + 1.24;
    }
  }
  // balconies with plants below the price sign, and a round lantern on either side of the door
  // nothing on the building or its forecourt is green or red by itself: tiles, domes, plants and awnings take the colour of the move, like the walls
  own() {
    const mine = [this.fmat, this.roofM, this.trimM, this.ringM, this.podM, this.shopM, this.lotM], tiles = Object.values(TILE);
    this.group.traverse(m => { if (m.isMesh && !Array.isArray(m.material) && m.material.color && !mine.includes(m.material) && claims(m.material.color)) m.material = tiles.includes(m.material) ? this.tileM : this.leafM; });
  }
  dressUp(a) {
    const { w, d, h, base: b } = this, B = this.bld, zf = (d + 0.45) / 2, G = [M('#3fb765'), M('#7fd058'), M('#ff86b4')]; for (const s of [-1, 1]) ball(B, 0.13, neon('#ffd890', 1.3), w * 0.36 + s * 0.38, 0.86, zf + 0.08);
    if (![0, 1, 2, 4, 6, 7, 12, 15, 16, 19].includes(a)) return; const top = b + h - 4.1; let i = this.rank;
    for (let y = b + 1.3 + (a === 7 ? 1.2 : 0); y < top; y += 2.1, i++) { const x = a === 1 ? (i % 2 ? -1 : 1) * w * 0.3 : (i % 2 ? -1 : 1) * w * 0.17, z = this.sz - 0.02, bw = a === 1 ? w * 0.36 : w * 0.46; box(B, bw, 0.14, 0.46, this.trimM, x, y, z + 0.16); box(B, bw, 0.2, 0.1, this.trimM, x, y + 0.12, z + 0.36); for (const [k, q] of [[-0.34, 0.19], [-0.02, 0.23], [0.31, 0.18]]) ball(B, q, G[(i + (k > 0.2 ? 2 : k < -0.2 ? 1 : 0)) % 3], x + k * bw, y + 0.36, z + 0.27, 0.9); }
  }
  plaza(rank) {
    let X1 = -this.LW * 0.29;
    const g = this.group, BW = this.LW, z = this.LD / 2 - 0.95, big = this.t > 0.45, k = big ? 0 : 1 + rank % 3, stone = M('#e0d3c6');
    if (k === 0) {              // a statue of the coin
      box(g, 0.6, 0.5, 0.6, stone, X1, 0.12, z); const c = coinMesh(null, tokColor(this.tok.sym), 0.5), cg = new THREE.Group(); cg.position.set(X1, 1.2, z); cg.add(c); g.add(cg); this.coin = c; this.coinG = cg;
    } else if (k === 1) {       // fountain
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.2, 20), stone); b.position.set(X1, 0.22, z); g.add(b);
      const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 20), neon('#6fd4f4', 0.6)); wt.position.set(X1, 0.33, z); g.add(wt);
      box(g, 0.06, 0.6, 0.06, neon('#d8f6ff', 0.9), X1, 0.33, z);
    } else if (k === 2) {       // kiosk with tables
      box(g, 0.8, 0.6, 0.6, M('#7f6ab8'), X1, 0.12, z); box(g, 1.0, 0.07, 0.8, neon('#ff8ad0', 0.8), X1, 0.72, z); box(g, 0.5, 0.28, 0.03, neon('#ffe9b0', 1.2), X1, 0.3, z + 0.31);
      for (const x of [X1 + 1.1, X1 + 1.7]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), M('#c9cde0')); t.position.set(x, 0.42, z + 0.1); g.add(t); box(g, 0.04, 0.3, 0.04, M('#70759a'), x, 0.12, z + 0.1); }
    } else {                    // planters and a bench
      for (const x of [X1 - 0.4, X1 + 0.4]) { box(g, 0.6, 0.22, 0.6, stone, x, 0.12, z); ball(g, 0.3, LEAFM, x, 0.5, z); }
      box(g, 0.9, 0.08, 0.26, M('#8a6a4a'), X1 + 1.5, 0.3, z); for (const x of [X1 + 1.15, X1 + 1.85]) box(g, 0.06, 0.18, 0.22, M('#30344f'), x, 0.12, z);
    }
    if (big) { X1 *= 0.45; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.76, 0.2, 20), stone); b.position.set(-X1, 0.22, z); g.add(b); const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20), neon('#6fd4f4', 0.6)); wt.position.set(-X1, 0.33, z); g.add(wt); box(g, 0.06, 0.7, 0.06, neon('#d8f6ff', 0.9), -X1, 0.33, z); }
    else for (const x of [BW * 0.08, BW * 0.2]) { box(g, 0.5, 0.2, 0.5, stone, x, 0.12, z + 0.1); ball(g, 0.26, LEAFM, x, 0.46, z + 0.1); }
  }
  drawLogo(img) {
    const x = this.logoC.getContext('2d'); x.clearRect(0, 0, 256, 256);
    x.save(); x.beginPath(); x.arc(128, 128, 126, 0, 7); x.clip();
    x.fillStyle = tokColor(this.tok.sym); x.fillRect(0, 0, 256, 256);
    if (img) x.drawImage(img, 0, 0, 256, 256);
    else { x.fillStyle = '#0a0a12'; x.font = '800 150px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(this.tok.sym[0], 128, 138); }
    x.restore(); this.tok.logoTex.needsUpdate = true;
  }
  paintWall(w, burnt) { w.fillStyle = burnt ? '#5a4350' : this.wallCol; w.fillRect(0, 0, TC * CW, TF * CH);
    for (let r = 0; r < TF; r++) for (let c = 0; c < TC; c++) { const P = pane(c, r), [X, Y, W, H] = P; w.fillStyle = 'rgba(20,16,60,.22)'; w.fillRect(X - 5, Y + H + 7, W + 10, 3); w.fillStyle = burnt ? '#7a6068' : '#fff0dc'; w.beginPath(); w.roundRect(X - 3.5, Y - 3.5, W + 7, H + 6, [16, 16, 4, 4]); w.fill(); w.beginPath(); w.roundRect(X - 6, Y + H + 1, W + 12, 6, 3); w.fill();      // a cream frame with a sill
      w.fillStyle = burnt ? '#2a1c30' : '#27305f'; w.beginPath(); w.roundRect(...P); w.fill(); w.fillStyle = 'rgba(150,185,255,.2)'; w.beginPath(); w.roundRect(X + 4, Y + 5, 7, H - 12, 4); w.fill(); } }
  drawFacade(fresh) {
    const b = this.band, w = this.wallC.getContext('2d'), e = this.emisC.getContext('2d');
    this.paintWall(w, b === 0);
    if (fresh) { e.fillStyle = '#000'; e.fillRect(0, 0, this.emisC.width, this.emisC.height); this.wins = []; }
    for (let r = 0; r < TF; r++) for (let c = 0; c < TC; c++) {
      if (fresh) { const on = Math.random() < this.lit; this.wins.push(on); if (on) this.paintWin(c, r, true); }
    }
    this.wallT.needsUpdate = true; if (fresh) this.emisT.needsUpdate = true; this.wallBurnt = b === 0;
  }
  paintWin(c, r, on) {
    const e = this.emisC.getContext('2d'); e.globalAlpha = on ? rnd(0.75, 1) : 1; e.fillStyle = on ? pick(WINC) : '#000';
    const P = pane(c, r); if (on) { e.beginPath(); e.roundRect(...P); e.fill(); e.globalAlpha *= 0.35; e.fillStyle = '#fff6dc'; e.fillRect(P[0] + 5, P[1] + 4, P[2] - 10, 9); } else e.fillRect(c * CW + 1, r * CH + 1, CW - 2, CH - 2); e.globalAlpha = 1;
  }
  // the part of the sign that never changes: logo, symbol, menu dots
  drawHead(x, W, H) {
    const t = this.tok;
    const R = H * 0.14, cx = 42 + R, cy = 36 + R;
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.drawImage(this.logoC, cx - R, cy - R, R * 2, R * 2); x.restore();
    x.lineWidth = 6; x.strokeStyle = '#fff'; x.beginPath(); x.arc(cx, cy, R + 4, 0, 7); x.stroke();
    const Fo = FONTS[this.font]; const o = { dy: 0 }; const fit = (s, px, maxw, weight = 800) => { px *= Fo.k; x.font = `${weight} ${px}px ${Fo.f}, system-ui, sans-serif`; const m = x.measureText(s).width; if (m > maxw) { px = Math.floor(px * maxw / m); x.font = `${weight} ${px}px ${Fo.f}, system-ui, sans-serif`; } o.dy = px * Fo.dy; };
    x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#fff';
    const tx = cx + R + 16; fit(t.sym, H * 0.22, W - tx - 100); x.fillText(t.sym, (tx + W - 60) / 2, cy + 4 + o.dy); x.fillStyle = 'rgba(200,215,255,.55)'; if (SET === 'coins' && !PUB) for (const q of [-1, 0, 1]) { x.beginPath(); x.arc(W - 50, cy + q * 17, 5.5, 0, 7); x.fill(); } x.fillStyle = '#fff';      // the three dots: this sign opens the building menu
    return { fit, off: o };
  }
  drawSign() {
    // a fresh canvas for every price: Chrome can leave traces of the old digits when a canvas is wiped and redrawn
    const c = this.signC = this.signT.image = canvas(this.signC.width, this.signC.height), x = c.getContext('2d'), W = c.width, H = c.height, t = this.tok, col = MOVE(t.ch24).css;
    soft.signGround(x, W, H);
    const { fit, off } = this.drawHead(x, W, H);
    fit(face(t), H * 0.25, W - 70); x.fillStyle = '#f2f8ff'; x.fillText(face(t), W / 2, H * 0.49 + off.dy);
    const by = H * 0.635, bh = H * 0.31; x.fillStyle = col; x.beginPath(); x.roundRect(30, by, W - 60, bh, 56); x.fill();
    x.fillStyle = this.band < 3 ? '#fff' : '#06210f'; fit(fmtCh(t.ch24), bh * 0.82, W - 110, 900); x.fillText(fmtCh(t.ch24), W / 2, by + bh / 2 + 3 + off.dy);
    this.signT.needsUpdate = true; this.shown = this.text(); this.drawn = PT; if (this.rec && !app.replay.active) { this.rec.group.visible = false; this.face.visible = true; }
  }
  drawDetails() {
    const t = this.tok, F = 'system-ui, "Segoe UI", Roboto, sans-serif', pc = v => v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1) + '%', cc = v => v == null ? '#8f9ad8' : v >= 0 ? '#2cff7a' : '#ff6a5a', done = t.max ? t.circ / t.max * 100 : null;
    // ticker, repeated to fill the strip so the loop has no gap
    { const x = this.tickC.getContext('2d'), W = 2048, one = [t.name.toUpperCase() + ' #' + t.rank, SETS[SET].size.toUpperCase() + ' ' + usd(t.mcap), t.qty != null ? amount(t.qty) + ' ' + t.sym + ' AT ' + fmtPrice(t.price) : '24H VOLUME ' + usd(t.vol), t.on && t.on.length ? 'ON ' + t.on.join(', ').toUpperCase() : '', ...(t.parts || []).map(p => amount(p.qty) + ' ' + t.sym + (p.kind === 'stake' ? ' STAKED WITH ' : ' DEPOSITED IN ') + p.where.toUpperCase()), t.hi ? '24H RANGE ' + fmtPrice(t.lo) + ' – ' + fmtPrice(t.hi) : '', t.ath ? (t.fund != null ? 'YEAR HIGH ' : 'ALL-TIME HIGH ') + fmtPrice(t.ath) : '', t.fund != null ? 'FUNDING ' + rate(t.fund) : ''].filter(Boolean).join('   •   ') + '   •   '; x.fillStyle = INK; x.fillRect(0, 0, W, 64); x.font = '800 38px ' + F; x.textBaseline = 'middle'; x.fillStyle = '#ffd98a'; const k = W / x.measureText(one).width; x.save(); x.scale(Math.min(1.25, k), 1); x.fillText(one, 0, 34); x.restore(); this.tickT.needsUpdate = true; }
    { const x = this.chC.getContext('2d'), W = 384, a = t.spark && t.spark.length > 5 ? t.spark : [1, 1], lo = Math.min(...a), hi = Math.max(...a), col = cc(t.ch7d), X = i => 22 + i / (a.length - 1) * (W - 44), Y = v => 312 - (v - lo) / (hi - lo || 1) * 200; x.fillStyle = INK; x.fillRect(0, 0, W, W); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#cfd6ff'; x.font = '800 38px ' + F; x.fillText('7 DAYS', 22, 42); x.textAlign = 'right'; x.fillStyle = col; x.font = '900 46px ' + F; x.fillText(pc(t.ch7d), W - 20, 42);
      x.beginPath(); a.forEach((v, i) => i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v))); x.lineWidth = 7; x.strokeStyle = col; x.lineJoin = 'round'; x.stroke(); x.lineTo(X(a.length - 1), 326); x.lineTo(X(0), 326); x.closePath(); x.globalAlpha = 0.22; x.fillStyle = col; x.fill(); x.globalAlpha = 1; x.fillStyle = '#8f9ad8'; x.font = '700 26px ' + F; x.textAlign = 'left'; x.fillText('low ' + fmtPrice(lo), 22, 356, 165); x.textAlign = 'right'; x.fillText('high ' + fmtPrice(hi), W - 20, 356, 165); this.chT.needsUpdate = true; }
    { const x = this.infC.getContext('2d'), W = 400; x.fillStyle = INK; x.fillRect(0, 0, W, 640); x.fillStyle = tokColor(t.sym); x.fillRect(0, 0, W, 8); x.textBaseline = 'middle'; const row = (l, v, y, c = '#fff') => { x.textAlign = 'left'; x.font = '700 27px ' + F; x.fillStyle = '#8f9ad8'; x.fillText(l, 20, y); x.textAlign = 'right'; x.font = '800 32px ' + F; x.fillStyle = c; x.fillText(v, W - 20, y, 215); };
      x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '900 40px ' + F; x.fillText(t.name, 20, 48, 270); x.textAlign = 'right'; x.fillStyle = '#f5c400'; x.fillText('#' + t.rank, W - 20, 48); row(SETS[SET].size, usd(t.mcap), 108); t.qty != null ? row('Amount', amount(t.qty), 152) : row('Volume 24h', usd(t.vol), 152); row('1 hour', pc(t.ch1h), 204, cc(t.ch1h)); row('30 days', pc(t.ch30d), 248, cc(t.ch30d)); t.fund != null ? row('Funding', rate(t.fund), 292, cc(t.fund)) : row('1 year', pc(t.ch1y), 292, cc(t.ch1y));
      const bar = (l, r0, y, f, c) => { x.textAlign = 'left'; x.font = '700 25px ' + F; x.fillStyle = '#8f9ad8'; x.fillText(l, 20, y); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(r0, W - 20, y, 230); x.fillStyle = '#343c7a'; x.beginPath(); x.roundRect(20, y + 22, W - 40, 16, 8); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(20, y + 22, (W - 40) * Math.min(1, Math.max(0.05, f)), 16, 8); x.fill(); };
      if (t.hi > t.lo) { bar('Today', fmtPrice(t.lo) + ' – ' + fmtPrice(t.hi), 354, (t.price - t.lo) / (t.hi - t.lo), '#8fa4ff'); } if (t.ath) bar(t.fund != null ? 'Year high' : 'From peak', pc(Math.min(0, (t.price / t.ath - 1) * 100)), 444, t.price / t.ath, '#ffd400'); if (t.long != null) bar('Accounts long', t.long.toFixed(0) + '%', 534, t.long / 100, t.long >= 50 ? '#35e0a0' : '#ff6a5a'); else if (t.fund == null) bar('Supply issued', done == null ? 'no limit' : done.toFixed(0) + '%', 534, done == null ? 1 : done / 100, done == null ? '#3a4080' : '#35e0a0'); this.infT.needsUpdate = true; }
  }
  text() { return this.band + face(this.tok) + fmtCh(this.tok.ch24); }
  // the weather of a band is built once per tower and kept, hidden while another band is on
  fxFor(b) { if (!FX[b]) return null; if (!this.fxs[b]) { const f = this.fxs[b] = FX[b](this); f.k = 0; f.group.visible = false; this.bld.add(f.group); } return this.fxs[b]; }
  // everything a recap needs for this tower, made before it starts
  recap(bands) {
    for (const b of bands) this.fxFor(b); const Fo = FONTS[this.font]; if (this.rec && (this.rec.font !== Fo || this.rec.logo !== this.logo)) { this.rec.drop(); this.rec = null; } this.rec ||= recapSign(this, Fo, { canvas, tex, face, fmtCh });
    if (bands.has(0) || this.wallBurnt) { if (this.wall2 && this.wall2.burnt === this.wallBurnt) { this.wall2.dispose(); this.wall2 = null; } if (!this.wall2) { const c = canvas(TC * CW, TF * CH); this.paintWall(c.getContext('2d'), !this.wallBurnt); this.wall2 = tex(c); this.wall2.wrapS = this.wall2.wrapT = THREE.RepeatWrapping; this.wall2.burnt = !this.wallBurnt; renderer.initTexture(this.wall2); } }
    this.lit0 = Math.max(0.1, this.lit); this.recAt = -1;
  }
  // behind the curtain: show the live sign again without repainting it
  recapHide() { this.face.visible = true; if (this.rec) this.rec.group.visible = false; this.fmat.map = this.wallT; this.wallDirty = this.wallBurnt !== (this.band === 0); this.showAll = false; }
  recapOff() { this.fmat.map = this.wallT; this.wallDirty = this.wallBurnt !== (this.band === 0); this.showAll = false; this.shown = null; }
  snap() { this.settle(1); this.fxs.forEach((f, b) => { f.k = b === this.band ? 1 : 0; }); }
  tint(c, to, k = 1, now) { const q = this.tints.get(c) || new THREE.Color(); q.set(to).multiplyScalar(k); this.tints.set(c, q); if (now) c.copy(q); }
  setBand(b, now) {
    if (b === this.band) return; const was = this.band; this.band = b; if (was >= 0 && (b === 0 || b === 5) && app.audio && app.photo && !app.photo.on && !app.replay.building) app.audio.gong();
    if (was < 0) this.drawFacade(true); else if (app.replay.active) this.fmat.map = this.wallBurnt === (b === 0) ? this.wallT : this.wall2 || this.wallT; else this.wallDirty = this.wallBurnt !== (b === 0);
    const col = BCOL[b], mag = b === 0 || b === 5 ? 2 : b === 1 || b === 4 ? 1 : 0; this.up = b >= 3; this.mag = mag;
    this.tint(this.shopM.color, b === 0 ? '#8a3a20' : b === 1 ? '#b08a5a' : '#ffcf8a', 0.8, now);
    this.beacon.material.color.set(col).multiplyScalar(2.5); this.fxFor(b);
    if (now) { this.settle(1); if (this.fxs[b]) this.fxs[b].k = 1; }
  }
  // glide to the look of the current band
  settle(k) {
    // red never fades into green: that would pass through yellow. Signs and ledges switch at once; bars and walls switch when the old bar has run out
    const ch = this.tok.ch24, s = MOVE(ch), b = MOVE(this.finV * ch < 0 ? -ch : ch);
    if (s !== this.shade) { const flip = this.shade && s.up !== this.shade.up; this.shade = s; this.tint(this.ringM.color, s.sig, 1, flip); for (const c of [this.glow.color, this.lotM.color]) this.tint(c, s.hex, 1, flip);
      for (const [m, c] of [[this.roofM, s.roof], [this.trimM, s.trim], [this.podM, s.pod], [this.tileM, s.tile], [this.leafM, s.leaf]]) this.tint(m.color, c); }
    if (b !== this.barShade) { const flip = this.barShade && b.up !== this.barShade.up; this.barShade = b; for (const m of [this.finM, this.headM]) this.tint(m.color, b.sig, 1.05, flip); this.tint(this.fmat.userData.wash.value, b.wall, 1, flip); }
    for (const [c, to] of this.tints) c.lerp(to, k); const m = this.mag, go = (f, v) => { this[f] += (v - this[f]) * k; };
    this.glow.intensity += ([5, 9, 14][m] - this.glow.intensity) * k; go('lotO', (EASY ? [0.3, 0.42, 0.58] : [0.16, 0.26, 0.4])[m]); go('hop', this.band === 5 ? 0.035 : this.band === 4 ? 0.014 : 0); go('finV', this.tok.ch24 / SETS[SET].big);
    const v = this.finV, a = Math.abs(v), n = Math.min(1, a), up = v >= 0, past = Math.min(1, Math.max(0, (a - 0.9) / 0.1)), wide = 1 + 0.3 * Math.min(1, Math.max(0, a - 1)), hs = 0.62 + 0.13 * n + 0.25 * past, H = this.st - this.base; this.fmat.userData.crack.value.x = Math.min(1, Math.max(0, (-v - 0.3) / 1.3)); this.fmat.userData.tide.value.set(up ? this.base * Math.min(1, a / 0.02) + H * n + past * 14 : this.st - H * n - past * 14 + 14 * (1 - Math.min(1, a / 0.02)), up ? 1 : -1);
    for (const f of this.fins) { const { bk, y0, pl, hd, L } = f.userData, len = L * n, lo = up ? 0 : L - len, s = Math.max(len, 0.001);
      bk.visible = pl.visible = len > 0.03; bk.scale.set(wide, s, 1); bk.position.y = lo + y0 * s; pl.scale.set(wide, up ? s : -s, 1); pl.position.y = lo + s / 2; this.finT.repeat.set(1, s / 0.62);
      hd.position.y = up ? len : lo; hd.scale.set(hs * wide, (up ? 1 : -1) * Math.max(0.2, Math.min(1, a / 0.02)) * hs, 1); }
  }
  setData(tok, first) {
    this.dir = tok.price >= this.tok.price ? 1 : -1; Object.assign(this.tok, tok); this.lit = litOf(tok); this.setBand(band(tok.ch24), first); this.floors();
    if (first) { this.drawDetails(); this.drawSign(); } else this.details = true;      // the rest is repainted by paintNext, one canvas per frame
  }
  // the floors of a wallet tower: purple at the foot for what is owed to a lender, gold above it for what is earning somewhere, plain for what simply lies there; a plate under the price sign says where
  floors() {
    const { w = 0, o = 0, parts = [] } = this.tok, b = this.base, y = k => k > 0.004 ? b + this.h * k : -9; this.fmat.userData.work.value.set(y(o), y(Math.max(w, o))); const say = w < 0.03 ? '' : [o > 0.01 ? Math.max(1, Math.round(o * 100)) + '% BORROWED' : '', parts[0].where.toUpperCase() + (parts[0].apy ? ' EARNS ' + parts[0].apy.toFixed(1) + '%' : '')].filter(Boolean).join('|'); if (say === (this.said || '')) return; this.said = say;
    if (this.plate) { this.bld.remove(this.plate); this.plate.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (m.material.map) { m.material.map.dispose(); m.material.dispose(); } } }); this.plate = null; } if (!say) return;
    const G = this.plate = new THREE.Group(), W = this.sw * 0.94; say.split('|').forEach((t, i) => { const c = canvas(512, 84), x = c.getContext('2d'), owes = t.endsWith('BORROWED'); x.fillStyle = owes ? '#5b3fc4' : '#e0a020'; x.fillRect(0, 0, 512, 84); x.fillStyle = owes ? '#fff' : '#2c1a08'; x.textAlign = 'center'; x.textBaseline = 'middle'; let q = 58; do { x.font = '900 ' + q + 'px system-ui, sans-serif'; q -= 3; } while (q > 24 && x.measureText(t).width > 480); x.fillText(t, 256, 45);
      const h = W * 84 / 512, m = new THREE.Mesh(soft.panel(W, h, 0.1), new THREE.MeshBasicMaterial({ map: tex(c), fog: false })); m.position.set(0, -h / 2 - i * (h + 0.1), 0.02); G.add(m); });
    G.position.set(0, this.st - 0.2 - this.sh - 0.22, this.sz + 0.2); this.bld.add(G);
  }
  // one moment of a replay; a tower on the edge between two bands does not flip back and forth
  scrub(a, b, q) {
    if (this.face.visible) { this.face.visible = false; this.rec.group.visible = true; } const t = this.tok; for (const f of ['price', 'ch24', 'mcap', 'vol']) t[f] = a[f] + (b[f] - a[f]) * q; this.lit = litOf(t);
    const n = band(t.ch24); if (n !== this.band && (n > this.band ? band(t.ch24 - 0.12) : band(t.ch24 + 0.12)) !== this.band) this.setBand(n);
    this.rec.tint.copy(this.glow.color); if (Math.abs(PT - this.recAt) > 0.07 || app.replay.building) { this.recAt = PT + (this.recAt < 0 ? this.rank % 5 * 0.014 : 0); this.rec.set(); }
  }
  update(t, dt) {
    this.emb.update(t + this.seed); if (this.coinG) this.coinG.rotation.y = t * 0.8;
    this.settle(1 - Math.pow(0.01, dt)); this.lamp = null; this.lampK = 0;
    this.fxs.forEach((f, b) => { const on = b === this.band && !(this.calm && (b === 1 || b === 2)); f.k = this.showAll ? 1 : Math.min(1, Math.max(0, f.k + (on ? dt : -dt) / 0.45)); f.group.visible = f.k > 0; if (!f.k) return; const s = f.k * f.k * (3 - 2 * f.k); f.group.scale.setScalar(Math.max(0.01, s)); f.group.position.y = this.top * (1 - s); f.update(t, dt); if (f.light && f.light.intensity > 0 && (on || !this.lamp)) { this.lamp = f.light; this.lampK = s; } });
    // windows switch on and off; busier trading means more lit windows and faster flicker
    // in a recap the windows get brighter or dimmer instead, which costs nothing
    const past = app.replay.active; this.litK += ((past ? Math.min(1.5, Math.max(0.45, 0.4 + 0.6 * this.lit / this.lit0)) : 1) - this.litK) * Math.min(1, dt * 4); if (!past) this.tw += dt * (1.5 + 16 * this.lit);
    while (this.tw > 1) { this.tw -= 1;
      const i = Math.floor(Math.random() * this.wins.length), on = Math.random() < this.lit;
      if (on !== this.wins[i]) { this.wins[i] = on; this.paintWin(i % TC, Math.floor(i / TC), on); this.emDirty = true; }
    }
    this.tickT.offset.x = (this.tickT.offset.x + dt * 0.045) % 1;
    { const a = Math.abs(this.finV); this.finT.offset.y -= dt * (0.25 + 0.85 * Math.min(1, a) + 1.1 * Math.min(1, Math.max(0, a - 1))); }
    this.pulse += dt * [2, 3.5, 6][this.mag]; this.lotM.opacity = this.lotO * (0.82 + 0.18 * Math.sin(this.pulse));
    // falling towers lean and shake, rising towers bounce
    const b = this.band, tgt = [-0.07, -0.04, -0.012, 0, 0, 0][b]; this.lean += (tgt - this.lean) * Math.min(1, dt * 2);
    this.bld.rotation.z = this.lean + (b === 0 ? Math.sin(t * 31) * 0.004 + Math.sin(t * 2.3) * 0.012 : b === 1 ? Math.sin(t * 1.7 + this.seed) * 0.008 : 0);
    const hop = this.hop, ph = Math.max(0, Math.sin(t * (b === 5 ? 5 : 3.2) + this.seed));
    if (this.grow < 1) this.grow = Math.min(1, this.grow + dt / 0.9); const gk = this.grow, up = gk >= 1 ? 1 : Math.max(0.02, 1 + 2.4 * Math.pow(gk - 1, 3) + 1.4 * Math.pow(gk - 1, 2)); this.hot += ((app.hot === this ? 1 : 0) - this.hot) * Math.min(1, dt * 12); this.sign.scale.setScalar(1 + this.hot * 0.05);
    const pw = this.power, sw = pw * (0.05 + 0.03 * Math.sin(t * 16)); this.fmat.emissiveIntensity = 1.1 * this.litK + pw * 2.2; this.bld.scale.set(1 - hop * ph * 0.4 + sw, (1 + hop * ph * ph) * up * (1 + sw * 0.6), 1 - hop * ph * 0.4 + sw);
    let k = 1.0;
    if (b === 0) k = 0.8 + 0.25 * Math.sin(t * 23 + this.seed) * Math.sin(t * 5.1);
    if (b === 1) k = Math.sin(t * 31 + this.seed) > 0.93 ? 0.5 : 1.0;
    const f = Math.abs(this.flash); this.flash *= Math.pow(0.02, dt);
    if (this.flash > 0) this.signM.color.setRGB(k, k + f * 0.5, k + f * 0.1); else this.signM.color.setRGB(k + f * 0.5, k, k);
    this.beacon.visible = Math.sin(t * 3 + this.seed) > -0.3;
  }
  drop() { this.rec?.drop(); this.wall2?.dispose(); scene.remove(this.group); for (const t of [this.wallT, this.emisT, this.finT, this.signT, this.tickT, this.chT, this.infT, this.tok.logoTex]) t?.dispose(); this.group.traverse(o => { if (o.geometry && ![...geos.values()].includes(o.geometry) && o.geometry !== SPHERE && o.geometry !== BARGEO && o.geometry !== HEADGEO && o.geometry !== toon.BALL) o.geometry.dispose(); }); }
}

// Repainting a sign, a wall or a data board means sending a picture to the graphics card. Never more than one per frame, so prices that all move at once cannot hold up the picture.
let PT = 0, turn = 0, emLast = -9; const EMGAP = EASY ? 0.7 : 0;      // light devices send fresh windows less often
function paintNext(dt) {
  PT += dt; if (app.replay.active) return; const old = (l, f) => l.reduce((a, b) => !a || b[f] < a[f] ? b : a, null);
  const sign = () => { const w = old(towers.filter(w => PT - w.drawn > 0.1 && w.shown !== w.text()), 'drawn'); if (!w) return false; w.drawSign(); w.flash = w.dir; return true; };
  const rest = () => { let w = towers.find(w => w.wallDirty); if (w) { w.wallDirty = false; w.drawFacade(); return true; }
    w = old(PT - emLast < EMGAP ? [] : towers.filter(w => w.emDirty && PT - w.emAt > 0.4), 'emAt'); if (w) { emLast = PT; w.emDirty = false; w.emAt = PT; w.emisT.needsUpdate = true; return true; }
    w = towers.find(w => w.details); if (w) { w.details = false; w.drawDetails(); return true; } return false; };
  if (++turn % 3) sign() || rest(); else rest() || sign();
}

// ---------- the city plan: a harbour city on a hillside, modelled on Hong Kong Central ----------
// Long streets follow the shoreline and step up the hill; short steep streets climb between them at irregular
// intervals, so most junctions are T-junctions. The harbour is in front, the wooded peak behind.
const world = new THREE.Group(); scene.add(world);
const ROAD = 2.0, WALK = 0.55, HALF = ROAD / 2 + WALK, JR = 1.7, ALLEY = 0.95, SHORE = 5.4, EXT = 92, BACK = 3, SEA = -0.9, NODEGAP = 6.9;
let towers = [], traffic = null, lay = null, layoutKey = '', fit = { tgt: new THREE.Vector3(), dist: 60 }, REF = { top: 0, tenth: 0 };
let seedv = 1; const sr = () => { seedv = (seedv + 0x6D2B79F5) | 0; let t = Math.imul(seedv ^ (seedv >>> 15), 1 | seedv); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ramp = (len, t, top = 1.8) => { const k = Math.min(1, Math.max(0, (t * len - 1.2) / (len - 1.2 - top))); return 0.7 * k + 0.3 * k * k * (3 - 2 * k); };      // height along a climbing street, level where it meets the other streets
const srr = (a, b) => a + sr() * (b - a), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// lot and building size from market cap: largest token = biggest lot, the tenth = smallest full lot,
// ranks 11 to 50 share that size, anything lower gets one smaller size
function dimsFor(tok, all) {
  const top = REF.top || Math.max(...all.map(t => t.mcap)), tenth = REF.tenth || top / 60, rank = tok.rank || 999;
  if (rank > 50) return { t: -1, LW: 5.2, LD: 4.4, w: 2.6, d: 2.3 };
  const t = rank > 10 || !(tok.mcap > tenth) ? 0 : Math.min(1, Math.log(tok.mcap / tenth) / Math.log(top / tenth));
  return { t, LW: 5.7 + 3.1 * t, LD: 5.0 + 2.4 * t, w: 3.0 + 1.6 * t, d: 2.6 + 1.0 * t };
}
// Size follows what the eye reads as size: the main block with its price sign, plus half of the roof ornament. Log scale of market cap from #2 to #10,
// a slower fall below that, and #1 stands apart: its main block alone is higher than the tip of any other tower.
const CROWN = [2.83, 0.38, 1.37, 1.4, 1.56, 0.95, 1.8, 1.24, 3.0, 2.35, 2.85, 2.8, 1.9, 1.46, 1.26, 3.69, 2.1, 2.5, 3.3, 2.55, 5.03, 3.44, 1.16];      // what each style adds above its main block
const TALL = { first: 19.4, max: 17.4, ten: 9.6, min: 7.9 };
function heightFor(k, all) {
  if (all) { const { tok, dm } = k, tenth = REF.tenth || (REF.top || Math.max(...all.map(t => t.mcap))) / 60, rank = tok.rank || 999;
    k.size = rank === 1 ? TALL.first : rank <= 10 ? TALL.ten + (TALL.max - TALL.ten) * dm.t : TALL.ten - (TALL.ten - TALL.min) * Math.min(1, Math.max(0, Math.log10(tenth / Math.max(1, tok.mcap || 1)))); }
  const a = k.st?.arch ?? ORDER[k.i % ORDER.length], crown = a === 17 ? 0.75 + k.dm.w / 2 : CROWN[a], h = Math.max(4.3, k.size - crown / 2); k.tall = 1.15 + h + crown; return h;
}
const PLUSDIM = { t: 0, LW: 4.3, LD: 4.6, w: 2.6, d: 2.3 };      // an empty lot waiting for a token
const NEWSDIM = { t: 0, LW: 6.4, LD: 5.2, w: 5.1, d: 3.0, news: true };
const elFor = rows => (DRAWN ? -8 : 0) * Math.PI / 180 + (rows <= 2 ? 24 : rows === 3 ? 31 : rows === 4 ? 36 : 41) * Math.PI / 180, yawFor = rows => (rows <= 2 ? 22 : rows === 3 ? 19 : 11) * Math.PI / 180;
// the shoreline: one long S-curve that every street follows
const BA = -3.4, BK = 2 * Math.PI / 92, bend = x => BA * Math.sin(BK * x + 0.25), slope = x => BA * BK * Math.cos(BK * x + 0.25);
function layout(tokens, rows) {      // row 0 is the waterfront, the largest tokens stand in the last row, highest up the hill
  const all = tokens; tokens = all.filter(t => !t.lot || t.lot[0] === 's'); const n = tokens.length + 1, base = Math.floor(n / rows), extra = n - base * rows, sorted = CITY ? tokens.filter(t => t.lot[0] === 's') : [...tokens].sort((a, b) => b.mcap - a.mcap), cells = [], R = []; let i = 0;
  const centreOut = k => { const o = []; for (let q = 0; q < k; q++) o.push(Math.floor((k - 1) / 2) + (q % 2 ? Math.ceil(q / 2) : -Math.ceil(q / 2))); return o; };
  for (let r = rows - 1; r >= 0; r--) {
    const cnt = base + (r < extra ? 1 : 0) - (r === 0 ? 1 : 0), row = Array(cnt), co = centreOut(cnt);
    for (let q = 0; q < cnt; q++, i++) row[co[q]] = { tok: sorted[i], i, slot: CITY ? sorted[i].lot : 's' + i, st: CITY ? CITY.slots[+sorted[i].lot.slice(1)] : null, dm: dimsFor(sorted[i], all), r };
    if (r === 0) row.splice(Math.floor(cnt / 2), 0, { news: true, dm: NEWSDIM, r, i: -1 });
    R[r] = row;
  }
  // four extra lots at the ends of the rows: both ends when there are two rows, otherwise the narrowest rows get one each
  { const wide = r => R[r].reduce((s, k) => s + k.dm.LW + ALLEY, 0), got = Array(rows).fill(0), cap = Math.ceil(4 / rows); for (let j = 0; j < 4; j++) { let r = -1; for (let q = 0; q < rows; q++) if (got[q] < cap && (r < 0 || got[q] < got[r] || (got[q] === got[r] && wide(q) < wide(r)))) r = q;
      const tok = all.find(t => t.lot === 'e' + j), c = { slot: 'e' + j, i: tokens.length + j, r, dm: tok ? dimsFor(tok, all) : PLUSDIM }; if (tok) { c.tok = tok; c.st = CITY.extra[j]; } else c.plus = true; if (got[r]++ % 2 || (rows > 2 && r % 2)) R[r].unshift(c); else R[r].push(c); } }
  // blocks of one to three lots; a row's side streets must miss the junctions of the row below or meet them exactly
  seedv = 11 + tokens.length * 7 + rows; const V = [0], H = [0], bands = []; let prev = [], W = 0;
  const ok = (x, list) => list.every(p => Math.abs(p - x) >= NODEGAP);
  for (let r = 0; r < rows; r++) {
    const row = R[r], dep = Math.max(...row.map(k => k.dm.LD)), pitch = dep + 2 * HALF + 1.0; let best = null;
    for (let tr = 0; tr < 500; tr++) {
      const off = (sr() - 0.5) * Math.min(9, tr * 0.05 + 2), cuts = []; let run = 0;
      for (let q = 0; q < row.length - 1; q++) { run++; const cut = run >= 3 || (run >= 2 && sr() < 0.6) || (run === 1 && sr() < 0.18); cuts.push(cut); if (cut) run = 0; }
      const width = row.reduce((s, k) => s + k.dm.LW, 0) + cuts.reduce((s, c) => s + (c ? 2 * HALF + 0.3 : ALLEY), 0);
      let x = off - width / 2; const xs = [], cr = [];
      row.forEach((k, q) => { xs.push(x + k.dm.LW / 2); x += k.dm.LW; if (q < cuts.length) { if (cuts[q]) { cr.push(x + HALF + 0.15); x += 2 * HALF + 0.3; } else x += ALLEY; } });
      cr.unshift(xs[0] - row[0].dm.LW / 2 - HALF - 0.2 - (sr() < 0.4 ? 0 : srr(2.6, 7))); cr.push(x + HALF + 0.2 + (sr() < 0.4 ? 0 : srr(2.6, 7)));
      const C = cr.map(m => { const dx = slope(m) * pitch / 2; return [m - dx, m + dx]; });
      if (!C.every(c => ok(c[0], prev))) continue;
      const inner = cr.length - 2, sc = -Math.abs(off) * 0.25 - Math.abs(inner - (row.length > 3 ? 2 : 1)) - (cr[cr.length - 1] - cr[0]) * 0.03;
      if (!best || sc > best.sc) best = { sc, xs, C, width, off };
    }
    if (!best) { let x = -row.reduce((s, k) => s + k.dm.LW + ALLEY, 0) / 2; const xs = row.map(k => { const c = x + k.dm.LW / 2; x += k.dm.LW + ALLEY; return c; }); best = { xs, C: [], width: -2 * x, off: 0 }; }
    row.forEach((k, q) => { k.x = best.xs[q]; k.z = bend(k.x) - V[r] - HALF - k.dm.LD / 2 - 0.05; k.y = H[r]; k.ry = -Math.atan(slope(k.x));
      k.h = k.plus ? 0 : k.news ? 5.0 : heightFor(k, all); k.top = k.plus ? k.y : k.y + (k.news ? 8.55 : k.tall); cells.push(k); });
    bands.push(best.C); prev = best.C.map(c => c[1]); V.push(V[r] + pitch); H.push(H[r] + 3.4); W = Math.max(W, best.width / 2 + Math.abs(best.off));
  }
  return { n: tokens.length, rows, cells, V, H, bands, W: 2 * W, D: V[rows] };
}
// extend the plan beyond the district: more hillside streets, side streets out to both ends of the shore
function extend(L) {
  const { rows, V, H, bands } = L, edge = L.W / 2 + 5; L.K = rows + BACK;
  for (let b = 0; b < BACK; b++) { V.push(V[V.length - 1] + [9.4, 8.6, 9.0, 8.8, 9.2, 8.6][b]); H.push(H[H.length - 1] + [3.6, 3.2, 2.8, 2.6, 2.6, 2.8][b]); bands.push([]); }
  L.zs = (k, x) => { const o = Math.max(0, Math.abs(x) - edge); return bend(x) - V[k] - (x < 0 ? 0.055 : -0.022) * k * o * sm(0, 14, o); };
  L.hs = (k, x) => H[k] * (1 + sm(edge, edge + 30, Math.abs(x)) * (x < 0 ? -0.3 : 0.45) * Math.cos((Math.abs(x) - edge) * 0.05));
  let prev = [];
  for (let b = 0; b < L.K; b++) {
    const C = bands[b], up = (bands[b + 1] || []).map(q => q[0]), ok = (a, c) => prev.every(p => Math.abs(p - a) >= NODEGAP) && up.every(p => Math.abs(p - c) >= NODEGAP) && C.every(q => Math.abs(q[0] - a) >= NODEGAP + 1.5 && Math.abs(q[1] - c) >= NODEGAP + 1.5);
    const grow = (from, dir) => { let x = from; while (Math.abs(x) < EXT - 14 || x * dir < 0) { let hit = false;
      for (let t = 0; t < 24; t++) { const a = x + dir * (srr(8.5, 15) + t * 0.4), dx = slope(a) * (V[b + 1] - V[b]), c = a + dx + srr(-3.6, 3.6); if (Math.abs(a) < EXT - 8 && ok(a, c)) { C.push([a, c]); x = a; hit = true; break; } }
      if (!hit) x += dir * 6; } };
    const xs = C.map(c => c[0]); grow(xs.length ? Math.max(...xs) : srr(-8, 0), 1); grow(xs.length ? Math.min(...xs) : srr(0, 8), -1);
    C.sort((p, q) => p[0] - q[0]); prev = C.map(c => c[1]);
  }
  const ridge = x => 19 + 6 * Math.sin(x * 0.045 + 1.2) + 2.5 * Math.sin(x * 0.13 + 0.4);
  L.peak = (x, d) => L.hs(L.K, x) + ridge(x) * sm(0, 44, d) * (1 - 0.35 * sm(44, 80, d)) + (Math.sin(x * 0.31 + d * 0.2) + Math.sin(x * 0.17 - d * 0.37)) * 0.7 * sm(2, 12, d)
    + sm(70, 230, d) * (26 + 11 * Math.sin(x * 0.021 + 0.7) + 6 * Math.sin(x * 0.057 + d * 0.03)) + sm(60, 100, d) * 3 * Math.sin(x * 0.09 + d * 0.11);
}
function heightAt(x, z) {      // smooth ground height, used by the camera
  if (!lay || !lay.zs) return 0; const L = lay; if (z > L.zs(0, x)) return 0;
  for (let k = 0; k < L.K; k++) { const a = L.zs(k, x), b = L.zs(k + 1, x); if (z > b) return L.hs(k, x) + (L.hs(k + 1, x) - L.hs(k, x)) * (a - z) / (a - b); }
  return L.peak(x, L.zs(L.K, x) - z);
}
function fillerMat() {
  const q = DRAWN && !LITE ? 2 : 1, a = canvas(TC * 24 * q, TF * 28 * q), b = canvas(TC * 24 * q, TF * 28 * q), x = a.getContext('2d'), e = b.getContext('2d'); x.scale(q, q); e.scale(q, q); const SH = ['#5b7898', '#7d8fa6', '#46607f', '#8a86a8'];
  x.fillStyle = K('wall', '#b3aab4'); x.fillRect(0, 0, a.width, a.height); e.fillStyle = '#000'; e.fillRect(0, 0, b.width, b.height);
  for (let r = 0; r < TF; r++) for (let c = 0; c < TC; c++) {
    const X = c * 24 + 6, Y = r * 28 + 6; x.fillStyle = K('sill', '#d6cccc'); x.fillRect(X - 2, Y + 15, 16, 3); x.fillStyle = K('pane', '#39427e'); x.beginPath(); x.roundRect(X, Y, 12, 15, [6, 6, 2, 2]); x.fill();
    if (DRAWN) {      // a drawn window: frame, crossbar, shutters, and now and then a balcony or a band between the floors
      x.strokeStyle = '#f7f2e6'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = '#f7f2e6'; x.fillRect(X + 5.4, Y, 1.2, 15); x.fillRect(X, Y + 7, 12, 1.1); x.fillStyle = 'rgba(190,215,225,.4)'; x.fillRect(X + 1, Y + 9, 3.6, 4.5);
      if (c % 4 !== 3) { x.fillStyle = SH[r >> 2 & 3]; for (const u of [X - 5.2, X + 13]) { x.fillRect(u, Y + 1, 4.2, 14); x.fillStyle = 'rgba(30,25,25,.28)'; for (let k = 3; k < 14; k += 2.4) x.fillRect(u + 0.6, Y + k, 3, 0.8); x.strokeStyle = 'rgba(45,32,28,.7)'; x.lineWidth = 0.6; x.strokeRect(u, Y + 1, 4.2, 14); x.fillStyle = SH[r >> 2 & 3]; } }
      if ((c * 5 + r * 3) % 11 === 0) { x.fillStyle = '#4a4440'; x.fillRect(X - 5, Y + 9.5, 22, 1.1); for (let k = 0; k <= 22; k += 2.2) x.fillRect(X - 5 + k, Y + 9.5, 0.7, 7); x.fillStyle = '#e8dfcf'; x.fillRect(X - 6, Y + 16, 24, 2.6); }
      if (r % 4 === 3) { x.fillStyle = 'rgba(255,248,232,.75)'; x.fillRect(c * 24, r * 28 + 0.4, 24, 2.2); x.fillStyle = 'rgba(60,45,40,.35)'; x.fillRect(c * 24, r * 28 + 2.6, 24, 0.8); }
    }
    if (Math.random() < 0.2) { e.fillStyle = pick(['#c99650', '#d8a860', '#b87f48', '#8a86b0']); e.beginPath(); e.roundRect(X, Y, 12, 15, [6, 6, 2, 2]); e.fill(); e.fillStyle = 'rgba(40,30,60,.55)'; e.fillRect(X + 5.2, Y, 1.6, 15); e.fillRect(X, Y + 7, 12, 1.4); }
  }
  const ta = tex(a), tb = tex(b); for (const t of [ta, tb]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: ta, emissiveMap: tb, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.9 }); return m;
}
const SHADE = new THREE.MeshBasicMaterial({ map: softBox(canvas, tex), color: 0x0a0c26, transparent: true, opacity: 0.72, depthWrite: false });      // soft contact shadow, blue rather than black
const TINTS = K('tints', ['#fff1dc', '#f2e2d0', '#ffb39a', '#a9cbe8', '#d8bce8', '#a8dcc8', '#ffd08a', '#f0a8b8']);      // plaster colours of the small buildings, all muted
const PRESSM = DRAWN && !LITE ? new THREE.MeshStandardMaterial({ color: '#d9c7a8', roughness: 0.85 }) : fillerMat(), FILLM = soft.painted(fillerMat(), 'house'), FROOF = M(K('flat', '#807a98'), { roughness: 0.9 });
const ROOFS = LITE ? [] : ['gable', 'gable', 'hip', 'barrel'], ROOFM = soft.painted(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'roof'), RCOL = K('roofs', ['#5c6ca8', '#8a5fa0', '#c06a58', '#4a8a94', '#b0704e', '#6a74b0', '#c98a58']);
const FVAR = []; for (const wc of [2, 3, 5]) for (const hc of [1.6, 2.4, 3.2, 4.4]) {
  if (!LITE) { FVAR.push({ wc, hc, g: soft.houseGeo(wc, hc, TC, TF), list: [], mat: [FILLM, FROOF] }); continue; }
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wc / TC + (wc % 3) * 0.25, uv.getY(i) * Math.round(hc / 0.8) / TF + (hc > 2 ? 0.25 : 0));
  FVAR.push({ wc, hc, g, list: [], mat: [FILLM, FROOF] }); { const i = [...g.index.array]; g.setIndex([...i.slice(0, 12), ...i.slice(24), ...i.slice(12, 24)]); g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1); }      // walls in one go, then roof and floor
}
const roofGeos = LITE ? {} : { gable: soft.roofGeo('gable'), hip: soft.roofGeo('hip'), barrel: soft.roofGeo('barrel') };
const UNIT = new THREE.BoxGeometry(1, 1, 1), UNITB = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), LEAF = soft.puff(EASY), SOFT = LITE ? UNIT : soft.chunk(1, 1, 1, 0.16).translate(0, -0.5, 0), SOFTB = LITE ? UNITB : soft.chunk(1, 1, 1, 0.12);
const LEAFM = soft.painted(new THREE.MeshStandardMaterial({ color: K('leaf', '#58c79a'), roughness: 1 }), 'leafLite'), WOODM = soft.painted(new THREE.MeshStandardMaterial({ roughness: 1 }), LITE ? 'leafLite' : 'leaf');
// list items: x, y, z, scale x/y/z, heading, pitch
function instanced(geo, mat, list, colors) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((it, i) => { q.setFromEuler(e.set(0, it[6] || 0, it[7] || 0, 'YZX')); mx.compose(p.set(it[0], it[1], it[2]), q, s.set(it[3] ?? 1, it[4] ?? 1, it[5] ?? 1)); m.setMatrixAt(i, mx); if (colors) m.setColorAt(i, colors[i]); });
  m.frustumCulled = false; if (mat.isMeshStandardMaterial || Array.isArray(mat)) m.castShadow = !mat.transparent; world.add(m); return m;
}
// triangle soup collected into one mesh
class Soup {
  constructor() { this.p = []; this.c = []; this.n = []; }
  quad(a, b, c, d, col, n) { if (n) this.n.push([this.p.length, typeof n === 'function' ? [a, b, c, a, c, d].map(n) : [n[0], n[0], n[1], n[0], n[1], n[1]]]); this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) this.c.push(col.r, col.g, col.b); }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    const N = g.attributes.normal.array; for (const [o, q6] of this.n) { const k = N[o + 1] < 0 ? -1 : 1; q6.forEach((q, i) => { for (let j = 0; j < 3; j++) N[o + i * 3 + j] = q[j] * k; }); }      // soft shading along a slope: the normals at its two ends, or worked out per corner
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; world.add(m); return m; }
}

// ---------- streets as a network of junctions and lanes ----------
function path(P) {      // polyline with running length; at(u) gives position and direction
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
  return { P, L, len: L[L.length - 1] };
}
const AT = { x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0 };
function at(s, u) {
  const { P, L } = s, n = P.length; let lo = 0, hi = n - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= u) lo = m; else hi = m - 1; }
  const a = P[lo], b = P[lo + 1], d = L[lo + 1] - L[lo] || 1e-6, k = (u - L[lo]) / d;
  AT.x = a[0] + (b[0] - a[0]) * k; AT.y = a[1] + (b[1] - a[1]) * k; AT.z = a[2] + (b[2] - a[2]) * k; AT.tx = (b[0] - a[0]) / d; AT.ty = (b[1] - a[1]) / d; AT.tz = (b[2] - a[2]) / d;
  // blend toward the next piece so vehicles turn smoothly
  if (lo + 2 < n && k > 0.5) { const c = P[lo + 2], e = L[lo + 2] - L[lo + 1] || 1e-6, w = k - 0.5; AT.tx += ((c[0] - b[0]) / e - AT.tx) * w; AT.ty += ((c[1] - b[1]) / e - AT.ty) * w; AT.tz += ((c[2] - b[2]) / e - AT.tz) * w; }
  else if (lo > 0 && k < 0.5) { const c = P[lo - 1], e = L[lo] - L[lo - 1] || 1e-6, w = 0.5 - k; AT.tx += ((a[0] - c[0]) / e - AT.tx) * w; AT.ty += ((a[1] - c[1]) / e - AT.ty) * w; AT.tz += ((a[2] - c[2]) / e - AT.tz) * w; }
  const q = Math.hypot(AT.tx, AT.ty, AT.tz) || 1; AT.tx /= q; AT.ty /= q; AT.tz /= q; return AT;
}
function cut(P, a, b) { const s = path(P), o = [], n = Math.max(2, Math.ceil((s.len - a - b) / 0.8)); for (let i = 0; i <= n; i++) { at(s, a + (s.len - a - b) * i / n); o.push([AT.x, AT.y, AT.z]); } return o; }
function network(L) {
  const nodes = [], edges = [], onSt = Array.from({ length: L.K + 1 }, () => []);
  const node = (k, x) => { let n = onSt[k].find(m => Math.abs(m.x - x) < 0.05); if (!n) { n = { x, y: L.hs(k, x), z: L.zs(k, x), k, inc: [], out: [], deg: 0, occ: [] }; onSt[k].push(n); nodes.push(n); } return n; };
  for (let k = 0; k <= L.K; k++) { node(k, -EXT); node(k, EXT); }
  L.bands.forEach((C, b) => C.forEach(c => { const [xa, xb] = c, A = node(b, xa), B = node(b + 1, xb), P = [], len = Math.hypot(B.x - A.x, B.z - A.z), n = Math.ceil(len / 0.7);
    // the slope starts only behind the pavement it crosses, further back when the two streets meet at a sharp angle
    const dz = L.zs(b + 1, xb + 0.5) - L.zs(b + 1, xb - 0.5), cs = Math.abs((B.x - A.x) + (B.z - A.z) * dz) / len / Math.hypot(1, dz), top = c[2] = Math.min(2.8, (HALF + cs * ROAD / 2) / Math.sqrt(1 - Math.min(0.8, cs * cs)) + 0.2);
    for (const t of [...Array(n + 1).keys()].map(i => i / n).filter(t => Math.abs(t * len - 1.2) > 0.12 && Math.abs(len - t * len - top) > 0.12).concat(1.2 / len, 1 - top / len).sort((p, q) => p - q)) P.push([A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * ramp(len, t, top), A.z + (B.z - A.z) * t]);
    edges.push({ A, B, P, cross: b }); }));
  onSt.forEach((S, k) => { S.sort((a, b) => a.x - b.x); for (let i = 0; i < S.length - 1; i++) { const A = S[i], B = S[i + 1], P = [], n = Math.ceil((B.x - A.x) / 0.9); for (let j = 0; j <= n; j++) { const x = A.x + (B.x - A.x) * j / n; P.push([x, L.hs(k, x), L.zs(k, x)]); } edges.push({ A, B, P, st: k }); } });
  const lanes = [];
  for (const e of edges) { e.A.deg++; e.B.deg++; }
  for (const e of edges) for (const rev of [false, true]) {      // traffic keeps left
    const [A, B] = rev ? [e.B, e.A] : [e.A, e.B], Q = rev ? [...e.P].reverse() : e.P;
    const O = Q.map((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz); return [p[0] + tz / l * 0.5, p[1], p[2] - tx / l * 0.5]; });
    const ln = { ...path(cut(O, A.deg > 1 ? JR : 0.8, B.deg > 1 ? JR : 0.8)), A, B, veh: [], e }; lanes.push(ln); A.out.push(ln); B.inc.push(ln);
  }
  const link = (a, b) => {      // smooth path across a junction
    const pa = at(a, a.len), p0 = [pa.x, pa.y, pa.z], t0 = [pa.tx, pa.tz], pb = at(b, 0), p1 = [pb.x, pb.y, pb.z], t1 = [pb.tx, pb.tz], d = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), h = d * 0.42, P = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, m = 1 - t, c0 = m * m * m, c1 = 3 * m * m * t, c2 = 3 * m * t * t, c3 = t * t * t;
      P.push([c0 * p0[0] + c1 * (p0[0] + t0[0] * h) + c2 * (p1[0] - t1[0] * h) + c3 * p1[0], p0[1] + (p1[1] - p0[1]) * t, c0 * p0[2] + c1 * (p0[2] + t0[1] * h) + c2 * (p1[2] - t1[1] * h) + c3 * p1[2]]); }
    return { ...path(P), from: a, to: b, dot: t0[0] * t1[0] + t0[1] * t1[1] };
  };
  for (const n of nodes) for (const a of n.inc) a.next = n.out.filter(b => n.deg === 1 || b.e !== a.e).map(b => link(a, b));
  for (const n of nodes) { n.cur = Math.floor(sr() * n.inc.length); n.st = 0; n.t = srr(0, 4); }
  return { nodes, edges, lanes };
}

// ---------- news screen: mounted on the front of a press building with its own lot on the waterfront ----------
const SRCCOL = { CoinDesk: '#ffd23a', Cointelegraph: '#ffb347', Decrypt: '#7dd3ff', 'The Block': '#c9b6ff', 'Bitcoin Magazine': '#ff9a3a', 'DL News': '#7dffc8', CNBC: '#7dd3ff', 'CNBC Tech': '#7dffc8', 'Investing.com': '#ffb347' };
const news = { items: [], i: 0, t: 0, slide: 1, cur: null, prev: null, c: null, tex: null, ok: false };
let market = null; const mk = { c: null, tex: null };
function buildPress(k, L) {
  const g = new THREE.Group(), { w, d, LW, LD } = NEWSDIM, z = -LD / 2 + 0.6 + d / 2, h = k.h, SW = w - 0.5, SH = 3.05, trim = neon(K('trim', '#a9b8ff'), 0.8), steel = M(warm('#8791d6'));
  g.position.set(k.x, k.y, k.z); g.rotation.y = k.ry; world.add(g);
  box(g, LW, 0.5, LD, M(warm('#7a84c4')), 0, -0.38, 0);
  const body = new THREE.Mesh(prism(4, w, d, h), [PRESSM, FROOF, FROOF]); body.position.set(0, 0.12, z); g.add(body);
  for (const s of [-1, 1]) { box(g, 0.2, h + 0.3, d + 0.24, steel, s * (w / 2 + 0.02), 0.12, z); box(g, 0.05, h + 0.3, 0.05, trim, s * (w / 2 + 0.1), 0.12, z + d / 2 + 0.12); }
  box(g, w * 0.86, 0.95, 0.06, neon('#ffe0b0', 0.8), 0, 0.2, z + d / 2 + 0.02); for (let i = -4; i <= 4; i++) box(g, 0.05, 0.95, 0.06, steel, i * w * 0.105, 0.2, z + d / 2 + 0.05); box(g, w * 0.92, 0.1, 0.8, steel, 0, 1.22, z + d / 2 + 0.35); box(g, w * 0.92, 0.04, 0.04, trim, 0, 1.24, z + d / 2 + 0.76);
  // the screen, framed and fixed to the wall
  news.c = canvas(1024, Math.round(1024 * SH / SW)); news.tex = tex(news.c); news.tex.anisotropy = 8;
  const sy = h - SH / 2 - 0.12; box(g, SW + 0.24, SH + 0.24, 0.16, DARK, 0, sy - SH / 2 - 0.12, z + d / 2 + 0.06);
  const f = new THREE.Mesh(soft.panel(SW, SH, 0.2), new THREE.MeshBasicMaterial({ map: news.tex, color: new THREE.Color(0.95, 0.95, 0.95), fog: false })); f.position.set(0, sy, z + d / 2 + 0.16); g.add(f);
  for (const s of [-1, 1]) box(g, SW + 0.24, 0.05, 0.1, trim, 0, sy + s * (SH / 2 + 0.12) - 0.02, z + d / 2 + 0.1);
  // roof garden, antenna, and the searchlights that follow the headlines
  box(g, w + 0.24, 0.14, d + 0.24, steel, 0, h + 0.3, z); box(g, w + 0.3, 0.05, d + 0.3, trim, 0, h + 0.42, z); box(g, 1.5, 0.7, 1.1, steel, -w * 0.24, h + 0.44, z - 0.3); box(g, 0.06, 2.2, 0.06, M(warm('#9aa0b8')), -w * 0.24, h + 1.1, z - 0.3); ball(g, 0.09, neon('#ff3344', 2.5), -w * 0.24, h + 3.3, z - 0.3); const dish = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 8, 0, 6.3, 0, 1.1), M(warm('#c9d0e8'))); dish.position.set(w * 0.3, h + 0.95, z - 0.5); dish.rotation.x = 2.2; g.add(dish); for (const x of [-0.25, 0.25]) box(g, 0.3, 0.34, 0.3, neon('#fff2d0', 1.1), w * 0.1 + x, h + 0.44, z + 0.6);
  L.press = new THREE.Vector3(w * 0.1, h + 0.8, z + 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.ry).add(g.position); L.pressRy = k.ry;
  // market board on both side walls: total value, dominance, fear and greed
  mk.c = canvas(560, 640); mk.tex = tex(mk.c); const mm = new THREE.MeshBasicMaterial({ map: mk.tex }); for (const s of [-1, 1]) { const p = new THREE.Mesh(soft.panel(2.6, 2.97, 0.2), mm); p.position.set(s * (w / 2 + 0.15), h - 1.75, z); p.rotation.y = s * Math.PI / 2; g.add(p); }
  for (const x of [-LW * 0.36, LW * 0.36]) { box(g, 0.5, 0.2, 0.5, M(warm('#474d78')), x, 0.12, LD / 2 - 0.5); ball(g, 0.28, LEAFM, x, 0.48, LD / 2 - 0.5); }
  const gl = new THREE.PointLight(0x9fb0ff, 9, 9, 2); gl.position.set(0, 2.4, LD / 2 + 0.6); if (!EASY) g.add(gl); drawBoard(); drawMarket();
}
function drawMarket() {
  if (!mk.c) return; const x = mk.c.getContext('2d'), F = 'system-ui, "Segoe UI", Roboto, sans-serif', m = market || {}, W = 560; x.fillStyle = INK; x.fillRect(0, 0, W, 640); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#f5c400'; x.font = '900 40px ' + F; x.fillText(m.title || 'WHOLE MARKET', 26, 46);
  x.fillStyle = '#fff'; x.font = '900 76px ' + F; x.fillText(usd(m.mcap), 26, 122); x.textAlign = 'right'; x.fillStyle = m.ch24 >= 0 ? '#2cff7a' : '#ff6a5a'; x.font = '900 52px ' + F; if (m.ch24 != null) x.fillText((m.ch24 >= 0 ? '+' : '−') + Math.abs(m.ch24).toFixed(1) + '%', W - 26, 124);
  [...(SET === 'wallet' ? [] : [['Volume 24h', usd(m.vol)]]), ...(m.rows || [['Bitcoin share', m.btc ? m.btc.toFixed(1) + '%' : '–'], ['Ethereum share', m.eth ? m.eth.toFixed(1) + '%' : '–'], ['Bitcoin fee', m.fee ? m.fee + ' sat/vB' : '–']])].forEach(([l, v], i) => { const y = 206 + i * 56; x.textAlign = 'left'; x.fillStyle = '#8f9ad8'; x.font = '700 34px ' + F; x.fillText(l, 26, y); x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = '800 40px ' + F; x.fillText(v, W - 26, y, 300); });
  const f = m.gauge ? m.gauge.v : m.fng; x.textAlign = 'left'; x.fillStyle = '#8f9ad8'; x.font = '700 34px ' + F; x.fillText(m.gauge ? m.gauge.label : 'Fear and greed', 26, 448); if (f != null) { const c = f < 25 ? '#ff4a3a' : f < 45 ? '#ff9a3a' : f < 55 ? '#ffd84a' : f < 75 ? '#9ae85a' : '#2cff7a'; x.textAlign = 'right'; x.fillStyle = c; x.font = '900 48px ' + F; x.fillText(f, W - 26, 448); const g = x.createLinearGradient(26, 0, W - 26, 0); g.addColorStop(0, '#ff3a2a'); g.addColorStop(0.5, '#ffd84a'); g.addColorStop(1, '#2cff7a'); x.fillStyle = g; x.fillRect(26, 490, W - 52, 26); x.fillStyle = '#fff'; x.fillRect(26 + (W - 52) * f / 100 - 5, 478, 10, 50); x.textAlign = 'center'; x.fillStyle = c; x.font = '900 46px ' + F; x.fillText(((m.gauge ? m.gauge.text : m.fngText) || '').toUpperCase(), W / 2, 582); } mk.tex.needsUpdate = true;
}
function ago(at) { const m = Math.max(0, Math.round((Date.now() / 1000 - at) / 60)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; }
function wrapText(x, s, maxW, maxLines) {
  const lines = []; let cur = '';
  for (const wd of s.split(' ')) { const t = cur ? cur + ' ' + wd : wd; if (cur && x.measureText(t).width > maxW) { lines.push(cur); cur = wd; } else cur = t; }
  lines.push(cur); return lines.length <= maxLines && lines.every(l => x.measureText(l).width <= maxW) ? lines : null;
}
function drawItem(x, n, oy, W, H) {
  const F = 'system-ui, "Segoe UI", Roboto, sans-serif', bar = Math.round(H * 0.17), pad = 36, col = SRCCOL[n.source] || '#9fe8ff', area = H - bar - 40, LHT = 1.12;
  let size = 150, lines = null;
  for (; size > 30; size -= 3) { x.font = `800 ${size}px ${F}`; const l = wrapText(x, n.title, W - pad * 2, Math.floor(area / (size * LHT))); if (l) { lines = l; break; } }
  if (lines) for (let m = W - pad * 2; m > 300; m -= 20) { const l = wrapText(x, n.title, m, lines.length); if (!l) break; lines = l; }      // even out the lines, no lone last word
  if (!lines) { x.font = `800 30px ${F}`; lines = [n.title]; }
  x.fillStyle = '#f6f8ff'; x.textAlign = 'left'; x.textBaseline = 'middle';
  const lh = size * LHT, y0 = oy + 20 + area / 2 - (lines.length - 1) * lh / 2; lines.forEach((l, i) => x.fillText(l, pad, y0 + i * lh));
  const by = oy + H - bar; x.fillStyle = '#232b64'; x.fillRect(0, by, W, bar);
  x.font = `900 ${Math.round(bar * 0.56)}px ${F}`; const sw = x.measureText(n.source).width + 2 * pad; x.fillStyle = col; x.fillRect(0, by, sw, bar); x.fillStyle = '#05060a'; x.fillText(n.source, pad, by + bar / 2 + 2);
  x.font = `700 ${Math.round(bar * 0.48)}px ${F}`; x.textAlign = 'right'; x.fillStyle = '#cfd6ff'; x.fillText(n.at ? ago(n.at) : 'news', W - pad, by + bar / 2 + 2);
}
function drawBoard() {
  if (!news.c) return; if (news.slide >= 1) news.c = news.tex.image = canvas(news.c.width, news.c.height); const x = news.c.getContext('2d'), W = news.c.width, H = news.c.height, e = 1 - Math.pow(1 - news.slide, 3);
  x.fillStyle = INK; x.fillRect(0, 0, W, H);
  const cur = news.cur || { title: news.ok ? 'Loading headlines' : 'Waiting for the news feed', source: 'News', at: 0 };
  if (news.slide < 1 && news.prev) drawItem(x, news.prev, -H * e, W, H);
  drawItem(x, cur, news.slide < 1 ? H * (1 - e) : 0, W, H); news.tex.needsUpdate = true;
}
function updateBoard(dt) {
  if (!news.c || app.replay.active) return; if (news.slide < 1) { news.slide = Math.min(1, news.slide + dt * 1.8); drawBoard(); }
  news.t += dt; if (news.t > 9 && news.items.length > 1) { news.t = 0; news.i = (news.i + 1) % news.items.length; news.prev = news.cur; news.cur = news.items[news.i]; news.slide = 0; }
}
async function loadNews() {
  try { const was = SET, j = await (await fetch(query('news'))).json(); if (!j.items || !j.items.length) throw 0;
    if (was !== SET) return; const newest = !news.items.length || j.items[0].title !== news.items[0].title; news.items = j.items; news.ok = true;
    if (newest) { news.i = 0; news.prev = news.cur; news.cur = j.items[0]; news.t = 0; news.slide = news.prev ? 0 : 1; } else news.i %= j.items.length;   // a fresh headline goes up straight away
    drawBoard();
  } catch (e) { drawBoard(); }
}

// ---------- harbour: water that mirrors the tower colours, ferries and junks ----------
const NL = EASY ? 9 : 20, waterU = { rough: { value: 1 }, t: { value: 0 }, base: { value: new THREE.Color('#1a2f7c') }, day: { value: 0 }, fogC: { value: new THREE.Color() }, fogD: { value: 0.0075 }, LP: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, -99, 0)) }, LC: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) } };
const WATER = new THREE.ShaderMaterial({ uniforms: waterU, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; ${soft.AIR} uniform float t, fogD, day, rough; uniform vec3 fogC, base, LP[${NL}], LC[${NL}];
  void main(){ vec3 V = w - cameraPosition; float D = length(V); V /= D; vec2 p = w.xz;
    vec2 n = vec2(sin(p.x * 2.1 + p.y * 5.9 + t * 1.3) + sin(p.x * 4.3 - p.y * 11.3 - t * 1.9) * .8 + sin(p.x * 7.7 + p.y * 19.0 + t * 2.7) * .6, sin(p.y * 8.3 + p.x * .8 - t * 1.6) + sin(p.y * 17.1 - p.x * 2.3 + t * 2.3) * .8);
    float calm = rough / (1.0 + D * .012); vec3 N = normalize(vec3(n.x * .026 * calm, 1.0, n.y * .045 * calm)), R = reflect(V, N); vec2 r = normalize(R.xz); float re = R.y / length(R.xz);
    float fr = pow(1.0 - max(0.0, -V.y), 3.0); vec3 c = base * (1.0 + .07 * n.x * calm) + mix(base, fogC, .6) * fr * 1.1 + (vec3(.07, .11, .2) + day * .05) * smoothstep(1.7, 2.6, n.x + n.y) * calm;
    for (int i = 0; i < ${NL}; i++) { vec3 d = LP[i] - w; float q = length(d.xz); vec2 a = d.xz / q; float s = a.x * r.y - a.y * r.x, e = d.y / q - re; if (dot(a, r) > 0.0) c += LC[i] * (1.0 - day * .6) * exp(-s * s * 260.0 - e * e * 4.0) / (1.0 + q * .035); }
    gl_FragColor = vec4(mix(c, fogC, airOf(D, fogD)), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
let sides = [], boats = [], movers = [], tintW = null, nightMats = [];
function boat(type) {
  const g = new THREE.Group(), warm = neon('#ffd9a0', 1.5);
  if (type === 'ferry') { const gr = M('#4fb58a'), wh = M('#f4f0ea'); box(g, 5.2, 0.5, 1.5, gr); box(g, 6.0, 0.3, 1.1, gr, 0, 0.1); box(g, 4.8, 0.5, 1.4, wh, 0, 0.5); box(g, 4.5, 0.24, 1.44, warm, 0, 0.62); box(g, 3.9, 0.45, 1.25, wh, 0, 1.06); box(g, 3.6, 0.22, 1.29, warm, 0, 1.15); box(g, 4.3, 0.08, 1.4, gr, 0, 1.52); box(g, 0.4, 0.7, 0.4, M('#20242f'), 0.3, 1.55); box(g, 0.42, 0.14, 0.42, M('#d8c23a'), 0.3, 1.95); }
  else if (type === 'junk') { const wd = M('#a8704c'); box(g, 3.4, 0.45, 0.95, wd); box(g, 0.9, 0.5, 0.95, wd, -1.35, 0.4); box(g, 0.7, 0.25, 0.7, wd, 1.6, 0.35); box(g, 1.5, 0.3, 0.7, warm, -0.1, 0.42); box(g, 1.7, 0.08, 0.85, wd, -0.1, 0.72);
    const sm = new THREE.MeshStandardMaterial({ color: 0xe8604c, emissive: 0x7a1c18, emissiveIntensity: 0.7, side: THREE.DoubleSide, roughness: 0.8 });
    for (const [x, s] of [[-1.2, 0.75], [0, 1.15], [1.2, 0.85]]) { box(g, 0.06, 2.9 * s, 0.06, wd, x, 0.5, 0); const sh = new THREE.Shape(); sh.moveTo(-0.55, 0); sh.lineTo(0.45, 0.1); sh.quadraticCurveTo(0.7, 1.3, 0.25, 2.3); sh.lineTo(-0.35, 1.8); sh.quadraticCurveTo(-0.6, 0.9, -0.55, 0);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), sm); m.scale.setScalar(s); m.position.set(x, 0.95, 0.05); m.rotation.y = 0.35; g.add(m); for (let k = 1; k < 5; k++) { const b = box(g, 1.05 * s, 0.03, 0.03, wd, x, 0.95 + k * 0.42 * s, 0.09); b.rotation.y = 0.35; } } }
  else if (type === 'yacht') { const wh = M('#eef2f8'), gl = M('#0c1430', { roughness: 0.2 }); const h = box(g, 4.4, 0.6, 1.2, wh); h.geometry = h.geometry.clone(); const p = h.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) p.setZ(i, p.getZ(i) * (p.getY(i) > 0.3 ? 0.25 : 0.05)); box(g, 2.3, 0.42, 0.95, wh, -0.5, 0.6); box(g, 2.2, 0.2, 0.98, gl, -0.45, 0.72); box(g, 1.3, 0.34, 0.8, wh, -0.7, 1.02); box(g, 1.25, 0.16, 0.83, warm, -0.68, 1.1); box(g, 4.2, 0.04, 1.22, neon('#5ab0ff', 1.5), -0.05, 0.1); box(g, 0.05, 0.7, 0.05, wh, -0.9, 1.36); }
  else { const wd = M('#8f6a50'); box(g, 1.7, 0.24, 0.55, wd); box(g, 0.8, 0.4, 0.5, M('#d8c08a'), -0.1, 0.24); ball(g, 0.1, neon('#ff6a3a', 2.4), 0.75, 0.6, 0); }
  return g;
}
function buildHarbour(L) {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), WATER); w.position.y = SEA; world.add(w);
  boats = [['ferry', 13.5, 1, 1.2, 1], ['junk', 11, -1, 0.55, 9], ['yacht', 19, 1, 0.8, -26], ['ferry', 23, -1, 1.1, 24], ['sampan', 9.8, 1, 0.35, 16], ['sampan', 14.5, -1, 0.3, -18], ['sampan', 10.2, -1, 0.3, -32]].map(([ty, z, dir, v, x]) => { const g = boat(ty); toon.join(g); g.rotation.y = dir > 0 ? 0 : Math.PI; world.add(g); return { type: ty, g, z, dir, v, x, ph: rnd(6) }; });
  app.ads.build(boats, () => { const g = new THREE.Group(), hull = M(warm('#c8605a')); box(g, 9.4, 0.55, 2.4, hull); box(g, 9.0, 0.08, 2.2, M(warm('#7a84b8')), 0, 0.55); for (const s of [-1, 1]) box(g, 0.5, 0.34, 2.0, M(warm('#dfe4ea')), s * 4.4, 0.6); toon.join(g); world.add(g); const b = { type: 'barge', g, z: 9.6, dir: 1, v: 0.35, x: -10, ph: rnd(6), span: 13 }; boats.push(b); return b; });
  // piers
  for (const x of [-L.W * 0.32, L.W * 0.36]) { const z = bend(x) + SHORE; box(world, 2.0, 0.24, 5.0, M(warm('#a08468')), x, -0.3, z + 2.2); for (const s of [-1, 1]) for (const k of [0.4, 2.4, 4.4]) { box(world, 0.16, 1.4, 0.16, M(warm('#6a5468')), x + s * 0.8, -1.5, z + k); ball(world, 0.08, neon('#ffd9a0', 2), x + s * 0.88, 0.22, z + k); }
    box(world, 1.8, 0.08, 2.4, M(warm('#c9d0e8'), { roughness: 0.4 }), x, 1.0, z + 2.8); box(world, 1.86, 0.04, 2.46, neon('#ffe0a8', 0.8), x, 0.97, z + 2.8); for (const s of [-1, 1]) for (const k of [-1, 1]) box(world, 0.08, 1.1, 0.08, M(warm('#8a90ad')), x + s * 0.75, -0.06, z + 2.8 + k * 0.95); }
}
function moveHarbour(t, dt) {
  waterU.t.value = t; waterU.day.value = app.sky.now.day; waterU.rough.value = 1 + 0.9 * Math.max(0, -app.sky.now.heat) - 0.25 * Math.max(0, app.sky.now.heat); waterU.base.value.copy(app.sky.now.water); if (tintW) waterU.base.value.lerp(tintW, 0.45); waterU.fogC.value.copy(scene.fog.color); waterU.fogD.value = scene.fog.density;
  for (const b of boats) { b.x += b.dir * b.v * dt; if (b.span && Math.abs(b.x) > b.span) { b.x = b.span * Math.sign(b.x); b.dir = -Math.sign(b.x); } if (Math.abs(b.x) > 75) b.x = -75 * b.dir; b.g.position.set(b.x, SEA - 0.12 + Math.sin(t * 1.1 + b.ph) * 0.05, b.z + bend(b.x) * 0.6 + 1.5); b.g.rotation.x = Math.sin(t * 0.9 + b.ph) * 0.03; }
  towers.slice(0, NL - 1).forEach((w, i) => { waterU.LP.value[i].set(w.group.position.x, w.group.position.y + w.st - 1.5, w.group.position.z); waterU.LC.value[i].set(BCOL[w.band]).multiplyScalar([0.18, 0.28, 0.42][w.mag]); });
  for (const f of movers) f(t, dt);
}

function drawHub(L) { if (!L || !L.hub) return; const x = L.hub.getContext('2d'), G = market && market.gauge, f = G ? G.v : market && market.fng; x.fillStyle = INK; x.fillRect(0, 0, 256, 256); x.lineWidth = 22; x.lineCap = 'round'; for (let i = 0; i < 20; i++) { x.beginPath(); x.strokeStyle = `hsl(${i * 6},95%,55%)`; x.globalAlpha = f != null && i / 20 <= f / 100 ? 1 : 0.22; x.arc(128, 128, 104, 2.36 + i * 0.236, 2.4 + i * 0.236); x.stroke(); } x.globalAlpha = 1; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '900 96px system-ui, sans-serif'; x.fillText(f ?? '–', 128, 122); x.font = '800 27px system-ui, sans-serif'; x.fillStyle = '#cfd6ff'; x.fillText(f == null ? '' : G ? G.hub : f < 45 ? 'FEAR' : f < 55 ? 'NEUTRAL' : 'GREED', 128, 192); L.hubT.needsUpdate = true; }
// ---------- landmarks ----------
function buildLandmarks(L, moodCol) {
  movers = [];
  // observation wheel on the promenade: its rim takes the colour of the whole market
  const wx = -L.W / 2 - 6, g = new THREE.Group(), R = 3.6, wheel = new THREE.Group(); g.position.set(wx, 0, bend(wx) + 3.5); g.rotation.y = 0.35; world.add(g); wheel.position.y = R + 0.9; g.add(wheel);
  const rim = new THREE.MeshBasicMaterial({ color: 0xffffff }), st = M(warm('#d6daf6')); L.rim = rim; for (const z of [-0.35, 0.35]) { const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 60), rim); m.position.z = z; wheel.add(m); }
  for (let i = 0; i < 12; i++) { const s = box(wheel, 0.04, R, 0.04, st); s.rotation.z = i * Math.PI / 6; }
  toon.join(wheel); L.hub = canvas(256, 256); L.hubT = tex(L.hub); const hb = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ map: L.hubT })); hb.position.set(0, R + 0.9, 0.5); g.add(hb); drawHub(L);
  const cabs = []; for (let i = 0; i < 16; i++) { const c = box(g, 0.5, 0.5, 0.56, neon(['#ffc98a', '#ffa0b4', '#a8d4ff', '#b4ecc4'][i % 4], 0.75)); cabs.push(c); }
  for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) { const l = box(g, 0.14, R + 1.3, 0.14, st, s * 1.5, 0, z); l.rotation.z = s * 0.33; } toon.join(g, [...cabs, hb]);
  movers.push(t => { const a = t * 0.12; wheel.rotation.z = a; cabs.forEach((c, i) => { const q = a + i * Math.PI / 8; c.position.set(Math.cos(q) * R, R + 0.9 + Math.sin(q) * R - 0.4, 0); }); });
  // waterfront temple and garden pagoda
  const tx = L.W / 2 + 4.5, tg = new THREE.Group(); tg.position.set(tx, 0.05, bend(tx) + 3.4); tg.rotation.y = -Math.atan(slope(tx)); world.add(tg);
  const red = M(warm('#c8525a'), { emissive: 0x3a0c14, emissiveIntensity: 1 }), gold = neon('#ffcf7a', 0.85), hall = (x, z, w, d, h, y = 0) => { box(tg, w, h, d, red, x, y, z); box(tg, w * 0.7, h * 0.6, 0.05, neon('#ffb060', 0.9), x, y + 0.1, z + d / 2 + 0.01); const e = eaveGeo(w, d, h * 0.75, 0.42, 0.3, 0.32); const m = new THREE.Mesh(e.geo, TILE.green), n = new THREE.Mesh(e.edge, gold); m.position.set(x, y + h, z); n.position.copy(m.position); tg.add(m, n); };
  box(tg, 7.4, 0.16, 3.2, M(warm('#8f98d2'))); hall(-0.9, -0.2, 2.8, 1.6, 1.0, 0.16); { const wh = M(warm('#e8dfd0')), dm = new THREE.Mesh(new THREE.LatheGeometry([[0.72, 0], [0.8, 0.2], [0.74, 0.5], [0.4, 0.95], [0.08, 1.2], [0, 1.4]].map(p => new THREE.Vector2(...p)), 24), TILE.teal); box(tg, 1.7, 1.3, 1.7, wh, 2.4, 0.16, -0.1); box(tg, 0.5, 0.9, 0.05, neon('#ffc880', 0.9), 2.4, 0.2, 0.77); box(tg, 1.78, 0.05, 1.78, gold, 2.4, 1.46, -0.1); dm.position.set(2.4, 1.5, -0.1); tg.add(dm); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3, 12), wh); m.position.set(2.4 + s * 1.0, 1.66, -0.8); tg.add(m); const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 12), TILE.teal); c.position.set(2.4 + s * 1.0, 3.4, -0.8); tg.add(c); } }
  toon.join(tg);
  // ceremonial gate where the first climbing street leaves the waterfront, lanterns strung above the street behind it
  const inner = L.bands[0].filter(c => Math.abs(c[0]) < L.W / 2), lan = [], wire = [];
  inner.forEach((c, i) => { const [xa, xb, top] = c, za = L.zs(0, xa), zb = L.zs(1, xb), len = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / len, uz = (zb - za) / len, ry = Math.atan2(ux, uz) + Math.PI, pt = q => [xa + ux * q, L.hs(1, xb) * ramp(len, q / len, top), za + uz * q];
    if (i === 0) { const [px, py, pz] = pt(2.3), pg = new THREE.Group(); pg.position.set(px, py, pz); pg.rotation.y = ry; world.add(pg); for (const s of [-1, 1]) for (const o of [1.28]) box(pg, 0.2, 2.3, 0.2, red, s * o, -0.4, 0);
      box(pg, 3.0, 0.4, 0.16, red, 0, 1.6, 0); box(pg, 2.2, 0.24, 0.18, gold, 0, 1.68, 0); const e = eaveGeo(2.5, 0.3, 0.45, 0.32, 0.6, 0.3), m = new THREE.Mesh(e.geo, TILE.green), n = new THREE.Mesh(e.edge, gold); m.position.y = n.position.y = 2.05; pg.add(m, n); toon.join(pg); }
    if (i === 0) for (let q = 3.4; q < len - 2; q += 1.25) { const [x, y, z] = pt(q); wire.push([x, y + 2.05, z, 3.0, 0.015, 0.015, ry]); for (let j = -2; j <= 2; j++) lan.push([x + Math.cos(ry) * j * 0.58, y + 1.82 + j * j * 0.035, z - Math.sin(ry) * j * 0.58, 0.12, 0.14, 0.12]); } });
  if (lan.length) { instanced(SPHERE, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a48').multiplyScalar(1.05) }), lan); instanced(UNIT, M(warm('#20222e')), wire); }
  // the peak: a viewing terrace on the ridge and a tram climbing to it
  const px = 6, zk = L.zs(L.K, px) - HALF, py = L.peak(px, 40), pk = new THREE.Group(); pk.position.set(px, py, zk - 40); world.add(pk);
  box(pk, 1.6, 2.6, 1.6, M(warm('#7f8acc')), -1.2, -0.6); box(pk, 1.6, 2.6, 1.6, M(warm('#7f8acc')), 1.2, -0.6); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.9, 1.3, 24, 1), M(warm('#98a2e0'))); bowl.scale.z = 0.5; bowl.position.y = 2.6; pk.add(bowl); const br = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.07, 6, 40).rotateX(Math.PI / 2), neon('#ffe0a0', 0.9)); br.scale.z = 0.5; br.position.y = 3.25; pk.add(br); toon.join(pk);
  const tram = box(world, 0.7, 0.6, 1.7, neon('#ffa76a', 0.9)), rail = []; for (let q = 0; q < 38; q += 1) { const y = L.peak(px, q), y2 = L.peak(px, q + 1); rail.push([px, y + 0.1 + (y2 - y) / 2, zk - q - 0.5, Math.hypot(1, y2 - y), 0.05, 0.6, Math.PI / 2, Math.atan2(y2 - y, 1)]); } instanced(UNIT, M(warm('#8b94cc')), rail);
  movers.push(t => { const u = 19 - 17.5 * Math.cos(t * 0.07), y = L.peak(px, u), y2 = L.peak(px, u + 1); tram.position.set(px, y + 0.15, zk - u); tram.rotation.x = Math.atan2(y2 - y, 1); });
}

// the same shore, streets and hills again on both sides, so no camera ever finds the end of the city. Every second copy is mirrored, which makes
// the coast and the streets meet exactly; all copies share the original's geometry and are only drawn when in view
function surround(L) {
  sides = [];
  const src = [...world.children], v = FVAR.reduce((a, b) => (b.hc > a.hc ? b : a)), list = [];
  for (const k of L.cells) { const c = Math.cos(k.ry), s = Math.sin(k.ry), w = k.dm.LW / 2, d = k.dm.LD / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) { const lx = a * w / 2, lz = b * d / 2; list.push([k.x + lx * c + lz * s, k.y - 0.6, k.z - lx * s + lz * c, w - 0.3, v.hc * rnd(0.55, 1.05) + 0.6, d - 0.3, k.ry]); } }      // plain houses where the token lots are
  const f = instanced(v.g, v.mat, list, list.map(() => new THREE.Color(pick(TINTS)).multiplyScalar(rnd(0.75, 1.0)))); world.remove(f); src.push(f); if (!LITE) { const g = instanced(roofGeos.gable, ROOFM, list.map(p => [p[0], p[1] + p[4], p[2], p[3], 0.8, p[5], p[6]]), list.map(() => new THREE.Color(pick(RCOL)))); world.remove(g); src.push(g); }
  for (const n of [-2, -1, 1, 2]) { const g = new THREE.Group(); g.position.x = n * 2 * EXT; if (n % 2) g.scale.x = -1;
    for (const o of src) { let m; if (o.isInstancedMesh) { m = new THREE.InstancedMesh(o.geometry, o.material, 0); m.instanceMatrix = o.instanceMatrix; m.instanceColor = o.instanceColor; m.count = o.count; } else if (o.isMesh) m = new THREE.Mesh(o.geometry, o.material); else continue; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.renderOrder = o.renderOrder; g.add(m); }
    g.visible = false; sides.push(g); world.add(g); }
}
// draw a copy only when some part of its ground is really on screen
const sideP = new THREE.Vector3(), sideM = new THREE.Matrix4();
function showSides() { if (!lay) return; camera.updateMatrixWorld(); sideM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const back = lay.zs(lay.K, 0) - 280; for (const g of sides) { const c = g.position.x, s = Math.sign(c); let on = false;
  for (let i = 0; i <= 12 && !on; i++) for (let j = 0; j <= 20 && !on; j++) { const x = c - s * EXT + s * i / 12 * 2 * EXT, z = 14 + (back - 14) * (j / 20) ** 1.4; for (const y of [0, 45]) { sideP.set(x, y, z).applyMatrix4(sideM); if (Math.abs(sideP.x) < 1.25 && Math.abs(sideP.y) < 1.25 && sideP.z < 1 && sideP.z > -1) { on = true; break; } } }
  g.visible = on; } }
// ---------- shadows ----------
// The buildings stand still, so their shadows are drawn once and kept: again only when a tower changes, the light moves or a new city is built.
if (!LITE) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.shadowMap.autoUpdate = false; moon.castShadow = true; const n = innerWidth < 800 ? 2048 : 4096; moon.shadow.mapSize.set(n, n); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05; }
const sunDir = new THREE.Vector3(), sunWas = new THREE.Vector3(), sunBox = new THREE.Vector3(), sunM = new THREE.Matrix4(); let shadeKey = '', shadeAt = -9;
function shadows(now) {
  if (LITE || !lay || !lay.zs) return; sunDir.copy(moon.position).normalize(); const X = innerWidth < 800 ? Math.min(EXT, lay.W / 2 + 34) : EXT, back = lay.zs(lay.K, 0) - 40, c = moon.target.position.set(0, 6, (back + 8) / 2), S = moon.shadow.camera; moon.position.copy(c).addScaledVector(sunDir, 150);
  let key = lay.n + '|' + lay.K, busy = false; for (const t of towers) { key += t.tok.id + (t.up ? 'u' : 'd') + t.mag; if (t.grow < 1) busy = true; } const moved = sunDir.distanceTo(sunWas) > 0.012;
  if (key === shadeKey && !moved && now - shadeAt < (busy ? 0.25 : 30)) return; if (now - shadeAt < 0.2 && !moved && key !== '') { if (key !== shadeKey) return; } if (key !== shadeKey) { shadeAt = now - 28.8; } else shadeAt = now; shadeKey = key; sunWas.copy(sunDir);
  sunM.lookAt(moon.position, c, S.up).setPosition(moon.position).invert(); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const x of [-X, X]) for (const y of [-1, 26]) for (const z of [back, 8]) { sunBox.set(x, y, z).applyMatrix4(sunM).toArray().forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); }
  S.left = lo[0]; S.right = hi[0]; S.bottom = lo[1]; S.top = hi[1]; S.near = Math.max(1, -hi[2] - 30); S.far = -lo[2] + 10; S.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true;
}
const shaded = (g, cast) => g.traverse(o => { if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m.isMeshStandardMaterial || m.transparent) return; o.receiveShadow = true; if (cast) o.castShadow = true; });

function buildWorld(L) {
  world.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); world.clear(); nightMats = []; for (const v of FVAR) v.list = []; extend(L); const net = network(L), { nodes, edges, lanes } = net; L.net = net;
  const C = s => new THREE.Color(s), cLand = C(K('land', '#347f58')), cWall = C(K('stone', '#a898b0')), cQuay = C(K('quay', '#b5a8ae')), G1 = C(K('hill1', '#3d7a5c')), G2 = C(K('hill2', '#387058'));
  // terrain: flat terraces, a retaining wall behind each, then the wooded hill
  const T = new Soup(), N = 124, prof = x => { const o = [[bend(x) + SHORE, -2, cWall], [bend(x) + SHORE, 0, cWall], [L.zs(0, x) - HALF, 0, cQuay]];
    for (let k = 1; k <= L.K; k++) { const z = L.zs(k, x), y = L.hs(k, x); o.push([z + HALF + 0.75, L.hs(k - 1, x), cLand], [z + HALF, y, cWall], [z - HALF, y, cLand]); }
    const zk = L.zs(L.K, x) - HALF; for (let j = 1; j <= 24; j++) o.push([zk - j * 3.4, L.peak(x, j * 3.4), j % 2 ? G1 : G2]); for (let j = 1; j <= 24; j++) { const d = 81.6 + j * 4 + j * j * 0.35; o.push([zk - d, L.peak(x, d), j % 2 ? G1 : G2]); } return o; };
  const hillN = p => { const d = L.zs(L.K, p[0]) - HALF - p[2], h = (x, q) => L.peak(x, Math.max(0, q)), a = h(p[0] - 1.5, d) - h(p[0] + 1.5, d), b = h(p[0], d + 1.5) - h(p[0], d - 1.5), l = Math.hypot(a, 3, b); return [a / l, 3 / l, b / l]; };      // the hill is shaded as one smooth slope
  let A = prof(-EXT); for (let i = 1; i <= N; i++) { const x0 = -EXT + 2 * EXT * (i - 1) / N, x1 = -EXT + 2 * EXT * i / N, B = prof(x1);
    for (let j = 1; j < A.length; j++) T.quad([x0, A[j - 1][1], A[j - 1][0]], [x1, B[j - 1][1], B[j - 1][0]], [x1, B[j][1], B[j][0]], [x0, A[j][1], A[j][0]], j === 1 ? cWall : A[j][2], j > 1 + 2 * L.K ? hillN : undefined); A = B; }
  T.mesh(detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 'land', LITE));
  // streets: pavement, asphalt, markings
  const S = new Soup(), cWalk = C(K('walk', '#a79fae')), cRoad = C(K('road', '#34364f')), dash = [], lamps = [], hash = new Map(), hk = (x, z) => Math.floor(x / 3) * 4096 + Math.floor(z / 3);
  const ribbon = (P, w, dy, col) => { let a = null; P.forEach((p, i) => { const q = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 1)], tx = r[0] - q[0], ty = r[1] - q[1], tz = r[2] - q[2], l = Math.hypot(tx, tz), f = Math.hypot(tx, ty, tz), ox = -tz / l * w, oz = tx / l * w, b = [[p[0] - ox, p[1] + dy, p[2] - oz], [p[0] + ox, p[1] + dy, p[2] + oz], [-tx * ty / l / f, l / f, -tz * ty / l / f]];
    if (a) { S.quad(a[0], a[1], b[1], b[0], col, [a[2], b[2]]); } a = b; }); };
  const near = (x, z) => Math.abs(x) < L.W / 2 + 16 && z > L.zs(Math.min(L.K, L.rows + 1), x) - 4;
  // corners: where two streets meet the kerb turns in a curve; sides that run straight on keep an unbroken kerb
  const cKerb = C(K('kerb', '#e6dccf')), trim = new Map(edges.map(e => [e, { '1': [0, 0], '-1': [0, 0] }])), W1 = ROAD / 2, KW = 0.09, lift = (p, y) => [p[0], y, p[1]];
  for (const n of nodes) { if (n.deg < 2) continue; for (let i = 0; i < 12; i += 2) { const p = a => [n.x + Math.cos(a / 6 * Math.PI) * 0.98, n.y + 0.07, n.z + Math.sin(a / 6 * Math.PI) * 0.98]; S.quad([n.x, n.y + 0.07, n.z], p(i), p(i + 1), p(i + 2), cRoad); } const arms = []; for (const e of edges) for (const end of [0, 1]) if ((end ? e.B : e.A) === n) { const s = path(e.P), q = at(s, end ? s.len - 1.6 : 1.6), l = Math.hypot(q.x - n.x, q.z - n.z), d = [(q.x - n.x) / l, (q.z - n.z) / l]; arms.push({ e, end, s, d, a: Math.atan2(d[1], d[0]) }); }
    arms.sort((p, q) => p.a - q.a); arms.forEach((A, i) => { const B = arms[(i + 1) % arms.length], th = (B.a - A.a + 6.28319) % 6.28319; if (th > 2.7) return;
      const r = 0.6 * Math.min(1, (th / 1.5708) ** 2), u = (W1 + r) / Math.tan(th / 2), nA = [-A.d[1], A.d[0]], O = [n.x + A.d[0] * u + nA[0] * (W1 + r), n.z + A.d[1] * u + nA[1] * (W1 + r)], c = W1 / Math.tan(th / 2), K = [n.x + A.d[0] * c + nA[0] * W1, n.z + A.d[1] * c + nA[1] * W1], hc = HALF / Math.tan(th / 2), H = [n.x + A.d[0] * hc + nA[0] * HALF, n.z + A.d[1] * hc + nA[1] * HALF];
      trim.get(A.e)[A.end ? '-1' : '1'][A.end] = u; trim.get(B.e)[B.end ? '1' : '-1'][B.end] = u;
      const y = p => Math.max(...[A, B].map(q => { const v = Math.max(0, (p[0] - n.x) * q.d[0] + (p[1] - n.z) * q.d[1]); return at(q.s, q.end ? q.s.len - v : v).y; })), a0 = Math.atan2(-nA[1], -nA[0]), turn = Math.PI - th, ring = (k, rr) => { const g = a0 - turn * k; return [O[0] + Math.cos(g) * rr, O[1] + Math.sin(g) * rr]; }, m = LITE ? 4 : 8;
      for (let k = 0; k < m; k++) { const p = ring(k / m, r), q = ring((k + 1) / m, r), p2 = ring(k / m, r - KW), q2 = ring((k + 1) / m, r - KW), yp = y(p), yq = y(q); S.quad(lift(K, y(K) + 0.08), lift(p, yp + 0.08), lift(q, yq + 0.08), lift(q, yq + 0.08), cRoad); S.quad(lift(H, y(H) + 0.05), lift(p, yp + 0.05), lift(q, yq + 0.05), lift(q, yq + 0.05), cWalk); S.quad(lift(p, yp + 0.12), lift(q, yq + 0.12), lift(q2, yq + 0.12), lift(p2, yp + 0.12), cKerb); S.quad(lift(p, yp + 0.12), lift(q, yq + 0.12), lift(q, yq + 0.06), lift(p, yp + 0.06), cKerb); } }); }
  for (const e of edges) { const s = path(e.P), cr = e.cross !== undefined; ribbon(e.P, W1, 0.075, cRoad);
    for (const side of [1, -1]) { const [ta, tb] = trim.get(e)[side], n = Math.max(1, Math.ceil((s.len - ta - tb) / 1.1)); let a = null; for (let i = 0; i <= n; i++) { at(s, ta + (s.len - ta - tb) * i / n); const h = Math.hypot(AT.tx, AT.tz) || 1, ox = -AT.tz / h * side, oz = AT.tx / h * side, p = [W1, W1 + KW, HALF].map((w, j) => [AT.x + ox * w, AT.y + (j < 2 ? 0.12 : 0.05), AT.z + oz * w]); p.push([AT.x + ox * W1, AT.y + 0.05, AT.z + oz * W1], [-AT.tx * AT.ty / h, h, -AT.tz * AT.ty / h]); if (a) { S.quad(a[0], a[1], p[1], p[0], cKerb); S.quad(a[3], a[2], p[2], p[3], cWalk, [a[4], p[4]]); if (cr) S.quad(a[2], p[2], [p[2][0], p[2][1] - 4, p[2][2]], [a[2][0], a[2][1] - 4, a[2][2]], cWall); if (!LITE) S.quad(a[0], p[0], [p[0][0], p[0][1] - 0.06, p[0][2]], [a[0][0], a[0][1] - 0.06, a[0][2]], cKerb); } a = p; } }
    for (let u = 0; u <= s.len; u += 0.8) { at(s, u); const k = hk(AT.x, AT.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push([AT.x, AT.z]); }
    for (let u = JR + 1.1; u < s.len - JR - 0.8; u += 1.9) { at(s, u); dash.push([AT.x, AT.y + 0.09, AT.z, 0.9, 1, 0.06, Math.atan2(-AT.tz, AT.tx), Math.asin(AT.ty)]); }
    for (const [n, u, v, out] of [[e.A, JR - 0.32, JR + 0.12, 1], [e.B, s.len - JR + 0.32, s.len - JR - 0.12, -1]]) if (n.deg > 2 && near(n.x, n.z)) { at(s, u); const ry = Math.atan2(-AT.tz, AT.tx), pi = Math.asin(AT.ty); for (let q = -2; q <= 2; q++) dash.push([AT.x - AT.tz * q * 0.38, AT.y + 0.092, AT.z + AT.tx * q * 0.38, 0.5, 1, 0.19, ry, pi]); at(s, v); dash.push([AT.x - AT.tz * 0.49 * out, AT.y + 0.092, AT.z + AT.tx * 0.49 * out, 0.09, 1, 0.86, ry, Math.asin(AT.ty)]); }      // zebra crossing and the stop line in front of it
    if (near((e.A.x + e.B.x) / 2, (e.A.z + e.B.z) / 2)) for (let u = 2.6, i = 0; u < s.len - 2; u += 3.4, i++) { at(s, u); const sd = i % 2 ? 1 : -1, h = Math.hypot(AT.tx, AT.tz) || 1, ox = -AT.tz / h * sd, oz = AT.tx / h * sd; lamps.push([AT.x + ox * 1.3, AT.y, AT.z + oz * 1.3, ox, oz, Math.atan2(-oz, ox), 3, Math.atan2(-AT.tz, AT.tx), Math.asin(AT.ty)]); } }
  { const rm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); rm.userData.noSnow = true; S.mesh(detail(rm, 'street', LITE)); }
  instanced(new THREE.BoxGeometry(1, 0.012, 1), new THREE.MeshBasicMaterial({ color: 0x9a97b4 }), dash);
  // free-space tests against streets and token lots
  const open = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = hash.get(hk(x + i * 3, z + j * 3)); if (h) for (const p of h) if (Math.hypot(p[0] - x, p[1] - z) < r) return false; } return true; };
  const inLot = (x, z, m) => L.cells.some(k => { const dx = x - k.x, dz = z - k.z, c = Math.cos(k.ry), s = Math.sin(k.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < k.dm.LW / 2 + m && Math.abs(lz) < k.dm.LD / 2 + m; });
  const fits = (x, z, w, d, ry) => { const c = Math.cos(ry), s = Math.sin(ry); for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) { const lx = a * w / 2, lz = b * d / 2, X = x + lx * c + lz * s, Z = z - lx * s + lz * c; if (!open(X, Z, HALF + 0.05) || inLot(X, Z, 0.12)) return false; } return true; };
  const trees = [], tree = (x, y, z, s) => trees.push([x, y, z, s]), grass = [], roofs = [], plots = [], caps = { gable: [], hip: [], barrel: [] }, capC = { gable: [], hip: [], barrel: [] }, chim = [], blades = BLADES.map(() => []);
  // small unlabelled buildings: always lower and darker than a token tower; some carry tiled roofs
  const put = (x, y, z, w, d, h, ry, front) => { let best = null; for (const v of FVAR) { const e = Math.abs(v.wc - w / 0.7) * 2 + Math.abs(v.hc - h); if (!best || e < best.e) best = { v, e }; }
    const hh = h > 5 ? h : best.v.hc * rnd(0.9, 1.1); best.v.list.push([x, y - 0.6, z, w, hh + 0.6, d, ry]);
    const tiled = sr() < 0.05; const p = { x, y, z, w, d, h: hh, ry, front, tiled }; plots.push(p); if (!LITE && !tiled && Math.random() < 0.8) { p.roof = pick(ROOFS); const turn = d > w * 1.15, a = turn ? d : w, b = turn ? w : d, rh = Math.min(0.95, b * rnd(0.34, 0.46)), col = new THREE.Color(pick(RCOL)).multiplyScalar(rnd(0.85, 1.1)); caps[p.roof].push([x, y + hh - 0.02, z, a, rh, b, ry + (turn ? Math.PI / 2 : 0)]); capC[p.roof].push(col); if (Math.random() < 0.45) { const c = Math.cos(ry), s = Math.sin(ry), lx = w * pick([-0.26, 0.26]), lz = d * pick([-0.2, 0.2]); chim.push([x + lx * c + lz * s, y + hh + rh * 0.25, z - lx * s + lz * c, 0.2, rh * 0.75 + 0.18, 0.2, ry]); } }
    if (tiled) roofs.push([x, y + hh, z, w, rnd(0.6, 0.95), d, ry]); else if (sr() < 0.62) { const u = [rnd(-0.2, 0.2) * w, rnd(0.25, 0.5)]; if (!p.roof) best.v.list.push([x + u[0], y + hh, z, w * 0.35, u[1], d * 0.35, ry]); }      // plant room on a flat roof
    if (front && sr() < 0.34 && hh > 1.5) { const o = (sr() < 0.5 ? -1 : 1) * (w / 2 - 0.3), c = Math.cos(ry), s = Math.sin(ry), f = d / 2 + 0.07; pick(blades).push([x + o * c + f * s, y + hh * 0.56, z - o * s + f * c, 0.36, 1.25, 1, ry]); } };
  for (let b = 0; b < L.K; b++) { const hill = b >= L.rows, cs = L.bands[b];
    const park = cs.map(() => sr() < 0.13);
    for (const lane of [0, 1, 2]) { let x = -EXT + 3; while (x < EXT - 3) { const w = hill ? srr(1.5, 2.5) : srr(1.8, 3.2), xc = x + w / 2, zf = L.zs(b, xc) - HALF - 0.15, D = zf - (L.zs(b + 1, xc) + HALF + 0.9), n = D < 3.6 ? 1 : D < 8.6 ? 2 : 3; x += w + (sr() < 0.1 ? 1.6 : 0.22);
      if (lane >= n) continue; const d = D / n - 0.35, z = zf - D * (lane + 0.5) / n, ry = -Math.atan(slope(xc)), y = L.hs(b, xc); let bi = 0; while (bi < cs.length && cs[bi][0] < xc) bi++;
      if (park[bi] && !hill) { if (fits(xc, z, w, d, ry)) { grass.push([xc, y + 0.02, z, w + 0.3, 0.05, d + 0.3, ry]); for (let q = 0; q < 2; q++) tree(xc + rnd(-0.4, 0.4) * w, y, z + rnd(-0.4, 0.4) * d, rnd(0.9, 1.4)); } continue; }
      if (fits(xc, z, w, d, ry)) put(xc, y, z, w, d, hill ? (sr() < 0.07 ? srr(5.4, 7.2) : srr(2.0, 4.6)) : b === 0 ? srr(1.4, 2.6) : srr(1.5, 3.3), ry, lane === 0 && near(xc, z));
      else for (const q of [-0.3, 0.3]) { const X = xc + q * w, Z = z + rnd(-0.3, 0.3) * d; if (open(X, Z, HALF + 0.35) && !inLot(X, Z, 0.35)) tree(X, y, Z, rnd(0.8, 1.1)); } } } }
  // promenade along the harbour
  for (let x = -EXT + 2; x < EXT - 2; x += 1) { const z = bend(x) + SHORE; if (Math.round(x) % 3 === 0) { lamps.push([x, 0, z - 0.45, 0, 1, Math.PI / 2, 2.1, 0, 0]); } else if (Math.abs(x + L.W / 2 + 6) > 4.5 && Math.abs(x - L.W / 2 - 4.5) > 4.5 && sr() < 0.42) tree(x, 0, z - srr(1.2, 2.8), rnd(0.8, 1.15)); }
  { const rail = []; for (let x = -EXT; x < EXT; x += 1.5) { const a = Math.atan(slope(x + 0.75)); rail.push([x + 0.75, 0.42, bend(x + 0.75) + SHORE - 0.12, 1.55, 0.07, 0.07, -a]); } instanced(UNIT, M(K('rail', '#c4ccf6')), rail); }
  { const tops = []; for (let k = 1; k <= L.K; k++) for (let x = -EXT; x < EXT; x += 2) { const z0 = L.zs(k, x) + HALF, z1 = L.zs(k, x + 2) + HALF, y0 = L.hs(k, x), y1 = L.hs(k, x + 2); if ([0.2, 1, 1.8].every(q => open(x + q, z0 + (z1 - z0) * q / 2 + 0.35, HALF + 0.1))) tops.push([x + 1, (y0 + y1) / 2 + 0.3, (z0 + z1) / 2 + 0.02, Math.hypot(2, z1 - z0), 0.1, 0.14, -Math.atan2(z1 - z0, 2), Math.atan2(y1 - y0, 2)]); } instanced(UNIT, M(K('top', '#dcc6b4')), tops); }
  // the wooded hill and the lamps of its winding road
  // the last houses climb the hill in loose rows, fewer and fewer of them, while the trees between them close up into the forest
  const land = country(sr); const taken = new Set(), spot = (x, d) => Math.round(x / 1.6) * 512 + Math.round(d / 1.6), REACH = 44, thin = d => sm(4, REACH, d);
  for (let d = 1.6; d < REACH; d += 2.9 + d * 0.035) for (let x = -EXT + 3; x < EXT - 3;) { const w = srr(1.5, 2.6), e = d + 6 * Math.sin(x * 0.11 + 1) + 4 * Math.sin(x * 0.27), dp = srr(1.4, 1.9), xc = x + w / 2, dd = d + srr(-0.35, 0.35); x += w + srr(0.25, 0.8) + thin(d) * 1.2; if (sr() < thin(e) * 1.05 || Math.abs(xc - 6) < 2.6 || land.taken(xc, dd + dp / 2, w / 2 + 0.9)) continue;
    const z = L.zs(L.K, xc) - HALF - dd - dp / 2, h0 = srr(1.5, 3.0) * (1 - 0.25 * thin(d)), y = Math.min(L.peak(xc - w / 2, dd), L.peak(xc + w / 2, dd), L.peak(xc, dd)); put(xc, y, z, w, dp, h0 + Math.max(0, L.peak(xc, dd + dp) - y) * 0.6, -Math.atan(slope(xc)) + srr(-0.12, 0.12), false); for (let q = -1; q <= 1; q++) for (const f of [0, dp]) taken.add(spot(xc + q * w * 0.45, dd + f)); }
  const wood = [], wc = [], LG = K('wood', ['#3f9470', '#55a86c', '#3a8478', '#74b466']).map(C); for (let i = 0; i < 2600; i++) { const x = srr(-EXT, EXT), d = 1.2 + 66 * sr(), s = srr(0.6, 1.35) * (0.85 + 0.45 * thin(d)); if (Math.abs(x - 6) < 1.4 || land.taken(x, d, s * 0.8) || sr() > (DRAWN ? 0.08 : 0.16) + 0.84 * sm(8, 46, d) || taken.has(spot(x, d))) continue; wood.push([x, L.peak(x, d) + s * 0.5, L.zs(L.K, x) - HALF - d, s, s * 1.05, s]); wc.push(LG[i % 4]); }
  for (let i = 0; i < 1300; i++) { const x = srr(-EXT, EXT), d = 62 + 190 * sr(), s = srr(1.3, 2.8) * 1.25; wood.push([x, L.peak(x, d) + s * 0.4, L.zs(L.K, x) - HALF - d, s, s * 1.05, s]); wc.push(LG[i % 4]); }
  instanced(LEAF, WOODM, wood, wc); if (DRAWN) buildCountry(land, Soup, L.peak, x => L.zs(L.K, x) - HALF, world, [LEAF, WOODM], instanced);
  const pl = []; for (let i = 0; i < 230; i++) { const u = i / 230, leg = u * 6, k = Math.floor(leg), f = leg - k, x = (k % 2 ? 1 - f : f) * 62 - 30 + Math.sin(k) * 5, d = 3 + (k + sm(0.75, 1, f)) * 6; pl.push([x, L.peak(x, d) + 0.7, L.zs(L.K, x) - HALF - d, 0.17, 0.17, 0.17]); }
  instanced(UNIT, neon('#ffc987', 1.1), pl);
  const RC = (DRAWN ? ['#4f78a8', '#7a80b4', '#6a84c8', '#8a9cb4'] : ['#4aa79c', '#c06a6c', '#6a84c8', '#a8846e']).map(C);
  instanced(UNITB, M(K('grass', '#5aa88a')), grass);
  for (const v of FVAR) if (v.list.length) instanced(v.g, v.mat, v.list, v.list.map(() => new THREE.Color(pick(TINTS)).multiplyScalar(rnd(0.78, 1.05))));
  for (const k in caps) if (caps[k].length) instanced(roofGeos[k], ROOFM, caps[k], capC[k]); if (chim.length) instanced(SOFTB, M(K('chim', '#b98a94')), chim);
  if (roofs.length) instanced(eaveGeo(1, 1, 1, 0.13, 0.25, 0.22).geo, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), roofs, roofs.map(() => pick(RC)));
  blades.forEach((l, i) => { if (l.length) instanced(new THREE.PlaneGeometry(1, 1), BLADES[i], l); });
  instanced(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), M(warm('#8d96cc')), lamps.map(p => [p[0], p[1] + 0.8, p[2]]));
  instanced(SOFT, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd79a').multiplyScalar(1.7) }), lamps.map(p => [p[0] - p[3] * 0.1, p[1] + 1.56, p[2] - p[4] * 0.1, 0.2, 0.22, 0.2, p[5]]));
  const lampM = new THREE.MeshBasicMaterial({ map: GLOW, color: LITE ? 0xff8a30 : 0xffb060, transparent: true, opacity: LITE ? 0.3 : 0.5, blending: THREE.AdditiveBlending, depthWrite: false }); nightMats.push([lampM, LITE ? 0.3 : 0.5]);
  instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), lampM, lamps.map(p => [p[0] - p[3] * 0.6, p[1] + 0.14, p[2] - p[4] * 0.6, p[6] * 1.25, 1, p[6] * 1.25, p[7], p[8]]));
  instanced(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 6), M('#8a6a6e'), trees.map(([x, y, z]) => [x, y + 0.4, z]));
  const LC = K('street', ['#58c79a', '#6cd49a', '#4fb8a8', '#84cf86', '#ff9fc8']).map(C), leaves = [], lcol = [];
  for (const [x, y, z, s] of trees) { const col = Math.random() < 0.8 ? LC[Math.floor(rnd(4))] : LC[4];      // one in five is a blossom tree
    if (!LITE) { leaves.push([x, y + 1.14 * s, z, 0.64 * s, 0.68 * s, 0.64 * s, rnd(6.28)]); lcol.push(col); } else for (const [dx, dy, dz, r] of [[0, 1.24, 0, 0.52], [0.28, 0.98, 0.12, 0.4], [-0.27, 1.0, -0.06, 0.38]]) { leaves.push([x + dx * s, y + dy * s, z + dz * s, r * s, r * s, r * s]); lcol.push(col); } }
  instanced(LITE ? LEAF : soft.crown(MID), WOODM, leaves, lcol);
  dress({ THREE, L, SOFTB, LEAFM: WOODM, LITE, instanced, UNIT, UNITB, LEAF, SPHERE, SHADE, M: (c, o) => M(warm(c), o), neon, GLOW, nightMats, trees, plots, lamps, bend, slope, SHORE, HALF, near });
  surround(L); if (DRAWN) buildMountains(scene, world, L.zs(L.K, 0));
  L.shore = x => bend(x) + SHORE; L.piece = null; buildPress(L.cells.find(k => k.news), L); buildHarbour(L); buildLandmarks(L); if (!LITE) shaded(world, false); buildTraffic(L); if (!LITE) world.children.forEach(o => { if (o.isInstancedMesh && o.material.isMeshStandardMaterial) o.receiveShadow = true; }); shadeKey = ''; app.sky.build(L, world); app.festive.build(L, world);
}

// ---------- traffic: vehicles keep their distance, queue at red lights and never enter a blocked crossing ----------
const VC = { car: ['#ff6b70', '#5fa8ff', '#fbf4ea', '#7880c4', '#4fd0a2', '#d9d6ee', '#5a62b0', '#a884ff', '#ffdc9a', '#ff9f7a'], van: ['#f4f2f8', '#d4d6ee', '#6f92d8', '#f6e6c0'], truck: ['#f0706a', '#5a9ae0', '#f0eef6', '#5cba8a', '#f6c04a'], bus: ['#f2706a', '#58a6ee', '#5cc894'], moto: ['#ff6b70', '#4a5096', '#ffd25a', '#5fa8ff', '#f0f0fa'] };
// share of each vehicle type on an ordinary city street
const MIX = [['car', 0.60], ['moto', 0.17], ['taxi', 0.06], ['van', 0.06], ['truck', 0.045], ['bus', 0.03], ['police', 0.012], ['ambulance', 0.012], ['fire', 0.011]];
// parts: [kind, offset along, height centre, offset across, length, height, width, colour]; kind s = body, g = light, r/b = flashing
function vehicle(type) {
  const c = a => pick(VC[a]), HEAD = [2.6, 2.4, 1.9], TAIL = [2.4, 0.2, 0.3], GL = '#3a4590';
  const lights = (len, w, y = 0.24) => [['g', len / 2, y, 0, 0.05, 0.09, w, HEAD], ['g', -len / 2, y, 0, 0.05, 0.08, w, TAIL]];
  if (type === 'moto') { const col = c('moto'); return { len: 0.55, wid: 0.14, v: rnd(3.4, 5.0), parts: [['s', 0, 0.17, 0, 0.55, 0.14, 0.1, '#22252f'], ['s', -0.04, 0.36, 0, 0.16, 0.26, 0.15, col], ['s', -0.04, 0.53, 0, 0.12, 0.1, 0.12, '#e8e8ee'],
    ['g', 0.28, 0.24, 0, 0.04, 0.06, 0.07, HEAD], ['g', -0.28, 0.22, 0, 0.04, 0.05, 0.06, TAIL]] }; }
  if (type === 'van') return { len: 1.3, wid: 0.5, v: rnd(2.6, 3.6), parts: [['s', 0, 0.36, 0, 1.3, 0.46, 0.5, c('van')], ['s', 0.47, 0.46, 0, 0.3, 0.16, 0.52, GL], ...lights(1.3, 0.4)] };
  if (type === 'ambulance') return { len: 1.35, wid: 0.5, v: rnd(3.4, 4.2), parts: [['s', 0, 0.36, 0, 1.35, 0.46, 0.5, '#f4f4f8'], ['s', 0, 0.3, 0, 1.37, 0.08, 0.52, '#e02a2a'], ['s', 0.5, 0.46, 0, 0.3, 0.16, 0.52, GL],
    ['r', 0.3, 0.63, -0.14, 0.14, 0.07, 0.14, [3, 0.2, 0.2]], ['b', 0.3, 0.63, 0.14, 0.14, 0.07, 0.14, [3, 0.2, 0.2]], ...lights(1.35, 0.4)] };
  if (type === 'truck') { const col = c('truck'); return { len: 2.3, wid: 0.54, v: rnd(2.1, 2.9), parts: [['s', 0.85, 0.37, 0, 0.6, 0.5, 0.5, col], ['s', 0.98, 0.47, 0, 0.36, 0.18, 0.52, GL], ['s', -0.33, 0.46, 0, 1.62, 0.66, 0.54, pick(['#c9ccd6', '#8f94a8', col])], ['s', 0, 0.12, 0, 2.2, 0.1, 0.4, '#15161f'], ...lights(2.3, 0.42)] }; }
  if (type === 'bus') return { len: 2.3, wid: 0.54, v: rnd(2.1, 2.8), parts: [['s', 0, 0.39, 0, 2.3, 0.54, 0.54, c('bus')], ['g', 0, 0.48, 0, 2.1, 0.15, 0.56, [0.75, 0.7, 0.5]], ['s', 0, 0.67, 0, 2.2, 0.04, 0.5, '#e8e8ee'], ...lights(2.3, 0.44)] };
  if (type === 'fire') return { len: 2.0, wid: 0.54, v: rnd(3.0, 3.8), parts: [['s', 0, 0.38, 0, 2.0, 0.5, 0.54, '#d8201c'], ['s', 0.82, 0.48, 0, 0.3, 0.17, 0.56, GL], ['s', -0.2, 0.67, 0, 1.4, 0.07, 0.22, '#c9ccd6'], ['s', 0, 0.2, 0, 2.02, 0.06, 0.56, '#f2c230'],
    ['r', 0.72, 0.67, -0.14, 0.14, 0.07, 0.14, [3, 0.2, 0.2]], ['b', 0.72, 0.67, 0.14, 0.14, 0.07, 0.14, [3, 0.2, 0.2]], ...lights(2.0, 0.44)] };
  const body = type === 'taxi' ? '#f2c230' : type === 'police' ? '#f4f4f8' : c('car'), parts = LITE ? [['s', 0, 0.22, 0, 1.0, 0.2, 0.44, body], ['s', -0.05, 0.39, 0, 0.5, 0.16, 0.38, GL], ...lights(1.0, 0.36, 0.22)] : [['s', 0, 0.25, 0, 1.0, 0.25, 0.45, body], ['s', -0.06, 0.45, 0, 0.62, 0.24, 0.4, GL], ['s', -0.06, 0.57, 0, 0.5, 0.08, 0.37, body], ['s', 0, 0.12, 0, 0.76, 0.17, 0.42, '#2a2f66'], ...lights(1.0, 0.36, 0.26)];
  if (type === 'taxi') parts.push(['g', -0.05, LITE ? 0.5 : 0.65, 0, 0.12, 0.09, 0.22, [1.8, 1.6, 0.6]]);
  if (type === 'police') parts.push(['s', 0.28, 0.24, 0, 0.3, 0.2, 0.46, '#4a62c0'], ['r', -0.05, LITE ? 0.5 : 0.65, -0.1, 0.1, 0.06, 0.14, [3, 0.2, 0.2]], ['b', -0.05, LITE ? 0.5 : 0.65, 0.1, 0.1, 0.06, 0.14, [0.2, 0.4, 3]]);
  return { len: 1.0, wid: 0.44, v: type === 'police' ? rnd(3.4, 4.2) : rnd(2.6, 4.0), parts };
}
const SIGC = { red: new THREE.Color(1.7, 0.08, 0.06), yel: new THREE.Color(1.5, 1.0, 0.06), grn: new THREE.Color(0.06, 1.5, 0.3), off: new THREE.Color(0.09, 0.1, 0.2) };
function buildTraffic(L) {
  const { lanes, nodes } = L.net; let nS = 0, nG = 0; const all = [];
  for (const ln of lanes) { let u = rnd(1.4, 5);
    while (u < ln.len - 1.4) {
      let k = Math.random(), type = 'car'; for (const [n, p] of MIX) { if (k < p) { type = n; break; } k -= p; }
      const v = vehicle(type); if (u + v.len / 2 > ln.len - 0.2 || u - v.len / 2 < 0.2) break; v.u = u; v.vel = v.v * 0.6; v.lat = type === 'moto' ? rnd(-0.2, 0.2) : 0; v.seg = v.ln = ln; v.ph = rnd(6.28); v.wait = 0; v.go = null;
      v.sp = v.parts.filter(p => p[0] === 's'); v.gp = v.parts.filter(p => p[0] !== 's'); v.si = nS; v.gi = nG; nS += v.sp.length; nG += v.gp.length;
      ln.veh.push(v); all.push(v); u += v.len + rnd(4, 15) * (ln.A.k > L.rows + 2 ? 2.6 : 1); } }
  const solid = new THREE.InstancedMesh(SOFT, new THREE.MeshStandardMaterial({ roughness: 0.6 }), nS);
  const glow = new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial(), nG);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: GLOW, color: 0xfff0c8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }), all.length);
  const col = new THREE.Color();
  for (const v of all) { v.sp.forEach((p, k) => solid.setColorAt(v.si + k, col.set(p[7]))); v.gp.forEach((p, k) => glow.setColorAt(v.gi + k, col.setRGB(...p[7]))); }
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SHADE, all.length);
  nightMats.push([pool.material, 0.28]); for (const m of [shade, solid, glow, pool]) { m.frustumCulled = false; world.add(m); }
  // one signal post per approach, on the kerb beside the stop line
  const posts = [], lampPos = [], sig = [];
  for (const n of nodes) if (n.deg > 2 && Math.abs(n.x) < L.W / 2 + 22) n.inc.forEach((ln, i) => {
    at(ln, ln.len); const x = AT.x + AT.tz * 0.72, z = AT.z - AT.tx * 0.72, y = AT.y; posts.push([x, y, z, 0.06, 1.3, 0.06], [x, y + 1.25, z, 0.17, 0.52, 0.17]);
    for (let k = 0; k < 3; k++) lampPos.push([x, y + 1.35 + (2 - k) * 0.16 + 0.08, z, 0.19, 0.1, 0.19]); sig.push({ n, i, st: -1 }); });
  instanced(SOFTB, M('#4a5196'), posts);
  const lamp = instanced(UNIT, new THREE.MeshBasicMaterial(), lampPos, lampPos.map(() => SIGC.off));
  traffic = { lanes, nodes, all, solid, glow, pool, shade, sig, lamp };
}
// choose the way out of the next junction: mostly straight on; long vehicles avoid tight turns
function route(v, ln) { const o = ln.next; let s = 0; const w = o.map(c => { const k = c.dot > 0.8 ? 3 : v.len > 1.6 ? (c.len < 2.2 ? 0 : 0.25) : 1; s += k; return k; }); if (!s) return o.reduce((a, b) => b.len > a.len ? b : a); let r = Math.random() * s; for (let i = 0; i < o.length; i++) { r -= w[i]; if (w[i] && r <= 0) return o[i]; } return o[o.length - 1]; }
const along = v => v.seg === v.go ? v.u : v.seg === v.go.from ? v.u - v.seg.len : v.go.len + v.u;      // distance past the stop line for a vehicle using a junction
function moveTraffic(t, dt) {
  if (!traffic) return; const { lanes, nodes, all, solid, glow, pool, shade, sig, lamp } = traffic;
  // signals: one approach at a time gets green, only when someone is waiting there
  for (const n of nodes) { if (n.deg < 3) continue; n.t += dt; const want = i => { const V = n.inc[i].veh, v = V[V.length - 1]; return v && !v.go && n.inc[i].len - v.u < 4.5; };
    if (n.st === 0) { if (n.t > 2.5) { const here = want(n.cur); if ((!here || n.t > 6.5) && n.inc.some((_, i) => i !== n.cur && want(i))) { n.st = 1; n.t = 0; } } }
    else if (n.st === 1) { if (n.t > 1) { n.st = 2; n.t = 0; } }
    else if (n.t > 0.7) { for (let q = 1; q <= n.inc.length; q++) { const i = (n.cur + q) % n.inc.length; if (want(i) || q === n.inc.length) { n.cur = i; break; } } n.st = 0; n.t = 0; } }
  const drive = (v, vt) => { v.vel += Math.max(-9 * dt, Math.min(2.6 * dt, vt - v.vel)); if (v.vel < 0.02) v.vel = 0; v.u += v.vel * dt; };
  const gapSpeed = (v, gap) => Math.min(v.v, Math.max(0, (gap - 0.4) * 2.2));
  const throughGap = v => { let g = 99; const o = v.go.B.occ, i = o.indexOf(v), f = along(v) + v.len / 2; if (i > 0) { const w = o[i - 1]; g = along(w) - w.len / 2 - f - (w.go === v.go ? 0 : 0.35); } const e = v.go.to.veh; if (e.length && v.seg !== v.go.to) g = Math.min(g, v.go.len + e[0].u - e[0].len / 2 - f); return g; };
  for (const n of nodes) for (const v of [...n.occ]) if (v.seg === v.go) {      // inside the junction
    drive(v, Math.min(gapSpeed(v, throughGap(v)), v.go.dot > 0.8 ? 9 : 2.0)); if (v.u > v.go.len) { v.u -= v.go.len; v.seg = v.go.to; v.go.to.veh.unshift(v); } }
  for (const ln of lanes) { const V = ln.veh, n = ln.B;
    for (let i = V.length - 1; i >= 0; i--) { const v = V[i], front = v.u + v.len / 2, lead = V[i + 1]; let vt;
      if (v.go && v.seg === v.go.to && v.u - v.len / 2 > 0.12) { const o = v.go.B.occ; o.splice(o.indexOf(v), 1); v.go = null; }      // tail has cleared the junction behind
      if (lead) vt = gapSpeed(v, lead.u - lead.len / 2 - front);
      else {
        const stop = ln.len - 0.1 - front; if (v.go && v.go.from === ln) vt = Math.min(gapSpeed(v, throughGap(v)), v.go.dot > 0.8 ? 9 : 1.5 + Math.max(0, stop));
        else { vt = Math.min(v.v, stop < 0.05 ? 0 : stop * 2.2);
          if (!v.go && stop < 3) { if (!v.way || v.wait > 5) { v.way = route(v, ln); v.wait = 0; } v.wait += dt; v.pat = (v.pat || 0) + dt;
            // nobody waits for ever: first take any exit with room, then, if a whole ring of streets is full, leave for the outskirts
            if (v.pat > 20) { const q = ln.next.find(c => { const e = c.to.veh; return (e.length ? e[0].u - e[0].len / 2 : c.to.len) > v.len + 0.9; }); if (q) v.way = q; else if (v.pat > 40) { const far = lanes.filter(l => Math.abs(l.A.x) > 55 && l.len > v.len + 3 && (!l.veh.length || l.veh[0].u - l.veh[0].len / 2 > v.len + 2)); v.pat = 20; if (far.length) { const l = pick(far); V.pop(); v.seg = l; v.u = v.len / 2 + 0.4; v.vel = 0; v.way = null; v.pat = 0; l.veh.unshift(v); continue; } } }
            const w = v.way, ap = n.inc.indexOf(ln), ex = w.to.veh;
            let room = ex.length ? ex[0].u - ex[0].len / 2 : w.to.len - 0.3; for (const q of n.occ) if (q.go.to === w.to && q.seg !== w.to) room -= q.len + 0.7;
            if ((n.deg < 3 || (n.st === 0 && n.cur === ap)) && n.occ.every(q => q.go.from === ln) && room > v.len + 0.5) { v.go = w; w.B = n; n.occ.push(v); v.way = null; v.wait = v.pat = 0; vt = gapSpeed(v, throughGap(v)); } } } }
      if (v.hold !== undefined) vt = Math.min(vt, Math.max(0, v.hold - v.u) * 2.4); drive(v, vt); }
    const h = V[V.length - 1]; if (h && h.u > ln.len && h.go && h.go.from === ln) { V.pop(); h.u -= ln.len; h.seg = h.go; }
  }
  // draw
  const S = solid.instanceMatrix.array, G = glow.instanceMatrix.array, P = pool.instanceMatrix.array, D = shade.instanceMatrix.array, col = new THREE.Color();
  all.forEach((v, vi) => {
    at(v.seg, v.u); const { tx, ty, tz } = AT, h = Math.hypot(tx, tz) || 1, rx = -tz / h, rz = tx / h, ux = -ty * rz, uy = h, uz = ty * rx, up = [-tx * ty / h, h, -tz * ty / h];
    const X = AT.x + rx * v.lat, Y = AT.y + 0.085, Z = AT.z + rz * v.lat; v.X = X; v.Z = Z; v.hx = tx / h; v.hz = tz / h; v.flat = h;
    const put = (A, idx, a, b, c, l, hh, w) => { const o = idx * 16; A[o] = tx * l; A[o + 1] = ty * l; A[o + 2] = tz * l; A[o + 3] = 0; A[o + 4] = up[0] * hh; A[o + 5] = up[1] * hh; A[o + 6] = up[2] * hh; A[o + 7] = 0; A[o + 8] = rx * w; A[o + 9] = 0; A[o + 10] = rz * w; A[o + 11] = 0;
      A[o + 12] = X + tx * a + up[0] * b + rx * c; A[o + 13] = Y + ty * a + up[1] * b; A[o + 14] = Z + tz * a + up[2] * b + rz * c; A[o + 15] = 1; };
    v.sp.forEach((p, k) => put(S, v.si + k, p[1], p[2], p[3], p[4], p[5], p[6])); const flash = Math.sin(t * 14 + v.ph) > 0;
    v.gp.forEach((p, k) => { put(G, v.gi + k, p[1], p[2], p[3], p[4], p[5], p[6]); if (p[0] === 'r' || p[0] === 'b') { const on = (p[0] === 'r') === flash; glow.setColorAt(v.gi + k, on ? col.setRGB(...p[7]) : col.setRGB(0.06, 0.06, 0.08)); } });
    put(P, vi, v.len / 2 + 1.2, 0.03, 0, 2.4, 1, v.wid > 0.2 ? 1.5 : 0.8); put(D, vi, 0, 0.015, 0, v.len + 0.45, 1, v.wid + 0.4);
  });
  let dirty = false; sig.forEach((g, i) => { const st = g.n.cur === g.i ? g.n.st : 2; if (st !== g.st) { g.st = st; dirty = true;
    lamp.setColorAt(i * 3, st === 2 ? SIGC.red : SIGC.off); lamp.setColorAt(i * 3 + 1, st === 1 ? SIGC.yel : SIGC.off); lamp.setColorAt(i * 3 + 2, st === 0 ? SIGC.grn : SIGC.off); } });
  if (dirty) lamp.instanceColor.needsUpdate = true;
  shade.instanceMatrix.needsUpdate = solid.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = pool.instanceMatrix.needsUpdate = true; if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
}

// a vehicle for a show joins the lane in front of a tower, stops there and drives on when it is let go; cars on that stretch move elsewhere first
app.guest = (p, st, len, wid) => {
  if (!traffic) return null; let ln = null, best = 9, hold = 0; for (const l of traffic.lanes) if (l.e.st === st) for (let u = 0; u <= l.len; u += 0.25) { at(l, u); const d = Math.hypot(AT.x - p.x, AT.z - p.z); if (d < best) { best = d; ln = l; hold = u; } }
  if (!ln || best > 1.6 || ln.len < len + 1.2) return null; hold = Math.min(ln.len - len / 2 - 0.3, Math.max(len / 2 + 0.2, hold)); const u0 = Math.max(len / 2 + 0.1, hold - 9);
  for (const v of [...ln.veh]) if (v.u + v.len / 2 > u0 - len / 2 - 0.5 && v.u - v.len / 2 < hold + len / 2 + 0.6) { if (v.go) continue; const far = traffic.lanes.filter(l => l !== ln && Math.abs(l.A.x) > 50 && l.len > v.len + 3 && (!l.veh.length || l.veh[0].u - l.veh[0].len / 2 > v.len + 2)); if (!far.length) continue; const l = pick(far); ln.veh.splice(ln.veh.indexOf(v), 1); v.seg = l; v.u = v.len / 2 + 0.4; v.vel = 0; v.way = null; v.pat = 0; l.veh.unshift(v); }
  const v = { len, wid, v: 5.6, vel: 5.6, u: u0, lat: 0, seg: ln, ln, ph: 0, wait: 0, go: null, hold }; let i = ln.veh.findIndex(o => o.u > u0); if (i < 0) i = ln.veh.length; ln.veh.splice(i, 0, v); const lanes = traffic.lanes;
  return { there: () => Math.abs(v.u - v.hold) < 0.12 && v.vel < 0.3, go() { if (v.hold !== undefined) { delete v.hold; v.v = 3.6; } }, pose(o, d) { at(v.seg, v.u); o.set(AT.x, AT.y + 0.085, AT.z); d.set(AT.tx, AT.ty, AT.tz); },
    leave() { for (const l of lanes) { const k = l.veh.indexOf(v); if (k >= 0) l.veh.splice(k, 1); } if (v.go) { const o = v.go.B.occ, k = o.indexOf(v); if (k >= 0) o.splice(k, 1); } } };
};
// self-check used in testing (?check): counts vehicles whose footprints overlap, anywhere in the network
let frames = 0;
function checkTraffic() {
  let bad = 0; const A = traffic.all, cell = new Map(), hit = [];
  for (const v of A) { const k = Math.floor(v.X / 3) * 1000 + Math.floor(v.Z / 3); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(v); }
  const sep = (a, b) => { const dx = b.X - a.X, dz = b.Z - a.Z; for (const [x, z] of [[a.hx, a.hz], [-a.hz, a.hx], [b.hx, b.hz], [-b.hz, b.hx]]) { const e = v => v.len / 2 * v.flat * Math.abs(v.hx * x + v.hz * z) + v.wid / 2 * Math.abs(-v.hz * x + v.hx * z); if (Math.abs(dx * x + dz * z) > e(a) + e(b) - 0.02) return true; } return false; };
  A.forEach(a => { const i = Math.floor(a.X / 3), j = Math.floor(a.Z / 3); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const b of cell.get((i + p) * 1000 + j + q) || []) if (b.si > a.si && !sep(a, b)) { bad++; hit.push([a, b]); } });
  return [bad, hit];
}
function runCheck() {
  let worst = 0, tot = 0, ex = []; const moved = new Map(traffic.all.map(v => [v, 0]));
  for (let i = 0; i < 6000; i++) { moveTraffic(i * 0.04, 0.04); frames++; if (i > 200) { const [b, h] = checkTraffic(); worst = Math.max(worst, b); tot += b; if (b && ex.length < 4) ex.push(h[0].map(v => [v.len, v.seg.dot !== undefined ? 'J' : 'L', +v.u.toFixed(1), +v.seg.len.toFixed(1), v.X.toFixed(1), v.Z.toFixed(1), v.hx.toFixed(2), v.hz.toFixed(2), v.go ? 'go' : ''].join('/')).join(' x ')); } if (i > 4500) for (const v of traffic.all) moved.set(v, moved.get(v) + v.vel * 0.04); }
  document.title = 'check frames=' + frames + ' vehicles=' + traffic.all.length + ' worst=' + worst + ' total=' + tot + ' stuck60s=' + [...moved.values()].filter(d => d < 0.5).length + ' avgSpeed=' + ([...moved.values()].reduce((a, b) => a + b, 0) / moved.size / 60).toFixed(2) + ' ' + ex.join(' | ');
}

// ---------- empty lots: a fenced garden with a signpost ----------
const BOARDG = soft.frame(0.02, 0.02, 0.5, 0.14, 0.01), BOARDP = (() => { const s = new THREE.Shape(), a = 0.1, b = 0.32; [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ShapeGeometry(s); })();
const CROWNG = LITE ? null : soft.crown();
const PLUSM = new THREE.MeshBasicMaterial({ color: 0xffffff }), PLUSHIT = new THREE.MeshBasicMaterial({ visible: false });
function plusLot(k, L) {
  const g = new THREE.Group(), { LW, LD } = k.dm; g.position.set(k.x, k.y, k.z); g.rotation.y = k.ry; world.add(g); (L.plus ||= []).push(g); g.userData.slot = k.slot;
  box(g, LW, 0.5, LD, M(warm('#7a84c4')), 0, -0.38, 0); box(g, LW - 0.4, 0.08, LD - 0.4, M(K('grass', '#5aa88a')), 0, 0.12, 0);
  // a small garden behind a low fence; whoever may build here also sees a signpost with a plus
  const X = LW / 2 - 0.3, Z = LD / 2 - 0.3, posts = [], bars = [], P = (l, m) => { const q = new THREE.InstancedMesh(SOFTB, m, l.length), o = new THREE.Object3D(); l.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.scale.set(p[3], p[4], p[5]); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); g.add(q); };
  for (const s of [-1, 1]) { for (let q = 0; q <= 6; q++) { posts.push([(q / 3 - 1) * X, 0.16, s * Z, 0.11, 0.4, 0.09]); if (q && q < 6) posts.push([s * X, 0.16, (q / 3 - 1) * Z, 0.09, 0.4, 0.11]); } bars.push([0, 0.34, s * Z, 2 * X, 0.07, 0.05], [s * X, 0.34, 0, 0.05, 0.07, 2 * Z]); } P([...posts, ...bars], M('#f2e6d6'));
  for (const [x, z, q] of [[-0.6, -0.5, 0.62], [0.55, -0.62, 0.5]]) { box(g, 0.13, 0.6, 0.13, M('#8a6a6e'), x * X, 0.16, z * Z); const t = new THREE.Mesh(LITE ? LEAF : CROWNG, LEAFM); t.scale.setScalar(q); t.position.set(x * X, 0.95 + q * 0.4, z * Z); g.add(t); } for (const [x, z, q] of [[-0.75, 0.5, 0.26], [0.78, 0.1, 0.24], [0.7, 0.66, 0.2]]) { const t = new THREE.Mesh(LEAF, LEAFM); t.scale.setScalar(q); t.position.set(x * X, 0.3, z * Z); g.add(t); }
  const p = new THREE.Group(); p.position.y = 1.35; const board = new THREE.Mesh(BOARDG, M('#f2e6d6')); p.add(board); for (const k of [0, 1]) { const m = new THREE.Mesh(BOARDP, PLUSM); m.rotation.y = k * Math.PI; m.position.z = k ? -0.075 : 0.075; p.add(m); } box(p, 0.12, 1.3, 0.1, M('#a08468'), 0, -1.35, 0); g.add(p); g.userData.plus = p;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(LW, 2.8, LD).translate(0, 1.4, 0), PLUSHIT); hit.userData.lot = g; g.add(hit); g.userData.hit = hit;
}
function movePlus(t) { if (!lay || !lay.plus) return; const show = app.canEdit() && !app.replay.active; PLUSM.color.set('#ff9f2e').multiplyScalar(0.8 + 0.12 * Math.sin(t * 2.2)); for (const g of lay.plus) { const p = g.userData.plus; p.visible = show; p.rotation.y = 0.2 + Math.sin(t * 0.9 + g.position.x) * 0.12; p.scale.setScalar(app.hot === g ? 1.3 : 1.1); p.position.y = p.scale.x * 1.35; } }
// what is under the pointer: a price sign, an empty lot or nothing
function pickAt(cx, cy) { ndc.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2); ray.setFromCamera(ndc, camera); const l = [...towers.map(t => t.face), ...(app.canEdit() && lay?.plus ? lay.plus.map(g => g.userData.hit) : [])], h = ray.intersectObjects(l, false)[0]; if (!h) return null; const o = h.object.userData;
  const wall = ray.intersectObjects(towers.map(t => t.bld), true)[0]; if (wall && wall.distance < h.distance - 0.4) return null; return o.tower || o.lot; }
// ---------- changing the city: every edit works on a fixed list of lots, so nothing else moves ----------
function freeze() { if (CITY) return CITY; const m = towers.filter(t => t.slot[0] === 's').sort((a, b) => a.rank - b.rank); return { slots: m.map(t => ({ id: t.tok.id })), extra: [null, null, null, null] }; }
const lotOf = (c, slot) => slot[0] === 's' ? c.slots[+slot.slice(1)] : c.extra[+slot.slice(1)];
const tag = l => { if (!CITY) return l; const m = new Map(); CITY.slots.forEach((s, i) => m.set(s.id, 's' + i)); CITY.extra.forEach((s, i) => s && m.set(s.id, 'e' + i)); return l.filter(t => m.has(t.id)).map(t => ({ ...t, lot: m.get(t.id) })).sort((a, b) => a.lot[0] === b.lot[0] ? a.lot.slice(1) - b.lot.slice(1) : a.lot[0] < b.lot[0] ? 1 : -1); };
async function setCity(c, now = true) { const was = [CITY, IDS]; CITY = c; IDS = c ? [...c.slots, ...c.extra.filter(Boolean)].map(s => s.id).join(',') : Q.get('ids') || ''; if (SET !== 'coins') { KEPT = [CITY, IDS]; [CITY, IDS] = [null, '']; return true; } if (!now) return true; const ok = await load(true); if (!ok) [CITY, IDS] = was; else loadWhales(); return ok; }
function restyle(slot, st) { const i = towers.findIndex(t => t.slot === slot); if (i < 0) return; const o = towers[i], k = o.cell, same = (st.arch ?? null) === o.arch; k.st = st;
  if (same) { o.font = FONTS[st.font] ? st.font : 'standard'; document.fonts.load('40px ' + FONTS[o.font].f).catch(() => {}).then(() => o.drawSign()); return; }
  const tok = { ...o.tok }; o.drop(); k.h = heightFor(k); const t = towers[i] = new Tower(tok, k.i, k.dm, k, k.h); t.grow = 0; k.top = k.y + t.top; app.audio.boom(); }
// ---------- city and camera ----------
function buildCity(tokens) {
  tokens = tag(tokens); const aspect = app.stage()[0] / app.stage()[1], rows = bestRows(tokens, innerWidth / innerHeight), L = layout(tokens, rows);
  for (const t of towers) t.drop(); towers = []; app.hot = null;
  lay = L; buildWorld(L);
  for (const k of L.cells) if (k.plus) plusLot(k, L); else if (!k.news) { const tw = new Tower(k.tok, k.i, k.dm, k, k.h); towers.push(tw); k.top = k.y + tw.top; }
  fit.dist = fitDist(L, aspect); haze(); layoutKey = rows + ':' + data.length;
}
let fogBase = 0.0056; const haze = () => { fogBase = 0.0056 * Math.min(1, (72 / fit.dist) ** 1.6); };      // a tall screen looks from further away: thin the haze to match
function fitDist(L, aspect) {
  camera.fov = 26; camera.near = 1; EL = elFor(L.rows); YAWC = yawFor(L.rows); const pts = []; let zmax = -1e9, zmin = 1e9, tops = 0;
  for (const k of L.cells) { const hw = k.dm.LW / 2; for (const s of [-1, 1]) pts.push(new THREE.Vector3(k.x + s * hw, k.y, k.z + k.dm.LD / 2), new THREE.Vector3(k.x + s * hw * 0.8, k.top + 2.4, k.z)); zmax = Math.max(zmax, k.z + k.dm.LD / 2); zmin = Math.min(zmin, k.z - k.dm.LD / 2); tops = Math.max(tops, k.top); }
  pts.push(new THREE.Vector3(0, SEA, bend(0) + SHORE + (L.rows > 3 ? 1.5 : 5))); /* on a phone the status lines cover the top, so the tallest tower ends below them */ const phone = innerWidth <= 700, roof = phone && !app.cinema?.on ? 1 - 250 / innerHeight : 0.92; fit.tgt.set(0, tops * 0.36 + (phone ? 2.4 : 0), zmax * 0.55 + zmin * 0.45); camera.aspect = aspect; camera.updateProjectionMatrix();
  for (let d = 24; d < 400; d += 1) { place(d, 0, 0, 0, 0); camera.updateMatrixWorld(); if (pts.every(p => { const q = p.clone().project(camera); return Math.abs(q.x) < 0.97 && q.y < roof && q.y > -0.97; })) return d; }
  return 400;
}
function bestRows(tokens, aspect) {
  tokens = tag(tokens); const n = tokens.filter(t => !t.lot || t.lot[0] === 's').length; let best = 2, bd = 1e9; for (let r = 1; r <= 8; r++) { if (r > n + 1) break; const d = fitDist(layout(tokens, r), aspect); if (d < bd - 0.5) { bd = d; best = r; } }
  EL = elFor(best); YAWC = yawFor(best); return best;
}
const V3 = new THREE.Vector3();
// a camera pose is a target point, a distance, a heading and an elevation
function poseOf(v) { const p = { x: fit.tgt.x + v.px, y: fit.tgt.y, z: fit.tgt.z + v.pz, d: fit.dist / v.zoom, a: YAWC + v.yaw, e: Math.min(1.5, Math.max(TL(), EL + v.tilt)) }; if (v.px || v.pz) p.y += Math.max(0, heightAt(p.x, p.z)) - Math.max(0, heightAt(fit.tgt.x, fit.tgt.z)); return p; }      // follow the hill when moving around
function setPose(p) {
  V3.set(p.x, p.y, p.z); camera.position.set(p.x + Math.sin(p.a) * Math.cos(p.e) * p.d, p.y + Math.sin(p.e) * p.d, p.z + Math.cos(p.a) * Math.cos(p.e) * p.d);
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.5); camera.lookAt(V3);
}
function place(dist, yaw, tilt, px, pz) { setPose(poseOf({ zoom: fit.dist / dist, yaw, tilt, px, pz })); }

let T = 0;
// ---------- camera controls: mouse, touch and keyboard ----------
// drag = move, right-drag or shift-drag = rotate and tilt, wheel or pinch = zoom, two-finger twist = rotate
// keys: arrows or WASD move, Q/E rotate, R/F tilt, + and - zoom, 0 resets
const num = (k, d = 0) => Q.has(k) && isFinite(+Q.get(k)) ? +Q.get(k) : d;
const HOME = { zoom: num('zoom', 1) || 1, yaw: num('yaw') * Math.PI / 180, tilt: num('tilt') * Math.PI / 180, px: num('x'), pz: num('z') };   // optional starting view from the link
const view = { ...HOME }, goal = { ...HOME }; const ptr = new Map(), keys = new Set(); let pinch = 0, twist = 0, touched = 0, two = null;
const ZL = () => app.photo && app.photo.on ? [0.5, 16] : [MINZOOM, 7], TL = () => app.photo && app.photo.on ? -0.15 : 0.12, MINZOOM = 0.85;      // 1 is the starting view with every token in frame; allow only a little further out
const clampView = () => { goal.zoom = Math.min(ZL()[1], Math.max(ZL()[0], goal.zoom)); goal.tilt = Math.min(1.5 - EL, Math.max(TL() - EL, goal.tilt));
  const mx = (lay ? lay.W / 2 : 20) + 14; goal.px = Math.max(-mx, Math.min(mx, goal.px)); goal.pz = Math.max(-(lay ? lay.D / 2 : 10) - 26, Math.min((lay ? lay.D / 2 : 10) + 8, goal.pz)); };
const panBy = (dx, dz) => { const a = YAWC + goal.yaw, c = Math.cos(a), s = Math.sin(a); goal.px += dx * c + dz * s; goal.pz += -dx * s + dz * c; };   // dx right, dz toward the viewer, in screen terms
// zooming in heads for the point under the cursor; zooming out glides back so the full view always ends on the whole city
const ray = new THREE.Raycaster(), ground = new THREE.Plane(), hitP = new THREE.Vector3(), ndc = new THREE.Vector2();
function zoomBy(f, cx, cy) {
  const z0 = goal.zoom, z1 = Math.min(ZL()[1], Math.max(ZL()[0], z0 * f)); goal.zoom = z1;
  if (z1 > z0 && cx !== undefined) { ndc.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2); ray.setFromCamera(ndc, camera); ground.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), V3); if (ray.ray.intersectPlane(ground, hitP)) { const k = 1 - z0 / z1; goal.px += Math.max(-30, Math.min(30, hitP.x - V3.x)) * k; goal.pz += Math.max(-30, Math.min(30, hitP.z - V3.z)) * k; } }
  else if (z1 < z0 && !app.photo.on) { const k = z1 <= 1.02 ? 0 : (z1 - 1) / (z0 - 1); goal.px = HOME.px + (goal.px - HOME.px) * k; goal.pz = HOME.pz + (goal.pz - HOME.pz) * k; if (z1 <= 1.02) goal.tilt = HOME.tilt; }
}
const el = renderer.domElement;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('wheel', e => { e.preventDefault(); touched = T; app.director.touch(); if (e.shiftKey) goal.yaw += (e.deltaY || e.deltaX) * 0.002; else if (!app.photo.wheel(e.deltaY)) zoomBy(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); clampView(); }, { passive: false });
let tap = null;
el.addEventListener('pointerdown', e => { tap = ptr.size || e.button ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; app.edit.close(); app.director.touch(); keys.clear(); ptr.set(e.pointerId, [e.clientX, e.clientY, e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey]); el.setPointerCapture(e.pointerId); pinch = 0; two = null; });
el.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse' && !app.photo.on && performance.now() - hoverAt > 60) { hoverAt = performance.now(); app.hot = app.busy() || app.replay.active ? null : pickAt(e.clientX, e.clientY); el.style.cursor = app.hot || !app.busy() && !app.replay.active && app.ads.pick(e.clientX, e.clientY) ? 'pointer' : ''; } return; }
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 7) tap = null; const prev = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY, prev[2]]); touched = T;
  const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; if (ptr.size === 1 && app.photo.look(dx, dy)) return;
  if (ptr.size === 1) {
    if (prev[2]) { goal.yaw -= dx * 0.006; goal.tilt += dy * 0.005; }
    else { const k = fit.dist / view.zoom * 0.95 / innerHeight; panBy(-dx * k, -dy * k / Math.max(0.35, Math.sin(EL + view.tilt))); }
  } else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // a two-finger gesture is either a zoom or a rotation: whichever moves further first wins until a finger lifts
    if (!pinch) two = { d, turn: 0, mode: '' };
    else { let da = ang - twist; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; two.turn += da;
      if (!two.mode) { const apart = Math.abs(d - two.d), arc = Math.abs(two.turn) * two.d; if (Math.max(apart, arc) > 16) two.mode = arc > apart ? 'turn' : 'zoom'; }
      else if (two.mode === 'zoom') zoomBy(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      else goal.yaw += da; }      // the city follows the fingers: clockwise twist, clockwise turn
    pinch = d; twist = ang; }
  clampView();
});
let hoverAt = 0;
for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, e => { const hit = tap && ev === 'pointerup' && performance.now() - tap.t < 450; tap = null; if (hit) { if (app.photo.on) app.photo.focusAt(e.clientX, e.clientY); else if (!app.replay.active) { const o = pickAt(e.clientX, e.clientY); if (o && SET === 'wallet' && o.tok) app.wallet.card(o.tok, e.clientX, e.clientY); else if (o && PUB) { if (o.tok) app.alerts.show(o.tok); } else if (o) app.edit.open(o, e.clientX, e.clientY); else { const ad = app.ads.pick(e.clientX, e.clientY); if (ad) app.ads.click(ad); } } } ptr.delete(e.pointerId); pinch = 0; two = null; });
const KEYMAP = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd', q: 'yl', e: 'yr', r: 'tu', f: 'td', '+': 'zi', '=': 'zi', pageup: 'zi', '-': 'zo', '_': 'zo', pagedown: 'zo' };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (app.photo.key(e)) return; const k = e.key.toLowerCase();
  if (KEYMAP[k] || k === '0' || k === 'home') app.director.touch(); if (k === '0' || k === 'home') { Object.assign(goal, HOME); e.preventDefault(); return; }
  if (KEYMAP[k]) { keys.add(KEYMAP[k]); e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(KEYMAP[e.key.toLowerCase()]));
addEventListener('blur', () => keys.clear());
function controls(dt) {
  if (keys.size && app.photo.walking) { touched = T; } else if (keys.size) { touched = T; const m = fit.dist / view.zoom * 0.55 * dt;
    if (keys.has('l')) panBy(-m, 0); if (keys.has('r')) panBy(m, 0); if (keys.has('u')) panBy(0, -m); if (keys.has('d')) panBy(0, m);
    if (keys.has('yl')) goal.yaw -= 1.1 * dt; if (keys.has('yr')) goal.yaw += 1.1 * dt; if (keys.has('tu')) goal.tilt += 0.7 * dt; if (keys.has('td')) goal.tilt -= 0.7 * dt;
    if (keys.has('zi')) zoomBy(Math.exp(1.3 * dt)); if (keys.has('zo')) zoomBy(Math.exp(-1.3 * dt)); clampView(); }
  const k = 1 - Math.pow(0.0005, dt); for (const f in view) view[f] += (goal[f] - view[f]) * k;
}

// ---------- data ----------
let data = null, lastAt = 0, stale = false;
async function load(must) {
  try { const ids = IDS, set = SET, who = WALLET;
    const r = await fetch(query('prices')), j = await r.json();
    if (ids !== IDS || set !== SET || set === 'wallet' && who !== WALLET) return false; if (set === 'wallet' && !r.ok && !data) { app.wallet.fail(j.error); SET = 'coins'; WALLET = ''; bands(); app.sources(SET); return load(); } if (must && IDS && tag(j.tokens || []).length < IDS.split(',').length) return false;      // a coin the feed does not know
    if (!j.tokens || !j.tokens.length) throw new Error(j.error || 'no data');
    if (j.wallet) { purse = j.wallet; app.wallet.draw(); } stale = j.stale; lastAt = j.at * 1000; if (j.ref && j.ref.top) REF = j.ref; if (app.replay.active) latest = j.tokens; else { if (!data) { stat.textContent = 'building the city'; await new Promise(r => setTimeout(r, 40)); } apply(j.tokens); } return true;
  } catch (e) { if (!data) stat.textContent = 'price feed unavailable, retrying'; else if (window.__fail && stat.textContent === 'building the city') window.__fail(e); }
}
let latest = null; const mood = SKY.clone();
// load another data set: the old city stays up until the new prices are there, then the new towers rise one after the other
let moving = false;
async function setSource(s, addr) {
  if (s === 'wallet' && !addr) { app.wallet.open(); return false; }
  if (s === SET && !addr || moving || !Object.hasOwn(SETS, s) || DEMO) return SET === s; moving = true; const was = [SET, CITY, IDS, REF, WALLET]; app.replay.stop(); app.edit.close(); app.director.touch(); app.sources(s, true);
  if (SET === 'coins') KEPT = [CITY, IDS]; SET = s; WALLET = s === 'wallet' ? addr : ''; [CITY, IDS] = s === 'coins' ? KEPT : [null, '']; bands(); const ok = await load(true).catch(() => false);
  if (!ok) { [SET, CITY, IDS, REF, WALLET] = was; bands(); moving = false; app.sources(SET); app.toast(SETS[s].name + ' could not be loaded. Please try again in a moment.'); return false; }
  market = null; drawMarket(); drawHub(lay); news.items = []; news.cur = null; news.i = 0; drawBoard(); app.goHome(); [...towers].sort((a, b) => b.group.position.x - a.group.position.x).forEach((t, i, l) => { t.grow = -(l.length - i) * 0.11; });
  app.wallet.draw(); const u = new URL(location.href); if (s === 'wallet') u.searchParams.set('wallet', addr); else u.searchParams.delete('wallet'); if (s === 'coins' || s === 'wallet') u.searchParams.delete('set'); else u.searchParams.set('set', s); history.replaceState(null, '', u); moving = false; app.sources(SET); loadMarket(); loadNews(); loadWhales(); return true;
}
async function loadMarket() { try { const set = SET, m = await (await fetch(query('market'))).json(); if (set !== SET) return; market = m; drawMarket(); drawHub(lay); if (!app.replay.active && market.ch24 != null) app.weather(market.ch24); showEnv(); } catch (e) { } }
async function loadWhales() { if (document.hidden || DEMO) return; try { const j = await (await fetch(query('whales'))).json(); app.whales.push(j.items || []); } catch (e) { } }
function showEnv() { document.getElementById('env').textContent = [market && market.ch24 != null ? 'market ' + (market.ch24 >= 0 ? '+' : '−') + Math.abs(market.ch24).toFixed(1) + '% · ' + app.sky.label() : '', app.festive.name].filter(Boolean).join(' · '); }
function apply(tokens, past) {
  if (CITY) tokens = tag(tokens); if (!tokens.length) return;
  if (!past) latest = tokens;
  if (!data || data.length !== tokens.length || tokens.some(t => !towers.find(w => w.tok.id === t.id && (!CITY || w.slot === t.lot)))) { data = tokens.map(t => ({ ...t })); buildCity(data); }
  else for (const t of tokens) towers.find(w => w.tok.id === t.id).setData(t);
  summary(tokens, past);
}
function summary(tokens, past) { if (app.replay.building) return;
  const all = SET === 'wallet' ? tokens.reduce((s, t) => s + t.mcap, 0) : 0, avg = all ? 100 * (all / tokens.reduce((s, t) => s + t.mcap / Math.max(0.01, 1 + t.ch24 / 100), 0) - 1) : tokens.reduce((s, t) => s + t.ch24, 0) / tokens.length, b = band(avg), ups = tokens.filter(t => t.ch24 >= 0).length;
  mood.set(['#5a3a70', '#4c3e7c', '#40478c', '#374c94', '#2f5890', '#475a94'][b]);
  if (lay && lay.rim) lay.rim.color.set(BCOL[b]).multiplyScalar(1.05);      // the wheel on the waterfront shows the mood of the whole market
  stat.textContent = (past ? 'REPLAY' : DEMO ? 'DEMO DATA' : stale ? 'DELAYED' : 'LIVE') + ' · ' + ups + ' up, ' + (tokens.length - ups) + ' down · avg ' + (avg >= 0 ? '+' : '−') + Math.abs(avg).toFixed(1) + '%' + (past ? '' : ' · ' + new Date(DEMO ? Date.now() : lastAt).toLocaleTimeString());
}
function demoTick() {
  if (app.replay.active) return; const moves = [-16, -12, -7, -4.5, -2, -0.6, 0.4, 1.8, 4, 7.5, 12, 18];
  for (let k = 0; k < 2; k++) { const t = pick(data); t.ch24 = pick(moves) + rnd(-0.4, 0.4); t.vol = t.mcap * Math.pow(10, rnd(-2.1, -0.7)); }
  for (const t of data) t.price *= 1 + rnd(-0.004, 0.004);
  apply(data.map(t => ({ ...t })));
}
// picture sharpness, 1 = normal
const PR = renderer.getPixelRatio(); let sharp = 1;
let own = 1, ease = 1;      // own: asked for by the recap; ease: what a slow device needs
function sharpen() { const k = own * ease; if (k === sharp) return; sharp = k; renderer.setPixelRatio(PR * k); composer.setPixelRatio(PR * k); }
function quality(k) { own = k; sharpen(); }
// slow devices (TVs): fewer pixels while that makes it faster, never below 45%, and on a phone or computer never so few that the picture turns blocky
const EMIN = LITE ? 0.45 : Math.min(1, Math.max(0.45, (MID ? 0.8 : 1.3) / PR)); let was = 1, bare = false;      // bare: a touch device that is still slow drops the glow pass
const pc = { t: 0, n: 0, wait: 4, before: 0, done: false };
function pacing(s) {
  if (pc.done || Q.has('postcard') || !window.__ready || document.hidden || app.photo.on || app.replay.active || app.replay.building || s > 4) { pc.t = pc.n = 0; return; }
  if (pc.wait > 0) { pc.wait -= s; return; } pc.t += s; pc.n++; if (pc.t < 3 || pc.n < 6) return;
  const fps = pc.n / pc.t; pc.t = pc.n = 0;
  if (pc.before && fps < pc.before * 1.12) { ease = was; pc.done = true; if (MID && fps < 24) bare = true; sharpen(); return; }      // no gain: the pixels were not the problem
  if (fps >= 26 || ease <= EMIN) { pc.before = 0; if (ease <= EMIN) { pc.done = true; if (MID && fps < 24) bare = true; } return; } pc.before = fps; was = ease; ease = Math.max(EMIN, ease * 0.75); pc.wait = 1; sharpen();
}
// the part of the window that shows the city: all of it, except beside the widgets on a phone
app.stage = () => { const up = app.cinema?.on && app.widgets?.open && innerWidth <= 700 && innerHeight > innerWidth; return [innerWidth, up ? innerHeight - Math.round(innerHeight / 3) : innerHeight]; };
function resize() {
  const [w, h] = app.stage(); renderer.setSize(w, h, false); composer.setSize(w, h); el.style.height = h < innerHeight ? h + 'px' : ''; camera.aspect = w / h; camera.updateProjectionMatrix();
  if (data && !app.cinema?.on && bestRows(data, camera.aspect) + ':' + data.length !== layoutKey) buildCity(data); else if (data) { camera.clearViewOffset(); fit.dist = fitDist(lay, camera.aspect); haze(); }
  const col = app.cinema?.on && app.widgets.open && h === innerHeight && document.getElementById('cinew').offsetWidth; if (col) camera.setViewOffset(w, h, col / 2, 0, w, h); else if (!app.photo?.on) camera.clearViewOffset();      // the subject sits in the middle of what the widgets leave free
}
addEventListener('resize', resize);

// ---------- modules ----------
Object.assign(app, { boats: () => boats, lite: LITE, easy: EASY, grade: HEAT, composer, scenePass, view, goal, keys, pickAt, setCity, restyle, freeze, lotOf, FONTS, tokColor, raycaster: ray, heightAt, HALF, city: () => CITY, setSource, purse: () => SET === 'wallet' ? purse : null, held, amount, SETS, set: () => SET, query, weather: ch => app.sky.setMarket(ch * SETS[SET].sky), pub: PUB, canEdit: () => !DEMO && !PUB && SET === 'coins' && !(app.photo && app.photo.on), resize: () => resize(), step: d => step(d), fit: () => fit, panBy, fillers: () => FVAR, userPose: () => poseOf(view), hot: null, THREE, scene, camera, renderer, Q, hemi, moon, bloom, M, neon, box, ball, canvas, tex, instanced, GLOW, SMOKE, CLOUD: soft.cloudTex(canvas, tex), fmtPrice, fmtCh, fmtPrice, news,
  towers: () => towers, lay: () => lay, summary, band, quality, toast: m => app.edit.toast(m), live: () => (latest || data).map(t => ({ ...t })), apply, fogBase: () => fogBase, focus: () => V3, canvasH: () => renderer.domElement.height,
  waterTint: c => { tintW = c ? new THREE.Color(c) : null; }, homePose: () => poseOf({ ...HOME, px: 0, pz: 0, yaw: 0, tilt: 0, zoom: 1 }), goHome: () => Object.assign(goal, HOME, { zoom: 1, px: 0, pz: 0, yaw: 0, tilt: 0 }), replayCam: () => app.goHome(), busy: () => document.getElementById('panel').style.display === 'flex' || app.edit.active || app.photo.on || ptr.size > 0 || keys.size > 0,
  restore: () => { if (latest) apply(latest); if (market && market.ch24 != null) app.weather(market.ch24); },
  adopt: p => { Object.assign(view, { zoom: fit.dist / p.d, yaw: Math.atan2(Math.sin(p.a - YAWC), Math.cos(p.a - YAWC)), tilt: p.e - EL, px: p.x - fit.tgt.x, pz: p.z - fit.tgt.z }); Object.assign(goal, view); clampView(); } });
app.sky = createSky(app); app.festive = createFestive(app); app.audio = createAudio(app); app.whales = createWhales(app); app.spot = createSpot(app); app.replay = createReplay(app); app.share = createShare(app); app.director = createDirector(app); app.ads = createAds(app); app.photo = createPhoto(app); app.edit = createEdit(app); app.stunts = createStunts(app); app.alerts = createAlerts(app); app.wallet = createWallet(app); app.cinema = createCinema(app); app.widgets = createWidgets(app); bindControls(app); if (Q.has('postcard')) import('./postcard.js').then(m => m.createPostcard(app));

// ---------- loop ----------
const clock = new THREE.Clock();
// ?perf=1: frames per second, the slowest frame and the script time, in the corner
const meter = Q.has('perf') && (() => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:8px;top:45%;z-index:99;background:#000c;color:#fff;font:700 18px/1.4 monospace;padding:8px 12px;border-radius:8px;pointer-events:none;white-space:pre'; document.body.append(e); let t = 0, n = 0, w = 0, js = 0; renderer.info.autoReset = false;
  return (s, ms) => { t += s; n++; w = Math.max(w, s); js += ms; const i = renderer.info.render, calls = i.calls, tri = i.triangles; renderer.info.reset(); if (t < 2) return; e.textContent = Math.round(n / t) + ' fps\nslowest ' + Math.round(w * 1000) + ' ms\nscript  ' + (js / n).toFixed(1) + ' ms\nobjects ' + calls + '\nshapes  ' + Math.round(tri / 1000) + 'k\npicture ' + renderer.domElement.width + 'x' + renderer.domElement.height + '\nmode    ' + (LITE ? 'tv' : MID ? 'touch' : 'full') + (bare ? ', no glow' : ''); t = n = w = js = 0; }; })();
function frame() {
  const real = clock.getDelta(), dt = Math.min(0.05, real); pacing(real); app.wall = Math.min(0.5, real); const a = performance.now(); step(dt); if (meter) meter(real, performance.now() - a); app.wall = 0; requestAnimationFrame(frame);
}
function step(real) {
  const dt = app.photo.frozen ? 0 : real; T += dt; app.replay.update(dt); app.sky.update(T, real, mood, app.photo.frozen); shadows(performance.now() / 1000); movePlus(T); const nf = Math.max(0, Math.min(1, (app.sky.now.glow - 0.3) / 0.7)); for (const [m, o] of nightMats) m.opacity = o * nf;
  for (const t of towers) t.update(T, dt); moveLamps(); paintNext(real);
  moveTraffic(T, dt); moveHarbour(T, dt); updateBoard(dt); controls(real); app.festive.update(T, dt); app.whales.update(T, dt); app.spot.update(T, dt); app.stunts.update(T, dt); app.audio.update(); if (Q.has('check') && traffic && !frames) runCheck();
  const user = poseOf(view); if (T - touched > 6 && !app.photo.on && !app.edit.active) user.a += Math.sin(T * 0.12) * 0.035; if (!app.photo.camera(real)) setPose(app.cinema.on ? app.cinema.frame(user, real) : app.director.frame(user, dt));
  showSides(); if ((LITE || bare) && !app.photo.on) renderer.render(scene, camera); else composer.render(); app.share.after();
}
resize();
app.edit.boot().then(() => load()).then(() => { app.edit.ready();
  if (DEMO) { for (let i = 0; i < 6; i++) demoTick(); setInterval(demoTick, 7000); } else setInterval(load, 30000);
  loadNews(); setInterval(loadNews, 300000); loadMarket(); setInterval(loadMarket, 300000); loadWhales(); setInterval(loadWhales, 20000);
  window.__ready = true; if (Q.has('cinema')) app.cinema.start(false);
});
frame();

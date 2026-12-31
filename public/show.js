// The show around the city: whale helicopters, news spotlights, the automatic camera, replays, sharing and the control bar.
import * as THREE from 'three';
import { createBanner } from './banner.js';
const $ = id => document.getElementById(id), sm = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const usd = v => v == null ? '–' : v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(v >= 1e11 ? 0 : 1) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 || v === 0 ? '$' + Math.round(v / 1e3) + 'k' : '$' + v.toFixed(v < 10 ? 2 : 0);

// ---------- power-up: rings of light climb the tower, arrows shoot up around it, the building swells and its windows blaze ----------
function createPower(app) {
  const g = new THREE.Group(), DUR = 3.2; g.visible = false; app.scene.add(g); let tw = null, t = 0;
  const mat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.05), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, ...o });
  const rings = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 8, 48).rotateX(Math.PI / 2), mat(i % 2 ? '#ffc400' : '#0be35a')); g.add(m); return m; });
  const sh = new THREE.Shape(); [[0, 0.8], [0.6, 0.1], [0.25, 0.1], [0.25, -0.7], [-0.25, -0.7], [-0.25, 0.1], [-0.6, 0.1]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const ag = new THREE.ShapeGeometry(sh);
  const arrows = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(ag, mat(i % 3 ? '#0be35a' : '#ffc400', { side: THREE.DoubleSide })); m.userData = { a: i * 2.4, d: (i * 0.37) % 1, s: 0.95 + (i % 4) * 0.2 }; g.add(m); return m; });
  const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: app.GLOW, color: '#eafff0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(burst);
  return { start(w) { if (tw) tw.power = 0; tw = w; t = 0; g.visible = true; g.position.copy(w.group.position); g.rotation.y = w.group.rotation.y; app.audio.power(); },
    update(dt) { if (!tw) return; t += dt; const u = t / DUR, z = tw.bld.position.z, H = tw.top + 1.5, R = Math.hypot(tw.w, tw.d) / 2 + 0.7; if (u >= 1 || !app.towers().includes(tw)) { tw.power = 0; tw = null; g.visible = false; return; }
      tw.power = Math.min(1, t / 0.25) * Math.pow(1 - u, 1.5);
      rings.forEach((m, i) => { const k = clamp((t - i * 0.32) / 1.7, 0, 1); m.visible = k > 0 && k < 1; m.position.set(0, 0.4 + H * sm(k), z); m.scale.set(R * (1 + k * 0.12), 1.6, R * (1 + k * 0.12)); m.material.opacity = Math.min(1, k * 8) * Math.min(1, (1 - k) * 4); });
      arrows.forEach(m => { const q = m.userData, k = clamp((t - q.d * 1.2) / 1.7, 0, 1), a = q.a; m.visible = k > 0 && k < 1; m.position.set(Math.cos(a) * (R + 0.5), tw.top * 0.45 + (tw.top * 0.55 + 4) * k, z + Math.sin(a) * (R + 0.5)); m.scale.setScalar(q.s); m.material.opacity = Math.min(1, k * 6) * Math.min(1, (1 - k) * 3); });
      const f = Math.min(1, t / 0.15) * Math.pow(Math.max(0, 1 - t / 1.1), 2); burst.position.set(0, tw.top + 0.6, z + 1.2); burst.scale.setScalar(5 + t * 7); burst.material.opacity = f * 0.9; } };
}

// ---------- a very large trade sends a whale-shaped helicopter to the token's tower ----------
export function createWhales(app) {
  const { scene, M, box, ball, canvas, neon, Q } = app, queue = [], seen = new Set(), born = Date.now() / 1000; let act = null, demoAt = 12;
  const g = new THREE.Group(); g.visible = false; scene.add(g); const body = new THREE.Group(); g.add(body);
  // buyers send a green whale that smiles, sellers a red one that scowls
  const LOOK = { buy: ['#2cc878', '#12683a', '#eafbe8', '#3e5a44'], sell: ['#d2283a', '#560c16', '#ffe6dc', '#5e4440'] }, skin = new THREE.MeshStandardMaterial({ roughness: 0.35 }), belly = new THREE.MeshStandardMaterial({ roughness: 0.75 }), dark = M('#141a2c');
  const prof = [[0, 2.5], [0.55, 2.35], [1.05, 1.75], [1.22, 0.9], [1.12, 0], [0.8, -1.1], [0.42, -2.1], [0.2, -2.9], [0, -3.1]].map(p => new THREE.Vector2(...p)).reverse(), hull = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(26), 26), skin); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.92); body.add(hull);
  const bl = ball(body, 1, belly, 0, -0.32, 0.75); bl.scale.set(1.0, 0.86, 1.62);
  const fluke = new THREE.Shape(); fluke.moveTo(0, 0.2); fluke.quadraticCurveTo(0.8, 0.1, 1.5, -0.8); fluke.quadraticCurveTo(0.7, -0.65, 0, -0.35); fluke.quadraticCurveTo(-0.7, -0.65, -1.5, -0.8); fluke.quadraticCurveTo(-0.8, 0.1, 0, 0.2);
  const tail = new THREE.Mesh(new THREE.ExtrudeGeometry(fluke, { depth: 0.14, bevelEnabled: false }), skin); tail.rotation.x = Math.PI / 2 - 0.35; tail.position.set(0, 0.25, -2.85); body.add(tail);
  for (const s of [-1, 1]) { const f = ball(body, 0.5, skin, s * 1.25, -0.45, 0.7); f.scale.set(0.75, 0.12, 0.38); f.rotation.z = -s * 0.5; ball(body, 0.17, M('#ffffff', { emissive: 0x888888 }), s * 0.92, 0.18, 1.65); ball(body, 0.09, dark, s * 1.04, 0.18, 1.74); const w = box(body, 0.05, 0.42, 0.9, neon('#ffe9b0', 1.2), s * 1.13, 0.25, 0.45); w.rotation.z = s * 0.15; box(body, 0.08, 0.08, 3.0, dark, s * 0.75, -1.45, 0.3); for (const z of [-0.5, 1.0]) box(body, 0.06, 0.6, 0.06, dark, s * 0.68, -1.42, z); }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 20, 2.2), dark); smile.position.set(0, 0.1, 2.02); smile.rotation.set(0.25, 0, Math.PI + 0.47); body.add(smile); const brows = [-1, 1].map(s => { const b = box(body, 0.1, 0.09, 0.62, dark, s * 1.0, 0.42, 1.66); b.rotation.set(0.5, -s * 0.42, 0); return b; });
  const dress = up => { const [a, b, d, e] = LOOK[up ? 'buy' : 'sell']; skin.color.set(a); skin.emissive.set(b); belly.color.set(d); belly.emissive.set(e); brows.forEach(q => { q.visible = !up; }); if (up) { smile.position.y = 0.1; smile.rotation.set(0.25, 0, Math.PI + 0.47); } else { smile.position.y = -0.62; smile.rotation.set(0.1, 0, 0.47); } }; dress(true);
  box(body, 0.14, 0.6, 0.14, dark, 0, 1.1, 0.4); const rotor = new THREE.Group(); rotor.position.set(0, 1.72, 0.4); body.add(rotor); for (let i = 0; i < 4; i++) { const b = box(rotor, 5.4, 0.04, 0.2, M('#aab4d0'), 0, 0, 0); b.rotation.y = i * Math.PI / 4; } const disc = new THREE.Mesh(new THREE.CircleGeometry(2.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8d8ff', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); rotor.add(disc);
  const ban = createBanner(app);
  const rise = a => sm(clamp((1 - a) / 0.1, 0, 1)) * sm(clamp(a / 0.3, 0, 1)), HANG = 4.3, DROP = 1.6, old = new THREE.Vector3(), vel = new THREE.Vector3(), rest = new THREE.Vector3(), power = createPower(app);
  const N = 40, pp = new Float32Array(N * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pm = new THREE.PointsMaterial({ size: 0.55, map: app.GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), spout = new THREE.Points(pg, pm); spout.frustumCulled = false; g.add(spout); const PS = Array.from({ length: N }, () => [Math.random(), Math.random() * 6.28, 0.3 + Math.random() * 0.7]);
  const W = { get active() { return act; }, title: () => act && `WHALE ALERT · ${usd(act.w.usd)} ${act.w.sym} ${act.w.side === 'buy' ? 'bought' : 'sold'}`, pos: g.position,
    push(items) { for (const w of items) { const k = w.id + w.at + w.side; if (seen.has(k)) continue; seen.add(k); if (w.at > born - 180) queue.push(w); } queue.sort((a, b) => b.usd - a.usd); queue.length = Math.min(queue.length, 6); if (seen.size > 600) seen.clear(); },
    start(w) { const tw = app.towers().find(x => x.tok.id === w.id); if (!tw) return; const up = w.side === 'buy', col = up ? '#2cff7a' : '#ff4a3a'; tw.bld.updateWorldMatrix(true, false);
      const land = tw.bld.localToWorld(new THREE.Vector3(0, tw.top + 0.95, 1.15)), roof = tw.bld.localToWorld(new THREE.Vector3(0, tw.top - 0.6, 0)), hover = land.clone(); hover.y += HANG + DROP; 
      // how high the whale has to climb on each side to pass over the neighbours with its cargo; it comes in over the lower side and only crosses to the other one if that is easy
      const end = s => new THREE.Vector3(s * 58, Math.max(24, hover.y + 2), 26), climb = s => { const e = end(s), p = new THREE.Vector3(); let h = 2; for (let a = 0; a <= 1; a += 0.01) { p.lerpVectors(e, hover, a); for (const o of app.towers()) { const q = o.group.position; if (o !== tw && Math.hypot(p.x - q.x, p.z - q.z) < o.w / 2 + 4) h = Math.max(h, (q.y + o.top + 8.8 - p.y) / Math.max(0.15, rise(a))); } } return Math.min(h, 16); };
      const cl = { 1: climb(1), '-1': climb(-1) }, near = land.x > 0 ? 1 : -1, side = cl[near] <= cl[-near] + 2 ? near : -near, out = cl[-side] < 7 ? -side : side;
      act = { w, tw, up, t: 0, land, roof, hover, side, at: new THREE.Vector3(land.x, tw.group.position.y + tw.top + 2.4, land.z), go: up ? 12 : 10.6, from: end(side), to: end(out), upIn: cl[side], upOut: cl[out] }; act.dur = act.go + 5; old.copy(act.from); dress(up); body.rotation.y = -side * Math.PI / 2;
      ban.paint(up, up ? '▲ WHALE BUY' : '▼ WHALE SELL', usd(w.usd) + ' ' + w.sym); pm.color.set(col).multiplyScalar(1.4); g.visible = true; app.audio.whale(); },
    update(T, dt) { if (Q.has('demo') && (demoAt -= dt) < 0) { demoAt = 28; const k = app.towers()[Math.floor(Math.random() * app.towers().length)]; if (k) queue.push({ id: k.tok.id, sym: k.tok.sym, side: Math.random() < 0.5 ? 'buy' : 'sell', usd: 4e5 + Math.random() * 6e6, at: Date.now() / 1000 }); }
      power.update(dt);
      if (!act) { if (queue.length && !app.replay.active && !(app.cinema.on && (app.stunts.busy || app.stunts.waiting.some(q => q.now) || app.cinema.shot && app.cinema.shot.show))) W.start(queue.shift()); return; } act.t += dt; const { t, up, land, roof, hover } = act; if (t >= act.dur || !app.towers().includes(act.tw)) { act.tw.calm = false; act = null; g.visible = false; ban.hide(); return; }
      // the flight: a curve in over the harbour, a hover right above the roof, and out on the other side, always nose first
      const inn = t < 4.6, a = inn ? 1 - Math.pow(1 - t / 4.6, 2.2) : t > act.go ? 1 - Math.pow((t - act.go) / 5, 2) : 1; g.position.lerpVectors(inn ? act.from : act.to, hover, a); g.position.y += rise(a) * (inn ? act.upIn : act.upOut) + Math.sin(T * 1.7) * 0.12 * a;
      vel.copy(g.position).sub(old).divideScalar(Math.max(dt, 1e-3)); old.copy(g.position); const speed = Math.hypot(vel.x, vel.z), hd = speed > 0.8 ? Math.atan2(vel.x, vel.z) : -act.side * 0.75, k = 1 - Math.pow(0.03, dt), turn = Math.atan2(Math.sin(hd - body.rotation.y), Math.cos(hd - body.rotation.y));
      if (dt) { body.rotation.y += turn * k; body.rotation.x += (Math.sin(T * 1.3) * 0.04 + Math.min(0.2, speed * 0.012) - body.rotation.x) * k; } tail.rotation.x = Math.PI / 2 - 0.35 + Math.sin(T * 4) * 0.3; rotor.rotation.y = T * 31;
      // the cargo: bought coins are let down onto the roof, rolled up and dropped into the tower; sold coins come out of the roof as a roll, are hooked on, unrolled and hoisted up
      const seg = (x, y) => sm(clamp((t - x) / (y - x), 0, 1)), fall = (x, y) => clamp((t - x) / (y - x), 0, 1) ** 2, spring = (x, y) => { const k = clamp((t - x) / (y - x), 0, 1); return k >= 1 ? 1 : 1 - Math.pow(1 - k, 2) * Math.cos(k * 9); }; let on, len, size, open;
      if (up) { on = t < 8.3; len = HANG + DROP * (on ? seg(4.8, 7.3) : 1 - seg(8.6, 9.8)); open = 1 - seg(7.4, 8.15); size = 1 - fall(8.3, 9.1); } else { on = t > 5.9; len = HANG + DROP * (on ? 1 - seg(7.4, 9.4) : seg(4.2, 5.6)); size = seg(5.1, 5.8); open = spring(6.15, 7.35); }
      rest.lerpVectors(roof, land, size); rest.y += ban.half * size; act.tw.calm = t > 3 && t < act.go + 1.5;      // the rain cloud of the tower makes room
      ban.update(T, dt, { whale: g.position, len, on, at: rest, size, open, yaw: act.tw.group.rotation.y, free: clamp((HANG + DROP - len) / DROP, 0, 1) });
      if (up && !act.done && t > 9.2) { act.done = true; power.start(act.tw); }
      PS.forEach((p, i) => { const q = (T * 0.8 * p[2] + p[0]) % 1, r = q * 1.3; pp.set([Math.cos(p[1]) * r * p[2], 1.9 + 3.2 * q - 2.6 * q * q, 0.9 + Math.sin(p[1]) * r * p[2]], i * 3); }); pg.attributes.position.needsUpdate = true; pm.opacity = t > 4 && t < act.go + 0.5 ? 0.9 : 0; } };
  return W;
}

// ---------- a headline about a token turns searchlights from the press building onto its tower ----------
export function createSpot(app) {
  const beams = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.14, 1, 24, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#dfe8ff').multiplyScalar(1.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: app.GLOW, color: '#dfe8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(8); app.scene.add(m, s); return { m, s, tw: null, p: new THREE.Vector3(), k: 0 }; });
  const alias = { ethereum: 'ether', ripple: 'ripple', binancecoin: 'binance' }, Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), o = new THREE.Vector3(); let last = null; const S = { hits: [],
    update(T, dt) { const n = app.news.cur, L = app.lay(); if (!L || !L.press) return; if (n !== last || !S.hits.every(h => app.towers().includes(h))) { last = n; const s = n ? n.title : ''; S.hits = app.towers().filter(t => { const w = t.tok; return new RegExp('\\b' + w.sym + '\\b').test(s) || new RegExp('\\b' + w.name.replace(/[^\w ]/g, '.') + '\\b', 'i').test(s) || (alias[w.id] && new RegExp('\\b' + alias[w.id] + '\\b', 'i').test(s)); }).slice(0, 2); }
      beams.forEach((b, i) => { const t = S.hits[i], on = t && !app.replay.active ? 1 : 0; if (t) b.tw = t; b.k += (on - b.k) * Math.min(1, dt * 1.6); b.m.visible = b.s.visible = b.k > 0.02; if (!b.m.visible || !b.tw) return; const w = b.tw; v.set(w.group.position.x, w.group.position.y + w.st - 1.4, w.group.position.z + 1.5); if (!b.p.lengthSq()) b.p.copy(v); b.p.lerp(v, Math.min(1, dt * 2)); o.copy(L.press); v.copy(b.p).sub(o); v.x += Math.sin(T * 0.8 + i) * 0.4; const len = v.length(); b.m.position.copy(o); b.m.scale.set(1, len, 1); b.m.quaternion.setFromUnitVectors(Y, v.normalize()); b.m.material.opacity = b.k * (0.075 - app.sky.now.day * 0.03); b.s.position.copy(b.p); b.s.material.opacity = b.k * (0.09 + 0.03 * Math.sin(T * 2)); }); } };
  return S;
}

// ---------- automatic camera: after a quiet moment it tours the city, any touch hands control back ----------
export function createDirector(app) {
  let raise = 0; const v = new THREE.Vector3(); let on = false, shot = null, u = 0, from = null, pose = null, step = 0, mover = 0, release = null, enabled = app.Q.get('tour') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches, idle = app.Q.has('tour') ? 0.1 : 22; const cap = $('cap');
  const P = (x, y, z, d, a, e) => ({ x, y, z, d, a, e }), mix = (p, q, k) => { const o = {}; for (const n of 'xyzae') o[n] = p[n] + (q[n] - p[n]) * k; o.d = Math.exp(Math.log(p.d) + (Math.log(q.d) - Math.log(p.d)) * k); return o; };
  const near = w => Math.max(1, w / (0.4617 * innerWidth / innerHeight)), home = () => app.homePose();
  const tower = (t, cap, w = 11) => { const p = t.group.position, y = p.y + t.st - 2.2, r = t.group.rotation.y, d = Math.max(25, near(w)); return { cap, dur: 9, a: P(p.x, y, p.z, d * 1.12, r + 0.42, 0.42), b: P(p.x, y + 0.4, p.z, d * 0.92, r - 0.3, 0.3) }; };
  const overview = () => { const h = home(); return { cap: '', dur: 13, a: { ...h, a: h.a - 0.1 }, b: { ...h, a: h.a + 0.12, e: h.e + 0.02 } }; };
  const list = [ overview,
    () => { const s = [...app.towers()].sort((a, b) => Math.abs(b.tok.ch24) - Math.abs(a.tok.ch24)), t = s[mover++ % Math.min(4, s.length)]; return t && tower(t, (mover % 4 === 1 ? 'BIGGEST MOVER · ' : 'ON THE MOVE · ') + t.tok.sym + ' ' + app.fmtCh(t.tok.ch24)); },
    () => { const L = app.lay(), z = L.shore(0); return { cap: 'HARBOUR', dur: 12, a: P(-L.W * 0.2, 7, z - 9, Math.max(40, near(24)), -0.55, 0.13), b: P(L.W * 0.16, 7.5, z - 9, Math.max(38, near(24)), 0.35, 0.16) }; }, overview,
    () => { const L = app.lay(), k = L.press, s = app.spot.hits[0]; if (!k) return null; const d = Math.max(20, near(8)), q = L.piece && L.piece.x < k.x ? 1 : -1; return { cap: s ? 'IN THE NEWS · ' + s.tok.sym : 'LATEST NEWS', dur: 9, a: P(k.x, k.y - 3.2, k.z, d * 1.1, L.pressRy + 0.62 * q, 0.3), b: P(k.x, k.y - 2.8, k.z, d, L.pressRy + 0.42 * q, 0.24) }; },
    () => { const L = app.lay(), k = L.piece; if (!k || !app.festive.key) return null; const d = Math.max(24, near(9)); return { cap: app.festive.name.toUpperCase(), dur: 9, a: P(k.x, 2.8, k.z - 1, d, -0.4, 0.13), b: P(k.x, 3.2, k.z - 1, d * 0.95, 0.5, 0.2) }; }, overview,
    () => { const s = [...app.towers()].sort((a, b) => b.lit - a.lit), t = s[Math.floor(Math.random() * 3) % s.length]; return t && tower(t, 'BUSY TRADING · ' + t.tok.sym + ' ' + usd(t.tok.vol) + ' in 24 h'); } ];
  const begin = s => { from = pose; shot = s; u = 0; s.move = from ? 3.4 : 0; cap.textContent = s.cap; cap.classList.toggle('show', !!s.cap); };
  const nextShot = () => { for (let i = 0; i < list.length; i++) { const s = list[step++ % list.length](); if (s) return begin(s); } };
  const D = { get on() { return on; }, get enabled() { return enabled; },
    toggle() { enabled = !on; if (on) D.stop(); else { on = true; step = app.replay.active ? 0 : 1; pose = null; } $('btour').classList.toggle('on', on); return on; },
    touch() { idle = 50; if (on) D.stop(); },
    stop() { on = false; shot = null; $('btour').classList.remove('on'); cap.classList.remove('show'); if (pose) { app.adopt(pose); release = { p: pose, k: 0 }; } },
    // returns the camera pose for this frame, given the pose the viewer's own controls ask for
    frame(user, dt) {
      if (!app.lay()) return user;      // prices not in yet: no city to tour
      // a whale above a tower at the top edge of the picture: the view looks up a little until it leaves
      const wh = app.whales.active, c = app.camera; let want = 0;
      if (wh && !on && !app.busy() && wh.t > 1.5 && wh.t < wh.go + 1) { v.copy(wh.at).project(c); if (Math.abs(v.x) < 1 && v.y > -1 && v.y < 1.25 && v.z < 1) { v.copy(wh.hover); v.y += 2; const far = v.distanceTo(c.position); v.project(c); want = clamp(raise + (v.y - (innerWidth < 700 ? 0.68 : 0.8)) * far * Math.tan(c.fov * Math.PI / 360) / Math.cos(user.e), 0, 14); } }
      raise += (want - raise) * (1 - Math.pow(0.2, dt)); if (raise > 0.01) user = { ...user, y: user.y + raise };
      if (!on) { if (enabled && !document.hidden && !app.replay.active && !app.busy() && (idle -= dt) < 0) { on = true; $('btour').classList.add('on'); step = app.Q.has('tour') ? 1 : 0; pose = null; } if (release) { release.k += dt / 0.9; if (release.k >= 1) release = null; else return mix(release.p, user, sm(release.k)); } if (!on) return user; pose = user; }
      if (!pose) pose = user; if (!shot) nextShot(); const wa = app.whales.active;
      if (wa && !wa.shown && wa.t > 1 && !app.replay.active) { wa.shown = true; const p = wa.at, d = Math.max(38, near(13)); begin({ cap: app.whales.title(), dur: 14, a: P(p.x, p.y + 2, p.z, d * 1.15, wa.tw.group.rotation.y + 0.35, 0.24), b: P(p.x, p.y + 1, p.z, d, wa.tw.group.rotation.y - 0.2, 0.16) }); }
      u += dt; const k = clamp(u / (shot.dur + shot.move), 0, 1), q = mix(shot.a, shot.b, k); pose = shot.move && u < shot.move ? mix(from, q, sm(u / shot.move)) : q; if (k >= 1) { if (app.replay.active) begin(overview()); else nextShot(); } return pose; } };
  return D;
}

// ---------- share: a picture of the city as it is now, or a clip of a replay, both with prices and the song on them ----------
export function createShare(app) {
  let want = false, rec = null, chunks = [], c2 = null, x2 = null, url = null; const panel = $('panel');
  function paint(x, W, H) { const s = app.renderer.domElement, k = Math.max(W / s.width, H / s.height), w = W / k, h = H / k; x.fillStyle = '#05061a'; x.fillRect(0, 0, W, H); x.drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, W, H); caption(x, W, H); }
  function caption(x, W, H, inset = 0) { const u = Math.min(W, H) / 720, g = x.createLinearGradient(0, H - 150 * u, 0, H); g.addColorStop(0, 'rgba(4,5,20,0)'); g.addColorStop(1, 'rgba(4,5,20,.92)'); x.fillStyle = g; x.fillRect(0, H - 150 * u, W, 150 * u); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; const y = H - (26 + inset) * u, p = (28 + inset) * u;
    x.font = `800 ${30 * u}px system-ui, sans-serif`; x.fillStyle = '#f5c400'; if (!app.pub) x.fillText('VRG', p, y - 34 * u); const w1 = app.pub ? 0 : x.measureText('VRG ').width; x.fillStyle = '#fff'; x.fillText(app.pub ? app.SETS[app.set()].name.toUpperCase() : 'PRICE CITY', p + w1, y - 34 * u); x.font = `600 ${19 * u}px system-ui, sans-serif`; x.fillStyle = '#cfd6ff'; x.fillText(app.replay.active ? app.replay.label : new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }), p, y);
    const a = app.towers().map(t => t.tok), top = [...a].sort((m, n) => Math.abs(n.ch24) - Math.abs(m.ch24))[0]; x.textAlign = 'right'; if (top) { x.font = `800 ${26 * u}px system-ui, sans-serif`; x.fillStyle = top.ch24 >= 0 ? '#2cff7a' : '#ff5a4a'; x.fillText(top.sym + ' ' + app.fmtCh(top.ch24), W - p, y - 34 * u); } if (app.audio.on && app.audio.track) { x.font = `600 ${19 * u}px system-ui, sans-serif`; x.fillStyle = '#cfd6ff'; x.fillText('♪ ' + app.audio.track.title + ' · ' + app.audio.track.artist, W - p, y); } }
  const size = () => innerWidth >= innerHeight ? [1280, 720] : [720, 1280];
  function show(blob, name, video) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); const file = new File([blob], name, { type: blob.type }), box = $('pbody'), m = document.createElement(video ? 'video' : 'img'); m.src = url; if (video) { m.controls = m.loop = m.muted = m.autoplay = m.playsInline = true; } box.replaceChildren(m); const tr = app.audio.on && app.audio.track, text = (app.set() === 'stocks' ? 'The stock market' : 'The crypto market') + ' as a city, right now.' + (tr ? ' Listening to ' + tr.title + ' by ' + tr.artist + ' (CC BY 4.0).' : '');
    const row = document.createElement('div'); row.className = 'row'; const b = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = f; if (!row.children.length) e.className = 'on'; row.append(e); }; let can = false; try { can = navigator.canShare && navigator.canShare({ files: [file] }); } catch { } if (can) b('Share', () => navigator.share({ files: [file], text }).catch(() => {})); b('Download', () => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }); b('Copy text', () => navigator.clipboard?.writeText(text)); b('Close', () => { panel.style.display = 'none'; }); box.append(row); panel.style.display = 'flex'; }
  const S = { paint, caption, show, picture() { want = true; }, get recording() { return !!rec; },
    record() { const V = window.MediaRecorder && ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!V) { $('stat').textContent = 'this browser cannot record clips'; return; } const [W, H] = size(); c2 = app.canvas(W, H); x2 = c2.getContext('2d'); const st = c2.captureStream(30); if (app.audio.on && app.audio.tap) app.audio.tap.stream.getAudioTracks().forEach(t => st.addTrack(t)); chunks = []; rec = new MediaRecorder(st, { mimeType: V, videoBitsPerSecond: 7e6 }); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.onstop = () => { const mp4 = V.includes('mp4'); show(new Blob(chunks, { type: mp4 ? 'video/mp4' : 'video/webm' }), 'price-city.' + (mp4 ? 'mp4' : 'webm'), true); rec = null; document.body.classList.remove('rec'); }; rec.start(500); document.body.classList.add('rec'); },
    finish() { if (rec && rec.state !== 'inactive') rec.stop(); },
    after() { if (rec) paint(x2, c2.width, c2.height); if (want) { want = false; const [W, H] = size(), c = app.canvas(W, H); paint(c.getContext('2d'), W, H); c.toBlob(b => show(b, 'price-city.png', false), 'image/png'); } } };
  return S;
}

export function bindControls(app) {
  // the switch between data sets
  const seg = $('sets'), size = $('lsize'); app.sources = (now, busy) => { seg.classList.toggle('busy', !!busy); for (const b of seg.children) { const on = b.dataset.set === now; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } if (!busy) { size.textContent = app.SETS[now].size.toLowerCase(); document.body.classList.toggle('alt', now !== 'coins'); $('sname2').textContent = app.SETS[now].name.toUpperCase(); } };
  seg.replaceChildren(...Object.entries(app.SETS).map(([k, s]) => { const b = document.createElement('button'); const n = document.createElement('span'); n.textContent = s.name; b.append(window.icon(k), n); b.dataset.tip = s.name; b.setAttribute('aria-label', s.name); b.dataset.set = k; b.onclick = () => { b.blur(); app.setSource(k); }; return b; })); seg.classList.toggle('five', seg.children.length > 4); app.sources(app.set());
  const on = (id, f) => $(id).addEventListener('click', e => { e.currentTarget.blur(); f(e); }); let last = '24h';
  on('b24', () => { last = '24h'; app.director.touch(); app.replay.start('24h'); }); on('b7', () => { last = '7d'; app.director.touch(); app.replay.start('7d'); }); on('bclip', () => app.replay.start(app.replay.range || last, true)); on('tlx', () => app.replay.stop()); on('lstop', () => app.replay.stop());
  on('bsnd', () => $('bsnd').classList.toggle('on', app.audio.toggle())); on('bnext', () => app.audio.next()); on('btour', () => app.director.toggle()); on('bshare', () => app.share.picture()); on('bhome', () => { app.director.touch(); app.goHome(); });
  $('vol').value = Math.round(app.audio.vol * 100); $('vol').oninput = () => app.audio.volume($('vol').value / 100); $('vol').onchange = () => $('vol').blur();
  // the song sits beside the row on a wide window (ui.css), above it on a narrow one
  const seat = () => { const r = $('bar').getBoundingClientRect(); $('song').style.bottom = innerWidth <= 1240 && r.height ? innerHeight - r.top + 10 + 'px' : ''; }; addEventListener('resize', seat);
  app.audio.onsong = t => { $('song').style.display = t ? 'flex' : 'none'; document.body.classList.toggle('song', !!t); seat(); if (t) $('sname').textContent = $('sname').title = t.title + ' · ' + t.artist; };
  // the way back appears once the view has left the whole city
  setInterval(() => { const g = app.goal; document.body.classList.toggle('moved', Math.abs(g.zoom - 1) > 0.05 || Math.hypot(g.px, g.pz) > 1.5 || Math.abs(g.yaw) > 0.05 || Math.abs(g.tilt) > 0.05); }, 400);
  on('bcred', () => { const b = $('credits'), p = (...k) => { const e = document.createElement('p'); e.append(...k); return e; }, a = (t, h) => { const e = document.createElement('a'); e.textContent = t; e.href = h; e.target = '_blank'; e.rel = 'noopener'; return e; };
    b.replaceChildren(...[...new Set(app.audio.list.map(t => t.artist))].map(n => { const l = app.audio.list.filter(t => t.artist === n); return p('Music by ' + n + ' (', a(l[0].site, 'https://' + (l[0].site === 'incompetech.com' ? '' : 'www.') + l[0].site), '), licensed under ', a('Creative Commons: By Attribution 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '. Volume levels adjusted. Tracks: ' + l.map(t => t.title).join(', ') + '.'); }),
      p('Prices by CoinGecko. Large trades, history, futures and stock futures from Binance market data. Fear and Greed index by alternative.me. Network fee by mempool.space. Headlines belong to the outlets named on the screen.')); });
}

// The recap of the last 24 hours or 7 days. Everything it needs is made and sent to the graphics card first, while the live city carries on;
// while it plays nothing is painted, built or uploaded any more, so it runs as smoothly as the live city.
import * as THREE from 'three';
import { panel, signGround } from './soft.js';
const $ = id => document.getElementById(id), SETS = new Map(), GLYPHS = '0123456789.,$%+−▲▼ ', CELL = 128;

// one sheet of digits per sign font: the price in the upper row, the change in the lower one
function sheet(Fo, canvas, tex) {
  if (SETS.has(Fo)) return SETS.get(Fo); const c = canvas(2048, CELL * 2), x = c.getContext('2d'), rows = [800, 900].map((w, r) => {
    x.font = `${w} 88px ${Fo.f}, system-ui, sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#fff'; const g = {}; let at = 6, digit = 0; for (const ch of GLYPHS) digit = Math.max(digit, ch >= '0' && ch <= '9' ? x.measureText(ch).width : 0);
    const need = [...GLYPHS].reduce((s, ch) => s + Math.max(x.measureText(ch).width, 1) + 16, 12), sq = Math.min(1, 2048 / need);      // wide fonts are squeezed to fit the sheet and stretched back on the sign
    x.save(); x.scale(sq, 1); for (const ch of GLYPHS) { const w0 = x.measureText(ch).width, adv = ch >= '0' && ch <= '9' ? digit : w0; x.fillText(ch, at, r * CELL + CELL / 2); g[ch] = { u0: (at - 5) * sq / 2048, u1: (at + w0 + 5) * sq / 2048, w: w0 + 10, off: (adv - w0) / 2 - 5, adv }; at += w0 + 16; } x.restore(); return g; });
  const s = { t: tex(c), rows }; SETS.set(Fo, s); return s;
}

// a price sign whose digits are little tiles: a new price only moves the tiles, no picture has to be redrawn
export function recapSign(tw, Fo, { canvas, tex, face, fmtCh }) {
  const W = tw.signC.width, H = tw.signC.height, k = tw.sw / W, S = sheet(Fo, canvas, tex), g = new THREE.Group(), X = x => (x - W / 2) * k, Y = y => (H / 2 - y) * k; g.visible = false; tw.sign.add(g);
  const bc = canvas(W, H), bx = bc.getContext('2d'); signGround(bx, W, H); tw.drawHead(bx, W, H); const bt = tex(bc);
  g.add(new THREE.Mesh(panel(tw.sw, tw.sh, 0.26), new THREE.MeshBasicMaterial({ map: bt, fog: false })));
  const by = H * 0.635, bh = H * 0.31, pill = new THREE.Shape(), r = 56, a = X(30), b = X(W - 30), c = Y(by + bh), d = Y(by), q = r * k;
  pill.moveTo(a + q, c); pill.lineTo(b - q, c); pill.quadraticCurveTo(b, c, b, c + q); pill.lineTo(b, d - q); pill.quadraticCurveTo(b, d, b - q, d); pill.lineTo(a + q, d); pill.quadraticCurveTo(a, d, a, d - q); pill.lineTo(a, c + q); pill.quadraticCurveTo(a, c, a + q, c);
  const cm = new THREE.MeshBasicMaterial({ fog: false }), band = new THREE.Mesh(new THREE.ShapeGeometry([pill], 6), cm); band.position.z = 0.012; g.add(band);
  const N = 26, pos = new Float32Array(N * 12), uv = new Float32Array(N * 8), col = new Float32Array(N * 12), idx = [], geo = new THREE.BufferGeometry(); for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  geo.setIndex(idx); for (const [n, arr, s] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]]) { const at = new THREE.BufferAttribute(arr, s); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, at); }
  const text = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: S.t, transparent: true, vertexColors: true, depthWrite: false, fog: false })); text.position.z = 0.024; text.frustumCulled = false; text.renderOrder = 1; g.add(text);
  const inks = [new THREE.Color('#f2f8ff'), new THREE.Color('#121638')]; let n = 0, last = '';
  const line = (s, row, px, max, cy) => { const G = S.rows[row]; px *= Fo.k; let w = 0; for (const ch of s) w += (G[ch] || G[' ']).adv; let z = px / 88; if (w * z > max) { px = Math.floor(max / w * 88); z = px / 88; } let x = W / 2 - w * z / 2; const y0 = Y(cy + px * Fo.dy - CELL / 2 * z), y1 = Y(cy + px * Fo.dy + CELL / 2 * z), ink = inks[tw.tok.ch24 < 0 ? 0 : row], v0 = 1 - row / 2, v1 = 0.5 - row / 2;
    for (const ch of s) { const e = G[ch] || G[' ']; if (ch !== ' ' && n < N) { const x0 = X(x + e.off * z), x1 = X(x + (e.off + e.w) * z), p = n * 12, u = n * 8; pos[p] = x0; pos[p + 1] = y1; pos[p + 3] = x1; pos[p + 4] = y1; pos[p + 6] = x1; pos[p + 7] = y0; pos[p + 9] = x0; pos[p + 10] = y0; uv[u] = e.u0; uv[u + 1] = v1; uv[u + 2] = e.u1; uv[u + 3] = v1; uv[u + 4] = e.u1; uv[u + 5] = v0; uv[u + 6] = e.u0; uv[u + 7] = v0; for (let j = 0; j < 12; j += 3) { col[p + j] = ink.r; col[p + j + 1] = ink.g; col[p + j + 2] = ink.b; } n++; } x += e.adv * z; } };
  return { group: g, font: Fo, logo: tw.logo, tint: cm.color, set() { const p = face(tw.tok), h = fmtCh(tw.tok.ch24); if (p + h === last) return; last = p + h; n = 0; line(p, 0, H * 0.25, W - 70, H * 0.49); line(h, 1, bh * 0.82, W - 110, by + bh / 2 + 3); geo.setDrawRange(0, n * 6); for (const a of ['position', 'uv', 'color']) geo.attributes[a].needsUpdate = true; },
    drop() { bt.dispose(); g.removeFromParent(); g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}

export function createReplay(app) {
  const R = { active: false, building: false, ready: false, label: '', p: 0, range: '' }, SEC = 20, STEPS = 48, LEAD = 0.9, bar = $('tl'), card = $('load'), still = $('still'), day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
  let F = null, i = -1, t = 0, hold = 0, shownAt = -1, run = 0, pairs = [], soft = 1, clipped = false, kept = null, timer = 0;
  const tick = () => new Promise(r => requestAnimationFrame(r)), title = r => (r === '24h' ? '24-hour' : '7-day') + ' recap', show = (k, s) => { $('lfill').style.transform = 'scaleX(' + k + ')'; $('lpc').textContent = Math.round(k * 100) + '%'; $('lbar').setAttribute('aria-valuenow', Math.round(k * 100)); if (s) $('lstep').textContent = s; };
  const seat = () => { let y = innerHeight; for (const id of ['bar', 'song']) { const r = $(id).getBoundingClientRect(); if (r.height) y = Math.min(y, r.top); } card.style.bottom = innerHeight - y + 12 + 'px'; }, open = (cls) => { card.className = 'show ' + cls; seat(); }, shut = () => { card.className = ''; }; addEventListener('resize', () => { if (card.className) seat(); });
  const frames = (j, live, range) => { const N = j.perDay, len = 193, first = range === '24h' ? 96 : 24, ref = Object.values(j.tokens)[0], at = (arr, q) => { const m = Math.max(0, Math.floor(q)); return arr[m] + ((arr[m + 1] ?? arr[m]) - arr[m]) * (q - m); };
    return Array.from({ length: STEPS }, (_, s) => { const k = first + (len - 1 - first) * s / (STEPS - 1), tokens = live.map(tk => { const h = j.tokens[tk.id]; if (!h) return { ...tk }; const p = at(h.p, k), b = at(h.p, Math.max(0, k - N)), sum = e => { let q = 0; for (let z = Math.max(0, e - N + 1); z <= e; z++) q += h.q[z]; return q; }, pn = h.p[len - 1] || p; return { ...tk, price: tk.price * p / pn, ch24: (p / b - 1) * 100, mcap: tk.mcap * (h.m ? at(h.m, k) / (h.m[len - 1] || 1) : p / pn), vol: tk.vol * sum(Math.round(k)) / (sum(len - 1) || 1) }; });
      const m = tokens.reduce((a, z) => a + z.mcap, 0); return { at: at(ref.t, k), tokens, ch: tokens.reduce((a, z) => a + z.mcap * z.ch24, 0) / m }; }); };
  // put the city at one moment of the period
  const moment = sec => { const x = Math.min(1, Math.max(0, sec) / SEC) * (STEPS - 1), k = Math.min(STEPS - 2, Math.floor(x)), q = x - k, f = F[k], g = F[k + 1]; for (const [w, n] of pairs) w.scrub(f.tokens[n], g.tokens[n], q);
    if (k !== i) { i = k; app.summary(f.tokens, true); app.weather(f.ch); }
    const at = f.at + (g.at - f.at) * q, d = new Date(at * 1000), grid = R.range === '24h' ? 900 : 3600, n = Math.floor(at / grid); app.sky.hour = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    if (n !== shownAt && !R.building) { shownAt = n; const e = new Date(n * grid * 1000); R.label = day.format(e) + ', ' + clock.format(e); $('tltext').textContent = (innerWidth < 700 ? '' : 'LAST ') + (R.range === '24h' ? (innerWidth < 700 ? '24H' : '24 HOURS') : '7 DAYS') + ' · ' + R.label; } };
  const jump = sec => { moment(sec); for (const [w] of pairs) w.snap(); app.sky.snap = 1; }, match = () => { const live = F[0].tokens; pairs = app.towers().map(w => [w, live.findIndex(z => z.id === w.tok.id)]).filter(p => p[1] >= 0); return pairs.length === app.towers().length; }, moods = n => new Set(F.map(f => app.band(f.tokens[n].ch24)));
  const pace = async (n, on) => { const a = []; let z = await tick(); for (let q = 0; q < n; q++) { const y = await tick(); a.push(y - z); z = y; on && on(q / n); } return a.sort((p, q) => p - q)[n >> 1]; };
  // the rehearsal happens behind a still picture of the city, so the viewer sees the city pause for a moment and nothing else
  const curtain = () => { app.director.touch(); app.step(0); const d = app.renderer.domElement; still.width = d.width; still.height = d.height; still.getContext('2d').drawImage(d, 0, 0); still.style.display = 'block'; still.style.opacity = 1; kept = { view: { ...app.view }, goal: { ...app.goal } }; app.goHome(); Object.assign(app.view, app.goal); R.active = true; };
  const back = () => { if (!kept) return; R.active = false; app.quality(1); for (const w of app.towers()) w.recapHide(); app.sky.hour = null; app.restore(); for (const w of app.towers()) w.snap(); app.sky.snap = 1; Object.assign(app.view, kept.view); Object.assign(app.goal, kept.goal); kept = null; requestAnimationFrame(() => requestAnimationFrame(() => { still.style.opacity = 0; setTimeout(() => { if (!kept) still.style.display = 'none'; }, 350); })); };
  // step one: build everything while the live city carries on
  R.start = async (range, clip) => { if (R.ready && R.range === range) { clipped = !!clip; return R.play(); } if (R.building) { if (R.range === range) return false; } R.stop(); const me = ++run, gone = () => me !== run; R.building = true; R.range = range; clipped = !!clip; soft = 1; $('ltitle').textContent = 'Building your ' + title(range); show(0.02, 'Getting the price history'); open('busy');
    const fail = () => { if (gone()) return false; R.stop(); app.toast('The recap could not be built. Please try again in a moment.'); return false; };
    try { let j = null; try { j = await (await fetch(app.query('history', '&range=' + range))).json(); } catch { } if (gone()) return false; const live = app.live(); if (!j || !j.tokens || !live.some(z => j.tokens[z.id])) return fail();
      F = frames(j, live, range); if (!match()) return fail(); show(0.15, 'Preparing the towers'); await tick();
      for (const [q, [w, n]] of pairs.entries()) { if (gone()) return false; w.recap(moods(n)); show(0.15 + 0.45 * (q + 1) / pairs.length); await tick(); await tick(); }
      if (gone()) return false; show(0.62, 'Rehearsing'); await tick(); if (gone()) return false; curtain(); jump(0); for (const [w] of pairs) w.showAll = true; app.sky.snap = 2; for (let q = 0; q < 3; q++) { await tick(); if (gone()) return false; app.sky.snap = 2; } for (const [w] of pairs) w.showAll = false;
      // the busiest moment is timed; a device that cannot keep up gets a slightly softer picture while the recap plays
      const load0 = f => f.tokens.reduce((s, z) => s + [6, 3, 1, 0, 1, 3][app.band(z.ch24)], 0) + (f.ch < -2 ? 8 : 0), peak = F.reduce((m, f, q) => load0(f) > load0(F[m]) ? q : m, 0); jump(peak / (STEPS - 1) * SEC); await pace(3); if (gone()) return false;
      const a = await pace(12, q => show(0.68 + 0.16 * q)); if (gone()) return false; if (a > 19) { const k = Math.max(0.6, Math.sqrt(15 / a)); app.quality(k); await pace(3); const b = await pace(8, q => show(0.84 + 0.12 * q)); if (gone()) return false; if (b <= a * 0.92) soft = k; }
      jump(0); await tick(); if (gone()) return false; show(1); back(); }
    catch (e) { console.error(e); return fail(); }
    // step two: say it is ready and wait
    R.building = false; R.ready = true; $('ltitle').textContent = 'Your ' + title(range) + ' is ready'; open('ready'); clearTimeout(timer); timer = setTimeout(() => { if (R.ready) R.stop(); }, 600000); return true; };
  // step three: the viewer presses play
  R.play = () => { if (!R.ready) return false; if (!match()) { const c = clipped; R.ready = false; R.start(R.range, c); return false; } R.ready = false; shut(); clearTimeout(timer); app.director.touch(); app.edit.close(); app.replayCam(); for (const [w, n] of pairs) w.recap(moods(n)); app.quality(soft); R.active = true; document.body.classList.add('replay'); i = -1; shownAt = -1; t = -LEAD; hold = 0; R.p = 0; $('tlbar').style.transform = 'scaleX(0)'; bar.style.display = 'block'; if (clipped) app.share.record(); return true; };
  R.stop = () => { if (!R.active && !R.building && !R.ready) return; run++; const was = R.active && !kept; clearTimeout(timer); shut(); R.building = R.ready = false; back(); R.active = false; F = null; pairs = []; app.sky.hour = null; bar.style.display = 'none'; document.body.classList.remove('replay'); app.quality(1); if (was) { for (const w of app.towers()) w.recapOff(); app.restore(); app.share.finish(); $('bclip').style.display = ''; } };
  R.update = dt => { if (!R.active || R.building || document.hidden) return; t += dt; moment(t); R.p = Math.min(1, Math.max(0, t) / SEC); $('tlbar').style.transform = 'scaleX(' + R.p + ')'; if (t > SEC && (hold += dt) > 2) R.stop(); };
  $('lplay').onclick = () => { $('lplay').blur(); R.play(); };
  return R;
}

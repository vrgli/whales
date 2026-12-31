// The cinematic: no controls, a camera that wanders over the city and cuts to whatever is happening: fires and fireworks, news, whales, boats, sudden moves.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const usd = v => '$' + (v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K');
const JUMP = { coins: 0.8, memes: 2, perps: 1, stocks: 0.5 };      // percent within five minutes that is worth a cutscene

export function createCinema(app) {
  const box = $('cine'), cap = $('cinecap'), tag = $('cinetag'), ttl = $('cinettl'), veil = $('cineveil'); let on = false, shot = null, u = 0, pose = null, from = null, queue = [], turn = 0, bag = [], lastKind = '', whale = null, idle = 0, clock = 0, pend = null, fade = 0, lock = null, settled = 0, rest = 0, head = null, wx = null, set = null, asked = false;
  const hist = new Map(), quiet = new Map();
  const P = (x, y, z, d, a, e) => ({ x, y, z, d, a, e }), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const mix = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k), e: lerp(p.e, q.e, k), a: p.a + wrap(q.a - p.a) * k, d: Math.exp(lerp(Math.log(p.d), Math.log(q.d), k)) });
  const near = (w, least) => Math.max(least, w / (0.4617 * app.stage()[0] / app.stage()[1])), glide = (a, b) => k => mix(a, b, k), pick = l => l[Math.floor(Math.random() * l.length)], home = () => app.homePose();
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';

  // ---- broad views ----
  const broad = () => { const h = home(), s = Math.random() < 0.5 ? 1 : -1, v = turn % 4; return { kind: 'broad', dur: 11, at: [
    () => glide({ ...h, a: h.a - 0.16 * s, d: h.d * 0.98 }, { ...h, a: h.a + 0.14 * s, d: h.d * 0.9 }),
    () => glide({ ...h, a: h.a + 0.42 * s, e: h.e * 0.62, d: h.d * 0.92 }, { ...h, a: h.a + 0.12 * s, e: h.e * 0.7, d: h.d * 0.8 }),
    () => glide({ ...h, a: h.a - 0.1 * s, e: Math.min(1.25, h.e + 0.5), d: h.d * 0.95 }, { ...h, a: h.a + 0.15 * s, e: h.e + 0.12, d: h.d * 0.85 }),
    () => glide({ ...h, x: h.x - 7 * s, d: h.d * 0.66, a: h.a - 0.22 * s, e: h.e * 0.75 }, { ...h, x: h.x + 7 * s, d: h.d * 0.66, a: h.a + 0.16 * s, e: h.e * 0.75 })][v]() }; };

  // ---- close-ups ----
  const tower = (t, label, title, dur = 9) => { const p = t.group.position, y = p.y + t.st - 2, r = t.group.rotation.y, d = near(10, 22), s = Math.random() < 0.5 ? 1 : -1; return { kind: 'tower', tag: label, title, dur, live: () => app.towers().includes(t), at: glide(P(p.x, y - 0.8, p.z, d * 1.15, r + 0.42 * s, 0.4), P(p.x, y + 0.4, p.z, d * 0.86, r - 0.24 * s, 0.26)) }; };
  const climb = () => { const f = [...app.towers()].sort((a, b) => b.group.position.z - a.group.position.z).slice(0, Math.ceil(app.towers().length / 2)), t = pick(f); if (!t) return null; const p = t.group.position, r = t.group.rotation.y, d = near(9, 17); return { kind: 'climb', tag: t.tok.name, title: app.fmtPrice(t.tok.price) + '  ' + app.fmtCh(t.tok.ch24), dur: 10, live: () => app.towers().includes(t), at: glide(P(p.x, p.y + 1.6, p.z, d * 0.9, r + 0.38, 0.2), P(p.x, p.y + t.st - 0.4, p.z, d * 1.12, r - 0.28, 0.36)) }; };
  const NAMES = { ferry: 'The ferry', junk: 'The old junk', yacht: 'The yacht', barge: 'The barge', sampan: 'A sampan' };
  const boat = () => { const l = app.boats().filter(b => Math.abs(b.x) < 24 && Math.abs(b.x + b.dir * b.v * 10) < 26), ads = l.filter(b => b.type === 'barge' || b.type === 'ferry'), b = pick(ads.length && Math.random() < 0.65 ? ads : l); if (!b) return null; const small = b.type === 'sampan', d = small ? near(9, 13) : near(14, 19), s = b.dir; return { kind: 'boat', tag: 'In the bay', title: NAMES[b.type], dur: 10, live: () => app.boats().includes(b), at: k => { const p = b.g.position; return P(p.x + s * 1.2, p.y + (small ? 1 : 2.4), p.z - 1, d * lerp(1.12, 0.84, k), lerp(-0.42, 0.34, k) * s, lerp(0.17, 0.24, k)); } }; };
  const board = (n, label) => { const L = app.lay(); if (!L || !L.press || !n) return null; const q = L.piece && L.piece.x < L.press.x ? 1 : -1, d = near(7.4, 13), y = L.press.y - 3.2; return { kind: 'news', tag: '', title: label, dur: 10, start() { const i = app.news.items.indexOf(n); if (i >= 0 && app.news.cur !== n) { app.news.prev = app.news.cur; app.news.cur = n; app.news.i = i; app.news.slide = 0; } app.news.t = -5; asked = true; }, at: glide(P(L.press.x - 0.5, y, L.press.z, d * 1.5, L.pressRy + 0.34 * q, 0.2), P(L.press.x - 0.5, y, L.press.z, d, L.pressRy + 0.1 * q, 0.14)) }; };
  const harbour = () => { const L = app.lay(), z = L.shore(0), s = Math.random() < 0.5 ? 1 : -1; return { kind: 'harbour', dur: 12, at: glide(P(-L.W * 0.24 * s, 6.4, z - 9, near(24, 38), -0.5 * s, 0.12), P(L.W * 0.16 * s, 7.4, z - 9, near(24, 36), 0.34 * s, 0.17)) }; };
  const shore = () => { const L = app.lay(), s = Math.random() < 0.5 ? 1 : -1, w = L.W * 0.4; return { kind: 'shore', dur: 11, at: k => { const x = lerp(-w, w, k) * s; return P(x, 3.2, L.shore(x) - 2, near(12, 17), 0.5 * s, 0.24); } }; };
  const piece = () => { const k = app.lay().piece; if (!k || !app.festive.key) return null; const d = near(9, 21); return { kind: 'piece', tag: 'On the waterfront', title: app.festive.name, dur: 9, at: glide(P(k.x, 2.6, k.z - 1, d, -0.42, 0.13), P(k.x, 3.2, k.z - 1, d * 0.9, 0.4, 0.22)) }; };
  const mover = () => { const l = [...app.towers()].sort((a, b) => Math.abs(b.tok.ch24) - Math.abs(a.tok.ch24)).slice(0, 3), t = pick(l); return t && tower(t, t.tok.ch24 >= 0 ? 'Climbing today' : 'Falling today', t.tok.sym + '  ' + app.fmtCh(t.tok.ch24)); };
  const busy = () => { const t = pick([...app.towers()].sort((a, b) => b.lit - a.lit).slice(0, 3)); return t && tower(t, 'Busy trading', t.tok.sym + '  ' + usd(t.tok.vol) + ' in 24 h'); };
  const story = () => board(app.news.items[(app.news.i + 1) % Math.max(1, app.news.items.length)], 'In the news');
  const MAKE = { boat, story, climb, harbour, mover, shore, piece, busy };
  // every kind comes round once before any comes back; boats get a second turn
  const wander = () => { for (let i = 0; i < 12; i++) { if (!bag.length) bag = ['boat', ...Object.keys(MAKE)].sort(() => Math.random() - 0.5); const k = bag.pop(); if (k === lastKind) continue; const s = MAKE[k](); if (s) { lastKind = k; return s; } } return broad(); };

  // ---- what is happening ----
  const event = s => { if (s) { s.event = true; queue.push(s); if (queue.length > 3) queue.shift(); } };
  const calm = (key, min) => { if ((quiet.get(key) || 0) > clock) return false; quiet.set(key, clock + min * 60); return true; };
  function watch() {
    if (set !== app.set()) { set = app.set(); hist.clear(); quiet.clear(); head = null; wx = null; queue = []; settled = clock + 25; }
    const top = app.news.items[0]; if (top && top.title !== head) { if (head !== null) event(board(top, 'Breaking news')); head = top.title; }
    const w = app.sky.label(); if (w !== wx) { if (wx !== null && clock > settled && calm('sky', 10)) event({ ...broad(), tag: 'The market changes the weather', title: w[0].toUpperCase() + w.slice(1) }); wx = w; }
    for (const t of app.towers()) { const k = t.tok, h = hist.get(k.id) || []; if (!h.length || h[h.length - 1][1] !== k.price) { h.push([clock, k.price]); hist.set(k.id, h); while (h.length > 1 && clock - h[0][0] > 330) h.shift(); if (h.length < 2 || !(k.price > 0)) continue;
      const mv = (k.price / h[0][1] - 1) * 100, was = h[h.length - 2][1], step = 10 ** (Math.floor(Math.log10(k.price)) - 1), a = Math.floor(was / step + 1e-9), b = Math.floor(k.price / step + 1e-9);
      if (Math.abs(mv) >= (JUMP[set] || 1) && calm('move' + k.id, 12)) event(tower(t, mv > 0 ? 'Sudden jump' : 'Sudden drop', k.sym + '  ' + pct(mv) + ' in minutes', 11));
      else if (a !== b && Math.abs(k.ch24) > 0.3 && calm('round' + k.id, 45)) event(tower(t, k.price > was ? 'Breaks above' : 'Falls below', k.sym + '  ' + app.fmtPrice(Math.max(a, b) * step), 10)); } }
  }
  const chase = w => { const tw = w.tw, r = tw.group.rotation.y, s = w.side; return { kind: 'whale', event: true, tag: 'Whale alert', title: usd(w.w.usd) + ' ' + w.w.sym + (w.up ? ' bought' : ' sold'), dur: w.dur, live: () => app.whales.active === w, at: () => { const p = app.whales.pos, near1 = sm(clamp((w.t - 2.6) / 2.6, 0, 1)) * (1 - sm(clamp((w.t - w.go) / 1.8, 0, 1))), k = clamp(w.t / w.go, 0, 1); return P(lerp(p.x, w.land.x, near1 * 0.5), lerp(p.y, w.land.y, near1 * 0.55) + 0.3, lerp(p.z, w.land.z, near1 * 0.5), lerp(near(17, 27), near(13, 25), near1), r + lerp(0.55, -0.3, k) * s, lerp(0.1, 0.2, near1)); } }; };

  // a fire or fireworks: the main event. The show waits until the camera is nearly there
  const show = q => { const { tw, z, ch } = q, low = z < 0, d = low ? near(6.6, 11.5) : near(11.5, 25), f = low ? new app.THREE.Vector3(-tw.LW * 0.13, 1.35, tw.LD / 2 - 0.5) : new app.THREE.Vector3(0, tw.top + 1.1, tw.bld.position.z + 0.6), v = app.stunts.sight(tw, f, d * 1.1, low ? 0.42 : 0.1); let run = null, old = false; const s = { kind: low ? 'fire' : 'party', show: true, event: true, tag: low ? 'Down ' + Math.abs(ch).toFixed(1) + '% today: the fire brigade is out' : 'Up ' + ch.toFixed(1) + '% today: time for fireworks', title: tw.tok.sym + '  ' + app.fmtPrice(tw.tok.price), dur: app.stunts.DUR + 1,
    live: () => app.towers().includes(tw) && !(old && !app.stunts.live.includes(run)), tick() { if (!old && u >= s.move - 1.1) { old = true; run = app.stunts.start(q); } }, at: () => { const k = run ? clamp(run.t / app.stunts.DUR, 0, 1) : 0, g = sm(k); return P(v.w.x, v.w.y + (low ? 0.25 * Math.sin(k * Math.PI) : 0.9 * sm(clamp(k * 4, 0, 1))), v.w.z, d * (low ? lerp(1.12, 0.9, sm(clamp(k * 2.4, 0, 1))) : lerp(0.95, 1.08, g)), v.a + lerp(-0.12, 0.12, g), v.e); } }; return s; };

  // ---- playing ----
  function say(s) { cap.classList.remove('show'); if (!s.title && !s.tag) return; const mine = s; setTimeout(() => { if (shot !== mine || !on) return; tag.textContent = s.tag || ''; ttl.textContent = s.title || ''; cap.classList.add('show'); }, 700); }
  function begin(s, cut) { from = cut ? null : pose; shot = s; u = 0; if (from) { const q = s.at(0), y = p => [p.x + Math.sin(p.a) * p.d, p.z + Math.cos(p.a) * p.d], [ax, az] = y(from), [bx, bz] = y(q); s.move = clamp(2.4 + Math.hypot(ax - bx, az - bz) / 22, 3, s.kind === 'whale' ? 3.4 : 6); } else s.move = 0; if (s.start) s.start(); say(s); }
  function go(s) { const p = s.at(0), far = pose ? Math.hypot(p.x - pose.x, p.z - pose.z) + Math.abs(wrap(p.a - pose.a)) * 14 : 99; if (pose && (s.event || far < 26)) begin(s, false); else if (pose) { pend = s; } else begin(s, true); }      // events and near subjects: fly there; far ones: a quick dip and cut
  function next() { const last = shot; let s = null; while (queue.length && !s) { s = queue.shift(); if (s.live && !s.live()) s = null; }
    if (!s && last && last.kind === 'news') { const h = app.spot.hits.find(t => app.towers().includes(t)); if (h) s = tower(h, 'In the headline', h.tok.sym + '  ' + app.fmtCh(h.tok.ch24), 8); if (asked) { asked = false; app.news.t = 0; } }
    if (!s) { if (!last || last.kind !== 'broad') { s = broad(); turn++; } else s = wander(); } go(s); }
  const awake = async () => { try { if (navigator.wakeLock && on && !document.hidden) lock = await navigator.wakeLock.request('screen'); } catch { } };
  const controls = () => { idle = 3.2; box.classList.add('ui'); $('cinesnd').classList.toggle('on', app.audio.on); $('cinewt').classList.toggle('on', app.widgets.open); };
  // a tap on a price in the widgets: fly to its tower, in its own city if it lives in another one
  async function visit(r) { let t = app.towers().find(x => x.tok.id === r.id); if (!t && r.set && r.set !== app.set()) { if (!await app.setSource(r.set) || !on) return; t = app.towers().find(x => x.tok.id === r.id); }
    if (!t) { tag.textContent = r.name; ttl.textContent = 'Not a tower in the city yet'; cap.classList.add('show'); const was = shot; setTimeout(() => { if (shot === was) cap.classList.remove('show'); }, 3500); return; }
    watch(); pend = null; fade = 0; queue = []; const s = tower(t, t.tok.name, t.tok.sym + '  ' + app.fmtCh(t.tok.ch24), 9); s.event = s.user = true; begin(s, !pose); }
  const C = { visit, get on() { return on; }, get shot() { return shot; }, get queue() { return queue; }, event, board, tower, MAKE, broad, go, show,
    start(full = true) { if (on) return; app.replay.stop(); app.edit.close(); app.director.touch(); if (app.photo.on) app.photo.exit(); app.hot = null; on = true; shot = null; pose = null; pend = null; queue = []; turn = 0; bag = []; fade = 1; head = app.news.items[0] ? app.news.items[0].title : null; wx = app.sky.label(); set = app.set(); settled = clock + 25; rest = 0; whale = null; document.body.classList.add('cine'); app.widgets.show(); controls();
      if (full) { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; try { const r = f && f.call(e); if (r && r.catch) r.catch(() => {}); } catch { } } awake(); },
    stop() { if (!on) return; on = false; document.body.classList.remove('cine', 'cinew'); app.widgets.shut(); app.resize(); cap.classList.remove('show'); veil.style.opacity = 0; if (asked) { asked = false; app.news.t = 0; } if (pose) { app.adopt(pose); app.goHome(); } app.director.touch(); if (lock) { lock.release().catch(() => {}); lock = null; } const d = document; if (d.fullscreenElement || d.webkitFullscreenElement) { try { const r = (d.exitFullscreen || d.webkitExitFullscreen).call(d); if (r && r.catch) r.catch(() => {}); } catch { } } },
    frame(user, dt) { dt = Math.min(dt, 0.25); clock += dt; if ((idle -= dt) < 0) box.classList.remove('ui'); watch();
      const w = app.whales.active; if (!(shot && (shot.show || shot.user)) && !(pend && pend.show) && (!w || w.t >= w.go)) { const q = app.stunts.take(); if (q) { pend = null; go(show(q)); if (pend) { begin(pend, false); pend = null; } } } if (shot && shot.tick) shot.tick();
      if (shot && shot.show) { if (w) whale = w; } else if (w && w !== whale && w.t < 3) { whale = w; w.shown = true; if (w.w.usd >= 1e6 || clock > rest) { rest = clock + 75;      // small ones in a row stay in the wide view
        pend = null; go(chase(w)); if (pend) { begin(pend, false); pend = null; } } }
      else if (queue.length && shot && !shot.event && !pend && u > 3.5) next();      // something happened: leave the wandering shot for it
      if (pend) { fade += dt / 0.38; if (fade >= 1) { fade = 1; begin(pend, true); pend = null; } } else if (fade > 0) fade = Math.max(0, fade - dt / 0.55); veil.style.opacity = fade.toFixed(3);
      if (!shot) next(); u += dt; const gone = shot.live && !shot.live(), k = clamp(u / (shot.dur + shot.move), 0, 1);
      if (gone && !pend) { next(); } if (!pend || !gone) { const q = shot.at(sm(k) * 0.35 + k * 0.65), m = shot.move && u < shot.move ? sm(u / shot.move) : 1; pose = m < 1 ? mix(from, q, m) : q; if (m < 1) { const up = Math.sin(Math.PI * m); pose.d *= 1 + 0.22 * up; pose.e = Math.min(1.4, pose.e + 0.1 * up); } }
      if (k >= 1 && !pend) next(); const T = clock; return { ...pose, a: pose.a + Math.sin(T * 0.37) * 0.006, e: pose.e + Math.sin(T * 0.51 + 1) * 0.004 }; } };
  $('bcine').addEventListener('click', e => { e.currentTarget.blur(); C.start(); }); $('cinewt').addEventListener('click', () => { app.widgets.toggle(); controls(); }); $('cinex').addEventListener('click', () => C.stop()); $('cinesnd').addEventListener('click', () => { const s = app.audio.toggle(); $('bsnd').classList.toggle('on', s); controls(); });
  for (const n of ['pointermove', 'pointerdown']) box.addEventListener(n, e => { if (n === 'pointermove' && !e.movementX && !e.movementY) return; controls(); });
  addEventListener('keydown', e => { if (!on || app.alerts.open) return; if (e.key === 'Escape' && app.widgets.editing) { e.stopImmediatePropagation(); app.widgets.shut(); return; } if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.stopImmediatePropagation(); return; } if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') { controls(); return; } e.stopImmediatePropagation(); if (e.key === 'Escape' || e.key === 'Backspace') C.stop(); else if (e.key.toLowerCase() === 'm') $('cinesnd').click(); else controls(); }, true);
  let full = false; const fs = () => { const f = !!(document.fullscreenElement || document.webkitFullscreenElement); if (full && !f) C.stop(); full = f; }; document.addEventListener('fullscreenchange', fs); document.addEventListener('webkitfullscreenchange', fs); document.addEventListener('visibilitychange', awake);
  return C;
}

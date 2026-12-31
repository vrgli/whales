// ?postcard: the page takes a still for a social post. Waits for window.postcard({ view: 'city' | 'market' | 'tower' | 'whale', id, tag, title, whale }), then holds that picture.
const $ = id => document.getElementById(id);
export function createPostcard(app) {
  if (!app.Q.has('postcard')) return;
  const css = document.createElement('style'); css.textContent = `#cinepic::before, #cinebar, #cinew, #toast { display: none !important; } #cinepic::after { height: 42vh !important; background: linear-gradient(transparent, rgba(3,4,18,.78)) !important; animation: none !important; } #cineveil { opacity: 0 !important; }
    #cinecap { z-index: 1; bottom: 5vh !important; right: 24vw !important; opacity: 1 !important; transform: none !important; transition: none !important; } #cinetag { font-size: 34px !important; } #cinettl { font-size: 74px !important; } #cinemark { position: absolute; z-index: 1; right: 4vw; bottom: 6vh; font: 700 28px var(--font); color: #fff; opacity: .9; text-shadow: 0 2px 10px #000; }`; document.head.append(css);
  const mark = document.createElement('div'); mark.id = 'cinemark'; mark.textContent = 'vrg.li/whales'; $('cinepic').append(mark);
  const near = (w, least) => Math.max(least, w / (0.4617 * app.stage()[0] / app.stage()[1]));
  // run the city ahead without drawing it, so a slow machine reaches the right moment
  const ahead = (sec, until) => { const draw = app.composer.render; app.composer.render = () => {}; try { for (let i = 0; i < sec * 20 && !(until && until()); i++) app.step(0.05); } finally { app.composer.render = draw; } };
  window.postcard = async o => {
    if (!app.cinema.on) app.cinema.start(false); app.photo.frozen = false; app.stunts.stop(); const home = app.homePose(), t = o.id && app.towers().find(x => x.tok.id === o.id); let pose = home; app.cinema.frame = () => pose;
    app.stunts.take = () => null; if (t) for (const x of app.towers()) if (x !== t) for (const f of Object.values(x.fxs || {})) if (f && f.group.parent) f.group.parent.remove(f.group);      // clouds and smoke of the neighbours stay out of a close-up
    if (o.view === 'city' || o.view === 'tower') app.sky.hour = 11;      // on a phone the towers stand out best by day
    if (o.view === 'city') pose = { ...home, d: home.d * 0.9, y: home.y + 0.9 };
    else if (o.view === 'market') pose = { ...home, d: home.d * 0.94, a: home.a + 0.06, e: 0.16, y: home.y + 9 };
    else if (o.view === 'tower' && t) { const p = t.group.position, r = t.group.rotation.y, ch = o.ch ?? t.tok.ch24, z = ch >= 5 ? 1 : ch <= -5 ? -1 : 0;
      if (z) { const low = z < 0, f = low ? new app.THREE.Vector3(-t.LW * 0.13, 1.6, t.LD / 2 - 0.5) : new app.THREE.Vector3(0, t.top + 1.2, t.bld.position.z + 0.6), d = low ? near(9, 16) : near(14, 25), v = app.stunts.sight(t, f, d * 1.1, low ? 0.36 : 0.1); pose = { x: v.w.x, y: v.w.y, z: v.w.z, d, a: v.a, e: v.e }; if (!low) app.sky.hour = 23;      // fireworks belong to the night
        const run = app.stunts.start({ tw: t, z, ch }); ahead(20, () => run.t >= (low ? 7 : 4.2)); }
      else pose = { x: p.x, y: p.y + t.st - 0.4, z: p.z, d: near(15, 31), a: r + 0.3, e: 0.24 }; }
    else if (o.view === 'whale' && o.whale) { app.whales.start(o.whale); ahead(14, () => app.whales.active && app.whales.active.t >= (o.t ?? 7.3)); const w = app.whales.active, p = w && w.at; if (p) pose = { x: p.x, y: p.y, z: p.z, d: near(17, 32), a: w.tw.group.rotation.y + 0.25, e: 0.2 }; }
    $('cinetag').textContent = o.tag || ''; $('cinettl').textContent = o.title || ''; $('cinecap').classList.add('show');
    ahead(4 * (o.view !== 'tower' && o.view !== 'whale')); app.photo.frozen = true; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { ok: !!(o.view === 'city' || o.view === 'market' || t || o.whale), weather: app.sky.label() };
  };
}

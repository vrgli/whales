// The page around the city, apart from what the city itself does: the market chip, the start-up picture, the replay choice, the info panel,
// names on touch screens and moving between tiles with the arrow keys of a remote. Plain script, so it also works when the city cannot start.
(function () {
  var $ = function (id) { return document.getElementById(id); }, B = document.body, on = function (e, n, f, o) { e.addEventListener(n, f, o); };
  window.drawIcons();

  // ---- the market chip, read from the status line the city writes ----
  var stat = $('stat'), chip = $('chip'), hud = $('hud'), boot = $('boot'), shown = '', up = false, NAMES = { LIVE: ['Live', 'live'], DELAYED: ['Delayed', 'late'], 'DEMO DATA': ['Demo', 'late'], REPLAY: ['Replay', ''] };
  var part = function (cls, text) { var u = document.createElement('u'); u.className = cls; u.textContent = text; return u; };
  function status() {
    var s = stat.textContent, m = s.match(/^(LIVE|DELAYED|DEMO DATA|REPLAY) · (\d+) up, (\d+) down · avg (.)([\d.,]+%)/); if (!m) { if (up) return; $('bootsay').textContent = s === 'loading' ? 'Loading' : s === 'building the city' ? 'Building the city' : s; boot.className = /^(loading|building the city)$/.test(s) ? '' : 'bad'; return; }
    if (!up) { up = true; boot.className = 'done'; B.classList.add('started'); teach(); } var key = m.slice(1, 6).join(); if (key === shown) return; shown = key; hud.className = NAMES[m[1]][1]; chip.textContent = '';
    chip.appendChild(part('word', NAMES[m[1]][0])); var a = part(m[4] === '+' ? 'up' : 'dn', m[5]); a.title = 'Average of the towers, 24 hours'; chip.appendChild(a); chip.appendChild(part('n', m[2] + ' up, ' + m[3] + ' down'));
  }
  // the same numbers in words, on top of the guide
  function now() {
    var s = stat.textContent.match(/avg (.)([\d.,]+%)(?: · (.+))?$/), e = $('env').textContent.match(/^market (.)([\d.,]+%) · ([^·]+?)(?: · (.+))?$/), box = $('now'), fest = e ? e[4] : $('env').textContent, add = function (k, cls, v) { if (!v) return; var d = document.createElement('div'), t = document.createElement('dt'); t.textContent = k; d.appendChild(t); var x = document.createElement('dd'); x.appendChild(part(cls, v)); d.appendChild(x); box.appendChild(d); };
    box.textContent = ''; if (s) add('These towers', s[1] === '+' ? 'up' : 'dn', s[2]); if (e) { add('Whole market', e[1] === '+' ? 'up' : 'dn', e[2]); add('Weather', '', e[3].charAt(0).toUpperCase() + e[3].slice(1)); } add('Season', '', fest); if (s && s[3]) add('Prices from', '', s[3].replace(/^(\d+:\d+):\d+/, '$1'));
  }
  chip.style.display = 'contents'; new MutationObserver(status).observe(stat, { childList: true, characterData: true, subtree: true });

  // ---- replay: one tile, two periods, and the clip once there is something to record ----
  var rep = $('rep'), br = $('breplay'), clip = $('bclip'), timer = 0, choose = function (o) { clearTimeout(timer); rep.classList.toggle('open', o); br.classList.toggle('on', o); br.setAttribute('aria-expanded', o); };
  on(br, 'click', function (e) { var o = !rep.classList.contains('open'); choose(o); if (o && !e.detail) $('b24').focus(); else if (e.detail) br.blur(); }); on($('repmenu'), 'click', function (e) { if (e.target.closest('button')) { clip.classList.remove('new'); choose(false); } });
  on(document, 'pointerdown', function (e) { if (!rep.contains(e.target)) choose(false); }, true);
  new MutationObserver(function () { if (clip.style.display !== 'none' && !B.classList.contains('photo') && !B.classList.contains('cine')) { clip.classList.add('new'); choose(true); timer = setTimeout(function () { choose(false); }, 9000); } }).observe(clip, { attributes: true, attributeFilter: ['style'] });

  // ---- how to read the city ----
  var info = $('info'), ib = $('bcred'), help = function (o) { if (info.classList.contains('open') === o) return; info.classList.toggle('open', o); ib.setAttribute('aria-expanded', o); if (o) now(); if (o) $('infox').focus({ preventScroll: true }); };
  on(ib, 'click', function () { ib.blur(); help(true); }); on(hud, 'click', function () { hud.blur(); help(true); }); on($('infox'), 'click', function () { help(false); }); on(info, 'click', function (e) { if (e.target === info) help(false); });

  // ---- a switched-on tile also says so to a screen reader ----
  ['bsnd', 'btour', 'cinesnd', 'cinewt'].forEach(function (id) { var b = $(id), f = function () { b.setAttribute('aria-pressed', b.classList.contains('on')); }; f(); new MutationObserver(f).observe(b, { attributes: true, attributeFilter: ['class'] }); });

  // ---- touch screens: the names show for a while on the first three visits; later a long press shows one without starting it ----
  function teach() { if (matchMedia('(hover: hover)').matches) return; var n = 0; try { n = +localStorage.getItem('pc_seen') || 0; localStorage.setItem('pc_seen', n + 1); } catch (e) { } if (n > 2) return; var bar = $('bar'), stop = function () { B.classList.remove('teach'); }; var wait = setInterval(function () { if (!window.__ready) return; clearInterval(wait); requestAnimationFrame(function () { requestAnimationFrame(function () { B.classList.add('teach'); setTimeout(stop, 10000); }); }); }, 500); on(bar, 'click', stop, true); }
  var held = 0; on(document, 'pointerdown', function (e) { held = e.pointerType !== 'mouse' && e.target.closest && e.target.closest('.tile') ? Date.now() : 0; }, true);
  on(document, 'click', function (e) { if (held && Date.now() - held > 550 && e.target.closest('.tile')) { e.preventDefault(); e.stopImmediatePropagation(); } held = 0; }, true); on(document, 'contextmenu', function (e) { if (e.target.closest && e.target.closest('.tile')) e.preventDefault(); });

  // ---- keyboard and remote: OK goes to the tiles, the arrows walk along them, Back or Esc returns to the city ----
  var last = null, seen = function (e) { return e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; }, get = function (q) { return [].slice.call(document.querySelectorAll(q)).filter(seen); };
  on(window, 'keydown', function (e) {
    var a = document.activeElement, k = e.key; if (info.classList.contains('open')) { if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack') { help(false); e.stopImmediatePropagation(); e.preventDefault(); } else if (k !== 'Tab' && k !== 'Enter' && k !== ' ') e.stopImmediatePropagation(); return; }
    if (B.classList.contains('cine') || B.classList.contains('photo') || $('panel').style.display === 'flex' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape' && rep.classList.contains('open')) { choose(false); br.focus(); e.stopImmediatePropagation(); return; }
    var inUi = a && a.closest && a.closest('#top, #corner, #bar, #bhome, #load, #tl'); if (!inUi) { if (k === 'Enter' && (!a || a === B)) { e.preventDefault(); (last && seen(last) ? last : br).focus(); } return; }
    last = a; if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack') { a.blur(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 'up', ArrowDown: 'down' }[k]; if (!d) return; e.stopImmediatePropagation(); e.preventDefault();
    var menu = get('#repmenu button'), high = get('#sets button, #hud, #corner .tile'), low = get('#bar > button, #breplay, #bhome'), inMenu = menu.indexOf(a) >= 0, row = inMenu ? menu : high.indexOf(a) >= 0 ? high : low, to;
    if (d === 'up') to = inMenu || row === high ? null : a === br && menu.length ? menu[0] : high[0]; else if (d === 'down') to = inMenu ? br : row === high ? low[0] : null; else to = row[row.indexOf(a) + d]; if (to) { to.focus(); last = to; }
  }, true);

  // small pieces for the panels the modules build
  window.ui = { icon: window.icon, close: function (f, label) { var b = document.createElement('button'); b.className = 'x'; b.type = 'button'; b.setAttribute('aria-label', label || 'Close'); b.appendChild(window.icon('close')); b.onclick = f; return b; } };
  status();
})();

// Runs before everything else: fills in what older browsers (TVs above all) lack, and says so on screen when the city cannot start.
(function () {
  var def = function (o, k, f) { if (o && !o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); };
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  def(window, 'structuredClone', function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); });      // only plain data is copied here
  var at = function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }; def(Array.prototype, 'at', at); def(String.prototype, 'at', at);
  var round = function (x, y, w, h, r) {
    r = Array.isArray(r) ? r : [r || 0]; var m = Math.min(Math.abs(w), Math.abs(h)) / 2, q = [r[0], r.length > 1 ? r[1] : r[0], r.length > 2 ? r[2] : r[0], r.length > 3 ? r[3] : r.length > 1 ? r[1] : r[0]].map(function (v) { return Math.min(+v || 0, m); });
    this.moveTo(x + q[0], y); this.lineTo(x + w - q[1], y); this.arcTo(x + w, y, x + w, y + q[1], q[1]); this.lineTo(x + w, y + h - q[2]); this.arcTo(x + w, y + h, x + w - q[2], y + h, q[2]);
    this.lineTo(x + q[3], y + h); this.arcTo(x, y + h, x, y + h - q[3], q[3]); this.lineTo(x, y + q[0]); this.arcTo(x, y, x + q[0], y, q[0]); this.closePath();
  };
  def(CanvasRenderingContext2D.prototype, 'roundRect', round); if (window.Path2D) def(Path2D.prototype, 'roundRect', round);
  var last = '', tell = function () {
    var s = document.getElementById('stat'); if (!s || !/^(loading|building the city)$/.test(s.textContent)) return;
    var v = (navigator.userAgent.match(/(Chrome|Firefox|Version)\/[\d]+/) || ['unknown browser'])[0].replace('/', ' ');
    s.textContent = last ? 'This browser (' + v + ') cannot show the city: ' + last.slice(0, 140) : 'Still loading. Slow connection, or this browser (' + v + ') is too old.';
  };
  addEventListener('error', function (e) { if (e.message) { last = e.message; setTimeout(tell, 4000); } }); addEventListener('unhandledrejection', function (e) { last = String(e.reason && e.reason.message || e.reason); setTimeout(tell, 4000); });
  window.__fail = function (e) { last = String(e && e.message || e); tell(); };
  setTimeout(tell, 60000);
  // when the city does not start, send what this device is and what went wrong, so the problem can be fixed without seeing the screen
  var t0 = Date.now(), sent = 0, ready = function () { return !!window.__ready && !/^(loading|building the city)/.test((document.getElementById('stat') || {}).textContent || ''); };
  var report = function (why) {
    if (sent > 4) return; sent++; var c = document.createElement('canvas'), gl2 = false, gl1 = false; try { gl2 = !!c.getContext('webgl2'); gl1 = gl2 || !!c.getContext('webgl'); } catch (e) { }
    var b = JSON.stringify({ why: why, lite: !!window.__lite, err: last.slice(0, 300), ua: navigator.userAgent.slice(0, 200), w: innerWidth, h: innerHeight, dpr: devicePixelRatio, gl2: gl2, gl1: gl1, maps: !!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap')), ready: !!window.__ready, stat: ((document.getElementById('stat') || {}).textContent || '').slice(0, 120), towers: document.querySelectorAll('body>canvas').length, t: Math.round((Date.now() - t0) / 1000) });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon('./api/report', new Blob([b], { type: 'application/json' })))) { var x = new XMLHttpRequest(); x.open('POST', './api/report'); x.setRequestHeader('content-type', 'application/json'); x.send(b); } } catch (e) { }
  };
  addEventListener('error', function (e) { setTimeout(function () { if (!ready()) report('error'); }, 1500); }, true); addEventListener('unhandledrejection', function () { setTimeout(function () { if (!ready()) report('rejection'); }, 1500); });
  report('start'); setTimeout(function () { if (!ready()) report('20s'); }, 20000); setTimeout(function () { if (!ready()) report('75s'); }, 75000);
})();

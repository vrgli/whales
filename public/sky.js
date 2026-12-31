// Time of day and weather. The light follows the viewer's own clock; the weather follows the total crypto market cap over 24 hours.
import * as THREE from 'three';
import { createDome } from './soft.js';

// every standard material in the city can be snowed on, brightened by daylight and have its window light dimmed
export const U = { snow: { value: 0 }, day: { value: 0 }, glow: { value: 1 }, none: { value: 0 } };
THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (s) {
  s.uniforms.uSnow = this.userData.noSnow ? U.none : U.snow; s.uniforms.uDay = U.day; s.uniforms.uGlow = U.glow;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow, uDay, uGlow;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uGlow;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ndiffuseColor.rgb = diffuseColor.rgb * (1.0 + uDay * .3) + uDay * vec3(.02);\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(1.42, 1.22, .84), uDay * .7);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7, .76, .92), uSnow * smoothstep(.5, .85, inverseTransformDirection(normal, viewMatrix).y));');
};

const KEY = {
  night: { sky: '#3a4f98', top: '#1c2a78', hemi: '#a9aede', ground: '#5c4c70', hi: 1.12, sun: '#ffeedd', si: 2.5, glow: 1, day: 0, water: '#1c3890' },
  dawn: { sky: '#d3a0a0', top: '#5a68b4', hemi: '#ead6d8', ground: '#6e6278', hi: 1.15, sun: '#ffc79a', si: 2.9, glow: 0.8, day: 0.35, water: '#5a5a9c' },
  day: { sky: '#a9d2f2', top: '#4a90dc', hemi: '#dcecff', ground: '#8a8294', hi: 1.15, sun: '#fff0d2', si: 3.3, glow: 0.35, day: 1, water: '#2f86b8' },
  dusk: { sky: '#b98590', top: '#434696', hemi: '#d8c6cc', ground: '#5e506c', hi: 1.1, sun: '#ffa676', si: 2.8, glow: 0.92, day: 0.25, water: '#3a4c98' } };
const CLOCK = [[0, 'night'], [5.2, 'night'], [6.6, 'dawn'], [8.5, 'day'], [16.6, 'day'], [18.3, 'dusk'], [19.8, 'night'], [24, 'night']];
export const WEATHER = {
  clear: { label: 'clear sky', fog: 0.85, dim: 1.05, rain: 0, clouds: 0 }, fair: { label: 'fair', fog: 1, dim: 1, rain: 0, clouds: 4 }, mist: { label: 'mist', fog: 1.18, dim: 0.96, rain: 0, clouds: 11 },
  rain: { label: 'rain', fog: 1.15, dim: 0.86, rain: 0.6, clouds: 13 }, storm: { label: 'storm', fog: 1.22, dim: 0.74, rain: 1, clouds: 16 } };
export const weatherFor = c => c >= 2 ? 'clear' : c >= 0 ? 'fair' : c > -2 ? 'mist' : c > -5 ? 'rain' : 'storm';
// the drama: how the market feels, from -1 (crash) to 1 (rally), pulls light, sky, air and sea towards one of two pictures.
// bad: a blood-red sky over cold, pale streets, like the last act of a revenge film; good: golden light under a wide blue or violet sky
const DRAMA = { bad: { sky: ['#7c1a30', '#d8604a'], top: ['#170819', '#5e2040'], hemi: ['#8c9cec', '#b8c6f4'], ground: ['#6a1c34', '#8c3444'], sun: ['#ff6e52', '#ff9470'], water: ['#5c0a1e', '#8c2030'] },
  good: { sky: ['#7c4cb4', '#a6dcff'], top: ['#2438b0', '#2c98f0'], hemi: ['#cbc2ff', '#fff2d8'], ground: ['#94606c', '#b8945c'], sun: ['#ffc464', '#ffd464'], water: ['#1f5cc0', '#1ea6c8'] } };
// winter for the viewer: December to February in the north, June to August in the south
const SOUTH = /^(Australia|Antarctica)\/|Auckland|Sao_Paulo|Buenos_Aires|Santiago|Montevideo|Asuncion|Johannesburg|Harare|Maputo|Windhoek|Lima|La_Paz/;
let south; export function isWinter(d = new Date()) { const m = d.getMonth(), s = south ??= SOUTH.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); return s ? m >= 5 && m <= 7 : m === 11 || m <= 1; }

// one cloud of particles around the camera target; kind: 0 snow, 1 rain, 2 heart, 3 petal, 4 confetti, 5 rising ember
export function particles(n, box) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), r = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) a[i] = Math.random(); for (let i = 0; i < n * 2; i++) r[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(r, 2));
  const u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...box) }, kind: { value: 0 }, vy: { value: 3 }, size: { value: 1 }, amt: { value: 0 }, c1: { value: new THREE.Color('#fff') }, c2: { value: new THREE.Color('#fff') }, px: { value: 1000 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 rnd; uniform float t, vy, size, amt, kind, px; uniform vec3 c, box; varying vec2 r; varying float vis;
      void main(){ r = rnd; vec3 p = position * box; p.y -= t * vy * (.7 + .6 * rnd.x); float k = kind == 1.0 ? .15 : 1.0; p.x += sin(t * .9 + rnd.y * 40.0) * k + (kind == 1.0 ? t * -2.0 : 0.0); p.z += cos(t * .7 + rnd.x * 40.0) * k;
        vec3 o = c - box * .5; p = mod(p - o, box) + o; vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; vis = step(rnd.y, amt); gl_PointSize = vis * size * (.6 + .8 * rnd.x) * px * projectionMatrix[1][1] * .5 / -q.z; }`,
    fragmentShader: `uniform float kind, t; uniform vec3 c1, c2; varying vec2 r; varying float vis;
      void main(){ if (vis < .5) discard; vec2 p = gl_PointCoord * 2.0 - 1.0; float a; vec3 c = mix(c1, c2, step(.5, fract(r.x * 7.3)));
        if (kind == 0.0) a = smoothstep(1.0, .2, length(p)) * .85;
        else if (kind == 1.0) a = smoothstep(.07, .0, abs(p.x + p.y * .06)) * .5;
        else if (kind == 5.0) a = smoothstep(1.0, .0, length(p));
        else { float s = sin(t * 1.5 + r.y * 30.0), k = cos(t * 1.1 + r.x * 30.0); p = mat2(k, -s, s, k) / max(.2, sqrt(k * k + s * s)) * p * 1.35;
          if (kind == 2.0) { p.y = -p.y; p = gl_PointCoord * 2.4 - 1.2; p.y = -p.y + .1; float q = p.x * p.x + p.y * p.y - .55; a = step(q * q * q - p.x * p.x * p.y * p.y * p.y, 0.0) * .9; }
          else if (kind == 3.0) a = step(length(p * vec2(1.0, 1.9)), .95) * .9; else a = step(abs(p.x), .7) * step(abs(p.y), .4) * .95; }
        if (a < .02) discard; gl_FragColor = vec4(c, a); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5; return { pts, u };
}

const UP = new THREE.Vector3(0, 1, 0);
export function createSky(app) {
  const { scene, Q, hemi, moon, bloom } = app, rain = particles(3200, [110, 46, 90]); scene.add(rain.pts); const petals = particles(800, [70, 34, 56]); scene.add(petals.pts); const cl1 = v => Math.min(1, Math.max(0, v)), ask = Q.has('mood') ? Math.min(1, Math.max(-1, +Q.get('mood') || 0)) : null; let dip = 0, nextDip = 5;
  const dome = createDome(scene, app.lite), now = { sky: new THREE.Color(KEY.night.sky), top: new THREE.Color(KEY.night.top), hemi: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), water: new THREE.Color(), hi: 1.5, si: 1.1, glow: 1, day: 0, heat: 0, fog: 1, dim: 1, rain: 0, snow: 0 }, tgt = { sky: new THREE.Color(), top: new THREE.Color(), hemi: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), water: new THREE.Color() }, tmp = new THREE.Color(), petalC = new THREE.Color();
  let weather = 'fair', flash = 0, next = 3, clouds = [], first = true, phase = 0; const mapped = Q.get('weather'), hourQ = Q.has('hour') ? +Q.get('hour') : null;
  const sky = { now, heat: ask ?? 0, get weather() { return weather; }, force: null, snap: 0, sun: 0, get snowing() { return sky.force ? sky.force === 'snow' : isWinter() || mapped === 'snow'; }, hour: null, flakes: false,
    setMarket(ch) { sky.last = ch; sky.heat = ask ?? Math.min(1, Math.max(-1, ch / 5)); const mapped = sky.force || Q.get('weather'); weather = WEATHER[mapped] ? mapped : mapped === 'snow' ? 'rain' : weatherFor(ask === null ? ch : ask * 5); },
    label() { const w = weather; return sky.snowing && w === 'rain' ? 'snow' : sky.snowing && w === 'storm' ? 'blizzard' : WEATHER[w].label; },
    // cloud banks hang over the peak and the ends of the harbour, never in front of the towers
    build(L, world) { clouds = []; for (let i = 0; i < 16; i++) { const m = new THREE.SpriteMaterial({ map: app.CLOUD, color: '#8088b8', transparent: true, opacity: 0, depthWrite: false, fog: false }), s = new THREE.Sprite(m); const side = i % 2 ? 1 : -1, back = i % 4 < 2;
      s.userData = { x: back ? (i / 16 - 0.5) * 150 : side * (L.W / 2 + 26 + i * 1.6), y: back ? 21 + (i % 3) * 4 : 9 + i % 5, z: back ? -L.V[L.K] - 16 - (i % 5) * 5 : -L.D * 0.4 + (i % 5) * 7, v: 0.3 + (i % 3) * 0.15, i }; s.scale.set((26 + (i % 4) * 7) * (i % 3 ? 1 : -1), 13 + (i % 4) * 3, 1); world.add(s); clouds.push(s); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 14), 3)); sky.bolt = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(4, 4, 5), fog: false })); sky.bolt.frustumCulled = false; sky.bolt.visible = false; world.add(sky.bolt); },
    update(t, dt, mood, still) {
      const h = sky.hour ?? hourQ ?? (() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; })(); let i = 0; while (i < CLOCK.length - 2 && CLOCK[i + 1][0] <= h) i++;
      const A = KEY[CLOCK[i][1]], B = KEY[CLOCK[i + 1][1]], k = Math.min(1, Math.max(0, (h - CLOCK[i][0]) / (CLOCK[i + 1][0] - CLOCK[i][0]))), W = WEATHER[weather], sn = sky.snap, e = first || sn ? 1 : 1 - Math.pow(sky.hour === null ? 0.35 : 0.02, dt); first = false;
      for (const c of ['sky', 'top', 'hemi', 'ground', 'sun', 'water']) { tgt[c].set(A[c]).lerp(tmp.set(B[c]), k); }
      const day = A.day + (B.day - A.day) * k; if (day < 0.05) tgt.sky.copy(mood); if (W.rain) { tgt.sky.lerp(tmp.set(day > 0.4 ? '#8d9cb8' : '#46569c'), 0.5); tgt.top.lerp(tmp.set(day > 0.4 ? '#6f80a4' : '#2c3a80'), 0.6); } else if (weather === 'mist') tgt.sky.lerp(tmp.set(day > 0.4 ? '#b9c8dc' : '#6680de'), 0.5);
      now.heat += (sky.heat - now.heat) * e; const H = now.heat, bad = cl1((-H - 0.12) / 0.6), good = cl1((H - 0.12) / 0.6), D = H < 0 ? DRAMA.bad : DRAMA.good, amt = Math.max(bad, good);
      if (amt) for (const c in D) tgt[c].lerp(tmp.set(D[c][0]).lerp(petalC.set(D[c][1]), day), amt * (c === 'sky' || c === 'top' ? 0.88 : 0.75));
      for (const c of ['sky', 'top', 'hemi', 'ground', 'sun', 'water']) now[c].lerp(tgt[c], e);
      const go = (n, v) => { now[n] += (v - now[n]) * e; }; for (const n of ['hi', 'si', 'glow', 'day']) go(n, A[n] + (B[n] - A[n]) * k); go('fog', W.fog); go('dim', W.dim); const snow = sky.snowing; go('rain', W.rain); go('snow', Math.max(snow && W.rain ? 0.35 + W.rain * 0.5 : 0, sky.flakes ? 0.5 : 0));
      if (weather === 'storm') { next -= dt; if (next < 0) { flash = 1; next = 2.5 + Math.random() * 6; const p = sky.bolt.geometry.attributes.position, x0 = (Math.random() - 0.5) * 90, z0 = Math.random() < 0.5 ? 30 : -62; let x = x0; for (let j = 0; j < 14; j++) { p.setXYZ(j, x, 46 - j * 3.4, z0); x += (Math.random() - 0.5) * 5; } p.needsUpdate = true; app.audio?.thunder(); } } flash *= Math.pow(0.01, dt); sky.bolt && (sky.bolt.visible = flash > 0.35 || sn === 2);
      scene.background.copy(now.sky); scene.fog.color.copy(now.sky); scene.fog.density = app.fogBase() * now.fog * (1 - now.day * 0.55) * (1 + 0.3 * bad); if (app.photo && app.photo.on) { const c = app.camera, up = Math.abs(c.matrixWorld.elements[9]), cl = v => Math.min(1, Math.max(0, v)); scene.fog.density = Math.max(scene.fog.density, 0.0034 * cl((c.position.y - 8) / 22) * cl((0.92 - up) / 0.3) * Math.min(1, 100 / app.fit().dist)); }      // looking out from high up, a little haze softens the far distance; looking straight down stays clear
      hemi.color.copy(now.hemi); hemi.groundColor.copy(now.ground); hemi.intensity = now.hi * now.dim * (1 - 0.2 * bad + 0.05 * good) * (app.lite ? 1.2 : 1) + flash * 5; moon.color.copy(now.sun); moon.intensity = now.si * now.dim * (W.rain ? 0.6 + 0.65 * bad : 1) * (1 + 0.2 * good); const a = (h - 6) / 12 * Math.PI, up = day > 0.02; { const c = Math.cos(a); moon.position.set(up ? (c < 0 ? -1 : 1) * Math.max(26, Math.abs(c) * 50) : -34, up ? 26 + Math.abs(Math.sin(a)) * 26 : 46, 20); }      // always from the side, so every building throws a shadow you can see
      if (sky.sun) moon.position.applyAxisAngle(UP, sky.sun);
      U.snow.value = now.snow; U.day.value = now.day; if (bad > 0.95 && !still) { nextDip -= dt; if (nextDip < 0) { dip = 0.7; nextDip = 7 + Math.random() * 9; } dip -= dt; } else dip = 0; U.glow.value = now.glow * (dip > 0 && Math.sin(dip * 47) > -0.2 ? 0.25 : 1);      // in a crash the lights of the city falter now and then
      if (app.grade) app.grade.value = good - bad; bloom.strength = 0.34 - now.day * 0.24; bloom.threshold = 0.78 + now.day * 0.6;
      { const d = dome.u; d.low.value.copy(now.sky).multiplyScalar(1.22); d.high.value.copy(now.top); d.day.value = now.day; d.heat.value = good - bad; d.t.value = t; d.stars.value = Math.max(0, 1 - now.day * 3) * (W.rain ? 0.25 : weather === 'mist' ? 0.75 : 1); d.cloud.value = { clear: 0.35, fair: 0.7, mist: 0.8 }[weather] ?? 1; }
      const u = rain.u; u.t.value = phase += still ? 0 : dt; u.c.value.copy(app.focus()); u.kind.value = snow ? 0 : 1; u.vy.value = snow ? 3.4 + 2.2 * bad : 30; u.size.value = snow ? 0.3 : 1.5; u.amt.value = now.rain; u.px.value = app.canvasH(); u.c1.value.set(snow ? '#ffffff' : '#9fc4ff'); u.c2.value.set(snow ? '#cfe0ff' : '#c8dcff'); rain.pts.visible = now.rain > 0.02 || sn === 2;
      { const p = petals.u, party = good > 0.95; petals.pts.visible = amt > 0.15; p.t.value = phase; p.c.value.copy(app.focus()); p.px.value = app.canvasH(); p.kind.value = party ? 4 : 3; p.vy.value = party ? 2.6 : 1.9; p.size.value = party ? 0.46 : 0.5; p.amt.value = bad ? 0.8 * bad : party ? 1 : 0.5 * good; p.c1.value.set(bad ? '#d3122c' : party ? '#ffd23a' : '#ffb3cf'); p.c2.value.set(bad ? '#8c0a22' : party ? '#34e08a' : '#ffe08a'); }      // red petals in the snow, blossom on a good day, confetti in a rally
      for (const s of clouds) { const q = s.userData; s.position.set(q.x + Math.sin(t * 0.03 * q.v * 3 + q.i) * 9, q.y, q.z); s.material.color.copy(now.sky).lerp(tmp.set(day > 0.4 ? '#ffffff' : '#aab6f0'), W.rain ? 0.3 : 0.5); s.material.opacity += ((q.i < W.clouds ? (weather === 'fair' ? 0.5 : 0.7) : 0) - s.material.opacity) * (sn ? 1 : Math.min(1, dt * 0.8)); s.visible = s.material.opacity > 0.02 || sn === 2; } sky.snap = 0;
    } };
  return sky;
}

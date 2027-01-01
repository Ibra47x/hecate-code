import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { codec, symCodec, namedStack } from '../core/hecate-core.js';
import { build, seedStack } from '../core/encoder.js';
import { renderSVG } from '../core/render.js';
import { decodeGray } from '../core/decoder.js';
import { createCameraController } from './camera.mjs';
import { PALETTES } from '../core/palettes.js';
import { layout, lozenges, lensPoly, SHELL, S, SQ3 } from '../core/geometry.js';
const $ = (s) => document.querySelector(s), n = 7;
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600); };
const rnd = (max) => { let v = 0n; for (let i = 0; i < 12; i++) v = (v << 16n) | BigInt(Math.floor(Math.random() * 65536)); return v % max; };

// ------------------------------------------------------------------ 3D: the cube stack, alive
const stage = $('#stage'), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; stage.appendChild(renderer.domElement);
const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
function fitOrtho() { const a = innerWidth / innerHeight, E = (n + 3.3) / 1.2247449, hh = a >= 1 ? E : E / a; ortho.left = -hh * a; ortho.right = hh * a; ortho.top = hh; ortho.bottom = -hh; ortho.updateProjectionMatrix(); }
const world = new THREE.Group(); scene.add(world);
const key = new THREE.DirectionalLight(0xffe8c0, 2.2); key.position.set(6, 12, 7); scene.add(key); scene.add(new THREE.HemisphereLight(0xb7a6ff, 0x1a1030, 0.9));
const cubes = [], geo = new THREE.BoxGeometry(0.9, 0.9, 0.9), edgeGeo = new THREE.EdgesGeometry(geo);
// the three face shades are the SAME three the printed code uses (z top, x, y): the 3D pile and the flat code are one object
const faceMat = (hex) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 250, iridescenceThicknessMaximum: 800, transparent: true, opacity: 0.8, envMapIntensity: 0.9 });
const mTop = faceMat(0xcdb4ff), mX = faceMat(0x7fc8ff), mY = faceMat(0xff93c4), mEdge = new THREE.LineBasicMaterial({ color: 0xf2d58f, transparent: true, opacity: 0.8 });
const mats = [mX, mX, mTop, mTop, mY, mY];
// ---- symbols: every visible face of the pile shows its lens glyph (the three shell rings that hold the data). Glyphs are children of the cubes, so they move with them.
const E = 0.006, corner = { z: (a, b) => [(a - .5) * .9, .45 + E, (b - .5) * .9], x: (a, b) => [.45 + E, (b - .5) * .9, (a - .5) * .9], y: (a, b) => [(a - .5) * .9, (b - .5) * .9, .45 + E] }, nrm = { z: [0, 1, 0], x: [1, 0, 0], y: [0, 0, 1] }, decGeo = {};
for (const t of ['z', 'x', 'y']) {
  const cs = [[0, 0], [1, 0], [1, 1], [0, 1]], pos = cs.flatMap(([a, b]) => corner[t](a, b)), uv = cs.flat(), v = (k) => pos.slice(k * 3, k * 3 + 3);
  const e1 = v(1).map((x, q) => x - v(0)[q]), e2 = v(2).map((x, q) => x - v(0)[q]), cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(cr[0] * nrm[t][0] + cr[1] * nrm[t][1] + cr[2] * nrm[t][2] < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); decGeo[t] = g;
}
const blank = new THREE.MeshBasicMaterial({ visible: false }), glyphCache = new Map(), glyphMats = [], MV = { z: [0.5, SQ3 / 2], x: [1, 0], y: [-0.5, SQ3 / 2] };
let glyphOp = 0, glyphTarget = 0, symbolsOn = true;
const toFace = (t, p) => { const dv = p[1] / (SQ3 / 2), du = p[0] + dv / 2; return t === 'z' ? [0.5 + du, 0.5 + dv] : t === 'x' ? [0.5 + dv - du, 0.5 - du] : [0.5 + du - dv, 0.5 - dv]; };   // print plane -> the square face it is the picture of
function glyphMat(t, lv, scan) {                       // lv: three digits, the ring levels (0 = ring absent)
  const key = (scan ? 'S' : 'F') + t + lv; if (glyphCache.has(key)) return glyphCache.get(key);
  const Z = 192, c = document.createElement('canvas'); c.width = c.height = Z; const g = c.getContext('2d');
  const path = (pts) => { pts.forEach((p, i) => { const f = toFace(t, p), x = f[0] * Z, y = (1 - f[1]) * Z; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  g.lineJoin = 'round';
  if (!scan) { g.strokeStyle = 'rgba(242,213,143,.5)'; g.lineWidth = 2; g.beginPath(); path(lensPoly([0, 0], MV[t], SHELL, 48)); g.stroke(); }      // the empty slot
  for (let j = 0; j < S; j++) if (lv[j] !== '0') { g.beginPath(); path(lensPoly([0, 0], MV[t], SHELL * (j + 1) / S, 48)); if (j) path(lensPoly([0, 0], MV[t], SHELL * j / S, 48));
    g.fillStyle = scan ? PALETTES.pearl.tone[t][lv[j]] : 'rgba(18,10,52,.93)'; g.fill('evenodd'); if (!scan) { g.strokeStyle = 'rgba(242,213,143,.95)'; g.lineWidth = 2.4; g.stroke(); } }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: scan ? 1 : glyphOp, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  if (!scan) glyphMats.push(m); glyphCache.set(key, m); return m;
}
const decalsFor = (m) => { const o = {}; for (const t of ['z', 'x', 'y']) { const d = new THREE.Mesh(decGeo[t], blank); d.visible = false; m.add(d); o[t] = d; } return o; };
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
  const m = new THREE.Mesh(geo, mats); m.add(new THREE.LineSegments(edgeGeo, mEdge)); m.dec = decalsFor(m);
  m.position.set(i - (n - 1) / 2, k - (n - 1) / 2, j - (n - 1) / 2); m.userData = { i, j, k, s: 0, t: 0, delay: 0 }; m.scale.setScalar(0.0001); m.visible = false; world.add(m); cubes.push(m);
}
const walls = new Map(), wallList = [], cpos = (i, j, k) => [i - (n - 1) / 2, k - (n - 1) / 2, j - (n - 1) / 2];   // the three back walls of the box: their tiles are part of the picture too
{ const addWall = (key, t, i, j, k) => { const d = new THREE.Mesh(decGeo[t], blank); d.position.set(...cpos(i, j, k)); d.visible = false; d.userData = { s: 0, t: 0 }; world.add(d); walls.set(key, d); wallList.push(d); };
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { addWall('z' + a + ',' + b, 'z', a, b, -1); addWall('x' + a + ',' + b, 'x', -1, a, b); addWall('y' + a + ',' + b, 'y', a, -1, b); }
  const wallMatFancyRef = {}; const wm = new THREE.MeshBasicMaterial({ color: 0xcdb4ff, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }), pg = new THREE.PlaneGeometry(n, n), pe = new THREE.EdgesGeometry(pg);
  const wallPanes = []; [[[-n / 2, 0, 0], [0, Math.PI / 2, 0], 'x'], [[0, -n / 2, 0], [-Math.PI / 2, 0, 0], 'z'], [[0, 0, -n / 2], [0, 0, 0], 'y']].forEach(([p, r, kind]) => { const w = new THREE.Mesh(pg, wm); w.userData.kind = kind; w.userData.p0 = p; wallPanes.push(w); window.__wallPanes = wallPanes; window.__wm = wm; w.position.set(...p); w.rotation.set(...r); w.add(new THREE.LineSegments(pe, mEdge)); world.add(w); }); }
const ring = new THREE.Group(); scene.add(ring);                       // flower-of-life floor: the lattice the lozenges live on
{ const g = new THREE.TorusGeometry(1, 0.012, 8, 128);
  const R = 1.0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const x = (a - 0.5 * b) * R * 1.6, z = b * Math.sqrt(3) / 2 * R * 1.6; if (Math.hypot(x, z) > 9.2) continue; const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd9b66a, transparent: true, opacity: 0.3 })); c.userData.r = Math.hypot(x, z); c.rotation.x = Math.PI / 2; c.position.set(x, -n / 2 - 0.7, z); c.scale.setScalar(R * 1.6); ring.add(c); } }
// stardust: slow drifting motes in the three face colours, a sacred-geometry halo of 6 + 1 gold rings behind the pile
const MOTES = 420, mg = new THREE.BufferGeometry(), mp = new Float32Array(MOTES * 3), mc = new Float32Array(MOTES * 3), seed = new Float32Array(MOTES);
const cols = [new THREE.Color(0xcdb4ff), new THREE.Color(0x7fc8ff), new THREE.Color(0xff93c4), new THREE.Color(0xf2d58f)];
for (let i = 0; i < MOTES; i++) { const r = 6 + Math.random() * 9, a = Math.random() * 6.283, y = (Math.random() - 0.5) * 14; mp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); const c = cols[i % 4]; mc.set([c.r, c.g, c.b], i * 3); seed[i] = Math.random() * 6.283; }
mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('color', new THREE.BufferAttribute(mc, 3));
const spr = document.createElement('canvas'); spr.width = spr.height = 64; { const x = spr.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(spr), size: 0.3, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);
const halo = new THREE.Group(); scene.add(halo);
{ const hm = new THREE.MeshBasicMaterial({ color: 0xd9b66a, transparent: true, opacity: 0.16, side: THREE.DoubleSide }), hg = new THREE.RingGeometry(6.6, 6.64, 160);
  [[0, 0]].concat(Array.from({ length: 6 }, (_, k) => [Math.cos(k * Math.PI / 3) * 6.6, Math.sin(k * Math.PI / 3) * 6.6])).forEach(([x, y]) => { const r = new THREE.Mesh(hg, hm); r.position.set(x * 0.55, y * 0.55, -9); halo.add(r); }); }
let pulse = 0;
const ANIM = Object.assign({ T: 1.4, hold: 2.2, style: 'ripple', order: 'seq', loop: true }, JSON.parse(localStorage.getItem('hecate-tour') || '{}'));
const styleKey = {
  ripple: (i, j, k) => 0.7 * (Math.abs(i - 3) + Math.abs(j - 3)) / 6 + 0.3 * k / 6,
  wave: (i, j) => (i + j) / 12,
  rise: (i, j, k) => k / 6,
  fall: (i, j, k) => 1 - k / 6,
  spiral: (i, j) => 0.8 * ((Math.atan2(j - 3, i - 3) + Math.PI) / (2 * Math.PI)) + 0.2 * Math.hypot(i - 3, j - 3) / 4.3,
  scatter: () => Math.random(),
};
let dissT = 0;
function setStack(h, instant = false, o = null) { pulse = 1;                       // morph the pile into a new configuration
  clearTimeout(dissT); o = o || { style: 'ripple', T: 1.4 };
  if (!instant && o.style === 'dissolve') {                                        // two phases: everything away, then rebuild
    setStack(h.map((r) => r.map(() => 0)), false, { style: 'scatter', T: o.T * 0.45 });
    dissT = setTimeout(() => setStack(h, false, { style: 'ripple', T: o.T * 0.55 }), o.T * 450); return;
  }
  const t0 = performance.now() / 1000, key = styleKey[o.style] || styleKey.ripple, spread = 0.55 * o.T, rate = 5.3 * 1.4 / o.T;
  for (const m of cubes) { const u = m.userData, { i, j, k } = u; u.t = k < h[i][j] ? 1 : 0; u.rate = rate; u.delay = instant ? 0 : t0 + key(i, j, k) * spread + Math.random() * 0.04 * o.T; if (instant) { u.s = u.t; m.scale.setScalar(Math.max(u.s, 0.0001)); m.visible = u.s > 0.01; } }
}
let activeDecals = [], activeWalls = [], symTimer = 0;
function placeSymbols(h, levels) {                      // levels: one [r0,r1,r2] per lens in layout order (as code.levels)
  for (const d of activeDecals) d.visible = false; for (const w of activeWalls) w.userData.t = 0; activeDecals = []; activeWalls = [];
  const lay = layout(h), idx = new Map(lay.map((L, d) => [JSON.stringify(L.pts), d])), Ls = lozenges(h); let q = 0;
  const put = (mesh, t, L, wall) => { const lv = levels[idx.get(JSON.stringify(L.pts))] || [0, 0, 0]; mesh.material = glyphMat(t, lv.join(''), !!sr); if (wall) { mesh.userData.t = 1; activeWalls.push(mesh); } else { mesh.visible = true; activeDecals.push(mesh); } };
  const cube = (i, j, k) => cubes[(i * n + j) * n + k];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const z = h[i][j]; put(z > 0 ? cube(i, j, z - 1).dec.z : walls.get('z' + i + ',' + j), 'z', Ls[q++], z === 0); }
  for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { let a = 0; for (let i = 0; i < n; i++) if (h[i][j] > k) a++; put(a > 0 ? cube(a - 1, j, k).dec.x : walls.get('x' + j + ',' + k), 'x', Ls[q++], a === 0); }
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { let b = 0; for (let j = 0; j < n; j++) if (h[i][j] > k) b++; put(b > 0 ? cube(i, b - 1, k).dec.y : walls.get('y' + i + ',' + k), 'y', Ls[q++], b === 0); }
}
function showSymbols(delay = 1300) { clearTimeout(symTimer); glyphTarget = 0; symTimer = setTimeout(() => { glyphTarget = 1; }, delay); }
let iso = false, userDrag = false, ang = 0.6, tilt = 0.5, tgtDist = 22, lift = 0.2, scanIdle = false, spinOn = false, cubeK = 1, activeCam = camera, sr = null; const SCAN_LOOK = 'gloss', UPV = new THREE.Vector3(0, 0.8660254, -0.8660254).normalize(), RIGHTV = new THREE.Vector3(1, -0.5, -0.5).normalize(); const liftVal = () => (document.body.classList.contains('nopanel') ? 0 : lift);
function frame(now) {
  requestAnimationFrame(frame); const t = now / 1000, dtf = Math.min(0.05, (now - (frame.last || now)) / 1000); frame.last = now;
  glyphOp += (glyphTarget * (symbolsOn || sr ? 1 : 0) - glyphOp) * 0.07; for (const gm of glyphMats) gm.opacity = glyphOp;
  for (const w of wallList) { const u = w.userData; u.s += (u.t - u.s) * 0.1; w.scale.setScalar(Math.max(u.s, 0.0001)); w.visible = u.s > 0.01; }
  for (const m of cubes) { const u = m.userData; if (t >= u.delay) u.s += (u.t - u.s) * (1 - Math.exp(-dtf * (u.rate || 5.3))); const s = Math.max(u.s, 0.0001); m.scale.setScalar(s * cubeK); m.rotation.y = (1 - s) * 2.2 * (u.t ? 1 : -1); m.visible = u.s > 0.01; }
  if (!userDrag && spinOn) ang += iso ? 0 : 0.0021; if (iso) { ang += (Math.PI / 4 - ang) * 0.06; tilt += (Math.atan(1 / Math.SQRT2) - tilt) * 0.06; }
  camera.position.set(Math.sin(ang) * Math.cos(tilt) * tgtDist, Math.sin(tilt) * tgtDist, Math.cos(ang) * Math.cos(tilt) * tgtDist); camera.lookAt(0, 0, 0);
  ring.rotation.y = t * 0.03; pulse *= 0.985;
  for (const c of ring.children) { const w = Math.sin(c.userData.r * 0.9 - t * 1.4) * 0.5 + 0.5; c.material.opacity = 0.14 + 0.2 * w + 0.5 * pulse * Math.max(0, Math.sin(c.userData.r * 0.7 - t * 6) * 0.5 + 0.5); }
  const pa = mg.attributes.position; for (let i = 0; i < MOTES; i++) { pa.array[i * 3 + 1] += Math.sin(t * 0.3 + seed[i]) * 0.0035; const a = 0.00045 * (1 + pulse * 6), x = pa.array[i * 3], z = pa.array[i * 3 + 2]; pa.array[i * 3] = x * Math.cos(a) - z * Math.sin(a); pa.array[i * 3 + 2] = x * Math.sin(a) + z * Math.cos(a); } pa.needsUpdate = true;
  if (sr && sr.intro) { const I = sr.intro, k0 = Math.min(1, (performance.now() - I.t0) / I.dur), k = k0 * k0 * (3 - 2 * k0), fov1 = 5, d1 = ortho.top / Math.tan(fov1 * Math.PI / 360), fov = 38 + (fov1 - 38) * k, dist = Math.exp(Math.log(I.d0) + (Math.log(d1) - Math.log(I.d0)) * k), A = I.a0 + (Math.PI / 4 - I.a0) * k, T = I.t0a + (Math.atan(1 / Math.SQRT2) - I.t0a) * k;
    camera.fov = fov; camera.near = 1; camera.up.lerpVectors(I.up0, UPV, k).normalize(); camera.position.set(Math.sin(A) * Math.cos(T) * dist, Math.sin(T) * dist, Math.cos(A) * Math.cos(T) * dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    if (k0 >= 1) { sr.intro = null; activeCam = ortho; } }
  if (sr && !sr.intro) { if (!sr.drag) { sr.yaw *= 0.88; sr.pitch *= 0.88; if (Math.abs(sr.yaw) < 1e-4) sr.yaw = 0; if (Math.abs(sr.pitch) < 1e-4) sr.pitch = 0; } ortho.position.set(30, 30, 30).applyAxisAngle(UPV, sr.yaw).applyAxisAngle(RIGHTV, sr.pitch); ortho.lookAt(0, 0, 0); }
  halo.lookAt(camera.position); renderer.render(scene, activeCam);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; tgtDist = Math.max(22, 16 / (w / h) + 4); camera.updateProjectionMatrix(); fitOrtho(); camera.setViewOffset(w, h, innerWidth > 760 && !document.body.classList.contains('nopanel') ? -190 : 0, innerWidth > 760 ? 0 : Math.round(h * liftVal()), w, h); } addEventListener('resize', resize); resize();
let drag = null; renderer.domElement.addEventListener('pointerdown', (e) => { if (sr) { sr.drag = [e.clientX, e.clientY]; renderer.domElement.setPointerCapture(e.pointerId); return; } drag = [e.clientX, e.clientY]; userDrag = true; iso = false; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => { if (sr && sr.drag) { sr.yaw = Math.max(-0.45, Math.min(0.45, sr.yaw - (e.clientX - sr.drag[0]) * 0.004)); sr.pitch = Math.max(-0.45, Math.min(0.45, sr.pitch - (e.clientY - sr.drag[1]) * 0.004)); sr.drag = [e.clientX, e.clientY]; return; } if (!drag) return; ang -= (e.clientX - drag[0]) * 0.006; tilt = Math.max(-1.2, Math.min(1.3, tilt + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', () => { if (sr) sr.drag = null; drag = null; setTimeout(() => { if (!drag) userDrag = false; }, 1800); });
renderer.domElement.addEventListener('wheel', (e) => { tgtDist = Math.max(9, Math.min(70, tgtDist + e.deltaY * 0.01)); }, { passive: true });
const isoView = () => { iso = true; userDrag = true; toast('This is the view the printed code is drawn from'); }; $('#iso').onclick = isoView; $('#iso2').onclick = isoView;
$('#spin').onclick = () => { spinOn = !spinOn; $('#spin').textContent = spinOn ? 'Spin: on' : 'Spin: off'; $('#spin').classList.toggle('off', !spinOn); };
$('#pan').onclick = () => { const on = document.body.classList.toggle('nopanel'); /* resize() below re-centres the model */ $('#pan').textContent = on ? 'Show panel' : 'Hide panel'; resize(); if (on) toast('Drag to turn the cube · pinch or scroll to zoom'); };
$('#c-3d').onclick = () => { if (!document.body.classList.contains('nopanel')) $('#pan').click(); };
async function enter3DScan() {
  if (sr) return; if (!current) make(); if (!current) return;
  const pal = PALETTES.pearl, code = current.code, look = window.__look || SCAN_LOOK;
  const flat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), gloss = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.35 }), lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const mk = look === 'gloss' ? gloss : look === 'lit' ? lam : flat, sx = mk(pal.face.x), sz = mk(pal.face.z), sy = mk(pal.face.y);
  sr = { oldMats: mats, edge: mEdge.opacity, panes: [], look, yaw: 0, pitch: 0, drag: null, keyPos: key.position.clone(), keyInt: key.intensity }; setScanIdle(false); panelCompact(false); setStack(code.h, true);
  if (look !== 'glass') for (const m of cubes) m.material = [sx, sx, sz, sz, sy, sy];
  cubeK = 1 / 0.9; sr.edgeCol = mEdge.color.getHex(); mEdge.color.setHex(0x2a2147); mEdge.opacity = window.__edge ?? 0.4; if (look !== 'flat') { key.position.set(0.55 * 20, 0.75 * 20, 0.2 * 20); key.intensity = window.__key ?? 2.6; }
  for (const w of window.__wallPanes) { w.material = look === 'glass' ? { x: flat(pal.face.x), z: flat(pal.face.z), y: flat(pal.face.y) }[w.userData.kind] : { x: sx, z: sz, y: sy }[w.userData.kind]; const nrm = { x: [1, 0, 0], z: [0, 1, 0], y: [0, 0, 1] }[w.userData.kind]; w.position.set(w.userData.p0[0] - 0.06 * nrm[0], w.userData.p0[1] - 0.06 * nrm[1], w.userData.p0[2] - 0.06 * nrm[2]); sr.panes.push(w); }
  motes.visible = halo.visible = ring.visible = false; stage.style.background = pal.paper;
  const svg = renderSVG(code, 'pearl', { size: 2048, transparent: true, anchorsOnly: true }), img = new Image();
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = svgUrl; }); } finally { URL.revokeObjectURL(svgUrl); }
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = 2048; cvs.getContext('2d').drawImage(img, 0, 0, 2048, 2048);
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const E = n + 3.3, rx = [1, -0.5, -0.5], uy = [0, 0.8660254, -0.8660254], W = (x, y) => [0, 1, 2].map((q) => (x * rx[q] + y * uy[q]) / 1.5), cs = [[-E, -E], [E, -E], [E, E], [-E, E]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cs.flatMap(([x, y]) => W(x, y)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(cs.flatMap(([x, y]) => [(x + E) / (2 * E), (y + E) / (2 * E)]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  sr.overlay = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); sr.overlay.renderOrder = 10; scene.add(sr.overlay);
  ortho.position.set(30, 30, 30); ortho.up.set(0, 0.8660254, -0.8660254); ortho.lookAt(0, 0, 0); ortho.updateMatrixWorld(); fitOrtho();
  if (window.__nointro) activeCam = ortho; else { camera.clearViewOffset(); camera.far = 3000; sr.intro = { t0: performance.now(), dur: 1500, a0: ang, t0a: tilt, d0: camera.position.length(), up0: camera.up.clone() }; }
  placeSymbols(code.h, code.levels); glyphTarget = 1; glyphOp = 1; document.body.classList.add('scanready'); $('#srhint').classList.remove('gone'); setTimeout(() => $('#srhint').classList.add('gone'), 6000);
}
function exit3DScan() {
  if (!sr) return; const o = sr; sr = null; activeCam = camera; cubeK = 1; mEdge.opacity = o.edge; for (const m of cubes) m.material = o.oldMats; key.position.copy(o.keyPos); key.intensity = o.keyInt; mEdge.color.setHex(o.edgeCol); camera.fov = 38; camera.near = 0.1; camera.far = 200; camera.up.set(0, 1, 0); resize();
  for (const w of o.panes) { w.material = window.__wm; w.position.set(...w.userData.p0); } scene.remove(o.overlay); o.overlay.geometry.dispose();
  motes.visible = halo.visible = ring.visible = true; stage.style.background = ''; document.body.classList.remove('scanready');
  placeSymbols(current.code.h, current.code.levels); showSymbols(300);
}
$('#sv3').onclick = enter3DScan; $('#sr-exit').onclick = exit3DScan; addEventListener('keydown', (e) => { if (e.key === 'Escape') exit3DScan(); });
let wake = null;
function openScanView() {
  if (!current) make(); if (!current) return;
  const svg = renderSVG(current.code, 'pearl', { size: 1400 }), paper = (svg.match(/<rect[^>]*fill="([^"]+)"/) || [])[1] || '#f5f0e6';
  $('#svbox').innerHTML = svg; $('#scanview').style.background = paper; $('#scanview').hidden = false; requestAnimationFrame(() => $('#scanview').classList.add('on'));
  iso = true; userDrag = true; $('#sv').textContent = 'Exit flat view'; document.body.classList.add('scanning-view'); setTimeout(() => $('#svhint').classList.add('gone'), 5000); $('#svhint').classList.remove('gone');
  try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { wake = w; }).catch(() => {}); } catch (e) { /* not available here */ }
}
function closeScanView() { $('#scanview').classList.remove('on'); setTimeout(() => { $('#scanview').hidden = true; }, 450); $('#sv').textContent = 'Flat scan view'; document.body.classList.remove('scanning-view'); try { wake && wake.release(); } catch (e) { /* ignore */ } wake = null; }
$('#sv').onclick = () => ($('#scanview').hidden ? openScanView() : closeScanView()); $('#svx').onclick = closeScanView; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#scanview').hidden) closeScanView(); });
$('#sym').onclick = () => { symbolsOn = !symbolsOn; $('#sym').classList.toggle('off', !symbolsOn); toast(symbolsOn ? 'Symbols on: each face shows the rings that hold its data' : 'Symbols off'); };
requestAnimationFrame(frame);

// ------------------------------------------------------------------ app state
let vault = JSON.parse(localStorage.getItem('hecate-vault') || '[]'), current = null, sel = -1;
const save = () => localStorage.setItem('hecate-vault', JSON.stringify(vault));
function pickN(kind, payload) {
  if (kind === 'seed') return seedStack(new TextEncoder().encode(payload), n);
  if (kind === 'rand') return rnd(codec(n).count);
  if (kind === 'sym') return codec(n).rank(symCodec(n).unrank(rnd(symCodec(n).count)));
  return codec(n).rank(namedStack(n, kind));
}
function show(code, pal) {
  current = { code, pal }; setStack(code.h, false, { style: ANIM.style, T: ANIM.T }); placeSymbols(code.h, code.levels); showSymbols(Math.max(500, ANIM.T * 900)); const svg = renderSVG(code, pal, { size: 900 }); $('#codeview').innerHTML = svg;
  const info = $('#c-info'); info.hidden = false;
  info.innerHTML = `<div class="k">Tier 0 · geometry (public)</div><div class="mono">stack N = ${code.N}</div><div>${code.symmetric ? 'mirror-symmetric pile' : 'asymmetric pile'} · 1 of ${codec(n).count.toLocaleString('en')}</div><div class="k" style="margin-top:8px">Tier 1 · shells (keyed)</div><div>${code.layers > 1 ? code.layers + ' independent layers (each with its own passphrase)' : code.payload.length + ' of ' + code.capacity + ' bytes used'} · Reed–Solomon protected</div>`;
  $('#hud').innerHTML = `<b>N = ${code.N}</b><br>${code.symmetric ? 'symmetric' : 'asymmetric'} pile of ${code.h.flat().reduce((a, b) => a + b, 0)} cubes`;
}
const layersOf = (p2, w2) => (p2 ? [{ payload: new TextEncoder().encode(p2), passphrase: w2 || '' }] : []);
function make() {
  const payload = $('#c-pay').value, pw = $('#c-pw').value; if (!payload) return toast('Write something to hold');
  const N = pickN($('#c-kind').value, payload); let code; try { code = build(new TextEncoder().encode(payload), { N, n, passphrase: pw, extraLayers: $('#c-pay2').value ? [{ payload: new TextEncoder().encode($('#c-pay2').value), passphrase: $('#c-pw2').value }] : [] }); } catch (e) { return toast(String(e.message || e)); }
  show(code, $('#c-pal').value); return code;
}
$('#c-make').onclick = make;
$('#c-save').onclick = () => { const c = make(); if (!c) return; vault.push({ name: '', label: labelFor($('#c-kind').value, $('#c-pay').value), payload: $('#c-pay').value, pw: $('#c-pw').value, N: c.N.toString(), pal: $('#c-pal').value, pay2: $('#c-pay2').value, pw2: $('#c-pw2').value }); save(); renderVault(); toast('Saved to this device'); };
const dl = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
$('#c-svg').onclick = () => { if (!current) return toast('Weave a code first'); dl('hecate-code.svg', new Blob([renderSVG(current.code, current.pal, { size: 2000 })], { type: 'image/svg+xml' })); };
$('#c-png').onclick = () => { if (!current) return toast('Weave a code first'); const img = new Image(), url = URL.createObjectURL(new Blob([renderSVG(current.code, current.pal, { size: 2000 })], { type: 'image/svg+xml' })); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 2000; c.getContext('2d').drawImage(img, 0, 0, 2000, 2000); c.toBlob((b) => dl('hecate-code.png', b)); URL.revokeObjectURL(url); }; img.src = url; };

// ------------------------------------------------------------------ vault
const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KIND_LABEL = { seed: 'Derived', pyramid: 'Pyramid', steps: 'Staircase', terraces: 'Terraces', rand: 'Random', sym: 'Mirror' };
// Auto name = the kind of pile, numbered when the same message already has one ("Random 2"); any item can be renamed.
const labelFor = (kind, payload) => { const base = KIND_LABEL[kind] || kind, c = vault.filter((v) => v.payload === payload && (v.label || '').replace(/ \d+$/, '') === base).length; return c ? base + ' ' + (c + 1) : base; };
const shortMsg = (p) => { const t = String(p).replace(/^https?:\/\/(www\.)?/, '').replace(/\s+/g, ' ').trim(); return t.length > 30 ? t.slice(0, 29) + '…' : t; };
function renderVault() {
  $('#v-list').innerHTML = vault.length ? '' : '<p class="k" style="margin-top:14px">Empty — create something and save it.</p>';
  vault.forEach((v, i) => { const d = document.createElement('div'); d.className = 'vitem' + (i === sel ? ' on' : ''); d.innerHTML = `<div style="flex:1;min-width:0"><div class="vt">${escH(v.name || v.label || (v.pw ? 'Locked code' : shortMsg(v.payload)))}</div><small>${v.pw ? '🔒 locked message' : escH(shortMsg(v.payload))} · ${escH(v.pal)} · N ${v.N.slice(0, 5)}…</small></div><button class="pill" data-e="${i}" title="Rename">✎</button><button class="pill" data-u="${i}" title="Move up">▲</button><button class="pill" data-w="${i}" title="Move down">▼</button><button class="pill" data-d="${i}">✕</button>`; d.onclick = (e) => { const ds = e.target.dataset; if (ds.e !== undefined) { const t = d.querySelector('.vt'), inp = document.createElement('input'); inp.value = v.name || v.label || ''; inp.placeholder = 'Name'; inp.className = 'vname'; t.replaceWith(inp); inp.focus(); inp.select(); let fin = false; const done = (ok) => { if (fin) return; fin = true; if (ok) { v.name = inp.value.trim(); save(); } renderVault(); }; inp.onkeydown = (k) => { if (k.key === 'Enter') done(true); if (k.key === 'Escape') done(false); }; inp.onblur = () => done(true); return; } if (e.target.classList && e.target.classList.contains('vname')) return; if (ds.u !== undefined || ds.w !== undefined) { const a = +(ds.u ?? ds.w), b = ds.u !== undefined ? a - 1 : a + 1; if (b >= 0 && b < vault.length) { [vault[a], vault[b]] = [vault[b], vault[a]]; if (sel === a) sel = b; else if (sel === b) sel = a; save(); renderVault(); } return; } if (e.target.dataset.d !== undefined) { vault.splice(+e.target.dataset.d, 1); save(); sel = -1; renderVault(); return; } stopTour(); openItem(i); }; $('#v-list').appendChild(d); });
}
function openItem(i) { sel = i; const v = vault[i]; const code = build(new TextEncoder().encode(v.payload), { N: v.N, n, passphrase: v.pw, extraLayers: layersOf(v.pay2, v.pw2) }); show(code, v.pal); renderVault(); const o = $('#v-info'); o.hidden = false; o.innerHTML = `<div class="k">Tier 1 (opened)</div><div>${v.payload.replace(/</g, '&lt;')}</div>`; }
let tourOn = false, tourT = 0, tourSeq = [], tourPos = 0;
const tourBtns = () => { $('#v-morph').textContent = tourOn ? '■ Stop' : 'Metamorphose through all'; $('#v-morph').classList.toggle('stop', tourOn); $('#tour-stop').hidden = !tourOn; };
function buildSeq() { const idx = vault.map((_, i) => i); if (ANIM.order === 'rev') return idx.reverse(); if (ANIM.order === 'ping') return idx.concat(idx.slice(1, -1).reverse());
  if (ANIM.order === 'shuf') { for (let a = idx.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [idx[a], idx[b]] = [idx[b], idx[a]]; } } return idx; }
function stopTour() { tourOn = false; clearTimeout(tourT); tourBtns(); }
function tourStep() { if (!tourOn) return; if (vault.length < 2) return stopTour();
  if (tourPos >= tourSeq.length) { if (!ANIM.loop) return stopTour(); tourSeq = buildSeq(); tourPos = 0; }
  const i = tourSeq[tourPos++]; if (i >= vault.length) return tourStep(); openItem(i); tourT = setTimeout(tourStep, (ANIM.T + ANIM.hold) * 1000); }
function startTour() { if (vault.length < 2) return toast('Save at least two codes first (try "Weave a set" in Create)'); stopTour(); tourOn = true; tourSeq = buildSeq(); tourPos = 0; tourBtns(); tourStep(); }
$('#v-morph').onclick = () => (tourOn ? stopTour() : startTour()); $('#tour-stop').onclick = stopTour;
addEventListener('keydown', (e) => { if (e.key === 'Escape' && tourOn) stopTour(); });
{ const sv = () => localStorage.setItem('hecate-tour', JSON.stringify(ANIM)), set = (id, key, num, lab) => { const el = $(id); el.value = ANIM[key]; if (lab) $(lab).textContent = (+ANIM[key]).toFixed(1); el.oninput = () => { ANIM[key] = num ? +el.value : el.value; if (lab) $(lab).textContent = (+ANIM[key]).toFixed(1); sv(); }; };
  set('#t-style', 'style'); set('#t-order', 'order'); set('#t-T', 'T', true, '#t-T-v'); set('#t-hold', 'hold', true, '#t-h-v'); $('#t-loop').checked = !!ANIM.loop; $('#t-loop').onchange = () => { ANIM.loop = $('#t-loop').checked; sv(); }; }
// weave a set: the same message in many different piles, all saved to the vault
function weaveSet(play) {
  const payload = $('#c-pay').value, pw = $('#c-pw').value, pal = $('#c-pal').value, p2 = $('#c-pay2').value, w2 = $('#c-pw2').value; if (!payload) return toast('Write something to hold');
  const kinds = [...document.querySelectorAll('#w-kinds input:checked')].map((x) => x.value);
  for (let q = 0, c = Math.max(0, Math.min(24, +$('#w-rand').value || 0)); q < c; q++) kinds.push('rand');
  for (let q = 0, c = Math.max(0, Math.min(24, +$('#w-sym').value || 0)); q < c; q++) kinds.push('sym');
  if (!kinds.length) return toast('Choose at least one configuration');
  const seen = new Set(vault.map((v) => v.N + '|' + v.payload + '|' + v.pw)); let added = 0, last = null;
  for (const kind of kinds) { let code; try { code = build(new TextEncoder().encode(payload), { N: pickN(kind, payload), n, passphrase: pw, extraLayers: layersOf(p2, w2) }); } catch (e) { return toast(String(e.message || e)); }
    const key = code.N + '|' + payload + '|' + pw; if (seen.has(key)) continue; seen.add(key);
    vault.push({ name: '', label: labelFor(kind, payload), payload, pw, N: code.N.toString(), pal, pay2: p2, pw2: w2 }); added++; last = code; }
  save(); renderVault(); toast(`Saved ${added} configuration${added === 1 ? '' : 's'} of this message to the vault`);
  if (play && vault.length > 1) { document.querySelector('nav [data-p="vault"]').click(); startTour(); } else if (last) show(last, pal);
}
$('#w-save').onclick = () => weaveSet(false); $('#w-play').onclick = () => weaveSet(true);
renderVault();

// ------------------------------------------------------------------ scan
let cvReady = (async () => { while (!window.cv) await new Promise((r) => setTimeout(r, 50)); if (!cv.Mat) window.cv = await window.cv; })();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), mobile = () => matchMedia('(max-width:700px)').matches, esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HOW = 'Keep the whole outer ring in the photo: the three nested-ring eyes, the three dots and the gold tick ring. Hold flat-on and well lit.';
const AGAIN = '<div class="row"><button class="ghost" id="s-again">Scan another</button></div>';
let timers = [];
function panelCompact(on) { $('#p-scan').classList.toggle('compact', !!on && mobile()); lift = on && mobile() ? 0.1 : 0.2; resize(); }
function setScanIdle(on) { scanIdle = on; document.body.classList.toggle('scanidle', on); }
function resetScan() { timers.forEach(clearTimeout); timers = []; $('#s-out').innerHTML = HOW; panelCompact(false); setScanIdle(true); glyphTarget = 0; }
const lightStep = (k, label) => document.querySelectorAll('#s-out .steps span').forEach((x) => { x.classList.toggle('on', +x.dataset.s <= k); if (label && +x.dataset.s === 4) x.textContent = label; });
// The passphrase exactly as typed comes first (Make never splits it), then comma-separated pieces for multi-layer codes.
function passphraseList(raw) { const out = [raw]; for (const x of raw.split(',').map((y) => y.trim())) if (!out.includes(x)) out.push(x); return out; }
async function decodeCanvas(c, thumb) {
  const out = $('#s-out'); timers.forEach(clearTimeout); timers = []; out.innerHTML = '<div class="res"><div class="spin"></div><div>Reading the photo…</div></div>'; await cvReady; await sleep(30);
  const w = c.width, h0 = c.height, d = c.getContext('2d').getImageData(0, 0, w, h0).data, g = new Uint8Array(w * h0);
  for (let p = 0, q = 0; p < g.length; p++, q += 4) g[p] = (0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]) | 0;
  const t0 = performance.now(); let r = null; try { r = decodeGray(cv, g, w, h0, passphraseList($('#s-pw').value)); } catch (e) { out.innerHTML = `<div class="res bad"><div class="big">Decoder error</div></div><small>${esc(e.message)}</small>` + AGAIN; return; }
  const ms = Math.round(performance.now() - t0);
  if (!r) { out.innerHTML = '<div class="res bad"><div class="big">No code found</div></div><ul class="tips"><li>Keep the whole outer ring in the photo: the three nested-ring eyes, the three dots and the gold tick ring.</li><li>Get closer, so the code fills most of the frame, and hold flat-on.</li><li>Avoid glare and shadows across it.</li></ul>' + AGAIN; return; }
  const h = codec(r.n).unrank(r.N), levels = [[3, 2, 1], [0, 0, 0]].concat((r.shellBits || []).map((b) => b.map((v) => (v ? 3 : 0))));
  const msg = r.payload ? r.layers.map((l) => `<div>${r.layers.length > 1 ? '<span class="k">layer ' + (l.k + 1) + '/' + l.K + '</span> ' : ''}${esc(new TextDecoder().decode(l.payload))}</div>`).join('') + `<small>${r.layers.length} layer(s) opened · ${r.corrected} byte(s) repaired</small>` : `<div>Locked or damaged. The symbols you see are the scrambled data: type the passphrase above and scan again.</div>`;
  out.innerHTML = `<div class="res ok">${thumb ? `<img class="thumb" src="${thumb}" alt="">` : ''}<div><div class="big">Code found</div><div class="mono">N = ${r.N}</div><small>${ms} ms · ${r.symmetric ? 'symmetric' : 'asymmetric'} pile</small></div></div><div class="steps"><span data-s="1">Anchors</span><span data-s="2">Stack</span><span data-s="3">Symbols</span><span data-s="4">Message</span></div><div class="msg" id="s-msg" style="opacity:0">${msg}</div>` + AGAIN;
  setScanIdle(false); panelCompact(true); glyphTarget = 0; glyphOp = 0; clearTimeout(symTimer);
  const zero = Array.from({ length: n }, () => Array(n).fill(0)), at = (t, f) => timers.push(setTimeout(f, t));
  if (r.n !== n) {                                     // the 3D scene is built for the ${n}-box; other sizes show their number and message only
    setStack(zero); lightStep(1); $('#hud').innerHTML = `<b>N = ${r.N}</b><br>${r.n}×${r.n}×${r.n} code: the 3D rebuild shows ${n}×${n}×${n} codes only`;
    at(500, () => { lightStep(4, r.payload ? 'Message' : 'Locked'); const m = $('#s-msg'); if (m) m.style.opacity = 1; });
    return;
  }
  setStack(zero); lightStep(1); $('#hud').innerHTML = `<b>N = ${r.N}</b><br>rebuilding from the photo`;
  at(500, () => { setStack(h); lightStep(2); });
  at(1900, () => { placeSymbols(h, levels); glyphTarget = 1; lightStep(3); });
  at(2900, () => { lightStep(4, r.payload ? 'Message' : 'Locked'); const m = $('#s-msg'); if (m) m.style.opacity = 1; $('#hud').innerHTML = `<b>N = ${r.N}</b><br>read from the photo`; });
}
const thumbOf = (c) => { const k = 140 / Math.max(c.width, c.height), t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', 0.7); };
$('#s-out').onclick = (e) => { if (e.target.id === 's-again') resetScan(); };
$('#s-file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const img = new Image(); const url = URL.createObjectURL(f); img.onload = () => { URL.revokeObjectURL(url); const s = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); decodeCanvas(c, thumbOf(c)); }; img.onerror = () => { URL.revokeObjectURL(url); toast('Could not open that image'); }; img.src = url; };
const cameraControl = createCameraController({
  getStream: () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } }),
  video: $('#s-vid'), shot: $('#s-shot'), button: $('#s-cam'), reportError: (e) => toast('Camera unavailable: ' + e.message)
});
$('#s-cam').onclick = () => cameraControl.toggle();
$('#s-snap').onclick = () => { const v = $('#s-vid'); if (!v.videoWidth || !v.videoHeight) return toast('Wait for the camera preview'); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); decodeCanvas(c, thumbOf(c)); };
window.addEventListener('pagehide', cameraControl.stop);
window.hecate = { decodeCanvas, setStack, make, placeSymbols, enter3DScan, exit3DScan };                       // for tests / console play

// ------------------------------------------------------------------ nav
document.querySelectorAll('nav button').forEach((b) => b.onclick = () => { panelCompact(false); setScanIdle(b.dataset.p === 'scan' && !$('#s-out').querySelector('.steps')); if (b.dataset.p === 'scan' && glyphTarget) { /* keep current cube */ } document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('hide', p.id !== 'p-' + b.dataset.p)); if (b.dataset.p !== 'scan') cameraControl.stop(); });
setStack(namedStack(n, 'pyramid'), true); make();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

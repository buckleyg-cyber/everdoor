// The four realms. Each builder returns terrain height, platforms, solids and spots of interest.
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const wob = (x, z) => Math.sin(x * .13 + 1.7) * Math.cos(z * .11) + Math.sin(x * .31 + z * .23) * .4;
const sstep = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const ZINFO = {
  hollow: { name: 'The Hollow', sky: ['#3f9ec4', '#bfe8dc', '#ffeec9'], fog: ['#cdeadb', 60, 185], sun: ['#fff0cf', 2.5], hemi: ['#d9f2ff', '#7fa05a', 1.7], start: [0, 34], face: PI, mote: '#fff3a8', scale: [0, 2, 4, 7, 9] },
  frost: { name: 'Frostfen', sky: ['#4c7fc0', '#b9d9f0', '#ffe0dc'], fog: ['#d3e4f2', 50, 170], sun: ['#fff2ea', 2.2], hemi: ['#e2f0ff', '#9db4d8', 1.8], start: [0, 43], face: PI, mote: '#ffffff', snow: 1, scale: [0, 3, 5, 7, 10] },
  cloud: { name: 'Cloudreach', sky: ['#5a78cc', '#f3b3c0', '#ffe2b0'], fog: ['#f6cdc4', 60, 190], sun: ['#ffe6c4', 2.6], hemi: ['#ffeaf0', '#c79bb8', 1.8], start: [0, 5], face: PI, mote: '#fff0f4', scale: [0, 2, 5, 7, 9] },
  moon: { name: 'The Moonwood', sky: ['#1a1f52', '#3d4a94', '#7a78b8'], fog: ['#3a4384', 28, 125], sun: ['#c4d4ff', 1.9], hemi: ['#a9b8ff', '#4a4a86', 1.7], start: [0, 44], face: PI, mote: '#a8ffe6', stars: 1, scale: [0, 2, 3, 7, 8] },
};
let lastTint = null;
function ground(size, seg, h, colour) {
  lastTint = colour;
  const g = new T.PlaneGeometry(size, size, seg, seg).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)));
  const n = g.toNonIndexed(), q = n.attributes.position, c = new Float32Array(q.count * 3), k = new T.Color();
  for (let i = 0; i < q.count; i += 3) { const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3; k.set(colour(x, z, h(x, z))); const j = .96 + Math.random() * .07; for (let v = 0; v < 3; v++) c.set([k.r * j, k.g * j, k.b * j], (i + v) * 3); }
  n.setAttribute('color', new T.BufferAttribute(c, 3)); n.computeVertexNormals(); const m = new T.Mesh(n, flat); m.receiveShadow = true; return m;
}
const near = (list, x, z, pad) => list.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + pad);
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const pathD = (P, x, z) => Math.min(...P.map(([a, b]) => segD(x, z, a, b)));

function buildZone(id) {
  const Z = { id, info: ZINFO[id], g: grp(), solids: [], plats: [], spots: {}, tick: [], petals: [], pages: [], foeAt: [], foes: [], doors: [], toys: [], R: 92, h: () => 0, water: null, occ: [], marks: [], clear: [] };
  const rnd = seeded({ hollow: 11, frost: 23, cloud: 37, moon: 53 }[id] || 5), S = Z.spots, deco = [], glow = [];
  const put = (parts, x, z, s = 1, r = 0, solid = 0, hgt = 5) => { const y = Z.h(x, z); deco.push(...at(parts, x, y - .08, z, s, r)); if (solid) Z.solids.push({ x, z, r: solid, top: y + hgt }); };
  const lamp = (x, z, r = 0) => { put(PROPS.lamp(), x, z, 1, r, .25); const y = Z.h(x, z); glow.push(...at([P('sph', '#ffdf8a', .5, 1.86, 0, .36, .42, .36)], x, y, z, 1, r)); };
  const forest = (n, kinds, clear, path, w, rMin = 0) => { let t = 0; while (n > 0 && t++ < 6000) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * (Z.R + 9), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d < rMin || near(clear, x, z, 1.6) || near(Z.clear, x, z, 1) || pathD(path, x, z) < w || Z.h(x, z) < -.7 || Z.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 2.1) || Z.doors.some(s => Math.hypot(s.x - x, s.z - z) < 4)) continue; const s = .8 + rnd() * .6; put(kinds[Math.floor(rnd() * kinds.length)], x, z, s, rnd() * 6, .55 * s); Z.occ.push([x, Z.h(x, z) + (id === 'moon' ? 5 : 3) * s, z, 1.75 * s]); n--; } };
  const scatter = (n, fn, clear = []) => { let t = 0; while (n > 0 && t++ < 4000) { const x = (rnd() - .5) * 2 * Z.R, z = (rnd() - .5) * 2 * Z.R; if (Math.hypot(x, z) > Z.R - 2 || near(Z.clear, x, z, -5) || near(clear, x, z, .4) || Z.h(x, z) < -.5 || Z.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .3)) continue; fn(x, z); n--; } };

  if (id === 'hollow') {
    const path = [[[0, 40], [0, 9]], [[0, 22], [13, 17]], [[0, 14], [-20, 16]], [[6, 8], [25, -10]], [[-6, 8], [-24, -14]], [[-24, -14], [0, -22]], [[25, -10], [0, -22]], [[6, 8], [62, 34]], [[25, -10], [66, -17]], [[-3, -21], [-2, -62]], [[0, 40], [0, 66]], [[-20, 16], [-34, 12.5]], [[-34, 12.5], [-64, 20]], [[-24, -14], [-55, -48]], [[-24, -14], [-38, -6]], [[-38, -6], [-68, -12]], [[0, -22], [44, -55]], [[50, -14.3], [61, 1.6]], [[0, 52], [-30.6, 62.4]], [[-2, -48], [-31.6, -59.6]], [[0, 50], [39, 52.6]], [[36, -44.7], [62, -42.6]], [[-38, -6], [-58.4, -29.2]]];
    Z.h = (x, z) => { const r = Math.hypot(x, z); return wob(x, z) * .7 * sstep(9, 30, r) + Math.max(0, r - 86) * .42 - 1.5 * sstep(8.5, 5, Math.hypot(x + 29, z - 22)); };
    Z.g.add(ground(250, 150, Z.h, (x, z, y) => pathD(path, x, z) < 1.7 + wob(x * 3, z * 3) * .3 ? '#d9bd86' : Math.hypot(x + 29, z - 22) < 7.6 ? '#dcc89a' : y > 2.6 ? '#4f9a62' : wob(x * 2, z * 2) > .3 ? '#7cc06a' : '#69b163'));
    Z.water = { y: -.55, c: '#58c4cf', r: 8.4, x: -29, z: 22 };
    // the Everdoor
    const tr = [P(new T.CylinderGeometry(4.2, 6.2, 16, 14), '#7d5238', 0, 8, 0), P(new T.CylinderGeometry(2.6, 4.2, 9, 12), '#875a3e', .6, 20, 0, 1, 1, 1, 0, 0, -.1)];
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .35; if ([-.85, 0, .85].some(d => Math.abs(a - PI / 2 - d) < .33)) continue; tr.push(P('cone', '#6f4831', Math.cos(a) * 6.6, .5, Math.sin(a) * 6.6, 3, 8, 2.2, 0, -a, 0), P('cone', '#6f4831', Math.cos(a) * 8, .1, Math.sin(a) * 8, 1.4, 6, 1.6, Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35)); }
    const leaf = ['#4e9f5c', '#63b566', '#7cc873', '#3f8a55'];
    for (let i = 0; i < 22; i++) { const a = i * 2.4, d = i < 6 ? 4 : 8 + (i % 4) * 1.4; tr.push(P('ico', leaf[i % 4], Math.cos(a) * d, 21 + (i % 5) * 2.4 + (i < 6 ? 6 : 0), Math.sin(a) * d, 9 + i % 3, 6.5, 9 + i % 3)); }
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + .3; tr.push(P('tap', '#7d5238', Math.cos(a) * 5, 17, Math.sin(a) * 5, 1.6, 10, 1.6, Math.sin(a) * .9, 0, -Math.cos(a) * .9)); }
    Z.g.add(merge(tr)); Z.solids.push({ x: 0, z: 0, r: 6.1, top: 99 });
    for (let i = 0; i < 16; i++) { const a = i * 1.7, d = 6 + i % 4 * 2.2, y = 9 + i % 5 * 1.4; glow.push(P('sph', ['#ffe08a', '#ffb3c6', '#a8f0e0'][i % 3], Math.cos(a) * d, y, Math.sin(a) * d, .6, .75, .6)); deco.push(P('cyl', '#5b3a28', Math.cos(a) * d, y + 4, Math.sin(a) * d, .04, 7.4, .04)); }
    const door = (k, a, col, gl, label) => { const d = makeDoor(col, gl); const x = Math.sin(a) * 6.2, z = Math.cos(a) * 6.2; d.position.set(x, 0, z); d.rotation.y = a; const l = sprite(label, { h: .7 }); l.position.set(0, 4.9, .3); d.add(l); Z.g.add(d); S[k] = { x: Math.sin(a) * 7.8, z: Math.cos(a) * 7.8, door: d }; };
    door('dFrost', -.85, '#6fa9d8', '#e4f6ff', 'Frostfen'); door('dCloud', 0, '#e89aa8', '#fff0d8', 'Cloudreach'); door('dMoon', .85, '#5a55a8', '#b9c4ff', 'Moonwood');
    // toadstool library
    put([P('tap', '#f6e8d2', 0, 2, 0, 5.4, 4.2, 5.4), P('half', '#cf4059', 0, 3.6, 0, 9, 6.4, 9), P('box', '#6b4426', -1.75, 1.2, 1.75, 1.5, 2.4, .3, 0, -.78), P('cyl', '#ffe9a8', .6, 2.3, 2.25, 1.1, .2, 1.1, PI / 2, 0, 0), ...[[2.4, 6, 1.4], [-2, 6.1, 1.8], [0, 6.8, -.6], [3, 5, -1.6], [-3.4, 5, -.5], [.6, 5.3, 3.4]].map(([a, b, c]) => P('sph', '#fff6e4', a, b, c, 1.2, .7, 1.2))], 18, 20, 1, 0, 2.7, 9);
    // market stall
    put([P('box', '#8a5a33', 0, .55, 0, 3, 1.1, 1.1), ...[-1.4, 1.4].map(x => P('cyl', '#6b4426', x, 1.4, -.4, .12, 2.8, .12)), ...[0, 1, 2, 3, 4].map(i => P('box', i % 2 ? '#fff3e0' : '#2f8f95', -1.3 + i * .65, 2.8, .1, .65, .1, 1.9, .25)), P('sph', '#ff8fa8', -.8, 1.25, .1, .4), P('sph', '#9fe6ff', 0, 1.25, .1, .36), P('sph', '#f0c65a', .8, 1.25, .1, .4)], -19, 11.5, 1.1, .5, 1.7, 3);
    // well
    put([P(new T.CylinderGeometry(1.3, 1.4, 1, 12), '#8f97a6', 0, .5, 0), P('cyl', '#25446a', 0, .99, 0, 2.1, .06, 2.1), P('box', '#6b4426', -1.1, 1.8, 0, .16, 2.2, .16), P('box', '#6b4426', 1.1, 1.8, 0, .16, 2.2, .16), P(new T.ConeGeometry(1.8, 1.1, 4), '#cf4059', 0, 3.2, 0, 1, 1, 1, 0, PI / 4)], -28, -17, 1, 0, 1.6, 4);
    // bramble cage
    const cage = []; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; cage.push(P('tap', i % 2 ? '#4d6b3a' : '#5e4a34', Math.cos(a) * 1.7, 1, Math.sin(a) * 1.7, .3, 2.8, .3, Math.sin(a) * -.4, 0, Math.cos(a) * .4), P('cone', '#a83a5a', Math.cos(a) * 1.75, .8 + i % 3 * .5, Math.sin(a) * 1.75, .2, .4, .2, i)); }
    S.lock = { x: 26, z: -12 }; const cg = merge(cage); cg.position.set(26, Z.h(26, -12), -12); Z.g.add(cg); S.lock.cage = cg;
    S.lock.solid = { x: 26, z: -12, r: 1.9, top: 5 }; Z.solids.push(S.lock.solid);
    S.thistle = { x: 11.5, z: 21 }; S.orla = { x: -18, z: 13.5 }; S.well = { x: -23, z: -13 }; S.fox = { x: -34, z: 9 }; S.hush = { x: 0, z: 17 };
    S.trial = { x: 0, z: -24 }; put([P('hex', '#8f97a6', 0, 1.5, 0, 1.7, 3.2, .8), P('sph', '#8f97a6', 0, .1, 0, 3.4, .5, 3.4)], 0, -24, 1, 0, 1.3); glow.push(...at([P('rock', '#a8f0e0', 0, 1.9, .45, .6, .8, .2)], 0, Z.h(0, -24), -24));
    // climbing toadstools
    for (const [x, z, y, r] of [[-12, 28, 1.1, 1.6], [-15, 31, 2.3, 1.7], [-12, 34.4, 3.5, 2]]) { const g = Z.h(x, z); deco.push(P('tap', '#f6e8d2', x, g + y / 2, z, .9, y, .9), P('half', '#e8794a', x, g + y - .52, z, r * 2, 1.04, r * 2), P('sph', '#fff6e4', x + .7, g + y - .06, z + .3, .5, .12, .5)); Z.plats.push({ x, z, r: r * .92, top: g + y - .02 }); }
    Z.seeds = [[-12, 34.4, 3.6], [31, 10, 0], [-33, 30, 0], [14, -28, 0], [-14, -24, 0]].map(([x, z, y]) => [x, Z.h(x, z) + y + .9, z]);
    Z.foeAt = [[18, -26], [-10, -36], [36, 4]]; Z.path = path; LIFE.town(Z, id, deco, glow); WIDE.lands(Z, id, deco, glow); LIFE.people(Z, id);
    const clear = [[0, 0, 13], [18, 20, 8], [-19, 12, 6], [-28, -17, 7], [26, -12, 6], [0, -24, 6], [-29, 22, 10], [-13, 31, 6], [0, 36, 6], [-34, 9, 3], ...Z.seeds.map(s => [s[0], s[2], 3])];
    forest(170, [PROPS.oak('#5aa85c', '#74bf6a'), PROPS.oak('#3f8f5c', '#58a868'), PROPS.oak('#e39ab0', '#f2b9c6'), PROPS.pine('#3d8558', '#55a06a')], clear, path, 3.4, 18);
    scatter(230, (x, z) => put(PROPS.flower(['#ff8fa8', '#fff2c8', '#c79bff', '#ff9a5a'][Math.floor(rnd() * 4)]), x, z, 1 + rnd()), [[0, 0, 8], [-29, 22, 8]]);
    scatter(36, (x, z) => put(PROPS.rock('#9aa3ae'), x, z, .5 + rnd() * .7, rnd() * 6), clear);
    [[3, 30, 0], [-3, 21, PI], [3.2, 13, 0], [-12, 17, PI], [19, -4, 1], [-16, -6, 2], [9, 14, 0]].forEach(a => lamp(...a));
    Z.pages = [[34, 26], [-36, -4], [6, -38]];
  }
  if (id === 'frost') {
    const land = (x, z) => (wob(x, z) * .5 * sstep(3, 12, Math.abs(x)) + Math.max(0, Math.hypot(x, z) - 86) * .5) * sstep(0, 7, z > 0 ? z - 15 : -13.7 - z);
    Z.h = (x, z) => z > -11.3 && z < 12.6 ? -3.4 : land(x, z);
    deco.push(P('box', '#d6e9f8', 0, -1.98, 13.85, 250, 4, 2.5), P('box', '#d6e9f8', 0, -1.98, -12.55, 250, 4, 2.5));
    Z.g.add(ground(250, 150, (x, z) => z > -12.2 && z < 13.4 ? -3.4 : land(x, z), (x, z, y) => y < -.6 ? '#5c97c8' : wob(x * 2, z * 2) > .35 ? '#dfeaf8' : '#f4f8fd'));
    Z.water = { y: -.7, c: '#3f8fc4', r: 130, x: 0, z: 0, kill: -1.6 };
    S.exit = { x: 0, z: 49 }; S.giant = { x: 7, z: 30 }; S.caul = { x: -11, z: -22 }; S.gate = { x: 9, z: -29 }; S.boss = { x: 0, z: -40 }; S.fox = { x: -24, z: 30 };
    // stepping ice, filled in by the prime puzzle
    Z.tiles = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) { const x = (c - 2) * 3.5, z = 11 - r * 3.4; const m = merge([P('hex', '#e4f5ff', 0, -.25, 0, 2.9, .5, 2.9), P('hex', '#8cc8ea', 0, -.6, 0, 2.6, .4, 2.6)]); m.position.set(x, 0, z); Z.g.add(m); const p = { x, z, r: 1.45, top: 0, on: () => !t.sunk }; const t = { r, c, m, p, sunk: 0, n: 0 }; p.tile = t; Z.plats.push(p); Z.tiles.push(t); }
    // once the lake has been crossed, it freezes into a bridge that anybody can walk over
    { const m = merge([...Array.from({ length: 9 }, (_, i) => P('hex', i % 2 ? '#e4f5ff' : '#d2ecfb', 0, -.2, 12.8 - i * 3.2, 5.6, .56, 5.6)), ...[-1, 1].flatMap(s => Array.from({ length: 9 }, (_, i) => P('cone', '#a8dcf4', s * 2.75, .5, 12.8 - i * 3.2, .5, 1.3 + i % 3 * .25, .5)))]); m.visible = false; Z.g.add(m); const on = () => SV.q >= 8; for (let z = 14; z > -14; z -= 1.4) Z.plats.push({ x: 0, z, r: 2.9, top: .08, on, safe: 1 }); Z.tick.push(() => m.visible = on()); }
    put([P('sph', '#3a3f4e', 0, 1, 0, 2.6, 2, 2.6), P('ring', '#5a6072', 0, 1.7, 0, 2.3, 2.3, 2, PI / 2), ...[0, 2.1, 4.2].map(a => P('tap', '#6b4a3a', Math.cos(a) * 1, .2, Math.sin(a) * 1, .3, 1.4, .3, Math.sin(a) * .9, 0, -Math.cos(a) * .9))], -11, -22, 1, 0, 1.5, 2.2); glow.push(...at([P('cyl', '#8ff0d8', 0, 1.72, 0, 2, .08, 2)], -11, Z.h(-11, -22), -22));
    // ruined ice palace
    for (const [x, z, h] of [[-9, -50, 11], [9, -50, 11], [-14, -46, 7], [14, -46, 7], [0, -53, 15]]) put([P('hex', '#b9def4', 0, h / 2, 0, 3.6, h, 3.6), P('cone', '#7fb8e0', 0, h + 1.6, 0, 4.4, 4, 4.4), P('box', '#4f86b8', 0, h * .7, 1.75, .7, 1.6, .2)], x, z, 1, 0, 2, 20);
    put([P('box', '#cfe9f8', -4.5, 2.4, 0, 7, 4.8, 1.2), P('box', '#cfe9f8', 4.5, 2.4, 0, 7, 4.8, 1.2)], 0, -50);
    Z.foeAt = [[-14, 38], [24, 38], [-24, -36]]; LIFE.town(Z, id, deco, glow); WIDE.lands(Z, id, deco, glow); LIFE.people(Z, id);
    const clear = [[0, 46, 7], [7, 30, 5], [-11, -22, 5], [9, -29, 6], [0, -40, 11], [-24, 30, 3], [0, 0, 1]], path = [[[0, 46], [0, 14]], [[0, -13], [-11, -22]], [[0, -13], [9, -29]], [[9, -29], [0, -44]]];
    forest(175, [PROPS.pine('#e6f0fa', '#cfe0f2'), PROPS.pine('#5f9a98', '#e6f0fa'), PROPS.pine('#4a8488', '#6aa6a0')], clear, path, 3.2);
    scatter(60, (x, z) => { if (Math.abs(z) < 17) return; const c = PROPS.crystal(['#9fe0ff', '#c4b8ff', '#ffc4dc'][Math.floor(rnd() * 3)]); put(c, x, z, .6 + rnd() * .7, rnd() * 6, .6); }, clear);
    lamp(4, 40); lamp(-3, 20, PI); lamp(-5, -18, PI); lamp(6, -36);
    Z.pages = [[30, 24], [-30, -26], [22, -40]];
  }
  if (id === 'cloud') {
    Z.R = 999; Z.h = () => -999; Z.kill = -16;
    const isl = (x, z, y, r, on, rich = r > 4) => { const p = { x, z, r, top: y, on, safe: rich }; Z.plats.push(p); const m = merge(PROPS.island(r, rich ? '#8fcf86' : '#f6e0ea', rich ? '#b98aa0' : '#d8a8c4', rich ? r * 1.1 : 1.6)); m.position.set(x, y, z); Z.g.add(m); if (on) Z.tick.push(() => m.visible = on()); return p; };
    const I = [isl(0, 0, 0, 11), isl(0, -26, 2, 10), isl(-22, -20, 4, 5), isl(22, -30, 4.6, 5), isl(-26, 4, 6, 5), isl(24, -4, 7, 5), isl(0, -54, 4, 11), isl(0, -82, 6, 9), isl(0, -106, 9, 10), isl(-47, -2, 7.4, 9), isl(-50, -28, 9, 10), isl(45, -9, 8.4, 9), isl(49, -35, 10, 10)]; Z.isl = I;
    [[0, -13.5, 1, 1.9], [-13.5, -24, 3, 2.2], [13.6, -28.4, 3.2, 2.2], [-23.6, -11, 4.8, 2.3], [-25.2, -3.7, 5.6, 1.9], [22.6, -21.4, 5.5, 2.2], [23.6, -14.2, 6.3, 2.6], [-34.6, 2, 6.6, 2.2], [-49, -14.6, 8.2, 2.2], [32.4, -6, 7.6, 2.2], [47.5, -21.6, 9.2, 2.2]].forEach(a => isl(...a, undefined, false));
    Z.gate = [false, false, false]; isl(0, -39.5, 3, 2.3, () => Z.gate[0], false); isl(0, -68.6, 5, 2.4, () => Z.gate[1], false); isl(0, -93.6, 7.5, 2.4, () => Z.gate[2], false);
    const top = (x, z) => { let t = -999; for (const p of Z.plats) if (Math.hypot(x - p.x, z - p.z) < p.r) t = Math.max(t, p.top); return t; }; Z.hh = top;
    const putc = (parts, x, z, s = 1, r = 0, sol = 0, hg = 5) => { const y = top(x, z); deco.push(...at(parts, x, y - .05, z, s, r)); if (sol) Z.solids.push({ x, z, r: sol, top: y + hg }); };
    Z.foeAt = [[6, 2], [-7.4, -52], [-5, -80]]; LIFE.town(Z, id, deco, glow); WIDE.lands(Z, id, deco, glow); LIFE.people(Z, id);
    // Captain Juniper's cloud ship
    const ship = [P('sph', '#9a5b3c', 0, .4, 0, 3, 2.2, 7), P('box', '#c98a58', 0, 1.05, 0, 2.5, .3, 5.4), P('cyl', '#6b4426', 0, 3.6, .3, .22, 5.4, .22), P('box', '#6b4426', 0, 5.4, .3, 3.8, .14, .14), P('box', '#7d482e', 0, 1.6, -2.4, 2, 1, 1.2), P('cone', '#f0c65a', 0, 1.2, 3.8, .5, 1.3, .5, PI / 2)]; S.ship = grp(-5.4, 3.0, -29, merge(ship)); S.ship.rotation.y = .5; Z.g.add(S.ship);
    S.sail = merge([P('sph', '#fff6ea', 0, 4, .55, 3.7, 2.9, .9), P('sph', '#ff8fa8', 0, 4, .85, 1.2, 1.2, .5)]); S.ship.add(S.sail); Z.solids.push({ x: -5.4, z: -29, r: 2.4, top: 9 }); Z.tick.push(t => S.ship.position.y = 3.1 + Math.sin(t) * .12);
    S.exit = { x: 0, z: 9 }; S.junip = { x: 2.5, z: -24 }; S.fox = { x: -7, z: -2 }; S.scales = { x: 0, z: -84 }; S.boss = { x: 0, z: -109 };
    Z.sails = [2, 3, 4, 5].map(i => [I[i].x, I[i].top + 1, I[i].z]);
    Z.arches = [-6, 0, 6].map((x, i) => { const g = grp(x, 4, -58.5 - (i === 1 ? 1.5 : 0), merge([P(new T.TorusGeometry(1.5, .28, 8, 20, PI), ['#ff9ab0', '#ffd27a', '#8fd8e8'][i], 0, 1.6, 0), P('cyl', '#fff3f6', -1.5, .8, 0, .56, 1.6, .56), P('cyl', '#fff3f6', 1.5, .8, 0, .56, 1.6, .56)])); Z.g.add(g); return g; });
    putc([P('box', '#8a5a33', 0, .3, 0, 3.4, .6, 1.6), P('cyl', '#f0c65a', 0, 2, 0, .2, 3.2, .2), P('box', '#f0c65a', 0, 3.5, 0, 4, .16, .16), P('half', '#e8b84a', -1.9, 2.6, 0, 1.5, 1, 1.5, PI), P('half', '#e8b84a', 1.9, 2.6, 0, 1.5, 1, 1.5, PI)], 0, -86.5, 1, 0, 1.4, 5);
    for (const p of I) { const n = p.r > 8 ? 7 : 2; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, d = p.r * (.72 + rnd() * .14), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.abs(x - p.x) < 3 && p.r > 8 || Math.hypot(x + 5.4, z + 29) < 4.5 || z > -61 && z < -56 || p === I[8] && z > p.z - 6 || Z.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.3) || Z.doors.concat(Z.toys).some(s => Math.hypot(s.x - x, s.z - z) < 2.2)) continue; putc(PROPS.oak(['#f2a8bc', '#ffd2a0', '#b8a0e8'][i % 3], ['#ffc6d2', '#ffe4bc', '#cfbcf4'][i % 3]), x, z, .55 + rnd() * .35, 0, .4); } for (let i = 0; i < n * 3; i++) { const a = rnd() * 6.28, d = p.r * Math.sqrt(rnd()) * .9; putc(PROPS.flower(['#fff', '#ffd0dc', '#ffe59a'][i % 3]), p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 1.2); } }
    const puff = []; for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, d = 34 + rnd() * 90, y = -26 + rnd() * 16 + (d > 80 ? rnd() * 40 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d - 50, s = 7 + rnd() * 10; for (let k = 0; k < 4; k++) puff.push(P('ico', k % 2 ? '#fff1f0' : '#ffdfe2', x + (k - 1.5) * s * .6, y + (k % 2) * s * .15, z + rnd() * 4, s, s * .6, s)); } Z.g.add(merge(puff, soft, false));
    Z.pages = [[-27, 6.5], [25, -6.5], [8.6, -54]];
    for (const p of I) for (let i = 0; i < (p.r > 8 ? 5 : 1); i++) { const a = rnd() * 6.28, d = p.r * .55 * (p.r > 8 ? 1 : 0); Z.petals.push([p.x + Math.cos(a) * d + (p.r > 8 ? 0 : 2), p.top + .8, p.z + Math.sin(a) * d]); }
  }
  if (id === 'moon') {
    const path = [[[0, 46], [4, 34]], [[4, 34], [-20, 14]], [[4, 34], [22, 6]], [[-20, 14], [0, -14]], [[22, 6], [0, -14]], [[0, -14], [0, -42]], [[4, 34], [54, 48]], [[12, -2], [60, -20]], [[-12, 21], [-60, 34]], [[-8, -20], [-58, -44]]];
    Z.h = (x, z) => { const r = Math.hypot(x, z); return wob(x, z) * .6 * sstep(2, 8, pathD(path, x, z)) + Math.max(0, r - 86) * .45 - 1.5 * sstep(8, 5, Math.hypot(x + 25, z - 10)); };
    Z.g.add(ground(250, 150, Z.h, (x, z, y) => pathD(path, x, z) < 1.8 + wob(x * 3, z * 3) * .3 ? '#8d8fc4' : wob(x * 2, z * 2) > .3 ? '#3f6a86' : '#365a7a'));
    Z.water = { y: -.55, c: '#a4d8ff', r: 8, x: -25, z: 10 };
    S.exit = { x: 0, z: 50 }; S.sable = { x: 4, z: 34 }; S.pool = { x: -18, z: 15.5 }; S.truth = { x: 22, z: 6 }; S.song = { x: 0, z: -14 }; S.boss = { x: 0, z: -40 }; S.fox = { x: 14, z: 38 };
    const stat = (x, z, r) => { const w = [P('box', '#7f86b8', 0, .4, 0, 1.6, .8, 2.2), P('cap', '#a4abd6', 0, 1.6, -.1, .8, .7, .8, .5), P('sph', '#a4abd6', 0, 2.5, .5, .9), P('sph', '#a4abd6', 0, 2.4, .95, .42, .36, .6), P('cone', '#a4abd6', -.26, 3.05, .4, .34, .56, .2), P('cone', '#a4abd6', .26, 3.05, .4, .34, .56, .2), P('cyl', '#a4abd6', -.25, 1.2, .5, .26, 1.2, .26), P('cyl', '#a4abd6', .25, 1.2, .5, .26, 1.2, .26)]; put(w, x, z, 1, r, 1.2, 3); const y = Z.h(x, z); glow.push(...at([P('sph', '#8ff5ff', -.2, 2.62, .9, .13), P('sph', '#8ff5ff', .2, 2.62, .9, .13)], x, y, z, 1, r)); };
    stat(26, 1.5, -.7); stat(28, 6.5, -1.5); stat(25.5, 11, -2.3);
    ['#ff8fb0', '#ffd87a', '#8ff0c8', '#9fb8ff'].forEach((c, i) => { const a = PI * (.2 + i * .2) + PI, x = Math.cos(a) * 5.6, z = -14 + Math.sin(a) * 5.6; put([P('hex', '#6d74a8', 0, 1.7, 0, 1.3, 3.6, .9)], x, z, 1, -a + PI / 2, .8); glow.push(...at([P('rock', c, 0, 2.1, 0, .9, 1.1, 1.1)], x, Z.h(x, z), z)); });
    Z.foeAt = [[-8, 6], [12, -2], [16, -30]]; Z.path = path; LIFE.town(Z, id, deco, glow); WIDE.lands(Z, id, deco, glow); LIFE.people(Z, id);
    const clear = [[0, 46, 7], [4, 34, 5], [-25, 10, 10], [24, 6, 7], [0, -14, 9], [0, -40, 12], [14, 38, 3]];
    forest(300, [PROPS.spire('#4a58a8', '#5f70c0'), PROPS.spire('#3f7a9a', '#559ab0'), PROPS.spire('#6a55a8', '#8670c4'), PROPS.pine('#3a5a90', '#4a70a8')], clear, path, 3);
    scatter(130, (x, z) => { const c = ['#7ff0d8', '#ff9ad0', '#9fb4ff'][Math.floor(rnd() * 3)], s = .4 + rnd() * .7; put([P('tap', '#d8dcff', 0, .5, 0, .3, 1, .3)], x, z, s); glow.push(...at([P('half', c, 0, .85, 0, 1.3, 1, 1.3)], x, Z.h(x, z) - .08, z, s)); }, [[-25, 10, 8]]);
    lamp(3, 42); lamp(-9, 22, PI); lamp(14, 17); lamp(3, -24); lamp(-3, -31, PI);
    Z.pages = [[-32, 24], [34, 16], [-14, -34]];
  }
  if (id === 'salt') WIDE.salt(Z, deco, glow, put, forest, scatter, lamp);
  if (REALM[id]) REALM[id](Z, deco, glow, put, forest, scatter, lamp);
  if (Z.info.room) LIFE.room(Z, deco, glow); else LIFE.after(Z, id); Z.tint = ['cloud'].includes(id) || Z.info.room ? null : lastTint;
  if (id !== 'hollow') { const d = makeDoor('#7d5238', '#fff4c8'), y = Z.hh ? Z.hh(S.exit.x, S.exit.z) : Z.h(S.exit.x, S.exit.z); d.position.set(S.exit.x, y, S.exit.z); d.rotation.y = S.exit.rot || PI; d.userData.leaf.rotation.y = 0; const l = sprite(Z.info.room ? 'Outside' : 'Home to the Hollow', { h: .7 }); l.position.y = 4.9; d.add(l); Z.g.add(d); S.exit.door = d; if (!Z.info.room) Z.solids.push({ x: S.exit.x, z: S.exit.z + .3, r: .9, top: y + 4 }); }
  if (!Z.petals.length) scatter(60, (x, z) => { if (Math.hypot(x, z) < Z.R - 8 && !Z.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1)) Z.petals.push([x, Z.h(x, z) + .8, z]); });
  Z.top = (x, z) => Z.hh ? Z.hh(x, z) : Math.max(Z.h(x, z), ...Z.plats.filter(p => Math.hypot(p.x - x, p.z - z) < p.r).map(p => p.top));
  Z.g.add(mergeChunks(deco, flat), mergeChunks(glow, glowMat, false, 80));
  if (Z.water) { const w = new T.Mesh(new T.CircleGeometry(Z.water.r, 40).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: Z.water.c, transparent: true, opacity: .8 })); w.position.set(Z.water.x, Z.water.y, Z.water.z); Z.g.add(w); }
  // sky
  const sg = new T.SphereGeometry(230, 32, 20), sp = sg.attributes.position, sc = new Float32Array(sp.count * 3), [c0, c1, c2] = Z.info.sky.map(c => new T.Color(c)), k = new T.Color();
  for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) / 230; y > .28 ? k.lerpColors(c1, c0, Math.min(1, (y - .28) / .5)) : k.lerpColors(c2, c1, Math.max(0, (y + .05) / .33)); sc.set([k.r, k.g, k.b], i * 3); }
  sg.setAttribute('color', new T.BufferAttribute(sc, 3)); Z.sky = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); Z.sky.renderOrder = -2; Z.sky.frustumCulled = false; Z.g.add(Z.sky);
  if (Z.info.stars) { const p = []; for (let i = 0; i < 500; i++) { const a = rnd() * 6.28, y = .12 + rnd() * .88, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 210, y * 210, Math.sin(a) * r * 210); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); Z.sky.add(new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false, fog: false })), (() => { const m = new T.Mesh(new T.SphereGeometry(15, 28, 20), new T.MeshBasicMaterial({ color: '#fdf6dc', fog: false })); m.position.set(-40, 92, -180); return m; })()); }
  // drifting motes or snow
  const mp = []; for (let i = 0; i < 260; i++) mp.push((Math.random() - .5) * 50, Math.random() * 16, (Math.random() - .5) * 50); const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(mp, 3));
  Z.motes = new T.Points(mg, new T.PointsMaterial({ color: Z.info.mote, size: Z.info.snow ? .22 : .2, map: dotTex, depthWrite: false, transparent: true, opacity: .9 })); Z.motes.frustumCulled = false; Z.g.add(Z.motes);
  return Z;
}

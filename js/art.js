// Low-poly model kit: every model is built from coloured parts merged into one mesh.
const T = THREE, PI = Math.PI;
const flat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const soft = new T.MeshLambertMaterial({ vertexColors: true });
const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
const G = {
  box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(.5, 18, 12), ico: new T.IcosahedronGeometry(.5, 1), rock: new T.IcosahedronGeometry(.5, 0),
  cyl: new T.CylinderGeometry(.5, .5, 1, 14), tap: new T.CylinderGeometry(.32, .5, 1, 12), cone: new T.ConeGeometry(.5, 1, 9), cap: new T.CapsuleGeometry(.5, 1, 5, 14),
  ring: new T.TorusGeometry(.5, .07, 8, 28), half: new T.SphereGeometry(.5, 20, 10, 0, PI * 2, 0, PI * .52), hex: new T.CylinderGeometry(.5, .42, 1, 8),
};
const P = (g, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => ({ g: typeof g === 'string' ? G[g] : g, color, m: new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)) });
function merge(parts, mat = flat, shadow = true) {
  const geos = parts.map(p => { const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()).applyMatrix4(p.m); return [g, new T.Color(p.color)]; });
  const n = geos.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, c] of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], o + i * 3); o += g.attributes.position.array.length; g.dispose(); }
  const b = new T.BufferGeometry();
  b.setAttribute('position', new T.BufferAttribute(pos, 3)); b.setAttribute('normal', new T.BufferAttribute(nor, 3)); b.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.Mesh(b, mat); m.castShadow = m.receiveShadow = shadow; return m;
}
// merges by map square, so squares out of sight cost nothing to draw
function mergeChunks(parts, mat, shadow = true, size = 42) { const m = new Map(), g = new T.Group(); for (const p of parts) { const k = Math.floor(p.m.elements[12] / size) + ',' + Math.floor(p.m.elements[14] / size); m.has(k) ? m.get(k).push(p) : m.set(k, [p]); } for (const l of m.values()) g.add(merge(l, mat, shadow)); return g; }
const grp = (x = 0, y = 0, z = 0, ...kids) => { const g = new T.Group(); g.position.set(x, y, z); if (kids.length) g.add(...kids); return g; };

const LOOK = {
  skin: ['#ffe3d0', '#f8cfae', '#eab58b', '#d1935f', '#b0713f', '#8a5230', '#643a22', '#462818'],
  hairColour: ['#2a1d1a', '#5b3420', '#8a4f2a', '#c27a3a', '#e8bd6a', '#f6e3b0', '#b5402b', '#e58fb0', '#8a6fd0', '#4ba3a8', '#dfe6ee'],
  eyes: ['#5a3a22', '#7a8b3a', '#2f8f6a', '#3a86c8', '#7a5bd0', '#c98a1e', '#8a97a6'],
  outfit: ['#c23a5e', '#e8794a', '#f0c04a', '#4f9a5a', '#2f8f95', '#3f6fc0', '#7453b8', '#f3eee4', '#3a3a4a'],
  cape: ['#1f5a58', '#8f2747', '#3b3f8f', '#5a3b80', '#d9a62e', '#2e2b3a', '#eef0f4', '#d56a8c'],
  hair: ['Long', 'Ponytail', 'Plaits', 'Bob', 'Bun', 'Curls', 'Short'],
  clothes: ['Tunic', 'Dress', 'Explorer'],
  ears: ['Human', 'Elf', 'Wolf'],
  extra: ['None', 'Glasses', 'Freckles'],
};
const DEFAULT_LOOK = { skin: 1, hairColour: 2, eyes: 2, outfit: 0, cape: 0, hair: 0, clothes: 0, ears: 0, extra: 0, hat: '' };
const SHOP = [
  { id: 'flower', name: 'Hollow flower crown', cost: 25, slot: 'hat' }, { id: 'circlet', name: 'Moon circlet', cost: 40, slot: 'hat' },
  { id: 'antlers', name: 'Frostfen antlers', cost: 55, slot: 'hat' }, { id: 'captain', name: "Cloud captain's hat", cost: 70, slot: 'hat' },
  { id: 'scarf', name: 'Red scarf for your wolf', cost: 30, slot: 'wolf' }, { id: 'garland', name: 'Flower garland for your wolf', cost: 45, slot: 'wolf' },
  { id: 'stars', name: 'Trail of stars', cost: 80, slot: 'trail' }, { id: 'crown', name: 'Crown of small stars', cost: 0, slot: 'hat' }, { id: 'tricorn', name: "The captain's tricorn", cost: 0, slot: 'hat' },
];

const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); })();
const HATS_ = Object.create(null), BACKS = Object.create(null), WEARS = Object.create(null); // sold in the shop, and drawn in goods.js
const FACES = {}; // every face is drawn once and shared
function faceTex(eye, freckles, closed) {
  const key = [eye, freckles, closed].join(); if (FACES[key]) return FACES[key];
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d');
  for (const s of [-1, 1]) {
    const cx = 128 + s * 50;
    x.fillStyle = 'rgba(235,90,100,.28)'; x.beginPath(); x.ellipse(cx + s * 26, 122, 20, 12, 0, 0, 7); x.fill();
    if (closed) { x.strokeStyle = '#2a1a18'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(cx, 82, 18, .2, PI - .2); x.stroke(); continue; }
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, 86, 21, 27, 0, 0, 7); x.fill();
    x.fillStyle = eye; x.beginPath(); x.ellipse(cx - s * 2, 89, 16, 22, 0, 0, 7); x.fill();
    x.fillStyle = '#1b1216'; x.beginPath(); x.ellipse(cx - s * 2, 90, 8, 13, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + 5, 79, 6, 0, 7); x.fill();
    x.strokeStyle = '#2a1a18'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(cx, 90, 27, PI * 1.17, PI * 1.83); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.moveTo(cx - 17, 42 + s * 2); x.quadraticCurveTo(cx, 33, cx + 17, 42 - s * 2); x.stroke();
  }
  if (freckles) { x.fillStyle = 'rgba(130,70,40,.6)'; for (const [a, b] of [[88, 116], [98, 122], [108, 115], [148, 115], [158, 122], [168, 116]]) { x.beginPath(); x.arc(a, b, 2.8, 0, 7); x.fill(); } }
  x.strokeStyle = '#8a3a3c'; x.lineWidth = 5; x.beginPath(); x.arc(128, 126, 16, .35, PI - .35); x.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.keep = 1; return FACES[key] = t;
}
const faceGeo = new T.SphereGeometry(.505, 24, 16, PI / 2 - .85, 1.7, PI * .3, PI * .42); faceGeo.keep = 1; // shared by every face, so never freed

// Person or animal villager. Faces +z, about 2.2 tall, feet at 0.
function makeHero(look, o = {}) {
  const c = k => LOOK[k][look[k]] || LOOK[k][0], skin = o.fur || c('skin'), out = o.outfit || c('outfit'), hc = c('hairColour');
  const dark = '#' + new T.Color(out).multiplyScalar(.55).getHexString(), boot = '#4a3024', clothes = o.clothes ?? look.clothes;
  const body = [P('cap', out, 0, 1.0, 0, .56, .34, .42)], leg = clothes === 2 ? '#6b5138' : clothes === 1 ? '#f3e6dc' : dark;
  if (clothes === 0) body.push(P('tap', out, 0, .74, 0, .8, .36, .62), P('cyl', '#6b4426', 0, .92, 0, .6, .09, .47), P('box', '#f0c65a', 0, .92, .24, .12, .11, .04));
  if (clothes === 1) body.push(P('tap', out, 0, .66, 0, 1.08, .56, .92), P('cyl', dark, 0, .4, 0, 1.09, .06, .93), P('cyl', '#fff3e0', 0, .93, 0, .55, .07, .42));
  if (clothes === 2) body.push(P('cyl', '#6b5138', 0, .72, 0, .56, .2, .44), P('cyl', '#3f2a1c', 0, .84, 0, .59, .08, .46), P('box', '#6b4426', 0, 1.06, 0, .1, .72, .5, 0, 0, .7), P('box', '#8a5a33', -.3, .72, .1, .16, .24, .28));
  body.push(P('sph', '#fff3e0', 0, 1.3, .02, .42, .14, .36));
  const root = grp(), b = grp(0, 0, 0, merge(body, soft));
  const mkLeg = s => { const g = grp(s * .15, .6, 0, merge([P('cap', leg, 0, -.24, 0, .22, .2, .22), P('sph', boot, 0, -.5, .05, .27, .22, .4), P('cyl', boot, 0, -.38, 0, .25, .2, .25)], soft)); root.add(g); return g; };
  const mkArm = s => { const g = grp(s * .32, 1.24, 0, merge([P('cap', out, s * .05, -.16, 0, .19, .18, .19, 0, 0, s * .18), P('sph', skin, s * .1, -.42, 0, .19)], soft)); b.add(g); return g; };
  const legs = [mkLeg(-1), mkLeg(1)], arms = [mkArm(-1), mkArm(1)];
  const h = [P('sph', skin, 0, 0, 0, 1, .96, .95)], head = grp(0, 1.74, 0);
  if (o.animal) {
    const f2 = o.fur2 || '#f6ead8', A = o.animal;
    if (A === 'robot') { h[0] = P('box', skin, 0, 0, 0, .94, .84, .8); h.push(P('box', '#24304a', 0, .02, .38, .76, .56, .08), P('cyl', '#5a5668', -.52, 0, 0, .26, .14, .26, 0, 0, PI / 2), P('cyl', '#5a5668', .52, 0, 0, .26, .14, .26, 0, 0, PI / 2), P('cyl', '#5a5668', 0, .54, 0, .05, .3, .05), P('sph', '#ff6f7f', 0, .72, 0, .16), P('box', '#8ff0ff', 0, -.15, .42, .3, .05, .04), P('box', '#8ff0ff', -.14, -.12, .42, .05, .06, .04), P('box', '#8ff0ff', .14, -.12, .42, .05, .06, .04)); for (const s of [-1, 1]) h.push(P('sph', '#8ff0ff', s * .19, .1, .42, .17, .2, .06)); }
    else if (A === 'fish') { h.push(P('sph', f2, 0, -.14, .2, .74, .56, .62), P('cap', '#e8788a', 0, -.16, .5, .09, .16, .08, 0, 0, PI / 2), P('cone', o.outfit, 0, .52, -.08, .12, .46, .62, -.35), P('cone', o.outfit, -.54, -.02, -.1, .1, .44, .4, 0, 0, 1.2), P('cone', o.outfit, .54, -.02, -.1, .1, .44, .4, 0, 0, -1.2)); for (const s of [-1, 1]) h.push(P('sph', '#fff', s * .27, .13, .36, .27, .3, .18), P('sph', '#1b1216', s * .27, .13, .44, .15, .18, .07), P('sph', '#fff', s * .24, .18, .475, .05)); }
    else if (A === 'alien') { h[0] = P('sph', skin, 0, .04, 0, 1.12, 1, .94); for (const s of [-1, 1]) h.push(P('sph', '#1b1430', s * .24, .08, .4, .3, .36, .18, 0, 0, s * -.35), P('sph', '#fff', s * .2, .17, .485, .08), P('tap', skin, s * .22, .62, 0, .07, .4, .07, 0, 0, s * -.35), P('sph', '#ffe27a', s * .3, .84, 0, .17)); h.push(P('cap', '#3a2a50', 0, -.22, .44, .05, .16, .05, 0, 0, PI / 2)); }
    else h.push(P('sph', f2, 0, -.16, .38, .46, .34, .44), P('sph', '#2a1a1c', 0, -.07, .6, .13, .1, .1));
    if (A === 'badger') h.push(P('sph', '#2c2a30', -.24, .06, .1, .3, .82, .8), P('sph', '#2c2a30', .24, .06, .1, .3, .82, .8), P('sph', '#2c2a30', -.34, .42, 0, .22), P('sph', '#2c2a30', .34, .42, 0, .22));
    if (A === 'otter') h.push(P('sph', skin, -.42, .3, 0, .18), P('sph', skin, .42, .3, 0, .18));
    if (A === 'fox') h.push(P('cone', skin, -.27, .56, 0, .3, .46, .18, 0, 0, .2), P('cone', skin, .27, .56, 0, .3, .46, .18, 0, 0, -.2), P('cone', '#2c2028', -.29, .7, 0, .15, .22, .12, 0, 0, .2), P('cone', '#2c2028', .29, .7, 0, .15, .22, .12, 0, 0, -.2));
    if (A === 'cat') h.push(P('cone', skin, -.3, .54, 0, .34, .36, .2, 0, 0, .24), P('cone', skin, .3, .54, 0, .34, .36, .2, 0, 0, -.24), P('cone', '#f2a6b0', -.3, .52, .08, .18, .22, .08, 0, 0, .24), P('cone', '#f2a6b0', .3, .52, .08, .18, .22, .08, 0, 0, -.24), ...[-1, 1].flatMap(s => [0, 1].map(i => P('cyl', '#fff', s * .38, -.12 - i * .09, .44, .02, .4, .02, 0, 0, PI / 2 + s * (i - .4) * .25))));
    if (A === 'bear') h.push(P('sph', skin, -.36, .42, 0, .32, .32, .2), P('sph', skin, .36, .42, 0, .32, .32, .2), P('sph', f2, -.36, .42, .07, .18, .18, .12), P('sph', f2, .36, .42, .07, .18, .18, .12));
    if (A !== 'robot' && A !== 'fish' && A !== 'alien') for (const s of [-1, 1]) h.push(P('sph', '#fff', s * .19, .1, .42, .17, .2, .1), P('sph', '#1b1216', s * .19, .1, .47, .1, .13, .06));
  } else {
    h.push(P('sph', skin, 0, -.08, .48, .08));
    if (look.ears === 0 || o.giant) h.push(P('sph', skin, -.5, -.04, 0, .1, .2, .16), P('sph', skin, .5, -.04, 0, .1, .2, .16));
    if (look.ears === 1) h.push(P('cone', skin, -.6, .05, -.04, .2, .44, .1, 0, 0, 1.05), P('cone', skin, .6, .05, -.04, .2, .44, .1, 0, 0, -1.05));
    if (look.ears === 2) h.push(P('cone', hc, -.3, .6, 0, .32, .44, .18, 0, 0, .22), P('cone', hc, .3, .6, 0, .32, .44, .18, 0, 0, -.22), P('cone', '#f2b6b6', -.3, .57, .07, .18, .28, .08, 0, 0, .22), P('cone', '#f2b6b6', .3, .57, .07, .18, .28, .08, 0, 0, -.22));
    // hair
    h.push(P('half', hc, 0, .02, -.03, 1.13, 1.12, 1.12, -.5), P('sph', hc, -.27, .29, .33, .5, .2, .26, .75, -.35, .5), P('sph', hc, .2, .33, .34, .58, .2, .26, .75, .3, -.38), P('sph', hc, -.45, .1, .2, .17, .5, .3), P('sph', hc, .45, .1, .2, .17, .5, .3));
    const S = LOOK.hair[look.hair];
    if (S === 'Long') h.push(P('cap', hc, 0, -.34, -.32, .94, .52, .4), P('cap', hc, -.46, -.26, -.02, .2, .36, .3), P('cap', hc, .46, -.26, -.02, .2, .36, .3));
    if (S === 'Ponytail') h.push(P('sph', out, 0, .3, -.52, .22), P('cap', hc, 0, -.02, -.68, .32, .4, .3, .25), P('cone', hc, 0, -.44, -.72, .26, .36, .24, PI + .1));
    if (S === 'Plaits') for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) h.push(P('sph', hc, s * (.46 + i * .015), -.16 - i * .17, .1, .24 - i * .02, .22, .24)); h.push(P('sph', out, s * .52, -.8, .1, .17, .1, .17), P('cone', hc, s * .52, -.92, .1, .16, .2, .16, PI)); }
    if (S === 'Bob') h.push(P('sph', hc, 0, -.12, -.14, 1.18, .82, 1), P('sph', hc, -.47, -.16, .1, .24, .56, .4), P('sph', hc, .47, -.16, .1, .24, .56, .4));
    if (S === 'Bun') h.push(P('sph', hc, 0, .62, -.2, .46, .4, .46), P('ring', out, 0, .5, -.17, .46, .46, .7, PI / 2 - .3));
    if (S === 'Curls') for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .52 - i * .037, r = Math.sqrt(Math.max(0, .34 - y * y * .9)) + .06, z = Math.sin(a) * r - .1; if (z > .28 && y < .3) continue; h.push(P('sph', hc, Math.cos(a) * r, y, z, .32)); }
    if (S === 'Short') h.push(P('sph', hc, 0, .06, -.2, 1.06, .9, .82), P('cone', hc, .12, .58, .1, .2, .26, .2, .3, 0, -.5));
    if (look.extra === 1) h.push(P('ring', '#3a2a2a', -.2, .01, .5, .34, .34, .3), P('ring', '#3a2a2a', .2, .01, .5, .34, .34, .3));
  }
  if (o.specs) h.push(P('ring', '#e0b04a', -.2, .1, .5, .3, .3, .3), P('ring', '#e0b04a', .2, .1, .5, .3, .3, .3));
  const hat = o.hat ?? look.hat;
  if (hat === 'flower') for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; h.push(P('sph', ['#ff8fa8', '#fff2c8', '#c79bff'][i % 3], Math.cos(a) * .5, .34 - Math.sin(a) * .08, Math.sin(a) * .5, .2, .16, .2)); }
  if (hat === 'circlet') h.push(P('ring', '#e9eef7', 0, .26, 0, 1.06, 1.06, .7, PI / 2 - .12), P('rock', '#9fe6ff', 0, .3, .54, .17, .22, .1));
  if (hat === 'antlers') for (const s of [-1, 1]) h.push(P('tap', '#c9b08a', s * .3, .74, 0, .09, .56, .09, 0, 0, -s * .4), P('tap', '#c9b08a', s * .5, .92, .02, .07, .32, .07, 0, 0, -s * 1.1), P('tap', '#c9b08a', s * .34, .98, .05, .07, .3, .07, 0, 0, s * .2));
  if (hat === 'tricorn') h.push(P('cyl', '#2e2b3a', 0, .47, -.02, 1.5, .1, 1.3), P('sph', '#2e2b3a', 0, .55, -.02, .96, .62, .96), P('box', '#2e2b3a', -.5, .62, .2, .9, .34, .08, 0, .8), P('box', '#2e2b3a', .5, .62, .2, .9, .34, .08, 0, -.8), P('box', '#2e2b3a', 0, .62, -.6, 1.1, .34, .08), P('sph', '#fff', 0, .66, .5, .2), P('cone', '#e0344a', .5, .95, -.2, .16, .8, .3, 0, 0, -.5));
  if (hat === 'cog') { h.push(P('cyl', '#3a3050', 0, .5, -.05, 1.35, .08, 1.35), P('tap', '#3a3050', 0, .86, -.05, .8, .7, .8), P('cyl', '#c2435e', 0, .62, -.05, .9, .14, .9), P('cyl', '#ffd873', .16, .72, .37, .42, .1, .42, PI / 2 - .1), P('cyl', '#5a3a1a', .16, .72, .4, .14, .1, .14, PI / 2 - .1)); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; h.push(P('box', '#ffd873', .16 + Math.cos(a) * .24, .72 + Math.sin(a) * .24, .37, .1, .1, .1, 0, 0, a)); } }
  if (hat === 'frill') { h.push(P('cyl', '#8f4a3a', 0, .32, -.34, 1.75, .1, 1.5, 1.25), P('cyl', '#f0b060', 0, .33, -.3, 1.4, .1, 1.15, 1.25)); for (const s of [-1, 1]) h.push(P('cone', '#fff6e0', s * .26, .72, .28, .14, .62, .14, .55)); h.push(P('cone', '#fff6e0', 0, .5, .46, .12, .3, .12, .8)); for (let i = 0; i < 9; i++) { const a = PI * i / 8; h.push(P('cone', '#fff6e0', Math.cos(a) * .88, .42 + Math.sin(a) * .72, -.38, .15, .22, .12, 0, 0, a - PI / 2)); } }
  if (hat === 'coral') for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.cos(a) * .46, z = Math.sin(a) * .46; h.push(P('cap', i % 2 ? '#ff7a8a' : '#ffb04a', x, .58, z, .11, .34, .11, z * .5, 0, -x * .5), P('sph', '#fffaf4', x * 1.16, .82, z * 1.16, .13), P('sph', '#ffd873', x, .38, z, .2)); }
  if (hat === 'wayfarer') { h.push(P('ring', '#8fd8ff', 0, .42, 0, 1.02, 1.02, .6, PI / 2)); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, y = .66 + i % 2 * .22; h.push(P('rock', i % 2 ? '#dff6ff' : '#ffe27a', Math.cos(a) * .5, y, Math.sin(a) * .5, .17, .24, .17), P('cyl', '#8fd8ff', Math.cos(a) * .5, (y + .42) / 2, Math.sin(a) * .5, .02, y - .42, .02)); } }
  if (hat === 'crown') for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; h.push(P('cone', '#ffe27a', Math.cos(a) * .46, .5, Math.sin(a) * .46, .16, .36, .16), P('rock', i % 2 ? '#fff' : '#9fe6ff', Math.cos(a) * .47, .72, Math.sin(a) * .47, .13), P('sph', '#f0c65a', Math.cos(a) * .47, .33, Math.sin(a) * .47, .36, .12, .36)); }
  if (hat === 'horns') for (const s of [-1, 1]) h.push(P('cone', '#ffc46a', s * .3, .72, .05, .2, .6, .2, -.3, 0, -s * .35), P('cone', '#e8694a', s * .3, .52, .05, .28, .2, .28, 0, 0, -s * .35));
  if (hat === 'quill') h.push(P('ico', '#fffaf0', .5, .95, -.05, .24, 1.2, .08, 0, 0, -.5), P('ico', '#8fb8ff', .58, 1.05, -.03, .12, .8, .09, 0, 0, -.5), P('cyl', '#28306a', 0, .4, 0, 1.04, .1, 1.04));
  if (hat === 'nemes') { h.push(P('half', '#3f6fc0', 0, .06, -.05, 1.2, 1.2, 1.2, -.12), P('ring', '#ffd873', 0, .3, -.02, 1.1, 1.1, 1, PI / 2 - .1), P('cone', '#ffd873', 0, .5, .5, .14, .34, .14), P('sph', '#e0344a', 0, .38, .56, .1)); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) h.push(P('box', i % 2 ? '#ffd873' : '#3f6fc0', s * (.54 + i * .015), .16 - i * .16, .02, .2, .17, .62)); }
  if (hat === 'astro') h.push(P('half', '#f4f4ff', 0, .06, -.08, 1.36, 1.32, 1.34, -.3), P('ring', '#e8794a', 0, .16, .02, 1.3, 1.3, .8, PI / 2 - .5), P('cyl', '#e8794a', -.66, .02, -.05, .34, .16, .34, 0, 0, PI / 2), P('cyl', '#e8794a', .66, .02, -.05, .34, .16, .34, 0, 0, PI / 2), P('cyl', '#d8dce6', .66, .5, -.05, .04, .7, .04), P('sph', '#ffd873', .66, .88, -.05, .14));
  if (hat === 'cupcake') { h.push(P('tap', '#8a5a3a', 0, .6, -.04, .96, .36, .96, PI), P('sph', '#ff9ac0', 0, .82, -.04, 1.06, .36, 1.06), P('sph', '#ff9ac0', 0, 1.02, -.04, .76, .32, .76), P('sph', '#ffb8d4', 0, 1.18, -.04, .46, .28, .46), P('sph', '#e0344a', 0, 1.38, -.04, .22)); for (let i = 0; i < 9; i++) h.push(P('sph', ['#ffe27a', '#8fd8ff', '#fff'][i % 3], Math.cos(i * 2.4) * .44, .9 + i % 3 * .1, Math.sin(i * 2.4) * .44 - .04, .09)); }
  if (HATS_[hat]) h.push(...HATS_[hat]());
  if (hat === 'witch') h.push(P('cyl', '#3b2f5e', 0, .42, -.02, 1.7, .07, 1.7), P('cone', '#4a3c78', 0, .85, -.04, .98, .9, .98), P('cone', '#4a3c78', .16, 1.3, -.08, .4, .6, .4, 0, 0, -.6), P('cyl', '#ffd873', 0, .5, -.02, 1, .12, 1));
  if (hat === 'bunny') for (const s of [-1, 1]) h.push(P('cap', '#e8d8e0', s * .22, .95, 0, .2, .55, .12, 0, 0, -s * .16), P('cap', '#ff9ab8', s * .22, .95, .05, .1, .45, .08, 0, 0, -s * .16));
  if (hat === 'laurel') for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + .26; h.push(P('ico', i % 2 ? '#5fae5a' : '#8fd07a', Math.cos(a) * .52, .36, Math.sin(a) * .52, .26, .13, .16, 0, -a, .5)); }
  if (hat === 'comet') h.push(P('rock', '#ffe27a', .1, .95, .1, .42), P('cone', '#8fd8ff', -.1, 1, -.35, .34, .9, .34, -1.5), P('cone', '#dff6ff', -.06, .98, -.25, .2, .7, .2, -1.5));
  if (hat === 'captain') h.push(P('cyl', '#28406a', 0, .52, -.04, .96, .22, .96), P('sph', '#fff', 0, .66, -.04, 1.12, .26, 1.12), P('sph', '#1d2c4a', 0, .43, .42, .7, .07, .44), P('sph', '#f0c65a', 0, .56, .46, .16));
  head.add(merge(h, soft));
  if (!o.animal) {
    const mk = cl => new T.MeshLambertMaterial({ map: faceTex(c('eyes'), look.extra === 2, cl), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    const face = new T.Mesh(faceGeo, mk(false)); face.scale.set(1, .96, .95); head.add(face); root.userData.face = [face, face.material, mk(true)];
  }
  b.add(head); root.add(b);
  let cape = null;
  if (!o.noCape) { const cg = new T.CylinderGeometry(.3, .56, 1, 12, 3, true, PI * .55, PI * .9); cape = grp(0, 1.34, -.02, merge([P(cg, o.cape || c('cape'), 0, -.5, 0, 1, 1, .9), P('ring', o.cape || c('cape'), 0, .02, .02, .54, .5, 1.6, PI / 2)], new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))); b.add(cape); }
  Object.assign(root.userData, { b, legs, arms, head, cape, t: Math.random() * 9 });
  if (BACKS[look.back] && !o.animal) { const k = BACKS[look.back]; if (k.parts) b.add(merge(k.parts(), soft)); if (k.wing) { const w = [-1, 1].map(s => grp(s * .1, 1.18, -.26, merge(k.wing(s), k.glow ? glowMat : soft))); b.add(...w); root.userData.wings = w; } if (cape) { cape.visible = false; } }
  return root;
}
function animHero(g, dt, speed, air, cast) {
  const u = g.userData; u.t += dt * (speed > .3 ? 4 + speed * 1.05 : 1.6); const s = Math.sin(u.t), k = Math.min(1, speed / 6);
  const L = (o, v) => o.rotation.x += (v - o.rotation.x) * Math.min(1, dt * 16);
  L(u.legs[0], air ? .5 : s * k * .95); L(u.legs[1], air ? -.4 : -s * k * .95);
  L(u.arms[0], cast ? -2.6 : air ? -2.2 : -s * k * .9); L(u.arms[1], cast ? -2.6 : air ? -2.2 : s * k * .9);
  u.b.position.y = speed > .3 ? Math.abs(s) * .07 * k : Math.sin(u.t) * .018; u.b.rotation.x = k * .1;
  if (u.wings) { const f = Math.sin(u.t * (air ? 2.4 : 1) + (air ? clock * 14 : 0)) * (air ? .7 : .2) + .25; u.wings[0].rotation.y = f; u.wings[1].rotation.y = -f; }
  if (u.cape) L(u.cape, .1 + k * .75 + (air ? .5 : 0) + Math.sin(u.t * .8) * .05);
  if (u.face) { u.bl = (u.bl || 2) - dt; u.face[0].material = u.face[u.bl < .12 ? 2 : 1]; if (u.bl < 0) u.bl = 2 + Math.random() * 3; }
}

const COATS = [['Silver', '#a9b4c2', '#eef2f6'], ['Snow', '#eef1f5', '#ffffff'], ['Russet', '#b0653a', '#f4dfc4'], ['Midnight', '#33364e', '#7d84a8'], ['Honey', '#d3a05a', '#fbeed2']];
function makeWolf(c1, c2, eye = '#ffd45e', o = {}) {
  const root = grp(), body = [P('cap', c1, 0, .78, -.05, .56, .62, .56, PI / 2), P('sph', c1, 0, .86, .42, .7, .74, .66), P('sph', c2, 0, .72, .54, .52, .56, .5)];
  if (o.wear === 'scarf') body.push(P('ring', '#d8324f', 0, 1.02, .5, .74, .66, 2, PI / 2 - .5), P('box', '#d8324f', .22, .74, .78, .16, .4, .05, .2));
  if (o.wear === 'garland') for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; body.push(P('sph', ['#ff8fa8', '#fff2c8', '#c79bff'][i % 3], Math.cos(a) * .37, 1.0 + Math.sin(a) * -.16, .5 + Math.sin(a) * .34, .17)); }
  const wr = WEARS[o.wear]?.(), wing = wr?.w; if (wr?.b) body.push(...wr.b);
  root.add(merge(body, soft));
  const legs = [[-.18, .42], [.18, .42], [-.18, -.42], [.18, -.42]].map(([x, z]) => { const g = grp(x, .66, z, merge([P('cap', c1, 0, -.22, 0, .19, .3, .2), P('sph', c2, 0, -.56, .05, .22, .18, .3)], soft)); root.add(g); return g; });
  const hp = [P('sph', c1, 0, 0, 0, .62, .56, .58), P('sph', c2, 0, -.1, .28, .32, .26, .5), P('sph', c2, -.18, -.08, .12, .3, .32, .34), P('sph', c2, .18, -.08, .12, .3, .32, .34), P('sph', '#22181c', 0, -.02, .53, .12, .1, .1),
    P('cone', c1, -.19, .36, -.04, .24, .38, .14, 0, 0, .15), P('cone', c1, .19, .36, -.04, .24, .38, .14, 0, 0, -.15), P('cone', '#efb3ae', -.19, .34, .02, .13, .24, .08, 0, 0, .15), P('cone', '#efb3ae', .19, .34, .02, .13, .24, .08, 0, 0, -.15)];
  if (wr?.h) hp.push(...wr.h); if (wing) root.add(...[-1, 1].map(s => grp(s * .2, 1.05, .05, merge(wing(s), soft))));
  const head = grp(0, 1.24, .74, merge(hp, soft)), e = [];
  for (const s of [-1, 1]) e.push(P('sph', eye, s * .15, .06, .235, .12, .13, .08), P('sph', '#17121a', s * .15, .06, .27, .06, .09, .05));
  head.add(merge(e, glowMat, false)); root.add(head);
  const tail = grp(0, .92, -.56, merge([P('cap', c1, 0, .1, -.26, .26, .36, .26, -1.1), P('sph', c2, 0, .22, -.52, .24, .24, .3)], soft)); root.add(tail);
  root.userData = { legs, head, tail, t: 0 }; return root;
}
function animWolf(g, dt, speed, howl) {
  const u = g.userData; u.t += dt * (speed > .3 ? 5 + speed : 2); const k = Math.min(1, speed / 5);
  u.legs.forEach((l, i) => l.rotation.x = Math.sin(u.t + (i === 0 || i === 3 ? 0 : PI)) * k * .85);
  u.tail.rotation.y = Math.sin(u.t * (speed > .3 ? 1 : 3)) * .4; u.head.rotation.x += ((howl ? -.95 : Math.sin(u.t * .5) * .06) - u.head.rotation.x) * Math.min(1, dt * 7);
}

const ghostMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .93 });
function makeFoe(kind) {
  if (kind === 'howl') { const w = makeWolf('#2b2350', '#5a4aa0', '#8ff5ff'); w.scale.setScalar(2.1); w.userData.kind = 'wolf'; return w; }
  const g = grp(), eyes = [], b = []; g.userData.kind = 'float';
  if (kind === 'knight') {
    b.push(P('hex', '#6fa9d0', 0, 1.7, 0, 1.9, 1.7, 1.2), P('rock', '#cdeefa', 0, 1.9, .5, .9, 1, .5), P('box', '#5a8fb8', 0, 3, 0, .95, .9, .9), P('cone', '#d9f4ff', 0, 3.75, 0, .7, .8, .7), P('cone', '#d9f4ff', -.5, 3.45, 0, .3, .8, .3, 0, 0, .5), P('cone', '#d9f4ff', .5, 3.45, 0, .3, .8, .3, 0, 0, -.5));
    for (const s of [-1, 1]) b.push(P('rock', '#a9dcf2', s * 1.15, 2.4, 0, 1), P('cyl', '#5a8fb8', s * 1.25, 1.5, .1, .42, 1.3, .42), P('hex', '#46759c', s * .45, .45, 0, .6, .95, .7));
    b.push(P('box', '#e8fbff', 1.35, 2, .85, .16, 3, .3), P('box', '#46759c', 1.35, .95, .85, .7, .14, .3));
    eyes.push(P('box', '#fff', -.2, 3.05, .46, .22, .1, .05), P('box', '#fff', .2, 3.05, .46, .22, .1, .05)); g.userData.kind = 'stand';
  } else if (kind === 'crow') {
    b.push(P('sph', '#2f3a5e', 0, 1.9, 0, 1.7, 1.8, 2.1, .3), P('sph', '#3b4a78', 0, 3, .6, 1.1), P('cone', '#f2a742', 0, 2.95, 1.35, .4, .8, .36, PI / 2), P('sph', '#6d82b8', 0, 1.7, .55, 1.2, 1.3, 1.2), P('box', '#2f3a5e', 0, 1.5, -1.4, .9, .12, 1.3, -.4));
    for (const s of [-1, 1]) { eyes.push(P('sph', '#ffe35a', s * .34, 3.15, .98, .26, .26, .16), P('sph', '#17121a', s * .35, 3.15, 1.06, .12)); b.push(P('cyl', '#f2a742', s * .35, .5, 0, .1, 1, .1), P('box', '#f2a742', s * .35, .05, .15, .35, .08, .5)); const w = grp(s * .75, 2.3, 0, merge([0, 1, 2, 3].map(i => P('sph', i % 2 ? '#2f3a5e' : '#4d61a0', s * (.6 + i * .34), -.14 * i, -.15 * i, 1.3, .16, .75 - i * .08, 0, s * -.3)))); g.add(w); (g.userData.wings ||= []).push(w); }
  } else {
    const big = kind === 'hush', c = big ? ['#2a2148', '#43357a', '#17122c'] : kind === 'frost' ? ['#4a78a8', '#8cc4e0', '#335a86'] : kind === 'cloud' ? ['#6a62a8', '#b0a4e0', '#4a4488'] : ['#3d3560', '#6a5a9a', '#2a2446'];
    b.push(P('sph', c[0], 0, 1.35, 0, 1.3, 1.4, 1.2), P('cone', c[0], 0, .62, 0, 1.25, 1.1, 1.15, PI), P('cone', c[1], -.42, 2.02, 0, .34, .6, .3, 0, 0, .4), P('cone', c[1], .42, 2.02, 0, .34, .6, .3, 0, 0, -.4));
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.push(P('cone', c[i % 2 ? 1 : 2], Math.cos(a) * .44, .62, Math.sin(a) * .44, .34, .8, .34, PI)); }
    for (const s of [-1, 1]) { b.push(P('sph', c[2], s * .74, 1.15, .22, .32, .5, .32, 0, 0, s * .5)); eyes.push(P('sph', big ? '#ffd9f0' : '#fff3b0', s * .26, 1.45, .55, .27, .36, .14)); if (!big) eyes.push(P('sph', '#17121a', s * .24, 1.43, .62, .12, .18, .06)); }
    if (big) { for (let i = 0; i < 30; i++) { const a = R(0, 628) / 100, y = R(5, 19) / 10; eyes.push(P('rock', '#e9dcff', Math.cos(a) * .72, y, Math.sin(a) * .66, .05)); } g.scale.setScalar(2.3); }
  }
  g.add(merge(b, kind === 'knight' || kind === 'crow' ? flat : ghostMat), merge(eyes, glowMat, false)); g.userData.t = Math.random() * 9; return g;
}
function animFoe(g, dt) { const u = g.userData; if (u.kind === 'wolf') return animWolf(g, dt, 0); u.t += dt; const c = g.children; const y = u.kind === 'float' ? Math.sin(u.t * 2) * .13 + .15 : Math.sin(u.t * 1.6) * .03; for (const k of c) if (!(u.wings || []).includes(k)) k.position.y = y; (u.wings || []).forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (.2 + Math.sin(u.t * 3) * .35)); }

dotTex.keep = 1; for (const g of Object.values(G)) g.keep = 1;
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); }; // older iPads
function sprite(text, o = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), f = `700 ${o.px || 44}px "Alegreya Sans", sans-serif`; x.font = f;
  c.width = x.measureText(text).width + 48; c.height = (o.px || 44) + 32; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (o.bg) { x.fillStyle = o.bg; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 22); x.fill(); } else { x.shadowColor = '#0a2428'; x.shadowBlur = 9; x.lineWidth = 7; x.strokeStyle = '#0f3038'; x.strokeText(text, c.width / 2, c.height / 2); }
  x.fillStyle = o.col || '#fff'; x.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); const k = (o.h || .62) / c.height; s.scale.set(c.width * k, c.height * k, 1); return s;
}
function decal(text, w, col) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = col; x.font = '800 66px "Alegreya Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 68); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; return m; }

// scenery parts, returned as arrays so many can merge together
const at = (parts, x, y, z, s = 1, ry = 0) => { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(s, s, s)); return parts.map(p => ({ ...p, m: m.clone().multiply(p.m) })); };
const PROPS = {
  oak: (a, b) => [P('tap', '#7a4e34', 0, 1.1, 0, .7, 2.4, .7), P('ico', a, 0, 3.2, 0, 3, 2.5, 3), P('ico', b, .9, 2.8, .5, 1.9, 1.6, 1.9), P('ico', b, -.8, 3.7, -.3, 1.9, 1.7, 1.9)],
  pine: (a, b) => [P('tap', '#6b4a3a', 0, .6, 0, .5, 1.3, .5), P('cone', a, 0, 1.9, 0, 2.6, 2.1, 2.6), P('cone', b, 0, 2.9, 0, 2.1, 1.9, 2.1), P('cone', a, 0, 3.9, 0, 1.4, 1.7, 1.4)],
  spire: (a, b) => [P('tap', '#3d3358', 0, 2.2, 0, .7, 4.6, .7), P('ico', a, 0, 5, 0, 3, 3.4, 3), P('ico', b, .7, 4.2, .6, 2, 1.8, 2), P('ico', a, -.6, 6.2, 0, 1.8, 2, 1.8)],
  shroom: (a, s = '#f6e8d2') => [P('tap', s, 0, .5, 0, .42, 1.1, .42), P('half', a, 0, .85, 0, 1.6, 1.3, 1.6), P('ico', '#fff6e4', .35, 1.38, .3, .24, .1, .24), P('ico', '#fff6e4', -.4, 1.32, .1, .3, .12, .3), P('ico', '#fff6e4', .02, 1.33, -.45, .24, .1, .24)],
  rock: a => [P('rock', a, 0, .3, 0, 1.5, 1.1, 1.2, .3, .5), P('rock', a, .7, .15, .3, .7, .6, .7)],
  lamp: () => [P('tap', '#4a3a3a', 0, 1.1, 0, .16, 2.3, .16), P('box', '#4a3a3a', .25, 2.2, 0, .6, .08, .08), P('cone', '#4a3a3a', .5, 2.12, 0, .4, .2, .4)],
  flower: a => [P('cyl', '#4f8a4a', 0, .16, 0, .04, .34, .04), P('ico', a, 0, .36, 0, .22, .13, .22), P('rock', '#ffe08a', 0, .42, 0, .09)],
  crystal: a => [P('hex', a, 0, .9, 0, .55, 2, .55, .1), P('hex', a, .45, .5, .1, .4, 1.2, .4, .1, 0, -.4), P('hex', a, -.4, .4, .2, .34, 1, .34, .2, 0, .5)],
  island: (r, a, b, deep) => [P('cyl', a, 0, -.3, 0, r * 2, .6, r * 2), P(new T.CylinderGeometry(1, .55, 1, 9), b, 0, -.6 - deep * .2, 0, r * .98, deep * .4, r * .98), P(new T.CylinderGeometry(.55, .08, 1, 9), b, 0, -.6 - deep * .7, 0, r * .95, deep * .6, r * .95, 0, .3)],
};
function makeDoor(col, glow) { const g = grp(0, 0, 0, merge([P('box', '#5b3a28', -1.05, 1.5, 0, .35, 3, .5), P('box', '#5b3a28', 1.05, 1.5, 0, .35, 3, .5), P(new T.TorusGeometry(1.05, .2, 8, 18, PI), '#6e4830', 0, 3, 0), P('sph', '#f0c65a', 0, 4.15, .05, .32)])); const sh = new T.Shape(); sh.moveTo(-.95, 0); sh.lineTo(-.95, 3); sh.absarc(0, 3, .95, PI, 0, true); sh.lineTo(.95, 0); const p = new T.Mesh(new T.ShapeGeometry(sh, 16), new T.MeshBasicMaterial({ color: glow })); p.position.z = -.02; p.material.side = T.DoubleSide; g.add(p); const leaf = merge([P('box', col, 0, 1.5, .08, 1.9, 3, .14), P('cyl', col, 0, 3, .08, 1.9, .14, 1.9, PI / 2), P('sph', '#f0c65a', .65, 1.6, .22, .2), P('box', '#3a2a22', 0, .8, .17, 1.7, .12, .03), P('box', '#3a2a22', 0, 2.5, .17, 1.7, .12, .03)]); g.add(leaf); g.userData = { leaf }; return g; }
Object.hasOwn ||= (o, k) => Object.prototype.hasOwnProperty.call(o, k); // for iPads that have not been updated

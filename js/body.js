// People. One jointed mesh each: a shaped head, hair in locks, hands with fingers, cloth that folds.
// The poses elsewhere turn u.b, u.head, u.arms and u.legs, and settle() works out the knees and elbows.
const RAD = PI / 180, TUBE = { S: V3(), F: V3(), T: V3(), O: V3() }; function V3(x = 0, y = 0, z = 0) { return new T.Vector3(x, y, z); }
const HUES = new Map(), hue = h => { if (Array.isArray(h)) return h; let c = HUES.get(h); if (!c) { const k = new T.Color(h); HUES.set(h, c = [k.r, k.g, k.b]); } return c; };
const shade = (c, k) => { c = hue(c); return [c[0] * k, c[1] * k, c[2] * k]; }, blend = (a, b, t) => { a = hue(a); b = hue(b); t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const ease3 = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, bell = (v, c, w) => { v = (v - c) / w; return Math.exp(-v * v); };
const grain = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };

// weave, strands and mottling, one in each colour of a small repeating picture
const detTex = (() => {
  const n = 256, d = new Uint8Array(n * n * 4), noise = (s, k) => { const g = Array.from({ length: k * k }, (_, i) => grain(i + s * 977)), f = t => t * t * (3 - 2 * t); return (x, y) => { x *= k / n; y *= k / n; const a = Math.floor(x), b = Math.floor(y), u = f(x - a), v = f(y - b), q = (i, j) => g[(j % k) * k + i % k]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; }; };
  const n1 = noise(1, 8), n2 = noise(2, 24), n3 = noise(3, 90), col = Array.from({ length: n }, (_, i) => grain(i * 3.3) * .5 + grain(Math.floor(i / 3)) * .3 + grain(Math.floor(i / 9)) * .2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, w = ((x >> 2) + (y >> 2)) % 2 ? Math.sin((x % 4 + .5) / 4 * PI) : Math.sin((y % 4 + .5) / 4 * PI), wob_ = (x + Math.round(Math.sin(y / n * PI * 4) * 3) + n) % n;
    d[i] = 255 * (.18 + w * .5 + n3(x, y) * .2); d[i + 1] = 255 * (col[wob_] * .8 + n2(x, y) * .2); d[i + 2] = 255 * (n1(x, y) * .4 + n2(x, y) * .35 + n3(x, y) * .25); d[i + 3] = 255;
  }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.keep = 1; return t;
})();
const rimLight = { value: new T.Color('#dfeaff').multiplyScalar(.5) };
// aK: weave, strands, mottling, roughness
const bodyMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
bodyMat.onBeforeCompile = s => {
  s.uniforms.uDet = { value: detTex }; s.uniforms.uRim = rimLight;
  s.vertexShader = 'attribute vec4 aK; varying vec4 vK; varying vec2 vD;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vD = uv;');
  s.fragmentShader = 'uniform sampler2D uDet; uniform vec3 uRim; varying vec4 vK; varying vec2 vD;\n' + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 dt = texture2D(uDet, vD).rgb - .5; float dm = dot(dt, vK.xyz); diffuseColor.rgb *= max(.3, 1. + dm);')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vK.w - dt.g * vK.y * .5, .12, 1.);')
    .replace('#include <opaque_fragment>', `float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      outgoingLight += (diffuseColor.rgb * .8 + .06) * uRim * fr * (.55 + .45 * normal.y);
      #if NUM_DIR_LIGHTS > 0
        float nl = dot(normal, directionalLights[0].direction), sk = step(vK.x + vK.y, .01) * vK.z;
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(.5, .13, .07) * exp(-nl * nl * 9.) * sk * .28;
      #endif
      #include <opaque_fragment>`);
};
bodyMat.keep = 1;
const KIND = { cloth: [.42, 0, .12, .92], wool: [.3, 0, .5, 1], skin: [0, 0, .16, .56], hair: [0, .85, .1, .5], fur: [0, .55, .45, .85], hide: [.05, 0, .4, .62], metal: [.02, 0, .1, .28], plain: [.02, 0, .14, .72], gloss: [.02, 0, 0, .16] };

// ---------- building ----------
class Flesh {
  constructor(q = 1) { this.l = []; this.n = 0; this.q = q; } // q: how fine
  // a surface of (nu + 1) x (nv + 1) points. wrap: the first and last columns meet
  grid(nu, nv, f, o) {
    if (this.q < 1 && !o.raw) { nu = Math.max(5, Math.round(nu * this.q)); nv = Math.max(4, Math.round(nv * this.q)); }
    const w = nu + 1, N = w * (nv + 1), p = new Float32Array(N * 3), n = new Float32Array(N * 3), uv = new Float32Array(N * 2), ix = [], [su, sv] = o.rep || [1, 1];
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const q = f(i / nu, j / nv); p[k * 3] = q[0]; p[k * 3 + 1] = q[1]; p[k * 3 + 2] = q[2]; uv[k * 2] = i / nu * su; uv[k * 2 + 1] = j / nv * sv; if (i < nu && j < nv) o.flip ? ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1) : ix.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
    if (o.wrap !== false) for (let j = 0; j <= nv; j++) { const a = j * w * 3, b = a + nu * 3; for (let q = 0; q < 3; q++) n[a + q] = n[b + q] = n[a + q] + n[b + q]; }
    if (o.poles) for (const j of [0, nv]) { let s = [0, 0, 0]; for (let i = 0; i <= nu; i++) for (let q = 0; q < 3; q++) s[q] += n[(j * w + i) * 3 + q]; for (let i = 0; i <= nu; i++) for (let q = 0; q < 3; q++) n[(j * w + i) * 3 + q] = s[q]; }
    for (let k = 0; k < N; k++) { const l = Math.hypot(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]) || 1; n[k * 3] /= l; n[k * 3 + 1] /= l; n[k * 3 + 2] /= l; }
    return this.put(p, n, uv, ix, o, w);
  }
  put(p, n, uv, ix, o, w = 0) {
    const N = p.length / 3, c = new Float32Array(N * 3), k = new Float32Array(N * 4), si = new Uint8Array(N * 4), sw = new Float32Array(N * 4), K = Array.isArray(o.kind) ? o.kind : KIND[o.kind || 'plain'], P0 = V3(), nu = Math.max(1, w - 1), nv = w ? N / w - 1 : 1, nm = o.m && new T.Matrix3().getNormalMatrix(o.m);
    const fixed = typeof o.col !== 'function' && hue(o.col);
    for (let i = 0; i < N; i++) {
      const u = w ? i % w / nu : 0, v = w ? Math.floor(i / w) / nv : 0, q = i * 3, h = fixed || o.col(u, v, p[q], p[q + 1], p[q + 2]); c.set(hue(h), q); k.set(o.kinds ? KIND[o.kinds(u, v, p[q + 1])] : K, i * 4);
      if (o.m) { P0.set(p[q], p[q + 1], p[q + 2]).applyMatrix4(o.m).toArray(p, q); P0.set(n[q], n[q + 1], n[q + 2]).applyMatrix3(nm).normalize().toArray(n, q); }
      const b = typeof o.b === 'function' ? o.b(p[q], p[q + 1], p[q + 2], v) : o.b; if (typeof b === 'number') { si[i * 4] = b; sw[i * 4] = 1; } else { let t = 0; for (let j = 0; j < b.length; j += 2) t += b[j + 1]; for (let j = 0; j < b.length; j += 2) { si[i * 4 + j / 2] = b[j]; sw[i * 4 + j / 2] = b[j + 1] / t; } }
    }
    this.l.push({ p, n, uv, ix, c, k, si, sw }); this.n += N; return this;
  }
  // a tube along a path of [x, y, z, half width, half depth]. Its front faces o.out, or +z
  tube(path, seg, steps, o) {
    if (this.q < 1) { seg = Math.max(4, Math.round(seg * this.q)); if (!o.hard && steps > 4) steps = Math.max(4, Math.round(steps * this.q)); }
    const { S, F, T: D, O } = TUBE, L = path.length - 1, at = (t, a) => { const i = Math.min(L - 1, Math.floor(t * L)), f = t * L - i, p = j => path[Math.max(0, Math.min(L, j))][a] ?? path[Math.max(0, Math.min(L, j))][3], p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2); return o.hard ? p1 + (p2 - p1) * f : .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); };
    const R_ = []; for (let j = 0; j <= steps; j++) { const t = o.at ? o.at[j] : j / steps, e = 1e-3, c = [0, 1, 2].map(a => at(t, a)); D.set(...[0, 1, 2].map(a => at(Math.min(1, t + e), a) - at(Math.max(0, t - e), a))).normalize(); o.out ? O.set(...o.out(c)) : O.set(0, 0, 1); S.crossVectors(D, O).normalize(); if (o.flat) { S.set(1, 0, 0); F.set(0, 0, 1); } else F.crossVectors(S, D).normalize(); R_.push([c, S.toArray(), F.toArray(), Math.max(0, at(t, 3)), Math.max(0, at(t, 4)), t]); }
    const m = o.r, sq = o.sq || 1; return this.grid(seg, steps, (u, v) => { const [c, s, f, a, b, t] = R_[Math.round(v * steps)], g = u * PI * 2, k = m ? m(g, t) : 1, x = Math.sin(g), z = Math.cos(g), X = sq === 1 ? x : Math.sign(x) * Math.abs(x) ** sq, Z_ = sq === 1 ? z : Math.sign(z) * Math.abs(z) ** sq; return [0, 1, 2].map(q => c[q] + s[q] * X * a * k + f[q] * Z_ * b * k); }, { ...o, raw: 1 });
  }
  // parts made the old way: hats, glasses, wings and animal faces
  parts(list, b, m, kind = 'plain') { for (const q of list) { const g = q.g.index ? q.g : q.g.clone(), M = m ? new T.Matrix4().multiplyMatrices(m, q.m) : q.m, N = g.attributes.position.count, ix = g.index ? [...g.index.array] : Array.from({ length: N }, (_, i) => i); if (M.determinant() < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; const uv = g.attributes.uv ? new Float32Array(g.attributes.uv.array) : new Float32Array(N * 2); this.put(new Float32Array(g.attributes.position.array), new Float32Array(g.attributes.normal.array), uv, ix, { col: q.color, b, m: M, kind: q.k || kind }); } return this; }
  mesh(bones, root, mat = bodyMat) {
    const g = new T.BufferGeometry(), N = this.n, A = { position: [new Float32Array(N * 3), 3, 'p'], normal: [new Float32Array(N * 3), 3, 'n'], uv: [new Float32Array(N * 2), 2, 'uv'], color: [new Float32Array(N * 3), 3, 'c'], aK: [new Float32Array(N * 4), 4, 'k'], skinIndex: [new Uint8Array(N * 4), 4, 'si'], skinWeight: [new Float32Array(N * 4), 4, 'sw'] }; let o = 0, t = 0; const ix = new (N > 65535 ? Uint32Array : Uint16Array)(this.l.reduce((s, l) => s + l.ix.length, 0));
    for (const l of this.l) { for (const [a, s, k] of Object.values(A)) a.set(l[k], o * s); for (let i = 0; i < l.ix.length; i++) ix[t++] = l.ix[i] + o; o += l.p.length / 3; }
    for (const [k, [a, s]] of Object.entries(A)) g.setAttribute(k, new T.BufferAttribute(a, s)); g.setIndex(new T.BufferAttribute(ix, 1));
    const m = new T.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; root.add(m); root.updateMatrixWorld(true); m.bind(new T.Skeleton(bones)); m.boundingSphere = new T.Sphere(V3(0, 1.15, 0), 2.4); g.boundingSphere = m.boundingSphere; return m;
  }
}

// ---------- heads, in units where the skull is about 1 tall ----------
function skull(lon, lat, h = 0) { const cl = Math.cos(lat), dx = Math.sin(lon) * cl, dy = Math.sin(lat), dz = Math.cos(lon) * cl, t = Math.max(0, -dy), fr = Math.max(0, dz); let x = dx * (.418 + h), y = dy * (.5 + h), z = dz * (.46 + h) * (dz < 0 && dy > 0 ? 1.05 : 1); x *= 1 - .3 * t ** 2.5; if (dz < 0) z *= 1 - .5 * t; z += .15 * t ** 2.2 * (.4 + fr); return [x, y, z]; }
function facePt(lon, lat, h = 0) {
  const p = skull(lon, lat, h), [x, y] = p; if (p[2] < .05) return p; const ax = Math.abs(x), k = ease3(.05, .25, p[2]);
  p[2] += k * (-.04 * bell(ax, .165, .1) * bell(y, 0, .075) + .014 * bell(y, .115, .05) * bell(ax, .14, .16) + (bell(ax, 0, .034 + .012 * ease3(0, -.12, y)) * (.026 * ease3(.1, -.02, y) + .066 * bell(y, -.118, .052)) + .02 * bell(ax, .04, .022) * bell(y, -.145, .026)) + .02 * bell(ax, 0, .085) * bell(y, -.255, .035) - .014 * bell(ax, 0, .1) * bell(y, -.325, .028) + .018 * bell(ax, 0, .08) * bell(y, -.42, .06) + .022 * bell(ax, .235, .1) * bell(y, -.14, .1));
  return p;
}
const LONS = s => { s = s * 2 - 1; return PI * Math.sign(s) * Math.abs(s) ** 1.4; }, LATS = v => (v * 180 - 90) * RAD;
// the painted part of a face. Drawn upside down, because row 0 of the picture is the chin
function faceTex(eye, freckles, closed, brow = '#5b3420', n = 512) {
  const key = [eye, freckles, closed, brow, n].join(); if (FACES[key]) return FACES[key];
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.setTransform(n / .84, 0, 0, n / .92, n / 2, .5 * n / .92); x.lineCap = 'round'; x.lineJoin = 'round';
  const glow_ = (a, b, r, col, sy = 1) => { x.save(); x.translate(a, b); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col); g.addColorStop(.45, col.replace(/[\d.]+\)$/, v => parseFloat(v) * .6 + ')')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); };
  glow_(0, -.13, .11, 'rgba(214,92,74,.16)', .8); glow_(.02, -.105, .025, 'rgba(255,240,225,.35)');
  for (const s of [-1, 1]) {
    glow_(s * .25, -.135, .13, 'rgba(226,84,74,.3)', .8); glow_(s * .165, .01, .14, 'rgba(110,50,40,.2)', .75); glow_(s * .032, -.168, .02, 'rgba(70,20,16,.62)', .55);
    x.save(); x.translate(s * .165, 0); x.scale(s, 1);
    const top = (k = 0) => { x.moveTo(-.082, -.02); x.bezierCurveTo(-.06, .05 + k, .035, .075 + k, .09, .006 + k * .3); }, eye_ = () => { x.beginPath(); top(); x.bezierCurveTo(.06, -.045, -.03, -.058, -.082, -.02); };
    if (closed) { x.strokeStyle = 'rgba(40,20,18,.95)'; x.lineWidth = .013; x.beginPath(); x.moveTo(-.08, -.016); x.bezierCurveTo(-.04, -.052, .04, -.055, .092, -.008); x.stroke(); x.lineWidth = .007; for (const [a, b] of [[.05, -.036], [.075, -.022], [.094, -.008]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + .022, b - .02); x.stroke(); } x.strokeStyle = 'rgba(100,45,38,.4)'; x.beginPath(); x.moveTo(-.07, .02); x.bezierCurveTo(-.03, .055, .04, .055, .085, .02); x.stroke(); }
    else {
      x.save(); eye_(); x.clip(); const w = x.createLinearGradient(0, .05, 0, -.05); w.addColorStop(0, '#b9bccb'); w.addColorStop(.42, '#f4f3f3'); w.addColorStop(1, '#fbf6f3'); x.fillStyle = w; x.fillRect(-.1, -.1, .22, .22); glow_(-.078, -.018, .022, 'rgba(214,110,104,.8)');
      const K = new T.Color(eye), ix = .004 - s * .003, iy = .004, iris = x.createRadialGradient(ix, iy - .016, .004, ix, iy, .051), h = k => '#' + K.clone().multiplyScalar(k).getHexString(); iris.addColorStop(0, h(1.9)); iris.addColorStop(.5, h(1.15)); iris.addColorStop(.82, h(.6)); iris.addColorStop(1, h(.18)); x.fillStyle = iris; x.beginPath(); x.arc(ix, iy, .051, 0, 7); x.fill();
      x.lineWidth = .0022; for (let i = 0; i < 34; i++) { const a = i / 34 * PI * 2; x.strokeStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'; x.beginPath(); x.moveTo(ix + Math.cos(a) * .022, iy + Math.sin(a) * .022); x.lineTo(ix + Math.cos(a) * .043, iy + Math.sin(a) * .043); x.stroke(); }
      x.fillStyle = '#0d090b'; x.beginPath(); x.arc(ix, iy, .0225, 0, 7); x.fill(); const lid = x.createLinearGradient(0, .066, 0, .012); lid.addColorStop(0, 'rgba(24,12,20,.72)'); lid.addColorStop(1, 'rgba(24,12,20,0)'); x.fillStyle = lid; x.fillRect(-.1, .01, .22, .08);
      x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.ellipse(ix - s * .017, iy + .021, .0125, .0145, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(ix + s * .017, iy - .023, .0068, 0, 7); x.fill(); x.restore();
      x.fillStyle = 'rgba(32,16,15,.96)'; x.beginPath(); top(); x.lineTo(.108, .026); x.bezierCurveTo(.045, .1, -.06, .072, -.088, -.018); x.closePath(); x.fill(); x.strokeStyle = 'rgba(32,16,15,.95)'; x.lineWidth = .0068; for (const [a, b, d, e] of [[.09, .01, .122, .03], [.078, .026, .108, .052], [.058, .043, .08, .074]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + d) / 2 + .008, (b + e) / 2 - .003, d, e); x.stroke(); }
      x.strokeStyle = 'rgba(92,42,36,.55)'; x.lineWidth = .0055; x.beginPath(); x.moveTo(.09, .002); x.bezierCurveTo(.06, -.047, -.03, -.06, -.078, -.024); x.stroke(); x.strokeStyle = 'rgba(110,52,42,.42)'; x.lineWidth = .006; x.beginPath(); x.moveTo(-.072, .034); x.bezierCurveTo(-.03, .092, .05, .098, .1, .046); x.stroke();
    }
    const B = '#' + new T.Color(brow).multiplyScalar(.62).getHexString(); x.fillStyle = B; x.globalAlpha = .5; x.beginPath(); x.moveTo(-.082, .118); x.bezierCurveTo(-.03, .152, .05, .158, .112, .112); x.bezierCurveTo(.05, .138, -.03, .13, -.078, .1); x.closePath(); x.fill(); x.globalAlpha = .75; x.strokeStyle = B; x.lineWidth = .0045; for (let i = 0; i < 22; i++) { const t = i / 21, a = -.08 + t * .185, b = .103 + Math.sin(t * 2.5) * .033 - t * t * .012; x.beginPath(); x.moveTo(a, b); x.lineTo(a + .014 + t * .008, b + .018 - t * .02); x.stroke(); } x.globalAlpha = 1; x.restore();
  }
  // mouth
  const my = -.262, up = 'rgba(176,60,62,.62)', lo = 'rgba(204,84,80,.6)'; x.fillStyle = up; x.beginPath(); x.moveTo(-.088, my + .012); x.bezierCurveTo(-.05, my + .022, -.03, my + .034, -.014, my + .03); x.quadraticCurveTo(0, my + .022, .014, my + .03); x.bezierCurveTo(.03, my + .034, .05, my + .022, .088, my + .012); x.quadraticCurveTo(0, my - .02, -.088, my + .012); x.fill();
  x.fillStyle = lo; x.beginPath(); x.moveTo(-.088, my + .012); x.quadraticCurveTo(0, my - .022, .088, my + .012); x.bezierCurveTo(.05, my - .044, -.05, my - .044, -.088, my + .012); x.fill(); glow_(0, my - .02, .03, 'rgba(255,226,216,.5)', .35);
  x.strokeStyle = 'rgba(96,26,30,.85)'; x.lineWidth = .0072; x.beginPath(); x.moveTo(-.093, my + .017); x.quadraticCurveTo(0, my - .022, .093, my + .017); x.stroke(); glow_(-.1, my + .018, .016, 'rgba(110,40,34,.4)'); glow_(.1, my + .018, .016, 'rgba(110,40,34,.4)'); glow_(0, my - .06, .05, 'rgba(110,50,40,.2)', .4);
  if (freckles) for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, a = s * (.03 + grain(i) * .25), b = -.05 - grain(i + 50) * .14; x.fillStyle = `rgba(140,72,40,${.3 + grain(i + 9) * .35})`; x.beginPath(); x.arc(a, b, .0045 + grain(i + 70) * .0045, 0, 7); x.fill(); }
  const D = x.getImageData(0, 0, n, n).data, d = new Uint8Array(D.buffer); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 196; d[i + 1] = 120; d[i + 2] = 96; }
  const t = new T.DataTexture(d, n, n); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.keep = 1; FACES[key] = t;
  const K = Object.keys(FACES); if (K.length > 56) { FACES[K[0]].dispose(); delete FACES[K[0]]; } // one still in use is simply sent to the screen again
  return t;
}
const faceGeo = (() => { // the front of the head, a hair's breadth proud of it
  const nu = 44, nv = 40, p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = facePt(LONS(.2 + .6 * i / nu), (-74 + 116 * j / nv) * RAD, .0035); p.push(...q); uv.push((q[0] + .42) / .84, (q[1] + .5) / .92); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.keep = 1; return g;
})();

// ---------- hair ----------
function growHair(F, style, hc, tie, b, m, lo) {
  const dir = (lon, lat, h) => skull(lon * RAD, lat * RAD, h), out = c => [c[0], c[1] * .35, c[2]], tone_ = i => .86 + grain(i * 1.7) * .3; let n = 0;
  const lock = (path, w, th = w * .45, o = {}) => { const i = ++n, k = tone_(i), L = path.length - 1; F.tube(path.map((p, j) => { const t = j / L, f = o.blunt ? (j === L ? .55 : 1) : t > .55 ? 1 - ((t - .55) / .45) ** 1.6 * .92 : .7 + t * .55; return [...p, w * f, th * f]; }), lo ? 5 : 7, o.steps || (lo ? 6 : 10), { out: o.out || out, b, m, kind: 'hair', rep: [.35, 1.4], col: (u, v) => shade(hc, k * (.72 + .28 * ease3(0, .35, v) + .16 * v) * (.88 + .12 * Math.cos(u * PI * 2))) }); };
  // the scalp: below the hairline it dips under the skin
  const short = style === 'Short', line = a => { a = Math.abs(a); return a < 50 ? 37 - a * .08 : a < 78 ? 33 - (a - 50) * .75 : a < 98 ? 12 - (a - 78) * 1.1 : -10 - (a - 98) * (short ? .5 : .62); };
  F.grid(lo ? 30 : 48, lo ? 20 : 30, (u, v) => { const lon = u * 360 - 180, lat = -62 + v * 152, k = ease3(-3, 7, lat - line(lon)), g = Math.sin(lon * .42 + Math.sin(lat * .06) * 1.5) * .006; return dir(lon, lat, k * (.052 + g + .012 * ease3(20, 70, lat)) - (1 - k) * .03); }, { b, m, kind: 'hair', rep: [6, 1], poles: 1, col: (u, v) => shade(hc, (.66 + .34 * ease3(1, .72, v) * (.85 + .3 * grain(Math.round(u * 48)))) * (v > .97 ? .8 : 1)) });
  const curl = style === 'Curls', part = 12;
  if (!curl) for (const s of [-1, 1]) for (let i = 0; i < (short ? 5 : 5); i++) { // swept from the parting to each temple
    const a = part + s * (4 + i * 3), t = i / 4, long_ = s < 0 ? 1.12 : .95;
    if (short) { const l0 = s * (6 + i * 15); lock([dir(l0 * .5 + 5, 74 - i * 3, .05), dir(l0 * .8 + 7, 52, .098), dir(l0 + 13, 36, .1), dir(l0 + 22, 22 - (i % 2) * 6, .062)], .1, .04); }
    else lock([dir(a, 72 - t * 5, .045), dir(a + s * (6 + t * 20) * long_, 50 - t * 2, .09), dir(a + s * (24 + t * 28) * long_, 33 - t * 6, .092), dir(s * (56 + t * 18), 12 - t * 14, .066), dir(s * (68 + t * 16), -10 - t * 14, .036)], .1 - t * .012, .036);
  }
  if (!curl && !short) for (let i = 0; i < 4; i++) lock([dir(part + 2, 70, .05), dir(part - 10 - i * 7, 47, .098 + i * .004), dir(part - 22 - i * 13, 28 - i * 2, .09), dir(part - 32 - i * 15, 15 - i * 3.5, .056)], .062, .026);
  const fall = (lon, drop, w, o = {}) => { const wv = o.wave ?? .02, q = grain(lon * 3.1), at = (lat, h) => dir(lon, lat, h), e = at(-6, .085), y0 = e[1], r = Math.hypot(e[0], e[2]), P0 = []; for (let j = 1; j <= 4; j++) { const t = j / 4, rr = r * (1 + (o.flare ?? .03) * t) - (o.tuck || 0) * t * t, a = lon * RAD + Math.sin(t * 5 + q * 6) * wv * 2; P0.push([Math.sin(a) * rr, y0 - drop * t * (.94 + q * .12), Math.cos(a) * rr * (1 - .06 * t)]); } lock([at(68, .05), at(44, .082), at(18, .09), e, ...P0], w, w * .42, { steps: lo ? 9 : 14, blunt: o.blunt }); };
  const ring = (y, z, r, c = tie) => F.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI * 2; return [Math.cos(a) * r, y, z + Math.sin(a) * r, .024, .024]; }), 6, 16, { b, m, col: c, kind: 'cloth', out: () => [0, 1, 0] });
  if (style === 'Long') { for (let i = 0; i < 17; i++) { const l = 78 + i * 12.75; fall(l > 180 ? l - 360 : l, .78 + .12 * Math.sin(i * 2.1), .12, { wave: .025, flare: .02 }); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) fall(s * (70 + i * 13), .72 - i * .04, .075, { wave: .04, flare: -.02 }); }
  if (style === 'Bob') for (let i = 0; i < 19; i++) { const l = 72 + i * 12; fall(l > 180 ? l - 360 : l, .3 + .02 * Math.sin(i), .11, { wave: .006, flare: .1, tuck: .1, blunt: 1 }); }
  if (style === 'Ponytail') { for (let i = 0; i < 16; i++) { const l = 66 + i * 15.2, L = l > 180 ? l - 360 : l; lock([dir(L * .8, 58, .052), dir(L, 22, .078), dir(L > 0 ? L + (180 - L) * .45 : L - (180 + L) * .45, 6, .082), [Math.sin(L * RAD) * .05, .2, -.53]], .085, .03); } const c = [0, .22, -.58]; F.tube([[0, .22, -.52, .075, .075], [0, .22, -.6, .085, .085]], 8, 2, { b, m, kind: 'cloth', col: tie, out: () => [0, 1, 0] }); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .02 + i * .009, x = Math.cos(a) * r, z = Math.sin(a) * r * .7; lock([[x * .5, .22 + z * .5, -.55], [x * 1.6, .16, -.72 - z], [x * 2.4, -.16, -.82 - z], [x * 2.2 + Math.sin(i) * .03, -.5, -.76 - z * .6], [x * .8, -.78 - grain(i) * .1, -.68]], .075, .05, { out: () => [0, .3, -1] }); } }
  if (style === 'Plaits') { for (let i = 0; i < 18; i++) { const l = 70 + i * 13, L = l > 180 ? l - 360 : l, s = Math.sign(L); lock([dir(s * 3 + L * .55 + s * 80 * .45, 62, .05), dir(L * .9 + s * 8, 20, .078), dir(s * (100 + (Math.abs(L) - 70) * .3), -16, .08), [s * .43, -.34, -.12]], .085, .032); } for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) F.tube(Array.from({ length: 15 }, (_, j) => { const t = j / 14, a = t * PI * 5 + k * PI * 2 / 3, w = 1 - t * .35; return [s * (.44 + .03 * t) + Math.sin(a) * .052 * w, -.3 - t * .72, -.1 + t * .16 + Math.sin(a * 2) * .03 * w, .058 * w, .05 * w]; }), lo ? 5 : 7, lo ? 20 : 34, { b, m, kind: 'hair', rep: [.3, 3], col: (u, v) => shade(hc, .82 + k * .1 + .1 * Math.cos(u * PI * 2)) }); F.tube([[s * .47, -1.0, .055, .062], [s * .47, -1.06, .06, .062]], 8, 2, { b, m, kind: 'cloth', col: tie }); lock([[s * .47, -1.05, .06], [s * .475, -1.14, .07], [s * .47, -1.25, .075]], .07, .06); } }
  if (style === 'Bun') { for (let i = 0; i < 18; i++) { const L = 62 + i * 13.9, a = L > 180 ? L - 360 : L; lock([dir(a, -2 - ease3(60, 180, Math.abs(a)) * 22, .06), dir(a, 26, .078), dir(a * 1.0, 52, .07), [Math.sin(a * RAD) * .12, .52, -.2 + Math.cos(a * RAD) * .1]], .09, .03); } ring(.5, -.2, .15); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; lock(Array.from({ length: 6 }, (_, j) => { const t = j / 5, q = a + t * 2.6, r = .05 + Math.sin(t * PI) * .135; return [Math.cos(q) * r, .54 + t * .2 - (t > .8 ? .03 : 0), -.2 + Math.sin(q) * r]; }), .085, .06, { out: c => [c[0], .3, c[2] + .2], blunt: 1 }); } }
  if (curl) for (let i = 0; i < (lo ? 58 : 84); i++) { const t = (i + .5) / (lo ? 58 : 84), lat = 90 - t * 118, lon = i * 137.5 % 360 - 180; if (lat < line(lon) + 3) continue; const p = dir(lon, lat, .1 + grain(i) * .05), r = .062 + grain(i + 3) * .024, a = grain(i + 8) * 6, up = V3(...p).normalize(), sd = V3(0, 1, .2).cross(up).normalize(), fw = V3().crossVectors(up, sd); F.tube(Array.from({ length: 8 }, (_, j) => { const q = a + j / 7 * PI * 2.6, k = r * (1 - j * .05); return [0, 1, 2].map(z => p[z] + (sd.getComponent(z) * Math.cos(q) + fw.getComponent(z) * Math.sin(q)) * k + up.getComponent(z) * (j - 3) * .012).concat(...[0, 1].map(() => .046 * Math.min(1, .25 + j * .5, .1 + (7 - j) * .45))); }), 5, lo ? 9 : 14, { b, m, kind: 'hair', rep: [.3, 1.6], out: () => up.toArray(), col: () => shade(hc, .72 + grain(i + 5) * .42) }); }
}

// ---------- animal faces ----------
// long: muzzle length, wide: skull width, ear: [kind, sideways, height, width, lean]
const SNOUT = {
  wolf: { long: .4, wide: .4, tall: .4, mw: .3, eye: [.165, .075, .055], ear: ['point', .22, .36, .135, .18] }, fox: { long: .36, wide: .42, tall: .4, mw: .25, eye: [.17, .06, .056], ear: ['point', .25, .4, .15, .26] },
  cat: { long: .11, wide: .44, tall: .41, mw: .34, eye: [.18, .05, .07], ear: ['point', .27, .3, .155, .28] }, bear: { long: .21, wide: .47, tall: .45, mw: .36, eye: [.17, .06, .045], ear: ['round', .34, .17, .14, .5] },
  badger: { long: .29, wide: .44, tall: .4, mw: .29, eye: [.155, .06, .044], ear: ['round', .33, .12, .095, .6] }, otter: { long: .13, wide: .46, tall: .41, mw: .4, eye: [.19, .07, .052], ear: ['round', .4, .08, .075, .9] },
};
const COAT_ = {
  wolf: (c, d) => (x, y, z) => { const ax = Math.abs(x), top = ease3(-.02, .1, y - ax * .25 + (z > .35 ? .02 : 0)), br = bell(ax, .13, .06) * bell(y, .17, .04); return blend(blend(d, c, top * (z > .42 ? ease3(.1, .035, ax) * .8 + .1 : 1)), d, br * .8); },
  fox: (c, d) => (x, y, z) => blend(d, c, ease3(-.05, .05, y - Math.abs(x) * .3 + (z > .38 ? .07 : 0))),
  cat: (c, d) => (x, y, z) => { const s = y > .12 ? ease3(.35, .75, Math.sin(Math.abs(x) * 58 + .6)) * ease3(.1, .3, y) : ease3(.3, .8, Math.sin(y * 48)) * ease3(.22, .36, Math.abs(x)); return blend(blend(d, c, ease3(-.12, -.02, y + (Math.abs(x) > .2 ? .12 : 0))), shade(c, .5), s * .75); },
  bear: (c, d) => (x, y, z) => blend(c, d, ease3(.34, .5, z) * ease3(.06, -.04, y)), otter: (c, d) => (x, y, z) => blend(c, d, ease3(.02, -.1, y) * ease3(-.05, .2, z)),
  badger: (c, d) => (x, y, z) => { const ax = Math.abs(x); return blend('#f4efe6', '#26242a', ease3(.055, .085, ax) * ease3(.29, .24, ax + Math.max(0, -y) * .55) * ease3(-.24, -.14, y)); },
};
function beastHead(F, kind, c, d, b, m, lo, o = {}) {
  const S = SNOUT[kind], tint = COAT_[kind](c, d), pt = (lon, lat, h = 0) => { const cl = Math.cos(lat), dx = Math.sin(lon) * cl, dy = Math.sin(lat), dz = Math.cos(lon) * cl, f = Math.max(0, dz), g = Math.exp(-((dx / S.mw) ** 2) - ((dy + .24) / .27) ** 2) * f, ck = bell(Math.abs(dx), .72, .3) * bell(dy, -.25, .35) * .06; return [dx * (S.wide + h + ck) * (1 - g * .12), dy * (S.tall + h) * (1 - .1 * g) - .03 * g, dz * (.4 + h) + g * S.long - .035 * f * bell(Math.abs(dx), S.eye[0] / .42, .2) * bell(dy, S.eye[1] / .4 + .04, .22)]; };
  F.grid(lo ? 34 : 52, lo ? 26 : 38, (u, v) => { const lon = LONS(u), lat = LATS(v); return pt(lon, lat, (grain(Math.round(u * 52) * 7 + Math.round(v * 38) * 131) - .5) * .008 * (1 - ease3(.3, .9, Math.cos(lon)))); }, { b, m, kind: 'fur', poles: 1, rep: [4, 1.2], col: (u, v, x, y, z) => { const k = S.eye, e = bell(Math.abs(x), k[0], k[2] * .95) * bell(y, k[1], k[2] * .9) * ease3(.1, .3, z), mo = z > .36 ? bell(y, -.205 + Math.abs(x) * .18, .012) * ease3(.15, .09, Math.abs(x)) : 0; return blend(tint(x, y, z), '#241a1c', Math.max(e * .6, mo * .75)); } });
  // nose, whiskers and eyes
  const tip = pt(0, -9 * RAD), ny = tip[1] + .035, nz = tip[2] + .005; F.parts([P('sph', '#1d1517', 0, ny, nz, .135 * (kind === 'bear' || kind === 'badger' ? 1.2 : 1), .092, .09)], b, m, 'gloss');
  if (kind === 'cat' || kind === 'otter' || kind === 'fox') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) F.tube([[s * .1, -.14 - i * .025, nz - .06, .004], [s * .28, -.12 - i * .045, nz - .08, .003], [s * .44, -.13 - i * .075, nz - .16, .001]], 3, 3, { b, m, col: '#f7f3ea', kind: 'plain' });
  if (!o.noEyes) for (const s of [-1, 1]) { const [ex, ey, r0] = S.eye, r = r0 * 1.22, q = pt(Math.asin(ex / .42) * s, Math.asin(ey / .4)), z = q[2] + r * (kind === 'fox' ? .62 : .5); F.grid(14, 10, (u, v) => { const a = u * PI * 2, e = v * PI, g = Math.sin(e); return [q[0] + Math.sin(e) * Math.cos(a) * r, ey + g * Math.sin(a) * r, z + Math.cos(e) * r]; }, { b, m, kind: 'gloss', poles: 1, flip: 0, col: (u, v) => v < .16 ? '#0c090b' : v < .35 ? shade(o.eye || '#a4642c', v < .25 ? 1.3 : .95) : '#1a1214' }); F.parts([P('sph', '#ffffff', q[0] - r * .28 + .004, ey + r * .38, z + r * .88, r * .5, r * .54, r * .24)], b, m, 'gloss'); F.tube([[q[0] - s * r * .95, ey + r * .95, z + r * .3, .006, .006], [q[0] - s * r * .1, ey + r * 1.22, z + r * .3, .012, .01], [q[0] + s * r * 1.0, ey + r * .85, z - r * .15, .006, .006]], 5, 7, { b, m, kind: 'fur', col: shade(tint(ex * s, ey + .08, .3), .62) }); }
  // ears
  const [ek, ex, eh, ew, lean] = S.ear; for (const s of [-1, 1]) { const y0 = Math.sqrt(Math.max(0, 1 - (ex / S.wide) ** 2)) * S.tall - .06, rd_ = ek === 'round', tipc = kind === 'fox' ? '#2a1f22' : shade(c, .72);
    F.grid(12, 8, (u, v) => { const a = u * PI * 2, w = rd_ ? Math.sqrt(Math.max(0, 1 - (v * 1.02 - .12) ** 2 * 1.2)) * ew : ew * (1 - v ** 1.5) * (1 + .15 * Math.sin(v * PI)), cup = Math.cos(a) > 0 ? -.45 * Math.cos(a) ** 2 * Math.sin(Math.min(1, v * 1.1 + .1) * PI * .9) : 0, x = Math.sin(a) * w, z = (Math.cos(a) * .42 + cup) * w, y = v * eh; return [s * ex + x + s * lean * y, y0 + y - Math.abs(s * lean) * x * s * .5, -.06 + z - y * .08]; }, { b, m, kind: 'fur', rep: [1, .5], col: (u, v) => Math.cos(u * PI * 2) > .35 && v < .86 ? blend('#c98a80', d, v < .3 ? .6 : .12) : kind === 'badger' ? (v > .6 ? '#f4efe6' : '#26242a') : blend(c, tipc, ease3(.45, .95, v)) }); }
  // cheek fur
  if (kind !== 'otter' && kind !== 'bear') for (const s of [-1, 1]) for (let i = 0; i < (lo ? 5 : 8); i++) { const lon = s * (62 + i * 9) * RAD, lat = (4 - i % 3 * 17) * RAD, q = pt(lon, lat), t = [q[0] * 1.24, q[1] - .12, q[2] - .08]; F.tube([[q[0] * .9, q[1] + .03, q[2] * .9, .06, .03], [q[0] * 1.08, q[1] - .02, q[2] - .02, .055, .026], [...t, .004, .004]], 5, 4, { b, m, kind: 'fur', out: g => [g[0], 0, g[2]], col: () => shade(tint(q[0], q[1] - .03, q[2]), .88 + grain(i) * .2) }); }
}

// ---------- the whole figure ----------
const BODY = { hip: .93, neck: 1.53, sh: [.172, 1.445], arm: [[.172, 1.445], [.225, 1.19], [.262, .945]], leg: .092 };
const BN = { spine: 0, head: 1, cape: 2, up: [3, 4], fo: [5, 6], ha: [7, 8], th: [9, 10], sh: [11, 12], ft: [13, 14], tail: 15 };
function makeHero(look, o = {}) { look ||= DEFAULT_LOOK;
  const c = k => LOOK[k][look[k]] || LOOK[k][0], skin = o.animal === 'badger' ? '#3a353b' : o.fur || c('skin'), out = o.outfit || c('outfit'), hc = c('hairColour'), clothes = o.clothes ?? look.clothes, lo = !!o.outfit || !!o.animal, A = o.animal, furry = A && !['robot', 'fish', 'alien'].includes(A), sk = furry ? 'fur' : A === 'robot' ? 'metal' : 'skin';
  const HS = o.kid ? .6 : A ? .6 : lo ? .5 : .535, HY = BODY.neck + .035 + HS * .5, dark = shade(out, .5), root = grp(), F = new Flesh(lo ? .66 : 1), bone = (p, x, y, z) => { const q = new T.Bone(); q.position.set(x, y, z); p.add(q); return q; };
  const b = grp(), spine = bone(root, 0, BODY.hip, 0), Y = y => y - BODY.hip, head = bone(spine, 0, Y(BODY.neck), 0), cape = bone(spine, 0, Y(1.47), -.03), tail = bone(spine, 0, Y(.98), -.1); root.add(b);
  const arms = [-1, 1].map(s => bone(spine, s * BODY.sh[0], Y(BODY.sh[1]), 0)), up = arms.map(a => bone(a, 0, 0, 0)), E = BODY.arm, fo = up.map((a, i) => bone(a, (i * 2 - 1) * (E[1][0] - E[0][0]), E[1][1] - E[0][1], 0)), ha = fo.map((a, i) => bone(a, (i * 2 - 1) * (E[2][0] - E[1][0]), E[2][1] - E[1][1], 0));
  const legs = [-1, 1].map(s => bone(root, s * BODY.leg, BODY.hip, 0)), th = legs.map(l => bone(l, 0, 0, 0)), sh = th.map(l => bone(l, 0, -.43, 0)), ft = sh.map(l => bone(l, 0, -.4, 0));
  const bones = [spine, head, cape, ...up, ...fo, ...ha, ...th, ...sh, ...ft, tail], hm = new T.Matrix4().compose(V3(0, HY, 0), new T.Quaternion(), V3(HS, HS, HS)), n = lo ? 12 : 18, tint = (h, k = .1) => (u, v) => shade(h, 1 - k + k * 2 * v);
  // a loop of cloth or leather round the body
  const band = (y, rx, rz, h, t, col, kind = 'hide', bo = 0) => F.tube([[0, y - h / 2, 0, rx, rz], [0, y - h / 2, 0, rx + t, rz + t], [0, y + h / 2, 0, rx + t, rz + t], [0, y + h / 2, 0, rx, rz]], n + 4, 3, { flat: 1, hard: 1, b: bo, col, kind, rep: [4, .3] });
  const split = (top, max) => (x, y, z) => { const k = ease3(top, top - .5, y) * max * ease3(-.3, .06, z), r = ease3(-.1, .1, x); return [0, 1 - k, BN.th[0], k * (1 - r), BN.th[1], k * r]; };
  // folds deepen towards the hem, and the hem has a lining, so that it is never see-through
  const skirt = (P_, N_, deep, col, w, kind = 'cloth', trim) => { const L = P_[P_.length - 1], fold = (a, t) => 1 + deep * t * (Math.cos(a * N_ + Math.sin(a * 2) * .8) * .7 + Math.cos(a * (N_ + 3)) * .3); F.tube(P_, lo ? 24 : 40, lo ? 6 : 10, { b: w, kind, rep: [5, 1.6], r: fold, col: (u, v) => trim && v > .93 ? trim : shade(col, (.8 + .2 * v) * (1 + deep * 2.4 * v * Math.cos(u * PI * 2 * N_ + Math.sin(u * PI * 4) * .8))) }); F.tube([[...L.slice(0, 3), L[3], L[4]], [0, L[1] + .02, L[2], L[3] - .02, L[4] - .02], [0, L[1] + .2, L[2], L[3] - .07, L[4] - .05]], lo ? 24 : 40, 3, { b: w, kind, hard: 1, r: a => fold(a, 1), col: shade(col, .32) }); };
  // torso and neck
  const shirt = clothes === 2 ? '#efe6d2' : out, T_ = [[0, .87, 0, .07, .06], [0, .91, 0, .135, .1], [0, 1.0, 0, .162, .118], [0, 1.13, .004, .143, .105], [0, 1.27, .008, .166, .122], [0, 1.38, .002, .184, .118], [0, 1.45, -.006, .15, .092], [0, 1.5, -.01, .078, .072]];
  F.tube(T_, lo ? 18 : 26, lo ? 12 : 18, { b: 0, kind: A === 'robot' ? 'metal' : 'cloth', rep: [4, 4], sq: .88, col: (u, v, x, y, z) => shade(clothes === 2 && y < 1.0 ? '#6d5540' : shirt, (y < 1.1 && clothes !== 2 ? .82 : 1) * (1 + .05 * Math.sin(y * 60 + x * 18) * bell(y, 1.13, .07))) });
  F.tube([[0, 1.44, -.012, .078, .07], [0, 1.52, -.004, .06, .06], [0, HY - HS * .3, .008, .064, .064]].map(q => furry ? [q[0], q[1], q[2], q[3] * 1.35, q[4] * 1.35] : q), 12, 5, { b: (x, y) => [0, ease3(1.62, 1.5, y), 1, ease3(1.5, 1.62, y)], kind: sk, col: tint(shade(skin, .86), .08) });
  // legs, boots
  const trou = clothes === 1 ? '#efe2d8' : clothes === 2 ? '#6d5540' : shade(out, .42), bt = clothes === 1 ? '#7a4a36' : '#5a3a28', bh = clothes === 1 ? .2 : .34;
  [-1, 1].forEach((s, i) => {
    const x = s * BODY.leg, w = (X, y) => { const k = ease3(.56, .44, y), h = ease3(.98, .84, y), f = ease3(.13, .07, y); return f ? [BN.sh[i], 1 - f, BN.ft[i], f] : [0, 1 - h, BN.th[i], h * (1 - k), BN.sh[i], k]; }, thin = clothes === 1 ? .9 : 1.08;
    F.tube([[x * .85, .99, 0, .075, .1], [x * .96, .87, 0, .088 * thin, .1 * thin], [x, .68, .004, .07 * thin, .075 * thin], [x, .52, .008, .055 * thin, .06 * thin], [x, .4, -.004, .054 * thin, .06 * thin], [x, .24, -.006, .046 * thin, .05 * thin], [x, .1, 0, .04, .043]], lo ? 10 : 14, lo ? 10 : 16, { b: w, kind: A === 'robot' ? 'metal' : 'cloth', rep: [3, 5], col: (u, v, X, y) => shade(trou, 1 + .07 * Math.sin(y * 90 + X * 40) * bell(y, .5, .07) - .1 * ease3(.5, .9, y)) });
    F.tube([[x, .05, 0, .046, .056], [x, .11, 0, .05, .058], [x, bh * .6, -.004, .058, .064], [x, bh - .03, -.004, .067, .072], [x, bh, -.004, .071, .077], [x, bh + .008, -.004, .062, .067], [x, bh - .04, -.004, .05, .05]], lo ? 10 : 14, lo ? 9 : 14, { b: w, kind: 'hide', rep: [2, 1.4], col: (u, v, X, y) => y > bh - .035 ? shade(bt, 1.5) : shade(bt, .86 + .3 * bell(y, .16, .05)) });
    F.tube([[x, .066, -.078, .001, .001], [x, .066, -.075, .018, .03], [x, .062, -.062, .042, .05], [x, .066, -.02, .05, .062], [x * 1.02, .058, .06, .053, .056], [x * 1.04, .046, .125, .054, .042], [x * 1.03, .04, .172, .04, .032], [x * 1.02, .036, .192, .014, .014], [x * 1.02, .036, .196, .001, .001]], 12, lo ? 9 : 14, { b: BN.ft[i], kind: 'hide', rep: [1.4, 1.4], out: () => [0, 1, 0], col: (u, v) => shade(bt, 1.05 - .3 * ease3(.3, .5, Math.abs(u - .5) < .2 ? .5 : .2)) });
    F.tube([[x, .012, -.078, .03, .013], [x, .012, -.05, .049, .014], [x, .012, .04, .052, .014], [x * 1.03, .012, .13, .058, .014], [x * 1.03, .012, .185, .036, .013], [x * 1.02, .012, .202, .01, .01], [x * 1.02, .012, .204, .001, .001]], 10, 8, { b: BN.ft[i], kind: 'hide', out: () => [0, 1, 0], col: shade(bt, .38) });
  });
  // arms and hands
  [-1, 1].forEach((s, i) => {
    const [[ax, ay], [ex, ey], [wx, wy]] = E, w = (x, y) => { const k = ease3(ey + .05, ey - .05, y), h = ease3(ay - .11, ay + .03, y) * ease3(.24, .15, Math.abs(x)); return [0, h * .75, BN.up[i], (1 - k) * (1 - h * .75), BN.fo[i], k]; }, bare = clothes === 1, half = clothes === 2, arm = (g, a, z = 0) => [s * (ax + (ex - ax) * g), ay + (ey - ay) * g, z, a, a], low = (g, a) => [s * (ex + (wx - ex) * g), ey + (wy - ey) * g, .003, a, a], M = lo ? 10 : 13;
    if (bare || half) F.tube([arm(.3, .044), arm(.7, .043), arm(1, .04), low(.3, .042), low(.7, .034), low(1, .028), low(1.1, .027)], M, lo ? 8 : 12, { b: w, kind: sk, col: tint(skin, .04) });
    const cl = clothes === 2 ? shirt : out, tr = shade(out, 1.45);
    if (bare) F.tube([[s * .1, 1.43, 0, .03, .05], [s * .135, 1.462, 0, .05, .062], [s * .185, 1.45, 0, .075, .078], arm(.28, .096), arm(.55, .09), arm(.72, .054), arm(.76, .057), arm(.74, .04)], M + 4, 12, { b: w, kind: 'cloth', rep: [3, 1.4], r: (a, t) => 1 + .05 * Math.cos(a * 7) * bell(t, .55, .3), col: (u, v) => v > .8 ? '#fff4e6' : shade(cl, .92 + .12 * Math.cos(u * PI * 14) * bell(v, .55, .3)) });
    else if (half) F.tube([[s * .1, 1.42, 0, .03, .045], [s * .14, 1.45, 0, .046, .056], [s * .178, 1.432, 0, .06, .063], arm(.4, .061), arm(.86, .06), arm(.88, .068), arm(1.1, .068), arm(1.12, .05)], M, 14, { b: w, kind: 'cloth', rep: [2, 2], col: (u, v) => shade(cl, v > .72 ? 1.05 : .95 + .05 * Math.sin(v * 50)) });
    else F.tube([[s * .1, 1.42, 0, .03, .045], [s * .14, 1.45, 0, .046, .056], [s * .178, 1.432, 0, .06, .063], arm(.4, .06), arm(.85, .054), arm(1.05, .054), low(.35, .056), low(.72, .055), low(.93, .061), low(.97, .063), low(.98, .048), low(.86, .04)], M, lo ? 15 : 24, { b: w, kind: A === 'robot' ? 'metal' : 'cloth', rep: [2, 3.4], col: (u, v, x, y) => y < wy + .06 && y > wy ? tr : shade(cl, 1 + .07 * Math.sin(y * 85 + x * 30) * bell(y, ey, .09)) });
    // hand: palm towards the body, fingers a little curled
    const X = s * (wx + .006), h = BN.ha[i], hs = furry ? 1.25 : 1.06, H = (x, y, z, r, q = r) => [X + s * x * hs, wy + .012 + y * hs, z * hs + .004, r * hs, q * hs], out_ = () => [0, 0, 1];
    F.tube([H(0, .012, 0, .024, .026), H(0, -.02, .001, .026, .033), H(.002, -.055, .003, .023, .039), H(0, -.082, .003, .02, .036), H(-.002, -.094, .003, .008, .02)], 10, 7, { b: h, kind: sk, out: out_, col: tint(skin, .05) });
    [[.028, .062], [.0105, .071], [-.0065, .066], [-.023, .052]].forEach(([z, l], j) => F.tube([H(0, -.074, z, .0105), H(-.002, -.074 - l * .4, z * 1.04, .0105), H(-.008, -.074 - l * .75, z * 1.02, .0095), H(-.018, -.074 - l, z, .0075), H(-.021, -.078 - l, z, .001)], 6, 6, { b: h, kind: sk, out: out_, col: (u, v) => shade(skin, 1 - .08 * v) }));
    F.tube([H(-.004, -.022, .024, .013), H(-.012, -.05, .046, .0125), H(-.02, -.076, .054, .0105), H(-.024, -.088, .055, .002)], 6, 5, { b: h, kind: sk, out: out_, col: skin });
  });
  // clothes
  const belt = (y, rx, rz) => { band(y, rx, rz, .046, .017, '#6b4426'); F.parts([P('box', '#e0b04a', 0, y, rz + .021, .062, .054, .012), P('box', '#5a3820', 0, y, rz + .026, .034, .028, .012)], 0, null, 'metal'); };
  if (clothes === 0) { skirt([[0, 1.12, .002, .146, .11], [0, 1.02, .002, .178, .138], [0, .88, .004, .206, .168], [0, .7, .006, .238, .2]], 7, .05, out, split(1.02, .62), 'cloth', shade(out, 1.5)); belt(1.115, .142, .107); F.tube([[0, 1.455, 0, .118, .092], [0, 1.49, .002, .092, .088], [0, 1.535, .002, .083, .085], [0, 1.54, 0, .072, .074], [0, 1.5, 0, .066, .068]], n, 6, { flat: 1, b: 0, kind: 'cloth', rep: [3, .5], col: shade(out, 1.45) }); F.parts([0, 1, 2].map(i => P('sph', '#e8c878', 0, 1.4 - i * .07, .112 + (i === 1 ? .009 : i === 2 ? .008 : 0), .022, .022, .014)), 0, null, 'metal'); }
  if (clothes === 1) { skirt([[0, 1.13, .002, .144, .107], [0, 1.03, .002, .2, .165], [0, .8, .004, .275, .245], [0, .5, .006, .335, .305]], 9, .07, out, split(.98, .8), 'cloth', '#fff4e6'); band(1.135, .14, .104, .06, .019, shade(out, .55), 'cloth'); F.parts([P('sph', shade(out, .55), -.035, 1.135, -.125, .09, .055, .04, 0, 0, .4), P('sph', shade(out, .55), .035, 1.135, -.125, .09, .055, .04, 0, 0, -.4)], 0, null, 'cloth'); F.tube([[0, 1.45, .002, .135, .1], [0, 1.468, .004, .142, .112], [0, 1.5, 0, .09, .085], [0, 1.508, 0, .07, .07]], n + 8, 4, { flat: 1, b: 0, kind: 'cloth', r: (a, t) => 1 + .05 * Math.cos(a * 12) * (1 - t), col: '#fff4e6' }); }
  if (clothes === 2) { // waistcoat, strap and satchel
    const vest = (u, v, t = 0) => { const y = .975 + v * .478, e = .006 + .085 * ease3(.25, 1, v), a = (e + u * (1 - 2 * e)) * PI * 2, w = .163 + .022 * bell(v, .8, .3) - .012 * bell(v, .33, .2) - .05 * ease3(.86, 1, v) - t, d = .128 + .008 * bell(v, .65, .3) - .03 * ease3(.86, 1, v) - t, x = Math.sin(a), z = Math.cos(a); return [Math.sign(x) * Math.abs(x) ** .88 * w, y, Math.sign(z) * Math.abs(z) ** .88 * d]; };
    F.grid(n + 8, 10, (u, v) => vest(u, v), { wrap: false, b: 0, kind: 'wool', rep: [4, 4], col: (u, v) => { const a = Math.min(u, 1 - u); return a < .03 || v < .05 || v > .96 ? shade(out, 1.4) : shade(out, .84 + .16 * v); } }); F.grid(n + 8, 6, (u, v) => vest(u, v, .008), { wrap: false, flip: 1, b: 0, kind: 'cloth', col: shade(out, .4) });
    belt(1.0, .172, .13); F.tube([[-.13, 1.468, .02, .022, .008], [-.05, 1.33, .15, .022, .008], [.08, 1.16, .138, .022, .008], [.178, 1.02, .03, .022, .008], [.1, 1.1, -.128, .022, .008], [-.05, 1.36, -.136, .022, .008], [-.13, 1.468, -.02, .022, .008]], 6, 22, { b: 0, kind: 'hide', out: q => [q[0], 0, q[2] * 1.4], col: '#7a4d2c' }); F.parts([P('box', '#8a5a33', .215, .93, .01, .07, .16, .2), P('box', '#a06c40', .25, .965, .01, .022, .1, .206), P('box', '#e0b04a', .264, .925, .01, .01, .03, .03)], [0, .6, BN.th[1], .4], null, 'hide'); F.tube([[0, 1.45, 0, .12, .092], [0, 1.5, .004, .086, .084], [0, 1.528, .004, .092, .094], [0, 1.5, .002, .1, .1]], n, 5, { flat: 1, b: 0, kind: 'cloth', col: '#c9a86a' }); }
  // cape: over the shoulders, down the back, lined
  const wings = !A && BACKS[look.back];
  if (!o.noCape && !wings) {
    const cc = o.cape || c('cape'), sheet = (u, v, t) => { const a = (u - .5) * 2, k = ease3(0, .16, v), sp = (150 - 62 * ease3(.04, .2, v) - 12 * ease3(.2, .9, v)) * RAD * a, fl = v * v * .03 * Math.cos(a * 13) + v * .012 * Math.cos(a * 23 + 1), rx = .085 + .135 * k + .1 * v + fl - t, rz = .078 + .066 * k + .075 * v + fl - t; return [Math.sin(sp) * rx, 1.525 - .05 * k - v * .93 + .02 * a * a * v, -.012 - Math.cos(sp) * rz]; }, w = (x, y) => { const k = ease3(1.46, 1.3, y); return [0, 1 - k, 2, k]; }, nu = lo ? 22 : 34, nv = lo ? 9 : 14;
    F.grid(nu, nv, (u, v) => sheet(1 - u, v, 0), { wrap: false, b: w, kind: 'wool', rep: [5, 5], flip: 1, col: (u, v) => v > .95 ? shade(cc, 1.5) : shade(cc, 1 + .18 * v * Math.cos((u - .5) * 26)) }); F.grid(nu, nv, (u, v) => sheet(1 - u, v, .012), { wrap: false, b: w, kind: 'cloth', rep: [5, 5], col: shade(cc, .55) });
    F.tube([[0, 1.475, -.006, .118, .1], [0, 1.515, -.004, .1, .096], [0, 1.545, -.004, .094, .094], [0, 1.54, -.004, .076, .078]], n + 4, 5, { flat: 1, b: 0, kind: 'wool', rep: [3, .6], col: shade(cc, 1.15) }); F.parts([P('sph', '#e8b84a', 0, 1.488, .102, .05, .05, .026), P('sph', '#fff2c8', 0, 1.49, .114, .02, .02, .012)], 0, null, 'metal');
  }
  // head
  const h = []; let face = null;
  if (furry) { beastHead(F, A, skin, o.fur2 || '#f6ead8', 1, hm, lo, { eye: { cat: '#8fae3a', fox: '#c07a24' }[A] }); if (o.specs) h.push(P('ring', '#e0b04a', -.17, .06, .46, .27, .27, .2), P('ring', '#e0b04a', .17, .06, .46, .27, .27, .2), P('cap', '#e0b04a', 0, .08, .47, .016, .04, .016, 0, 0, PI / 2)); }
  else if (A) h.push(...oddHead(A, skin, o));
  else {
    F.grid(lo ? 34 : 52, lo ? 28 : 40, (u, v) => facePt(LONS(u), LATS(v)), { b: 1, m: hm, kind: 'skin', rep: [3, 1.5], poles: 1, col: (u, v, x, y, z) => shade(blend(skin, '#d8604e', .1 * bell(Math.abs(x), .24, .1) * bell(y, -.14, .09) + .1 * bell(x, 0, .05) * bell(y, -.12, .05) * (z > .3)), 1 - .16 * ease3(-.36, -.5, y) - .1 * ease3(.1, -.2, z)) });
    if (look.ears !== 2 || o.giant) for (const s of [-1, 1]) { const elf = look.ears === 1; F.tube((elf ? [[.4, -.14, .02, .02, .01], [.435, -.1, .015, .05, .024], [.47, -.01, -.01, .07, .028], [.53, .1, -.06, .058, .022], [.61, .22, -.13, .03, .014], [.67, .3, -.18, .004, .004]] : [[.405, -.16, .02, .016, .012], [.42, -.13, .015, .038, .022], [.44, -.05, 0, .056, .027], [.452, .02, -.012, .06, .026], [.448, .065, -.02, .035, .02], [.44, .078, -.022, .006, .006]]).map(q => [s * q[0], ...q.slice(1)]), 10, 10, { b: 1, m: hm, kind: 'skin', out: () => [s, 0, .35], r: (a, t) => 1 - .5 * Math.max(0, Math.cos(a)) ** 3 * Math.sin(t * PI), col: (u, v) => { const k = Math.max(0, Math.cos(u * PI * 2)) ** 3 * Math.sin(v * PI); return blend(shade(skin, 1 - .3 * k), '#d06a58', .16 + .14 * k); } }); }
    if (look.ears === 2) for (const s of [-1, 1]) F.grid(12, 9, (u, v) => { const a = u * PI * 2, w = .15 * (1 - v ** 1.5), cup = Math.cos(a) > 0 ? -.5 * Math.cos(a) ** 2 * Math.sin(Math.min(1, v + .1) * PI * .9) : 0; return [s * (.27 + v * .09) + Math.sin(a) * w, .38 + v * .4, -.02 + (Math.cos(a) * .45 + cup) * w]; }, { b: 1, m: hm, kind: 'fur', rep: [1, .5], col: (u, v) => Math.cos(u * PI * 2) > .35 && v < .86 ? blend('#e0a49a', '#fff0e4', v < .3 ? .5 : .1) : shade(hc, .85 + .25 * v) });
    growHair(F, LOOK.hair[look.hair], hc, out, 1, hm, lo);
    if (look.extra === 1 || o.specs) { const g = o.specs ? '#d9a83e' : '#3a2a2a', r = []; for (const s of [-1, 1]) r.push(P('ring', g, s * .168, -.005, .468, .27, .24, .22, 0, s * .18), P('cap', g, s * .37, .01, .3, .016, .22, .016, PI / 2, 0, s * .32)); r.push(P('cap', g, 0, .012, .486, .015, .045, .015, 0, 0, PI / 2)); F.parts(r, 1, hm, 'metal'); }
    const mk = cl => new T.MeshStandardMaterial({ map: faceTex(c('eyes'), look.extra === 2, cl, hc, lo || cl ? 256 : 512), transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), f = new T.Mesh(faceGeo, mk(false)); f.scale.setScalar(HS); f.position.y = HY - BODY.neck; f.receiveShadow = true; head.add(f); face = [f, f.material, mk(true)];
  }
  const hat = o.hat ?? look.hat; if (h.length) F.parts(h, 1, hm, A === 'robot' ? 'metal' : 'plain');
  { const l = hatParts(hat); if (l.length) F.parts(l, 1, A ? hm : hm.clone().multiply(new T.Matrix4().compose(V3(0, -.035, 0), new T.Quaternion(), V3(.95, 1, .97)))); }
  if (A === 'fox' || A === 'cat' || A === 'badger' || A === 'otter') { const L = { fox: [.09, .75], cat: [.04, .8], badger: [.07, .34], otter: [.06, .6] }[A]; F.tube([[0, .98, -.09, .02, .02], [0, .9, -.2, L[0] * .8, L[0] * .8], [0, .9 - L[1] * .3, -.34, L[0], L[0]], [0, .92 - L[1] * .5, -.34 - L[1] * .3, L[0] * .85, L[0] * .85], [0, .98 - L[1] * .4, -.36 - L[1] * .5, .008, .008]], 10, 12, { b: (x, y, z) => { const k = ease3(-.1, -.22, z); return [0, 1 - k, BN.tail, k]; }, kind: 'fur', rep: [1, 2], out: () => [0, .3, -1], col: (u, v) => A === 'fox' ? blend(skin, '#fff4e4', ease3(.68, .8, v)) : A === 'cat' ? shade(skin, Math.sin(v * 40) > .3 ? .55 : 1) : skin }); }
  if (wings && wings.parts) F.parts(wings.parts(), 0, new T.Matrix4().compose(V3(0, .4, .05), new T.Quaternion(), V3(.82, .82, .82)));
  root.userData = { b, legs, arms, head, cape: o.noCape || wings ? null : cape, t: Math.random() * 9, rig: { spine, up, fo, ha, th, sh, ft, tail: tail }, kn: [0, 0], el: 0, low: -.3, face };
  F.mesh(bones, root);
  if (wings && wings.wing) { const w = [-1, 1].map(s => grp(s * .07, Y(1.36), -.12, merge(wings.wing(s), wings.glow ? glowMat : soft))); spine.add(...w); root.userData.wings = w; }
  { const g = grp(BODY.arm[2][0] - .33, .36, 0); g.scale.setScalar(.85); ha[1].add(g); root.userData.hold = g; }
  root.updateMatrixWorld = function (f) { settle(this.userData); T.Group.prototype.updateMatrixWorld.call(this, f); }; return root;
}
// knees, elbows and hips, worked out from whatever pose the game asked for
function settle(u) {
  const { b, legs, arms, rig: r } = u, [l0, l1] = legs, sit = ease3(.75, 1.05, Math.min(-l0.rotation.x, -l1.rotation.x)), drop = (BODY.hip - .6) * sit, hop = Math.max(0, b.position.y - .03) * (1 - sit);
  r.spine.rotation.copy(b.rotation); r.spine.rotation.y += u.tw || 0; r.spine.position.set(b.position.x, BODY.hip + b.position.y - drop, b.position.z);
  const down = Math.asin(Math.max(.12, Math.min(1, (.52 + u.low) / .43)));
  legs.forEach((l, i) => { l.position.y = BODY.hip - drop + hop; const k = u.kn[i] * (1 - sit) + (down + .06) * sit; r.th[i].rotation.x = -k * .5 * (1 - sit); r.sh[i].rotation.x = k; r.ft[i].rotation.x = -k * .5 * (1 - sit) - Math.max(0, down - 1.2) * sit * .3; });
  arms.forEach((a, i) => { const f = -a.rotation.x, e = Math.max(.14, u.el + .62 * ease3(.35, 1, f) * (1 - .75 * ease3(1.9, 2.6, f))) * (1 - .7 * ease3(.7, 1.4, Math.abs(a.rotation.z))); r.up[i].rotation.x = e * .5; r.fo[i].rotation.x = -e; r.ha[i].rotation.x = e * .5; });
  r.tail.rotation.y = Math.sin(u.t * .9) * .3;
}
function oddHead(A, skin, o) {
  const f2 = o.fur2 || '#f6ead8', h = [];
  if (A === 'robot') { h.push(P(new T.CapsuleGeometry(.42, .16, 6, 20), skin, 0, 0, 0, 1.06, 1, .96), P('box', '#1c2740', 0, .02, .36, .72, .46, .14), P('cyl', '#5a5668', -.47, 0, 0, .26, .14, .26, 0, 0, PI / 2), P('cyl', '#5a5668', .47, 0, 0, .26, .14, .26, 0, 0, PI / 2), P('cyl', '#5a5668', 0, .56, 0, .04, .3, .04), P('sph', '#ff6f7f', 0, .72, 0, .13), P('cap', '#8ff0ff', 0, -.13, .44, .035, .2, .03, 0, 0, PI / 2)); for (const s of [-1, 1]) h.push(P('sph', '#8ff0ff', s * .18, .07, .43, .16, .19, .05), P('sph', '#eaffff', s * .18 - .03, .11, .45, .05)); }
  if (A === 'fish') { h.push(P('sph', skin, 0, 0, 0, .96, .92, .98), P('sph', f2, 0, -.14, .2, .74, .56, .62), P('cap', '#c86474', 0, -.16, .5, .07, .14, .06, 0, 0, PI / 2), P('cone', o.outfit, 0, .52, -.08, .08, .46, .62, -.35), P('cone', o.outfit, -.54, -.02, -.1, .07, .44, .4, 0, 0, 1.2), P('cone', o.outfit, .54, -.02, -.1, .07, .44, .4, 0, 0, -1.2)); for (const s of [-1, 1]) h.push(P('sph', '#f4f4f0', s * .27, .13, .34, .25, .27, .2), P('sph', '#c98a1e', s * .285, .13, .41, .17, .19, .09), P('sph', '#120e10', s * .29, .13, .435, .1, .13, .06), P('sph', '#fff', s * .27, .17, .465, .035)); }
  if (A === 'alien') { h.push(P('sph', skin, 0, .04, 0, 1.06, 1, .92)); for (const s of [-1, 1]) h.push(P('sph', '#0f0a1c', s * .22, .08, .37, .28, .36, .18, 0, 0, s * -.35), P('sph', '#fff', s * .19, .17, .455, .06, .07, .03), P('tap', skin, s * .22, .62, 0, .05, .4, .05, 0, 0, s * -.35), P('sph', '#ffe27a', s * .3, .84, 0, .14)); h.push(P('cap', '#3a2a50', 0, -.22, .44, .035, .13, .035, 0, 0, PI / 2)); }
  for (const p of h) if (/#(0f0a1c|120e10|1c2740|8ff0ff|fff)$/.test(p.color)) p.k = 'gloss'; return h;
}
function animHero(g, dt, speed, air, cast) {
  const u = g.userData, run = ease3(5, 11, speed), go = speed > .3; u.t += dt * (go ? 4 + speed * 1.05 : 1.6); const s = Math.sin(u.t), q = Math.cos(u.t - .35), k = Math.min(1, speed / 6), f = Math.min(1, dt * 16);
  const L = (o, v) => o.rotation.x += (v - o.rotation.x) * f, m = (a, b) => a + (b - a) * f;
  L(u.legs[0], air ? -.75 : s * k * .8 - .08 * k); L(u.legs[1], air ? .25 : -s * k * .8 - .08 * k); L(u.arms[0], cast ? -2.4 : air ? -2.1 : -s * k * .75); L(u.arms[1], cast ? -2.6 : air ? -2.1 : s * k * .75);
  u.kn[0] = m(u.kn[0], air ? 1.2 : .05 + k * (.12 + Math.max(0, -q) * (.75 + run * .75))); u.kn[1] = m(u.kn[1], air ? .55 : .05 + k * (.12 + Math.max(0, q) * (.75 + run * .75))); u.el = m(u.el, .16 + k * .3 + run * .9); u.tw = go ? s * k * .13 : Math.sin(u.t * .5) * .02;
  u.b.position.y = go ? Math.abs(q) * .05 * k - .02 * k : Math.sin(u.t) * .006; u.b.rotation.x = k * .07 + run * .1;
  if (u.wings) { const f = Math.sin(u.t * (air ? 2.4 : 1) + (air ? clock * 14 : 0)) * (air ? .7 : .2) + .25; u.wings[0].rotation.y = f; u.wings[1].rotation.y = -f; }
  if (u.cape) L(u.cape, .05 + k * .45 + run * .25 + (air ? .5 : 0) + Math.sin(u.t * .8) * .04);
  if (u.face) { u.bl = (u.bl || 2) - dt; u.face[0].material = u.face[u.bl < .12 ? 2 : 1]; if (u.bl < 0) u.bl = 2 + Math.random() * 3; }
}

// ---------- wolves ----------
// c1 back, c2 underside. The neck, the head and the back stay where the scarves, wings and riders expect them
function makeWolf(c1, c2, eye = '#ffd45e', o = {}) {
  const root = grp(), F = new Flesh(.86), bone = (p, x, y, z) => { const q = new T.Bone(); q.position.set(x, y, z); p.add(q); return q; }, ident = V3(), deep = shade(c1, .62), lt = blend(c1, c2, .35);
  const body = bone(root, 0, 0, 0), head = bone(root, 0, 1.12, .6), LP = [[-.17, .4], [.17, .4], [-.15, -.44], [.15, -.44]], legs = LP.map(([x, z]) => bone(root, x, .74, z)), up = legs.map(l => bone(l, 0, 0, 0)), lo = legs.map((l, i) => bone(up[i], 0, -.33, i < 2 ? -.02 : -.1)), paw = lo.map((l, i) => bone(l, 0, -.32, i < 2 ? .02 : .06)), tail = bone(root, 0, .96, -.58), tail2 = bone(tail, 0, -.02, -.3);
  const bones = [body, head, ...up, ...lo, ...paw, tail, tail2], N = (x, y, z) => { const k = ease3(.42, .74, z) * ease3(.7, 1.0, y); return k ? [0, 1 - k, 1, k] : 0; };
  const coat = (u, v, x, y, z) => { const t = ease3(.74, .98, y - Math.abs(x) * .3 + .1 * Math.sin(z * 9) * .3), s = bell(Math.abs(x), 0, .11) * ease3(.85, 1.02, y); return blend(blend(c2, c1, t), deep, s * .8); };
  // rump to throat
  F.tube([[0, .86, -.74, .02, .02], [0, .87, -.68, .15, .17], [0, .87, -.5, .225, .25], [0, .845, -.22, .205, .235], [0, .83, .06, .23, .275], [0, .85, .32, .265, .32], [0, .95, .5, .25, .3], [0, 1.07, .62, .205, .24], [0, 1.15, .7, .15, .17]], 26, 26, { b: N, kind: 'fur', rep: [5, 3], out: () => [0, 1, 0], r: (a, t) => 1 + .02 * Math.cos(a * 9 + t * 20) + .03 * bell(Math.abs(Math.abs(a - PI) - 1.3), 0, .5) * bell(t, .62, .1), col: coat });
  // tufts: a ruff round the neck, a crest along the back, and a deep chest
  const tuft = (p, d, w, c, b = N) => F.tube([[...p, w * .7, w * .2], [p[0] + d[0] * .5, p[1] + d[1] * .5, p[2] + d[2] * .5, w, w * .3], [p[0] + d[0], p[1] + d[1], p[2] + d[2], .004, .004]], 5, 4, { b, kind: 'fur', rep: [.8, .6], out: q => [p[0], p[1] - .95, .12], col: (u, v) => shade(c, .97 + .06 * v) });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 21; i++) { const a = (i + k * .5 + grain(i + k * 31) * .3) / 21 * PI * 2, x = Math.sin(a), y = Math.cos(a), R0 = [.185, .225, .25, .262][k], z = [.68, .58, .46, .32][k], cy = [1.1, 1.02, .94, .87][k], c = blend(c2, blend(c1, deep, .35 * ease3(.5, .9, y)), ease3(-.45, .35, y)); tuft([x * (R0 - .012), cy + y * (R0 - .012) * 1.15, z - y * .05], [x * (y > .2 ? .02 : .045), y * .01 - (y > .2 ? .085 : .07), -.2 - grain(i + k * 9) * .1], .036 + grain(i * 3 + k) * .014, shade(c, .95 + grain(i + k * 5) * .1)); }
  for (let i = 0; i < 13; i++) { const z = .24 - i * .075; for (const s of [-1, 1]) tuft([s * .04, 1.055 + .008 * Math.sin(i), z], [s * .02, .0, -.17], .03, shade(deep, .95 + grain(i) * .15), 0); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) tuft([s * (.17 + i % 2 * .02), .74 - i % 2 * .05, -.46 - i * .045 + .1], [s * .02, -.1, -.1], .06, i % 2 ? lt : c1, 0);
  // legs: straight in front, hocked behind
  LP.forEach(([x, z], i) => { const f = i < 2, s = Math.sign(x), w = (X, y) => { const k = ease3(.47, .35, y), h = ease3(.86, .66, y), p = ease3(.13, .07, y); return p ? [6 + i, 1 - p, 10 + i, p] : h < 1 ? [0, 1 - h, 2 + i, h] : [2 + i, 1 - k, 6 + i, k]; };
    F.tube(f ? [[x * .8, .92, z - .03, .06, .09], [x, .8, z, .095, .13], [x * 1.02, .62, z, .08, .095], [x, .42, z - .02, .055, .062], [x, .24, z - .01, .046, .05], [x, .1, z + .005, .048, .052]] : [[x * .7, .98, z + .02, .07, .13], [x * 1.05, .84, z + .02, .115, .185], [x * 1.1, .64, z + .02, .09, .125], [x * 1.04, .46, z - .07, .055, .066], [x, .36, z - .115, .045, .055], [x, .22, z - .08, .043, .047], [x, .1, z - .045, .046, .05]], 12, 16, { b: w, kind: 'fur', rep: [2, 1.6], col: (u, v, X, y) => blend(c2, c1, ease3(.38, .72, y) * .92) });
    const pz = f ? z + .01 : z - .035; F.tube([[x, .06, pz - .09, .001, .001], [x, .058, pz - .078, .034, .036], [x, .055, pz - .03, .058, .05], [x, .055, pz + .05, .068, .05], [x, .045, pz + .105, .06, .036], [x, .036, pz + .135, .02, .016], [x, .036, pz + .138, .001, .001]], 12, 9, { b: 10 + i, kind: 'fur', out: () => [0, 1, 0], col: tint_(c2) });
    for (let t = 0; t < 4; t++) { const X = x + (t - 1.5) * .032, Z_ = pz + .125 - Math.abs(t - 1.5) * .016; F.parts([P('sph', c2, X, .042, Z_, .036, .05, .062)], 10 + i, null, 'fur'); F.parts([P('cone', '#2a2224', X, .03, Z_ + .036, .014, .034, .014, PI / 2 + .3)], 10 + i, null, 'gloss'); } });
  // tail: a brush of long locks
  F.tube([[0, .97, -.6, .06, .06], [0, .93, -.72, .085, .085], [0, .86, -.92, .115, .115], [0, .8, -1.12, .1, .1], [0, .78, -1.3, .02, .02]], 10, 12, { b: (x, y, z) => { const k = ease3(-.8, -1, z); return [14, 1 - k, 15, k]; }, kind: 'fur', rep: [2, 2], out: () => [0, 1, .3], col: (u, v) => blend(c1, c2, ease3(.55, .9, v)) });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, t = i / 26, z = -.7 - t * .42, y = .94 - t * .15, q = .07 + .03 * Math.sin(t * 3); F.tube([[Math.sin(a) * q * .7, y + Math.cos(a) * q * .7, z, .035, .02], [Math.sin(a) * q * 1.35, y + Math.cos(a) * q * 1.3 - .02, z - .1, .04, .02], [Math.sin(a) * q * 1.1, y + Math.cos(a) * q - .05, z - .24, .003, .003]], 5, 4, { b: [14, 1 - ease3(.2, .6, t), 15, ease3(.2, .6, t) + .001], kind: 'fur', rep: [.3, .5], out: () => [Math.sin(a), Math.cos(a), .2], col: (u, v) => shade(blend(Math.cos(a) > .3 ? blend(c1, deep, .4) : c1, c2, ease3(.5, .8, t)), .85 + v * .25) }); }
  beastHead(F, 'wolf', c1, c2, 1, new T.Matrix4().compose(V3(0, 1.235, .74), new T.Quaternion(), V3(.66, .66, .66)), false, { noEyes: 1 });
  // what it wears
  const wr = WEARS[o.wear]?.(), wing = wr?.w, bp = []; if (o.wear === 'scarf') { F.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return [Math.sin(a) * .315, .99 + Math.cos(a) * .27, .6 - Math.cos(a) * .16, .075, .05]; }), 8, 30, { b: 0, kind: 'wool', rep: [1, 6], out: () => [0, .5, .8], col: '#c42a48' }); F.tube([[.17, .82, .82, .07, .02], [.2, .66, .87, .08, .02], [.19, .48, .84, .085, .02], [.19, .47, .84, .01, .005]], 8, 8, { b: 0, kind: 'wool', rep: [1, 2], col: (u, v) => v > .8 ? '#ffe3c0' : '#c42a48' }); }
  if (o.wear === 'garland') for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; bp.push(P('sph', ['#ff8fa8', '#fff2c8', '#c79bff'][i % 3], Math.sin(a) * .33, .98 + Math.cos(a) * .27, .6 - Math.cos(a) * .16, .15, .13, .1, -.4)); }
  if (wr?.b) bp.push(...wr.b); if (bp.length) F.parts(bp, 0); if (wr?.h) F.parts(wr.h, 1, new T.Matrix4().makeTranslation(0, 1.24, .74)); if (wing) root.add(...[-1, 1].map(s => grp(s * .2, 1.05, .05, merge(wing(s), soft))));
  F.mesh(bones, root); const e = []; for (const s of [-1, 1]) e.push(P('sph', '#1a1214', s * .11, .165, .335, .112, .104, .05, 0, s * .35), P('sph', eye, s * .112, .166, .345, .094, .09, .05, 0, s * .35), P('sph', '#120d10', s * .113, .166, .3605, .052, .058, .034, 0, s * .35), P('sph', '#fff', s * .1, .186, .376, .021));
  head.add(merge(e, glowMat, false)); root.userData = { legs, head, tail, lo, up, paw, tail2, body, t: 0, kn: [0, 0, 0, 0] }; return root;
}
const tint_ = h => (u, v) => shade(h, .9 + .12 * v);
function animWolf(g, dt, speed, howl) {
  const u = g.userData, k = Math.min(1, speed / 5), run = ease3(6, 11, speed), m = Math.min(1, dt * 12); u.t += dt * (speed > .3 ? 5 + speed : 2);
  // a trot has diagonal pairs; a gallop gathers the front and then the back
  u.legs.forEach((l, i) => { const ph = u.t + (i === 0 || i === 3 ? 0 : PI) * (1 - run) + run * (i < 2 ? i * .5 : PI * .85 + i * .4), s = Math.sin(ph), q = Math.cos(ph); l.rotation.x = s * k * (.62 + run * .25); const b = k * Math.max(0, -q) * (.8 + run * .5) + (i > 1 ? .04 : .02); u.lo[i].rotation.x = i < 2 ? b : b * .8; u.up[i].rotation.x = i < 2 ? -b * .45 : -b * .5; u.paw[i].rotation.x = -b * .4; });
  u.body.position.y = speed > .3 ? Math.abs(Math.cos(u.t)) * .035 * k : Math.sin(u.t * .8) * .006; u.body.rotation.x = run * Math.sin(u.t + .6) * .07; u.head.position.y = 1.12 + u.body.position.y;
  u.tail.rotation.y = Math.sin(u.t * (speed > .3 ? 1 : 3)) * .32; u.tail2.rotation.y = Math.sin(u.t * (speed > .3 ? 1 : 3) - .8) * .4; u.tail.rotation.x += ((speed > .3 ? .35 : .05) * -1 * (k * .8 + .2) - u.tail.rotation.x) * m; u.head.rotation.x += ((howl ? -.85 : Math.sin(u.t * .5) * .05) - u.head.rotation.x) * Math.min(1, dt * 7);
}

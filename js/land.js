// What the world is made of: grass, grit, wood grain, leaves, roof tiles, water and clouds, all drawn here.
const paper = (n, seed, draw) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); const wrap = f => { for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) { x.save(); x.translate(a, b); f(); x.restore(); } }; draw(x, r, wrap, v => { v = Math.round(v * 255); return `rgb(${v},${v},${v})`; }); return x.getImageData(0, 0, n, n).data; };
const tileTex = (n, layers) => { const d = new Uint8Array(n * n * 4).fill(255); layers.forEach((l, k) => { for (let i = 0; i < n * n; i++) d[i * 4 + k] = l[i * 4]; }); const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.keep = 1; return t; };
const near2 = (x, a, b, r) => a > -r && b > -r && a < x + r && b < x + r;
const blobs = (x, r, wrap, g, list) => { for (const [n, size, a] of list) for (let i = 0; i < n; i++) { const px = r() * 256, py = r() * 256, q = size * (.6 + r() * .8), v = r() < .5 ? 0 : 255; for (const A of [-256, 0, 256]) for (const B of [-256, 0, 256]) { if (!near2(256, px + A, py + B, q)) continue; const k = x.createRadialGradient(px + A, py + B, 0, px + A, py + B, q); k.addColorStop(0, `rgba(${v},${v},${v},${a})`); k.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = k; x.fillRect(px + A - q, py + B - q, q * 2, q * 2); } } };
// blades of grass, grit, soft mottling, wood grain
const landTex = tileTex(256, [
  paper(256, 7, (x, r, wrap, g) => { x.fillStyle = g(.34); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { const a = r() * 256, b = r() * 256, l = 10 + r() * 22, t = (r() - .5) * 1.5, v = .2 + r() * .3 + i / 1500 * .4, w = .8 + r() * 1.3; for (const A of [-256, 0, 256]) for (const B of [-256, 0, 256]) { if (!near2(256, a + A, b + B, 34)) continue; x.strokeStyle = g(v); x.lineWidth = w; x.beginPath(); x.moveTo(a + A, b + B); x.quadraticCurveTo(a + A + Math.sin(t) * l * .4, b + B - l * .6, a + A + Math.sin(t) * l, b + B - Math.cos(t) * l); x.stroke(); } } }),
  paper(256, 11, (x, r, wrap, g) => { blobs(x, r, wrap, g, [[60, 30, .22]]); for (let i = 0; i < 1500; i++) { const a = r() * 256, b = r() * 256, q = .5 + r() ** 3 * 4.2, v = .3 + r() * .55; for (const A of [-256, 0, 256]) for (const B of [-256, 0, 256]) { if (!near2(256, a + A, b + B, 6)) continue; x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(a + A + .6, b + B + .8, q, q * .8, 0, 0, 7); x.fill(); x.fillStyle = g(v); x.beginPath(); x.ellipse(a + A, b + B, q, q * .8, 0, 0, 7); x.fill(); } } }),
  paper(256, 23, (x, r, wrap, g) => blobs(x, r, wrap, g, [[34, 90, .3], [90, 40, .22], [220, 16, .15]])),
  paper(256, 31, (x, r, wrap, g) => { for (let i = 0; i < 420; i++) { const a = r() * 256, v = r(), w = .6 + r() * 2.6, wob_ = 2 + r() * 5, ph = r() * 6; for (const A of [-256, 0, 256]) { x.strokeStyle = v < .5 ? `rgba(0,0,0,${.1 + r() * .3})` : `rgba(255,255,255,${.06 + r() * .2})`; x.lineWidth = w; x.beginPath(); for (let y = -4; y <= 260; y += 8) x.lineTo(a + A + Math.sin(y / 256 * PI * 2 + ph) * wob_, y); x.stroke(); } } for (let i = 0; i < 5; i++) { const a = 20 + r() * 216, b = 20 + r() * 216; for (let k = 6; k > 0; k--) { x.strokeStyle = k % 2 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.12)'; x.lineWidth = 1.6; x.beginPath(); x.ellipse(a, b, k * 1.5, k * 3.2, 0, 0, 7); x.stroke(); } } }),
]);
const leafTex = tileTex(256, [paper(256, 47, (x, r, wrap, g) => { x.fillStyle = g(.08); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { const a = r() * 256, b = r() * 256, q = 7 + r() * 8, t = r() * 6.3, v = .16 + i / 900 * .72 + r() * .1; for (const A of [-256, 0, 256]) for (const B of [-256, 0, 256]) { if (!near2(256, a + A, b + B, 18)) continue; x.save(); x.translate(a + A, b + B); x.rotate(t); x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.moveTo(-q, 1.5); x.quadraticCurveTo(0, -q * .6 + 1.5, q, 1.5); x.quadraticCurveTo(0, q * .6 + 1.5, -q, 1.5); x.fill(); x.fillStyle = g(Math.min(1, v)); x.beginPath(); x.moveTo(-q, 0); x.quadraticCurveTo(0, -q * .62, q, 0); x.quadraticCurveTo(0, q * .62, -q, 0); x.fill(); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = .8; x.beginPath(); x.moveTo(-q, 0); x.lineTo(q, 0); x.stroke(); x.restore(); } } })]);
const windT = { value: 0 }, uLand = { value: landTex }, uLeaf = { value: leafTex };

// aT: where this point falls on the drawn surface (u, v), and what it is: 0 choose by colour, 1 roof tiles
const SURF_V = 'attribute vec3 aT; varying vec3 vT;\n', SURF_F = `uniform sampler2D uLand; varying vec3 vT;
  vec3 surface(vec3 c, float amt) {
    vec4 tx = texture2D(uLand, vT.xy * .42) - .5; float mx = max(c.r, max(c.g, c.b));
    float wood = smoothstep(.012, .05, c.r - c.g) * smoothstep(.004, .03, c.g - c.b) * (1. - smoothstep(.4, .62, mx));
    float fine = 1. - .8 * smoothstep(.3, .75, min(c.r, min(c.g, c.b))), d = mix(tx.g * .8 * fine, tx.a * 1.25, wood) + tx.b * .45 * (.4 + .6 * fine);
    if (vT.z > .5) { vec2 q = vec2(vT.x * 2.6, vT.y * 2.9); float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 id = vec2(floor(q.x), row), f = vec2(fract(q.x), fract(q.y)); float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5), rim = f.y + abs(f.x - .5) * abs(f.x - .5) * 1.1, px = max(fwidth(q.x), fwidth(q.y)), fade = 1. - smoothstep(.25, .8, px); d += fade * ((h - .5) * .34 + (smoothstep(.0, .16, f.x) * smoothstep(1., .84, f.x) - .85) * .4 - smoothstep(.72, .98, rim) * .42 + .12); }
    return c * max(.25, 1. + d * amt);
  }\n`;
const surfaced = (m, amt) => { m.onBeforeCompile = s => { s.uniforms.uLand = uLand; s.vertexShader = SURF_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT;'); s.fragmentShader = SURF_F + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = surface(diffuseColor.rgb, ${amt});`); }; m.customProgramCacheKey = () => 'surf' + amt; };
surfaced(flat, '1.'); surfaced(soft, '.42');

// leaves: a rounded clump with a ragged edge, brighter at the top, that stirs in the wind
const leafMat = new T.MeshLambertMaterial({ vertexColors: true }); leafMat.keep = 1;
leafMat.onBeforeCompile = s => {
  s.uniforms.uLeaf = uLeaf; s.uniforms.uWind = windT;
  s.vertexShader = 'uniform float uWind; attribute vec3 aT; varying vec3 vT; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vUp = normal.y; float ph = position.x * .35 + position.z * .27; transformed.x += sin(uWind * 1.3 + ph) * .07 + sin(uWind * 3.1 + position.y * 1.7) * .018; transformed.z += cos(uWind * 1.1 + ph * 1.3) * .05;');
  s.fragmentShader = 'uniform sampler2D uLeaf; varying vec3 vT; varying float vUp;\n' + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat lf = texture2D(uLeaf, vT.xy * .3).r, lf2 = texture2D(uLeaf, vT.yx * .11 + .37).r;')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nfloat nv = abs(dot(normal, normalize(vViewPosition))); if (nv < .5 * (.85 - lf) + .06) discard; normal = normalize(normal + vec3(dFdx(lf), dFdy(lf), 0.) * -.6 + vec3(lf2 - .5, lf - .5, 0.) * .5);\ndiffuseColor.rgb *= (.5 + lf * .85) * (.74 + .32 * smoothstep(-.7, .8, vUp)); diffuseColor.rgb += diffuseColor.rgb * vec3(.24, .2, -.05) * lf * smoothstep(.1, 1., vUp);');
};
const isLeaf = p => { if (p.leaf !== undefined) return p.leaf; if (p.g !== G.ico) return 0; const e = p.m.elements, s = Math.hypot(e[0], e[1], e[2]); if (s < .7) return 0; const [r, g, b] = hue(p.color); return g > b * 1.25 && g > r * 1.08 || r > g * 1.18 && b > g * 1.02 && r > b * 1.05 && r > .45 ? 1 : 0; };

// the ground: soft slopes, grass where it is green and grit where it is not
const landMat = new T.MeshLambertMaterial({ vertexColors: true }); landMat.keep = 1;
landMat.onBeforeCompile = s => {
  s.uniforms.uLand = uLand; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
  s.fragmentShader = 'uniform sampler2D uLand; varying vec3 vW;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    vec3 gc = diffuseColor.rgb; float green = smoothstep(.0, .07, gc.g - max(gc.r, gc.b)), pale = smoothstep(.55, .8, min(gc.r, min(gc.g, gc.b)));
    vec4 a = texture2D(uLand, vW.xz * .3) - .5, b = texture2D(uLand, mat2(.8, .6, -.6, .8) * vW.xz * .13) - .5; float far_ = texture2D(uLand, vW.zx * .021).b - .5;
    float steep = 1. - smoothstep(.78, .95, normalize(cross(dFdx(vW), dFdy(vW))).y * sign(normalize(cross(dFdx(vW), dFdy(vW))).y));
    float d = mix(a.g * .55 + b.g * .25, a.r * .85 + b.r * .55, green) * (1. - pale * .72) + far_ * .55 * (1. - pale * .6);
    gc *= 1. + d; gc += gc * vec3(.32, .1, -.18) * green * clamp(far_ * 2. + b.b, -.5, .6); gc = mix(gc, gc * (.72 + a.g * .5), steep * .6) * (1. - pale * .08);
    diffuseColor.rgb = gc;`);
};

// water: ripples, a sheen of sky, and the sun on it
function waterMat(col, o = {}) {
  const m = new T.MeshStandardMaterial({ color: col, transparent: true, opacity: o.opacity ?? .84, roughness: .16, metalness: 0 }), c = new T.Color(col), hot = c.r > c.b * 2;
  m.onBeforeCompile = s => { s.uniforms.uLand = uLand; s.uniforms.uWind = windT; s.uniforms.uSky = { value: hot ? new T.Color('#ffd06a') : hemi.color }; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D uLand; uniform float uWind; uniform vec3 uSky; varying vec3 vW;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      float wa = texture2D(uLand, vW.xz * .07 + vec2(uWind * .011, uWind * .007)).b, wb = texture2D(uLand, vW.zx * .11 - vec2(uWind * .009, -uWind * .013)).b, wc = texture2D(uLand, vW.xz * .31 + vec2(-uWind * .02, uWind * .017)).b;
      vec2 tl = vec2(wa - wb, wb - wc) * 1.1; normal = normalize(normal + (viewMatrix * vec4(tl.x, 0., tl.y, 0.)).xyz);
      float fz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.rgb *= .72 + wa * .5; diffuseColor.a = min(1., diffuseColor.a + fz * .3);`)
      .replace('#include <opaque_fragment>', `outgoingLight += uSky * (fz * .42 + smoothstep(.12, .2, abs(tl.x + tl.y)) * .05)${hot ? ' + diffuseColor.rgb * smoothstep(.45, .62, wa) * 1.1' : ''};\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'water' + hot; return m;
}
const waveTo = m => { m.onBeforeRender = () => { windT.value = performance.now() / 1000 % 3600; }; return m; };
// clouds drift across an ordinary daytime sky
function skyMat(info) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }); if (info.stars || info.room || info.name === 'Shellhaven') return m;
  m.onBeforeCompile = s => { s.uniforms.uLand = uLand; s.uniforms.uWind = windT; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = 'uniform sampler2D uLand; uniform float uWind; varying vec3 vW;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 dr = normalize(vW); vec2 cp = dr.xz / (abs(dr.y) + .16); float t = uWind * .0016;
      float n1 = texture2D(uLand, cp * .085 + t).b, n2 = texture2D(uLand, cp * .21 - t * .6 + .3).b, n3 = texture2D(uLand, cp * .55 + t * .4).b, cl = n1 * .58 + n2 * .29 + n3 * .13;
      float k = smoothstep(.5, .68, cl) * smoothstep(.03, .24, dr.y); vec3 lit = mix(vec3(.80, .85, .93), vec3(1.), smoothstep(.52, .72, cl + (n2 - n3) * .16)); diffuseColor.rgb = mix(diffuseColor.rgb, lit * mix(vec3(1.), diffuse, .85), k * .8);`); };
  m.customProgramCacheKey = () => 'sky'; return m;
}

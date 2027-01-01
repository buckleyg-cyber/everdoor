// Weather. Every land has its own. It follows the real clock, so everybody who is playing gets the same rain at the same time.
// Nothing here stops anybody from playing, and there is no lightning: no flashes, ever.
const SKIES = {
  // over: cloud cover. wind: how hard the trees move. fall: what comes down (see FLAKE). far: how far you can see when it is misty
  clear: {}, rain: { over: 1, rain: 1, wet: 1, wind: 1.5 }, pour: { over: 1, rain: 1.35, wet: 1, wind: 2, mist: .25 }, sunny: { over: .12, rain: .7, wet: 1, wind: 1.2 },
  mist: { over: .55, mist: 1, wind: .5 }, breeze: { wind: 2.6, fall: 'leaf' }, petals: { wind: 2, fall: 'petal' }, snow: { over: .8, fall: 'snow', mist: .3, wind: 1.4 }, ash: { over: .6, fall: 'ash', wind: .8 },
  letters: { fall: 'letter', wind: 1.3 }, sprinkles: { fall: 'sprinkle', over: .15 }, sand: { mist: .75, fall: 'sand', wind: 2.6 }, dust: { fall: 'star' }, glimmer: { fall: 'star' }, bubbles: { fall: 'bubble' }, inkrain: { over: .7, rain: .8, wet: 1, wind: 1.2, ink: 1 },
};
const WLAND = {
  hollow: 'clear clear clear clear rain rain breeze breeze mist', frost: 'clear clear clear snow snow snow mist', cloud: 'clear clear clear petals petals sunny mist', moon: 'clear clear clear glimmer glimmer mist mist',
  salt: 'clear clear clear clear rain rain sunny breeze mist', ember: 'clear clear clear ash ash breeze breeze', ink: 'clear clear clear letters letters inkrain', gear: 'clear clear clear rain rain mist', dino: 'clear clear clear pour pour sunny mist',
  reef: 'clear clear bubbles bubbles', sand: 'clear clear clear sand breeze', star: 'clear clear dust dust', sweet: 'clear clear sprinkles sprinkles petals',
};
// what comes down: shape, how fast, sway, size, how many, colours
const FLAKE = {
  leaf: [1, 1.1, 1.6, .17, .45, ['#d9742a', '#e8b03a', '#a8c04a', '#c2452f']], petal: [1, .7, 1.5, .13, .5, ['#ffb3cf', '#ffd6e4', '#fff0f4', '#ff8fb8']], snow: [0, 1.7, .9, .085, 1, ['#ffffff', '#ffffff', '#eef6ff', '#e0eeff']], ash: [0, .5, 1, .06, .7, ['#5a4a48', '#8a7a74', '#ff9a4a', '#3a3030']],
  letter: [3, .55, 1.4, .26, .32, ['#3a3a7a', '#5a4a9a', '#2a4a7a', '#7a3a6a']], sprinkle: [2, 2.6, .25, .085, .75, ['#ff5a8a', '#5ad0ff', '#ffe04a', '#8af08a']], sand: [0, .25, .8, .05, 1, ['#e8c070', '#f4dca0', '#d8a850', '#ffe8b0']], star: [0, .35, .9, .07, .35, ['#ffe9a0', '#a8ffe6', '#ffd0ff', '#c8d8ff']], bubble: [4, -.8, .6, .11, .3, ['#dffcff', '#ffffff', '#bff4ff', '#e8fff8']],
};

const WEATHER = {
  SLOT: 150, k: 'clear', a: 0, rain: 0, over: 0, mist: 0, wet: 0, bow: 0, wind: 1, force: null, shake: 0,
  // the weather in a land at a moment: which kind, and how much of it. It comes and goes over a quarter of a minute
  at(id, sec) {
    if (WEATHER.force) return [WEATHER.force, 1]; const L = WLAND[id]; if (!L) return ['clear', 0]; const n = Math.floor(sec / WEATHER.SLOT), e = sec - n * WEATHER.SLOT, list = L.split(' '); let h = Math.imul(n ^ 0x5bd1e995, 2654435761) ^ Math.imul([...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7), 1597334677); h = Math.imul(h ^ h >>> 15, 2246822519); h = (h ^ h >>> 13) >>> 0;
    return [list[h % list.length], sstep(0, 15, e) * (1 - sstep(WEATHER.SLOT - 15, WEATHER.SLOT, e))];
  },
  land: () => Z.dusk || Z.info.odd ? '' : Z.info.room ? Z.info.parent || '' : Z.id,
  tick(dt) {
    const W = WEATHER, [k, a] = W.at(W.land(), Date.now() / 1000), w = SKIES[k], go = (x, to, s) => x + (to - x) * Math.min(1, dt * s), jump = W.zone !== Z; W.k = k; W.a = a; const q = jump ? 1e6 : 1, was = W.rain;
    W.rain = go(W.rain, (w.rain || 0) * a, 1.2 * q); W.over = go(W.over, (w.over || 0) * a, .8 * q); W.mist = go(W.mist, (w.mist || 0) * a, .6 * q); W.wind = go(W.wind, 1 + ((w.wind || 1) - 1) * a, q); W.ink = go(W.ink || 0, w.ink ? a : 0, q);
    if (jump) { W.zone = Z; W.wet = W.past() ? 1 : Math.min(1, W.rain); W.bow = 0; W.best = W.rain; W.openU = W.rain > .22 && !Z.info.room ? 1 : 0; W.fall = 0; W.shake = 0; W.build(); } else W.wet = clampN(W.wet + (W.rain > .15 ? dt / 14 * W.rain : -dt / 75), 0, 1); // puddles fill quickly, and dry slowly
    W.best = Math.max(W.rain, (W.best || 0) - dt / 120); const low = GLOW.low || GFX.set === 1, i = Z.info, sunny = i.day && !Z.dusk && !i.room && SKYU.uSun.value.y > .1 ? 1 - (Z.night || 0) : 0;
    W.bow = go(W.bow, sunny * (k === 'sunny' ? a : W.rain > .02 && W.rain < .75 || W.wet > .35 && W.rain < .75 && W.best > .3 ? .9 : 0) * clampN(1.15 - W.over, 0, 1), .35);
    WETU.uWet.value = i.room ? 0 : W.wet * .9; WETU.uGust.value = low ? 1 : W.wind; SKYU.uOver.value = W.over; SKYU.uBow.value = i.room ? 0 : W.bow; const s = SKYU.uSun.value; SKYU.uAnti.value.set(-s.x, -.16 * Math.hypot(s.x, s.z), -s.z).normalize();
    W.fallTick(w, a, low); W.pud && W.pudTick(); W.sound(); if (W.splashes) W.ringTick(dt, low); W.brolly();
    if (playing && !busy && !i.room) { if (W.rain > .5 && tip('rain')) return; if (W.bow > .55 && tip('bow')) return; if (W.mist > .6 && k === 'mist' && tip('mist')) return; if (w.fall && a > .7 && TIPS['w' + w.fall] && tip('w' + w.fall)) return; }
    if (was >= .12 && W.rain < .12 && W.best > .5 && wolf && wolf.visible && playing && !jump) W.shake = 1.1;
  },
  // was it raining here a moment ago? Then there are puddles already
  past() { if (WEATHER.force) return false; const [k, a] = WEATHER.at(WEATHER.land(), Date.now() / 1000 - 45); return !!SKIES[k].wet && a > .4; },
  // grey light under cloud, and less to see in mist. LIFE.light has just set everything to what it would be on a fine day
  light() {
    const W = WEATHER, i = Z.info; if (i.room || Z.dusk || i.odd || !scene.fog) return; const o = W.over, C = W.C ||= { g: new T.Color(), c: new T.Color() }; if (i.day) { sun.intensity *= 1 - .5 * o; hemi.intensity *= 1 - .06 * o; sun.color.lerp(C.c.set('#dfe6f2'), o * .6); const f = scene.fog.color, l = f.r * .3 + f.g * .5 + f.b * .2; const gd = Z.gold || 0; f.lerp(C.g.setRGB(l * .82, l * .88, l * .95), o * (.62 - .42 * gd)).multiplyScalar(1 - o * (.06 + .34 * gd)); } // at sunset the hills keep their colour, and stay darker than the sky
    const m = W.mist, r = W.rain; scene.fog.near = i.fog[1] + (Math.min(6, i.fog[1]) - i.fog[1]) * m - 20 * Math.min(1, r) * (1 - m); scene.fog.far = i.fog[2] + (Math.min(88, i.fog[2]) - i.fog[2]) * m - 35 * Math.min(1, r) * (1 - m);
  },

  // ---------- what falls ----------
  geo(n) { const g = new T.InstancedBufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n; g.keep = 1; return g; },
  letters() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '700 58px Almendra, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...'aegkQR&?'].forEach((l, i) => x.fillText(l, i % 4 * 64 + 32, (i >> 2) * 64 + 32)); const t = new T.CanvasTexture(c); t.keep = 1; return t; },
  falling(n, box) {
    const m = new T.Mesh(WEATHER.geo(n), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uP: { value: new T.Vector4() }, uShape: { value: 0 }, uWind: { value: new T.Vector3() }, uBox: { value: new T.Vector3(...box) }, uC: { value: [0, 1, 2, 3].map(() => new T.Color()) }, uL: { value: 1 }, uTex: { value: null } },
      // uP: fall, sway, size, length of the streak
      vertexShader: `attribute vec4 aS; uniform float uT, uAmt, uShape; uniform vec4 uP; uniform vec3 uWind, uBox, uC[4]; varying vec2 vQ; varying vec3 vC; varying float vA; varying float vI;
        void main() { vec3 b = aS.xyz * uBox; float own = .75 + .5 * aS.w; b.y -= uT * uP.x * own; b.xz += uWind.xz * own; b.x += sin(uT * (.7 + aS.w) + aS.z * 40.) * uP.y; b.z += cos(uT * (.6 + aS.x) + aS.w * 40.) * uP.y * .7;
          vec3 c = cameraPosition - vec3(0., uBox.y * .12, 0.), p = mod(b - c + uBox * .5, uBox) - uBox * .5 + c; vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z, on = step(fract(aS.w * 7.13 + aS.x), uAmt);
          int ci = int(floor(fract(aS.x * 9.7 + aS.y) * 3.99)); vC = ci == 0 ? uC[0] : ci == 1 ? uC[1] : ci == 2 ? uC[2] : uC[3]; vQ = position.xy; vI = floor(aS.z * 7.99); vA = on * smoothstep(uBox.x * .5, uBox.x * .3, length(p.xz - c.xz)) * smoothstep(.6, 2.2, d);
          if (uP.w > 0.) { vec4 w = viewMatrix * vec4(normalize(vec3(uWind.y, uP.x, 0.)) * uP.w, 0.); vec2 a = w.xy, s = normalize(vec2(-a.y, a.x) + 1e-5); v.xyz += w.xyz * position.y; v.xy += s * position.x * uP.z * (1. + d * .05); }
          else { float r = aS.x * 6.3 + uT * (aS.y - .5) * 3.; vec2 q = position.xy; if (uShape > .5 && uShape < 2.5) q.x *= .35 + .65 * abs(sin(uT * (1.5 + aS.y * 2.) + aS.z * 9.)); if (uShape > 2.5) r = sin(uT + aS.x * 9.) * .5; v.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * q * uP.z * (.7 + .6 * aS.y); }
          gl_Position = projectionMatrix * v; if (on < .5) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform float uShape, uL, uAmt; uniform sampler2D uTex; varying vec2 vQ; varying vec3 vC; varying float vA; varying float vI;
        void main() { float r = length(vQ), a = 1.; vec3 c = vC * uL;
          if (uShape < -.5) a = (1. - abs(vQ.x)) * (1. - vQ.y * vQ.y) * .62; else if (uShape < .5) a = smoothstep(1., .35, r); else if (uShape < 1.5) { float w = abs(vQ.y) - .52 * (1. - vQ.x * vQ.x); a = smoothstep(.1, -.05, w); c *= .8 + .3 * smoothstep(0., .12, abs(vQ.y)); }
          else if (uShape < 2.5) { vec2 q = vec2(max(abs(vQ.x) - .62, 0.), vQ.y); a = smoothstep(.36, .28, length(q)); c *= .85 + .35 * smoothstep(-.3, .3, vQ.y); } else if (uShape < 3.5) { vec2 u = (vQ * .5 + .5 + vec2(mod(vI, 4.), 1. - floor(vI / 4.))) / vec2(4., 2.); a = texture2D(uTex, u).a; }
          else if (uShape < 4.5) a = smoothstep(1., .9, r) * (.12 + .6 * smoothstep(.68, .92, r) + .8 * smoothstep(.3, .1, length(vQ - vec2(-.35, .4)))); else a = pow(max(0., 1. - r), 1.6) * .17;
          a *= vA; if (a < .01) discard; gl_FragColor = vec4(c, a); #include <colorspace_fragment>
        }`.replace('#include', '\n#include'),
    })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.material.keep = 1; scene.add(m); return m;
  },
  fallTick(w, a, low) {
    const W = WEATHER, out = !Z.info.room, lum = .25 + .75 * clampN(hemi.intensity / 1.5 * (1 - (Z.night || 0) * .45), .2, 1), wx = (W.blow = (W.blow || 0) + Math.min(.05, W.dt) * (W.wind - .6)), set = (m, n, P_, shape, C, L) => { const u = m.material.uniforms; m.visible = n > .01; if (!m.visible) return; u.uT.value = W.t; u.uAmt.value = n; u.uP.value.set(...P_); u.uShape.value = shape; u.uL.value = L; if (m.C !== C) { m.C = C; u.uC.value.forEach((c, i) => c.set(C[i % C.length])); } };
    W.drops ||= W.falling(900, [30, 16, 30]); W.bits ||= W.falling(700, [36, 14, 36]); W.haze ||= W.falling(7, [56, 6, 56]); const D = W.drops, B = W.bits, H = W.haze;
    set(D, out ? Math.min(1, W.rain * .75) * (low ? .5 : 1) : 0, [17 + 3 * W.rain, 0, .017, .5], -1, W.ink > .3 ? W.INK : W.DROP, lum * 1.05); D.material.uniforms.uWind.value.set(wx * 3, -1.6 * W.wind, 0);
    const f = FLAKE[w.fall] || W.last; if (w.fall) W.last = f; W.fall = (W.fall || 0) + ((w.fall && out ? a : 0) - (W.fall || 0)) * Math.min(1, W.dt * 1.5); if (f) { set(B, out ? W.fall * f[4] * (low ? .6 : 1) : 0, [f[1], f[2], f[3], 0], f[0], f[5], w.fall === 'star' ? 1 : lum); const u = B.material.uniforms; u.uWind.value.set(wx * 2.2, 0, wx * .8); if (f[0] === 3) u.uTex.value ||= W.letters(); }
    set(H, out && !low ? W.mist * .9 : 0, [0, 1.2, 6, 0], 5, W.FOG ||= [scene.fog.color, scene.fog.color, scene.fog.color, scene.fog.color], 1); H.material.uniforms.uWind.value.set(W.t * .5, 0, W.t * .15); if (H.visible) H.material.uniforms.uC.value.forEach(c => c.copy(scene.fog.color).lerp(W.WHITE ||= new T.Color('#fff'), .25 * (1 - (Z.night || 0))));
  },
  DROP: ['#dcecff', '#cfe4fb', '#e8f4ff', '#c4dcf4'], INK: ['#4a5ab8', '#6a5ac0', '#3a4a9a', '#8a6ad0'],

  // ---------- puddles ----------
  // they lie where the ground is level, near the paths if possible. L: [x, z, size, height]
  spots() {
    const id = Z.id, L = []; if (!WLAND[id] || !/rain|pour|sunny/.test(WLAND[id])) return L; const r = seeded([...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 99) >>> 1 | 1), Y = id === 'cloud' ? Z.top : Z.h, P_ = id === 'cloud' ? null : Z.path || [[[0, 46], [0, 10]], [[-30, 10], [30, 10]]], wy = Z.water ? Z.water.y : -99, R_ = Math.min(Z.R, 80);
    for (let t = 0; t < 900 && L.length < 26; t++) { let x, z; if (P_ && t % 4) { const [a, b] = P_[Math.floor(r() * P_.length)], k = r(); x = a[0] + (b[0] - a[0]) * k + (r() - .5) * 9; z = a[1] + (b[1] - a[1]) * k + (r() - .5) * 9; } else if (P_) { x = (r() - .5) * R_ * 1.8; z = (r() - .5) * R_ * 1.8; } else { const p = Z.isl[Math.floor(r() * Z.isl.length)], a = r() * 6.3, d = r() * p.r * .7; x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
      const s = .9 + r() * r() * 1.7, H = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]].map(([a, b]) => Y(x + a * s, z + b * s)), lo = Math.min(...H), hi = Math.max(...H); if (hi - lo > (t < 500 ? .13 : .2) || lo < wy + .25 || lo < -50 || Math.hypot(x, z) > R_ || L.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + s + 1) || Z.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + s * .8) || id !== 'cloud' && Z.plats.some(q => Math.hypot(q.x - x, q.z - z) < q.r + s) || [...Z.doors, Z.spots.exit, Z.board].some(q => q && Math.hypot(q.x - x, q.z - z) < s + 1.6)) continue; L.push([x, z, s, hi + .035]); }
    return L;
  },
  build() {
    const W = WEATHER; W.pud = null; W.puds = Z.info.room ? [] : W.spots(); if (!W.puds.length) return; const n = W.puds.length, p = [], q = [], ix = []; W.puds.forEach(([x, z, s, y], i) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.push(x + a * s * 1.15, y, z + b * s * 1.15); q.push(a * 1.15, b * 1.15, i * .37 % 1); } const o = i * 4; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(q, 3)); g.setIndex(ix); W.pud = new T.Mesh(g, W.pudMat()); W.pud.frustumCulled = false; W.pud.renderOrder = 1; Z.g.add(W.pud);
  },
  // a puddle is a small mirror: it shows the sky, the sun, the moon and the nearest lamps, and it is broken up by the drops
  pudMat() {
    return WEATHER.pm ||= Object.assign(new T.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uLand, uT: { value: 0 }, uWet: WETU.uWet, uRain: { value: 0 }, uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uInk: { value: 0 }, uFog: { value: new T.Vector2() }, uSun: SKYU.uSun, uMoon: SKYU.uMoon, uShine: { value: new T.Vector2() }, uLW: { value: lampW }, uLC: { value: lampC } },
      vertexShader: 'attribute vec3 aP; varying vec3 vP, vW; void main() { vP = aP; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D uLand; uniform float uT, uWet, uRain, uInk; uniform vec3 uTop, uHor, uSun, uMoon; uniform vec2 uFog, uShine; uniform vec4 uLW[${LAMPS}], uLC[${LAMPS}]; varying vec3 vP, vW;
        vec2 ring(vec2 p, float s) { vec2 c = floor(p), f = fract(p) - .5; float h = fract(sin(dot(c, vec2(12.99, 78.23)) + s) * 43758.5), t = fract(uT * .9 + h); vec2 o = vec2(fract(h * 17.3), fract(h * 31.7)) * .5 - .25, d = f - o; float l = length(d) + 1e-4; return d / l * sin(34. * (l - t * .42)) * smoothstep(.12, .0, abs(l - t * .42)) * (1. - t) * smoothstep(.5, .4, l); }
        void main() { float r = length(vP.xy) + (texture2D(uLand, vW.xz * .13 + vP.z).b - .5) * .9, full = uWet * 1.02, a = smoothstep(full, full - .16, r) * smoothstep(.08, .3, uWet); if (a < .01) discard;
          vec2 n2 = (ring(vW.xz * 2.1, 1.) + ring(vW.xz * 3.3 + 7., 5.)) * .34 * min(1., uRain) + (vec2(texture2D(uLand, vW.xz * .09 + uT * .01).b, texture2D(uLand, vW.zx * .09 - uT * .013).b) - .5) * .05;
          vec3 n = normalize(vec3(n2.x, 1., n2.y)), V = normalize(cameraPosition - vW), R = reflect(-V, n); float f = .32 + .68 * pow(1. - max(dot(V, n), 0.), 3.);
          vec3 s = mix(uHor, uTop, smoothstep(.02, .62, R.y)); vec2 cp = R.xz / (max(R.y, 0.) + .2); s = mix(s, mix(uHor, vec3(max(uTop.b, uHor.b)) * 1.05, .6), smoothstep(.47, .62, texture2D(uLand, cp * .1 + uT * .0016).b) * .55);
          s += vec3(1., .86, .6) * uShine.x * (pow(max(dot(R, uSun), 0.), 220.) * 1.6 + pow(max(dot(R, uSun), 0.), 14.) * .18) + vec3(.8, .86, 1.) * uShine.y * (smoothstep(.994, .997, dot(R, uMoon)) * .8 + pow(max(dot(R, uMoon), 0.), 40.) * .25);
          for (int i = 0; i < ${LAMPS}; i++) { if (uLW[i].w <= 0.) break; s += uLC[i].rgb * pow(max(dot(R, normalize(uLW[i].xyz - vW)), 0.), 70.) * .9; }
          vec3 c = mix(mix(vec3(.05, .06, .055), vec3(.03, .03, .16), uInk), s, f); c += (abs(n2.x) + abs(n2.y)) * .25 * uHor; float fg = smoothstep(uFog.x, uFog.y, distance(cameraPosition, vW)); gl_FragColor = vec4(min(c, 1.), a * (.72 + .2 * f) * (1. - fg));
          #include <colorspace_fragment>
        }`,
    }), { keep: 1 });
  },
  pudTick() { const W = WEATHER, u = W.pud.material.uniforms, c = Z.sky.material.color, o = W.over, grey = k => { const l = k.r * .3 + k.g * .5 + k.b * .2; k.lerp(W.C2.setRGB(l * .74, l * .8, l * .88), o * .7); }; W.C2 ||= new T.Color(); W.pud.visible = W.wet > .06; if (!W.pud.visible) return; u.uT.value = W.t; u.uRain.value = W.rain; u.uInk.value = Math.max(W.ink || 0, Z.id === 'ink' ? .8 : 0); u.uTop.value.set(Z.info.sky[0]).multiply(c); u.uHor.value.set(Z.info.sky[1]).multiply(c); if (Z.gold) u.uHor.value.lerp(W.C2.set('#ff9a5a'), Z.gold * .55); grey(u.uTop.value); grey(u.uHor.value); u.uFog.value.set(scene.fog.near, scene.fog.far); u.uShine.value.set(SKYU.uS.value * (1 - SKYU.uN.value) * (1 - o * .9), SKYU.uM.value * (1 - o * .8)); },
  puddle: (x, z) => WEATHER.wet > .25 && WEATHER.puds.find(p => Math.hypot(p[0] - x, p[1] - z) < p[2] * WEATHER.wet * .9),
  splash(x, y, z, big) { const C = WEATHER.ink > .3 || Z.id === 'ink' ? ['#5a6ac8', '#8a7ad8'] : ['#d8ecff', '#a8d0f0']; for (let i = 0; i < (big ? 4 : 1); i++) burst(x, y + .1, z, C[i % 2], big ? 11 : 6, big ? 3.2 : 1.7); if (AC && !SV.mute) { tone(big ? 520 : 760, big ? .2 : .09, big ? .08 : .035, 'sine', 0, big ? 150 : 300); if (big) tone(900, .12, .03, 'triangle', .05, 300); } },
  // running through them, and jumping in with both feet
  feet(dt) {
    const W = WEATHER; if (!W.puds?.length || W.wet < .25) { W.up = 0; return; } const p = W.puddle(me.p.x, me.p.z), low = p && me.p.y < p[3] + .35; if (me.air > .1) W.up = Math.max(W.up || 0, me.air); else { if (W.up > .1 && low) { W.splash(me.p.x, p[3], me.p.z, 1); bump('splash'); } W.up = 0; }
    W.step = (W.step || 0) - dt; if (low && me.air <= .1 && me.sp > 1.5 && W.step < 0) { W.step = me.sp > 7 ? .2 : .32; W.splash(me.p.x, p[3], me.p.z); }
  },

  // ---------- rings where the drops land ----------
  ringTick(dt, low) {
    const W = WEATHER, S_ = W.splashes, n = S_.n, on = W.rain > .1 && !low && !Z.info.room && W.ink < .9; S_.m.visible = on || S_.live > 0; if (!S_.m.visible) return; S_.due += on ? dt * 70 * W.rain : 0; S_.live -= dt; const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    for (; S_.due > 1; S_.due--) { const a = Math.random() * 6.3, d = 1 + Math.sqrt(Math.random()) * 10, x = me.p.x + fx * 3 + Math.cos(a) * d, z = me.p.z + fz * 3 + Math.sin(a) * d, y = Math.max(Z.top(x, z), Z.water && Math.hypot(x - Z.water.x, z - Z.water.z) < Z.water.r ? Z.water.y : -99); if (y < -50) continue; const i = S_.i = (S_.i + 1) % n; S_.live = .6; for (let j = 0; j < 4; j++) { S_.p.set([x, y + .05, z], (i * 4 + j) * 3); S_.b[i * 4 + j] = W.t; } }
    const g = S_.m.geometry; g.attributes.position.needsUpdate = g.attributes.aB.needsUpdate = true; S_.m.material.uniforms.uT.value = W.t;
  },
  rings() {
    const n = 48, p = new Float32Array(n * 12), b = new Float32Array(n * 4).fill(-9), q = [], ix = []; for (let i = 0; i < n; i++) { q.push(-1, -1, 1, -1, -1, 1, 1, 1); ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aB', new T.BufferAttribute(b, 1)); g.setAttribute('aQ', new T.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 } }, vertexShader: 'attribute float aB; attribute vec2 aQ; uniform float uT; varying vec2 vQ; varying float vK; void main() { vK = clamp((uT - aB) / .45, 0., 1.); vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(aQ.x, 0., aQ.y) * .2, 1.); if (vK >= 1.) gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'varying vec2 vQ; varying float vK; void main() { float r = length(vQ), a = smoothstep(.2, .0, abs(r - (.15 + vK * .75))) * (1. - vK) * .5; if (a < .02) discard; gl_FragColor = vec4(.86, .93, 1., a); }' })); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m); return { m, n, p, b, i: 0, due: 0, live: 0 };
  },

  // ---------- umbrellas: everybody grown up has one. The children would rather get wet ----------
  brolly() {
    const W = WEATHER; if (!W.um) { const g = merge([...[0, 1, 2, 3, 4, 5, 6, 7].map(i => P(new T.ConeGeometry(.5, 1, 4, 1, false), i % 2 ? '#ffffff' : '#dcdcdc', Math.cos(i * .785) * .36, 0, Math.sin(i * .785) * .36, .62, .3, .62, 0, -i * .785)), P('cone', '#f4f4f4', 0, .1, 0, 1.5, .42, 1.5), P('cyl', '#8a8a8a', 0, -.75, 0, .05, 1.7, .05), P('sph', '#c8c8c8', 0, .34, 0, .09)], soft).geometry; g.keep = 1; W.um = new T.InstancedMesh(g, soft, 24); W.um.frustumCulled = false; W.um.count = 0; W.um.castShadow = true; scene.add(W.um); ['#d9455a', '#e8a83a', '#3f8fc0', '#5aa85a', '#8a5ac0', '#e87aa0', '#3aa8a0', '#f0e0c0'].forEach((c, i) => { for (let j = i; j < 24; j += 8) W.um.setColorAt(j, new T.Color(c)); }); W.M = new T.Matrix4(); W.Q = new T.Quaternion(); W.S = new T.Vector3(); W.V = new T.Vector3(); W.UP = new T.Vector3(0, 1, 0); }
    W.openU = (W.openU || 0) + ((W.rain > .22 && !Z.info.room ? 1 : 0) - (W.openU || 0)) * Math.min(1, W.dt * 3); let n = 0; if (W.openU > .03) { const L = (W.who ||= new Map()); for (const o of [...Z.agents.filter(a => !a.kid), ...npcs]) { const m = o.m; if (n >= 24 || !m.userData.arms || !m.visible || o.wolf || Math.hypot(m.position.x - me.p.x, m.position.z - me.p.z) > 46) continue; const s = m.scale.x, y = m.rotation.y; W.Q.setFromAxisAngle(W.UP, y); W.V.set(-.3, 2.62, .12).applyQuaternion(W.Q).multiplyScalar(s).add(m.position); W.M.compose(W.V, W.Q, W.S.set(s * (.25 + .75 * W.openU), s * (.6 + .4 * W.openU), s * (.25 + .75 * W.openU))); W.um.setMatrixAt(n++, W.M); } } W.um.count = n; W.um.visible = n > 0; if (n) W.um.instanceMatrix.needsUpdate = true;
    W.talkT = (W.talkT ?? 8) - W.dt; if (W.talkT < 0) { W.talkT = 9 + Math.random() * 9; const say = W.rain > .4 ? W.SAY.rain : W.bow > .5 ? W.SAY.bow : W.k === 'mist' && W.mist > .6 ? W.SAY.mist : SKIES[W.k].fall && W.a > .6 ? W.SAY[SKIES[W.k].fall] : null, near_ = say && playing && Z.agents.filter(a => !a.bub && a.say !== undefined && !['chat', 'meet', 'wait', 'fire', 'tag'].includes(a.st) && Math.hypot(a.m.position.x - me.p.x, a.m.position.z - me.p.z) < 13); if (near_?.length) { const a = pick(near_), L = a.kid && W.rain > .4 ? W.SAY.kid : say; AG.say(a, pick(L)); } }
  },
  SAY: {
    rain: ['Good for the cabbages.', 'I left my washing out!', 'I like the sound of it.', 'It will pass.'], kid: ['Puddles!', 'Biggest splash wins!', 'I am already wet!'], bow: ['Look! A rainbow!', 'Red is on the outside.'], mist: ['Is that you?', 'I can hear the sea. I think.', 'A cloud has come to visit.'], leaf: ['Hold on to your hat!', 'What a wind!'], petal: ['It is raining petals!', 'Achoo!'], snow: ['Snowball weather!', 'My nose has gone.'], ash: ['The dragon sneezed.', 'Mind your cocoa.'],
    letter: ['I caught an R!', 'Somebody has dropped a word.'], sprinkle: ['Open your mouth!', 'Breakfast!'], sand: ['There is sand in my tea.', 'Close your eyes!'], star: ['Make a wish.', 'It tickles.'], bubble: ['Blub.', 'The whale is laughing.'],
  },

  // ---------- sound ----------
  sound() {
    if (!AC || AC.state !== 'running') return; const W = WEATHER; if (!W.hiss) { const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .004 ? 1 : .32); const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(AC.destination); s.start(); W.hiss = { g, f }; }
    const room = Z.info.room; W.hiss.g.gain.setTargetAtTime(SV.mute ? 0 : Math.min(1.3, W.rain) * (room ? .035 : .075), AC.currentTime, .6); W.hiss.f.frequency.setTargetAtTime(room ? 480 : 2300, AC.currentTime, .3);
    if (W.k === 'pour' && W.rain > .8 && !SV.mute) { W.rum = (W.rum ?? 12) - W.dt; if (W.rum < 0) { W.rum = 18 + Math.random() * 20; tone(58, 2.2, .05, 'sine', 0, 36); tone(44, 2.8, .04, 'sine', .5, 30); } } // a long way off, and never a flash
  },
  // the wolf shakes itself dry as soon as the rain stops
  dry(dt) { const W = WEATHER; if (W.shake <= 0 || !wolf) return; if (riding || PUP.now || busy) { W.shake = 0; return; } const t = W.shake; W.shake -= dt; wolf.rotation.z = Math.sin(t * 42) * .2 * Math.min(1, t * 2); if (Math.random() < .4) burst(wp.x, wp.y + .8, wp.z, '#d8ecff', 5, 2.6); if (W.shake <= 0) { wolf.rotation.z = 0; if (Math.hypot(wp.x - me.p.x, wp.z - me.p.z) < 4) toast(`${SV.wolf.name} shakes. Now you are wet too.`, 2600); } },
};
WEATHER.splashes = WEATHER.rings();
{ const l1 = LIFE.light; let t0 = performance.now(); LIFE.light = t => { l1(t); const W = WEATHER, n = performance.now(); W.dt = clampN((n - t0) / 1000, 0, .1); t0 = n; W.t = n / 1000 % 3600; W.tick(W.dt); W.light(); }; }
{ const d1 = discover; discover = () => { d1(); WEATHER.feet(WEATHER.dt || 0); WEATHER.dry(WEATHER.dt || 0); }; }
Object.assign(TIPS, {
  rain: ['Rain', 'Rain leaves puddles. Run through one, or jump in with both feet.'], bow: ['A rainbow!', 'Put the Sun behind you, and look up. Each raindrop bends the sunlight and splits it into colours. Red is always on the outside.'], mist: ['Mist', 'Mist is a cloud that has come down to the ground. Follow the lamps, and the arrow.'], wleaf: ['A windy day', 'In autumn, trees stop making the green in their leaves. The red and the gold were there all along.'],
  wletter: ['It is raining letters', 'Inkwell has lost a book somewhere up there. Nobody knows what it was about.'], wash: ['Ash', 'A volcano can throw ash up higher than any bird flies. This lot is only the dragon, clearing her throat.'], wsprinkle: ['Sprinkles', 'In Sugarfold, the weather is a topping.'],
});
{ const i = GUIDE_.findIndex(g => g[0] === 'Hide and seek'); GUIDE_.splice(i + 1, 0, ['Weather', ['Each land has weather of its own, and it changes every few minutes. Everybody who is playing together sees the same.', 'Rain fills the puddles, and they dry up slowly afterwards. You can splash in them.', 'To find a rainbow, look away from the Sun while it is raining, or just after.', 'It is only weather. It cannot hurt you, and there is never any lightning.']]); }

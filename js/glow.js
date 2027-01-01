// Light. Richer colour for everything that is drawn, soft halos round whatever shines, and real pools of light from the nearest few.

// ---------- colour: every material ends with this, so there is no extra pass over the screen ----------
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float l = dot(color, vec3(.2126, .7152, .0722)); color = max(mix(vec3(l), color, 1.05), 0.); // a little more colour
  color *= mix(vec3(.84, .93, 1.1), vec3(1.05, .985, .97), smoothstep(0., .5, l)); // cool in the shade, warm in the sun
  vec3 hi = .5 + .5 * (1. - exp((.5 - color) / .5)); return mix(color, hi, step(.5, color)); // bright things keep their colour, and do not burn out to white
}`);
const richer = r => { r.toneMapping = T.CustomToneMapping; r.toneMappingExposure = 1; };

// ---------- pools of light: the same few lines go into both kinds of lit material ----------
const LAMPS = 6, lampP = new Float32Array(LAMPS * 4), lampC = new Float32Array(LAMPS * 4), lampW = new Float32Array(LAMPS * 4); // where (as the camera sees it) and reach; colour
for (const k of ['lambert', 'standard', 'physical']) Object.assign(T.ShaderLib[k].uniforms, { uLampP: { value: lampP }, uLampC: { value: lampC } });
T.ShaderChunk.lights_pars_begin = `uniform vec4 uLampP[${LAMPS}]; uniform vec4 uLampC[${LAMPS}];\n` + T.ShaderChunk.lights_pars_begin;
T.ShaderChunk.lights_fragment_end += `
  for (int li = 0; li < ${LAMPS}; li++) { vec4 lp = uLampP[li]; if (lp.w <= 0.) break; vec3 ld = lp.xyz + vViewPosition; float lq = dot(ld, ld) / (lp.w * lp.w); if (lq >= 1.) continue;
    float lf = 1. - lq; reflectedLight.directDiffuse += diffuseColor.rgb * uLampC[li].rgb * lf * lf * (.35 + .65 * max(0., dot(normal, normalize(ld)))); }`;

const GLOW = {
  low: false, flashes: [], day: { value: 0 }, v: new T.Vector3(),
  // how much halos and lamps show: faint at noon, full at night and in the dark lands
  dark: Z_ => Z_.info.room ? .5 : Z_.info.odd ? .8 : Z_.info.stars ? 1 : Z_.id === 'reef' ? .55 : .2 + .8 * Math.max(Z_.night || 0, (Z_.gold || 0) * .55, Z_.dusk ? .8 : 0),
  // gather shining things that sit close together into one light each
  find(parts) {
    const L = []; for (const p of parts) { const e = p.m.elements, s = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); if (s < .2 || p.dull) continue;
      const c = new T.Color(p.color), o = L.find(o => Math.hypot(o.x - e[12], o.y - e[13], o.z - e[14]) < Math.max(.9, o.s * .6)); if (o) { if (s > o.s) o.s = s; } else L.push({ x: e[12], y: e[13], z: e[14], s, c }); }
    return L;
  },
  // all the halos of a land are one mesh: a soft disc for each, turned to the camera, and nudged towards it so that the lamp does not cut it in half
  // and the ones that stand by themselves: camp fires, beacons, an open door. Anything that walks, or can be picked up, is left out
  more(Z_) {
    const L = [], own = new Set([items, npcs, foeObjs, Z_.agents, Z_.critters, Z_.fliers, Z_.beasts, Z_.wild].flatMap(l => (l || []).map(o => o.m || o.g))), b = new T.Vector3(); Z_.g.updateMatrixWorld(true);
    const look = o => { if (own.has(o) || !o.visible || L.length > 90) return; if (o.isMesh && o.userData.door) { const leaf = o.parent.userData.leaf; if (leaf && leaf.rotation.y < -.5) { o.getWorldPosition(b); L.push({ x: b.x, y: b.y + 2, z: b.z, s: 2, c: new T.Color(o.userData.door) }); } }
      else if (o.isMesh && o.material === glowMat && !o.userData.many) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r > .14 && r < 4) { const a = g.attributes.color, c = new T.Color(0, 0, 0); for (let i = 0; i < a.count; i += 3) { c.r += a.getX(i); c.g += a.getY(i); c.b += a.getZ(i); } c.multiplyScalar(3 / a.count); b.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); L.push({ x: b.x, y: b.y, z: b.z, s: Math.min(3, r * 1.5), c }); } }
      for (const k of o.children) look(k); }; look(Z_.g); return L;
  },
  make(Z_) {
    const L = Z_.lights = GLOW.find(Z_.shine || []).concat(GLOW.more(Z_)); Z_.near_ = null; if (!L.length) return; const n = L.length, p = new Float32Array(n * 12), c = new Float32Array(n * 12), q = new Float32Array(n * 12), ix = [], k = new T.Color();
    L.forEach((o, i) => { const r = clampN(.85 + o.s * 1.15, 1, 7), h = {}; k.copy(o.c).getHSL(h); k.setHSL(h.h, Math.min(1, h.s * 1.25), Math.min(.62, h.l)); o.k = k.clone(); o.reach = clampN(4.5 + o.s * 2.4, 5, 11); for (let j = 0; j < 4; j++) { p.set([o.x, o.y, o.z], (i * 4 + j) * 3); c.set([k.r, k.g, k.b], (i * 4 + j) * 3); q.set([j % 2 * 2 - 1, (j >> 1) * 2 - 1, r], (i * 4 + j) * 3); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('aQ', new T.BufferAttribute(q, 3)); g.setIndex(ix);
    const m = new T.Mesh(g, GLOW.mat); m.frustumCulled = false; m.renderOrder = 3; m.userData.halo = 1; Z_.g.add(m);
  },
  mat: Object.assign(new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uK: { value: 1 }, uT: { value: 0 } },
    vertexShader: 'attribute vec3 color; attribute vec3 aQ; uniform float uT; varying vec3 vC; varying vec2 vQ; varying float vA; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); float d = -v.z; vC = color; vQ = aQ.xy; vA = smoothstep(170., 60., d) * smoothstep(.8, 4., d) * (.93 + .07 * sin(uT * 2.3 + position.x * 3.1 + position.z * 1.7)); v.xyz *= 1. - min(.5, aQ.z * .3 / max(d, .01)); v.xy += aQ.xy * aQ.z * (1. + d * .006) * (1. - min(.5, aQ.z * .3 / max(d, .01))); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'uniform float uK; varying vec3 vC; varying vec2 vQ; varying float vA; void main() { float r = length(vQ); if (r > 1.) discard; float f = 1. - r; gl_FragColor = vec4(vC * (f * f * f * .62 + exp(-r * r * 22.) * .35) * uK * vA, 1.); }',
  }), { keep: 1 }),
  // a spell lights up the ground for a moment
  flash(x, y, z, col, s = 1) { const c = new T.Color(col); if (c.getHSL({}).l < .25) return; GLOW.flashes.push({ x, y, z, k: c, reach: 5 + 4 * s, t: .6, T: .6 }); if (GLOW.flashes.length > 2) GLOW.flashes.shift(); },
  tick(dt) {
    for (const f of GLOW.flashes) f.t -= dt; GLOW.flashes = GLOW.flashes.filter(f => f.t > 0); if (!Z) return; const k = GLOW.dark(Z); GLOW.mat.uniforms.uK.value = Math.min(1, k * 1.05); GLOW.mat.uniforms.uT.value = clock % 1000;
    const L = GLOW.now = []; if (GLOW.low || !Z.lights) { if (!GLOW.low) for (const f of GLOW.flashes) L.push({ ...f, a: 1.5 * f.t / f.T }); return; }
    const c = playing ? me.p : cam.position; let N = Z.near_; if (!N || (Z.nearT = (Z.nearT || 0) - dt) <= 0) { Z.nearT = .25; N = Z.near_ = Z.lights.slice().sort((a, b) => (a.x - c.x) ** 2 + (a.z - c.z) ** 2 - (b.x - c.x) ** 2 - (b.z - c.z) ** 2).slice(0, LAMPS + 3); }
    for (const f of GLOW.flashes) L.push({ ...f, a: 1.5 * f.t / f.T }); const d = o => Math.hypot(o.x - c.x, o.z - c.z), M = N.map(o => [d(o), o]).sort((a, b) => a[0] - b[0]), room = LAMPS - L.length, edge = Math.min(36, M[room] ? M[room][0] : 99); // the last one fades away before it is dropped
    for (let i = 0; i < room && i < M.length; i++) { const a = clampN((edge - M[i][0]) / 5, 0, 1) * k; if (a > .02) L.push({ ...M[i][1], a: a * (.9 + .05 * Math.sin(clock * 3 + i)) }); }
  },
  // just before the world is drawn, and only the world: the little pictures in the shop have their own light
  aim(cam_) { lampP.fill(0); lampW.fill(0); (GLOW.now || []).slice(0, LAMPS).forEach((o, i) => { const v = GLOW.v.set(o.x, o.y, o.z).applyMatrix4(cam_.matrixWorldInverse); lampP.set([v.x, v.y, v.z, o.reach], i * 4); lampW.set([o.x, o.y, o.z, 1], i * 4); lampC.set([o.k.r * o.a * 1.5, o.k.g * o.a * 1.5, o.k.b * o.a * 1.5, 1], i * 4); }); },
};

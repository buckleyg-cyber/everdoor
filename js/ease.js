// Finding your way: an arrow that goes round water and big buildings, how far there is to go, and quick travel to lands you have already seen.
const WAYF = {
  st: 2, goal: null, t: 0, to: null,
  wet: (x, z) => { const k = Z.kill ?? Z.water?.kill; return k !== undefined && Z.top(x, z) < k + .15; },
  grid() { // which squares of this land can be walked on? Worked out once for each visit
    if (Z.nav) return Z.nav; const s = WAYF.st, n = Math.ceil(Z.R / s) + 1, w = 2 * n + 1, ok = new Uint8Array(w * w), up = new Float32Array(w * w), big = Z.solids.filter(a => a.r > 1.1);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = (i - n) * s, z = (j - n) * s; if (Math.hypot(x, z) > Z.R - .5) continue; up[j * w + i] = Z.top(x, z); ok[j * w + i] = !WAYF.wet(x, z) && !WAYF.wet(x + 1.5, z) && !WAYF.wet(x - 1.5, z) && !WAYF.wet(x, z + 1.5) && !WAYF.wet(x, z - 1.5); }
    for (const a of Z.solids) { const r = a.r + .5, k = Math.ceil(r / s), ci = Math.round(a.x / s) + n, cj = Math.round(a.z / s) + n; for (let j = cj - k; j <= cj + k; j++) for (let i = ci - k; i <= ci + k; i++) if (i >= 0 && j >= 0 && i < w && j < w) { const x = (i - n) * s, z = (j - n) * s; if (Math.hypot(x - a.x, z - a.z) < r && Z.h(x, z) < a.top) ok[j * w + i] = 0; } }
    return Z.nav = { n, w, ok, up, big };
  },
  clear(ax, az, bx, bz) { const { big } = Z.nav, d = Math.hypot(bx - ax, bz - az), k = Math.ceil(d / .8); const L = big.filter(s => { const t = clamp(((s.x - ax) * (bx - ax) + (s.z - az) * (bz - az)) / (d * d || 1), 0, 1), x = ax + (bx - ax) * t, z = az + (bz - az) * t; return Math.hypot(s.x - x, s.z - z) < s.r + .45 && Math.hypot(s.x - bx, s.z - bz) > s.r + 2.6 && Math.hypot(s.x - ax, s.z - az) > s.r + .5 && Z.h(x, z) < s.top; }); if (L.length) return false; let h = Z.top(ax, az); for (let i = 1; i < k; i++) { const x = ax + (bx - ax) * i / k, z = az + (bz - az) * i / k, y = Z.top(x, z); if (y - h > .5 && y - Z.h(x, z) > .3 || WAYF.wet(x, z)) return false; h = y; } return true; },
  field(x, z) { // steps from every square to the goal
    const N = Z.nav, { n, w, ok, up } = N, s = WAYF.st, ci = Math.round(x / s) + n, cj = Math.round(z / s) + n, key = cj * w + ci, had = (N.had ||= new Map()).get(key); if (had) return had; const f = new Int32Array(w * w).fill(1e9), B = [[]]; if (N.had.size > 2) N.had.delete(N.had.keys().next().value); N.had.set(key, f);
    for (let r = 0; r < 4 && !B[0].length; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (i >= 0 && j >= 0 && i < w && j < w && ok[j * w + i]) { f[j * w + i] = 0; B[0].push(j * w + i); }
    for (let c = 0; c < B.length; c++) for (const q of B[c] || []) { if (f[q] < c) continue; const i = q % w, j = (q - i) / w; for (const [a, b] of WAYF.near) { const x2 = i + a, z2 = j + b; if (x2 < 0 || z2 < 0 || x2 >= w || z2 >= w) continue; const e = z2 * w + x2; if (!ok[e] || a && b && (!ok[j * w + x2] || !ok[z2 * w + i])) continue; if (up[q] - up[e] > .5 && up[q] - Z.h((i - n) * s, (j - n) * s) > .3) continue; const v = c + (a && b ? 7 : 5); if (v < f[e]) { f[e] = v; (B[v] ||= []).push(e); } } }
    return f;
  },
  near: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  hop(at) { // Cloudspire is all islands, so point at the next one to jump to
    const Q = Z.plats.filter(q => !q.on || q.on()), hold = (x, z, y) => { let b = null, e = 1e9; for (const q of Q) { const d = Math.max(0, Math.hypot(q.x - x, q.z - z) - q.r) + (y === undefined ? 0 : Math.abs(q.top - y) * .3) + q.r * .001; if (d < e) { e = d; b = q; } } return b; };
    const a = me.air > .15 && Q.includes(WAYF.last) ? WAYF.last : WAYF.last = hold(me.p.x, me.p.z, me.p.y), b = hold(at.x, at.z); if (!a || !b || a === b) return at; const far = new Map([[b, 0]]), next = new Map, left = new Set(Q);
    while (left.size) { let c = null; for (const q of left) if (far.has(q) && (!c || far.get(q) < far.get(c))) c = q; if (!c || c === a) break; left.delete(c); for (const q of left) { const d = Math.hypot(q.x - c.x, q.z - c.z), gap = Math.max(0, d - q.r - c.r); if (gap > 4.4 || c.top - q.top > 1.9) continue; const v = far.get(c) + d + gap * 4; if (v < (far.get(q) ?? 1e9)) { far.set(q, v); next.set(q, c); } } }
    let n = next.get(a); if (!n) return at; while (n !== b && Math.hypot(n.x - me.p.x, n.z - me.p.z) < 1.2) n = next.get(n); return n === b && Math.hypot(at.x - me.p.x, at.z - me.p.z) < 5 ? at : { x: n.x, z: n.z };
  },
  way(at) { // where to head for first
    if (Z.tiles && SV.q < 8 && at.z < -12 && me.p.z > 12.6) at = { x: 0, z: 13.8 }; // to the stepping stones, not into the lake
    if (Z.id === 'cloud') return WAYF.hop(at);
    if (Z.info.room || Z.bounds || Z.isl || Z.swim || Z.race?.on) return at; const N = WAYF.grid(), x = me.p.x, z = me.p.z; if (Math.hypot(at.x - x, at.z - z) < 4 || WAYF.clear(x, z, at.x, at.z)) return at;
    const f = WAYF.field(at.x, at.z), { n, w } = N, s = WAYF.st; let i = Math.round(x / s) + n, j = Math.round(z / s) + n, best = 1e9, c = -1;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = (j + b) * w + i + a, v = (f[q] ?? 1e9) + Math.hypot(a, b) * 6; if (v < best) { best = v; c = q; } } if (best > 9e8) return at;
    let to = null; for (let k = 0; k < 60; k++) { const a = c % w, b = (c - a) / w, p = { x: (a - n) * s, z: (b - n) * s }; if (to && !WAYF.clear(x, z, p.x, p.z)) break; to = p; if (!f[c]) return Math.hypot(at.x - x, at.z - z) < 9 ? at : p; let m = f[c], q = -1; for (const [d, e] of WAYF.near) { const o = (b + e) * w + a + d; if (f[o] < m) { m = f[o]; q = o; } } if (q < 0) break; c = q; }
    return to && Math.hypot(to.x - x, to.z - z) > .5 ? to : at;
  },
};
wayTo = at => { const c = WAYF; if (c.z !== Z || !c.goal || Math.hypot(c.goal.x - at.x, c.goal.z - at.z) > 1.5 || clock - c.t > .35 || clock < c.t) { c.z = Z; c.goal = { x: at.x, z: at.z }; c.t = clock; c.to = c.way(at); if (c.to === at) c.to = null; } return c.to || at; };

{ const r1 = refresh; refresh = () => { r1(); if (Z) Z.nav = null; WAYF.goal = null; }; } // a bridge may have been mended

// pushing straight at a tree or a corner slips you round it, and does not leave you running on the spot
{ const w1 = walk; let held = 0, slip = 0, side = 1; walk = dt => {
  const x = me.p.x, z = me.p.z; w1(dt); if (Z.bounds || Z.info.room || me.sp < 3.5 || busy || Math.hypot(me.p.x, me.p.z) > Z.R - 1.5) { held = slip = 0; return; }
  held = Math.hypot(me.p.x - x, me.p.z - z) < me.sp * dt * .35 ? held + dt : Math.max(0, held - dt);
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw); if (held > .14 && slip <= 0) { const open = k => { let n = 0; for (const d of [1, 2, 3]) for (const f of [0, 1.4]) { const a = me.p.x + (c * d * k + s * f), b = me.p.z + (-s * d * k + c * f); if (Z.solids.some(q => Math.hypot(q.x - a, q.z - b) < q.r + .38 && me.p.y < q.top) || WAYF.wet(a, b)) n++; } return n; }, l = open(1), r = open(-1); if (l !== r) side = l < r ? 1 : -1; slip = .45; held = 0; }
  if (slip > 0) { slip -= dt; const v = Math.min(6, me.sp) * dt * side; if (!WAYF.wet(me.p.x + c * v * 4, me.p.z - s * v * 4)) { me.p.x += c * v; me.p.z -= s * v; } }
}; }

// ---------- the box at the top ----------
const farBox = document.createElement('i'); farBox.id = 'farOff'; $('goal').insertBefore(farBox, $('goalText').nextSibling);
let farT = 0, swing = null;
{ const d1 = discover; discover = () => { d1(); if (clock - farT > .25 || clock < farT) { farT = clock; const g = goal(), at = g && g.at, d = at ? Math.hypot(at.x - me.p.x, at.z - me.p.z) : 0, s = d > 7 ? Math.round(d) + ' m' : ''; if (farBox.textContent !== s) farBox.textContent = s; }
  if (swing !== null) { camYaw = turn(camYaw, swing, .16); camHold = 1.5; if (Math.abs(((swing - camYaw) % (PI * 2) + PI * 3) % (PI * 2) - PI) < .04) swing = null; } }; }
canvas.addEventListener('pointerdown', () => { swing = null; });
{ const g = $('goal'), q = g.querySelector('.ask'); q.setAttribute('role', 'button'); q.setAttribute('aria-label', 'What do I do now?'); g.setAttribute('aria-label', 'Look towards the next thing to do'); g.onclick = e => { if (busy || !playing) return; const o = goal(), at = o && o.at; if (e.target === q || !at) return GD.goal(); const w = wayTo(at); if (Math.hypot(w.x - me.p.x, w.z - me.p.z) < 2) return GD.goal(); swing = Math.atan2(w.x - me.p.x, w.z - me.p.z) + PI; camPitch = clamp(camPitch, .12, .4); toast(`${Math.round(Math.hypot(at.x - me.p.x, at.z - me.p.z))} metres, this way`, 1600); }; }
TIPS.goal[1] = 'Tap the words at the top of the screen, and you will turn to face the right way. Tap the question mark for an explanation.';
TIPS.doors[1] = 'Nine more doors stand around the Hollow, and each has a land and a story behind it. They are open from the beginning. Open Journal, then Map, and choose one to walk to.';

// ---------- travelling between lands ----------
const LANDS_ = { hollow: 'home', frost: 'under the great tree', cloud: 'under the great tree', moon: 'under the great tree', salt: 'in the east', ember: 'in the west', ink: 'in the north-east', gear: 'on the eastern side', dino: 'in the south-west', reef: 'in the north-west', sand: 'in the south-east', star: 'in the north-east, past Inkwell', sweet: 'in the west, near Emberpeak' };
let tour = '';
const beenTo = z => z === 'hollow' || (SV.been || []).includes(z) || (SV.found || []).some(f => ZINFO[z] && Object.keys(LANDS_).filter(k => f.startsWith(k)).sort((a, b) => b.length - a.length)[0] === z);
{ const e1 = enter; enter = (...a) => { e1(...a); const z = Z.id; if (LANDS_[z] && !(SV.been ||= []).includes(z)) { SV.been.push(z); save(); } if (tour === z || !LANDS_[z]) tour = ''; }; }
{ const g1 = goal; goal = () => { if (tour && Z?.id === 'hollow' && !Z.race?.on) { const d = Z.doors.find(d => d.to === tour); if (d) return { text: `Go through the door to ${ZINFO[tour].name}`, at: d }; } return g1(); }; }
const storyOf = z => { const q = z === 'salt' ? SALTQ : SIDEQ[z]?.[0]; if (!q) return z === 'hollow' ? 'Home' : 'Part of the main story'; const n = Math.min(SV[z] || 0, q.length); return n >= q.length ? 'Story finished' : n ? `Story: ${n} of ${q.length} parts done` : 'Story not begun'; };
const canGoTo = z => beenTo(z) && (ZINFO[z].side || NET.canGo(z));
{ const m1 = mapTab; mapTab = () => { const w = WAY.on() ? WAY.goal() : null, s = WAY.stage(), next = s ? s[0] : WAY.on() && WAY.now() ? WAY.now().z : '', L = Object.keys(LANDS_), here = ZINFO[Z.id].parent || Z.id;
  return `${next && next !== here && canGoTo(next) ? `<div class="item"><div><h3>Your tale goes on in ${esc(ZINFO[next].name)}</h3><p>${esc(w?.text || '')}</p></div><button class="btn go" data-go="@${next}">Go there</button></div>` : ''}<button class="btn" onclick="document.getElementById('lands').scrollIntoView({ behavior: 'smooth' })">Go to another land</button>${m1()}<h3 id="lands">Every land</h3><p class="dim">You can go straight to any land that you have visited before.</p><div class="list two">${L.map(z => `<div class="item"><div><h3>${esc(ZINFO[z].name)}</h3><p>${beenTo(z) || !(ZINFO[z].side || NET.canGo(z)) ? '' : `The door is ${LANDS_[z]}. `}${ZINFO[z].side || NET.canGo(z) ? storyOf(z) : 'The main story opens this door'}</p></div>${z === here ? '<b>You are here</b>' : canGoTo(z) ? `<button class="btn" data-go="@${z}">Go</button>` : ZINFO[z].side ? `<button class="btn" data-go="@${z}">Find the door</button>` : ''}</div>`).join('')}</div>`; }; }
{ const g1 = goTo; goTo = async n => { if (n[0] !== '@') return g1(n); const z = n.slice(1); if (canGoTo(z)) return travel(z); if (!ZINFO[z]?.side) return; if (Z.id !== 'hollow') await travel('hollow'); tour = z; hud(); toast(`Follow the arrow to the door. It is ${LANDS_[z]}.`, 4200); }; }
// when a tale moves on to a land that has been seen before, offer to go straight there
{ const r1 = WAY.run; WAY.run = async () => { const n0 = WAY.at(WAY.now()); await r1(); const t = WAY.now(); if (!t || WAY.at(t) === n0) return; const s = WAY.stage(), z = s ? s[0] : t.z, here = ZINFO[Z.id].parent || Z.id; if (z === here || !canGoTo(z)) return; if (!await talk(t.t, s ? `The next part is in ${ZINFO[z].name.replace(/^The /, 'the ')}. You know the way. Shall we go now?` : `${t.who} is waiting in ${ZINFO[z].name.replace(/^The /, 'the ')} to hear how it ended. Shall we go now?`, ['Yes, go now', 'I will walk there later'])) await travel(z); }; }
GUIDE_.splice(1, 0, ['Finding your way', ['Tap the words at the top of the screen, and you will turn to face the next thing to do. The number is how many metres are left. The arrow leads you round lakes and buildings.', 'Open Journal, then Map, to go straight to any place that you have already found, or to any land that you have already visited.', 'If you have not been to a land yet, choose "Find the door" there, and the arrow will take you to it.']]);

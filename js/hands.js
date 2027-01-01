// Hands: everything about touching the game. Two thumbs at once, tapping a thing to walk to it, and where the buttons sit.
// Safari sends no "click" for a second finger while the first is still on the glass, so a button that waits for a click is dead while you walk.
const GRIP = {
  // the round buttons work the moment a finger lands, whatever the other hand is doing. The click is kept for a mouse or a keyboard
  quick(id, fn) { const b = $(id); b.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); b.classList.add('down'); fn(); }, { passive: false }); for (const n of ['touchend', 'touchcancel']) b.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); b.classList.remove('down'); }, { passive: false }); },
  fingers: new Map(), QUICK: 'canvas,#stickZone,#act,#run,#cast,#ride,#wolfBtn,#jump,input,textarea,select',
  use() { document.body.classList.toggle('lefty', !!SV.lefty); document.body.classList.toggle('big', !!SV.big); },
};
GRIP.quick('act', () => act()); GRIP.quick('run', () => setRun(!SV.run)); GRIP.quick('cast', () => cast()); GRIP.quick('wolfBtn', () => wolfSense()); GRIP.quick('ride', () => ride());
// every other button, in speech, in puzzles and in the journal: if two fingers were down, press it ourselves
addEventListener('touchstart', e => { for (const t of e.changedTouches) GRIP.fingers.set(t.identifier, { x: t.clientX, y: t.clientY, two: false }); if (e.touches.length > 1) for (const f of GRIP.fingers.values()) f.two = true; }, { passive: true, capture: true });
document.addEventListener('touchend', e => { for (const t of e.changedTouches) { const f = GRIP.fingers.get(t.identifier), el = t.target; GRIP.fingers.delete(t.identifier); if (!f || !f.two || e.defaultPrevented || !el.isConnected || !el.closest || el.closest(GRIP.QUICK) || Math.hypot(t.clientX - f.x, t.clientY - f.y) > 14 || !el.closest('button,a,summary,[role=button]')) continue; if (e.cancelable) e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: t.clientX, clientY: t.clientY })); } if (!e.touches.length) GRIP.fingers.clear(); }, { passive: false });
addEventListener('touchcancel', e => { for (const t of e.changedTouches) GRIP.fingers.delete(t.identifier); }, { passive: true });
{ const h1 = hud; hud = () => { h1(); GRIP.use(); }; }

// ---------- tap a person or a thing, and walk to it ----------
const AUTO = {
  t: null, fast: false, p_: V(0, 0, 0),
  ring: (() => { const m = new T.Mesh(new T.RingGeometry(.82, 1, 36).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#ffd873', transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide, fog: false })); m.visible = false; scene.add(m); return m; })(),
  stop() { AUTO.t = null; AUTO.fast = false; },
  free: () => playing && !busy && !view && !Z.race?.on && !winds && !(Z.tiles && SV.q === 7),
  // everything that can be tapped: what the pink button would offer, and a few things it would only offer close by
  all() {
    const L = choices().map(a => ({ x: a.x, z: a.z, r: a.r, label: a.label })), add = (p, o) => { if (p && !L.some(a => Math.hypot(a.x - p.x, a.z - p.z) < 1)) L.push({ x: p.x, z: p.z, r: 3, ...o }); };
    for (const W of Z.wild || []) if (!W.by) add(W, { r: W.R + 1.4 }); const g = goal(); add(g && g.at, { goal: 1 }); for (const i of items) { const p = i.m.position; if (Math.abs(i.y - .9 - Z.top(p.x, p.z)) < .8) add(p, { r: 1.2, item: i }); } return L;
  },
  seen(a, y) { // nothing big stands in front of it
    const c = cam.position, d = Math.hypot(a.x - c.x, y - c.y, a.z - c.z); for (let k = 1; k < d - 1.5; k += .6) { const f = k / d, x = c.x + (a.x - c.x) * f, h = c.y + (y - c.y) * f, z = c.z + (a.z - c.z) * f; if (Z.solids.some(s => s.r > .8 && h < s.top && Math.hypot(s.x - x, s.z - z) < s.r && Math.hypot(s.x - a.x, s.z - a.z) > s.r + 1.6)) return false; } return true;
  },
  pick(px, py) { // what is under this finger?
    const at = (x, y, z) => { const v = AUTO.p_.set(x, y, z).project(cam); return v.z > 1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }; let best = null, bs = 1e9;
    for (const a of AUTO.all()) { const d = Math.hypot(a.x - me.p.x, a.z - me.p.z); if (d > 48) continue; const top = Z.top(a.x, a.z), y = top < -50 ? me.p.y : top, lo = at(a.x, y + .2, a.z), hi = lo && at(a.x, y + (a.goal ? 5 : 2.3), a.z); if (!hi) continue; const k = clamp((py - hi[1]) / (lo[1] - hi[1] || 1), 0, 1), off = Math.hypot(px - hi[0] - (lo[0] - hi[0]) * k, py - hi[1] - (lo[1] - hi[1]) * k), wide = Math.max(34, Math.min(80, (lo[1] - hi[1]) * .45)); if (off > wide) continue; const s = off / wide * 20 + d; if (s < bs && AUTO.seen(a, y + 1.4)) { bs = s; best = a; } }
    return best;
  },
  tap(x, y) { if (!AUTO.free()) return; const a = AUTO.pick(x, y); AUTO.stop(); if (!a) return; if (Z.id === 'cloud' && floorAt(a.x, a.z, me.p.y)[1] !== floorAt(me.p.x, me.p.z, me.p.y)[1]) return toast('You will have to jump across to that one.'); AUTO.t = a; AUTO.near = 1e9; AUTO.idle = 0; AUTO.next = 0; tone(660, .1, .06, 'triangle'); tone(880, .12, .05, 'triangle', .07); },
  now() { const t = AUTO.t; if (t.item) return items.includes(t.item) ? t : null; if (!t.label) return t; let b = null, d = 9; for (const a of choices()) { const e = Math.hypot(a.x - t.x, a.z - t.z); if (a.label === t.label && e < d) { d = e; b = a; } } return b; }, // people wander, so look again
  arrive(a) { AUTO.stop(); me.yaw = Math.atan2(a.x - me.p.x, a.z - me.p.z); if (a.run) nowAct = a; else { nowAct = actions(); if (nowAct && Math.hypot(nowAct.x - a.x, nowAct.z - a.z) > 3) nowAct = null; } if (nowAct) act(); },
  // which way to push, as if a thumb were on the joystick: [x, y], or nothing
  steer(dt) {
    if (!AUTO.t) return null; if (!AUTO.free()) { AUTO.stop(); return null; } const a = AUTO.now(); if (!a) { AUTO.stop(); return null; } AUTO.t.x = a.x; AUTO.t.z = a.z;
    const d = Math.hypot(a.x - me.p.x, a.z - me.p.z), item = AUTO.t.item, level = Math.abs(Z.top(a.x, a.z) - me.p.y) < 3; if (!item && level && d < Math.max(1.3, a.r * .6)) { AUTO.arrive(a); return null; }
    if (d < AUTO.near - .25) { AUTO.near = d; AUTO.idle = 0; } else AUTO.idle += dt; if (AUTO.idle > (d < 6 ? 1.1 : 5)) { if (!item && level && d < a.r) AUTO.arrive(a); else { AUTO.stop(); toast('Something is in the way. Use the joystick for this part.'); } return null; }
    if ((AUTO.next -= dt) <= 0 || Math.hypot(AUTO.to.x - me.p.x, AUTO.to.z - me.p.z) < .5) { AUTO.next = .5; AUTO.to = WAYF.way({ x: a.x, z: a.z }); }
    const w = AUTO.to, e = Math.hypot(w.x - me.p.x, w.z - me.p.z) || 1, x = (w.x - me.p.x) / e, z = (w.z - me.p.z) / e; if (me.air === 0 && WAYF.wet(me.p.x + x * 1.2, me.p.z + z * 1.2)) { AUTO.stop(); toast('There is water in the way. Use the joystick for this part.'); return null; }
    AUTO.fast = d > 10; const k = clamp(d / 2.5, .5, 1), s = Math.sin(camYaw), c = Math.cos(camYaw); return [(c * x - s * z) * k, (-s * x - c * z) * k];
  },
  show() { // a gold ring under whatever the pink button is about, or whatever you are walking to
    const a = AUTO.t || nowAct, m = AUTO.ring; m.visible = !!a && playing && !busy && !view && a.label !== 'Dig'; if (!m.visible) return; if (a !== AUTO.for) { AUTO.for = a; const s = Z.solids.find(s => !s.ghost && s.r < 3 && Math.hypot(s.x - a.x, s.z - a.z) < .5); AUTO.size = s ? s.r + .35 : .95; } const y = Z.top(a.x, a.z); m.position.set(a.x, (y < -50 ? me.p.y : y) + .09, a.z); m.scale.setScalar(AUTO.size * (1 + Math.sin(clock * 5) * .04)); m.material.opacity = AUTO.t ? .95 : .6;
  },
};
// a soft shape that shows only where something stands between you and the camera, so that nobody loses themselves behind a house
const SHADE = {
  m: (() => { const g = grp(0, 0, 0), mt = new T.MeshBasicMaterial({ color: '#ffe8a8', depthFunc: T.GreaterDepth, depthWrite: false, fog: false }); for (const [y, r, h] of [[1.05, .27, .5], [1.72, .3, 0]]) { const b = new T.Mesh(h ? new T.CapsuleGeometry(r, h, 4, 10) : new T.SphereGeometry(r, 12, 10), mt); b.position.y = y; b.renderOrder = 1; g.add(b); } g.visible = false; scene.add(g); return g; })(), of: null,
  show() { if (SHADE.of !== hero) { SHADE.of = hero; hero.traverse(o => { o.renderOrder = 2; }); } SHADE.m.visible = playing && !view && hero.visible; SHADE.m.position.copy(hero.position); SHADE.m.rotation.y = me.yaw; },
};
{ const d1 = discover; discover = () => { d1(); AUTO.show(); SHADE.show(); }; }
{ let t0 = 0, x0 = 0, y0 = 0, n = 0; canvas.addEventListener('pointerdown', e => { t0 = performance.now(); x0 = e.clientX; y0 = e.clientY; n = touches.size; }); canvas.addEventListener('pointerup', e => { if (n === 1 && performance.now() - t0 < 280 && Math.hypot(e.clientX - x0, e.clientY - y0) < 12) AUTO.tap(e.clientX, e.clientY); }); }

TIPS.move[1] = 'Drag on the left to move, and anywhere else to look around. Tap Run to go faster. Every button works while you are walking.';
TIPS.tap = ['Tap to walk', 'Tap a person, a door or a treasure, and you will walk over to it by yourself. Move the joystick to stop.'];
GUIDE_.splice(1, 0, ['Controls', ['Put your left thumb down anywhere on the lower left, and push. A small push is a walk. Tap Run, then push all the way, to go fast.', 'Drag anywhere else to look around. Pinch with two fingers to move closer or further away.', 'Tap a person, a door or a treasure, and you will walk to it. A gold ring shows what you are about to use.', 'In Journal, Settings, you can swap the joystick to the right-hand side, make the buttons bigger, and change how fast you look around.']]);

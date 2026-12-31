// Game: saving, sound, controls, quests, duels, puzzles, menus.
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), wait = ms => new Promise(r => setTimeout(r, ms));
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KEY = 'everdoor-save-1';
const fresh = () => ({ v: 1, name: 'Explorer', look: { ...DEFAULT_LOOK }, wolf: null, q: 0, zone: 'hollow', lvl: 1, xp: 0, stars: 0, tal: {}, coins: 0, own: [], wear: '', trail: false, seeds: [], sails: [], pages: [], riddles: [], log: {}, seen: {}, rate: { maths: 1, words: 1, world: 1 }, best: 0, ending: '', last: '', mute: false, lit: [], side: [], lookSp: 1, run: false, diff: null, rid: {}, hunt: null, found: [], chests: [], salt: 0, pals: {}, buddy: null, err: null, catch: [], favours: 0, ember: 0, ink: 0, mir: [], ore: [], inkn: 0, hands: [], feathers: [], race: {}, beasts: {}, jobs: [], board: {}, stamps: 0, tips: [], danger: 1 });
let SV = fresh(), hasSave = false;
// ignore any part of a save that is the wrong kind of thing
const soundSave = s => { const f = fresh(), o = {}, kind = v => Array.isArray(v) ? 'list' : typeof v; for (const k in s) if (!(k in f) || f[k] === null || (s[k] !== null && kind(s[k]) === kind(f[k]) && (typeof s[k] !== 'number' || isFinite(s[k])))) o[k] = s[k]; return o; };
const readSave = k => { try { const s = JSON.parse(localStorage.getItem(k)); return s && s.v === 1 && typeof s.q === 'number' ? s : null; } catch { return null; } };
{ const s = readSave(KEY) || readSave(KEY + '-bak'); if (s) { SV = { ...fresh(), ...soundSave(s) }; hasSave = true; } } // a second copy, in case the first is damaged
const keepCopy = k => { try { localStorage.setItem(KEY + k, JSON.stringify(SV)); } catch { } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch { } hud(); };

// ---------- sound ----------
let AC = null, noteAt = 0;
const wake = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch { } };
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
function tone(f, d = .25, v = .12, type = 'triangle', when = 0, to) { if (!AC || SV.mute) return; const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .05); }
const sfx = { get: () => { tone(880, .15); tone(1320, .25, .1, 'triangle', .07); }, yes: () => [523, 659, 784].forEach((f, i) => tone(f, .3, .1, 'triangle', i * .08)), no: () => tone(220, .4, .1, 'sine', 0, 160), jump: () => tone(300, .16, .06, 'sine', 0, 520), win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .5, .1, 'triangle', i * .12)), howl: () => { tone(330, 1.3, .12, 'sine', 0, 520); tone(495, 1.1, .05, 'sine', .15, 780); }, zap: () => tone(700, .3, .1, 'sawtooth', 0, 180), page: () => tone(1500, .08, .03, 'sine') };

// ---------- renderer ----------
const canvas = $('view'), rd = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 1.75); rd.setPixelRatio(dpr); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 500), hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(); scene.add(hemi, sun, sun.target, cam);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
let fovKick = 0, split = false; // true while a side panel shares the screen
function resize() { const w = innerWidth, h = innerHeight; rd.setSize(w, h, false); cam.aspect = w / h; cam.fov = (w < h ? 66 : 55) + fovKick; if (split) w > h ? cam.setViewOffset(w, h, Math.min(w * .25, 290), 0, w, h) : cam.setViewOffset(w, h, 0, h * .27, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
addEventListener('resize', resize); const setSplit = v => { split = v; resize(); };

// ---------- state ----------
let Z = null, hero = null, wolf = null, busy = 0, playing = false, npcs = [], items = [], foeObjs = [], marker, glide = false, view = null, casting = 0, howling = 0, puzzle = null;
const me = { p: V(0, 0, 30), vy: 0, yaw: PI, air: 0, sp: 0, safe: V(0, 0, 30) }, wp = V(0, 0, 0); let camYaw = 0, camPitch = .34, camDist = 8.5, camHold = 0;
const blob = new T.Mesh(new T.CircleGeometry(.5, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#0a1a2a', transparent: true, opacity: .28, depthWrite: false })); scene.add(blob);

// particles
const PN = 260, pg = new T.BufferGeometry(), pp = new Float32Array(PN * 3).fill(-999), pc = new Float32Array(PN * 3), pv = Array.from({ length: PN }, () => ({ v: V(0, 0, 0), t: 0 })); let pi = 0;
pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); const parts = new T.Points(pg, new T.PointsMaterial({ size: .36, map: dotTex, vertexColors: true, transparent: true, depthWrite: false })); parts.frustumCulled = false; scene.add(parts);
function burst(x, y, z, col, n = 18, s = 4) { const c = new T.Color(col); for (let i = 0; i < n; i++) { const k = pi = (pi + 1) % PN; pp.set([x, y, z], k * 3); pc.set([c.r, c.g, c.b], k * 3); pv[k].t = .5 + Math.random() * .6; pv[k].v.set(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(s * 1.6); } pg.attributes.color.needsUpdate = true; }

// ---------- interface helpers ----------
let toastT; function toast(m, ms = 2600) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
let talkQ = Promise.resolve(), stuckT = 0;
// give back the memory of something that has left the world, labels and all
function bin(o) { if (!o) return; o.traverse(m => { if (m.geometry && !m.isSprite && !m.geometry.keep) m.geometry.dispose(); for (const q of [m.material].flat()) if (q?.map && !q.map.keep) { q.map.dispose(); q.dispose(); } }); }
function talk(name, text, opts = ['Next'], book = false) {
  // one conversation at a time: a second one waits for the first to finish
  const turn_ = talkQ; let over_; talkQ = new Promise(r => over_ = r); busy++; release(); return turn_.then(() => new Promise(res => {
    const s = $('say'); s.className = book ? 'book' : ''; s.innerHTML = `${name ? `<h3>${esc(name)}</h3>` : ''}<p>${esc(text)}</p><div class="row">${opts.map((o, i) => `<button class="btn ${i === 0 && opts.length === 1 ? 'go' : ''}">${esc(o)}</button>`).join('')}</div>${HEAR.btn()}`; s.hidden = false; s.scrollTop = 0; sfx.page();
    const bs = [...s.querySelectorAll('.row button')]; let over = false; const done = i => { if (over) return; over = true; removeEventListener('keydown', key); s.hidden = true; busy--; over_(); res(i); }, key = e => { if (e.repeat) return; if (opts.length === 1 && (e.key === 'Enter' || e.key === ' ' || e.key === 'e')) { e.preventDefault(); done(0); } else if (+e.key > 0 && +e.key <= opts.length) done(+e.key - 1); };
    bs.forEach((b, i) => b.onclick = () => done(i)); setTimeout(() => over || addEventListener('keydown', key), 120);
  }));
}
const says = async (n, ...l) => { for (const t of l) await talk(n, t); };
const book = async (l, title = '') => { for (const t of l) await talk(title, t, ['Turn the page'], true); };
function panel(html, cls = '') { const p = $('panel'); p.className = cls; p.innerHTML = html; p.hidden = false; p.scrollTop = 0; return p; }
async function withPanel(fn, sp = false) { busy++; release(); if (sp) setSplit(true); $('hud').hidden = true; try { return await fn(); } finally { $('panel').hidden = true; if (sp) setSplit(false); $('hud').hidden = false; busy--; } }
const click = (p, sel) => new Promise(r => p.querySelectorAll(sel).forEach((b, i) => b.addEventListener('click', () => r(b.dataset.v ?? i), { once: true })));
async function fadeTo(fn) { $('fade').classList.add('on'); try { await wait(380); await fn(); await wait(80); } finally { $('fade').classList.remove('on'); } }
function hud() {
  $('who').textContent = SV.name; $('lvl').textContent = SV.lvl; $('coins').textContent = SV.coins; $('xp').firstElementChild.style.width = Math.min(100, SV.xp / need() * 100) + '%';
  const g = goal(); $('goalText').textContent = g ? g.text : 'The doors are open. Explore as you please.'; $('arrow').style.display = g && g.at ? '' : 'none';
}
const need = () => 60 + SV.lvl * 35, tal = k => SV.tal[k] || 0, maxH = () => 4 + tal('heart') + Math.max(0, 2 - Dmin()) + (SV.buddy ? 1 : 0);
const TALENTS = [['heart', 'Moonheart', 'One more heart in every duel.', 3], ['nose', 'Keen Nose', 'Your wolf can sniff out one more hint in every duel.', 3], ['feather', 'Featherfall', 'Hold jump in the air to glide on your cape.', 1], ['swift', 'Swiftfoot', 'Run faster.', 2], ['fire', 'Starfire', 'Starfall spells hit one point harder.', 2], ['wind', 'Second Wind', 'The first mistake in each duel costs nothing.', 1]];
async function gain(n) { SV.xp += n; let up = 0; while (SV.xp >= need()) { SV.xp -= need(); SV.lvl++; SV.stars++; up++; } save(); if (up) { sfx.win(); burst(me.p.x, me.p.y + 1.5, me.p.z, '#ffd873', 50, 6); await powers(true); } }
async function powers(isNew) {
  await withPanel(async () => { while (true) {
    const p = panel(`<h2>${isNew ? `Level ${SV.lvl}` : 'Powers'}</h2><p class="dim">${SV.stars ? `You have ${SV.stars} star${SV.stars > 1 ? 's' : ''} to place.` : 'Gain a level to earn another star.'}</p><div class="list">${TALENTS.map(([k, n, d, m]) => `<div class="item"><div><h3>${n} ${tal(k) ? `(${tal(k)} of ${m})` : ''}</h3><p>${d}</p></div><button class="btn ${SV.stars && tal(k) < m ? 'go' : ''}" data-v="${k}" ${SV.stars && tal(k) < m ? '' : 'disabled'}>${tal(k) >= m ? 'Full' : 'Choose'}</button></div>`).join('')}</div><div class="row"><button class="btn" data-v="x">${SV.stars ? 'Decide later' : 'Close'}</button></div>`, 'wide');
    const v = await click(p, 'button'); if (v === 'x') return; SV.tal[v] = tal(v) + 1; SV.stars--; sfx.yes(); save(); if (!SV.stars) return;
  } });
}

// ---------- asking questions ----------
const KNAME = { maths: 'Number', words: 'Word', world: 'World' }, KINDS = ['maths', 'words', 'world'];
function levelRow(box, kd, o, isDone, swap) {
  const lv = box.querySelector('[data-lv]'); lv.firstChild.onclick = () => {
    lv.innerHTML = `<p class="dim">${KNAME[kd]} magic</p><div class="sw">${LEVELS.map((l, i) => `<button class="txt" data-l="${i}" aria-pressed="${LV(kd) + 1 === i}">${l[0]}</button>`).join('')}</div>`; lv.scrollIntoView({ block: 'nearest' });
    lv.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { if (isDone()) return; const n = +b.dataset.l - 1; if (n === LV(kd)) return; SV.diff = { maths: LV('maths'), words: LV('words'), world: LV('world'), [kd]: n }; SV.rate[kd] = 1; runs[kd] = 0; save(); sfx.page(); toast(`${KNAME[kd]} magic is now ${LEVELS[n + 1][0]}`);
      if (o.swap) return swap(); lv.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (!lv.querySelector('i')) lv.insertAdjacentHTML('beforeend', '<i class="dim">The new level starts with the next question.</i>'); });
  };
}
function ask(box, q, o = {}) {
  if (q.play) return askPlay(box, q, o);
  return new Promise(res => {
    const typed = o.typed && q.num !== undefined && (D('maths') > 0 || !q.wrong.length), opts = shuffle([q.a, ...q.wrong]); let val = '', done = false, tried = 0; const kd = q.kind || (['Logic', 'Ratio', 'Algebra', 'Coordinates'].includes(q.topic) ? 'maths' : 'words');
    box.innerHTML = `<p class="dim">${esc(q.topic || '')}</p><p class="q">${esc(q.q)}</p>` + (typed ? `<div class="screen" aria-live="polite"></div><div class="pad">${['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', '−'].map(k => `<button class="btn">${k}</button>`).join('')}</div><button class="btn go" data-ok>Cast</button>` : `<div class="opts">${opts.map(a => `<button class="btn">${esc(a)}</button>`).join('')}</div>`) + (o.hints ? `<button class="btn" data-hint>Ask ${esc(SV.wolf ? SV.wolf.name : 'the wolf')} for a hint (${o.hints} left)</button>` : '') + (o.swap ? '<button class="btn" data-swap>Ask me something else</button>' : '') + `<button class="txt" data-show>Not sure? Show me the answer</button><div data-lv><button class="txt" data-lvo>Too hard or too easy? Change the level</button></div><div data-why></div>${HEAR.btn()}`;
    box.style.cssText = 'display:grid;gap:12px'; let usedHint = 0;
    const end = (ok, given, gave) => {
      if (done) return;
      if (!ok && !gave && !tried && D(kd) < 2) { tried = 1; sfx.no(); if (q.topic && !o.nolog) (SV.log[q.topic] ||= [0, 0])[1]++; const w = box.querySelector('[data-why]'); w.innerHTML = `<div class="why bad"><b>Not that one. Have another go.</b>${esc(q.hint || (kd === 'words' ? 'Rule out the ones you are sure about first.' : 'Take it one step at a time.'))}</div>`; box.querySelectorAll('.opts .btn').forEach(b => { if (b.textContent === given) { b.classList.add('no'); b.disabled = true; } }); if (typed) { val = ''; show(); } w.scrollIntoView({ block: 'nearest' }); return; }
      done = true; removeEventListener('keydown', key); ok ? sfx.yes() : sfx.no();
      if (q.topic && !o.nolog && !tried) { const l = SV.log[q.topic] ||= [0, 0]; l[1]++; if (ok) l[0]++; }
      box.querySelectorAll('.opts .btn').forEach(b => { b.disabled = true; if (b.textContent === q.a) b.classList.add('yes'); else if (b.textContent === given) b.classList.add('no'); });
      box.querySelectorAll('.pad,[data-ok],[data-hint],[data-swap],[data-show],[data-lv]').forEach(b => b.remove());
      const w = box.querySelector('[data-why]'); w.innerHTML = `<div class="why ${ok ? '' : 'bad'}"><b>${ok ? pick(['Yes.', 'Exactly right.', 'Well worked out.', 'That is it.']) : gave ? `The answer is ${esc(q.a)}. Here is why.` : `Not this time. The answer is ${esc(q.a)}.`}</b>${esc(q.why || '')}</div><div class="row" style="margin-top:12px"><button class="btn go">Continue</button></div>`;
      const b = w.querySelector('button'); b.onclick = () => res({ ok, usedHint, tried }); setTimeout(() => { b.focus({ preventScroll: true }); w.scrollIntoView({ block: 'nearest' }); }, 200);
    };
    const scr = box.querySelector('.screen'), show = () => scr.textContent = val ? val + (q.unit || '') : ' ', press = k => { if (k === '⌫') val = val.slice(0, -1); else if (k === '−') val = val[0] === '−' ? val.slice(1) : '−' + val; else if (val.length < 6) val += k; show(); }, submit = () => { const n = +val.replace('−', '-'); if (/\d/.test(val)) end(n === q.num, val); };
    const key = e => { if (done) return; if (typed) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === '-') press('−'); else if (e.key === 'Backspace') press('⌫'); else if (e.key === 'Enter') { e.preventDefault(); submit(); } } else if (+e.key > 0 && +e.key <= opts.length && !box.querySelectorAll('.opts .btn')[+e.key - 1]?.disabled) end(opts[+e.key - 1] === q.a, opts[+e.key - 1]); };
    setTimeout(() => done || addEventListener('keydown', key), 150);
    if (typed) { show(); box.querySelectorAll('.pad .btn').forEach(b => b.onclick = () => press(b.textContent)); box.querySelector('[data-ok]').onclick = submit; }
    else box.querySelectorAll('.opts .btn').forEach((b, i) => b.onclick = () => end(opts[i] === q.a, opts[i]));
    box.querySelector('[data-show]').onclick = () => end(false, '', 1);
    levelRow(box, kd, o, () => done, () => { done = true; removeEventListener('keydown', key); res({ swap: 1, usedHint }); });
    const sb = box.querySelector('[data-swap]'); if (sb) sb.onclick = () => { done = true; removeEventListener('keydown', key); sfx.page(); res({ swap: 1, usedHint }); };
    const h = box.querySelector('[data-hint]'); if (h) h.onclick = () => { usedHint = 1; howling = .8; sfx.howl(); h.outerHTML = `<p class="why">${esc(q.hint ? q.hint : 'Your wolf paws two wrong answers away.')}</p>`; if (!q.hint || !typed) { let n = q.hint ? 1 : 2; box.querySelectorAll('.opts .btn').forEach((b, i) => { if (n && opts[i] !== q.a) { b.style.visibility = 'hidden'; b.disabled = true; n--; } }); } };
  });
}
function nextQ(kind, tier) { const r = SV.rate[kind] ?? 1, l = clamp(tier + r + D(kind) - 2, 0, 5); if (kind === 'world' || Math.random() < .6) return anyHand(kind, l); return kind === 'maths' ? freshMaths(l) : wordQ(l); }
const runs = { maths: 0, words: 0, world: 0 };
function adapt(kind, ok) { SV.rate[kind] ??= 1; runs[kind] = ok ? Math.max(1, runs[kind] + 1) : Math.min(-1, runs[kind] - 1); if (runs[kind] >= 4) { SV.rate[kind] = Math.min(2, SV.rate[kind] + 1); runs[kind] = 0; } if (runs[kind] <= -2) { SV.rate[kind] = Math.max(0, SV.rate[kind] - 1); runs[kind] = 0; } }

// ---------- duels ----------
let wayTo = at => at; // see ease.js
let riding = false, emote = null, emoteT = 0, sense = null;
const SPELLS = [['Spark', 'A quick question. 1 damage.', '#8ff0c8'], ['Flare', 'A trickier question. 2 damage.', '#ffd873'], ['Starfall', 'A hard one. 3 damage.', '#ff8fb0']];
let losses = 0;
async function duel(f, mesh) {
  f = { ...f, hp: Math.max(3, Math.round(f.hp * [.7, .85, 1, 1.15][Dmin()])) };
  if (f.intro) await says(f.name, ...f.intro);
  riding = false; emote = null; const crowd = [...npcs, ...(Z.agents || []), ...(Z.critters || [])].map(n => n.m); crowd.forEach(m => m.visible = false); Z.duel = 1;
  try { return await withPanel(async () => {
    const fy = Z.top(f.x, f.z); mesh.position.set(f.x, fy, f.z); let d = V(me.p.x - f.x, 0, me.p.z - f.z); if (d.length() < .1) d.set(0, 0, 1); d.normalize(); const big = f.big ? 7 : 5.2;
    if (Z.id === 'cloud' || f.big) d.set(0, 0, 1); me.p.set(f.x + d.x * big, 0, f.z + d.z * big); me.p.y = Z.top(me.p.x, me.p.z); me.vy = 0; me.yaw = Math.atan2(-d.x, -d.z); mesh.rotation.y = Math.atan2(d.x, d.z);
    wp.set(me.p.x + d.z * 1.7 + d.x * .5, me.p.y, me.p.z - d.x * 1.7 + d.z * .5);
    const mid = V((me.p.x + f.x) / 2, fy + (f.big ? 2 : 1.4), (me.p.z + f.z) / 2), cd = f.big ? 15.5 : 9.6, sides = [1, -1].map(s => V(mid.x + d.z * s * cd + d.x * 3.4, mid.y + 2.3, mid.z - d.x * s * cd + d.z * 3.4));
    const blocked = c => Z.solids.filter(s => s.top > mid.y + 1 && segD(s.x, s.z, [c.x, c.z], [mid.x, mid.z]) < s.r + 1.3).length; view = { pos: blocked(sides[0]) <= blocked(sides[1]) ? sides[0] : sides[1], at: mid };
    let hp = f.hp, h = maxH(), hints = SV.wolf ? 1 + tal('nose') + Math.max(0, 2 - Dmin()) : 0, guard = tal('wind'), chain = 0, earned = 0, msg = f.tip || 'Choose a spell. Stronger spells ask harder questions.', n = 0;
    const p = panel('<div class="top"></div><div data-b></div>'), top = p.firstChild, body = p.lastChild;
    const bars = () => top.innerHTML = `<div><h3>${esc(f.name)}</h3><div class="pips foe" aria-label="${hp} of ${f.hp} strength left">${Array.from({ length: f.hp }, (_, i) => `<i class="${i < hp ? 'on' : ''}"></i>`).join('')}</div></div><div><h3>${esc(SV.name)}</h3><div class="pips me" aria-label="${h} hearts left">${Array.from({ length: maxH() }, (_, i) => `<i class="${i < h ? 'on' : ''}"></i>`).join('')}</div></div>`;
    const hit = async (dmg, col) => { casting = .5; sfx.zap(); const a = V(me.p.x, me.p.y + 1.6, me.p.z), b = V(f.x, fy + (f.big ? 2.4 : 1.4), f.z), orb = new T.Mesh(G.ico, new T.MeshBasicMaterial({ color: col })); orb.scale.setScalar(.35 + dmg * .16); scene.add(orb); for (let i = 0; i <= 14; i++) { orb.position.lerpVectors(a, b, i / 14); orb.position.y += Math.sin(i / 14 * PI) * 1.2; burst(orb.position.x, orb.position.y, orb.position.z, col, 2, 1); await wait(24); } scene.remove(orb); burst(b.x, b.y, b.z, col, 30, 6); hp = Math.max(0, hp - dmg); bars(); };
    while (hp > 0 && h > 0) {
      const kind = f.kind === 'mixed' ? KINDS[n++ % 3] : f.kind; bars();
      body.innerHTML = `<p class="q">${esc(msg)}</p><p class="dim" style="margin:8px 0 12px">This one yields to ${KNAME[kind].toLowerCase()} magic.</p><div class="spells">${SPELLS.map((s, i) => `<button class="btn"><em style="background:${s[2]}"></em><span>${s[0]}</span><small>${i === 2 && tal('fire') ? `A hard one. ${3 + tal('fire')} damage.` : s[1]}</small></button>`).join('')}</div>${f.fixed ? '' : '<div class="row" style="margin-top:12px"><button class="btn" data-v="run">Slip away</button></div>'}`; body.style.cssText = '';
      p.scrollTop = 0; const s = await click(body, 'button'); if (s === 'run') { view = null; return null; }
      let q = nextQ(kind, s + 1), r = await ask(body, q, { hints, typed: s === 2, swap: true }); if (r.swap) { if (r.usedHint) hints--; q = nextQ(kind, s + 1); r = await ask(body, q, { hints, typed: s === 2 }); } if (r.usedHint) hints--; adapt(kind, r.ok && !r.tried); body.innerHTML = '';
      if (r.ok) { chain++; earned += [5, 9, 14][s]; await hit(s + 1 + (s === 2 ? tal('fire') : 0), SPELLS[s][2]); msg = pick(['A clean strike.', 'It flickers and shrinks.', 'It did not expect that.']);
        if (chain % 3 === 0 && hp > 0 && SV.wolf) { howling = 1.3; sfx.howl(); await wait(700); await hit(2, '#9fd8ff'); msg = `Three in a row. ${SV.wolf.name} joins in with a howl.`; } }
      else { chain = 0; mesh.position.lerp(me.p, .45); await wait(260); mesh.position.set(f.x, fy, f.z); if (guard) { guard--; msg = 'Second Wind catches you. No heart lost.'; } else { h--; burst(me.p.x, me.p.y + 1.3, me.p.z, '#ff6f91', 20); msg = pick(['It presses closer. Steady now.', 'That stung. Breathe, then try again.']); } }
      save();
    }
    bars(); view = null;
    if (hp <= 0) { sfx.win(); burst(f.x, fy + 1.5, f.z, '#fff0b0', 70, 8); mesh.visible = false; const c = f.coins || 5; SV.coins += c; save(); $('panel').hidden = true; toast(`${f.name} fades. ${earned + 10} experience, ${c} petals.`); await gain(earned + 10); return true; }
    $('panel').hidden = true; await talk('', SV.wolf ? `The quiet closes in, and you let ${SV.wolf.name} pull you clear. Nothing is lost. Rest a moment, then try again.` : 'The quiet closes in, so you step back. Nothing is lost. Catch your breath, then try again.', ['Get up']); if (++losses >= 1 && D('maths') + D('words') + D('world') > 0 && await talk('', 'Would you like the magic to be a little gentler? You can always turn it back up.', ['Yes, show me', 'No, I will manage']) === 0) setTimeout(() => pickLevels(), 60); return false;
  }, true); } finally { crowd.forEach(m => m.visible = true); Z.duel = 0; }
}

// ---------- avatar and wardrobe ----------
function rebuild() { const old = hero; hero = makeHero(SV.look); scene.add(hero); if (old) { scene.remove(old); bin(old); } if (wolf) { scene.remove(wolf); bin(wolf); } wolf = null; if (SV.wolf) { const c = COATS[SV.wolf.coat]; wolf = makeWolf(c[1], c[2], '#ffd45e', { wear: SV.wear }); wolf.scale.setScalar(SV.q > 23 ? 1.25 : SV.q > 17 ? 1.05 : SV.q > 10 ? .85 : .62); scene.add(wolf); } }
async function wardrobe(first) {
  await withPanel(async () => {
    const f = me.yaw; const see = () => view = { pos: V(me.p.x + Math.sin(f) * 4.2, me.p.y + 1.7, me.p.z + Math.cos(f) * 4.2), at: V(me.p.x, me.p.y + 1.15, me.p.z), fast: 1 }; see();
    const L = SV.look, sw = (k, label) => `<div><label>${label}</label><div class="sw" data-k="${k}">${LOOK[k].map((v, i) => v[0] === '#' ? `<button style="background:${v}" aria-label="${label} ${i + 1}" aria-pressed="${L[k] === i}"></button>` : `<button class="txt" aria-pressed="${L[k] === i}">${v}</button>`).join('')}</div></div>`;
    const hats = SHOP.filter(s => s.slot === 'hat' && SV.own.includes(s.id)), wears = SHOP.filter(s => s.slot === 'wolf' && SV.own.includes(s.id));
    const p = panel(`<h2>${first ? 'Who opened the book?' : 'Wardrobe'}</h2><div><label for="nm">Your name</label><input id="nm" type="text" maxlength="16" autocomplete="off" value="${esc(SV.name)}"></div>${sw('skin', 'Skin')}${sw('hair', 'Hair')}${sw('hairColour', 'Hair colour')}${sw('eyes', 'Eyes')}${sw('ears', 'Ears')}${sw('extra', 'Details')}${sw('clothes', 'Clothes')}${sw('outfit', 'Clothes colour')}${sw('cape', 'Cape')}${hats.length ? `<div><label>Headwear</label><div class="sw" data-h>${[{ id: '', name: 'None' }, ...hats].map(h => `<button class="txt" data-v="${h.id}" aria-pressed="${(L.hat || '') === h.id}">${h.name}</button>`).join('')}</div></div>` : ''}${wears.length ? `<div><label>For your wolf</label><div class="sw" data-w>${[{ id: '', name: 'None' }, ...wears].map(h => `<button class="txt" data-v="${h.id}" aria-pressed="${SV.wear === h.id}">${h.name}</button>`).join('')}</div></div>` : ''}${petRows()}${moreRows()}<div class="row"><button class="btn" data-r>Surprise me</button><button class="btn go" data-ok>${first ? 'Step through the door' : 'Done'}</button></div>`);
    const press = (row, b) => { row.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); rebuild(); sfx.page(); };
    p.querySelectorAll('[data-k]').forEach(row => row.querySelectorAll('button').forEach((b, i) => b.onclick = () => { L[row.dataset.k] = i; press(row, b); }));
    p.querySelectorAll('[data-h] button').forEach(b => b.onclick = () => { L.hat = b.dataset.v; press(b.parentNode, b); }); p.querySelectorAll('[data-w] button').forEach(b => b.onclick = () => { SV.wear = b.dataset.v; press(b.parentNode, b); });
    p.querySelectorAll('[data-pet] button').forEach(b => b.onclick = () => { SV.pet = b.dataset.v; press(b.parentNode, b); }); p.querySelectorAll('[data-mount] button').forEach(b => b.onclick = () => { SV.mount = b.dataset.v; press(b.parentNode, b); });
    p.querySelectorAll('[data-more] button').forEach(b => b.onclick = () => { equip(b.parentNode.dataset.more, b.dataset.v); press(b.parentNode, b); });
    p.querySelector('[data-r]').onclick = () => { for (const k in LOOK) { L[k] = R(0, LOOK[k].length - 1); const row = p.querySelector(`[data-k=${k}]`); row.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', i === L[k])); } rebuild(); sfx.get(); };
    await new Promise(r => p.querySelector('[data-ok]').onclick = r); SV.name = $('nm').value.trim() || 'Explorer'; $('nm').blur(); view = null; save();
  }, true);
}

// ---------- quests ----------
// Each step: [realm, objective, where the marker points]
const seedLeft = () => Z.seeds && Z.seeds.map((s, i) => [i, { x: s[0], z: s[2] }]).filter(([i]) => !SV.seeds.includes(i)).map(a => a[1]);
const sailLeft = () => Z.sails && Z.sails.map((s, i) => [i, { x: s[0], z: s[2] }]).filter(([i]) => !SV.sails.includes(i)).map(a => a[1]);
const closest = l => l && l.length ? l.reduce((a, b) => Math.hypot(a.x - me.p.x, a.z - me.p.z) < Math.hypot(b.x - me.p.x, b.z - me.p.z) ? a : b) : null;
const QUEST = [
  ['hollow', 'Speak to the badger outside the toadstool library', s => s.thistle], ['hollow', () => `Gather lantern-seeds (${SV.seeds.length} of 5)`, () => closest(seedLeft())], ['hollow', 'Take the seeds back to Thistlewick', s => s.thistle],
  ['hollow', 'Follow the whimpering to the bramble cage', s => s.lock], ['hollow', 'Face the Hushling by the old well', s => s.well], ['hollow', 'Step through the blue door to Frostfen', s => s.dFrost],
  ['frost', 'Find whoever is humming by the lake', s => s.giant], ['frost', 'Cross the lake, stepping only on prime numbers', () => ({ x: 0, z: -13 })], ['frost', 'Brew a thawing potion at the cauldron', s => s.caul], ['frost', 'Clear the path to the ice palace', s => s.gate], ['frost', 'Face the Rime Knight', s => s.boss],
  ['cloud', 'Go home and take the pink door to Cloudreach', () => null], ['cloud', 'Speak to the captain of the cloud ship', s => s.junip], ['cloud', () => `Find the lost sailcloths (${SV.sails.length} of 4)`, () => closest(sailLeft())], ['cloud', 'Return the sailcloths to Captain Juniper', s => s.junip],
  ['cloud', 'Pass the Word Winds', () => ({ x: 0, z: -57 })], ['cloud', 'Balance the golden scales', s => s.scales], ['cloud', 'Climb to the Stormcrow', s => s.boss],
  ['moon', 'Go home and take the violet door to the Moonwood', () => null], ['moon', 'Speak to the old wolf', s => s.sable], ['moon', 'Read the tale at the moon pool', s => s.pool], ['moon', 'Question the three stone wolves', s => s.truth], ['moon', 'Learn the wolfsong at the singing stones', s => s.song], ['moon', 'Face the Hollow Howl', s => s.boss],
  ['hollow', 'Bring the three songs home to Thistlewick', s => s.thistle], ['hollow', 'Face the Hush beneath the Everdoor', s => s.hush], ['hollow', 'Decide how the story ends', s => s.hush],
];
function goal() { if (Z && Z.id === 'salt') { const s = SALTQ[SV.salt || 0]; return s ? { text: typeof s[0] === 'function' ? s[0]() : s[0], at: s[1](Z.spots) } : { text: 'Saltmere is at peace. Explore, or go home to the Hollow.', at: null }; } const q = QUEST[SV.q]; if (!q || !Z) return null; let at = null, text = typeof q[1] === 'function' ? q[1]() : q[1]; if (q[0] === Z.id) at = q[2](Z.spots); else if (Z.id === 'hollow') at = Z.spots[{ frost: 'dFrost', cloud: 'dCloud', moon: 'dMoon' }[q[0]]]; else at = Z.spots.exit; return { text, at }; }
async function advance(q, xp = 30) { SV.q = q; save(); refresh(); sfx.win(); await gain(xp); }

const W = () => SV.wolf.name;
const RUN = {
  async thistle() {
    const n = 'Thistlewick, Librarian';
    if (SV.q === 0) {
      await says(n, `Mind the step. There isn't one, but people do trip on principle.`, `You have come through the last page, haven't you? Nobody has managed that in forty years. ${SV.name}, is it? The book said there would be somebody. It neglected to say when, which is typical of books.`, `This is the Hollow. That is the Everdoor. Each door in its trunk leads to a realm, and each realm was once told into being by a story. But something we call the Hush has been going from door to door, taking the songs that hold them open.`, `I would go myself, only I am seventy-one and largely indoors. Would you begin with something small? My lantern-seeds have blown all over the clearing. We cannot fight the quiet in the dark.`);
      await talk(n, 'Drag the joystick to run, and drag anywhere else to look around. Two of the toadstools make excellent stairs, if you jump.', ['I can do that']); return advance(1, 15);
    }
    if (SV.q === 1) return says(n, `Five seeds in all. They glow, so they are poor at hiding. The arrow at the top always points to the nearest one.`);
    if (SV.q === 2) { await says(n, `All five. Splendid. Hold them up, would you? There. Now I can see how badly this place needs dusting.`, `And now we have light, listen. Do you hear it? Something is whimpering by the brambles, off to the east. The Hush grows cages like that. They are locked with sums, because it believes nobody enjoys them.`); return advance(3, 25); }
    if (SV.q === 24) { await says(n, `Three songs. Three! And that wolf has doubled in size. What are you feeding ${W()}?`, `Oh dear. Do not turn round too quickly. It followed the songs home.`, SV.pages.length >= 12 ? `You found all twelve lost pages, too. Then you know more about it than I do. Read their titles again before you go to it. In order, mind.` : `Before you face it, a librarian's advice. There are twelve lost pages scattered through the realms, and you have ${SV.pages.length}. I have always suspected they were trying to tell somebody something. The Hush will wait, if you would like to look.`); return advance(25, 20); }
    if (SV.q >= 27) return says(n, `I have shelved your ending between the myths and the maps. It is already overdue. People keep borrowing it.`, `Do try the Star Stone behind the tree. It never runs out of questions.`);
    if (SV.q === 25) return says(n, `It is waiting beneath the tree. You may still go and look for lost pages first. You have ${SV.pages.length} of 12.`);
    return says(n, SV.q < 6 ? 'Courage. And do wipe your feet if you come back.' : `Lost pages turn up in odd corners of every realm. You have found ${SV.pages.length} of 12. Read them, won't you? Pages hate to be merely collected.`);
  },
  async lock() {
    await talk('', 'Inside the brambles, two gold eyes blink at you. It is a wolf pup, and it is trying very hard not to look frightened.\n\nThree thorn dials hold the cage shut, and words are scratched beneath them.', ['Read the scratches']);
    const L = PZ.lock = lockPuzzle(), ok = await withPanel(() => new Promise(res => {
      const d = [0, 0, 0], p = panel(`<h2>The thorn lock</h2><p class="q">${L.clues.map(x => x[0]).join('\n')}</p><div class="song" style="grid-template-columns:repeat(3,1fr);max-width:330px;width:100%;margin:auto">${d.map((_, i) => `<div style="display:grid;gap:8px"><button class="btn" style="aspect-ratio:auto;opacity:1;color:inherit;border-radius:14px" data-i="${i}" data-s="1" aria-label="Dial ${i + 1} up">+</button><div class="screen" id="d${i}">0</div><button class="btn" style="aspect-ratio:auto;opacity:1;color:inherit;border-radius:14px" data-i="${i}" data-s="9" aria-label="Dial ${i + 1} down">−</button></div>`).join('')}</div><p class="dim" id="lockMsg">${D('maths') < 1 ? 'Start with the last clue.' : 'Start with the clue that leaves the fewest choices.'}</p><div class="row"><button class="btn" data-x>Come back later</button><button class="btn go" data-ok>Try the lock</button></div>`, 'wide');
      p.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; d[i] = (d[i] + +b.dataset.s) % 10; $('d' + i).textContent = d[i]; tone(400 + d[i] * 40, .08, .06); });
      p.querySelector('[data-x]').onclick = () => res(false);
      p.querySelector('[data-ok]').onclick = () => { const bad = L.clues.find(x => !x[1](d)); if (!bad) return res(true); sfx.no(); $('lockMsg').textContent = `The thorns tighten. This one is not true yet: "${bad[0]}"`; };
    })); if (!ok) return;
    sfx.win(); burst(26, 2, -12, '#ff8fa8', 60, 6); SV.wolf = { name: 'Ember', coat: 0 }; Z.spots.lock.cage.visible = false; Z.solids = Z.solids.filter(s => s !== Z.spots.lock.solid); wp.set(26, Z.h(26, -12), -12); rebuild();
    await talk('', L.c.join(', ') + '. The brambles uncurl with a sigh. The pup steps out, shakes itself from nose to tail, and sits down on your foot, as though the matter were settled.', ['Hello, you']);
    await withPanel(async () => { const see = () => view = { pos: V(wp.x + Math.sin(me.yaw + PI) * 3 + .6, wp.y + 1.5, wp.z + Math.cos(me.yaw + PI) * 3), at: V(wp.x, wp.y + .5, wp.z), fast: 1 }; see(); const p = panel(`<h2>Your wolf</h2><div><label for="wn">Name</label><input id="wn" type="text" maxlength="14" autocomplete="off" value="Ember"></div><div><label>Coat</label><div class="sw">${COATS.slice(0, 5).map((c, i) => `<button class="txt" aria-pressed="${i === 0}">${c[0]}</button>`).join('')}</div></div><p class="dim">Your wolf can give you a hint in every duel, and joins in when you answer three in a row.</p><div class="row"><button class="btn go" data-ok>Come along, then</button></div>`); p.querySelectorAll('.sw button').forEach((b, i, all) => b.onclick = () => { SV.wolf.coat = i; all.forEach(x => x.setAttribute('aria-pressed', x === b)); rebuild(); }); await new Promise(r => p.querySelector('[data-ok]').onclick = r); SV.wolf.name = $('wn').value.trim() || 'Ember'; view = null; }, true);
    return advance(4, 40);
  },
  async well() { const m = foeAt('well'); if (await duel({ kind: 'maths', name: 'Hushling', hp: 4, x: Z.spots.well.x, z: Z.spots.well.z, coins: 10, tip: 'It swallows sound, but it cannot swallow a right answer. Choose a spell.', intro: ['. . .', `(Your own footsteps have stopped making any noise. So has ${W()}'s growl. The thing by the well turns to look at you.)`] }, m)) { await talk('', 'Sound rushes back: birds, leaves, the creak of the well rope. On the great tree behind you, a blue door clicks open.', ['Frostfen, then']); return advance(5, 30); } },
  async giant() {
    const n = 'Grumblewick, Giant';
    if (SV.q === 6) { await says(n, `Hmm-hmm, hmm... Oh! A small person. With a smaller wolf. Forgive me, I was humming. I can never remember where I learned that tune.`, `You want the ice palace. So did I, once. But the lake reads your steps. Every stone carries a number, and the ice only holds for the ones that cannot be divided.`, `Primes, my grandmother called them. The stubborn numbers. Nothing goes into them but one and themselves.`); await talk(n, `Be careful of the sly ones. Ninety-one looks as stubborn as anything. It is seven thirteens in a coat.`, ['I will check them first']); return advance(7, 15); }
    return says(n, SV.q === 7 ? `Test each one. Does 3 go into it? Add its digits and see. Does 7? Does 11? Does 13? If you fall in, it is only cold.` : `Hmm-hmm, hmm. You crossed it! The song is louder on this side, now.`);
  },
  async caul() { await talk('', 'A black cauldron stands steaming in the snow. A card is propped against it.\n\n"Thawing Potion. Measure exactly. The previous cook did not, and is now a bush."', ['Roll up my sleeves']); if (await brew()) { await talk('', `The potion turns the green of early leaves. ${W()} sneezes. Ahead, the frozen path to the palace begins to drip.`, ['Onwards']); return advance(9, 40); } },
  async gate() { if (await duel({ kind: 'words', name: 'Frost Hushling', hp: 5, x: Z.spots.gate.x, z: Z.spots.gate.z, coins: 12, tip: 'This one has eaten a dictionary. Take the words back.' }, foeAt('gate'))) return advance(10, 25); },
  async rime() { if (await duel({ big: 1, kind: 'mixed', name: 'The Rime Knight', hp: 9, x: Z.spots.boss.x, z: Z.spots.boss.z, coins: 25, intro: ['HALT. I guard the First Song. I have guarded it for four hundred winters. I have forgotten why.', 'Perhaps you will remind me. DEFEND YOUR ANSWERS.'] }, foeAt('boss'))) { await says('The Rime Knight', 'Ah. Now I remember. I was not told to keep it from people. I was told to keep it for them.', 'Take it, and tell the giant he hums it beautifully.'); await talk('', `The First Song settles in your chest like a warm drink. ${W()} looks taller, somehow. It is not only the light.`, ['One song found']); await advance(11, 60); rebuild(); } },
  async junip() {
    const n = 'Captain Juniper Finch';
    if (SV.q === 12) { await says(n, `Ahoy! Stay clear of the edge. I lost a perfectly good teapot that way.`, `This is the Impossible Kite, finest ship in Cloudreach, and she is stranded. The Stormcrow tore her sail into four, and flung the pieces onto four islands. No sail, no bridge-light. No bridge-light, no way north.`); await talk(n, `Follow the stepping clouds left and right of here. If you fall, the wind will put you back. It is embarrassed about the whole business.`, ['Four pieces. Right.']); return advance(13, 15); }
    if (SV.q === 14) { SV.q = 15; save(); refresh(); await says(n, `Look at her! Good as new, and rather better patched.`, `There is your bridge-light. Next come the Word Winds. Three arches, one old word. The wind only lets you through the arch that says what the word means.`, `Here's a sailor's trick: take the word to pieces. Old words are built from older ones.`); return advance(15, 35); }
    return says(n, SV.q === 13 ? `Two pieces are off to the west, two to the east. The far ones sit higher up.` : `Fair winds, ${SV.name}. She flies because you climbed.`);
  },
  async scales() { await talk('', 'Golden scales, taller than you are. In the pans sit moonstones, all of equal weight, and brass weights marked in ounces.\n\nCarved below: "Tell me what one stone weighs. Keep me level, or start again."', ['Begin']); if (await balance()) { await talk('', 'The scales chime. Beyond them, one last stepping cloud drifts into place below the nest.', ['Climb']); return advance(17, 40); } },
  async crow() { if (await duel({ big: 1, kind: 'mixed', name: 'The Stormcrow', hp: 11, x: Z.spots.boss.x, z: Z.spots.boss.z, coins: 30, intro: [`KRAAK. Visitors. Uninvited. Unfeathered.`, 'I found the Second Song lying about, unthanked. Finders, keepers. You may win it, if you are cleverer than a crow. Few are.'] }, foeAt('boss'))) { await says('The Stormcrow', `Kraak. Well answered. I only wanted somebody to ask.`, 'The quiet thing passed here, you know. It did not sound wicked. It sounded like a nest with nobody in it.'); await talk('', `The Second Song goes round and round your head like a gull. ${W()} is nearly up to your shoulder now.`, ['Two songs found']); await advance(18, 70); rebuild(); } },
  async sable() {
    const n = 'Sable, Eldest of the Wolves';
    if (SV.q === 19) { await says(n, `You walk loudly, for something so small. Good. It has been too quiet.`, `The little one beside you is my grandchild's grandchild. ${W()}, is it now? A fine name. It fits like fur.`, `The Third Song is ours. It cannot be taken, and I cannot simply give it. You must understand it first. Go to the moon pool and read what is written there. Read slowly. The tale does not say everything it means.`); return advance(20, 15); }
    return says(n, SV.q < 24 ? `Read. Then reason. Then sing. In that order, or you will sing nonsense.` : `You carry all three. Go home. And when you meet the quiet, remember that wolves sat beside it once, and were not harmed.`);
  },
  async pool() {
    await talk('', 'Silver letters drift up through the water, and arrange themselves into a story.', ['Read the tale']); await book(STORY.tale, 'The Singer at the Treeline');
    const ok = await withPanel(async () => { let right = 0; for (const q of STORY.taleQs) { const p = panel('<h2>What the tale left unsaid</h2><div></div>', 'wide'); if ((await ask(p.lastChild, { ...q, topic: 'Reading between the lines' })).ok) right++; } return right; });
    await talk('', ok >= 3 ? `The letters glow, and sink. You answered ${ok} of 4, and the pool seems satisfied that you were listening.` : `You answered ${ok} of 4. The pool ripples, patiently. Now that you know what was hidden, you can see how the tale hinted at it.`, ['To the stone wolves']); return advance(21, 20 + ok * 10);
  },
  async truth() {
    await talk('', 'Three stone wolves watch you with blue eyes. Their names are carved at their feet: Ash, Briar and Cinder.', ['Greet them']);
    await withPanel(async () => {
      const Q = [liarQ, raceQ, digitQ];
      for (const q of Q) { let ok = false; while (!ok) { const p = panel('<h2>The stone wolves</h2><div></div>', 'wide'); ok = (await ask(p.lastChild, unseen(q))).ok; if (!ok) { panel(`<h2>The stone wolves</h2><p class="q">"Do you see why?" asks the stone. "Then here is another."</p><div class="row"><button class="btn go">Try again</button></div>`, 'wide'); await click($('panel'), 'button'); } } }
    }); await talk('', 'Stone grinds on stone. All three wolves bow their heads, and the northern path opens between the trees.', ['Follow it']); return advance(22, 40);
  },
  async song() { await talk('', 'Four tall stones, four notes. As you step between them they begin to ring, one after another. It is a phrase of something very old, and it is waiting for you to sing it back.', ['Listen']); if (await singBack()) { howling = 2.5; sfx.howl(); await talk('', `From every side, unseen wolves take up the tune. ${W()} throws back that handsome head and joins them.\n\nThen, up the path, something answers in the wrong key.`, ['What was that?']); return advance(23, 45); } },
  async howl() { if (await duel({ big: 1, kind: 'mixed', name: 'The Hollow Howl', hp: 12, x: Z.spots.boss.x, z: Z.spots.boss.z, coins: 35, intro: ['(It is the shape of a wolf with no wolf inside. Where its voice should be there is only wind.)', `(${W()} does not growl. ${W()} looks sorry for it.)`] }, foeAt('boss'))) { await talk('', `The shadow folds down until it is only a scrap of dark, and in the scrap lies the Third Song. You pick it up. All three begin to play together, and they fit.\n\n${W()}, full grown, leans against you. It is time to go home.`, ['Home to the Hollow']); await advance(24, 80); rebuild(); } },
  async hush() {
    if (SV.q === 25) { if (!(await duel({ big: 1, kind: 'mixed', name: 'The Hush', hp: 15, x: Z.spots.hush.x, z: Z.spots.hush.z, coins: 50, intro: ['. . .', '(It has no words. But the silence has a shape, and the shape is a question.)'] }, foeAt('hush')))) return; SV.q = 26; save(); refresh(); }
    await talk('', 'The Hush sinks down among the roots. It is much smaller than it seemed. You have three songs, a wolf, and a choice.', ['Think about it']); let how = '';
    while (!how) {
      const all = SV.pages.length >= 12, i = await talk('', 'What will you do?', ['Sit down and listen to it', 'Give it the wolfsong', all ? 'Call it by its true name' : `Call it by its true name (${SV.pages.length} of 12 pages found)`]);
      if (i === 0) how = 'listen'; else if (i === 1) how = 'sing'; else if (!all) await talk('', 'You reach for a name and find that you do not know it yet. The lost pages might. The Hush will wait for you.', ['Not yet']);
      else { const a = await typed('Its true name', 'You think of the twelve pages, in order, and of how each of their names began.', 'Say it kindly'); if (a === null) continue; if (a.replace(/[^a-z]/g, '') === 'firstwhisper') how = 'name'; else await talk('', `The Hush tilts its head. That is not it. Look at the titles in your journal again. "Read us head first."`, ['Try again']); }
    }
    SV.ending = how; await book([ENDINGS[how]]);
    await withPanel(async () => { const p = panel(`<h2>The last page</h2><p>The book lies open at your feet. The final page is still blank. Every ending in it was written by whoever got this far, so this part is yours.</p><textarea id="lastPage" maxlength="3000" aria-label="Your ending" placeholder="And so the doors stood open, and…">${esc(SV.last)}</textarea><div class="row"><button class="btn go">Write it in the book</button></div>`, 'book wide'); $('lastPage').oninput = e => { SV.last = e.target.value; save(); }; await click(p, 'button'); });
    await advance(27, 100); enter('hollow'); await book([(SV.last.trim() ? SV.last.trim() + '\n\n' : '') + `The End, by ${SV.name}`]); await talk('', 'Your ending is kept in the journal. Every realm stays open: there are lost pages, riddles and Hushlings to find, and the Star Stone behind the tree tests you for as long as you last.', ['Keep exploring']);
  },
  async trial() {
    if (await talk('The Star Stone', `One question after another, each harder than you would like. Three mistakes and the stone goes dark. Your best is ${SV.best}.`, ['Begin', 'Not now'])) return; let n = 0, miss = 0;
    await withPanel(async () => { while (miss < 3) { const p = panel(`<div class="top"><h2>Star Stone</h2><b>Score ${n}. Mistakes ${miss} of 3</b></div><div></div>`, 'wide'), k = KINDS[(n + miss) % 3], r = await ask(p.lastChild, nextQ(k, 1 + Math.min(3, Math.floor(n / 4))), {}); adapt(k, r.ok); r.ok ? n++ : miss++; save(); } });
    const rec = n > SV.best; SV.best = Math.max(n, SV.best); SV.coins += n; save(); await talk('The Star Stone', `${n} answered.${rec ? ' That is a new record.' : ''} You earn ${n} petals.`, ['Step back']); if (n) await gain(n * 5);
  },
  async fox() {
    const n = 'Rook, a Fox of Questions', done = SV.riddles.includes(Z.id); if (done) return says(n, 'No more riddles here. I shall have moved on to the next realm. I am quicker than I look, and I look quick.');
    await says(n, 'A traveller! I trade in riddles. Answer well, and I pay in petals.'); const r = riddleFor(Z.id), a = await typed('Rook asks', r[0], 'Answer', r[2]); if (a === null) return; const c = a.replace(/^(an?|the|your|my)\s+/, '').replace(/[^a-z ]/g, '').trim();
    if (r[1].includes(c)) { SV.riddles.push(Z.id); SV.coins += 20; sfx.yes(); save(); await says(n, 'Hah! Precisely. Twenty petals, and my respect, which is rarer.'); return gain(30); } sfx.no(); return says(n, `Not that. Chew it over, and come back as often as you like.`);
  },
  async orla() {
    if (await talk('Orla', pick(['Everything on this stall is genuine, dear, and most of it is mine.', 'My owls deliver to every land these days. Tap your petals, wherever you are, and I shall answer.', 'Buttons, beds and broomsticks! And a very good dragon, if you have been saving.']), ['Show me what you have', 'Goodbye, Orla']) === 0) await shop();
  },
};
const typed = (title, text, ok, hint) => withPanel(() => new Promise(res => { const p = panel(`<h2>${title}</h2><p class="q">${esc(text)}</p><input id="ans" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer"><p class="dim" id="ansHint"></p><div class="row"><button class="btn" data-x>Leave it</button>${hint ? '<button class="btn" data-h>Hint</button>' : ''}<button class="btn go" data-ok>${ok}</button></div>`, 'wide'), i = $('ans'), go = () => { if (i.value.trim()) { i.blur(); res(i.value.trim().toLowerCase()); } }; i.onkeydown = e => { if (e.key === 'Enter') go(); }; p.querySelector('[data-ok]').onclick = go; p.querySelector('[data-x]').onclick = () => res(null); const h = p.querySelector('[data-h]'); if (h) h.onclick = () => $('ansHint').textContent = hint; i.focus(); }));

// ---------- puzzles ----------
async function brew() {
  const I = [['Ember-root', '#ff9a5a'], ['Frostberry', '#8fc8ff'], ['Honey', '#ffd873']], rounds = PZ.mix = mixPuzzles();
  return withPanel(async () => { for (let r = 0; r < 3; r++) { const o = rounds[r], v = o.a.map(() => 0); const ok = await new Promise(res => {
    const p = panel(`<h2>Potion ${r + 1} of 3</h2><p class="q">${o.t}</p><div class="mix">${v.map((_, i) => `<i style="background:${I[i][1]};width:0"></i>`).join('')}</div>${v.map((_, i) => `<div class="step"><span>${I[i][0]}</span><button class="btn" data-i="${i}" data-n="-5">−5</button><button class="btn" data-i="${i}" data-n="-1">−1</button><b>0</b><button class="btn" data-i="${i}" data-n="1">+1</button><button class="btn" data-i="${i}" data-n="5">+5</button></div>`).join('')}<p class="dim" data-m>Total: 0 ladles</p><div class="row"><button class="btn" data-x>Leave it</button><button class="btn go" data-ok>Stir</button></div>`, 'wide');
    const m = p.querySelector('[data-m]'), draw = () => { const t = v.reduce((a, b) => a + b, 0); p.querySelectorAll('.mix i').forEach((e, i) => { e.style.width = v[i] / Math.max(t, 1) * 100 + '%'; e.textContent = v[i] || ''; }); p.querySelectorAll('.step b').forEach((e, i) => e.textContent = v[i]); m.textContent = `Total: ${t} ladles`; };
    p.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const i = +b.dataset.i; v[i] = clamp(v[i] + +b.dataset.n, 0, 60); tone(300 + v[i] * 8, .08, .05); draw(); });
    p.querySelector('[data-x]').onclick = () => res(false); p.querySelector('[data-ok]').onclick = () => { if (v.every((x, i) => x === o.a[i])) { sfx.yes(); res(true); } else { sfx.no(); m.textContent = o.no(v); } };
  }); if (!ok) return false; } return true; });
}
async function balance() {
  const rounds = scalePuzzles();
  return withPanel(async () => { for (let r = 0; r < 3; r++) { const ok = await new Promise(res => {
    let s = rounds[r].slice(), past = [];
    const draw = msg => {
      const [a, b, c, d] = s, side = (n, w, cx) => { let o = ''; for (let i = 0; i < n; i++) o += `<circle cx="${cx - (Math.min(n, 5) - 1) * 15 + i % 5 * 30}" cy="${104 - Math.floor(i / 5) * 28}" r="13" fill="#cfe0ff" stroke="#7a90d0" stroke-width="3"/>`; if (w) o += `<rect x="${cx - 27}" y="${n ? 46 : 74}" width="54" height="36" rx="6" fill="#e8b84a"/><text x="${cx}" y="${n ? 71 : 99}" text-anchor="middle" font-size="22" font-weight="800" fill="#3b2a08">${w}</text>`; return o + `<path d="M${cx - 88} 120h176q-14 26-88 26t-88-26z" fill="#f0c65a"/>`; }, solved = a + c === 1 && (a ? b : d) === 0;
      const p = panel(`<h2>Scales ${r + 1} of 3</h2><svg viewBox="0 0 440 186" style="width:100%;max-height:210px" role="img" aria-label="Left: ${a} stones and ${b} ounces. Right: ${c} stones and ${d} ounces.">${side(a, b, 104)}${side(c, d, 336)}<path d="M104 152h232M220 152v24M180 178h80" stroke="#f0c65a" stroke-width="7" stroke-linecap="round" fill="none"/></svg><p class="dim">${msg || (solved ? 'One stone, alone. Now you know its weight.' : 'Whatever you do to one side happens to the other. Get one stone by itself.')}</p><div class="opts"></div><div class="row"><button class="btn" data-x>Leave it</button><button class="btn" data-u ${past.length ? '' : 'disabled'}>Undo</button></div>`, 'wide');
      const can = [['Take one stone from each side', a > 0 && c > 0, [a - 1, b, c - 1, d]], ['Take 1 ounce from each side', b > 0 && d > 0, [a, b - 1, c, d - 1]], ['Halve both sides', s.every(x => x % 2 === 0), s.map(x => x / 2)], ['Divide both sides by three', s.every(x => x % 3 === 0), s.map(x => x / 3)]], box = p.querySelector('.opts');
      if (solved) { box.innerHTML = '<button class="btn go">Announce its weight</button>'; box.firstChild.onclick = async () => { const w = a ? d : b, q = { q: 'So how many ounces does one stone weigh?', a: String(w), wrong: [w + 2, w - 1, w + 4].map(String), topic: 'Algebra', why: `You just solved ${rounds[r][0]}x + ${rounds[r][1]} = ${rounds[r][2] === 1 ? '' : rounds[r][2]}x + ${rounds[r][3]}. The stone was x all along, and x = ${w}.` }; let k = false; while (!k) { const pp = panel('<h2>The scales are listening</h2><div></div>', 'wide'); k = (await ask(pp.lastChild, q)).ok; } res(true); }; }
      else can.forEach(([t, y, n]) => { const b2 = document.createElement('button'); b2.className = 'btn'; b2.textContent = t; b2.onclick = () => { if (!y) { sfx.no(); draw(t.includes('Halve') || t.includes('three') ? 'That will not divide evenly yet.' : 'One of the pans has none left to take.'); return; } past.push(s); s = n; tone(500, .12, .08); draw(); }; box.append(b2); });
      p.querySelector('[data-x]').onclick = () => res(false); p.querySelector('[data-u]').onclick = () => { s = past.pop(); draw(); };
    }; draw();
  }); if (!ok) return false; } return true; });
}
async function singBack() {
  const F = [392, 494, 587, 784], C = ['#ff8fb0', '#ffd87a', '#8ff0c8', '#9fb8ff'], N = ['Root', 'Leaf', 'Wind', 'Moon'];
  return withPanel(() => new Promise(res => {
    let r = 0, seq = [], got = 0, lock = true, live = true; const p = panel(`<h2>The singing stones</h2><p class="q" data-m></p><div class="song">${C.map((c, i) => `<button style="background:${c}" disabled><span style="font-size:18px">${N[i]}</span></button>`).join('')}</div><div class="row"><button class="btn" data-x>Leave it</button><button class="btn" data-again>Hear it again</button></div>`, 'wide'), bs = [...p.querySelectorAll('.song button')], m = p.querySelector('[data-m]');
    const flash = async (i, ms = 420) => { bs[i].classList.add('lit'); tone(F[i], .7, .15); await wait(ms); bs[i].classList.remove('lit'); };
    const play = async () => { lock = true; got = 0; m.textContent = `Phrase ${r + 1} of 3. Listen.`; bs.forEach(b => b.disabled = true); await wait(500); for (const i of seq) { if (!live) return; await flash(i); await wait(130); } bs.forEach(b => b.disabled = false); lock = false; m.textContent = 'Now sing it back.'; };
    const next = () => { seq = Array.from({ length: (Dmin() < 1 ? 3 : 4) + r }, () => R(0, 3)); play(); };
    bs.forEach((b, i) => b.onclick = async () => { if (lock) return; const last = seq[got] === i; if (!last) { lock = true; sfx.no(); m.textContent = 'Not quite. The stones begin again.'; await wait(900); return play(); } got++; const end = got === seq.length; if (end) lock = true; await flash(i, 180); if (end && live) { r++; if (r === 3) { live = false; return res(true); } sfx.yes(); await wait(700); next(); } });
    p.querySelector('[data-again]').onclick = () => { if (!lock) play(); }; p.querySelector('[data-x]').onclick = () => { live = false; res(false); }; next();
  }));
}
function setTiles() { if (!Z.tiles) return; const dm = D('maths'), primes = [], comps = dm < 1 ? [4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24, 25, 27, 28] : dm < 2 ? [9, 15, 21, 22, 25, 26, 27, 33, 34, 35, 38, 39, 45, 46, 49, 51, 55, 57] : [39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 99, 111, 117, 119, 121, 123, 133, 143, 27, 33]; for (let i = [2, 5, 23, 41][dm]; i < [30, 60, 140, 200][dm]; i++) if (isPrime(i)) primes.push(i); const ps = shuffle([...primes, ...primes, ...primes]), cs = shuffle([...comps, ...comps]); let c = R(1, 3); for (let r = 0; r < 7; r++) { c = clamp(c + R(-1, 1), 0, 4); for (const t of Z.tiles.filter(t => t.r === r)) { t.n = t.c === c || Math.random() < .16 ? ps.pop() : cs.pop(); while (t.m.children.length) t.m.remove(t.m.children[0]); if (SV.q <= 7) { const d = decal(t.n, 2.2, '#17406a'); d.position.y = .02; t.m.add(d); } } } }

// ---------- journal ----------
async function journal() {
  let tab = 'Story'; await withPanel(async () => { while (true) {
    let b = '';
    if (tab === 'Story') { const g = goal(); b = `<p class="q">${esc(g ? g.text : 'The story is finished. The doors are open.')}</p><p class="dim">Lost pages ${SV.pages.length} of 12. Riddles ${SV.riddles.length} of 4. Star Stone best ${SV.best}.</p>${SV.ending ? `<div class="item"><div><h3>Your ending</h3><p style="white-space:pre-line">${esc(SV.last || 'The last page is still blank.')}</p></div></div>` : ''}<div class="row"><button class="btn" data-a="ward">Wardrobe</button><button class="btn" data-a="pow">Powers${SV.stars ? ` (${SV.stars} to place)` : ''}</button><button class="btn" data-a="diff">Difficulty</button>${Z.id !== 'hollow' ? '<button class="btn" data-a="home">Return to the Hollow</button>' : ''}</div>`; }
    if (tab === 'Map') b = mapTab(); if (tab === 'Tasks') b = TASK.tab(); if (tab === 'Guide') b = GD.tab(); if (tab === 'Creatures') b = BEAST.tab(); if (tab === 'Together') b = NET.tab();
    if (tab === 'Lost pages') b = `<div class="list">${STORY.pages.map((p, i) => SV.pages.includes(i) ? `<div class="item"><div><h3>${i + 1}. ${esc(p[0])}</h3><p style="font:500 18px/1.45 Alegreya,serif;color:inherit">${esc(p[1])}</p></div></div>` : `<div class="item dim">${i + 1}. Still lost in ${['the Hollow', 'Frostfen', 'Cloudreach', 'the Moonwood'][Math.floor(i / 3)]}</div>`).join('')}</div>`;
    if (tab === 'Learning') b = MEM.tab() + GD.learn();
    if (tab === 'Story') b += `<div class="list"><div class="item"><span>Houses helped</span><b>${SV.side.length} of ${Object.keys(ZINFO).filter(k => ZINFO[k].parent && !ZINFO[k].den).length}</b></div><div class="item"><span>Braziers lit</span><b>${SV.lit.length} of ${OUT.length * 3}</b></div><div class="item"><span>Friends made</span><b>${Object.values(SV.pals).filter(n => n >= 3).length} of ${FRIENDS()}</b></div><div class="item"><span>Errands done</span><b>${SV.favours}</b></div><div class="item"><span>Things caught fishing</span><b>${SV.catch.length} of ${FISH.length}</b></div><div class="item"><span>Places discovered</span><b>${SV.found.length} of ${PLACES}</b></div><div class="item"><span>Locked chests opened</span><b>${SV.chests.length} of ${OUT.length * 4}</b></div></div>`;
    if (tab === 'Settings') b = `<div class="item"><div><h3>Difficulty</h3><p>Number magic: ${LEVELS[LV('maths') + 1][0]}. Word magic: ${LEVELS[LV('words') + 1][0]}. World magic: ${LEVELS[LV('world') + 1][0]}.</p></div><button class="btn go" data-a="diff">Change</button></div><div class="item"><div><h3>Wild creatures</h3><p>${['Calm: they leave you alone unless you strike first.', 'Wild: they chase you if you come too close.', 'Fierce: faster, and they hit harder.'][SV.danger ?? 1]}</p></div><button class="btn" data-a="danger">${['Calm', 'Wild', 'Fierce'][SV.danger ?? 1]}</button></div><div class="item"><div><h3>Tips</h3><p>Small cards that explain new things.</p></div><button class="btn" data-a="tips">${SV.noTips ? 'Off' : 'On'}</button></div><div class="item"><h3>Look speed</h3><button class="btn" data-a="look">${{ .6: 'Slow', 1: 'Normal', 1.5: 'Fast' }[SV.lookSp]}</button></div><div class="item"><h3>Sound</h3><button class="btn" data-a="mute">${SV.mute ? 'Off' : 'On'}</button></div><div class="item"><div><h3>Move to another device</h3><p>The game saves on this device. Copy this code, then paste it on the other one.</p></div></div><textarea id="code" aria-label="Save code" spellcheck="false" style="min-height:76px;font-size:14px">${btoa(unescape(encodeURIComponent(JSON.stringify(SV))))}</textarea><div class="row"><button class="btn" data-a="copy">Copy code</button><button class="btn" data-a="load">Load pasted code</button></div><p class="dim">On a keyboard: WASD or arrows to move, Shift to run, space to jump, E to act, F to cast, Q for your wolf, R to ride, G for gestures, J for this journal.</p>`;
    const p = panel(`<div class="top"><h2>Journal</h2><button class="btn go" data-a="x">Close</button></div><div class="tabs" role="tablist">${['Story', 'Tasks', 'Map', 'Creatures', 'Learning', 'Guide', 'Lost pages', 'Together', 'Settings'].map(n => `<button class="btn" role="tab" data-t="${n}" aria-selected="${n === tab}">${n}</button>`).join('')}</div>${b}`, 'wide');
    if (tab === 'Map') drawMap($('map'));
    const a = await new Promise(r => { p.querySelectorAll('[data-go]').forEach(x => x.onclick = () => r('go:' + x.dataset.go)); p.querySelectorAll('[data-t]').forEach(x => x.onclick = () => { tab = x.dataset.t; r(''); }); p.querySelectorAll('[data-a]').forEach(x => x.onclick = () => r(x.dataset.a)); });
    if (a === 'x') return; if (a.startsWith('net:')) { if (await NET.act(a.slice(4), p)) return; continue; } if (a === 'mix') { await MEM.mix(); continue; } if (a === 'vault') { VAULT.follow(); return; } if (a.startsWith('drill:')) { await drill(a.slice(6)); continue; } if (a.startsWith('lesson:')) { await GD.lesson(a.slice(7)); continue; } if (a.startsWith('drop:')) { SV.jobs.splice(+a.slice(5), 1); save(); continue; } if (a === 'track') { SV.track = WAY.on() ? 0 : 1; save(); hud(); continue; } if (a === 'danger') { SV.danger = ((SV.danger ?? 1) + 1) % 3; save(); } if (a === 'tips') { SV.noTips = !SV.noTips; if (!SV.noTips) SV.tips = (SV.tips || []).filter(t => t === 'duel' || t === 'beast'); save(); } if (a.startsWith('go:')) { goTo(a.slice(3)); return; } if (a === 'diff') { p.hidden = true; await pickLevels(); if (SV.q <= 7) setTiles(); continue; } if (a === 'mute') { SV.mute = !SV.mute; save(); } if (a === 'look') { SV.lookSp = { .6: 1, 1: 1.5, 1.5: .6 }[SV.lookSp]; save(); } if (a === 'home') { travel('hollow'); return; } if (a === 'pow') { p.hidden = true; await powers(); }
    if (a === 'ward') { setTimeout(() => wardrobe(), 0); return; }
    if (a === 'copy') { const c = $('code'); try { await navigator.clipboard.writeText(c.value); toast('Code copied'); } catch { c.select(); toast('Press and hold the code to copy it'); } }
    if (a === 'load') { try { const s = JSON.parse(decodeURIComponent(escape(atob($('code').value.trim())))); if (s.v !== 1 || !ZINFO[s.zone] || typeof s.q !== 'number') throw 0; if (SV.q > 2 || SV.lvl > 1) keepCopy('-old'); SV = { ...fresh(), ...soundSave(s) }; save(); rebuild(); enter(SV.zone); toast('Adventure loaded'); return; } catch { toast('That code does not look right'); } }
  } });
}

// ---------- realms ----------
const foeAt = k => foeObjs.find(f => f.k === k)?.m;
const BOSSES = { hollow: [['well', 'hushling', q => q === 4], ['hush', 'hush', q => q >= 25 && q < 27]], frost: [['gate', 'frost', q => q >= 7 && q <= 9], ['boss', 'knight', q => q <= 10]], cloud: [['boss', 'crow', q => q <= 17]], moon: [['boss', 'howl', q => q <= 23]] };
const FOLK = { hollow: [['thistle', 'Thistlewick', { animal: 'badger', fur: '#e8e6ea', fur2: '#ffffff', outfit: '#4a7a5a', cape: '#8f2747', specs: 1 }, 1.05], ['orla', 'Orla', { animal: 'otter', fur: '#8a5a3c', fur2: '#ecd3b0', outfit: '#e8b84a', noCape: 1 }, .95]], frost: [['giant', 'Grumblewick', { giant: 1, outfit: '#5a7fa8', cape: '#eef0f4', hat: '' , look: { skin: 1, hair: 5, hairColour: 10, eyes: 3 } }, 2.5]], cloud: [['junip', 'Captain Juniper', { outfit: '#3f6fc0', cape: '#c23a5e', hat: 'captain', clothes: 2, look: { skin: 5, hair: 2, hairColour: 0, eyes: 5 } }, 1.1]], moon: [] };
function refresh() { // rebuild everything that depends on story progress
  for (const o of [...npcs.map(n => n.m), ...foeObjs.map(f => f.m), ...items.map(i => i.m)]) { Z.g.remove(o); bin(o); } npcs = []; foeObjs = []; items = []; const s = Z.spots;
  if (Z.info.den) FOLK[Z.id] = []; else if (Z.info.room) { const L = { library: ['Quill', { animal: 'otter', fur: '#b9b4bc', fur2: '#f4eef0', outfit: '#8f2747', specs: 1, noCape: 1 }], bakery: ['Mrs Pennybun', { animal: 'badger', fur: '#d9b08a', outfit: '#f3eee4', noCape: 1 }], inn: ['Old Bram', { animal: 'badger', fur: '#8a7a70', outfit: '#8a5a33', noCape: 1 }], lighthouse: ['Wick', { look: { skin: 2, hair: 6, hairColour: 10, eyes: 3, outfit: 5 }, hat: 'captain' }], forge: ['Mistress Bellows', { animal: 'otter', fur: '#7a5a50', outfit: '#c2483a', noCape: 1 }], bindery: ['Mr Gutter', { look: { skin: 1, hair: 6, hairColour: 10, eyes: 2, outfit: 5, clothes: 2, extra: 1 } }], observatory: ['Professor Nyx', { look: { skin: 6, hair: 4, hairColour: 10, eyes: 4, outfit: 6, clothes: 1, extra: 1 }, cape: '#3b3f8f' }] }[Z.id] || Z.info.keeper; FOLK[Z.id] = [['keep', L[0], L[1], 1]]; }
  const stand = (m, k, label, h) => { const a = s[k]; m.position.set(a.x, Z.top(a.x, a.z), a.z); const l = sprite(label, { h: .5 }); l.position.y = h; l.scale.multiplyScalar(1 / m.scale.x); m.add(l); Z.g.add(m); npcs.push({ m, k, wolf: !!m.userData.tail }); };
  for (const [k, n, o, sc] of FOLK[Z.id]) { const m = makeHero({ ...DEFAULT_LOOK, ...o.look }, o); m.scale.setScalar(sc); stand(m, k, n, 2.75); }
  if (Z.id === 'moon') { const w = makeWolf('#4a4f78', '#a9b2dc', '#8ff5ff'); w.scale.setScalar(1.5); stand(w, 'sable', 'Sable', 2.4); }
  if (s.fox) { const f = makeHero(DEFAULT_LOOK, { animal: 'fox', fur: '#d9703a', fur2: '#fff0dc', outfit: '#7453b8', cape: '#2e2b3a' }); f.scale.setScalar(.9); stand(f, 'fox', 'Rook', 2.95); }
  if (Z.id === 'hollow' && SV.q <= 3) { const p = makeWolf('#a9b4c2', '#eef2f6'); p.scale.setScalar(.6); p.position.set(s.lock.x, Z.h(s.lock.x, s.lock.z), s.lock.z); Z.g.add(p); npcs.push({ m: p, k: '', wolf: true }); } else if (s.lock && s.lock.cage) { s.lock.cage.visible = false; Z.solids = Z.solids.filter(x => x !== s.lock.solid); }
  for (const [k, kind, when] of BOSSES[Z.id] || []) if (when(SV.q)) { const m = makeFoe(kind); m.position.set(s[k].x, Z.top(s[k].x, s[k].z), s[k].z); Z.g.add(m); foeObjs.push({ k, m }); }
  Z.foeAt.forEach(([x, z], i) => { if (SV.q >= 5 && !(Z.beaten || []).includes(i)) { const m = makeFoe({ hollow: 'hushling', frost: 'frost', cloud: 'cloud', moon: 'hushling', salt: 'frost', ember: 'hushling', ink: 'cloud' }[Z.id] || Z.info.foe); m.scale.setScalar(.85); m.position.set(x, Z.top(x, z), z); Z.g.add(m); foeObjs.push({ k: 'wild' + i, m, wild: i, x, z }); } });
  const item = (m, x, y, z, get, float = 1) => { m.position.set(x, y, z); Z.g.add(m); items.push({ m, y, get, float }); };
  if (Z.seeds && SV.q <= 1) Z.seeds.forEach((p, i) => { if (!SV.seeds.includes(i)) item(merge([P('sph', '#ffe37a', 0, 0, 0, .62, .8, .62), P('cone', '#5fae5a', 0, .5, 0, .4, .3, .4), P('ring', '#fff6c8', 0, 0, 0, 1.1, 1.1, .5, 1.2)], glowMat, false), ...p, async () => { if (SV.q === 0) { SV.seeds.push(i); toast('A glowing seed. Somebody must be missing it.'); return save(); } SV.seeds.push(i); toast(`Lantern-seed ${SV.seeds.length} of 5`); save(); if (SV.seeds.length === 5) await advance(2, 20); }); });
  if (Z.sails && SV.q === 13) Z.sails.forEach((p, i) => { if (!SV.sails.includes(i)) item(merge([P('cyl', '#fff6ea', 0, 0, 0, .5, 1.3, .5, 0, 0, PI / 2), P('ring', '#ff8fa8', -.3, 0, 0, .56, .56, .9, 0, PI / 2), P('ring', '#ff8fa8', .3, 0, 0, .56, .56, .9, 0, PI / 2)], soft), ...p, async () => { SV.sails.push(i); toast(`Sailcloth ${SV.sails.length} of 4`); save(); if (SV.sails.length === 4) await advance(14, 25); }); });
  const pgs = { hollow: 0, frost: 3, cloud: 6, moon: 9 }[Z.id]; Z.pages.forEach(([x, z], i) => { const n = pgs + i; if (!SV.pages.includes(n)) item(merge([P('box', '#fff7e6', 0, 0, 0, .7, .95, .05), P('box', '#c23a5e', 0, .25, .03, .45, .05, .02), P('box', '#8a7a8a', 0, .05, .03, .45, .04, .02), P('box', '#8a7a8a', 0, -.1, .03, .45, .04, .02), P('box', '#8a7a8a', -.06, -.25, .03, .33, .04, .02)], glowMat, false), x, Z.top(x, z) + 1.2, z, async () => { SV.pages.push(n); save(); await talk(`Lost page ${n + 1}: ${STORY.pages[n][0]}`, STORY.pages[n][1], ['Keep it safe'], true); await gain(20); }); });
  Z.petals.forEach((p, i) => { if (!(Z.took ||= new Set()).has(i)) item(merge([0, 1, 2, 3, 4].map(k => P('ico', '#ffb3cf', Math.cos(k * 1.257) * .19, Math.sin(k * 1.257) * .19, 0, .26, .26, .1)).concat(P('ico', '#ffe08a', 0, 0, .02, .17)), glowMat, false), ...p, () => { Z.took.add(i); SV.coins++; save(); bump('petal'); }); });
  if (Z.ore && SV.ember === 2) Z.ore.forEach(([x, z], i) => { if (!SV.ore.includes(i)) item(merge([P('rock', '#8fd8ff', 0, 0, 0, .9, .8, .9), P('rock', '#dff6ff', .2, .25, .15, .4), P('rock', '#5a86c0', -.25, -.15, .1, .5)], glowMat, false), x, Z.top(x, z) + .8, z, async () => { SV.ore.push(i); toast(`Star-iron ${SV.ore.length} of 6`); save(); hud(); if (SV.ore.length === 6) await step('ember', 3, 25); }); });
  if (s.ship) s.ship && (s.sail.visible = SV.q >= 15); if (Z.gate) Z.gate = [SV.q >= 15, SV.q >= 16, SV.q >= 17];
  for (const [k, q] of [['dFrost', 5], ['dCloud', 11], ['dMoon', 18]]) if (s[k]) { const l = s[k].door.userData.leaf, o = SV.q >= q; l.rotation.y = o ? -1.9 : 0; l.position.set(o ? -.75 : 0, 0, o ? .9 : 0); }
  if (Z.arches) setWinds(); hud();
}
function enter(id, from) {
  if (Z) { scene.remove(Z.g); bin(Z.g); }
  npcs = []; foeObjs = []; items = []; puzzle = null; $('banner').hidden = true; Z = buildZone(id); if (Z.gate) Z.gate = [SV.q >= 15, SV.q >= 16, SV.q >= 17]; scene.add(Z.g); SV.zone = ZINFO[id].parent || id; riding = false; emote = null; sense = null; const i = Z.info;
  if (SV.q === 5 && id === 'frost') SV.q = 6; if (SV.q === 11 && id === 'cloud') SV.q = 12; if (SV.q === 18 && id === 'moon') SV.q = 19;
  const dusk = id === 'hollow' && SV.q >= 24 && SV.q < 27; scene.fog = new T.Fog(dusk ? '#7f7bb0' : i.fog[0], i.fog[1], i.fog[2]); Z.sky.material.color.set(dusk ? '#8c7cc0' : '#ffffff'); hemi.color.set(i.hemi[0]); hemi.groundColor.set(i.hemi[1]); hemi.intensity = i.hemi[2] * (dusk ? .8 : 1); sun.color.set(dusk ? '#c9b8ff' : i.sun[0]); sun.intensity = i.sun[1] * (dusk ? .65 : 1);
  Z.dusk = dusk; const back = from && Z.spots['in_' + from], [x, z] = back ? [back.x, back.z] : i.start; me.p.set(x, Z.top(x, z), z); me.safe.copy(me.p); me.yaw = back ? back.face : i.face; me.vy = 0; camYaw = me.yaw + PI; camPitch = .3; wp.set(x + 1.5, me.p.y, z + 1); setTiles(); refresh(); save();
}
async function travel(id, from) { busy++; release(); try { await fadeTo(() => enter(id, from)); } finally { busy--; } if (playing) { toast(ZINFO[id].name); sfx.get(); } }

// Word Winds: walk through the arch whose label matches the word
let winds = null;
function setWinds() { for (const a of Z.arches) a.children.filter(c => c.isSprite).forEach(c => a.remove(c)); if (SV.q !== 15) { winds = null; $('banner').hidden = true; return; } if (!winds) winds = { list: [0, 1, 2, 3].map(() => unseenOf(WINDS, w => 'wind' + w[0])), n: 0 }; const w = winds.list[winds.n]; winds.opts = shuffle(w.slice(2)); Z.arches.forEach((a, i) => { const words = winds.opts[i], s = sprite(words, { h: .85, bg: '#0f3038' }); s.position.y = 4.1; a.add(s); }); $('banner').innerHTML = `<b>${w[0]}</b>${w[1]}<br>${winds.opts.map((o, i) => `<span style="color:${['#ff9ab0', '#ffd27a', '#8fd8e8'][i]}">${o}</span>`).join('')}`; }
async function throughArch(i) { const w = winds.list[winds.n], ok = winds.opts[i] === w[2]; busy++; ok ? sfx.yes() : sfx.no(); burst(me.p.x, me.p.y + 1, me.p.z, ok ? '#8ff0c8' : '#cfd8ff', 40, 6); await fadeTo(() => { me.p.set(0, 4, -47); me.yaw = PI; camYaw = 0; wp.set(1.5, 4, -46); }); busy--; const l = SV.log['Word roots'] ||= [0, 0]; l[1]++; if (ok) l[0]++; if (ok && ++winds.n === 4) { winds = null; await advance(16, 40); await talk('', 'The last wind drops to a breeze, and a path of light unrolls to the north.', ['Follow it']); return; } if (!ok) await talk('The Word Winds', `Whoosh. "${w[0]}" does not mean "${winds.opts[i].toLowerCase()}". Take it to pieces: ${w[1]}. Put those together.`, ['Try again']); setWinds(); }

// what can be done right here
function actions() {
  const s = Z.spots, q = SV.q, L = [], add = (k, label, run = RUN[k], r = 3.2) => s[k] && L.push({ ...s[k], label, run, r, pri: 1 }), n = Z.id;
  if (n === 'hollow') { add('thistle', 'Talk'); add('orla', 'Trade', RUN.orla, 3.8); add('trial', 'Star Stone'); if (q === 3) add('lock', 'Open the cage', RUN.lock, 4.2); if (q === 4) add('well', 'Face it', RUN.well, 4.5); if (q === 25 || q === 26) add('hush', 'Face the Hush', RUN.hush, 6); for (const [k, id, u] of [['dFrost', 'frost', 5], ['dCloud', 'cloud', 11], ['dMoon', 'moon', 18]]) add(k, q >= u ? `Enter ${ZINFO[id].name.replace('The', 'the')}` : 'Locked', () => q >= u ? travel(id) : says('', 'The door is shut tight. There is no keyhole. It seems to be waiting for the right part of the story.'), 2.2); }
  else if (Z.info.room) { add('exit', 'Go outside', () => travel(Z.info.parent, Z.info.den ? 'den' : n), 2.4); add('keep', 'Talk', sideTask, 3); }
  else add('exit', 'Go home', () => travel('hollow', n), 2.6);
  if (n === 'salt') { add('brine', 'Talk'); if (SV.salt === 6) add('boss', 'Challenge', RUN.barnacle, 6.5); }
  for (const d of Z.doors) L.push({ ...d, r: 2, pri: 1, label: ZINFO[d.to].room ? 'Go inside' : 'Enter ' + ZINFO[d.to].name, run: () => travel(d.to) });
  L.push(...Z.toys); for (const a of Z.agents || []) L.push({ x: a.m.position.x, z: a.m.position.z, r: 2.6, label: 'Talk to ' + AG.first(a.name), run: () => AG.meet(a) });
  add('fox', 'Talk');
  if (n === 'ember') { add('smith', 'Talk to Brannoch', RUN.smith); add('boss', SV.ember < 5 ? 'Speak to the dragon' : 'Listen to her snore', SV.ember < 5 ? RUN.dragon : () => says('', 'Snore. A curl of smoke. Snore. You tiptoe.'), 6.5); }
  if (n === 'ink') { add('quil', 'Talk to Madam Quillon', RUN.quil); if (SV.ink === 2) add('bridge', 'Mend the bridge', RUN.bridge, 3.6); if (SV.ink === 3) add('nook', 'Solve the mystery', RUN.nook, 4); if (SV.ink < 5) add('boss', 'Speak to the Blot', RUN.blot, 6.5); }
  if (LAND_ACTS[n]) LAND_ACTS[n](add, SV[n] || 0);
  if (n === 'frost') { add('giant', 'Talk', RUN.giant, 4.5); if (q === 8) add('caul', 'Brew'); if (q === 9) add('gate', 'Face it', RUN.gate, 4.5); if (q === 10) add('boss', 'Challenge', RUN.rime, 6); }
  if (n === 'cloud') { add('junip', 'Talk'); if (q === 16) add('scales', 'Use the scales', RUN.scales, 4); if (q === 17) add('boss', 'Challenge', RUN.crow, 6.5); }
  if (n === 'moon') { add('sable', 'Talk', RUN.sable, 3.8); if (q === 20) add('pool', 'Read', RUN.pool, 3.6); if (q === 21) add('truth', 'Question them', RUN.truth, 4); if (q === 22) add('song', 'Listen', RUN.song, 3.5); if (q === 23) add('boss', 'Challenge', RUN.howl, 6.5); }
  for (const f of foeObjs) if (f.wild !== undefined) L.push({ x: f.x, z: f.z, r: 3.6, label: 'Challenge', run: async () => { if (await duel({ kind: KINDS[f.wild % 3], name: 'Wandering Hushling', hp: 4 + Math.floor(q / 7), x: f.x, z: f.z, coins: 8 }, f.m)) { (Z.beaten ||= []).push(f.wild); refresh(); } } });
  let best = null, bd = 1; for (const a of L) { const e = Math.hypot(a.x - me.p.x, a.z - me.p.z) / a.r, d = e < 1 && a.pri ? e * .4 : e; if (d < bd && Math.abs(Z.top(a.x, a.z) - me.p.y) < 3) { bd = d; best = a; } } if (!best && n === 'salt' && SV.salt > 0 && SV.salt < 6 && me.air === 0) best = { x: me.p.x, z: me.p.z, label: 'Dig', run: dig }; return best;
}
let nowAct = null; async function act() { if (busy || !nowAct) return; const a = nowAct; nowAct = null; const n = npcs.find(n => n.m.position.x === a.x && n.m.position.z === a.z); if (n) { me.yaw = Math.atan2(a.x - me.p.x, a.z - me.p.z); n.face = Math.atan2(me.p.x - a.x, me.p.z - a.z); } await a.run(); }

// ---------- controls ----------
const keys = {}, joy = { x: 0, y: 0, id: null }; let look = null, wantJump = 0, holdJump = false; const touches = new Map(); let pinch = 0;
function release() { joy.x = joy.y = 0; joy.id = null; holdJump = false; for (const k in keys) keys[k] = false; const s = $('stick'); s.style.cssText = ''; s.firstElementChild.style.transform = ''; look = null; touches.clear(); }
const zone = $('stickZone'), stick = $('stick'); let base = [0, 0];
zone.addEventListener('pointerdown', e => { if (joy.id !== null || busy) return; joy.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch { } const r = zone.getBoundingClientRect(), x = clamp(e.clientX, 64, r.right), y = clamp(e.clientY, r.top + 60, r.bottom - 64); base = [x, y]; stick.style.left = x - 60 + 'px'; stick.style.bottom = r.bottom - y - 60 + 'px'; moveJoy(e); });
function moveJoy(e) { let x = (e.clientX - base[0]) / 52, y = (e.clientY - base[1]) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = -y; stick.firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
zone.addEventListener('pointermove', e => { if (e.pointerId === joy.id) moveJoy(e); });
for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.style.cssText = ''; stick.firstElementChild.style.transform = ''; } });
canvas.addEventListener('pointerdown', e => { if (busy) return; touches.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { } look = [e.clientX, e.clientY]; pinch = 0; });
canvas.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; const o = touches.get(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) { camYaw -= (e.clientX - o[0]) * .0065 * SV.lookSp; camPitch = clamp(camPitch + (e.clientY - o[1]) * .0045 * SV.lookSp, -.05, 1.15); camHold = 2; } else { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) camDist = clamp(camDist * pinch / d, 4.5, 15); pinch = d; } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { touches.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); camDist = clamp(camDist * (1 + e.deltaY * .001), 4.5, 15); }, { passive: false }); addEventListener('contextmenu', e => { if (!/TEXTAREA|INPUT/.test(e.target.tagName)) e.preventDefault(); });
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); wantJump = .14; holdJump = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => holdJump = false);
$('act').addEventListener('click', act); $('menuBtn').addEventListener('click', () => { if (!busy) journal(); });
addEventListener('keydown', e => { if (busy || !playing || /TEXTAREA|INPUT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === ' ' || k.startsWith('arrow')) e.preventDefault(); keys[k] = true; if (k === ' ' && !e.repeat) { wantJump = .14; holdJump = true; } if (e.repeat) return; if (k === 'e' || k === 'enter') { e.preventDefault(); act(); } if (k === 'j') journal(); if (k === 'f') cast(); if (k === 'q') wolfSense(); if (k === 'g') emotes(); if (k === 'r') ride(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (e.key === ' ') holdJump = false; }); addEventListener('blur', release);

// ---------- movement ----------
function floorAt(x, z, y) { let f = Z.h(x, z), pl = null; for (const p of Z.plats) if (p.top <= y + .55 && p.top > f && (!p.on || p.on()) && Math.hypot(x - p.x, z - p.z) < p.r) { f = p.top; pl = p; } return [f, pl]; }
const turn = (a, b, k) => { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return a + d * k; };
function walk(dt) {
  let ix = 0, iy = 0; if (!busy) { ix = joy.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0); iy = joy.y + ((keys.w || keys.arrowup) ? 1 : 0) - ((keys.s || keys.arrowdown) ? 1 : 0); }
  let l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; l = 1; } if (l < .12) l = ix = iy = 0;
  const fast = (SV.run !== !!keys.shift) && l > .6, S = riding ? (fast ? 15 : 11) : (6.6 + tal('swift') * .9) * (fast ? 1.65 : 1); me.fast = fast && l > 0; if (l) emote = null; const sy = Math.sin(camYaw), cy = Math.cos(camYaw), vx = (cy * ix - sy * iy) * S, vz = (-sy * ix - cy * iy) * S; me.sp += (l * S - me.sp) * Math.min(1, dt * 12);
  if (l) { me.yaw = turn(me.yaw, Math.atan2(vx, vz), Math.min(1, dt * 13)); me.p.x += vx * dt; me.p.z += vz * dt; }
  for (const s of Z.solids) { const dx = me.p.x - s.x, dz = me.p.z - s.z, d = Math.hypot(dx, dz), m = s.r + .38; if (d < m && me.p.y < s.top) { const k = d < .01 ? 1 : m / d; me.p.x = s.x + dx * k; me.p.z = s.z + dz * k; } }
  const rr = Math.hypot(me.p.x, me.p.z); if (rr > Z.R) { me.p.x *= Z.R / rr; me.p.z *= Z.R / rr; }
  if (Z.bounds) { me.p.x = clamp(me.p.x, -Z.bounds[0], Z.bounds[0]); me.p.z = clamp(me.p.z, -Z.bounds[1], Z.bounds[1]); }
  let [f, pl] = floorAt(me.p.x, me.p.z, me.p.y); const on = me.p.y <= f + .05 || (me.vy <= 0 && me.air < .02 && me.p.y - f < .45);
  wantJump -= dt; if (on) { me.p.y = f; me.vy = 0; me.air = 0; } else me.air += dt;
  if (wantJump > 0 && me.air < .13 && !busy) { me.vy = riding ? 13 : 11.2; me.air = .2; wantJump = 0; me.p.y += .06; sfx.jump(); }
  if (me.air > 0) { glide = (tal('feather') || (riding ? MT[mountOn()]?.fly : BACKS[SV.look?.back]?.fly)) && holdJump && me.vy < 0; me.vy = Z.swim ? Math.max(holdJump ? -2.2 : -9, me.vy - 15 * dt) : Math.max(glide ? -2.6 : Z.low ? -12 : -26, me.vy - (Z.low ? 11 : 26) * dt); if (Z.swim && holdJump && me.air > .3 && me.p.y < 13 && !busy) me.vy = Math.min(4.6, me.vy + 32 * dt); me.p.y += me.vy * dt;[f, pl] = floorAt(me.p.x, me.p.z, me.p.y - me.vy * dt); if (me.vy <= 0 && me.p.y <= f) { me.p.y = f; me.vy = 0; me.air = 0; } }
  if (me.air === 0) { if (pl ? pl.safe : f > -.3 && !Z.hh) me.safe.set(pl ? pl.x * .4 + me.p.x * .6 : me.p.x, me.p.y, pl ? pl.z * .4 + me.p.z * .6 : me.p.z); if (pl && pl.tile && SV.q === 7) stepTile(pl.tile); }
  const kill = Z.kill ?? Z.water?.kill; if (kill !== undefined && me.p.y < kill) { burst(me.p.x, me.p.y + 1.2, me.p.z, '#cfeaff', 40, 6); sfx.no(); me.p.copy(me.safe); me.p.y += .1; me.vy = 0; wp.copy(me.p); if (Z.kill) toast('The wind sets you down again.'); }
  if (SV.q === 7 && Z.tiles && me.p.z < -12.4 && me.air === 0 && !busy) { setTiles(); (async () => { await advance(8, 40); Z.tiles.forEach(t => { t.sunk = 0; while (t.m.children.length) t.m.remove(t.m.children[0]); }); await talk('', 'You are across. Behind you every stone freezes solid, as if the lake has decided to trust you.', ['Look for the cauldron']); })(); }
  if (winds && !busy) { Z.arches.forEach((a, i) => { if (!busy && winds && Math.abs(me.p.x - a.position.x) < 1.35 && Math.abs(me.p.z - a.position.z) < .6 && me.p.y > 3) throughArch(i); }); }
}
function stepTile(t) { if (t.sunk) return; if (isPrime(t.n)) { if (!t.lit) { t.lit = 1; tone(520 + t.r * 60, .3, .1); burst(t.p.x, .3, t.p.z, '#8ff0c8', 12, 3); } return; } t.sunk = 3; const [a, b] = factorPair(t.n); toast(`${t.n} = ${a} × ${b}, so it cracks.`, 4200); sfx.zap(); }

// ---------- running, casting, riding, gestures ----------
function setRun(v) { SV.run = v; $('run').setAttribute('aria-pressed', v); save(); }
async function cast() {
  if (busy || !playing || casting > 0 || Z.info.room) return; casting = .45; emote = null; sfx.zap(); for (const a of Z.agents) if (Math.hypot(a.m.position.x - me.p.x, a.m.position.z - me.p.z) < 9 && !a.bub) { a.copy = 'Cheer'; a.ct = 1; LIFE.bubble(a, pick(['Ooh!', 'Magic!', 'Do it again!', 'Mind my hat!', 'Aah!'])); } const o = V(me.p.x, me.p.y + 1.6 + (riding ? 1 : 0), me.p.z); let best = null, bs = 15;
  const L = [...(Z.targets || []).filter(t => !t.lit || !t.lit()), ...foeObjs.filter(f => f.wild !== undefined).map(f => ({ x: f.x, y: f.m.position.y + 1.2, z: f.z, foe: f }))];
  for (const t of L) { const d = Math.hypot(t.x - o.x, t.z - o.z); let a = Math.abs(((Math.atan2(t.x - o.x, t.z - o.z) - me.yaw) % (PI * 2) + PI * 3) % (PI * 2) - PI); const hot = t.beast && !['roam', 'home'].includes(t.beast.st), sc = d + a * 5 - (hot ? 9 : 0); if (d < 13 && Math.abs(t.y - o.y) < 5 && (a < (hot ? 1.5 : .9) || d < 2.5) && sc < bs) { bs = sc; best = t; } }
  const e = best ? V(best.x, best.y, best.z) : V(o.x + Math.sin(me.yaw) * 11, o.y - .4, o.z + Math.cos(me.yaw) * 11), c = pick(['#ff8fb0', '#ffd873', '#8ff0c8', '#9fd8ff']), orb = new T.Mesh(G.ico, new T.MeshBasicMaterial({ color: c })), z0 = Z; if (best) me.yaw = Math.atan2(e.x - o.x, e.z - o.z); orb.scale.setScalar(.42); scene.add(orb); NET.send({ k: 'cast', x: e.x, y: e.y, z: e.z });
  for (let i = 0; i <= 11; i++) { orb.position.lerpVectors(o, e, i / 11); burst(orb.position.x, orb.position.y, orb.position.z, c, 2, 1); await wait(24); } scene.remove(orb); burst(e.x, e.y, e.z, c, 16, 4); if (!best || busy || Z !== z0) return; if (best.hit) return best.hit();
  const f = best.foe; if (await duel({ kind: KINDS[f.wild % 3], name: 'Startled Hushling', hp: 3 + Math.floor(SV.q / 7), x: f.x, z: f.z, coins: 8, tip: 'Your spell caught it by surprise, so it starts one weaker.' }, f.m)) { (Z.beaten ||= []).push(f.wild); refresh(); }
}
const canRide = () => (SV.wolf && SV.q >= 18 || mountOn()) && !Z.info.room;
function ride() { if (busy || !playing) return; if (!canRide()) { if (SV.wolf) toast(Z.info.room ? 'Not indoors!' : `${SV.wolf.name} is still too small to ride. Win the second song first.`); return; } riding = !riding; emote = null; if (riding) { howling = .7; sfx.howl(); } }
function wolfSense() {
  if (busy || !playing) return; if (!SV.wolf) return toast('You need a nose better than yours. There is a wolf in this story.'); howling = .8; sfx.howl();
  const pg = items.filter(i => /pages\.push/.test(i.get)).map(i => ({ x: i.m.position.x, z: i.m.position.z, y: i.y, n: 'an old page' })), br = (Z.targets || []).filter(t => t.braz && !t.lit()).map(t => ({ ...t, n: 'cold ashes' })), ft = items.filter(i => i.feather).map(i => ({ x: i.m.position.x, z: i.m.position.z, n: 'a story feather' })), t = AG.target() || closest(pg) || closest(br) || closest(ft); if (!t) return toast(`${SV.wolf.name} sniffs, and finds nothing left to find here.`); sense = { t, left: 6, next: 0 }; toast(`${SV.wolf.name} can smell ${t.n}. Follow the sparkles.`);
}
async function emotes() { if (busy || !playing) return; const L = EMOTES.filter(e => !MOVES_[e] || SV.own.includes('mv' + e)), bag = bagged().length; const i = await talk('', 'What would you like to do?', [...L, ...(bag ? ['Open the party bag'] : []), 'Never mind']); if (i === L.length && bag) { await partyBag(); return; } if (i >= L.length) return; riding = false; emote = L[i]; if (MOVES_[emote]) return startMove(emote); emoteT = emote === 'Sit' ? 99 : 4; if (emote === 'Howl') { howling = 1.6; sfx.howl(); } if (emote === 'Dance') [392, 494, 587, 494, 659, 587, 494, 392].forEach((f, k) => tone(f, .25, .1, 'triangle', k * .24)); for (const a of Z.agents || []) if (Math.hypot(a.m.position.x - me.p.x, a.m.position.z - me.p.z) < 12) { a.copy = emote; a.ct = emote === 'Sit' ? 8 : 4 + Math.random(); LIFE.bubble(a, pick({ Wave: ['Hello there!', 'Good to see you!'], Dance: ['Oh, very good!', 'Teach me that!'], Cheer: ['Hooray!', 'What are we cheering?'], Sit: ['Resting already?', 'Good spot.'], Howl: ['Awoooo!', 'Goodness!'] }[emote])); } }
let stepN = 0;
function extras(dt) {
  const u = hero.userData, s = SV.q > 23 ? 1.25 : 1.05; if (riding) { hero.position.y += .72 * s; u.legs[0].rotation.set(-1.1, 0, -.75); u.legs[1].rotation.set(-1.1, 0, .75); u.b.rotation.x = me.sp > 2 ? .22 : 0; } else { u.legs[0].rotation.z = u.legs[1].rotation.z = 0; }
  u.b.rotation.y = u.b.rotation.z = 0; if (emote) { emoteT -= dt; const k = clock * 9; if (emote === 'Wave') { u.arms[1].rotation.x = -2.8; u.arms[1].rotation.z = Math.sin(k) * .4; } if (emote === 'Dance') { u.b.rotation.y = Math.sin(k * .7) * .6; u.b.rotation.z = Math.sin(k) * .14; u.arms[0].rotation.x = -1.5 + Math.sin(k) * 1.2; u.arms[1].rotation.x = -1.5 - Math.sin(k) * 1.2; u.b.position.y = Math.abs(Math.sin(k)) * .16; } if (emote === 'Cheer') { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.8; hero.position.y += Math.abs(Math.sin(k * .8)) * .5; } if (emote === 'Sit') { hero.position.y -= .42; u.legs[0].rotation.x = u.legs[1].rotation.x = -1.5; } if (emote === 'Howl') { u.head.rotation.x = -.6; } if (emoteT <= 0) emote = null; } poseMove(hero, emote); if (emote !== 'Howl') u.head.rotation.x *= .85; if (emote !== 'Wave') u.arms[1].rotation.z = 0;
  const want = me.fast ? 7 : 0; if (Math.abs(want - fovKick) > .2) { fovKick += (want - fovKick) * Math.min(1, dt * 5); cam.fov = (innerWidth < innerHeight ? 66 : 55) + fovKick; cam.updateProjectionMatrix(); }
  if (me.sp > 1.5 && me.air === 0) { stepN += dt * me.sp; if (stepN > (me.fast ? 3.4 : 2.5)) { stepN = 0; tone(Z.info.snow ? 420 : 130, .07, me.fast ? .05 : .03, Z.info.snow ? 'sawtooth' : 'sine', 0, 80); if (me.fast) burst(me.p.x, me.p.y + .15, me.p.z, Z.info.snow ? '#ffffff' : '#e8d8b0', 4, 1.6); } }
  if (sense) { sense.left -= dt; sense.next -= dt; if (sense.next < 0) { sense.next = .09; const k = (6 - sense.left) * 1.1 % 1, w = WAYF.way(sense.t), d = Math.hypot(w.x - me.p.x, w.z - me.p.z), r = Math.min(1, 16 / Math.max(d, 1)) * k, x = me.p.x + (w.x - me.p.x) * r, z = me.p.z + (w.z - me.p.z) * r, y = Z.top(x, z); burst(x, (y < -50 ? me.p.y : y) + .8, z, '#ffd873', 5, 1.2); } if (sense.left < 0) sense = null; }
  $('ride').hidden = !canRide(); $('cast').hidden = !!Z.info.room; $('ride').setAttribute('aria-pressed', riding);
}
let windN = null, chirp = 3;
function ambience(dt) {
  if (!AC || AC.state !== 'running') return; if (!windN) { const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 3; } const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; s.connect(f).connect(g).connect(AC.destination); s.start(); windN = { g, f }; }
  const v = SV.mute ? 0 : (Z.info.room ? .015 : { hollow: .04, frost: .1, cloud: .12, moon: .035, salt: .11, ember: .07, ink: .05 }[Z.id] || .05) * (1 + Math.sin(clock * .5) * .4) * (me.fast ? 1.5 : 1); windN.g.gain.setTargetAtTime(v, AC.currentTime, .4); windN.f.frequency.value = 380 + Math.sin(clock * .3) * 160 + (me.fast ? 250 : 0);
  chirp -= dt; if (chirp < 0) { chirp = 2 + Math.random() * 5; const n = Z.night || 0; if (Z.id === 'moon' || n > .5) { Math.random() < .4 ? (tone(420, .3, .03, 'sine', 0, 380), tone(400, .5, .03, 'sine', .4, 340)) : [0, .09, .18].forEach(t => tone(2600, .05, .012, 'sine', t)); } else if (Z.id === 'hollow' || Z.id === 'cloud') { const f = 1800 + Math.random() * 900;[0, .13, .26].forEach((t, i) => tone(f + i * 160, .1, .022, 'sine', t, f + 500)); } else if (Z.id === 'inn' || Z.id === 'bakery') tone(90, .04, .06, 'square'); }
}
$('run').addEventListener('click', () => setRun(!SV.run)); $('cast').addEventListener('click', cast); $('wolfBtn').addEventListener('click', wolfSense); $('ride').addEventListener('click', ride); $('emote').addEventListener('click', emotes);

// ---------- loop ----------
const cpos = V(0, 14, 44), cat = V(0, 6, 0); let last = 0, clock = 0, slow = 0, frames = 0;
marker = grp(0, 0, 0, merge([P('rock', '#ff6f91', 0, 0, 0, .55, .85, .55)], glowMat, false), new T.Mesh(new T.CylinderGeometry(.55, .55, 60, 14, 1, true), new T.MeshBasicMaterial({ color: '#ffd0dc', transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide, fog: false }))); marker.children[1].position.y = 29; scene.add(marker); marker.visible = false;
let camNow = 8.5;
function camClear(cp) { // pull the camera in when a tree or wall is in the way
  const full = Z.bounds ? Math.min(camDist, 7.2) : camDist + (riding ? 2 : 0), y0 = me.p.y + (riding ? 2.4 : 1.7), sx = Math.sin(camYaw) * cp, sy = Math.sin(camPitch), sz = Math.cos(camYaw) * cp; let d = full;
  if (!Z.bounds) for (let k = 1.6; k < full + .5; k += .4) { const x = me.p.x + sx * k, y = y0 + sy * k, z = me.p.z + sz * k; if (Z.solids.some(s => s.r > .5 && y < s.top && Math.hypot(s.x - x, s.z - z) < s.r + .45) || Z.occ.some(o => Math.abs(o[0] - x) < 3 && Math.hypot(o[0] - x, o[1] - y, o[2] - z) < o[3] + .35)) { d = Math.max(2.4, k - .5); break; } }
  camNow += (d - camNow) * (d < camNow ? .3 : .06); return camNow;
}
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000, dt = Math.min(.045, raw); last = ms; clock += dt; if (!Z || !hero) return;
  if (playing && raw < .5 && ++frames > 90 && dpr > 1) { slow += raw > .03 ? 1 : -1; slow = Math.max(0, slow); if (slow > 60) { dpr = Math.max(1, dpr - .35); rd.setPixelRatio(dpr); resize(); slow = 0; } }
  for (const f of Z.tick) f(clock, dt); if (playing) walk(dt); casting -= dt; howling -= dt;
  hero.visible = playing; hero.position.copy(me.p); hero.rotation.y = me.yaw; animHero(hero, dt, riding ? 0 : me.sp, !riding && me.air > .06, casting > 0); extras(dt);
  const [ff] = floorAt(me.p.x, me.p.z, me.p.y); blob.visible = playing && ff > -50 && me.air > .05; blob.position.set(me.p.x, ff + .04, me.p.z);
  if (wolf && riding) { wolf.visible = true; wp.copy(me.p); wolf.position.copy(me.p); wolf.rotation.y = me.yaw; animWolf(wolf, dt, me.sp, false); } else if (wolf) { wolf.visible = playing; const hx = me.p.x + Math.cos(camYaw) * 1.7, hz = me.p.z - Math.sin(camYaw) * 1.7, dx = hx - wp.x, dz = hz - wp.z, d = Math.hypot(dx, dz); let sp = 0; if (!view && d > .9) { sp = Math.min(13, (d - .6) * 5); wp.x += dx / d * sp * dt; wp.z += dz / d * sp * dt; } if (d > 16) wp.set(me.p.x - Math.sin(me.yaw) * 2, me.p.y, me.p.z - Math.cos(me.yaw) * 2); const wf = Math.max(Z.h(wp.x, wp.z), ...Z.plats.filter(p => (!p.on || p.on()) && Math.hypot(p.x - wp.x, p.z - wp.z) < p.r && p.top < me.p.y + 2).map(p => p.top)), hop = wf < me.p.y - 2.5 ? me.p.y - Math.min(.4, d * .05) : wf; wp.y += (hop - wp.y) * Math.min(1, dt * 11); wolf.position.copy(wp); wolf.rotation.y = turn(wolf.rotation.y, sp > .4 ? Math.atan2(dx, dz) : me.yaw, Math.min(1, dt * 9)); animWolf(wolf, dt, sp, howling > 0); }
  for (const n of npcs) { const d = Math.hypot(n.m.position.x - me.p.x, n.m.position.z - me.p.z); if (!view) AG.npc(n, dt, d); if (n.k === '' && playing) { n.m.rotation.y = turn(n.m.rotation.y, Math.atan2(me.p.x - n.m.position.x, me.p.z - n.m.position.z), .1); } else if (d < 9 && playing) n.m.rotation.y = turn(n.m.rotation.y, Math.atan2(me.p.x - n.m.position.x, me.p.z - n.m.position.z), Math.min(1, dt * 4)); n.wolf ? animWolf(n.m, dt, 0) : animHero(n.m, dt, n.sp || 0, false, n.g > 0); }
  for (const f of foeObjs) { animFoe(f.m, dt); if (!view && playing) f.m.rotation.y = turn(f.m.rotation.y, Math.atan2(me.p.x - f.m.position.x, me.p.z - f.m.position.z), Math.min(1, dt * 3)); }
  for (let i = items.length - 1; i >= 0; i--) { const t = items[i]; t.m.rotation.y += dt * 1.6; t.m.position.y = t.y + Math.sin(clock * 2 + i) * .13; if (playing && !busy && Math.hypot(t.m.position.x - me.p.x, t.m.position.z - me.p.z) < 1.35 && Math.abs(t.y - .9 - me.p.y) < 2) { items.splice(i, 1); Z.g.remove(t.m); burst(t.m.position.x, t.y, t.m.position.z, '#fff0b0', 14); sfx.get(); t.get(); } }
  if (Z.tiles) for (const t of Z.tiles) { const show = SV.q >= 7; t.m.visible = show; t.p.on = () => SV.q >= 7 && !t.sunk; if (t.sunk) t.sunk = Math.max(0, t.sunk - dt); const y = t.sunk ? -1.9 : 0; t.m.position.y += (y - t.m.position.y) * Math.min(1, dt * 7); }
  if (winds) $('banner').hidden = !!busy || me.p.z > -43;
  for (let i = 0; i < PN; i++) if (pv[i].t > 0) { const p = pv[i]; p.t -= dt; p.v.y -= 5 * dt; pp[i * 3] += p.v.x * dt; pp[i * 3 + 1] = p.t <= 0 ? -999 : pp[i * 3 + 1] + p.v.y * dt; pp[i * 3 + 2] += p.v.z * dt; } pg.attributes.position.needsUpdate = true;
  // camera
  if (!playing && !view) { const a = Math.sin(clock * .07) * .35 + .1; cpos.set(Math.sin(a) * 37, 7.5, Math.cos(a) * 37); cat.set(0, 9.5, 0); cam.position.copy(cpos); cam.lookAt(cat); }
  else if (view) { const k = Math.min(1, dt * (view.fast ? 7 : 4)); cam.position.lerp(view.pos, k); cat.lerp(view.at, k); cam.lookAt(cat); }
  else { camHold -= dt; if (me.sp > 2 && camHold < 0) { const t = me.yaw + PI; let d = Math.abs(((t - camYaw) % (PI * 2) + PI * 3) % (PI * 2) - PI); if (d < 2.3) camYaw = turn(camYaw, t, Math.min(1, dt * 1.1)); } const cp = Math.cos(camPitch), cd = camClear(cp), to = V(me.p.x, me.p.y + (riding ? 2.4 : 1.7), me.p.z); let want = V(to.x + Math.sin(camYaw) * cp * cd, to.y + Math.sin(camPitch) * cd, to.z + Math.cos(camYaw) * cp * cd); if (Z.id === 'hollow') { const r = Math.hypot(want.x, want.z); if (r < 7) { want.x *= 7 / r; want.z *= 7 / r; } } want.y = Math.max(want.y, Z.h(want.x, want.z) + .7); const k = Math.min(1, dt * 11); cam.position.lerp(want, k); cat.lerp(to, Math.min(1, dt * 15)); cam.lookAt(cat); }
  const mc = playing ? me.p : V(0, 0, 20); sun.position.set(mc.x + 16, mc.y + 38, mc.z + 20); sun.target.position.copy(mc); Z.sky.position.copy(cam.position); Z.motes.position.set(cam.position.x, playing ? me.p.y - 2 : 0, cam.position.z);
  const mp = Z.motes.geometry.attributes.position; for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + (Z.info.snow ? -1.7 : .25) * dt; if (y < 0) y = 16; if (y > 16) y = 0; mp.setXYZ(i, mp.getX(i) + Math.sin(clock + i) * dt * .4, y, mp.getZ(i)); } mp.needsUpdate = true;
  // safety net: never leave the controls locked with nothing on the screen
  if (busy < 0) busy = 0; stuckT = playing && busy && $('panel').hidden && $('say').hidden && !$('help') && !$('fade').classList.contains('on') ? stuckT + dt : 0; if (stuckT > 10) { busy = 0; stuckT = 0; $('hud').hidden = false; }
  LIFE.update(dt, clock); NET.tick(dt); ambience(dt); if (playing) discover();
  // guide and action button
  if (playing) { const g = goal(), at = g && g.at; marker.visible = !!at && !view && !(winds && me.p.z < -43); if (at) { const y = Z.top(at.x, at.z), gy = y < -50 ? me.p.y : y; const dist = Math.hypot(at.x - me.p.x, at.z - me.p.z); marker.position.set(at.x, gy + (dist < 5 ? 4.4 : 3.9) + Math.sin(clock * 3) * .15, at.z); marker.children[1].visible = dist > 7; const w = wayTo(at), a = Math.atan2(w.x - me.p.x, w.z - me.p.z); $('arrow').style.transform = `rotate(${(camYaw + PI - a) * 180 / PI}deg)`; }
    nowAct = busy ? null : actions(); const b = $('act'); b.hidden = !nowAct; if (nowAct && b.textContent !== nowAct.label) b.textContent = nowAct.label; }
  if (AC && !SV.mute && clock > noteAt && AC.state === 'running') { noteAt = clock + pick([.42, .42, .84, 1.26]); const s = Z.info.scale, f = 220 * 2 ** ((pick(s) + 12 * R(0, 1)) / 12); tone(f, 1.8, .022, 'sine'); if (Math.random() < .25) tone(f / 2, 2.8, .025, 'triangle'); }
  rd.render(scene, cam);
}

// ---------- start ----------
async function begin(isNew) { if (playing || $('title').hidden) return; $('title').hidden = true; if (isNew) { if (hasSave && (SV.q > 2 || SV.lvl > 1)) keepCopy('-old'); SV = fresh(); SV.look = { ...DEFAULT_LOOK }; await book(STORY.prologue); } playing = true; enter(SV.zone); rebuild(); cam.position.set(me.p.x, me.p.y + 3, me.p.z + 9); $('hud').hidden = false; hud(); setRun(!!SV.run); if (!isNew) keepCopy('-bak'); if (isNew) { me.yaw = 0; await wardrobe(true); me.yaw = PI; camYaw = 0; await pickLevels(true); toast('Drag on the left to move. Drag on the right to look around.', 5000); } else if (!SV.diff) await pickLevels(); save(); }
function titleScreen() { $('load').textContent = 'A blank last page, a wolf in a cage, and three missing songs.'; const b = $('titleBtns'); b.innerHTML = hasSave ? '<button class="btn go" data-c>Continue</button><button class="btn" data-n>New story</button>' : '<button class="btn go" data-n>Open the book</button>'; const c = b.querySelector('[data-c]'), n = b.querySelector('[data-n]'); if (c) c.onclick = () => begin(false); n.onclick = () => { if (hasSave && !n.dataset.sure) { n.dataset.sure = 1; n.textContent = 'Erase the old story and begin again?'; return; } begin(true); }; }
function start() { if (!ZINFO[SV.zone]) SV.zone = 'hollow'; const saved = { z: SV.zone, q: SV.q }; Z = null; resize(); const s = SV; if (!hasSave) { enter('hollow'); } else { enter('hollow'); s.zone = saved.z; s.q = saved.q; save(); } rebuild(); titleScreen(); requestAnimationFrame(frame); document.fonts?.ready.then(() => { if (Z && !playing) refresh(); }); }

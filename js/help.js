// A way through every puzzle. After two misses, a "Show me how" button appears and gives the worked answer,
// which she then puts in herself. The puzzles made of ordinary questions have their own button already.
const ODD = {
  parts: ['Ember-root', 'Frostberry', 'Honey'],
  sum: l => l.map(v => String(v).replace('-', '−')).join(' + ').replace(/\+ −/g, '− '),
  // the next thing to do on the scales, found by trying every move in turn
  scale(s) {
    const mv = ([a, b, c, d]) => [a > 0 && c > 0 && ['Take one stone from each side', [a - 1, b, c - 1, d]], b > 0 && d > 0 && ['Take 1 ounce from each side', [a, b - 1, c, d - 1]], [a, b, c, d].every(x => x % 2 === 0) && ['Halve both sides', [a / 2, b / 2, c / 2, d / 2]], [a, b, c, d].every(x => x % 3 === 0) && ['Divide both sides by three', [a / 3, b / 3, c / 3, d / 3]]].filter(Boolean);
    const done = ([a, b, c, d]) => a + c === 1 && (a ? b : d) === 0, seen = new Set([s.join()]), line = [[s, null]];
    while (line.length) { const [x, first] = line.shift(); if (done(x)) return first; for (const [t, y] of mv(x)) { const k = y.join(); if (y.some(v => v) && !seen.has(k)) { seen.add(k); line.push([y, first || t]); } } } return null;
  },
  // [which panel, the puzzle it is showing, the worked answer]
  list: [
    [p => /^The thorn lock/.test(p.t), () => PZ.lock, o => `The dials are <b>${o.c.join(', ')}</b>. Read each clue again, and check that it is true.`],
    [p => /^Potion \d/.test(p.t), p => PZ.mix[p.n - 1], o => `${o.a.map((v, i) => `${ODD.parts[i]}: <b>${v}</b>`).join('. ')}. That makes ${o.a.reduce((a, b) => a + b, 0)} ladles altogether.`],
    [p => /^Scales \d/.test(p.t), p => p.el.querySelector('svg')?.getAttribute('aria-label').match(/\d+/g).join(), id => { const t = ODD.scale(id.split(',').map(Number)); return t ? `Try this next: <b>${t}</b>.` : 'This way does not lead anywhere. Tap <b>Undo</b>, and try something else.'; }, 1],
    [p => /^Mirror \d/.test(p.t), () => PZ.mir, o => `Turn the dial to <b>${o.a}°</b>. ${o.why}`],
    [p => /^The mould/.test(p.t), () => PZ.mould, o => `These pieces fit: <b>${o.l.map(v => frac(v, o.U)).join(' + ')}</b>.`],
    [p => /^The broken sentence/.test(p.t), () => PZ.sent, o => `It should say: <b>${esc(o)}</b>`],
    [p => /^The cog train/.test(p.t), () => PZ.cog, o => `The answer is <b>${o.a}</b>. ${o.why}`],
    [p => !!p.el.querySelector('.wall'), () => PZ.wall, o => `Here is the finished wall, from the top down:<br>${o.v.map(r => `<b>${r.map(v => String(v).replace('-', '−')).join(' &nbsp; ')}</b>`).join('<br>')}<br>Each block is the two below it added together.`],
    [p => /^The flight plan/.test(p.t), () => PZ.flight, o => `Choose <b>${o.ans.map(boost).join('</b>, then <b>')}</b>. Across: ${ODD.sum(o.ans.map(b => b[0]))} = ${o.x}. Up: ${ODD.sum(o.ans.map(b => b[1]))} = ${o.y}.`],
    [p => /^The great recipe/.test(p.t), () => PZ.recipe, o => `You need ${o.st.map((s, i) => `<b>${o.want[i]}</b> ${s}`).join(', ')}. ${o.am[0]} ÷ ${o.a} × ${o.b} = ${o.want[0]}, and the others work in the same way.`],
    [p => /^Rook asks/.test(p.t), () => PZ.riddle, o => `The answer is <b>${esc(o[1][0])}</b>. Read the riddle again, and see how it fits.`],
    [p => /^Message \d/.test(p.t), p => PZ.code[p.n - 1], o => `It says: <b>${esc(o)}</b>`],
  ],
  now: null, miss: new Map,
  look(el) { const t = el.querySelector('h2')?.textContent || '', p = { el, t, n: +(t.match(/\d+/) || [0])[0] }, i = ODD.list.findIndex(a => a[0](p)); ODD.now = null; if (i < 0) return; const id = ODD.list[i][1](p); if (id === undefined || id === null) return; let m = ODD.miss.get(i); if (!m || (m.id !== id && !ODD.list[i][3])) ODD.miss.set(i, m = { n: 0 }); m.id = id; ODD.now = { i, m, el }; ODD.offer(); },
  offer() {
    const { i, m, el } = ODD.now, rows = el.querySelectorAll('.row'), row = rows[rows.length - 1]; if (m.n < 2 || !row || el.querySelector('[data-help]')) return;
    const b = document.createElement('button'); b.className = 'txt'; b.dataset.help = 1; b.textContent = 'Stuck? Show me how'; row.before(b);
    b.onclick = () => { const w = document.createElement('div'); w.className = 'why'; w.dataset.help = 1; w.setAttribute('aria-live', 'polite'); w.innerHTML = ODD.list[i][2](m.id); b.replaceWith(w); w.scrollIntoView({ block: 'nearest' }); };
  },
  falls: 0,
};
{ const p1 = panel; panel = (html, cls) => { const p = p1(html, cls); ODD.look(p); return p; }; }
{ const n1 = sfx.no; sfx.no = () => { n1(); const o = ODD.now; if (!o) return; o.m.n++; if (!$('panel').hidden) setTimeout(() => ODD.now === o && !$('panel').hidden && ODD.offer(), 0); else ODD.now = null; }; }
// the frozen lake: after a few cracks, the stones that will hold begin to sparkle
{ const s1 = stepTile; stepTile = t => { const was = t.sunk; s1(t); if (was || !t.sunk) return; ODD.falls++; const at = D('maths') < 2 ? 3 : 6; if (ODD.falls === at) setTimeout(() => toast('The ice is sorry for you. Watch for the stones that sparkle: those are the prime ones.', 6000), 2600); }; }
{ const e1 = enter; enter = (...a) => { const r = e1(...a); ODD.now = null; ODD.falls = 0; if (Z.tiles) { let t0 = 0; Z.tick.push(t => { if (SV.q !== 7 || ODD.falls < (D('maths') < 2 ? 3 : 6) || t - t0 < 1.1) return; t0 = t; for (const q of Z.tiles) if (!q.sunk && isPrime(q.n) && Math.hypot(q.p.x - me.p.x, q.p.z - me.p.z) < 8) burst(q.p.x, .35, q.p.z, '#8ff0c8', 6, 2.4); }); } return r; }; }

// What each player finds easy and hard, topic by topic. Something missed comes back a few questions later, and again the next day.
// Something known comes back after longer and longer gaps. None of it ever stands between a player and the story.
const dayNo = (t = Date.now()) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);
const GAPS_ = [1, 2, 5, 12, 30, 60], GROWN = [['Seed', 0], ['Seed', 0], ['Sprout', 1], ['Sapling', 2], ['Tree', 3], ['Tree', 3]];
const MEM = {
  soon: [], n: 0, last: '',
  // older saves have only a tally of right answers, so begin from that
  all() { if (!SV.mem || typeof SV.mem !== 'object' || Array.isArray(SV.mem)) { SV.mem = {}; let i = 0; for (const [t, l] of Object.entries(SV.log || {})) if (LESSONS[t] && Array.isArray(l) && l[1] > 0) { const weak = l[0] / l[1] < .7; SV.mem[t] = { b: weak ? 0 : 1, d: dayNo() + (weak ? 0 : 1 + i++ % 6), l: 0, s: 0 }; } } return SV.mem; },
  // how far above or below the usual level this topic should be. Changing the level by hand starts it afresh
  off(t) { const M = MEM.all(), k = LESSONS[t]?.[0]; if (!k) return 0; const A = SV.memAt ||= {}; if (A[k] !== LV(k)) { if (A[k] !== undefined) for (const x in M) if (LESSONS[x]?.[0] === k) M[x].l = M[x].s = 0; A[k] = LV(k); } return clamp(M[t]?.l | 0, -2, 1); },
  note(q, v) {
    const t = q.topic; if (!LESSONS[t]) return; MEM.n++; MEM.last = t; MEM.off(t); const M = MEM.all(), now = dayNo(), isNew = !M[t], m = M[t] ||= { b: 0, d: now, l: 0, s: 0 }, clean = v.ok && !v.tried && !v.usedHint, was = MEM.soon.length; MEM.soon = MEM.soon.filter(x => x.t !== t);
    if (clean) { if (isNew || m.d <= now) { m.b = Math.min(5, m.b + 1); m.d = now + GAPS_[m.b]; } m.s = Math.max(1, m.s + 1); if (m.s >= 3) { m.l = Math.min(1, m.l + 1); m.s = 0; } if (was > MEM.soon.length && m.b < 2) m.d = now + 1; }
    else if (v.ok) { m.b = Math.max(0, m.b - 1); m.d = now + 1; m.s = 0; }
    else { m.b = Math.max(0, m.b - 2); m.d = now + 1; m.s = Math.min(-1, m.s - 1); if (m.s <= -2) { m.l = Math.max(-2, m.l - 1); m.s = 0; } MEM.soon.push({ t, at: MEM.n + 3 }); }
    if (clean && q.back) { SV.coins += 2; setTimeout(() => toast(pick(['You remembered! 2 petals for you.', 'It stuck! 2 petals for you.', 'That one is growing nicely. 2 petals for you.'])), 300); }
    save();
  },
  ready: kind => { const M = MEM.all(), now = dayNo(); return Object.keys(M).filter(t => LESSONS[t] && youngOn(t) && (!kind || LESSONS[t][0] === kind) && M[t].d <= now).sort((a, b) => M[a].b - M[b].b || M[a].d - M[b].d); },
  pick(kind) { const s = MEM.soon.find(x => x.at <= MEM.n && x.t !== MEM.last && LESSONS[x.t][0] === kind && youngOn(x.t)); if (s) return s.t; if (Math.random() < .5) return ''; return pick(MEM.ready(kind).filter(t => t !== MEM.last).slice(0, 4)) || ''; },
  async mix() { const L = MEM.ready().slice(0, 6); if (!L.length) return; let n = 0; await withPanel(async () => { for (let i = 0; i < L.length; i++) { const p = panel(`<div class="top"><h2>Looking after what you know</h2><b>${i + 1} of ${L.length}</b></div><div></div><div class="row"><button class="btn" data-out>Back to the journal</button></div>`, 'wide'), q = PZ.q = topicQ(L[i]); q.back = 1; const r = await Promise.race([ask(p.children[1], q, {}), new Promise(z => p.querySelector('[data-out]').onclick = () => z(null))]); PLAY.now = null; if (!r) return; adapt(q.kind || LESSONS[L[i]][0], r.ok && !r.tried); if (r.ok) n++; } const p = panel(`<h2>All looked after</h2><p class="q">${n === L.length ? 'You remembered every one.' : `You remembered ${n} of ${L.length}. The others will come round again soon.`}</p><div class="row"><button class="btn go">Good</button></div>`); await click(p, 'button'); }); $('hud').hidden = true; },
  tab() {
    const M = MEM.all(), T_ = Object.keys(M).filter(t => LESSONS[t]), R_ = MEM.ready(), now = dayNo(); if (!T_.length) return '<p class="q">You have not answered any questions yet. Everything you learn will grow here. This is what you might meet.</p>';
    const when = t => { const d = M[t].d - now; return d <= 0 ? 'Ready now' : d === 1 ? 'Back tomorrow' : `Back in ${d} days`; };
    return `<p class="dim">Everything you know starts as a seed. Each time you remember it after a rest, it grows. Something tricky comes back sooner, so that you get another go.</p>${R_.length ? `<div class="item"><div><h3>Ready for another look</h3><p>${R_.slice(0, 6).map(esc).join(', ')}</p></div><button class="btn go" data-a="mix">Look after them</button></div>` : '<div class="item"><p>Everything is resting. Nothing needs another look today.</p></div>'}<div class="list two">${T_.sort((a, b) => M[b].b - M[a].b || (a < b ? -1 : 1)).map(t => { const [w, g] = GROWN[clamp(M[t].b | 0, 0, 5)]; return `<div class="item grow">${MEM.art(g)}<div><h3>${esc(t)}</h3><p>${w}. ${when(t)}</p></div></div>`; }).join('')}</div>`;
  },
  art: g => `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M4 41q20-7 40 0v5H4z" fill="#7a4e34"/>${[`<ellipse cx="24" cy="37" rx="5" ry="3.6" fill="#e8c890"/>`, `<path d="M24 39V28" stroke="#6abf62" stroke-width="3"/><path d="M24 30q-9 0-9-8 9 0 9 8M24 28q9 0 9-8-9 0-9 8" fill="#8fe07a"/>`, `<path d="M24 40V20" stroke="#8a5a33" stroke-width="3.4"/><circle cx="24" cy="17" r="9" fill="#6abf62"/><circle cx="18" cy="24" r="5" fill="#8fe07a"/>`, `<path d="M24 41V22" stroke="#8a5a33" stroke-width="6"/><circle cx="24" cy="14" r="12" fill="#4f9a4a"/><circle cx="13" cy="21" r="8" fill="#6abf62"/><circle cx="35" cy="21" r="8" fill="#5fae5a"/><circle cx="18" cy="12" r="2.4" fill="#ffd873"/><circle cx="30" cy="17" r="2.4" fill="#ff8fb0"/><circle cx="12" cy="22" r="2.2" fill="#ffd873"/>`][g]}</svg>`,
};
{ const n1 = nextQ; nextQ = (kind, tier) => { const t = MEM.pick(kind); if (!t) return n1(kind, tier); const q = topicQ(t, clamp(tier + (SV.rate[kind] ?? 1) + D(kind) - 2, 0, 5)); q.back = 1; return q; }; }
{ const a1 = ask; ask = (box, q, o) => a1(box, q, o).then(v => { if (!v.swap && !o?.nolog) MEM.note(q, v); return v; }); }
{ const b1 = begin; begin = (...a) => { MEM.soon = []; MEM.last = ''; return b1(...a); }; }

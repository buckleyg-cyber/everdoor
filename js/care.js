// Looking after players: reading aloud, bringing back an older story, and recovering if the graphics are lost.
const HEAR = {
  can: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window, from: null,
  part: (_, w, n, d) => { const N = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth', 12: 'twelfth', 15: 'fifteenth', 20: 'twentieth', 24: 'twenty-fourth', 30: 'thirtieth' }[d]; if (!N) return `${w ? w + ' and ' : ''}${n} over ${d}`; return `${w ? w + ' and ' : ''}${+n === 1 ? w ? 'a' : 'one' : n} ${+n === 1 ? N : N === 'half' ? 'halves' : N + 's'}`; },
  tidy: s => s.replace(/(?:\b(\d+) )?\b(\d+)\/(\d+)\b(?!\/)/g, HEAR.part).replace(/_{2,}|…{2,}/g, ' blank ').replace(/(\d)\s*[−-]\s*(?=\d)/g, '$1 minus ').replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/²/g, ' squared').replace(/³/g, ' cubed').replace(/°/g, ' degrees').replace(/(\d)\s*:\s*(?=\d)/g, '$1 to ').replace(/=/g, ' equals ').replace(/♥/g, '').replace(/\s+/g, ' ').trim(),
  text(b) { const box = b.closest('#say') || b.parentElement; const l = box.id === 'say' ? [...box.querySelectorAll('h3,p')] : [...box.querySelectorAll('.q,.howto,.opts .btn,.why,.steps li,.spell .tray .btn,.spell .pair .btn,.stones span')]; return HEAR.tidy(l.map(e => e.innerText.trim().replace(/([^.?!,:;])$/, '$1.')).join(' ')); },
  stop() { if (HEAR.can && HEAR.from) { HEAR.from = null; speechSynthesis.cancel(); } },
  go(b, words) {
    if (HEAR.from === b) return HEAR.stop(); speechSynthesis.cancel(); HEAR.from = b; const u = new SpeechSynthesisUtterance(words ? HEAR.tidy(words) : HEAR.text(b)), v = speechSynthesis.getVoices();
    u.lang = 'en-GB'; const g = v.find(x => x.lang.replace('_', '-') === 'en-GB' && x.localService) || v.find(x => /^en/.test(x.lang)); if (g) u.voice = g; u.rate = .92; u.onend = () => { if (HEAR.from === b) HEAR.from = null; }; speechSynthesis.speak(u);
  },
  btn: () => HEAR.can ? '<button class="hear" data-hear aria-label="Read this aloud"><svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm12.500-.5v7a4 4 0 0 0 0-7zM15.500 3.200v2.100a7 7 0 0 1 0 13.400v2.100a9 9 0 0 0 0-17.600z"/></svg></button>' : ''
};
// any other tap moves the story on, so the voice stops
document.addEventListener('click', e => { const b = e.target.closest?.('[data-hear]'); if (b) { e.stopPropagation(); HEAR.go(b, b.words?.()); } else if (e.target.closest?.('button')) HEAR.stop(); }, true);
addEventListener('pagehide', () => HEAR.stop());

{ const t0 = titleScreen; titleScreen = () => {
  t0(); const o = readSave(KEY + '-old'); if (!o) return; const b = document.createElement('button'); b.className = 'btn'; b.dataset.o = 1; b.textContent = `Open the older story (${String(o.name || 'Explorer').slice(0, 14)}, level ${+o.lvl || 1})`;
  b.onclick = () => { if (playing) return; if (hasSave) keepCopy('-old'); else try { localStorage.removeItem(KEY + '-old'); } catch { } SV = { ...fresh(), ...soundSave(o) }; hasSave = true; save(); begin(false); }; $('titleBtns').append(b); }; }

// iPads can take the graphics away from a page that has been in the background
let glLost = 0;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing) save(); clearTimeout(glLost); glLost = setTimeout(() => document.hidden ? document.addEventListener('visibilitychange', () => location.reload(), { once: true }) : location.reload(), 4000); });
canvas.addEventListener('webglcontextrestored', () => { clearTimeout(glLost); if (Z) toast('Welcome back'); });

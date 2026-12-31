// Keeping the story safe. Safari may clear what a website has saved if nobody visits it for about a week, but it leaves
// a game on the Home Screen alone. A Home Screen copy starts with an empty book, so the title page also accepts a save code.
const KEEP = {
  app: () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  pad: () => /iPad|iPhone|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1,
  code: () => btoa(unescape(encodeURIComponent(JSON.stringify(SV)))),
  read(t) { try { const s = JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s+/g, ''))))); return s && s.v === 1 && ZINFO[s.zone] && typeof s.q === 'number' ? s : null; } catch { return null; } },
  sheet(html) { const b = $('titleBtns'); b.innerHTML = `<div class="keep">${html}</div>`; b.querySelector('[data-back]').onclick = () => titleScreen(); return b; },
  enter() {
    const b = KEEP.sheet('<label for="keepIn">Paste the save code here</label><textarea id="keepIn" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea><p id="keepMsg" role="status">On the other copy of the game, open Journal, then Settings, then Copy code.</p><div class="row"><button class="btn" data-back>Go back</button><button class="btn go" data-ok>Open this story</button></div>');
    b.querySelector('[data-ok]').onclick = () => { const s = KEEP.read($('keepIn').value); if (!s) { $('keepMsg').textContent = 'That code does not look right. Copy all of it, from the first letter to the last.'; return; } SV = { ...fresh(), ...soundSave(s) }; hasSave = true; save(); begin(false); };
  },
  safe() {
    const b = KEEP.sheet('<h3>For a grown-up</h3><ol><li>Tap <b>Copy code</b> below.</li><li>In Safari, tap Share, and then <b>Add to Home Screen</b>.</li><li>Open the game from its new picture, and tap <b>I have a save code</b>. Paste the code in.</li></ol><p id="keepMsg" role="status">Safari can clear saved games that nobody has opened for about a week. The Home Screen copy is not affected.</p><textarea id="keepOut" readonly aria-label="Save code"></textarea><div class="row"><button class="btn" data-back>Go back</button><button class="btn go" data-ok>Copy code</button></div>');
    $('keepOut').value = KEEP.code(); b.querySelector('[data-ok]').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText($('keepOut').value); ok = true; } catch { $('keepOut').select(); try { ok = document.execCommand('copy'); } catch { } } $('keepMsg').textContent = ok ? 'Copied. Now add the game to the Home Screen.' : 'Press and hold the code, and choose Select All, then Copy.'; };
  },
};
{ const t0 = titleScreen; titleScreen = () => {
  t0(); const add = (t, f) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = f; $('titleBtns').append(b); };
  if (!hasSave) add('I have a save code', KEEP.enter); else if (KEEP.pad() && !KEEP.app()) add('Keep this story safe', KEEP.safe);
}; }
try { navigator.storage?.persist?.().catch(() => 0); } catch { }

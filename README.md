# The Everdoor

A storybook adventure for strong readers of about 11, with hands-on puzzles in maths, English, science, geography, history, coding, music and languages. Play alone, or with family on several devices at once. It runs in a browser, on a tablet or a computer.

## Playing together

1. On one device, open Journal, Together and choose **Make a code**.
2. On each of the others, open Journal, Together, type the same code and choose **Join**. This only has to be done once.

Up to eight devices can share a code. Everybody keeps their own story, level and petals. Players talk in ready-made phrases, and can write their own clues for treasure hunts. Only people with the code can join. Do not put a family code in this repository.

## How it works

- Plain HTML, CSS and JavaScript, with nothing to build. GitHub Pages serves the files as they are.
- Progress is saved in the browser on each device. To move it, use Journal, Settings, Copy code.
- Devices link directly to each other with WebRTC. The free public PeerJS service introduces them to each other, and may relay the link if a direct one is not possible.
- `vendor/` holds [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both under the MIT licence.

## The lands

The story moves through the Hollow, Frostfen, Cloudreach and the Moonwood. Nine more doors are open from the start: Saltmere, Emberpeak, Inkwell, Tickwick, Fernwild, Shellhaven, Sunspire, Marigold Moon and Sugarfold, each with a story of its own. Sixteen Wayfarer tales travel between them.

`js/body.js` builds people, animal villagers and wolves: one jointed mesh each. Poses elsewhere turn the hips, shoulders and head, and `settle()` works out knees and elbows. `js/land.js` draws the surfaces of the world (grass, wood grain, roof tiles, leaves, water, clouds). Every picture is drawn in code when the page opens, so there is nothing extra to download. `js/hide.js` does the same for creatures: their shapes are lists of balls and tubes, which it melts into one skin and covers with fur, scales or wool. Wrap a model in `alive('fur', () => ...)` to use it. Settings has a Graphics choice for each device. If a device is slow, the game lowers the sharpness first, then redraws shadows every other frame.

`js/ease.js` helps players to find their way: the arrow leads round water and buildings, and the Map page has quick travel to any land already visited.

`js/goods.js` is the list of everything Orla sells, with the models. `js/market.js` is the shop itself, with the daily bargains, trails, moves and party things. `js/den.js` is the house that each player owns in the Hollow, and its furniture. Petals are earned by playing: nothing in the game costs real money.

`js/mem.js` remembers which topics each player finds easy and hard. A missed topic comes back a few questions later and again the next day, and a known one comes back after longer and longer gaps. It is kept in each player's own save, and never leaves the device. `js/range.js` holds the First steps level, for about Years 2 and 3, and the hardest world questions. `js/vault.js` is the Fourfold Door, a new puzzle each day made from the date, so every device has the same one. It can always be finished alone, for the same reward: nothing in the game may ever need a second player.

## Saves and care

`js/care.js` reads talk and questions aloud, offers the older story on the title page, and reloads if the graphics are lost. Saves live in `everdoor-save-1` on the device, with a second copy (`-bak`) made at each start and the previous story (`-old`) kept when a new one begins.

On an iPad, use Share, then **Add to Home Screen**. Safari can clear a website's saves after about a week without a visit, and the Home Screen copy is not affected. That copy starts empty, so `js/keep.js` lets a save code be entered on the title page. A save code holds the player's chosen name, so do not post one publicly.

`js/help.js` gives a worked answer in any hands-on puzzle after two misses, so nobody playing alone is ever stuck.

## The Court of Three Spells

`js/magic.js` holds a corner of Sunspire where the working out is the spell itself. `LIGHT`, `WEIGH` and `WORDS_` each make a new puzzle for a level (-1 to 3), draw it, build it in the world, and `cast` it truthfully: a mirror set wrongly sends the light where that mirror would really send it. Two perfect castings in a row raise the level, two hard ones lower it. To add another, give it the same functions and a place in `SPOT3`.

## A spell in every land

`js/spells.js` gives each of the other twelve lands a stone circle and a spell of its own. `LANDSPELL[land]` has the same functions as the Court's spells, and one more: `ok`, which returns nothing when the spell works, and otherwise says what truly happened.

| Land | Spell | What it teaches |
| --- | --- | --- |
| The Hollow | Growing | Adding, then fractions |
| Frostfen | Frost | Mirror and turning symmetry |
| Cloudreach | Wind | Coordinates, up to combining two moves |
| The Moonwood | Echoes | Sequences |
| Saltmere | Tides | Multiplying, then speed and time |
| Emberpeak | Fire | Adding, then ratio |
| Inkwell | Ink | Vocabulary |
| Tickwick | Cogs | Multiplying, then factors and multiples |
| Fernwild | Life | Food chains |
| Shellhaven | Song | Note lengths and beats |
| Marigold | Stars | The order of operations |
| Sugarfold | Icing | Halves and quarters, then percentages |

`CIRCLE` holds where each one stands. `EATS` makes the food chains, and `ALSO` lists other things that are true, so that a right answer is never marked wrong. The Spell book, in the Story part of the journal, lists all fifteen. Casting all fifteen wins a prize for your back, `runes`. None of them needs another player.

## Spells out in the world

`js/wild.js` lets a spell that has been cast once be used anywhere. `WILD.sites` lists fourteen wild places, and `WKIND` says what each kind is, which spells would truly work on it, and what each of them does to it. A wrong spell costs nothing. What is opened stays open (`SV.wild`). Each place hides a violet lantern with one line of a poem on it. `CARRY` lets the Cast button throw a carried spell, just for fun.

To add a wild place, add a line to `WILD.sites` on clear ground about 8 paces across, and raise `PLACES` in `js/tales.js`.

## The Fourteenth Page

`js/myst.js` is a long mystery for one reader, in seven chapters and sixteen scenes, with three endings. (That file gives the whole story away.) `MBEAT` lists the scenes, with what each one needs first, and three hints each. `MCLUE` is what goes into the casebook, and `MPAIR` is the clues that mean more together. Nobody in the story ever tells a lie. It uses only the lands that are open from the start, and if it needs a spell that has not been learned, the game leads the way to it.

## Book Two and the story map

`js/two.js`. Spoilers below.

- **Book Two: The Reader Before You** begins when Book One ends (`SV.q` reaches 27). The Full Stop has come to finish nine stories that nobody is telling. In each of the nine other lands, a former opponent (now a friend) remembers part of who was there first, and has kept a drawing with one word on the back. Put in order, the nine words make a sentence. There are three endings.
- A land counts as soon as its own story is finished, so children who have already played them start with a head start. If a land's story is not finished, the arrow leads through that first. Nothing here needs a second player.
- State is in `SV.two`: `at` (0 to 6), `l` (each land, 0 to 3), `n` (dots popped in each land), `on` (is the arrow following it?), `end`, `first` and `who` (what the child wrote). Always read it through `TWO.data()`, which repairs a damaged save.
- The arrow follows one thing at a time. `TWO.follow()` stops the mystery, the tales and the vault; each of them stops Book Two in the same way.
- **The story map** is the first page of the journal (`TWO.map()`). Chapters come from `TBOOK1` and `TBOOK2`. Finished ones can be tapped for a recap; later titles stay hidden.

## The storyteller (v26)

- **Lines as you walk.** A line or two of the story appears at the bottom of the screen during each step, in both books and in the nine lands (`YARN` in `js/tell.js`). They never stop you from moving, they wait while a panel is open, and each is shown once.
- **Eight extra scenes in Book One** (`SCENE` in `js/tell.js`). The arrow leads to each one first, but none of them blocks the story. Any that were passed by can be played later from the story map. Choices are kept in `SV.tell` and come back at the end, and in the written chapters.
- **Five kinds of visit in Book Two** (`way` in `TLAND`, `js/two.js`): pop the dots, pop them in order of time, gather the lost words, put the song back in order, catch the runaway, or win an argument. The Full Stop also turns up between drawings with a story of its own.
- **Whole chapters to read** (`PROSE` in `js/book.js`), from the story map, with the reader's name, wolf and choices in them. Read aloud works on them.
- **How much story?** On the story map. Short leaves out every line that begins with `+`. It starts as short for the easiest word level and long for the rest.

## Cases, hide and seek, the camera and the wolf (v27)

- **The Night Watch** (`js/night.js`, missions in `js/watch.js`). Sable stands by a blue lantern in the Hollow and gives three short cases a day and a long one each week. `MISS` and `BIGM` hold the cases; each step names one of the eight kinds in `KIND` (track, tail, sneak, code, rescue, find, photo, chase). Codes are in `CIPH` and follow the learning level. Stars lead to ranks in `NRANK`. Nobody can lose: being seen only sends you back a few steps. Every case can be done alone.
- **Hide and seek** (`js/seek.js`). From the sign in the Hollow, or Journal, Tasks. Alone, look for five friends or hide from the fox. With others, one counts and the rest hide as barrels, toadstools and so on. Messages begin with `h` in `NET.hear`.
- **Camera and scrapbook** (`js/snap.js`). Up to 40 pictures, kept in this browser in IndexedDB (`everdoor-pictures`) and sent nowhere. They are not part of the saved code, so they do not move to another device. "Save a copy" uses the share sheet.
- **The wolf** (`js/pup.js`). Tap the wolf to stroke it, give it a treat, or teach it tricks. Friendship opens the tricks one at a time.

## Light and sky (v28)

- **Light** (`js/glow.js`). Colour is graded inside every material (`CustomToneMapping`), so there is no extra pass over the screen. `GLOW.make()` gathers everything that shines in a land and draws all the halos as one mesh. The nearest six also light the ground and the people near them (`uLampP`, `uLampC`). Halos are faint at noon and full at night.
- **Sky** (`js/sky.js`). One shader draws clouds, sun, moon, sunset and the river of stars. It is painted last, so only the sky that can be seen costs anything. Every daytime land, the Hollow included, now has the eight-minute day in `LIFE.light`, and the sun rises in the east and sets in the west (`SKY.tick`).
- **Far places** (`FARLAND` in `js/sky.js`) stand on the rim of hills, out of reach. Add one as `[parts, x, z, size, turn, lift, lamps]`.
- **Slower devices.** If the game runs slowly, the lamplight and the finer clouds go first (`GLOW.low`), then sharpness, then some of the shadow updates. The fastest picture setting in Journal, Settings leaves them off from the start.

## Weather (v29)

- **Timetable** (`js/weather.js`). `WEATHER.at(land, seconds)` works the weather out from the real clock, in turns of two and a half minutes, so everybody sees the same without a message being sent. `WLAND` lists what each land can have (repeat a word to make it more likely). `SKIES` says what each kind does, and `FLAKE` what comes down.
- **Rain** darkens the ground, fills the puddles and brings out the umbrellas. Puddles are chosen once for each land, on level ground, clear of walls and doors. They fill in about a quarter of a minute and take over a minute to dry.
- **Rainbows** appear opposite the sun, at the true angle, with red on the outside.
- **No lightning, and no flashes.** Please keep it that way.
- To look at one kind, type `WEATHER.force = 'pour'` in the console. `null` goes back to the timetable.
- On the fastest picture setting, or a slow device, there is half the rain and no drifting mist or rings.

## Treasure hunts

`js/trove.js` lets players hide things for one another. A hunt is only positions, a way of finding each one, and a topic or a sum: `TROVE.clue()` words it for whoever is looking, at their level. Hunts travel with the greeting between linked devices (`TROVE.pack` and `TROVE.hear`), and `TROVE.sound` refuses anything that is not well formed. The only thing typed by a player that is ever sent is a clue written in the maker's own words (`ownWords`: at most 160 letters, always shown as plain text), and only to devices with the same family code.

## The note for a grown-up

`js/note.js` keeps a small tally for each week and turns it into a few plain sentences, under Journal, Settings. It stays on the device. Every topic needs an entry in `TEA`.

## Controls

`js/hands.js` holds the touch handling. Safari sends no `click` for a second finger while the first is still down, so the round buttons use `touchstart` (`GRIP.quick`), and any other button pressed with two fingers on the glass is clicked by the game. `AUTO` is tap to walk: it picks what is under the finger from `choices()`, and follows `WAYF.way` to it. `SHADE` is the shape that shows through a wall when it hides the player. Test any change here with two fingers, not with a mouse.

## Playing without the internet

`sw.js` keeps the whole game on the device after the first visit, and the title page says when it is ready. Playing together still needs a connection. The lettering is in `fonts/`, under the SIL Open Font Licence.

**When any file changes, raise the `?v=` number on every line in `index.html`, and `V` at the top of `sw.js` to match.** Devices will not see the change otherwise. A new version is fetched as a complete set in the background, and appears on the title page, or the next time the game is opened.

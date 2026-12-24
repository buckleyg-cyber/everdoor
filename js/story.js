// All story text lives here so it is easy to change.
const STORY = {
  prologue: [
    `The book had no author on its cover, no title on its spine, and no library stamp inside. You read it anyway, by torchlight, in a single evening.`,
    `It was the best book you had ever read. It was also unfinished. On the very last page, where the ending ought to be, there was only blank paper and a small drawing of a door.`,
    `You touched the door. You were only checking whether the ink was dry.\n\nIt opened.`,
  ],
  tale: [
    `Long before doors, there was a singer who lived alone at the edge of the Moonwood. Each night she sang, and each night the wolves came to the treeline to listen. The villagers warned her. "They come because they are hungry," they said.\n\nThe singer noticed that the wolves always arrived thin and left, somehow, less so. She left no food. She began to sing for longer.`,
    `One winter her voice failed. She stood at the treeline and opened her mouth, and there was only breath, white in the cold. She waited for the wolves to turn away.\n\nInstead the oldest wolf sat down in the snow, lifted its grey muzzle, and gave back the first line of her song. It was rough, and rather flat. Then another wolf took up the second line, and another the third, until the whole wood was singing and the singer was the only one silent.`,
    `The villagers, hearing it, bolted their doors. The next morning they found the singer's cottage empty, her shoes set neatly on the step, and two lines of prints leading into the trees. One line was a wolf's.\n\nThe other began as a woman's. The villagers followed it as far as the first bend, and there they stopped, looked at one another, and agreed never to discuss it.`,
  ],
  taleQs: [
    { q: 'What were the wolves truly hungry for?', a: 'The songs', wrong: ['The villagers', 'Food left at the door', 'Warmth in winter'], why: 'They left "less thin" although she put out no food. The singing fed them.' },
    { q: 'Why did the singer begin to sing for longer?', a: 'She understood that her singing helped them', wrong: ['She wanted to frighten the villagers', 'She was practising for a concert', 'She could not sleep'], why: 'It comes straight after she notices the wolves leave less thin. The writer lets you make the link.' },
    { q: 'What does the wolves singing her song back show?', a: 'What she had given them was returned when she needed it', wrong: ['They were mocking her', 'They wanted her to leave', 'They had never really listened'], why: 'They knew every line, and gave it back when she had none.' },
    { q: 'What did the villagers most likely see at the first bend?', a: "The woman's footprints had become a wolf's", wrong: ['The prints were covered by snow', 'A second cottage', 'The singer, asleep'], why: 'The second line "began as" a woman\'s. "Began as" tells you it did not stay that way.' },
  ],
  // Initial letters of the titles spell the Hush's true name.
  pages: [
    ['Foundling Stars', `Before the tree there was the dark, and before the dark had finished being lonely there was a voice. It was not loud. It said, "Suppose there were stars," and, since nobody was there to argue, there were.`],
    ['Ink and Acorns', `The voice planted an acorn and told it a story each evening. This is why the Everdoor grew hollow. It was leaving room.`],
    ['Roots Remember', `Every tale told beneath the tree became a door. Every door led somewhere kind, at first. The voice was so pleased with the visitors that it did not notice they had stopped asking who built the doors.`],
    ['Snow Letters', `In Frostfen the voice wrote letters in fresh snow, one for each traveller. They were beautiful letters. They were usually walked across.`],
    ["The Giant's Lullaby", `A young giant once stopped at a letter and read it aloud. The voice was so startled that it could not think what to say. It gave him a lullaby instead. He hums it still, and does not remember where he learned it.`],
    ["Winter's Price", `Nobody intends to forget. Forgetting is only what happens when each person supposes that somebody else is remembering.`],
    ['High Harbour', `The cloud sailors had a custom of thanking the wind before each voyage. Then they invented better sails.`],
    ['Inkless Sky', `One morning the voice tried to say something, and it came out as quiet. It tried again. The quiet was larger this time, and rather cold, and three doors closed.`],
    ['Storm Manners', `They call it the Hush now. They say it steals songs. Has nobody wondered what sort of creature would want so badly to have a song?`],
    ['Paw Prints in Silver', `Only the wolves kept coming. They did not need words from it. They would sit beside the quiet, shoulder to shoulder, until morning.`],
    ['Every Wolf a Word', `So the last of the voice was hidden with the wolves, one word to each, and the wolves were told: give these back when somebody asks properly.`],
    ['Read Us Head First', `Twelve pages, small reader, and you have been so careful with them. Put us in order. Look at how each of our names begins. Then say it kindly. It has been a very long time.`],
  ],
};
const ENDINGS = {
  name: `You say it kindly. "First Whisper."\n\nThe Hush goes still. Then, in a voice like a page turning, it says, "Oh. That was me, wasn't it?" The dark folds itself smaller and smaller until it is the size of a girl's cupped hands, and it is not dark at all. Above you, every door in the Everdoor opens at once.`,
  listen: `You sit down on the cold roots, and you listen. For a long while there is nothing. Then the nothing begins, haltingly, to tell you a story. It is out of practice. You do not interrupt. By morning the Hush is still a little sad, but it is no longer silent, and the doors stand open.`,
  sing: `You give the wolfsong back, all three parts of it. Your wolf joins in, then Sable, then every creature in the Hollow, some of them quite out of tune. The Hush does not vanish. It learns the harmony. The Everdoor shakes snow, cloud and moonlight from its branches, and wakes.`,
};
